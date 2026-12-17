import { test } from "node:test";
import assert from "node:assert/strict";
import { simplify, splitSentences, splitLong, plainWords, keyPoints, makeCards, stats, syllables } from "../js/offline.js";
import { newCard, review, dueCards, mastery } from "../js/srs.js";
import { SAMPLES } from "../js/samples.js";

test("splitSentences keeps abbreviations-free sentences apart", () => {
  assert.deepEqual(splitSentences("One idea. Two ideas! Three?"), ["One idea.", "Two ideas!", "Three?"]);
});

test("plainWords swaps hard words and keeps case", () => {
  assert.equal(plainWords("Plants utilize light. Consequently they grow."), "Plants use light. So they grow.");
});

test("splitLong breaks long sentences at joins", () => {
  const s = "The Calvin cycle is the second stage of the process in plants, and it does not require light directly; instead it uses the energy carriers made earlier to fix carbon dioxide into sugar.";
  const parts = splitLong(s);
  assert.ok(parts.length >= 2, parts.join(" | "));
  assert.ok(parts.every((p) => /[.!?]$/.test(p)));
});

test("simplify shortens average sentence length on every sample", () => {
  for (const { text } of SAMPLES) {
    const avg = (t) => t.split(/\s+/).length / splitSentences(t).length;
    assert.ok(avg(simplify(text)) < avg(text), "simplify should shorten sentences");
  }
});

test("keyPoints returns ordered sentences from the text", () => {
  const pts = keyPoints(SAMPLES[0].text, 4);
  assert.equal(pts.length, 4);
  assert.ok(pts.every((p) => p.length > 20));
});

test("makeCards makes cards with answers and wrong options", () => {
  for (const { text } of SAMPLES) {
    const cards = makeCards(text, 6);
    assert.ok(cards.length >= 4, `only ${cards.length} cards`);
    for (const c of cards) {
      assert.ok(c.q && c.a);
      assert.ok(Array.isArray(c.wrong) && c.wrong.length >= 2);
      assert.ok(!c.wrong.includes(c.a));
    }
  }
});

test("stats and syllables are sensible", () => {
  assert.equal(syllables("cat"), 1);
  assert.equal(syllables("photosynthesis"), 5);
  const s = stats(SAMPLES[0].text);
  assert.ok(s.words > 150 && s.grade > 8);
});

test("Leitner review moves boxes and schedules", () => {
  const now = 1_000_000;
  let c = newCard({ q: "q", a: "a" }, now);
  c = review(c, "good", now);
  assert.equal(c.box, 1);
  c = review(c, "easy", now);
  assert.equal(c.box, 3);
  c = review(c, "again", now);
  assert.equal(c.box, 0);
  assert.deepEqual(dueCards([c], now + 120_000).length, 1);
  assert.equal(mastery([{ box: 5 }, { box: 0 }]), 50);
});
