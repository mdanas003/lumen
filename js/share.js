// Teacher share links and the progress dashboard.
// A share link carries the whole reading and its flashcards inside the URL fragment (compressed),
// so there is no server, no account, and the content never reaches any server log.
import { newCard, mastery } from "./srs.js";
import * as progress from "./progress.js";
import { sparkline } from "./readalong.js";

const b64url = (bytes) => {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const unb64url = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function pipe(bytes, stream) {
  const out = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

export async function encodeShare(doc) {
  const payload = { v: 1, t: doc.title, s: doc.subject ?? "", x: doc.text, c: (doc.cards ?? []).map((c) => [c.q, c.a, c.wrong ?? []]) };
  const json = new TextEncoder().encode(JSON.stringify(payload));
  const packed = "CompressionStream" in globalThis ? "z" + b64url(await pipe(json, new CompressionStream("deflate-raw"))) : "j" + b64url(json);
  return packed;
}

export async function decodeShare(s) {
  const kind = s[0];
  const bytes = unb64url(s.slice(1));
  const json = kind === "z" ? await pipe(bytes, new DecompressionStream("deflate-raw")) : bytes;
  const p = JSON.parse(new TextDecoder().decode(json));
  if (p.v !== 1 || typeof p.x !== "string" || typeof p.t !== "string") throw new Error("bad link");
  return {
    title: p.t.slice(0, 200), subject: String(p.s ?? "").slice(0, 60), text: p.x.slice(0, 200_000),
    cards: (Array.isArray(p.c) ? p.c : []).slice(0, 100).map(([q, a, wrong]) => ({ q: String(q), a: String(a), wrong: Array.isArray(wrong) ? wrong.map(String).slice(0, 3) : [] })),
  };
}

export function initShare(ctx) {
  const { $, esc, toast } = ctx;
  const uid = () => Math.random().toString(36).slice(2, 10);

  $("#shareBtn").addEventListener("click", async () => {
    const doc = ctx.current();
    if (!doc) return;
    const code = await encodeShare(doc);
    const url = `${location.origin}${location.pathname}#r=${code}`;
    ctx.openStudy("Share this reading");
    const n = doc.cards?.length ?? 0;
    ctx.stage().innerHTML = `<div class="wiz">
      <p class="wiz-lead">Anyone with this link gets <b>${esc(doc.title)}</b>${n ? ` and its <b>${n} flashcards</b>` : ""}, ready to read their way. No account needed.</p>
      ${n ? "" : `<p class="note">Tip for teachers: make flashcards first, and they'll be included in the link.</p>`}
      <div class="share-row"><input id="shareUrl" readonly value="${esc(url)}" aria-label="Share link"><button class="btn primary" id="copyShare">Copy link</button></div>
      ${url.length > 8000 ? `<p class="note warn">This reading is long, so the link is long too. It works in browsers and email, but some chat apps cut long links short.</p>` : ""}
      <p class="muted small">The reading travels inside the link itself, so it isn't stored on any server.</p>
      <div class="modal-actions">${navigator.share ? `<button class="btn" id="nativeShare">Share...</button>` : ""}<button class="btn" id="shareDone">Done</button></div></div>`;
    const stage = ctx.stage();
    stage.querySelector("#shareUrl").addEventListener("focus", (e) => e.target.select());
    stage.querySelector("#copyShare").addEventListener("click", async (e) => {
      try { await navigator.clipboard.writeText(url); e.target.textContent = "Copied!"; }
      catch { stage.querySelector("#shareUrl").select(); document.execCommand("copy"); e.target.textContent = "Copied!"; }
    });
    stage.querySelector("#nativeShare")?.addEventListener("click", () => navigator.share({ title: `Lumen: ${doc.title}`, url }).catch(() => {}));
    stage.querySelector("#shareDone").addEventListener("click", () => ctx.closeStudy());
  });

  async function openFromHash() {
    const m = location.hash.match(/^#r=([zj][A-Za-z0-9_-]+)$/);
    if (!m) return;
    history.replaceState(null, "", location.pathname);
    let shared;
    try { shared = await decodeShare(m[1]); } catch { return toast("That share link is broken or incomplete. Ask for it to be sent again.", 6000); }
    const existing = ctx.state.docs.find((d) => d.title === shared.title && d.text === shared.text);
    if (existing) {
      const add = !existing.cards?.length && shared.cards.length;
      if (add) existing.cards = shared.cards.map((c) => newCard({ id: uid(), ...c }));
      ctx.openDoc(existing.id);
      return toast(add ? `You already had this reading. Added the ${shared.cards.length} shared flashcards to it.` : "You already have this reading. Opened it for you.", 5000);
    }
    ctx.addDocRaw({
      id: uid(), title: shared.title, subject: shared.subject || "Shared reading", text: shared.text, created: Date.now(), shared: true,
      cards: shared.cards.map((c) => newCard({ id: uid(), ...c })),
    });
    toast(`"${shared.title}" was shared with you${shared.cards.length ? ` with ${shared.cards.length} flashcards` : ""}. It's in your library now.`, 6000);
  }
  openFromHash();
  addEventListener("hashchange", openFromHash);

  /* ----- Progress dashboard ----- */
  $("#progressBtn").addEventListener("click", () => {
    const a = progress.load();
    const days = progress.lastDays(a.days, 14);
    const tot = progress.totals(a.days);
    const today = days.at(-1);
    const streak = progress.streak(a.days);
    const maxMin = Math.max(30, ...days.map((d) => d.focusMin ?? 0));
    const docs = ctx.state.docs;
    const allCards = docs.flatMap((d) => d.cards ?? []);
    const mastered = allCards.filter((c) => (c.box ?? 0) >= 4).length;
    const moodEmoji = { great: "😄", good: "🙂", okay: "😐", stressed: "😟", overwhelmed: "😫" };
    const moods = a.moods.slice(-10);
    const fluency = docs.flatMap((d) => (d.fluency ?? []).map((f) => ({ ...f, title: d.title }))).sort((x, y) => x.t - y.t);
    const stressedShare = moods.length ? moods.filter((m) => m.mood === "stressed" || m.mood === "overwhelmed").length / moods.length : 0;
    ctx.openStudy("Your progress");
    ctx.stage().innerHTML = `<div class="dash">
      <div class="streak"><span class="flame" aria-hidden="true">${streak ? "🔥" : "🌱"}</span><div><b>${streak} day${streak === 1 ? "" : "s"}</b><span>${streak ? "learning streak. Keep it going!" : "Start a streak today: any focus session, review or read-along counts."}</span></div></div>
      <div class="ra-stats four">
        <div><b>${today.focusMin ?? 0}</b><span>minutes focused today</span></div>
        <div><b>${today.cards ?? 0}</b><span>cards reviewed today</span></div>
        <div><b>${today.aloudWords ?? 0}</b><span>words read aloud today</span></div>
        <div><b>${mastered}</b><span>of ${allCards.length} cards mastered</span></div>
      </div>
      <h4>Focus minutes, last 14 days</h4>
      <div class="bars" role="img" aria-label="Focus minutes per day for the last 14 days">${days.map((d) => `<div class="bar" title="${d.key}: ${d.focusMin ?? 0} min"><i style="height:${Math.round(((d.focusMin ?? 0) / maxMin) * 100)}%"></i><span>${d.label}</span></div>`).join("")}</div>
      <p class="muted small">All time: ${tot.focusMin} focus minutes, ${tot.cards} cards reviewed, ${tot.aloudWords} words read aloud.</p>
      ${fluency.length ? `<h4>Reading fluency</h4><div class="spark">${sparkline(fluency.map((f) => f.wcpm))}<span>Latest: <b>${fluency.at(-1).wcpm}</b> words/min, ${fluency.at(-1).accuracy}% accurate</span></div>` : ""}
      ${moods.length ? `<h4>How you've been feeling</h4><p class="moods-row">${moods.map((m) => `<span title="${new Date(m.t).toLocaleString()}">${moodEmoji[m.mood] ?? "·"}</span>`).join(" ")}</p>
        ${stressedShare >= 0.5 ? `<div class="gentle">You've felt stressed in a lot of recent sessions. That's really common before exams. Shorter sessions and breathing breaks help, and talking to a teacher, parent or friend you trust can make a big difference.</div>` : ""}` : ""}
      <h4>Your readings</h4>
      <ul class="dash-docs">${docs.map((d) => `<li><span>${esc(d.title)}</span><span class="muted">${d.cards?.length ? `${mastery(d.cards)}% learned` : "no cards yet"}</span></li>`).join("")}</ul>
      <div class="modal-actions"><button class="btn primary" id="dashDone">Done</button></div></div>`;
    ctx.stage().querySelector("#dashDone").addEventListener("click", () => ctx.closeStudy());
  });
}
