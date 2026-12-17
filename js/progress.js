// Activity log for the progress dashboard: streaks, focus minutes, cards, read-along, moods. Kept in localStorage.
const KEY = "lumen.activity";
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? { days: {}, moods: [] }; } catch { return { days: {}, moods: [] }; }
}
function save(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* storage full: progress is optional */ } }

// kind: focusMin | cards | readSec | aloudWords | sessions
export function log(kind, amount = 1) {
  const a = load();
  const k = dayKey();
  a.days[k] ??= {};
  a.days[k][kind] = (a.days[k][kind] ?? 0) + amount;
  save(a);
}

export function logMood(mood) {
  const a = load();
  a.moods.push({ t: Date.now(), mood });
  a.moods = a.moods.slice(-200);
  save(a);
  log("sessions", 0);
}

export function streak(days, today = new Date()) {
  let n = 0;
  const d = new Date(today);
  if (!days[dayKey(d)]) d.setDate(d.getDate() - 1); // today not started yet: keep yesterday's streak alive
  while (days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

export function lastDays(days, count = 14, today = new Date()) {
  const out = [];
  const d = new Date(today);
  d.setDate(d.getDate() - (count - 1));
  for (let i = 0; i < count; i++) {
    const k = dayKey(d);
    out.push({ key: k, label: d.toLocaleDateString(undefined, { weekday: "narrow" }), ...(days[k] ?? {}) });
    d.setDate(d.getDate() + 1);
  }
  return out;
}

export function totals(days) {
  const t = { focusMin: 0, cards: 0, readSec: 0, aloudWords: 0 };
  for (const v of Object.values(days)) for (const k of Object.keys(t)) t[k] += v[k] ?? 0;
  return t;
}

export { dayKey };
