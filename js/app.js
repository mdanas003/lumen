import { SAMPLES } from "./samples.js";
import { simplify, keyPoints, makeCards, stats, paragraphs } from "./offline.js";
import { newCard, review, dueCards, mastery, shuffle } from "./srs.js";
import { Speaker } from "./speech.js";
import { syllabify } from "./syllables.js";
import { initReadAlong } from "./readalong.js";
import * as progress from "./progress.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const uid = () => Math.random().toString(36).slice(2, 10);

/* ---------- Storage ---------- */
const KEY = "lumen.v1";
const CKEY = "lumen.comfort";
const store = {
  load() {
    try { return JSON.parse(localStorage.getItem(KEY)) ?? null; } catch { return null; }
  },
  save() {
    try { localStorage.setItem(KEY, JSON.stringify({ docs: state.docs, currentId: state.currentId })); }
    catch { toast("Your device storage is full, so this change was not saved."); }
  },
};

const state = { docs: [], currentId: null, view: "original", ai: false, startWord: 0, selection: "" };
const saved = store.load();
if (saved?.docs?.length) Object.assign(state, { docs: saved.docs, currentId: saved.currentId });
else state.docs = SAMPLES.slice(0, 1).map((s) => ({ ...s, created: Date.now(), cards: [] }));
const current = () => state.docs.find((d) => d.id === state.currentId);

/* ---------- Toast ---------- */
let toastTimer;
function toast(msg, ms = 3800) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), ms);
}

/* ---------- AI ---------- */
async function checkAI() {
  const pill = $("#aiPill");
  try {
    const r = await fetch("/api/ai", { cache: "no-store" });
    const j = r.ok ? await r.json() : { ai: false };
    state.ai = Boolean(j.ai);
  } catch { state.ai = false; }
  pill.classList.toggle("on", state.ai);
  pill.classList.toggle("off", !state.ai);
  $("#aiLabel").textContent = state.ai ? "AI on" : "Offline mode";
  pill.title = state.ai
    ? "Claude AI is connected: rewriting, translation, photo reading and smarter flashcards."
    : "Works without AI: every tool uses Lumen's built-in offline version. Add an API key on the server to switch AI on.";
  $("#photoHint").textContent = state.ai ? "Worksheet or book page" : "Needs AI (offline: paste text)";
  $("#photoSource").classList.toggle("disabled", !state.ai);
}

async function ai(task, payload) {
  if (!state.ai) return null;
  const r = await fetch("/api/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ task, ...payload }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (j.offline) { state.ai = false; checkAI(); }
    throw new Error(j.error || "The AI could not answer just now.");
  }
  return j;
}

async function busy(btn, fn) {
  btn.classList.add("busy");
  btn.disabled = true;
  try { return await fn(); } finally { btn.classList.remove("busy"); btn.disabled = false; }
}

/* ---------- Comfort settings ---------- */
const FONTS = {
  lexend: '"Lexend", system-ui, sans-serif',
  atkinson: '"Atkinson Hyperlegible", system-ui, sans-serif',
  dyslexic: '"OpenDyslexic", "Lexend", sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
};
const TINTS = { none: "transparent", yellow: "rgb(255 236 120 / 32%)", blue: "rgb(150 200 255 / 30%)", rose: "rgb(255 170 185 / 28%)", green: "rgb(160 230 150 / 28%)" };
const DEFAULT_COMFORT = { font: "lexend", size: 20, lineHeight: 1.8, letter: 0, wordSp: 0.05, measure: 66, theme: "light", overlay: "none", ruler: false, bionic: false, syll: false, followRead: true };
const PRESETS = {
  default: DEFAULT_COMFORT,
  dyslexia: { ...DEFAULT_COMFORT, font: "dyslexic", size: 21, lineHeight: 2.1, letter: 0.06, wordSp: 0.25, measure: 58, theme: "cream", overlay: "none", syll: true },
  lowvision: { ...DEFAULT_COMFORT, font: "atkinson", size: 30, lineHeight: 1.9, letter: 0.03, wordSp: 0.15, measure: 50, theme: "contrast" },
  focus: { ...DEFAULT_COMFORT, font: "lexend", size: 21, lineHeight: 2, wordSp: 0.1, measure: 56, ruler: true, bionic: true },
};
let comfort = { ...DEFAULT_COMFORT, ...(JSON.parse(localStorage.getItem(CKEY) || "null") ?? {}) };

function applyComfort(rerender = true) {
  const root = document.documentElement.style;
  root.setProperty("--read-font", FONTS[comfort.font] ?? FONTS.lexend);
  root.setProperty("--read-size", `${comfort.size}px`);
  root.setProperty("--read-lh", comfort.lineHeight);
  root.setProperty("--read-ls", `${comfort.letter}em`);
  root.setProperty("--read-ws", `${comfort.wordSp}em`);
  root.setProperty("--read-measure", `${comfort.measure}ch`);
  root.setProperty("--tint", TINTS[comfort.overlay] ?? "transparent");
  document.body.dataset.theme = comfort.theme;
  $("meta[name=theme-color]").content = getComputedStyle(document.body).getPropertyValue("--bg").trim() || "#f4efe6";
  $("#reader").classList.toggle("bionic", comfort.bionic);
  setRuler(comfort.ruler);
  for (const id of ["font", "size", "lineHeight", "letter", "wordSp", "measure"]) {
    const el = $("#" + id);
    el.value = comfort[id];
    const out = el.parentElement.querySelector("output");
    if (out) out.textContent = { size: `${comfort.size}px`, lineHeight: comfort.lineHeight, letter: comfort.letter, wordSp: comfort.wordSp, measure: `${comfort.measure} ch` }[id];
  }
  for (const id of ["ruler", "bionic", "syll", "followRead"]) $("#" + id).checked = comfort[id];
  $(`input[name=theme][value=${comfort.theme}]`).checked = true;
  $(`input[name=overlay][value=${comfort.overlay}]`).checked = true;
  localStorage.setItem(CKEY, JSON.stringify(comfort));
  if (rerender) renderReader();
}

