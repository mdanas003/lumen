import { test } from "node:test";
import assert from "node:assert/strict";
import { norm, align, similar, report } from "../js/align.js";

const words = "Photosynthesis is the process by which green plants make food.".split(" ");
const expected = words.map(norm);

test("norm strips punctuation and case", () => {
  assert.equal(norm("Food."), "food");
  assert.equal(norm("Earth's"), "earths");
  assert.equal(norm("two"), "2");
});

test("perfect reading marks every word ok", () => {
  const r = align(expected, expected, 0);
  assert.equal(r.pos, expected.length);
  assert.ok(r.marks.every(([, m]) => m === "ok"));
});

test("skipped words are marked skip", () => {
  const spoken = ["photosynthesis", "is", "the", "by", "which"].map(norm);
  const r = align(expected, spoken, 0);
  assert.deepEqual(r.marks.filter(([, m]) => m === "skip").map(([i]) => i), [3]);
  assert.equal(r.pos, 6);
});

test("near misses from the recognizer still count", () => {
  assert.ok(similar("photosynthesys", "photosynthesis"));
  assert.ok(similar("plant", "plants"));
  assert.ok(!similar("cat", "car"));
});

test("noise words are ignored and do not move the cursor", () => {
  const r = align(expected, ["um", "uh", "photosynthesis"], 0);
  assert.equal(r.pos, 1);
  assert.equal(r.marks.length, 1);
});

test("continues from a position in the middle", () => {
  const r = align(expected, ["green", "plants"], 6);
  assert.equal(r.pos, 8);
});

test("report computes accuracy, wcpm and words to practise", () => {
  const marks = ["ok", "ok", "skip", "ok"];
  const r = report(marks, 0, 4, 30, ["A", "big", "volcano,", "erupts"]);
  assert.equal(r.correct, 3);
  assert.equal(r.accuracy, 75);
  assert.equal(r.wcpm, 6);
  assert.deepEqual(r.practice, ["volcano"]);
});

test("re-syncs after a long skip using two words in a row", () => {
  const exp = "convert light energy into chemical energy that is stored in glucose it takes place mainly in the leaves".split(" ").map(norm);
  const r = align(exp, ["it", "takes", "place", "in", "the", "leaves"].map(norm), 6);
  assert.equal(r.pos, exp.length);
  assert.equal(r.marks.filter(([, m]) => m === "skip").length, 6);
});
