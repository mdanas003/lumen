// Read-along coach: the student reads aloud, Lumen listens (Web Speech recognition) and follows along,
// marking words read, flagging skipped ones, and reporting words-correct-per-minute and accuracy.
import { norm, align, report } from "./align.js";
import * as progress from "./progress.js";

const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;

export function initReadAlong(ctx) {
  const { $, $$, esc, toast, speaker, store } = ctx;
  const btn = $("#readAlongBtn");
  const live = $("#readAlongLive");
  let session = null;

  btn.addEventListener("click", () => (session ? stop() : start()));

  function start() {
    if (!SR) return toast("Read-along needs speech recognition, which works in Chrome and Edge. Try opening Lumen there.", 6000);
    const doc = ctx.current();
    if (!doc) return;
    speaker.stop();
    const raw = ctx.words(); // [{ text, i }]
    if (!raw.length) return;
    const expected = raw.map((w) => norm(w.text));
    const startPos = Math.min(ctx.state.startWord || 0, raw.length - 1);
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = ctx.speechLang();
    session = { rec, raw, expected, startPos, pos: startPos, marks: [], first: 0, last: 0, active: true, finals: 0 };
    rec.onresult = (e) => onResult(e);
    rec.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      const msg = e.error === "not-allowed" || e.error === "service-not-allowed"
        ? "Lumen needs your microphone to listen. Allow it in the address bar, then try again."
        : e.error === "network" ? "Read-along needs an internet connection for speech recognition." : `Speech recognition stopped (${e.error}).`;
      toast(msg, 6000);
      finish(false);
    };
    rec.onend = () => {
      // Chrome ends after a pause even in continuous mode: keep listening until the student presses stop.
      if (session?.active && session.rec === rec) {
        session.finals = 0;
        try { rec.start(); } catch { finish(true); }
      }
    };
    try { rec.start(); } catch { return toast("Couldn't start the microphone."); }
    $("#reader").classList.add("readalong");
    $$(".w.ok, .w.skip, .w.cursor, .w.now, .w.done").forEach((el) => el.classList.remove("ok", "skip", "cursor", "now", "done"));
    btn.classList.add("on");
    btn.setAttribute("aria-pressed", "true");
    live.hidden = false;
    paint(session.marks, session.pos);
    live.textContent = "Listening... start reading from the highlighted word.";
  }

  function onResult(e) {
    const s = session;
    if (!s) return;
    let tentative = null;
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const res = e.results[i];
      const spoken = res[0].transcript.split(/\s+/).map(norm).filter(Boolean);
      if (res.isFinal) {
        if (i < s.finals) continue;
        s.finals = i + 1;
        const r = align(s.expected, spoken, s.pos);
        for (const [idx, m] of r.marks) if (s.marks[idx] !== "ok") s.marks[idx] = m;
        if (r.marks.length) touch();
        s.pos = r.pos;
      } else {
        tentative = align(s.expected, spoken, s.pos);
        if (tentative.marks.length) touch();
      }
    }
    const view = [...s.marks];
    let cursor = s.pos;
    if (tentative) {
      for (const [idx, m] of tentative.marks) view[idx] ??= m;
      cursor = tentative.pos;
    }
    paint(view, cursor);
    const done = view.slice(s.startPos, cursor).filter((m) => m === "ok").length;
    live.textContent = `Listening · ${done} words read${s.first ? ` · ${Math.round((Date.now() - s.first) / 1000)}s` : ""}`;
    if (cursor >= s.expected.length) finish(true);
  }

  function touch() {
    const now = Date.now();
    session.first ||= now;
    session.last = now;
  }

  function paint(marks, cursor) {
    const els = ctx.wordEls();
    const s = session;
    const from = s.startPos;
    const to = Math.min(els.length, cursor + 2);
    for (let i = from; i < to; i++) {
      const el = els[i];
      if (!el) continue;
      el.classList.toggle("ok", marks[i] === "ok");
      el.classList.toggle("skip", marks[i] === "skip");
      el.classList.toggle("cursor", i === cursor);
    }
    els[cursor - 1]?.classList.remove("cursor");
    const el = els[cursor];
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.top < 140 || r.bottom > innerHeight - 100) el.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }

  function stop() { finish(true); }

  function finish(showReport) {
    const s = session;
    if (!s) return;
    s.active = false;
    session = null;
    try { s.rec.abort(); } catch { /* already stopped */ }
    btn.classList.remove("on");
    btn.setAttribute("aria-pressed", "false");
    live.hidden = true;
    $("#reader").classList.remove("readalong");
    $$(".w.cursor").forEach((el) => el.classList.remove("cursor"));
    if (!showReport) return;
    const end = Math.max(s.startPos, ...s.marks.map((m, i) => (m ? i + 1 : 0)));
    if (end - s.startPos < 3) {
      $$(".w.ok, .w.skip").forEach((el) => el.classList.remove("ok", "skip"));
      return toast("Lumen didn't hear enough words to score. Read a few sentences aloud and try again.", 5000);
    }
    const seconds = Math.max(3, (s.last - s.first) / 1000 + 0.6);
    const r = report(s.marks, s.startPos, end, seconds, s.raw.map((w) => w.text));
    const doc = ctx.current();
    doc.fluency = [...(doc.fluency ?? []), { t: Date.now(), wcpm: r.wcpm, accuracy: r.accuracy, words: r.correct }].slice(-30);
    store.save();
    progress.log("aloudWords", r.correct);
    progress.log("readSec", Math.round(seconds));
    showResult(r, doc.fluency);
  }

  function showResult(r, history) {
    const praise = r.accuracy >= 95 ? "Excellent, smooth reading!" : r.accuracy >= 85 ? "Great reading. Just a few words to practise." : "Good effort. Practise the words below and try again: it gets easier every time.";
    const prev = history.length > 1 ? history[history.length - 2] : null;
    const delta = prev ? r.wcpm - prev.wcpm : 0;
    ctx.openStudy("Read-along results");
    ctx.stage().innerHTML = `
      <div class="ra-result">
        <div class="ra-stats">
          <div><b>${r.wcpm}</b><span>words per minute${prev ? ` <em class="${delta >= 0 ? "up" : "down"}">${delta >= 0 ? "▲" : "▼"} ${Math.abs(delta)}</em>` : ""}</span></div>
          <div><b>${r.accuracy}%</b><span>accuracy</span></div>
          <div><b>${r.correct}</b><span>words read in ${r.seconds}s</span></div>
        </div>
        <p class="ra-praise">${praise}</p>
        ${history.length > 1 ? `<div class="spark" aria-label="Words per minute over your last ${history.length} read-alongs">${sparkline(history.map((h) => h.wcpm))}<span>Your reading speed over time</span></div>` : ""}
        ${r.practice.length ? `<h4>Words to practise</h4><div class="practice">${r.practice.map((w) => `<button class="chip" data-say="${esc(w)}">🔊 ${esc(w)}</button>`).join("")}</div>
          <button class="btn small" id="practiceCards">Add these words to my flashcards</button>` : `<p class="muted">No skipped words. Brilliant!</p>`}
        <p class="muted small">Words in green were read, words with an orange line were skipped or unclear. Speech recognition can mishear, so treat this as a guide, not a test.</p>
        <div class="modal-actions"><button class="btn" id="raClear">Clear marks</button><button class="btn primary" id="raDone">Done</button></div>
      </div>`;
    const stage = ctx.stage();
    stage.querySelectorAll("[data-say]").forEach((b) => b.addEventListener("click", () => speaker.say(b.dataset.say, { rate: 0.7 })));
    stage.querySelector("#raDone").addEventListener("click", () => ctx.closeStudy());
    stage.querySelector("#raClear").addEventListener("click", () => { $$(".w.ok, .w.skip").forEach((el) => el.classList.remove("ok", "skip")); ctx.closeStudy(); });
    stage.querySelector("#practiceCards")?.addEventListener("click", (e) => {
      ctx.addPracticeCards(r.practice);
      e.target.disabled = true;
      e.target.textContent = "Added to your flashcards";
    });
  }

  return { active: () => Boolean(session), stop: () => finish(false) };
}

export function sparkline(values, w = 220, h = 48) {
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const step = values.length > 1 ? w / (values.length - 1) : w;
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(h - 4 - ((v - min) / (max - min || 1)) * (h - 8)).toFixed(1)}`).join(" ");
  const lastX = (values.length - 1) * step;
  const lastY = h - 4 - ((values.at(-1) - min) / (max - min || 1)) * (h - 8);
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true" class="spark-svg"><polyline points="${pts}" fill="none" stroke="var(--teal)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${lastX}" cy="${lastY}" r="4" fill="var(--accent)" stroke="none"/></svg>`;
}
