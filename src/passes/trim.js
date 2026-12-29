// Text as Power BI's Direct Lake model reads it: at most LOAD_TEXT characters long, its trailing
// spaces kept ("Desk Fan " stays "Desk Fan ": Direct Lake does not trim them as an Import load
// does; Power BI's answers, oracle run 46541856691). Only the columns the caller says hold a longer
// value (the trailingSpaces option, index.js; trailingSpacesCheck writes the statement that finds
// them): each scan of their table becomes a projection of it with those columns cut. Run after the passes
// (they see the scan) and before the plan is written as Substrait (every dialect's SQL reads it).
// A text value Power BI stores is at most this long: Direct Lake keeps the first 32,764
// characters of a longer one (Import, 32,766). The same columns are read cut to it.
import * as P from '../plan.js';

export const LOAD_TEXT = 32764;

// The option as a test of a model column, memoized for one compilation.
export function paddedOf(options) {
  if (options?.semantics === 'import') return importText;
  const f = options?.trailingSpaces;
  if (typeof f !== 'function') return null;
  const memo = new Map();
  return c => {
    if (!c || c.type !== 'string' || c.expr) return false;
    const k = `${c.table.name}|${c.name}`;
    if (!memo.has(k)) memo.set(k, f({ key: k, table: c.table.name, column: c.name }) === true);
    return memo.get(k);
  };
}

// Power BI's first day: a date column holding an earlier one is a column Direct Lake does not
// load, and a query that reads it raises (OLD_DATE). Found by the same check as a long text
// (trailingSpacesCheck: a date column's entry is true when it holds one), given by the same option.
export const FIRST_DAY = '1899-12-30';
export const OLD_DATE = "A DateTime value is outside of the transportation protocol's supported range. Dates must be between '1899-12-30T00:00:00' and '9999-12-31T23:59:59'.";
export function oldDatesOf(options) {
  if (options?.semantics === 'import') return null;
  const f = options?.trailingSpaces;
  if (typeof f !== 'function') return null;
  const memo = new Map();
  return c => {
    if (!c || (c.type !== 'date' && c.type !== 'datetime') || c.expr) return false;
    const k = `${c.table.name}|${c.name}`;
    if (!memo.has(k)) memo.set(k, f({ key: k, table: c.table.name, column: c.name }) === true);
    return memo.get(k);
  };
}

const importText = c => c?.type === 'string' && !c.expr;

export function trimScans(plan, padded) {
  if (!padded) return plan;
  const seen = new Set();
  const walk = x => {
    if (!x || typeof x !== 'object' || seen.has(x)) return;
    seen.add(x);
    if (x.k === 'scan' && !x.trimmed && x.cols?.some(c => padded(c.lineage))) {
      // (Marked: a plan trimmed once, kept and written again, is not trimmed twice.)
      const src = { k: 'scan', trimmed: true, table: x.table, cols: x.cols.map(c => P.newCol(c.name, c.t, { nn: c.nn, lineage: c.lineage, table: c.table })) };
      seen.add(src);
      const items = x.cols.map((c, i) => {
        let expr = P.ref(src.cols[i]);
        if (padded(c.lineage)) {
          const call = (name, arg) => ({ k: 'pop', op: 'call', name, a: [expr, arg], t: 'string', nn: !!c.nn });
          if (padded === importText) expr = call('rtrim', { k: 'lit', v: ' ', t: 'string', nn: true });
          expr = call('left', { k: 'lit', v: padded === importText ? 32766 : LOAD_TEXT, t: 'int', nn: true });
        }
        return { col: c, expr };
      });
      // In place: every reader of the scan reads the trimmed columns (the same column objects).
      delete x.table;
      Object.assign(x, { k: 'project', src, items });
      return;
    }
    for (const [k, v] of Object.entries(x)) if (k !== 'lineage' && k !== 'table' && k !== 'base') walk(v);
  };
  walk(plan);
  return plan;
}