function bindComfort() {
  for (const id of ["font", "size", "lineHeight", "letter", "wordSp", "measure"]) {
    $("#" + id).addEventListener("input", (e) => {
      comfort[id] = id === "font" ? e.target.value : Number(e.target.value);
      applyComfort(false);
    });
  }
  for (const id of ["ruler", "bionic", "followRead"]) $("#" + id).addEventListener("change", (e) => { comfort[id] = e.target.checked; applyComfort(false); });
  $("#syll").addEventListener("change", (e) => { comfort.syll = e.target.checked; applyComfort(true); });
  $("#bionic").addEventListener("change", () => renderReader());
  for (const name of ["theme", "overlay"]) {
    $$(`input[name=${name}]`).forEach((r) => r.addEventListener("change", () => { comfort[name] = r.value; applyComfort(false); }));
  }
  $$("[data-preset]").forEach((b) => b.addEventListener("click", () => {
    comfort = { ...PRESETS[b.dataset.preset] };
    $$("[data-preset]").forEach((x) => x.classList.toggle("on", x === b));
    applyComfort(true);
    toast(`${b.textContent} preset on. You can fine-tune anything below.`);
  }));
  const drawer = $("#comfort");
  const toggle = (open = drawer.hidden) => {
    drawer.hidden = !open;
    $("#comfortToggle").setAttribute("aria-expanded", String(open));
    if (open) $("#font").focus();
  };
  $("#comfortToggle").addEventListener("click", () => toggle());
  $("[data-close=comfort]").addEventListener("click", () => toggle(false));
  document.addEventListener("keydown", (e) => {
    if (e.altKey && e.key.toLowerCase() === "c") { e.preventDefault(); toggle(); }
    if (e.key === "Escape" && !drawer.hidden) toggle(false);
  });
}

/* ---------- Reading ruler ---------- */
let rulerY = innerHeight / 2;
function placeRuler() {
  const band = comfort.size * comfort.lineHeight * 1.35;
  $("#rulerTop").style.height = `${Math.max(0, rulerY - band / 2)}px`;
  $("#rulerBottom").style.height = `${Math.max(0, innerHeight - rulerY - band / 2)}px`;
}
function setRuler(on) {
  $("#rulerTop").hidden = $("#rulerBottom").hidden = !on;
  if (on) placeRuler();
}
addEventListener("mousemove", (e) => { if (comfort.ruler) { rulerY = e.clientY; placeRuler(); } }, { passive: true });
addEventListener("resize", () => comfort.ruler && placeRuler());

/* ---------- Library ---------- */
function renderLibrary() {
  const list = $("#docList");
  list.innerHTML = state.docs.map((d) => {
    const s = stats(d.text);
    const m = d.cards?.length ? ` · ${mastery(d.cards)}% learned` : "";
    return `<li class="${d.id === state.currentId ? "active" : ""}">
      <button class="open" data-id="${d.id}" aria-current="${d.id === state.currentId}"><span class="t">${esc(d.title)}</span><span class="s">${s.minutes} min read${m}</span></button>
      <button class="icon-btn del" data-del="${d.id}" aria-label="Remove ${esc(d.title)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 11v6M14 11v6M7 7l1 12h8l1-12M9 7V4h6v3"/></svg></button>
    </li>`;
  }).join("");
}

function openDoc(id) {
  speaker.stop();
  readAlongStop();
  state.currentId = id;
  state.view = "original";
  state.startWord = 0;
  state.selection = "";
  store.save();
  render();
  $("#library").classList.remove("open");
  $("#main").scrollTo?.(0, 0);
  scrollTo({ top: 0 });
}

function addDoc({ title, text, subject = "" }) {
  const doc = { id: uid(), title: title || firstWords(text), subject, text, created: Date.now(), cards: [] };
  state.docs.unshift(doc);
  openDoc(doc.id);
  toast("Added to your library.");
}
const firstWords = (t) => t.trim().split(/\s+/).slice(0, 6).join(" ").replace(/[.,;:]$/, "") + "...";

function deleteDoc(id) {
  const d = state.docs.find((x) => x.id === id);
  if (!d || !confirm(`Remove "${d.title}" from your library? Its flashcards will be removed too.`)) return;
  state.docs = state.docs.filter((x) => x.id !== id);
  if (state.currentId === id) state.currentId = state.docs[0]?.id ?? null;
  store.save();
  render();
}

/* ---------- Reader ---------- */
let wordEls = [];
let paraModel = []; // [{ text, words: [{ start, end, el }] }]

function readingText() {
  const d = current();
  if (!d) return "";
  return state.view === "adapted" && d.adapted ? d.adapted.text : d.text;
}

