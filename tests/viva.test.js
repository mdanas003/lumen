import test from "node:test";
import assert from "node:assert/strict";
import { offlineQuestions, offlineAssess } from "../js/viva.js";

const draft = "The French Revolution began because bread prices rose sharply. Poor families could not afford food, so anger spread through Paris. The king spent huge sums on wars, so taxes on ordinary people kept rising.";

test("offline talk-it-through questions quote the student's own answer", () => {
  const qs = offlineQuestions(draft);
  assert.equal(qs.length, 2);
  assert.match(qs[0], /In your answer you wrote: "/);
  assert.ok(draft.includes(qs[0].match(/"(.+)"/)[1]));
  assert.match(qs[1], /You used the word "/);
});

test("offline assessment rewards explanations that use the answer's ideas", () => {
  const strong = offlineAssess(draft, [
    "Because when bread prices rose poor families could not afford food and they got angry at the king",
    "Taxes are money paid to the king, and the taxes kept rising on ordinary families while he spent on wars",
  ]);
  assert.equal(strong.level, "strong");
  assert.equal(offlineAssess(draft, ["I don't know", "not sure really"]).level, "unclear");
  assert.equal(offlineAssess(draft, ["bread prices went up a lot so families were hungry", "no idea"]).level, "some");
});

test("short drafts still get two questions", () => {
  assert.equal(offlineQuestions("Plants need light.").length, 2);
});
