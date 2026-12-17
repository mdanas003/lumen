// Rough English syllable splitter for display (helps decoding long words). Not a dictionary hyphenator.
const V = "aeiouyAEIOUY";
const isV = (c) => V.includes(c);
const KEEP = ["ch", "sh", "th", "ph", "wh", "ck", "ng", "qu", "gh"];

export function syllabify(word) {
  const m = word.match(/^([^A-Za-z]*)([A-Za-z'’-]+)([^A-Za-z]*)$/);
  if (!m) return [word];
  const [, pre, core, post] = m;
  if (core.includes("-")) {
    const out = core.split("-").flatMap((piece, k) => {
      const syl = piece ? syllabify(piece) : [""];
      if (k > 0) syl[0] = "-" + syl[0];
      return syl;
    });
    out[0] = pre + out[0];
    out[out.length - 1] += post;
    return out;
  }
  const parts = [];
  let start = 0;
  let i = 0;
  while (i < core.length) {
    // find vowel group
    while (i < core.length && !isV(core[i])) i++;
    while (i < core.length && isV(core[i])) i++;
    let j = i;
    while (j < core.length && !isV(core[j])) j++;
    if (j >= core.length) break; // no more vowels: rest belongs to this syllable
    const cons = core.slice(i, j);
    let cut;
    if (cons.length === 0) cut = i;
    else if (cons.length === 1) cut = i; // V|CV
    else if (KEEP.includes(cons.slice(0, 2).toLowerCase()) && cons.length === 2) cut = i; // V|digraph V
    else if (/^ght/i.test(cons)) cut = i + 3; // light|en
    else cut = i + 1; // VC|CV
    // silent final e: don't split "e" off at the end
    const rest = core.slice(j).toLowerCase();
    if (rest === "e" || rest === "es" || (rest === "ed" && !/[td]$/i.test(cons))) break;
    if (cut - start >= 1 && cut < core.length) {
      parts.push(core.slice(start, cut));
      start = cut;
    }
    i = Math.max(i, cut);
  }
  parts.push(core.slice(start));
  parts[0] = pre + parts[0];
  parts[parts.length - 1] += post;
  return parts.filter(Boolean);
}
