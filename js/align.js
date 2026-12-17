// Read-along alignment: match what the student said (speech recognition words) to the words of the reading.
// Pure functions, unit tested. Greedy and forgiving: a spoken word may match one of the next few expected words;
// expected words jumped over are marked "skip". Spoken words that match nothing are ignored (recognizer noise).

const NUM = { zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10" };

export function norm(word) {
  const w = String(word).toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, "").replace(/[^a-z0-9]/g, "");
  return NUM[w] ?? w;
}

export function editDistance(a, b) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 99;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

export function similar(spoken, expected) {
  if (!spoken || !expected) return false;
  if (spoken === expected) return true;
  // recognizers often merge or split compounds / plurals
  if (expected.length >= 4 && (spoken.startsWith(expected) || expected.startsWith(spoken)) && Math.abs(spoken.length - expected.length) <= 2) return true;
  const d = editDistance(spoken, expected);
  return expected.length >= 7 ? d <= 2 : expected.length >= 4 ? d <= 1 : false;
}

/**
 * Align spoken words against expected words starting at `pos`.
 * @param {string[]} expected normalized expected words (whole reading)
 * @param {string[]} spoken normalized spoken words
 * @param {number} pos index of the next expected word
 * @param {number} lookahead how many expected words ahead a spoken word may match
 * @returns {{ pos: number, marks: Array<[number, "ok"|"skip"]> }}
 */
export function align(expected, spoken, pos, lookahead = 5, resync = 30) {
  const marks = [];
  const jump = (hit) => {
    for (let k = 0; k < hit; k++) marks.push([pos + k, "skip"]);
    marks.push([pos + hit, "ok"]);
    pos += hit + 1;
  };
  for (let si = 0; si < spoken.length; si++) {
    const s = spoken[si];
    if (!s || pos >= expected.length) continue;
    let hit = -1;
    for (let k = 0; k < lookahead && pos + k < expected.length; k++) {
      if (similar(s, expected[pos + k])) { hit = k; break; }
    }
    // Don't jump ahead to a common short word: more likely noise than a real skip
    if (hit > 2 && expected[pos + hit].length <= 3) hit = -1;
    if (hit >= 0) { jump(hit); continue; }
    // Re-sync after a longer skip: two spoken words in a row must match two expected words in a row
    const next = spoken[si + 1];
    if (!next) continue;
    for (let k = lookahead; k < resync && pos + k + 1 < expected.length; k++) {
      if (similar(s, expected[pos + k]) && similar(next, expected[pos + k + 1])) { hit = k; break; }
    }
    if (hit >= 0) jump(hit);
  }
  return { pos, marks };
}

// Summary of one read-along session.
export function report(marks, startPos, endPos, seconds, words) {
  let ok = 0;
  const skipped = [];
  for (let i = startPos; i < endPos; i++) {
    if (marks[i] === "ok") ok++;
    else if (marks[i] === "skip") skipped.push(words[i]);
  }
  const attempted = Math.max(1, endPos - startPos);
  const minutes = Math.max(seconds, 1) / 60;
  return {
    attempted,
    correct: ok,
    accuracy: Math.round((ok / attempted) * 100),
    wcpm: Math.round(ok / minutes),
    practice: [...new Set(skipped.map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")).filter((w) => w.length > 1))].slice(0, 12),
    seconds: Math.round(seconds),
  };
}