function wordHTML(w) {
  if (comfort.syll && w.replace(/[^A-Za-z]/g, "").length >= 8) {
    return syllabify(w).map((p, k) => (k && !p.startsWith("-") ? '<span class="syl" aria-hidden="true">·</span>' : "") + esc(p)).join("");
  }
  const m = w.match(/^([^A-Za-z0-9]*)([A-Za-z0-9'’-]+)(.*)$/);
  if (!m) return esc(w);
  const n = m[2].length <= 3 ? 1 : Math.ceil(m[2].length * 0.45);
  return `${esc(m[1])}<b>${esc(m[2].slice(0, n))}</b>${esc(m[2].slice(n))}${esc(m[3])}`;
}

function renderReader() {
  const reader = $("#reader");
  const d = current();
  if (!d) return;
  const adapted = state.view === "adapted" && d.adapted;
  reader.classList.toggle("adapted", Boolean(adapted));
  const paras = paragraphs(readingText());
  paraModel = [];
  wordEls = [];
  let html = adapted ? `<span class="tag-adapted">${esc(adaptedLabel(d.adapted))}</span>` : "";
  let wi = 0;
  paras.forEach((p, pi) => {
    const words = [];
    let out = "";
    const re = /\S+/g;
    let m;
    let last = 0;
    while ((m = re.exec(p))) {
      out += esc(p.slice(last, m.index));
      out += `<span class="w" data-i="${wi}" data-p="${pi}">${wordHTML(m[0])}</span>`;
      words.push({ start: m.index, end: m.index + m[0].length, i: wi });
      wi++;
      last = m.index + m[0].length;
    }
    paraModel.push({ text: p, words });
    html += `<p>${out}</p>`;
  });
  reader.innerHTML = html;
  reader.lang = adapted?.language && adapted.language !== "English" ? langCode(adapted.language) : "en";
  reader.dir = /Arabic|Urdu/.test(adapted?.language ?? "") ? "rtl" : "ltr";
  wordEls = $$(".w", reader);
  const kp = $("#keyPoints");
  if (adapted && d.adapted.keyPoints?.length) {
    kp.hidden = false;
    $("ul", kp).innerHTML = d.adapted.keyPoints.map((k) => `<li>${esc(k)}</li>`).join("");
  } else kp.hidden = true;
}

const adaptedLabel = (a) => `${a.source === "ai" ? "AI" : "Offline"} simplified · ${{ age8: "Age 8", age12: "Age 12", age16: "Age 16", expert: "Expert" }[a.level] ?? ""}${a.language && a.language !== "English" ? " · " + a.language : ""}`;
const LANGS = { English: "en", Spanish: "es", French: "fr", Arabic: "ar", Hindi: "hi", Urdu: "ur", Bengali: "bn", Portuguese: "pt", "Mandarin Chinese": "zh", Swahili: "sw", Tagalog: "tl", Ukrainian: "uk" };
const langCode = (l) => LANGS[l] ?? "en";

function renderDoc() {
  const d = current();
  $("#welcome").hidden = Boolean(d);
  $("#doc").hidden = !d;
  if (!d) return;
  const s = stats(d.text);
  $("#docTitle").textContent = d.title;
  $("#docSubject").textContent = d.subject || "Reading";
  $("#docMeta").innerHTML = `${s.words} words · about ${s.minutes} min · <span class="badge" title="Estimated school grade level of the original text">Grade ${s.grade} reading level</span>`;
  $("#adaptedTab").disabled = !d.adapted;
  $$(".view-switch button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.view === state.view)));
  renderReader();
  renderStudyPanel();
  $("#selectionQuote").textContent = "Nothing selected yet. The whole reading will be used.";
  $("#answer").hidden = true;
}

function render() {
  if (!current() && state.docs.length && state.currentId !== null) state.currentId = state.docs[0].id;
  renderLibrary();
  renderDoc();
}

/* ---------- Read aloud ---------- */
const speaker = new Speaker({
  onWord(i) {
    $$(".w.now").forEach((el) => el.classList.remove("now"));
    const el = wordEls[i];
    if (!el) return;
    el.classList.add("now");
    for (let k = Math.max(0, i - 40); k < i; k++) wordEls[k]?.classList.add("done");
    state.startWord = i;
    if (comfort.followRead) {
      const r = el.getBoundingClientRect();
      if (r.top < 140 || r.bottom > innerHeight - 80) el.scrollIntoView({ block: "center", behavior: "smooth" });
      if (comfort.ruler) { rulerY = r.top + r.height / 2; placeRuler(); }
    }
  },
  onState(speaking) {
    $("#player").classList.toggle("speaking", speaking);
    $("#playBtn").setAttribute("aria-label", speaking ? "Pause (Space)" : "Read aloud (Space)");
  },
  onError(code) {
    toast(code === "not-allowed" ? "Your browser blocked read-aloud. Press the play button again." : "No voice is available for this language on this device. Try another voice.");
  },
  onEnd() {
    $$(".w.done, .w.now").forEach((el) => el.classList.remove("done", "now"));
    state.startWord = 0;
  },
});

function play() {
  if (!speaker.supported) return toast("Read-aloud isn't available in this browser. Try Chrome, Edge or Safari.");
  if (speaker.speaking) return speaker.pause();
  if (speaker.paused) return speaker.resume();
  const lang = state.view === "adapted" ? current()?.adapted?.language : "English";
  speaker.speak(paraModel, state.startWord, { rate: Number($("#rate").value), voiceURI: $("#voice").value, lang: langCode(lang || "English") });
}

function fillVoices() {
  const sel = $("#voice");
  const voices = speaker.voices();
  if (!voices.length) return;
  const keep = sel.value || localStorage.getItem("lumen.voice");
  voices.sort((a, b) => (b.lang.startsWith("en") - a.lang.startsWith("en")) || (b.localService - a.localService) || a.name.localeCompare(b.name));
  sel.innerHTML = `<option value="">Auto voice</option>` + voices.map((v) => `<option value="${esc(v.voiceURI)}">${esc(v.name.replace(/^Microsoft |^Google /, ""))} (${esc(v.lang)})</option>`).join("");
  if (keep && voices.some((v) => v.voiceURI === keep)) sel.value = keep;
}

function readAlongStop() { try { readAlong?.stop(); } catch { /* not started yet */ } }

/* ---------- Word help ---------- */
const pop = $("#wordPop");
async function defineWord(el) {
  const raw = el.textContent.replace(/·/g, "");
  const word = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
  if (!word) return;
  const para = paraModel[Number(el.dataset.p)]?.text ?? "";
  const r = el.getBoundingClientRect();
  pop.style.left = `${Math.min(scrollX + r.left, scrollX + innerWidth - 340)}px`;
  pop.style.top = r.bottom + 230 > innerHeight ? `${scrollY + r.top - 8}px` : `${scrollY + r.bottom + 8}px`;
  pop.style.transform = r.bottom + 230 > innerHeight ? "translateY(-100%)" : "";
  pop.hidden = false;
  pop.innerHTML = `<h4>${esc(word)}</h4><p class="muted">Looking it up...</p>`;
  speaker.say(word, { rate: 0.85 });
  let html;
  try {
    const j = await ai("define", { word, context: sentenceAround(para, word) });
    if (j) {
      html = `<h4>${esc(j.word || word)} ${sayBtn}</h4><p class="say">${esc(j.say ?? "")}</p><p>${esc(j.meaning ?? "")}</p>${j.example ? `<p class="ex">"${esc(j.example)}"</p>` : ""}<p class="src">Explained by AI for this sentence</p>`;
    }
  } catch { /* fall back to the dictionary below */ }
  if (!html) {
    try {
      const r2 = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word.toLowerCase())}`);
      const j = r2.ok ? await r2.json() : null;
      const e = j?.[0];
      const m = e?.meanings?.[0];
      const def = m?.definitions?.[0];
      html = def
        ? `<h4>${esc(e.word)} ${sayBtn}</h4><p class="say">${esc(e.phonetic ?? "")} · ${esc(m.partOfSpeech ?? "")}</p><p>${esc(def.definition)}</p>${def.example ? `<p class="ex">"${esc(def.example)}"</p>` : ""}<p class="src">From the Free Dictionary</p>`
        : `<h4>${esc(word)} ${sayBtn}</h4><p>No definition found. Try selecting the sentence and using <b>Ask</b>.</p>`;
    } catch {
      html = `<h4>${esc(word)} ${sayBtn}</h4><p>You're offline, so no definition. You can still hear the word.</p>`;
    }
  }
  if (!pop.hidden) pop.innerHTML = html;
  $(".say-btn", pop)?.addEventListener("click", () => speaker.say(word, { rate: 0.7 }));
}
const sayBtn = `<button class="icon-btn say-btn" aria-label="Say it again"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg></button>`;
function sentenceAround(text, word) {
  const i = text.indexOf(word);
  if (i < 0) return text.slice(0, 400);
  const a = Math.max(text.lastIndexOf(".", i) + 1, 0);
  const b = text.indexOf(".", i + word.length);
  return text.slice(a, b < 0 ? undefined : b + 1).trim();
}

/* ---------- Simplify ---------- */
async function doSimplify() {
  const d = current();
  if (!d) return;
  const level = $("input[name=level]:checked").value;
  const language = $("#language").value;
  const note = $("#simplifyNote");
  note.className = "note";
  note.textContent = "";
  await busy($("#simplifyBtn"), async () => {
    let result;
    try {
      const j = await ai("simplify", { text: d.text, level, language });
      if (j?.text) result = { text: j.text, keyPoints: j.keyPoints ?? [], level, language, source: "ai" };
    } catch (e) {
      note.className = "note warn";
      note.textContent = `${e.message} Using the offline version instead.`;
    }
    if (!result) {
      result = { text: simplify(d.text), keyPoints: keyPoints(d.text, 5), level, language: "English", source: "offline" };
      if (!note.textContent) note.textContent = language !== "English"
        ? "Translation needs AI. Here is an offline simplified version in English: plainer words, shorter sentences and key points."
        : "Offline version: plainer words, shorter sentences and key points. With AI on, Lumen fully rewrites it for your level.";
    } else note.textContent = "Done. Switch between Original and Simplified at the top.";
    d.adapted = result;
    state.view = "adapted";
    store.save();
    speaker.stop();
    state.startWord = 0;
    renderDoc();
  });
}

/* ---------- Study ---------- */
function renderStudyPanel() {
  const d = current();
  const cards = d?.cards ?? [];
  const due = dueCards(cards).length;
  const pct = mastery(cards);
  $("#masteryRing").style.setProperty("--p", pct);
  $("#masteryPct").textContent = `${pct}%`;
  $("#deckCount").textContent = cards.length ? `${cards.length} flashcards` : "No cards yet";
  $("#dueCount").textContent = cards.length ? (due ? `${due} ready to review now` : "All caught up. Come back later.") : "Make cards from this reading.";
  $("#reviewBtn").disabled = !cards.length;
  $("#quizBtn").disabled = cards.filter((c) => c.wrong?.length >= 2).length < 3;
  $("#cardsBtn").textContent = cards.length ? "Make new flashcards" : "Make flashcards";
}

async function doCards() {
  const d = current();
  if (!d) return;
  const note = $("#cardsNote");
  note.className = "note";
  note.textContent = "";
  if (d.cards?.length && !confirm("Replace your current flashcards for this reading? Your progress on them will reset.")) return;
  await busy($("#cardsBtn"), async () => {
    let cards;
    try {
      const j = await ai("cards", { text: d.text, count: 8 });
      if (j?.cards?.length) cards = j.cards;
    } catch (e) {
      note.className = "note warn";
      note.textContent = `${e.message} Using offline cards instead.`;
    }
    if (!cards) {
      cards = makeCards(d.text, 8);
      if (!note.textContent) note.textContent = "Made offline from the key sentences. With AI on, the questions are smarter.";
    } else note.textContent = `Made ${cards.length} cards with AI.`;
    if (!cards.length) { note.textContent = "This reading is too short to make cards from."; return; }
    d.cards = cards.map((c) => newCard({ id: uid(), q: c.q, a: c.a, wrong: (c.wrong ?? []).slice(0, 3) }));
    store.save();
    renderStudyPanel();
    renderLibrary();
  });
}

const studyDialog = $("#studyDialog");
const stage = $("#studyStage");
let studyKeys = null;

function openStudy(title) {
  $("#studyTitle").textContent = title;
  speaker.stop();
  studyDialog.showModal();
}
function closeStudy() {
  studyKeys = null;
  studyDialog.close();
  renderStudyPanel();
  renderLibrary();
}
$("#studyClose").addEventListener("click", closeStudy);
studyDialog.addEventListener("close", () => { studyKeys = null; renderStudyPanel(); renderLibrary(); });
studyDialog.addEventListener("keydown", (e) => studyKeys?.(e));

function startReview() {
  const d = current();
  let queue = dueCards(d.cards);
  const practice = !queue.length;
  if (practice) queue = shuffle(d.cards).slice(0, 8);
  let n = 0;
  const total = queue.length;
  openStudy(practice ? "Practice round" : "Review");
  const show = () => {
    if (!queue.length) return finish();
    const c = queue[0];
    $("#studyProgress").textContent = `${n + 1} / ${total}`;
    stage.innerHTML = `
      <div class="card3d" id="flip"><div class="inner" role="button" tabindex="0" aria-label="Flip card (Space)">
        <div class="face front"><small>Question</small><div>${esc(c.q)}</div></div>
        <div class="face back"><small>Answer</small><div>${esc(c.a)}</div></div>
      </div></div>
      <div class="grade" hidden>
        <button class="btn again" data-g="again">Again <kbd>1</kbd></button>
        <button class="btn good" data-g="good">Got it <kbd>2</kbd></button>
        <button class="btn easy" data-g="easy">Easy <kbd>3</kbd></button>
      </div>
      <p class="muted" id="flipHint" style="text-align:center">Think of the answer, then tap the card or press Space.</p>
      <div style="text-align:center"><button class="btn small" id="hearQ">Hear it</button></div>`;
    const flip = $("#flip");
    const turn = () => {
      flip.classList.add("flipped");
      $(".grade", stage).hidden = false;
      $("#flipHint").hidden = true;
    };
    $(".inner", flip).addEventListener("click", turn);
    $("#hearQ").addEventListener("click", () => speaker.say(flip.classList.contains("flipped") ? c.a : c.q));
    const grade = (g) => {
      const idx = d.cards.findIndex((x) => x.id === c.id);
      d.cards[idx] = review(d.cards[idx], g);
      store.save();
      progress.log("cards");
      queue.shift();
      if (g === "again") queue.push(d.cards[idx]);
      else n++;
      show();
    };
    $$(".grade button", stage).forEach((b) => b.addEventListener("click", () => grade(b.dataset.g)));
    studyKeys = (e) => {
      if (e.key === " " && !flip.classList.contains("flipped")) { e.preventDefault(); turn(); }
      else if (flip.classList.contains("flipped") && ["1", "2", "3"].includes(e.key)) grade(["again", "good", "easy"][Number(e.key) - 1]);
    };
    $(".inner", flip).focus();
  };
  const finish = () => {
    $("#studyProgress").textContent = "";
    stage.innerHTML = `<div class="result"><div class="big">${mastery(d.cards)}%</div><p>of this reading learned. Nice work.</p><p class="muted">Cards you found easy come back in a few days; tricky ones come back sooner.</p><button class="btn primary" id="doneBtn">Done</button></div>`;
    $("#doneBtn").addEventListener("click", closeStudy);
    studyKeys = null;
    if (mastery(d.cards) >= 60) confetti();
  };
  show();
}

function startQuiz() {
  const d = current();
  const pool = shuffle(d.cards.filter((c) => c.wrong?.length >= 2)).slice(0, 6);
  let i = 0;
  let score = 0;
  openStudy("Quick quiz");
  const show = () => {
    if (i >= pool.length) return finish();
    const c = pool[i];
    const options = shuffle([c.a, ...c.wrong.slice(0, 3)]);
    $("#studyProgress").textContent = `${i + 1} / ${pool.length}`;
    stage.innerHTML = `<p class="quiz-q">${esc(c.q)}</p>
      <div class="options">${options.map((o, k) => `<button data-o="${k}"><kbd>${k + 1}</kbd><span>${esc(o)}</span></button>`).join("")}</div>
      <p class="feedback" aria-live="polite"></p>
      <div style="text-align:right"><button class="btn primary" id="nextQ" hidden>Next</button></div>`;
    let answered = false;
    const pick = (k) => {
      if (answered) return;
      answered = true;
      const right = options[k] === c.a;
      if (right) score++;
      $$(".options button", stage).forEach((b, j) => {
        b.disabled = true;
        if (options[j] === c.a) b.classList.add("right");
        else if (j === k) b.classList.add("wrong");
      });
      $(".feedback", stage).textContent = right ? "Correct!" : `Not quite. The answer is: ${c.a}`;
      const idx = d.cards.findIndex((x) => x.id === c.id);
      d.cards[idx] = review(d.cards[idx], right ? "good" : "again");
      store.save();
      progress.log("cards");
      $("#nextQ").hidden = false;
      $("#nextQ").focus();
    };
    $$(".options button", stage).forEach((b) => b.addEventListener("click", () => pick(Number(b.dataset.o))));
    $("#nextQ").addEventListener("click", () => { i++; show(); });
    studyKeys = (e) => {
      const k = Number(e.key) - 1;
      if (!answered && k >= 0 && k < options.length) pick(k);
    };
    $(".options button", stage).focus();
  };
  const finish = () => {
    const pct = Math.round((score / pool.length) * 100);
    $("#studyProgress").textContent = "";
    stage.innerHTML = `<div class="result"><div class="big">${score} / ${pool.length}</div><p>${pct >= 80 ? "Brilliant. You really know this." : pct >= 50 ? "Good going. Review the tricky cards and try again." : "That's okay: every try helps it stick. Review the cards, then have another go."}</p>
      <div class="welcome-actions" style="justify-content:center;margin:16px 0 0"><button class="btn" id="againQuiz">Try again</button><button class="btn primary" id="doneBtn">Done</button></div></div>`;
    $("#doneBtn").addEventListener("click", closeStudy);
    $("#againQuiz").addEventListener("click", () => { studyDialog.close(); startQuiz(); });
    studyKeys = null;
    if (pct >= 80) confetti();
  };
  show();
}

function confetti() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const colors = ["#d0582a", "#2c6e6f", "#ffd15c", "#2f8a55", "#7aa7ff"];
  for (let k = 0; k < 60; k++) {
    const c = document.createElement("i");
    c.className = "confetti";
    c.style.left = `${Math.random() * 100}vw`;
    c.style.background = colors[k % colors.length];
    c.style.animationDelay = `${Math.random() * 0.5}s`;
    c.style.animationDuration = `${1.4 + Math.random()}s`;
    document.body.append(c);
    setTimeout(() => c.remove(), 2600);
  }
}

/* ---------- Ask ---------- */
function trackSelection() {
  const sel = getSelection();
  const reader = $("#reader");
  if (!sel || sel.isCollapsed || !reader.contains(sel.anchorNode)) return;
  const text = sel.toString().replace(/·/g, "").replace(/\s+/g, " ").trim();
  if (text.length < 3) return;
  state.selection = text.slice(0, 3000);
  $("#selectionQuote").textContent = state.selection.length > 300 ? state.selection.slice(0, 300) + "..." : state.selection;
}

async function doAsk() {
  const d = current();
  if (!d) return;
  const passage = state.selection || readingText();
  const question = $("#question").value.trim();
  const box = $("#answer");
  await busy($("#askBtn"), async () => {
    let answer;
    let source = "AI";
    try {
      const j = await ai("explain", { text: passage, question });
      answer = j?.answer;
    } catch (e) { toast(e.message); }
    if (!answer) {
      source = "Offline";
      const pts = keyPoints(passage, 3);
      answer = `${state.ai ? "" : "AI is off, so here is the simplest version Lumen can make offline:\n\n"}${simplify(passage).slice(0, 900)}${pts.length > 1 ? "\n\nMain ideas:\n• " + pts.join("\n• ") : ""}`;
    }
    box.hidden = false;
    box.innerHTML = `<div>${esc(answer).replace(/\n/g, "<br>")}</div><button class="btn small speak">Read answer aloud</button><p class="note">${source} answer</p>`;
    $(".speak", box).addEventListener("click", () => speaker.say(answer));
  });
}

/* ---------- Add reading ---------- */
const addDialog = $("#addDialog");
function openAdd() {
  $("#addTitleInput").value = "";
  $("#addText").value = "";
  $("#addNote").textContent = "";
  $("#sampleLinks").innerHTML = SAMPLES.map((s) => `<button type="button" data-sample="${s.id}">${esc(s.title)}</button>`).join("");
  addDialog.showModal();
  $("#addText").focus();
}

function openSample(id) {
  const s = SAMPLES.find((x) => x.id === id);
  if (!s) return;
  addDialog.open && addDialog.close();
  const existing = state.docs.find((d) => d.id === s.id);
  if (existing) return openDoc(existing.id);
  state.docs.unshift({ ...s, created: Date.now(), cards: [] });
  openDoc(s.id);
}

addDialog.addEventListener("close", () => {
  if (addDialog.returnValue !== "save") return;
  const text = $("#addText").value.trim();
  if (text.length < 20) return toast("Please paste a bit more text (at least a sentence or two).");
  addDoc({ title: $("#addTitleInput").value.trim(), text });
});

async function readPdf(file) {
  const pdfjs = await import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages = [];
  for (let p = 1; p <= Math.min(pdf.numPages, 40); p++) {
    const content = await (await pdf.getPage(p)).getTextContent();
    let page = "";
    let lastY;
    for (const item of content.items) {
      const y = item.transform?.[5];
      if (lastY !== undefined && Math.abs(y - lastY) > 14) page += "\n";
      else if (page && !page.endsWith(" ")) page += " ";
      page += item.str;
      if (item.hasEOL) page += "\n";
      lastY = y;
    }
    pages.push(page);
  }
  const text = pages.join("\n\n")
    .replace(/-\n(?=[a-z])/g, "")
    .replace(/([^.!?:\n])\n(?=[a-z])/g, "$1 ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n");
  return { text, note: pdf.numPages > 40 ? `This PDF has ${pdf.numPages} pages: Lumen loaded the first 40.` : `Loaded ${pdf.numPages} page${pdf.numPages > 1 ? "s" : ""}.` };
}

$("#fileInput").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  const note = $("#addNote");
  note.className = "note";
  note.textContent = `Reading ${file.name}...`;
  try {
    let text;
    if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") {
      const r = await readPdf(file);
      text = r.text;
      note.textContent = r.note + " Check the text below, then add it.";
    } else {
      text = await file.text();
      note.textContent = "Loaded. Check the text below, then add it.";
    }
    if (!text.trim()) throw new Error("No text found. If it's a scanned PDF, take a photo of the page instead.");
    $("#addText").value = text.trim();
    $("#addTitleInput").value ||= file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
  } catch (err) {
    note.className = "note warn";
    note.textContent = err.message || "Couldn't read that file.";
  }
});

