// How the suite compares an answer's rows with another's (runner/run.mjs: with Power BI's;
// agree.mjs: one plan's with another's): as a multiset unless the query has an ORDER BY, numbers
// equal within 1e-9 of their size (whole numbers exactly).
import { createHash } from 'node:crypto';

const numeric = v => typeof v === 'bigint' ? Number(v) : v;
const rounded = (v, digits) => {
  const x = numeric(v);
  return Number.isFinite(x) ? Number(x.toPrecision(digits)) : v;
};
export const close = (a, b) => {
  if (a === b) return true;
  if ((typeof a === 'bigint' || Number.isSafeInteger(a)) && (typeof b === 'bigint' || Number.isSafeInteger(b))) return false;
  // A double (including older exports of large whole numbers) retains its relative tolerance.
  a = numeric(a);
  b = numeric(b);
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  return false;
};
// (A blank sorts apart from an empty text: a column holding both was matched by the order its
// rows came in.)
export const sortRows = rows => {
  // Keep the same primary order as a rounded reference, breaking ties on exact integers.
  const key = r => {
    const exact = [];
    const values = r.map(v => {
      if (typeof v === 'bigint') exact.push(v);
      return v === null ? [0] : rounded(v, 12);
    });
    return JSON.stringify(values) + exact.join(',');
  };
  return rows.map(r => [key(r), r]).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, r]) => r);
};
export const sameRows = (got, want, ordered) => {
  if (got.length !== want.length) return false;
  const g = ordered ? got : sortRows(got), w = ordered ? want : sortRows(want);
  return g.every((r, i) => r.length === w[i].length && r.every((v, j) => close(v, w[i][j])));
};
// An answer too large to keep (Power BI's at a scale factor: oracle/oracle.py --max-rows): its
// count of rows and a hash of them, numbers to 9 significant digits, sorted unless ordered. One
// row a line, so an answer of millions is hashed as it is read (oracle/digest.mjs).
export const rowKey = r => JSON.stringify(r.map(v => rounded(v, 9)));
export const digestKeys = (keys, ordered) => {
  const h = createHash('sha1');
  for (const k of ordered ? keys : keys.sort()) h.update(`${k}\n`);
  return h.digest('hex');
};
export const digestRows = (rows, ordered) => digestKeys(rows.map(rowKey), ordered);
export const ordered = dax => /\bORDER\s+BY\b/i.test(dax.replace(/\/\/.*$/gm, '').replace(/^\s*--.*$/gm, ''));

// What differs between an answer and Power BI's, in words, for a reader who sees only this line
// (the site's Engines tab): the rows both have are set aside, each of Power BI's rows left is paired
// with the engine's row that shares most cells, and a pair is told by its first differing column.
const IEEE = new Set(['Infinity', '-Infinity', 'NaN']);
const kindOf = v => (v === null ? 'blank' : typeof v === 'number' || typeof v === 'bigint' || IEEE.has(v) ? 'number' : typeof v === 'boolean' ? 'true/false' : 'text');
const show = (v, typed) => {
  const s = v === null ? 'blank' : IEEE.has(v) ? v : typeof v === 'string' ? JSON.stringify(v.length > 40 ? `${v.slice(0, 40)}…` : v) : String(v);
  return typed && v !== null ? `${s} (${kindOf(v)})` : s;
};
const label = c => String(c ?? '').replace(/^\[(.*)\]$/, '$1');
const cells = (row, cols, keep) => row.map((v, j) => (keep(j) ? `${label(cols[j])} = ${show(v)}` : null)).filter(Boolean).slice(0, 3).join(', ');
export const explainRows = (got, want, columns = [], ordered = false) => {
  const cols = want[0]?.map((_, j) => columns[j] ?? `column ${j + 1}`) ?? columns;
  const same = (a, b) => a.length === b.length && a.every((v, j) => close(v, b[j]));
  let g = got.slice(), w = want.slice();
  const pairs = [];
  if (ordered && got.length === want.length) {
    for (let i = 0; i < w.length; i++) if (!same(g[i], w[i])) pairs.push([w[i], g[i], i]);
    g = []; w = [];
  } else {
    w = w.filter(r => { const i = g.findIndex(x => same(x, r)); if (i < 0) return true; g.splice(i, 1); return false; });
    w = w.filter(r => {
      let best = -1, n = 0;
      g.forEach((x, i) => { const k = x.filter((v, j) => close(v, r[j])).length; if (k > n) { n = k; best = i; } });
      if (best < 0 || (r.length > 1 && n === 0)) return true;
      pairs.push([r, g[best]]); g.splice(best, 1); return false;
    });
  }
  // A pair: named by the cells both rows agree on (the row of a one-row answer needs no name), then
  // each cell that differs.
  const says = [];
  for (const [r, x, i] of pairs) {
    const differ = r.map((v, j) => !close(v, x[j]));
    const name = want.length > 1 ? cells(r, cols, j => !differ[j]) || (i != null ? `row ${i + 1}` : '') : '';
    for (let j = 0; j < r.length; j++) {
      if (!differ[j]) continue;
      const typed = r[j] !== null && x[j] !== null && kindOf(r[j]) !== kindOf(x[j]);
      says.push(`${label(cols[j])}${name ? ` (${name})` : ''}: Power BI ${show(r[j], typed)}, engine ${show(x[j], typed)}`);
    }
  }
  for (const r of w) says.push(`a row Power BI has, the engine not: ${cells(r, cols, () => true)}`);
  for (const x of g) says.push(`a row the engine has, Power BI not: ${cells(x, cols, () => true)}`);
  const head = got.length !== want.length ? `Power BI has ${want.length} rows, the engine ${got.length}. ` : '';
  return `${head}${says.slice(0, 3).join('; ')}${says.length > 3 ? `; and ${says.length - 3} more` : ''}.`;
};
