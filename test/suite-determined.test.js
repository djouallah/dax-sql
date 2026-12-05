// Every query of the suite (conformance/queries) has an answer its data decides: Power BI's answer
// to one that does not (CONCATENATEX with no order key: VertiPaq's storage order; TOCSV, TOJSON:
// their table's) is no oracle, however often Power BI gives it again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadQueries } from '../conformance/tools/suite.mjs';

// The calls of f in DAX text s: their arguments' count and the text before them.
function calls(s, f) {
  const out = [];
  for (const m of s.matchAll(new RegExp(`\\b${f}\\s*\\(`, 'gi'))) {
    let depth = 0, args = 1;
    for (let i = m.index + m[0].length - 1; i < s.length; i++) {
      const c = s[i];
      if (c === '(' || c === '{') depth++;
      else if (c === ')' || c === '}') { if (--depth === 0) break; }
      else if (c === ',' && depth === 1) args++;
    }
    out.push({ args, before: s.slice(0, m.index).trimEnd() });
  }
  return out;
}

test('every query of the suite has an answer in a fixed order', () => {
  const bad = [];
  for (const q of loadQueries()) {
    // Comments out; a string's text (a delimiter, a name) made inert.
    const s = q.dax.replace(/\/\/.*$/gm, '').replace(/"(?:[^"]|"")*"/g, m => `"${'_'.repeat(m.length - 2)}"`);
    const id = `${q.model}/${q.family}/${q.id}`;
    // CONCATENATEX(table, expr, delimiter, orderBy, ...): an order key, or only its length taken.
    for (const c of calls(s, 'CONCATENATEX')) {
      if (c.args < 4 && !/\b(LEN|ISBLANK)\s*\($/i.test(c.before)) bad.push(`${id}: CONCATENATEX with no order key`);
    }
    for (const f of ['TOCSV', 'TOJSON']) if (calls(s, f).length) bad.push(`${id}: ${f} (no order key)`);
  }
  assert.deepEqual(bad, []);
});
