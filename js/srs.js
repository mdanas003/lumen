// Spaced repetition with Leitner boxes. Box 0 = new/forgotten, box 5 = mastered.
export const INTERVAL_DAYS = [0, 1, 2, 4, 8, 16];
const DAY = 86_400_000;

export function newCard(card, now = Date.now()) {
  return { ...card, box: 0, due: now, seen: 0, right: 0 };
}

// grade: "again" | "good" | "easy"
export function review(card, grade, now = Date.now()) {
  let box = card.box ?? 0;
  if (grade === "again") box = 0;
  else if (grade === "good") box = Math.min(5, box + 1);
  else if (grade === "easy") box = Math.min(5, box + 2);
  const due = grade === "again" ? now + 60_000 : now + INTERVAL_DAYS[box] * DAY;
  return { ...card, box, due, seen: (card.seen ?? 0) + 1, right: (card.right ?? 0) + (grade === "again" ? 0 : 1) };
}

export function dueCards(cards, now = Date.now()) {
  return cards.filter((c) => (c.due ?? 0) <= now).sort((a, b) => (a.box ?? 0) - (b.box ?? 0) || (a.due ?? 0) - (b.due ?? 0));
}

export function mastery(cards) {
  if (!cards.length) return 0;
  return Math.round((cards.reduce((t, c) => t + (c.box ?? 0), 0) / (cards.length * 5)) * 100);
}

export function shuffle(list, seed = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(seed() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
