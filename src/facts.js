import { checkOptions, input as inputError, FACTS, FACTS_CHECK, ORPHAN_CHECK } from './options.js';
import { Lowerer } from './lower.js';
import { PlanSql } from './plan-sql.js';
import { trimScans, LOAD_TEXT, FIRST_DAY } from './passes/trim.js';
import * as P from './plan.js';

export function factChecks(model, dialect, unnestPipe, finalize, current, createCompiler) {
  // The incremental facts check (#40): given the last answers (`previous`), what happened to each
  // table since (`changes`: 'same', 'appended' (rows only added: rowsAdded(table) names them),
  // 'kept' (rewritten with every row it had), else 'other'), the answers that still hold
  // (`settled`) and one statement for the rest. A table not in changes is 'other'.
  //   orphans, true (keys missing):  hold when the many side kept its rows (same, appended, kept)
  //                                  and the one side is the same; else checked again
  //   orphans, false (none missing): hold when the one side kept its rows and the many side is the
  //                                  same; the many side appended: its added rows checked against
  //                                  the whole one side; else checked again
  //   trailing spaces (and text past 32,764 characters), true: hold when the table kept its rows;
  //                                  false: hold when the table is the same; appended: its added
  //                                  rows checked; else checked again
  //   mixed case, true (keys that meet by ignoring case alone): hold when both sides kept their rows
  //   mixed case, false: hold when both are the same; the many side appended and the one side the
  //                                  same: its added rows checked; else checked again
  // A relationship's two facts are checked together, over the same rows.
  // A table read whole by one fact and by its added rows in another is read whole for both (one
  // statement reads a table one way). A fact with no previous answer is checked.
  function incremental(opts, options) {
    const lc = v => String(v).toLowerCase();
    // A compiler of this model and these options, some of them changed.
    const createCompilerFrom = extra => createCompiler(model, { ...options, ...extra });
    const change = t => opts.changes?.[Object.keys(opts.changes ?? {}).find(k => lc(k) === lc(t))] ?? 'other';
    const keptRows = c => c === 'same' || c === 'appended' || c === 'kept';
    const full = createCompilerFrom({}).factsCheck({ ...(opts.tables ? { tables: opts.tables } : {}), ...(opts.only ? { only: opts.only } : {}) });
    const prev = { orphans: opts.previous?.orphans ?? {}, trailingSpaces: opts.previous?.trailingSpaces ?? {}, mixedCase: opts.previous?.mixedCase ?? {} };
    const settled = { orphans: {}, trailingSpaces: {}, ...(full.tables.mixedCase ? { mixedCase: {} } : {}) };
    const check = [], addedOf = new Map();   // key -> table read by its added rows
    for (const [key, ts] of Object.entries(full.tables.orphans)) {
      const [manyName, oneName] = [key.split('|')[1], ts.find(t => lc(t) !== lc(key.split('|')[1])) ?? ts[0]];
      const p = prev.orphans[key], cm = change(manyName), co = change(oneName);
      // Each of its facts: settled, or whether the added rows are enough to check it.
      const open = [];
      if (p === true && keptRows(cm) && co === 'same') settled.orphans[key] = true;
      else if (p === false && keptRows(co) && cm === 'same') settled.orphans[key] = false;
      else open.push(p === false && keptRows(co) && cm === 'appended');
      if (full.tables.mixedCase?.[key]) {
        const m = prev.mixedCase[key];
        if (m === true && keptRows(cm) && keptRows(co)) settled.mixedCase[key] = true;
        else if (m === false && cm === 'same' && co === 'same') settled.mixedCase[key] = false;
        else open.push(m === false && cm === 'appended' && co === 'same');
      }
      if (!open.length) continue;
      check.push(key);
      if (opts.rowsAdded && open.every(Boolean)) addedOf.set(key, manyName);
    }
    for (const [key, [table]] of Object.entries(full.tables.trailingSpaces)) {
      const p = prev.trailingSpaces[key], c = change(table);
      if (p === true && keptRows(c)) settled.trailingSpaces[key] = true;
      else if (p === false && c === 'same') settled.trailingSpaces[key] = false;
      else if (p === false && c === 'appended' && opts.rowsAdded) { check.push(key); addedOf.set(key, table); }
      else check.push(key);
    }
    // A table read by its added rows only when no fact to check reads it whole.
    const readsWhole = new Set();
    for (const key of check) {
      const tables = full.tables.orphans[key] ?? full.tables.trailingSpaces[key];
      for (const t of tables) if (lc(addedOf.get(key) ?? '') !== lc(t)) readsWhole.add(lc(t));
    }
    const added = new Set([...addedOf.values()].map(lc).filter(t => !readsWhole.has(t)));
    const tableSource = options.tableSource;
    const sub = check.length
      ? createCompilerFrom({ tableSource: (t, fallback) => (added.has(lc(t.name)) ? opts.rowsAdded(t) : tableSource?.(t, fallback)) })
        .factsCheck({ ...(opts.tables ? { tables: opts.tables } : {}), only: check })
      : null;
    const tables = { orphans: {}, trailingSpaces: {} };
    for (const k of check) for (const kind of FACTS) if (full.tables[kind]?.[k]) (tables[kind] ??= {})[k] = full.tables[kind][k];
    return {
      settled,
      sql: sub?.sql ?? null,
      tables,
      // Which checked facts read a table by its added rows: { [key]: table }.
      added: Object.fromEntries(check.filter(k => addedOf.has(k) && added.has(lc(addedOf.get(k)))).map(k => [k, addedOf.get(k)])),
      read(row) {
        const got = sub ? sub.read(row) : { orphans: {}, trailingSpaces: {} };
        // (A fact checked on the added rows only had none before: none there is none, some is some. A
        // settled one is settled, whatever the rows read for the relationship's other fact say.)
        const out = {};
        for (const kind of FACTS) if (settled[kind]) out[kind] = { ...got[kind], ...settled[kind] };
        if (got.orphanSample) out.orphanSample = got.orphanSample;
        return out;
      },
    };
  }
  // The trailing spaces test of each stored text column: { items, columns } (trailingSpacesCheck).
  const trailingParts = (keep = () => true, want = () => true) => {
    const columns = [], items = [];
    for (const t of model.tables.values()) {
      if (t.calc || t.calcGroup || !keep(t)) continue;
      for (const c of t.columns) {
        if (c.expr || (c.type !== 'string' && c.type !== 'datetime') || !want(`${t.name}|${c.name}`)) continue;
        const scan = P.scan(t), col = scan.cols.find(x => x.lineage === c);
        if (!col) continue;
        if (c.type === 'datetime') {
          // A date before Power BI's first day (FIRST_DAY, trim.js): Direct Lake does not load the column.
          const old = P.cmp('lt', P.ref(col), { k: 'lit', v: FIRST_DAY, t: 'datetime', nn: true });
          items.push({ name: `s${items.length}`, expr: P.exists(P.select(scan, old)), by: null, cast: null });
          columns.push({ key: `${t.name}|${c.name}`, table: t.name, column: c.name });
          continue;
        }
        // A value past the longest text Power BI keeps (LOAD_TEXT, trim.js).
        const long = P.cmp('gt', { k: 'pop', op: 'call', name: 'length', a: [P.ref(col)], t: 'int', nn: false }, { k: 'lit', v: LOAD_TEXT, t: 'int', nn: true });
        // (Trailing spaces are kept, as Direct Lake keeps them: only a value past LOAD_TEXT counts.)
        items.push({ name: `s${items.length}`, expr: P.exists(P.select(scan, long)), by: null, cast: null });
        columns.push({ key: `${t.name}|${c.name}`, table: t.name, column: c.name });
      }
    }
    return { items, columns };
  };
  return {
    // The orphans option's answers, as one statement to run on the data: { sql, rels }. sql is a
    // SELECT of one row, a boolean column for each entry of rels (true: that relationship's many
    // side holds a key its one side lacks, a NULL or empty one too); rels are what orphans
    // receives ({ key, name, many, one }), so a caller keys its answers by rel.key. In this
    // compiler's dialect and with its tableSource. It reads the tables as the blank row's own test
    // does: without row-level security. A relationship on a calculated column is not listed.
    // `only`: check only the listed relationship keys.
    orphanCheck(opts) {
      opts = checkOptions('orphanCheck', opts, ORPHAN_CHECK);
      const { options, calcColumn, calcTable, security, padded } = current();
      const o = { ...options, calcColumn, calcTable, security };
      let want = () => true;
      if (opts.only != null) {
        const all = new Set(new Lowerer(model, o).orphanCheck().rels.map(r => r.key));
        for (const k of opts.only) if (!all.has(k)) throw inputError(`orphanCheck: no relationship ${k} (only takes keys of orphanCheck().rels)`);
        const set = new Set(opts.only);
        want = k => set.has(k);
      }
      const p = new Lowerer(model, o).orphanCheck(() => true, want);
      const plan = finalize(trimScans(unnestPipe(p.plan), padded), p.columns, false);
      return { sql: new PlanSql(model, dialect, o).query({ ...p, plan }), rels: p.rels };
    },
    // The trailingSpaces option's answers, as one statement to run on the data: { sql, columns }.
    // sql is a SELECT of one row, a boolean for each entry of columns ({ key, table, column }, what
    // trailingSpaces receives): true where a value of that text column ends in a space. In this
    // compiler's dialect and with its tableSource; without row-level security. Calculated
    // tables, calculation groups and calculated columns are not listed.
    trailingSpacesCheck() {
      const { options } = current();
      const { items, columns } = trailingParts();
      const p = { plan: P.output(P.oneRow(), items, [], []), ordered: false, columns: items.map(i => ({ name: i.name, dax: null, type: 'bool', lineage: null })) };
      const plan = finalize(unnestPipe(p.plan), p.columns, false);
      return { sql: new PlanSql(model, dialect, options).query({ ...p, plan }), columns };
    },
    // Both checks in one statement, and what its row says as plain data (the facts option):
    // { sql, read(row) -> facts, tables }. sql is one SELECT of one row: the orphans test of each
    // relationship (as orphanCheck's) and the trailing spaces test of each text column (as
    // trailingSpacesCheck's, of the values as stored), so an engine can share the tables' scans.
    // read takes that row, an array or an object by column, its values booleans or 'true' /
    // 'false' text, and gives { orphans: { [rel.key]: bool }, trailingSpaces: { [column.key]:
    // true } } (a value that is neither is no answer: tested in the SQL). tables: the tables each
    // answer reads, { orphans: { [key]: [tables] }, trailingSpaces: { [key]: [table] } }, so a host
    // ties the facts to the snapshots it read. dax-sql runs nothing: the host runs sql.
    // mixedCase: { [rel.key]: bool } too, where a relationship checked is of text keys (not on T-SQL):
    // whether a key of one side is one of the other only by ignoring its letters' case, as the
    // mixedCase option says it; its tables in `tables`, under the same keys.
    // `tables`: the model tables the host vouches for (its pinned snapshots); only the facts that
    // read nothing else are checked and read. A name the model lacks is an INPUT error. When no
    // fact is left, sql is null: nothing to run, and read gives no answer.
    // `only`: the fact keys to check (the keys of `tables`), the rest left out; a key the model has
    // no fact of is an INPUT error. read() gives each checked relationship true or false, each
    // checked text column true or false (absent: no answer), and orphanSample (when any relationship
    // has orphans): for each such relationship, up to 5 of its missing keys as text, so that a host can test those alone when
    // the one side changes.
    factsCheck(opts) {
      opts = checkOptions('factsCheck', opts, FACTS_CHECK);
      if (opts.previous || opts.changes) return incremental(opts, current().options);
      let keep = () => true;
      if (opts.tables != null) {
        for (const n of opts.tables) if (!model.hasTable(n)) throw inputError(`factsCheck: the model has no table ${n}`);
        const named = new Set(opts.tables.map(n => model.table(n)));
        keep = t => named.has(t);
      }
      const { options, calcColumn, calcTable, security, padded } = current();
      // (Without the mixedCase already known: joined by it, the test would find none.)
      const o = { ...options, calcColumn, calcTable, security, mixedCase: undefined };
      const only = opts.only ? new Set(opts.only) : null;
      if (only) {
        const all = new Set([...new Lowerer(model, o).orphanCheck(keep).rels.map(r => r.key), ...trailingParts(keep).columns.map(c => c.key)]);
        for (const k of only) if (!all.has(k)) throw inputError(`factsCheck: no fact ${k} (only takes the keys of factsCheck().tables)`);
      }
      const want = k => !only || only.has(k);
      const op = new Lowerer(model, o).orphanCheck(keep, want, 5, !!dialect.binaryText), tp = trailingParts(t => keep(t), want);
      if (!op.rels.length && !tp.columns.length) {
        return { sql: null, tables: { orphans: {}, trailingSpaces: {} }, read: () => ({ orphans: {}, trailingSpaces: {} }) };
      }
      // Each half through the passes alone: the orphans' keys read trimmed where trailingSpaces
      // says (as Power BI loads them), the trailing spaces' values as stored.
      const a = trimScans(unnestPipe(op.plan), padded), b = unnestPipe(P.output(P.oneRow(), tp.items, [], []));
      const items = [...a.items, ...b.items];
      const columns = items.map(i => ({ name: i.name, dax: null, type: /^sample\d/.test(i.name) ? 'string' : 'bool', lineage: null }));
      const joined = { ...a, items, defs: [...(a.defs ?? []), ...(b.defs ?? [])] };
      const plan = finalize(joined, columns, false);
      const sql = new PlanSql(model, dialect, o).query({ plan, ordered: false, columns });
      const mixed = op.mixedKeys, rels = op.rels, cols = tp.columns, names = columns.map(c => c.name), tpNames = b.items.map(i => i.name);
      const answer = v => (v === true || v === false ? v
        : typeof v === 'string' && /^\s*(true|false)\s*$/i.test(v) ? /true/i.test(v) : undefined);
      return {
        sql,
        tables: {
          orphans: Object.fromEntries(rels.map(r => [r.key, [...new Set([r.many.table, r.one.table])]])),
          trailingSpaces: Object.fromEntries(cols.map(c => [c.key, [c.table]])),
          ...(mixed.length ? { mixedCase: Object.fromEntries(rels.filter(r => mixed.includes(r.key)).map(r => [r.key, [...new Set([r.many.table, r.one.table])]])) } : {}),
        },
        read(row) {
          if (row === null || typeof row !== 'object') throw inputError('factsCheck().read: the row is an array or an object by column');
          if (Array.isArray(row) && row.length !== names.length) throw inputError(`factsCheck().read: the row has ${row.length} values, the statement ${names.length}`);
          const at = i => answer(Array.isArray(row) ? row[i] : row[names[i]]);
          const facts = { orphans: {}, trailingSpaces: {}, orphanSample: {} };
          const raw = i => (Array.isArray(row) ? row[i] : row[names[i]]);
          const sampleAt = names.findIndex(n => /^sample\d/.test(n));
          rels.forEach((r, i) => {
            const v = at(i);
            if (v !== undefined) facts.orphans[r.key] = v;
            const s = sampleAt >= 0 ? raw(sampleAt + i) : null;
            if (v === true && typeof s === 'string' && s !== '') facts.orphanSample[r.key] = s.split('\u001f');
          });
          // Each checked text column true or false; absent when the row gave no answer for it.
          const at2 = j => answer(raw(names.indexOf(tpNames[j])));
          cols.forEach((c, j) => { const v = at2(j); if (v !== undefined) facts.trailingSpaces[c.key] = v; });
          if (mixed.length) facts.mixedCase = {};
          mixed.forEach((k, i) => { const v = answer(raw(names.indexOf(`m${i}`))); if (v !== undefined) facts.mixedCase[k] = v; });
          // (orphanSample only when there is one: no orphans, no key of it.)
          if (!Object.keys(facts.orphanSample).length) delete facts.orphanSample;
          return facts;
        },
      };
    },
  };
}