async function compressImage(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85).split(",")[1];
}

$("#photoInput").addEventListener("click", (e) => {
  if (!state.ai) {
    e.preventDefault();
    const note = $("#addNote");
    note.className = "note warn";
    note.textContent = "Reading photos needs AI, which is off on this server. You can paste the text instead.";
  }
});
$("#photoInput").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  const note = $("#addNote");
  note.className = "note";
  note.textContent = "Reading your photo with AI...";
  try {
    const image = await compressImage(file);
    const j = await ai("ocr", { image, mediaType: "image/jpeg" });
    $("#addText").value = j.text ?? "";
    $("#addTitleInput").value ||= j.title ?? "";
    note.textContent = "Done. Check the text below for mistakes, then add it.";
  } catch (err) {
    note.className = "note warn";
    note.textContent = err.message;
  }
});

/* ---------- Focus timer ---------- */
const focus = { mode: "focus", left: 25 * 60, timer: null };
function fmt(s) { return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; }
function paintFocus() {
  const btn = $("#focusBtn");
  btn.classList.toggle("running", Boolean(focus.timer) && focus.mode === "focus");
  btn.classList.toggle("break", focus.mode === "break");
  $("#focusTime").textContent = `${focus.mode === "break" ? "Break" : "Focus"} ${fmt(focus.left)}`;
  btn.setAttribute("aria-label", focus.timer ? `Pause timer, ${fmt(focus.left)} left` : `Start ${focus.mode} timer`);
  document.title = focus.timer ? `${fmt(focus.left)} · Lumen` : "Lumen: read, hear and remember anything";
}
const BREAK_TIPS = [
  "Stand up and stretch your arms above your head.",
  "Look at something far away for 20 seconds to rest your eyes.",
  "Have a glass of water.",
  "Take 5 slow breaths: in for 4, out for 6.",
  "Walk around the room once and roll your shoulders.",
];
function chime() {
  try {
    const ctx = new AudioContext();
    [660, 880].forEach((f, k) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + k * 0.25);
      g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + k * 0.25 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + k * 0.25 + 0.6);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + k * 0.25);
      o.stop(ctx.currentTime + k * 0.25 + 0.7);
    });
  } catch { /* sound is optional */ }
}
function tick() {
  focus.left--;
  if (focus.left <= 0) {
    chime();
    if (focus.mode === "focus") {
      focus.mode = "break";
      focus.left = 5 * 60;
      const tip = BREAK_TIPS[Math.floor(Math.random() * BREAK_TIPS.length)];
      speaker.stop();
      toast(`Great focus! Time for a 5-minute break. ${tip}`, 9000);
    } else {
      focus.mode = "focus";
      focus.left = 25 * 60;
      clearInterval(focus.timer);
      focus.timer = null;
      toast("Break's over. Ready for another focus session when you are.", 6000);
    }
  }
  paintFocus();
}
$("#focusBtn").addEventListener("click", () => {
  if (focus.timer) { clearInterval(focus.timer); focus.timer = null; }
  else { focus.timer = setInterval(tick, 1000); if (focus.mode === "focus" && focus.left === 25 * 60) toast("Focus on. Lumen will tell you when to take a break."); }
  paintFocus();
});
$("#focusBtn").addEventListener("dblclick", () => {
  clearInterval(focus.timer);
  Object.assign(focus, { mode: "focus", left: 25 * 60, timer: null });
  paintFocus();
});

