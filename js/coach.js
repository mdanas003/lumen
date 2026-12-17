// Homework coach engine: pure functions, unit tested.
// Decodes homework questions, builds stage-by-stage plans and checkpoint questions,
// and measures how an answer was written (typed vs pasted, copied from the source).
import { keywords, splitSentences, keyPoints } from "./offline.js";

/* ---------- Question decoder ---------- */
export const COMMANDS = [
  { word: "to what extent", meaning: "Decide how far something is true. Give evidence for and against, then a clear judgement.", template: "argument" },
  { word: "evaluate", meaning: "Weigh up strengths and weaknesses, then give your own judgement backed by evidence.", template: "argument" },
  { word: "discuss", meaning: "Explore different sides or ideas, explain each, and finish with a balanced conclusion.", template: "argument" },
  { word: "assess", meaning: "Judge how important or successful something is, using evidence.", template: "argument" },
  { word: "argue", meaning: "Take a side and persuade the reader with reasons and evidence.", template: "argument" },
  { word: "justify", meaning: "Give strong reasons and evidence for a decision or answer.", template: "argument" },
  { word: "compare", meaning: "Show what is the same and what is different between two or more things.", template: "compare" },
  { word: "contrast", meaning: "Focus on the differences between two or more things.", template: "compare" },
  { word: "analyse", meaning: "Break it into parts and explain how they work or connect, and why.", template: "essay" },
  { word: "analyze", meaning: "Break it into parts and explain how they work or connect, and why.", template: "essay" },
  { word: "explain", meaning: "Say how or why something happens, with reasons (use words like because and so).", template: "short" },
  { word: "describe", meaning: "Say what something is like or what happens. Give details, no need to explain why.", template: "short" },
  { word: "outline", meaning: "Give the main points briefly, without much detail.", template: "short" },
  { word: "summarise", meaning: "Give the main points in a short, clear way.", template: "short" },
  { word: "summarize", meaning: "Give the main points in a short, clear way.", template: "short" },
  { word: "define", meaning: "Give the exact meaning of a word or idea.", template: "short" },
  { word: "investigate", meaning: "Plan and carry out a test, record results and draw a conclusion.", template: "lab" },
  { word: "experiment", meaning: "Plan and carry out a test, record results and draw a conclusion.", template: "lab" },
  { word: "write a story", meaning: "Create a narrative with a beginning, a problem, and an ending.", template: "story" },
  { word: "narrative", meaning: "Create a narrative with a beginning, a problem, and an ending.", template: "story" },
];

export const TEMPLATES = {
  short: { name: "Short answer", parts: [
    { title: "Answer the question directly", starter: "The main reason is..." },
    { title: "Give a reason or detail", starter: "This happens because..." },
    { title: "Add an example or evidence", starter: "For example,..." },
  ] },
  essay: { name: "Essay", parts: [
    { title: "Introduction: your main idea", starter: "This essay will show that..." },
    { title: "Point 1 with evidence", starter: "Firstly,... This shows that..." },
    { title: "Point 2 with evidence", starter: "Secondly,... This suggests..." },
    { title: "Point 3 with evidence", starter: "Finally,... This means..." },
    { title: "Conclusion: answer the question", starter: "Overall,..." },
  ] },
  argument: { name: "Argument (for, against, judgement)", parts: [
    { title: "Introduction: what you will decide", starter: "This essay will weigh up whether..." },
    { title: "Evidence for", starter: "On one hand,... For example,..." },
    { title: "Evidence against", starter: "On the other hand,... However,..." },
    { title: "Your judgement and why", starter: "Overall, I think... because..." },
  ] },
  compare: { name: "Compare and contrast", parts: [
    { title: "Introduce both things", starter: "Both A and B are..." },
    { title: "Similarities", starter: "One similarity is... Similarly,..." },
    { title: "Differences", starter: "However, A... whereas B..." },
    { title: "Conclusion: the most important difference", starter: "The biggest difference is... because..." },
  ] },
  lab: { name: "Lab report", parts: [
    { title: "Aim and prediction", starter: "The aim is to find out... I predict that... because..." },
    { title: "Method", starter: "First, I... Then I..." },
    { title: "Results", starter: "The results show that..." },
    { title: "Conclusion and evaluation", starter: "This shows that... To improve, I could..." },
  ] },
  story: { name: "Story", parts: [
    { title: "Opening: who and where", starter: "On a cold morning,..." },
    { title: "The problem", starter: "Suddenly,..." },
    { title: "Climax", starter: "At that moment,..." },
    { title: "Ending", starter: "In the end,..." },
  ] },
};

