// Text's sort key as Power BI orders text (its culture's word sort), for an engine with no
// collation of its own (Polars, DataFusion), of regular expressions alone:
// - first the letters, lower case, their accents gone (ä as a, ß as ss, ø as o, Ł as l), hyphens
//   and apostrophes ignored (co-op as coop), and ASCII's symbols before its digits, before its
//   letters, each in its code point's order (" leading", "#tag", "(x)", "@at", "~t", "9 lives",
//   "apple"): each ASCII letter or digit after a DEL, which no symbol of ASCII is past;
// - then the text without a hyphen or apostrophe first (coop, co-op);
// - then its accents (apple, Äpple: the text lower case, in code points' order);
// - then its case, lower first.
// adv-ty-sort-text-culture, adv-ty-sort-text-punctuation, adv-ty-code-sort.
const BS = String.fromCharCode(92), DEL = String.fromCharCode(127);
const EXTRA = { 'ø': 'o', 'ł': 'l', 'đ': 'd', 'ħ': 'h', 'ı': 'i', 'ŀ': 'l', 'ŧ': 't', 'ð': 'd', 'ƀ': 'b', 'ɨ': 'i', 'ƶ': 'z' };
const MULTI = [['ß', 'ss'], ['æ', 'ae'], ['œ', 'oe'], ['þ', 'th'], ['ĳ', 'ij']];
// The letters of Latin-1, Latin Extended-A and -B and Latin Extended Additional (lower case) by
// the ASCII letter they are with their marks gone.
const FOLD = (() => {
  const bases = {};
  for (const [a, b] of [[0xC0, 0x24F], [0x1E00, 0x1EFF]]) for (let c = a; c <= b; c++) {
    const ch = String.fromCodePoint(c);
    if (ch !== ch.toLowerCase()) continue;
    const base = EXTRA[ch] ?? ch.normalize('NFD').replace(/\p{M}/gu, '');
    if (base.length === 1 && /[a-z]/.test(base) && base !== ch) (bases[base] ??= []).push(ch);
  }
  return Object.entries(bases).sort();
})();

const FOLD_FROM = FOLD.map(([, cs]) => cs.join('')).join('');
const FOLD_TO = FOLD.map(([b, cs]) => b.repeat(cs.length)).join('');

// Text's MIN or MAX in that order: the least or greatest key with the text after it, the text
// read back (the key has no CHR(1) || CHR(2); two texts of one key are the same text).
export function textMinMax(agg, fn, x, key, e, o = {}) {
  const re = o.spark ? `^(?s).*${String.fromCharCode(1, 2)}` : `^(?s).*${String.fromCharCode(1, 2)}`;
  return `REGEXP_REPLACE(${agg(fn, `${key} || CHR(1) || CHR(2) || ${x}`, e)}, '${re}', '')`;
}

// o.ref: a regular expression's group in a replacement as ${1}, else \1 (Polars).
// o.translate: engine has SQL TRANSLATE(s, from, to), replacing 26 accent regexes with one call.
// o.spark: Spark SQL (3-arg REGEXP_REPLACE with $1, INSTR instead of STRPOS, backslash-escaped strings).
export function textKey(x, o = {}) {
  let k = `LOWER(${x})`;
  if (o.translate || o.spark) k = `TRANSLATE(${k}, '${FOLD_FROM}', '${FOLD_TO}')`;
  else for (const [b, cs] of FOLD) k = `REGEXP_REPLACE(${k}, '[${cs.join('')}]', '${b}', 'g')`;
  for (const [c, r] of MULTI) k = `REPLACE(${k}, '${c}', '${r}')`;
  if (o.spark) {
    const primary = `REGEXP_REPLACE(REPLACE(REPLACE(${k}, '-', ''), '\\'', ''), '([0-9a-z])', '${DEL}$1')`;
    const marked = `CASE WHEN INSTR(${x}, '-') > 0 OR INSTR(${x}, '\\'') > 0 THEN '1' ELSE '0' END`;
    const cased = `REGEXP_REPLACE(REGEXP_REPLACE(${x}, '\\\\p{Ll}', '0'), '\\\\p{Lu}', '1')`;
    return `(${primary} || CHR(1) || ${marked} || CHR(1) || LOWER(${x}) || CHR(1) || ${cased})`;
  }
  const g = o.ref ? '${1}' : `${BS}1`;
  const primary = `REGEXP_REPLACE(REPLACE(REPLACE(${k}, '-', ''), '''', ''), '([0-9a-z])', '${DEL}${g}', 'g')`;
  const marked = `CASE WHEN STRPOS(${x}, '-') > 0 OR STRPOS(${x}, '''') > 0 THEN '1' ELSE '0' END`;
  const cased = `REGEXP_REPLACE(REGEXP_REPLACE(${x}, '${BS}p{Ll}', '0', 'g'), '${BS}p{Lu}', '1', 'g')`;
  return `(${primary} || CHR(1) || ${marked} || CHR(1) || LOWER(${x}) || CHR(1) || ${cased})`;
}