/* ---------- Events ---------- */
function bind() {
  $("#docList").addEventListener("click", (e) => {
    const del = e.target.closest("[data-del]");
    if (del) return deleteDoc(del.dataset.del);
    const open = e.target.closest("[data-id]");
    if (open) openDoc(open.dataset.id);
  });
  $("#newDocBtn").addEventListener("click", openAdd);
  document.addEventListener("click", (e) => {
    const s = e.target.closest("[data-sample]");
    if (s) { e.preventDefault(); openSample(s.dataset.sample); }
    if (e.target.closest("[data-open-add]")) openAdd();
    if (!pop.hidden && !pop.contains(e.target) && !e.target.closest(".w")) pop.hidden = true;
  });
  $("#libToggle").addEventListener("click", () => {
    const lib = $("#library");
    lib.classList.toggle("open");
    $("#libToggle").setAttribute("aria-expanded", String(lib.classList.contains("open")));
  });

  $$(".view-switch button").forEach((b) => b.addEventListener("click", () => {
    if (b.disabled) return;
    speaker.stop();
    readAlongStop();
    state.view = b.dataset.view;
    state.startWord = 0;
    renderDoc();
  }));

  const reader = $("#reader");
  let clickTimer;
  reader.addEventListener("click", (e) => {
    const w = e.target.closest(".w");
    if (!w || getSelection()?.toString().length > 2) return;
    clearTimeout(clickTimer);
    clickTimer = setTimeout(() => {
      const i = Number(w.dataset.i);
      state.startWord = i;
      $$(".w.now, .w.done").forEach((el) => el.classList.remove("now", "done"));
      w.classList.add("now");
      if (speaker.speaking || speaker.paused) { speaker.stop(); play(); }
    }, 250);
  });
  reader.addEventListener("dblclick", (e) => {
    const w = e.target.closest(".w");
    if (!w) return;
    clearTimeout(clickTimer);
    getSelection()?.removeAllRanges();
    defineWord(w);
  });
  reader.addEventListener("mouseup", trackSelection);
  reader.addEventListener("keyup", trackSelection);
  reader.addEventListener("keydown", (e) => {
    if (comfort.ruler && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      rulerY += (e.key === "ArrowDown" ? 1 : -1) * comfort.size * comfort.lineHeight;
      if (rulerY > innerHeight - 100) { scrollBy(0, comfort.size * comfort.lineHeight); rulerY = innerHeight - 100; }
      if (rulerY < 120) { scrollBy(0, -comfort.size * comfort.lineHeight); rulerY = 120; }
      placeRuler();
    }
  });

  $("#playBtn").addEventListener("click", play);
  $("#stopBtn").addEventListener("click", () => speaker.stop());
  $("#rate").addEventListener("input", (e) => {
    $("#rateOut").textContent = `${Number(e.target.value).toFixed(1)}x`;
    localStorage.setItem("lumen.rate", e.target.value);
    if (speaker.speaking) { speaker.stop(); play(); }
  });
  $("#voice").addEventListener("change", (e) => {
    localStorage.setItem("lumen.voice", e.target.value);
    if (speaker.speaking) { speaker.stop(); play(); }
  });
  document.addEventListener("keydown", (e) => {
    const typing = /INPUT|TEXTAREA|SELECT|BUTTON/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
    if (e.key === " " && !typing && !studyDialog.open && !addDialog.open && current()) { e.preventDefault(); play(); }
    if (e.key === "Escape") pop.hidden = true;
  });

  $$(".tabs button").forEach((t) => t.addEventListener("click", () => {
    $$(".tabs button").forEach((x) => x.setAttribute("aria-selected", String(x === t)));
    $$(".panel").forEach((p) => (p.hidden = p.dataset.panel !== t.dataset.tab));
  }));
  $("#simplifyBtn").addEventListener("click", doSimplify);
  $("#cardsBtn").addEventListener("click", doCards);
  $("#reviewBtn").addEventListener("click", startReview);
  $("#quizBtn").addEventListener("click", startQuiz);
  $("#askBtn").addEventListener("click", doAsk);
}

