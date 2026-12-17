import test from "node:test";
import assert from "node:assert/strict";
import { decodeQuestion, copiedRatio, coverage, newProcess, trackInput, integrity, commandCheck, explainMatches, chunkReading } from "../js/coach.js";
import { schedule } from "../js/planner.js";
import { buildSystem, pickNewest } from "../js/tutor.js";

test("decodes command word, marks and target length", () => {
  const d = decodeQuestion("Evaluate the causes of World War One. (12 marks)");
  assert.equal(d.commands[0].word, "evaluate");
  assert.equal(d.template, "argument");
  assert.equal(d.marks, 12);
  assert.equal(d.targetWords, 300);
  assert.ok(d.focus.includes("causes"));
  assert.equal(decodeQuestion("Write 500 words comparing cats and dogs").targetWords, 500);
  assert.equal(decodeQuestion("Compare cats and dogs").template, "compare");
});

test("command-word checkpoint has the right answer and two wrong ones", () => {
  const q = commandCheck(decodeQuestion("Explain why it rains."));
  assert.match(q.a, /how or why/);
  assert.equal(q.wrong.length, 2);
  assert.ok(!q.wrong.includes(q.a));
});

test("copiedRatio spots text lifted from the source", () => {
  const src = "Photosynthesis is the process by which green plants use sunlight to make their own food from water and carbon dioxide.";
  assert.ok(copiedRatio("the process by which green plants use sunlight to make their own food", src) > 0.9);
  assert.equal(copiedRatio("Plants catch light with their leaves and turn it into sugar to grow.", src), 0);
});

test("coverage lists used and missing key terms", () => {
  const c = coverage("Gravity pulls light into the black hole", ["gravity", "light", "horizon"]);
  assert.deepEqual(c.used, ["gravity", "light"]);
  assert.deepEqual(c.missing, ["horizon"]);
});

test("writing record flags mostly pasted answers and passes typed ones", () => {
  let p = newProcess();
  const t0 = 1_000_000;
  for (let i = 0; i < 200; i++) p = trackInput(p, { inserted: 1, now: t0 + i * 400 });
  assert.equal(integrity(p, "word ".repeat(40)).level, "ok");
  p = trackInput(p, { inserted: 900, isPaste: true, now: t0 + 90_000 });
  const r = integrity(p, "word ".repeat(180));
  assert.equal(r.level, "flag");
  assert.match(r.notes[0], /pasted/);
});

test("explain-from-memory check needs a real sentence with a key word", () => {
  assert.equal(explainMatches("idk", ["revolution"]), false);
  assert.equal(explainMatches("it says the revolution started over bread", ["revolution", "bread"]), true);
  assert.equal(explainMatches("this part talks about some stuff", ["revolution"]), false);
});

test("chunkReading keeps paragraphs together under the size limit", () => {
  const para = "word ".repeat(80).trim();
  const chunks = chunkReading([para, para, para].join("\n\n"), 170);
  assert.equal(chunks.length, 2);
});

test("planner spreads steps from today to the day before the due date", () => {
  const steps = schedule(["a", "b", "c", "d"], "2026-12-21", new Date("2026-12-17T10:00"));
  assert.deepEqual(steps.map((s) => s.day), ["2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
  const today = schedule(["a", "b"], "2026-12-17", new Date("2026-12-17T10:00"));
  assert.ok(today.every((s) => s.day === "2026-12-17"));
});

test("tutor prompts are tuned per model family and always forbid writing homework", () => {
  for (const fam of ["claude", "gpt", "gemini", "open"]) {
    const s = buildSystem(fam, "hint", "Homework question: Explain X");
    assert.match(s, /never|Never/);
    assert.match(s, /Homework question/);
  }
  assert.match(buildSystem("claude", "learn", "ctx"), /<student_context>/);
  assert.match(buildSystem("gpt", "learn"), /^# Role/);
  assert.match(buildSystem("open", "learn"), /Example:/);
});

test("pickNewest prefers the highest stable version", () => {
  assert.equal(pickNewest(["gemini-2.5-flash", "gemini-3.8-flash", "gemini-3.8-flash-preview-05", "gemini-3.5-flash"]), "gemini-3.8-flash");
  assert.equal(pickNewest(["gpt-5.6", "gpt-6.2-sol", "gpt-6.2-sol-mini", "gpt-4o"]), "gpt-6.2-sol");
});
