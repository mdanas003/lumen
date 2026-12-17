// Offline text tools: no network, no AI. Pure functions so they can be unit tested in Node.

const STOP = new Set(`a about above after again against all also am an and any are as at be because been before being below between both but by can could did do does doing down during each either else even ever every few for from further had has have having he her here hers herself him himself his how however i if in into is it its itself just let like made make many may me might more most much must my myself no nor not now of off often on once one only or other our ours ourselves out over own per rather same she should since so some such than that the their theirs them themselves then there these they this those through thus to too under until up upon us use used using very via was we were what when where which while who whom whose why will with within without would yet you your yours yourself also called known each two three new first second`.split(/\s+/));

// Hard word -> plain word. Kept small and safe: each swap keeps the meaning in normal study text.
export const PLAIN = {
  utilize: "use", utilise: "use", utilizes: "uses", utilises: "uses", utilized: "used", utilised: "used",
  approximately: "about", numerous: "many", sufficient: "enough", insufficient: "not enough",
  commence: "start", commences: "starts", commenced: "started", terminate: "end", terminated: "ended",
  obtain: "get", obtains: "gets", obtained: "got", acquire: "get", acquired: "got", require: "need",
  requires: "needs", required: "needed", demonstrate: "show", demonstrates: "shows", demonstrated: "showed",
  assist: "help", assists: "helps", assistance: "help", additional: "extra", subsequently: "later",
  consequently: "so", therefore: "so", nevertheless: "but", furthermore: "also", moreover: "also",
  facilitate: "help", facilitates: "helps", indicate: "show", indicates: "shows", indicated: "showed",
  modify: "change", modified: "changed", modification: "change", component: "part", components: "parts",
  individuals: "people", individual: "person", purchase: "buy", purchased: "bought", reside: "live",
  resides: "lives", inquire: "ask", attempt: "try", attempts: "tries", attempted: "tried",
  primary: "main", principal: "main", initial: "first", initially: "at first", ultimately: "in the end",
  frequently: "often", occasionally: "sometimes", rapidly: "quickly", substantial: "large",
  significant: "important", significantly: "a lot", comprehend: "understand", constitute: "make up",
  constitutes: "makes up", eliminate: "remove", eliminated: "removed", inadequate: "not enough",
  prior: "earlier", regarding: "about", concerning: "about", whereas: "while", commonly: "often",
  possess: "have", possesses: "has", possessed: "had", transform: "change", transforms: "changes",
  transformed: "changed", sufficiently: "enough", accumulate: "build up", accumulates: "builds up",
  originate: "start", originated: "started", emerge: "appear", emerged: "appeared", diminish: "shrink",
  enormous: "huge", minuscule: "tiny", abundant: "plentiful", vital: "very important", essential: "needed",
};

export function splitSentences(text) {
  return String(text)
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.!?])\s+(?=["'(\[]?[A-Z0-9])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function paragraphs(text) {
  return String(text).replace(/\r\n?/g, "\n").split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean);
}

const matchCase = (src, word) => (src[0] === src[0].toUpperCase() ? word[0].toUpperCase() + word.slice(1) : word);

export function plainWords(sentence) {
  return sentence.replace(/\b[A-Za-z]+\b/g, (w) => {
    const swap = PLAIN[w.toLowerCase()];
    return swap ? matchCase(w, swap) : w;
  });
}

// Split a long sentence at natural joins so each part carries one idea.
export function splitLong(sentence, maxWords = 22) {
  if (sentence.split(/\s+/).length <= maxWords) return [sentence];
  const end = /[.!?]$/.test(sentence) ? sentence.slice(-1) : ".";
  const body = sentence.replace(/[.!?]$/, "");
  const parts = body
    .split(/;\s+|,\s+(?=(?:and|but|so|which|while|because|although|whereas)\b)|\s+-\s+|\s+—\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2) return [sentence];
  return parts.map((p) => {
    let s = p.replace(/^(and|but|so|while|whereas)\s+/i, (m) => (/^but/i.test(m) ? "But " : /^so/i.test(m) ? "So " : ""));
    s = s.replace(/^which\s+/i, "This ");
    s = s.replace(/^because\s+/i, "This is because ");
    s = s.replace(/^although\s+/i, "Even so, ");
    s = s[0].toUpperCase() + s.slice(1);
    return s + end;
  });
}

export function simplify(text) {
  return paragraphs(text)
    .map((p) => splitSentences(p).flatMap((s) => splitLong(plainWords(s))).join(" "))
    .join("\n\n");
}