/* ---------- Shared context for feature modules ---------- */
const ctx = {
  $, $$, esc, toast, speaker, store, state, current, ai, busy, confetti,
  wordEls: () => wordEls,
  words: () => paraModel.flatMap((p) => p.words.map((w) => ({ text: p.text.slice(w.start, w.end), i: w.i }))),
  speechLang: () => {
    const l = state.view === "adapted" ? current()?.adapted?.language : "English";
    return { en: "en-US", es: "es-ES", fr: "fr-FR", ar: "ar-SA", hi: "hi-IN", ur: "ur-PK", bn: "bn-IN", pt: "pt-BR", zh: "zh-CN", sw: "sw-KE", tl: "fil-PH", uk: "uk-UA" }[langCode(l || "English")] ?? "en-US";
  },
  openStudy, closeStudy,
  stage: () => stage,
  addPracticeCards(list) {
    const d = current();
    if (!d) return;
    d.cards = [...(d.cards ?? []), ...list.map((w) => newCard({ id: uid(), q: `Read this word aloud, then tap "Hear it" to check: ${w}`, a: syllabify(w).join(" · "), wrong: [] }))];
    store.save();
    renderStudyPanel();
    renderLibrary();
  },
  applyComfort: (c) => { comfort = { ...comfort, ...c }; applyComfort(true); },
  getComfort: () => ({ ...comfort }),
  setRate: (r) => { $("#rate").value = r; $("#rateOut").textContent = `${Number(r).toFixed(1)}x`; localStorage.setItem("lumen.rate", r); },
  render, openDoc, addDocRaw: (doc) => { state.docs.unshift(doc); openDoc(doc.id); },
  progress,
};
export { ctx };

/* ---------- Start ---------- */
const rate = localStorage.getItem("lumen.rate");
if (rate) { $("#rate").value = rate; $("#rateOut").textContent = `${Number(rate).toFixed(1)}x`; }
bindComfort();
bind();
applyComfort(false);
render();
fillVoices();
speaker.onVoices(fillVoices);
checkAI();
paintFocus();
const readAlong = initReadAlong(ctx);
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
