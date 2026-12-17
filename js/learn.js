// Learn any topic for free: Wikipedia (Simple English first) + a guided learning journey.
// No key, no cost: the Wikipedia API allows browser requests with origin=*.
import { makeCards, keywords, stats } from "./offline.js";
import { newCard, shuffle } from "./srs.js";
import { chunkReading, copiedRatio, coverage, recap } from "./coach.js";
import { judge } from "./aicheck.js";

const WIKIS = [
  { host: "simple.wikipedia.org", label: "Simple English Wikipedia" },
  { host: "en.wikipedia.org", label: "Wikipedia" },
];
const SKIP_SECTIONS = /^(references|other websites|related pages|see also|external links|notes|further reading|sources|bibliography|gallery)$/i;

async function wiki(host, params) {
  const u = new URL(`https://${host}/w/api.php`);
  for (const [k, v] of Object.entries({ format: "json", origin: "*", ...params })) u.searchParams.set(k, v);
  const r = await fetch(u);
  if (!r.ok) throw new Error("Wikipedia did not answer");
  return r.json();
}

export async function searchTopic(q) {
  const out = [];
  for (const w of WIKIS) {
    try {
      const j = await wiki(w.host, { action: "query", list: "search", srsearch: q, srlimit: "6", srprop: "snippet" });
      for (const s of j.query?.search ?? []) out.push({ host: w.host, label: w.label, title: s.title, snippet: s.snippet.replace(/<[^>]+>/g, "") });
    } catch { /* try the next wiki */ }
    if (out.length >= 3) break;
  }
  return out;
}