export function decodeQuestion(question) {
  const q = String(question).toLowerCase();
  const commands = COMMANDS.filter((c) => new RegExp(`\\b${c.word}`).test(q))
    .filter((c, i, all) => all.findIndex((x) => x.meaning === c.meaning) === i);
  const marks = Number(q.match(/(\d+)\s*(?:marks?|points?)\b/)?.[1]) || null;
  const wordsAsked = Number(q.match(/(\d{2,4})\s*words?\b/)?.[1]) || null;
  const template = commands[0]?.template ?? (wordsAsked >= 400 ? "essay" : "short");
  const targetWords = wordsAsked ?? (marks ? Math.min(900, Math.max(40, marks * 25)) : TEMPLATES[template].parts.length * 70);
  const STOP = /^(the|and|for|with|that|this|what|which|how|why|your|from|about|marks?|words?|explain|describe|evaluate|discuss|compare|contrast|analy[sz]e|outline|define|extent|justify|assess|argue|summari[sz]e)$/;
  const focus = [...new Set((q.match(/[a-z][a-z'-]{3,}/g) ?? []).filter((w) => !STOP.test(w)))].slice(0, 6);
  return { commands, marks, targetWords, template, focus };
}

/* ---------- Copy and process checks ---------- */
const toks = (t) => (String(t).toLowerCase().match(/[a-z0-9']+/g) ?? []);

// Share of the answer's 6-word runs that appear word for word in the source (0..1).
export function copiedRatio(answer, source, n = 6) {
  const a = toks(answer), s = toks(source);
  if (a.length < n || s.length < n) return 0;
  const grams = new Set();
  for (let i = 0; i + n <= s.length; i++) grams.add(s.slice(i, i + n).join(" "));
  let hit = 0, total = 0;
  for (let i = 0; i + n <= a.length; i++) { total++; if (grams.has(a.slice(i, i + n).join(" "))) hit++; }
  return total ? hit / total : 0;
}

// Which key terms the answer uses.
export function coverage(answer, terms) {
  const a = ` ${toks(answer).join(" ")} `;
  const used = terms.filter((t) => a.includes(` ${String(t).toLowerCase()}`));
  return { used, missing: terms.filter((t) => !used.includes(t)), ratio: terms.length ? used.length / terms.length : 1 };
}

// Writing-process record kept while the student types. Updated by the editor.
export function newProcess() { return { typed: 0, pasted: 0, pastes: [], activeMs: 0, sessions: 1, lastKey: 0, bursts: 0 }; }

export function trackInput(p, { inserted = 0, isPaste = false, now = Date.now() } = {}) {
  const out = { ...p, pastes: [...p.pastes] };
  if (isPaste) { out.pasted += inserted; out.pastes.push({ t: now, chars: inserted }); }
  else out.typed += inserted;
  const gap = now - (p.lastKey || now);
  if (gap > 0 && gap < 60_000) out.activeMs += gap;
  if (!isPaste && inserted > 40) out.bursts += 1; // a big insertion that wasn't a paste event (dictation, autofill or a drop)
  out.lastKey = now;
  return out;
}

// Plain-language summary for the student and teacher. level: ok | check | flag
export function integrity(p, answerText, source = "") {
  const total = Math.max(1, p.typed + p.pasted);
  const pastedShare = p.pasted / total;
  const copied = source ? copiedRatio(answerText, source) : 0;
  const words = toks(answerText).length;
  const minutes = p.activeMs / 60_000;
  const wpm = minutes > 0 ? words / minutes : Infinity;
  const notes = [];
  if (pastedShare > 0.3) notes.push(`${Math.round(pastedShare * 100)}% of the text was pasted in`);
  if (copied > 0.25) notes.push(`${Math.round(copied * 100)}% matches the source word for word`);
  if (words > 80 && wpm > 60) notes.push(`written very fast (${Math.round(wpm)} words a minute)`);
  const level = pastedShare > 0.5 || copied > 0.5 ? "flag" : notes.length ? "check" : "ok";
  return { level, pastedShare, copied, words, minutes: Math.round(minutes), notes };
}

/* ---------- Checkpoint questions ---------- */
// Multiple-choice check on the command word.
export function commandCheck(decoded) {
  const c = decoded.commands[0];
  if (!c) return null;
  const others = COMMANDS.filter((x) => x.meaning !== c.meaning).map((x) => x.meaning);
  const wrong = [...new Set(others)].filter((_, i) => i % 5 === (c.word.length % 5)).slice(0, 2);
  return { q: `The question says "${c.word}". What does that ask you to do?`, a: c.meaning, wrong };
}

// Questions that check a stage's work belongs to the student: answered from their own plan or draft.
export function ownWorkChecks(partText, partTitle) {
  const sents = splitSentences(partText).filter((s) => s.split(/\s+/).length >= 4);
  const terms = keywords(partText, 6);
  const checks = [];
  if (sents.length) checks.push({ kind: "explain", q: `In one sentence, without looking, what is your "${partTitle}" section saying?`, expectTerms: terms.slice(0, 4) });
  if (terms.length >= 3) {
    const real = terms[0];
    const decoys = ["photosynthesis", "democracy", "gravity", "metaphor", "erosion", "inflation", "fraction", "migration", "evaporation", "revolution"].filter((d) => !terms.includes(d)).slice(0, 3);
    checks.push({ kind: "mc", q: "Which of these key words did you use in this part?", a: real, wrong: decoys.slice(0, 2) });
  }
  return checks;
}

// Did an "explain it in one sentence" reply match what they wrote? Lenient on purpose.
export function explainMatches(reply, expectTerms) {
  if (toks(reply).length < 4) return false;
  if (!expectTerms.length) return true;
  return coverage(reply, expectTerms).used.length >= Math.min(1, expectTerms.length);
}

/* ---------- Learning journey from a reading ---------- */
export function chunkReading(text, maxWords = 170) {
  const paras = String(text).split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const chunks = [];
  let cur = [];
  let n = 0;
  for (const p of paras) {
    const w = p.split(/\s+/).length;
    if (n && n + w > maxWords) { chunks.push(cur.join("\n\n")); cur = []; n = 0; }
    cur.push(p); n += w;
  }
  if (cur.length) chunks.push(cur.join("\n\n"));
  return chunks;
}

export function recap(text) { return keyPoints(text, 5); }