export function words(text) {
  return (String(text).toLowerCase().match(/[a-z][a-z'-]+/g) ?? []).filter((w) => w.length > 2 && !STOP.has(w));
}

export function keywords(text, n = 12) {
  const freq = new Map();
  for (const w of words(text)) freq.set(w, (freq.get(w) ?? 0) + 1);
  return [...freq.entries()].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length).slice(0, n).map(([w]) => w);
}

// Extractive summary: score sentences by keyword weight, keep the best in their original order.
export function keyPoints(text, n = 5) {
  const sentences = splitSentences(text).filter((s) => s.split(/\s+/).length >= 5);
  if (!sentences.length) return [];
  const freq = new Map();
  for (const w of words(text)) freq.set(w, (freq.get(w) ?? 0) + 1);
  const scored = sentences.map((s, i) => {
    const ws = words(s);
    const score = ws.reduce((t, w) => t + (freq.get(w) ?? 0), 0) / Math.sqrt(ws.length + 1) + (i === 0 ? 2 : 0);
    return { s, i, score };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(n, sentences.length))
    .sort((a, b) => a.i - b.i)
    .map((x) => plainWords(x.s));
}

const DEF = /^((?:The|A|An)\s+)?([A-Z]?[\w\s-]{2,40}?)\s+(is|are|was|were|means|refers to)\s+(?:(?:a|an|the)\s+)?(.{12,})$/;

// Keep the first clause of a long answer so a card tests one idea.
export function trimAnswer(a, maxWords = 16) {
  let out = a.replace(/[.!?]$/, "");
  if (out.split(/\s+/).length > maxWords) out = out.split(/;\s+|,\s+(?:which|and|while|where|so|because)\b|,\s+(?=principally|mainly|including)/)[0];
  if (out.split(/\s+/).length > maxWords + 6) out = out.split(/\s+/).slice(0, maxWords).join(" ") + "...";
  return out;
}

const looksLikeTerm = (w) => w.length > 3 && !/(?:ing|ed|ly|ous|ive|ful|able)$/.test(w);

// Flashcards from the text: definition sentences become "What is X?", others become fill-in-the-blank.
export function makeCards(text, count = 8) {
  const sentences = splitSentences(text).filter((s) => {
    const n = s.split(/\s+/).length;
    return n >= 6 && n <= 45;
  });
  const keys = keywords(text, 40).filter(looksLikeTerm);
  const cased = new Map();
  for (const w of String(text).match(/[A-Za-z][A-Za-z'-]+/g) ?? []) {
    const k = w.toLowerCase();
    if (!cased.has(k) || /^[a-z]/.test(cased.get(k))) cased.set(k, w);
  }
  const defs = [];
  const used = new Set();
  for (const s of sentences) {
    const m = s.match(DEF);
    if (!m || m[2].split(/\s+/).length > 5) continue;
    const term = ((m[1] ?? "").toLowerCase() + m[2].trim()).trim();
    const key = m[2].trim().toLowerCase();
    if (used.has(key) || STOP.has(key)) continue;
    used.add(key);
    const verb = m[3];
    const q = verb === "means" ? `What does ${term} mean?` : verb === "refers to" ? `What does ${term} refer to?` : `What ${/are|were/.test(verb) ? "are" : "is"} ${term}?`;
    defs.push({ q: q[0] + q.slice(1), a: trimAnswer(m[4]), kind: "def" });
  }
  const cloze = [];
  for (const s of keyPoints(text, count * 3)) {
    if (defs.length + cloze.length >= count) break;
    const target = keys.find((k) => !used.has(k) && new RegExp(`\\b${k}\\b`, "i").test(s));
    if (!target) continue;
    used.add(target);
    const blank = s.replace(new RegExp(`\\b${target}\\b`, "i"), "_____");
    cloze.push({ q: `Fill the gap: ${blank}`, a: cased.get(target) ?? target, kind: "cloze" });
  }
  const cards = [...defs, ...cloze].slice(0, count);
  const defAnswers = defs.map((c) => c.a);
  const terms = keys.map((k) => cased.get(k) ?? k);
  return cards.map((c, i) => {
    const pool = c.kind === "def" && defAnswers.length >= 3 ? defAnswers : terms;
    const wrong = [];
    for (let k = 0; k < pool.length && wrong.length < 3; k++) {
      const pick = pool[(i * 5 + k) % pool.length];
      if (pick.toLowerCase() !== c.a.toLowerCase() && !wrong.includes(pick) && !c.q.toLowerCase().includes(pick.toLowerCase())) wrong.push(pick);
    }
    return { q: c.q, a: c.a, wrong };
  });
}

// Reading stats shown under the reader.
export function stats(text) {
  const ws = String(text).match(/\b[\w'-]+\b/g) ?? [];
  const sentences = Math.max(1, splitSentences(text).length);
  const syll = ws.reduce((t, w) => t + syllables(w), 0);
  const grade = 0.39 * (ws.length / sentences) + 11.8 * (syll / Math.max(1, ws.length)) - 15.59;
  return { words: ws.length, minutes: Math.max(1, Math.round(ws.length / 200)), grade: Math.max(1, Math.round(grade)) };
}

export function syllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (w.length <= 3) return 1;
  const groups = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "").match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups?.length ?? 1);
}