export function cleanExtract(raw) {
  const lines = String(raw).split("\n");
  const out = [];
  let skipping = false;
  for (const line of lines) {
    const h = line.match(/^=+\s*(.+?)\s*=+$/);
    if (h) { skipping = SKIP_SECTIONS.test(h[1]); if (!skipping) out.push("", h[1], ""); continue; }
    if (!skipping) out.push(line.trim());
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export async function fetchArticle(host, title) {
  const j = await wiki(host, { action: "query", prop: "extracts|pageimages", explaintext: "1", redirects: "1", titles: title, piprop: "thumbnail", pithumbsize: "480" });
  const page = Object.values(j.query?.pages ?? {})[0];
  if (!page?.extract) throw new Error("No article text");
  let text = cleanExtract(page.extract);
  const words = text.split(/\s+/);
  if (words.length > 2500) text = words.slice(0, 2500).join(" ").replace(/\s\S*$/, "") + "...";
  return { title: page.title, text, image: page.thumbnail?.source ?? null, url: `https://${host}/wiki/${encodeURIComponent(page.title.replace(/ /g, "_"))}`, host };
}

export function initLearn(ctx) {
  const { esc, toast } = ctx;
  const root = document.querySelector("#page-learn");
  const uid = () => Math.random().toString(36).slice(2, 10);
  const SUGGEST = ["Black holes", "Photosynthesis", "World War I", "Fractions", "Climate change", "The human heart", "Volcanoes", "Shakespeare"];

  function home() {
    root.innerHTML = `<div class="page-inner">
      <header class="page-head"><h1>Learn any topic</h1>
      <p class="muted">Type anything you're curious about. Lumen finds a free, easy-to-read article, then takes you through it step by step, checking you understand before moving on.</p></header>
      <form class="search-row" id="learnForm"><input id="learnQ" placeholder="e.g. How do vaccines work?" aria-label="Topic to learn" autocomplete="off" required><button class="btn primary">Search</button></form>
      <div class="chips" id="learnSuggest">${SUGGEST.map((s) => `<button type="button" class="chip" data-q="${esc(s)}">${esc(s)}</button>`).join("")}</div>
      <div id="learnResults" class="results" aria-live="polite"></div>
      <section class="journey-from-lib"><h3>Or learn one of your readings step by step</h3>
        <ul class="dash-docs">${ctx.state.docs.map((d) => `<li><span>${esc(d.title)}</span><button class="btn small" data-journey="${d.id}">Start learning journey</button></li>`).join("") || `<li class="muted">Your library is empty.</li>`}</ul></section>
      <p class="muted small">Articles come from Wikipedia (CC BY-SA). Free and no account needed.</p></div>`;
    root.querySelector("#learnForm").addEventListener("submit", (e) => { e.preventDefault(); search(root.querySelector("#learnQ").value.trim()); });
    root.querySelectorAll("[data-q]").forEach((b) => b.addEventListener("click", () => { root.querySelector("#learnQ").value = b.dataset.q; search(b.dataset.q); }));
    root.querySelectorAll("[data-journey]").forEach((b) => b.addEventListener("click", () => journey(ctx.state.docs.find((d) => d.id === b.dataset.journey))));
  }

  async function search(q) {
    if (!q) return;
    const box = root.querySelector("#learnResults");
    box.innerHTML = `<p class="muted">Searching...</p>`;
    const results = await searchTopic(q).catch(() => []);
    if (!results.length) { box.innerHTML = `<p class="muted">No articles found${navigator.onLine ? "" : " (you seem to be offline)"}. Try fewer or simpler words.</p>`; return; }
    box.innerHTML = results.map((r, i) => `<button class="result" data-i="${i}"><b>${esc(r.title)}</b><span>${esc(r.snippet)}...</span><em>${esc(r.label)}</em></button>`).join("");
    box.querySelectorAll(".result").forEach((b) => b.addEventListener("click", () => open(results[b.dataset.i], b)));
  }

  async function open(r, btn) {
    btn.classList.add("busy");
    try {
      const art = await fetchArticle(r.host, r.title);
      let doc = ctx.state.docs.find((d) => d.source === art.url);
      if (!doc) {
        doc = { id: uid(), title: art.title, subject: "Topic", text: `${art.text}\n\nSource: ${art.host === "simple.wikipedia.org" ? "Simple English Wikipedia" : "Wikipedia"}, "${art.title}" (CC BY-SA).`, created: Date.now(), cards: [], source: art.url, image: art.image };
        ctx.state.docs.unshift(doc);
        ctx.saveDocs();
      }
      preview(doc);
    } catch { toast("Couldn't load that article. Check your connection and try again."); }
    finally { btn.classList.remove("busy"); }
  }

  function preview(doc) {
    const st = stats(doc.text);
    root.innerHTML = `<div class="page-inner">
      <button class="btn small ghost" id="learnBack">← Back to search</button>
      <article class="topic-card">${doc.image ? `<img src="${esc(doc.image)}" alt="" loading="lazy">` : ""}
        <div><h1>${esc(doc.title)}</h1><p class="muted">${st.words} words · about ${st.minutes} min · grade ${st.grade} reading level</p>
        <p>${esc(doc.text.split(/\n\s*\n/)[0].slice(0, 420))}...</p>
        <div class="row"><button class="btn primary" id="startJourney">Learn it step by step</button><button class="btn" id="openReader">Open in reader</button></div></div></article>
      <p class="muted small">Saved to your library, so read-aloud, simplify, flashcards and the quiz all work on it.</p></div>`;
    root.querySelector("#learnBack").addEventListener("click", home);
    root.querySelector("#startJourney").addEventListener("click", () => journey(doc));
    root.querySelector("#openReader").addEventListener("click", () => { ctx.showPage("read"); ctx.openDoc(doc.id); });
  }

  /* ----- Learning journey: know → read + check each part → explain it back → recap ----- */
  function journey(doc) {
    if (!doc) return;
    const body = doc.text.replace(/\n\nSource:[^\n]*$/, "");
    const chunks = chunkReading(body, Math.max(170, Math.ceil(body.split(/\s+/).length / 7))).slice(0, 8);
    const steps = ["know", ...chunks.map((_, i) => i), "explain", "recap"];
    const j = { doc, chunks, steps, at: 0, prior: "", right: 0, asked: 0, missed: [] };
    ctx.progress.log("sessions");
    draw(j);
  }

  function bar(j) {
    const n = j.steps.length;
    return `<div class="stagebar" role="progressbar" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${j.at + 1}" aria-label="Step ${j.at + 1} of ${n}">${j.steps.map((s, i) => `<i class="${i < j.at ? "done" : i === j.at ? "now" : ""}"></i>`).join("")}</div>`;
  }

  function draw(j) {
    const step = j.steps[j.at];
    const head = `<div class="page-inner journey"><div class="journey-top"><button class="btn small ghost" id="jExit">Exit</button><span class="muted">${esc(j.doc.title)}</span></div>${bar(j)}`;
    if (step === "know") {
      root.innerHTML = `${head}<h2>Step 1: What do you already know?</h2>
        <p>Before reading, write or say anything you already know or wonder about <b>${esc(j.doc.title)}</b>. Guessing is fine: it helps your brain get ready to learn.</p>
        <textarea id="jPrior" rows="4" placeholder="I think... / I wonder..."></textarea>
        <div class="row"><button class="btn" id="jMic">🎙️ Say it</button><button class="btn primary" id="jNext">Start reading →</button></div></div>`;
      dictate(root.querySelector("#jMic"), root.querySelector("#jPrior"));
      root.querySelector("#jNext").addEventListener("click", () => { j.prior = root.querySelector("#jPrior").value; j.at++; draw(j); });
    } else if (typeof step === "number") {
      const text = j.chunks[step];
      const qs = shuffle(makeCards(text, 2).filter((c) => c.wrong.length >= 2)).slice(0, 2);
      root.innerHTML = `${head}<h2>Part ${step + 1} of ${j.chunks.length}</h2>
        <div class="chunk" id="jText">${text.split(/\n\s*\n/).map((p) => `<p>${esc(p)}</p>`).join("")}</div>
        <div class="row"><button class="btn" id="jHear">🔊 Read it to me</button></div>
        <section class="checkpoint" ${qs.length ? "" : "hidden"}><h3>Check yourself</h3>${qs.map((c, qi) => {
          const opts = shuffle([c.a, ...c.wrong.slice(0, 3)]);
          return `<fieldset class="cq" data-qi="${qi}"><legend>${esc(c.q)}</legend>${opts.map((o) => `<button type="button" class="opt" data-ok="${o === c.a}">${esc(o)}</button>`).join("")}<p class="cq-fb" aria-live="polite"></p></fieldset>`;
        }).join("")}</section>
        <div class="row"><button class="btn primary" id="jNext" ${qs.length ? "disabled" : ""}>Next part →</button></div></div>`;
      root.querySelector("#jHear").addEventListener("click", () => ctx.speaker.say(text, { rate: Number(localStorage.getItem("lumen.rate")) || 0.9 }));
      let solved = 0;
      root.querySelectorAll(".cq").forEach((fs) => {
        let tries = 0;
        fs.querySelectorAll(".opt").forEach((o) => o.addEventListener("click", () => {
          if (fs.dataset.done) return;
          tries++;
          const fb = fs.querySelector(".cq-fb");
          if (o.dataset.ok === "true") {
            o.classList.add("right"); fs.dataset.done = 1; solved++;
            j.asked++; if (tries === 1) j.right++;
            fb.textContent = tries === 1 ? "Yes! Spot on." : "Got it. Well done for sticking with it.";
            if (solved === qs.length) root.querySelector("#jNext").disabled = false;
          } else {
            o.classList.add("wrong"); o.disabled = true;
            fb.textContent = "Not quite. Look back at the text above: the answer is in there.";
            if (tries === 1) j.missed.push(qs[fs.dataset.qi]);
          }
        }));
      });
      root.querySelector("#jNext").addEventListener("click", () => { ctx.speaker.stop?.(); j.at++; draw(j); });
    } else if (step === "explain") {
      const terms = keywords(j.doc.text, 8).slice(0, 6);
      root.innerHTML = `${head}<h2>Explain it back</h2>
        <p>Teaching something is the best way to learn it. Explain <b>${esc(j.doc.title)}</b> in your own words, as if to a younger friend. Try to use some of these words:</p>
        <div class="chips">${terms.map((t) => `<span class="chip" data-term="${esc(t)}">${esc(t)}</span>`).join("")}</div>
        <textarea id="jExplain" rows="6" placeholder="So basically..."></textarea>
        <p class="note" id="jFb" aria-live="polite"></p>
        <div class="row"><button class="btn" id="jMic">🎙️ Say it</button><button class="btn" id="jCheck">Check my explanation</button><button class="btn primary" id="jNext" disabled>Finish →</button></div></div>`;
      const ta = root.querySelector("#jExplain");
      dictate(root.querySelector("#jMic"), ta);
      ta.addEventListener("input", () => {
        const cov = coverage(ta.value, terms);
        root.querySelectorAll("[data-term]").forEach((c) => c.classList.toggle("on", cov.used.includes(c.dataset.term)));
      });
      root.querySelector("#jCheck").addEventListener("click", async (ev) => {
        const txt = ta.value;
        const n = txt.split(/\s+/).filter(Boolean).length;
        const cov = coverage(txt, terms);
        const copied = copiedRatio(txt, j.doc.text);
        const fb = root.querySelector("#jFb");
        if (n < 25) fb.textContent = `Keep going: ${n} words so far. Aim for at least 25.`;
        else if (copied > 0.35) fb.textContent = "Lots of this is copied from the text. Close the text in your head and say it your own way: it's how it sticks.";
        else {
          ev.target.disabled = true; fb.textContent = ctx.state.ai ? "Checking your explanation..." : "";
          const verdict = await judge(ctx, { question: `Explain "${j.doc.title}" in your own words, as if to a younger friend.`, reference: j.doc.text.slice(0, 4000), answer: txt });
          ev.target.disabled = false;
          const pass = () => { root.querySelector("#jNext").disabled = false; ctx.confetti?.(); };
          if (verdict) { fb.textContent = verdict.feedback || (verdict.ok ? "Great explanation!" : "Nearly: add the main idea."); if (verdict.ok) pass(); }
          else if (cov.ratio < 0.34) fb.textContent = `Good start! Can you also mention: ${cov.missing.slice(0, 3).join(", ")}?`;
          else { fb.textContent = `Great explanation: you used ${cov.used.length} key words in your own words.`; pass(); }
        }
      });
      root.querySelector("#jNext").addEventListener("click", () => { j.explained = ta.value; j.at++; draw(j); });
    } else {
      const points = recap(j.doc.text);
      const score = j.asked ? Math.round((j.right / j.asked) * 100) : 100;
      root.innerHTML = `${head}<h2>You learned it! 🎉</h2>
        <div class="ra-stats"><div><b>${j.chunks.length}</b><span>parts read</span></div><div><b>${score}%</b><span>right first time</span></div><div><b>${j.missed.length}</b><span>to review</span></div></div>
        <h3>The big ideas</h3><ul class="recap">${points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
        ${j.prior ? `<h3>Before, you said</h3><blockquote>${esc(j.prior)}</blockquote><p class="muted">What changed? Was anything a surprise?</p>` : ""}
        <div class="row"><button class="btn primary" id="jCards">Save ${j.missed.length ? "the ones I missed and key" : "key"} flashcards</button><button class="btn" id="jReader">Open in reader</button><button class="btn" id="jHome">Learn something else</button></div></div>`;
      root.querySelector("#jCards").addEventListener("click", (e) => {
        const more = makeCards(j.doc.text, 6);
        const all = [...j.missed, ...more].filter((c, i, a) => a.findIndex((x) => x.q === c.q) === i);
        const have = new Set((j.doc.cards ?? []).map((c) => c.q));
        j.doc.cards = [...(j.doc.cards ?? []), ...all.filter((c) => !have.has(c.q)).map((c) => newCard({ id: uid(), ...c }))];
        ctx.saveDocs();
        e.target.disabled = true; e.target.textContent = "Saved to your flashcards ✓";
      });
      root.querySelector("#jReader").addEventListener("click", () => { ctx.showPage("read"); ctx.openDoc(j.doc.id); });
      root.querySelector("#jHome").addEventListener("click", home);
      ctx.confetti?.();
    }
    root.querySelector("#jExit")?.addEventListener("click", home);
    root.querySelector("h2")?.focus?.();
  }

  return { onShow: () => { if (!root.innerHTML) home(); else if (!root.querySelector(".journey, .topic-card")) home(); }, journey: (doc) => { ctx.showPage("learn"); journey(doc); }, home };
}

// Dictation into a textarea with the free browser speech recognizer.
// Plain-language reasons speech recognition failed. "network" also means the browser has no access to
// Google's speech service (Chromium, Brave, Opera and app browsers), not only that the device is offline.
export function speechErrorMessage(code) {
  if (code === "no-speech" || code === "aborted") return "";
  if (code === "not-allowed" || code === "service-not-allowed") return "Lumen needs your microphone. Allow it in the address bar, then try again.";
  if (code === "network") return navigator.onLine
    ? "This browser can't use speech recognition. Open Lumen in Google Chrome or Microsoft Edge (and turn off any VPN), then try again."
    : "Speech recognition needs an internet connection. Connect, then try again.";
  return `Speech recognition stopped (${code}).`;
}

export function dictate(btn, ta) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { btn.hidden = true; return; }
  let rec = null;
  btn.addEventListener("click", () => {
    if (rec) { rec.stop(); return; }
    rec = new SR();
    rec.lang = "en-US"; rec.continuous = true; rec.interimResults = false;
    const base = ta.value ? ta.value.replace(/\s*$/, " ") : "";
    let said = "";
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) said += e.results[i][0].transcript.trim() + " ";
      ta.value = base + said;
      ta.dispatchEvent(new CustomEvent("input", { detail: { dictated: true } }));
    };
    rec.onend = () => { rec = null; btn.textContent = "🎙️ Say it"; btn.classList.remove("on"); };
    rec.onerror = (e) => {
      const msg = speechErrorMessage(e.error);
      if (msg) {
        const t = document.querySelector("#toast");
        if (t) { t.textContent = msg; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 8000); }
      }
      rec?.stop();
    };
    rec.start();
    btn.textContent = "⏹ Stop"; btn.classList.add("on");
  });
}
