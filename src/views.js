// Semantic views: models a SQL engine's users name in their SQL, and the statements that make,
// drop and list them. Engine-neutral: this keeps the views and turns a text into what to run;
// where a view is stored, and how its file is read, is the host's (a DuckDB extension keeps
// them in a table, an editor in its settings).
//
//   CREATE [OR REPLACE] SEMANTIC VIEW [IF NOT EXISTS] [db.][schema.]v FROM '<path>'
//   DROP SEMANTIC VIEW [IF EXISTS] v
//
// A view in a schema of its own (not 'main') is named in full as schema.v, so two models of one
// name in two schemas (two workspaces' sales) are two views. SQL names one in full, or by v alone
// while only one view is called v; a name that fits several is an error that lists them.
//   SHOW SEMANTIC VIEWS
//   SHOW SEMANTIC DIMENSIONS IN v [FOR METRIC m]
//   SHOW SEMANTIC METRICS IN v
//   DESCRIBE v                          DuckDB's column list
//   DESCRIBE SEMANTIC VIEW v            the view and its members, with context and SQL references
//   any other statement: each model query compiled in place (compileStatement), and each
//   (DESCRIBE v) or (SHOW SEMANTIC ...) in it replaced by its rows, so they read as subqueries
//
// createViews() (index.js) returns:
//   define(name, model, { path, db, schema, mode, tablesFrom, ...compilerOptions })
//                      'created' | 'exists'; mode 'create' (an error if it exists), 'replace',
//                      'if_not_exists'
//   drop(name, { ifExists })     true when there was one
//   get(name), list()
//   rewrite(sql)       null when nothing in the text is a view's, or one entry per statement:
//                      { create: { db, schema, name, path, mode, exists } } — the host reads
//                      the file and calls define; { drop: { name, ifExists, exists } } — the
//                      host forgets it and calls drop; { refresh: { name, exists } } — the host
//                      reads the data again; { sql } — what to run. `exists`: whether a view of
//                      that name is defined. A view statement is carried out by the host, which
//                      says whether a missing (or present) view is an error: define and drop
//                      throw CATALOG for it, rewrite does not.
// Errors are DaxError: SYNTAX for a statement that does not read, CATALOG for a view that is
// missing (a statement that reads one: SHOW, DESCRIBE, a query) or already there (define).
import { DaxError } from './errors.js';
import { fromClause, nameParts, spliceStatement, numberMarkers } from './sql.js';
import { checkOptions, input, VIEWS, DEFINE, UPDATE, DROP, NAMES, REWRITE } from './options.js';

const lc = s => String(s).toLowerCase();
const str = s => (s == null ? 'NULL' : `'${String(s).replace(/'/g, "''")}'`);
const ident = s => `"${String(s).replace(/"/g, '""')}"`;
const fail = (message, code) => new DaxError(message, { code });

// ---------------------------------------------------------------------------------------------
// Tokens: enough to split statements and read the views' own ones. Strings, quoted names, $$
// strings and comments are single tokens, so nothing inside them counts.
function tokens(sql) {
  const out = [];
  let i = 0;
  const n = sql.length;
  while (i < n) {
    const c = sql[i];
    if (/\s/.test(c)) { i++; continue; }
    const at = i;
    if (c === '-' && sql[i + 1] === '-') {
      while (i < n && sql[i] !== '\n') i++;
      continue;
    }
    if (c === '/' && sql[i + 1] === '*') {
      const e = sql.indexOf('*/', i + 2);
      i = e < 0 ? n : e + 2;
      continue;
    }
    if (c === "'" || c === '"') {
      // E'...': a backslash takes the next character, a quote too.
      const escapes = c === "'" && /^[Ee]$/.test(sql[i - 1] ?? '') && !/[\w$]/.test(sql[i - 2] ?? '');
      i++;
      let v = '';
      while (i < n) {
        if (escapes && sql[i] === '\\' && i + 1 < n) { v += sql[i] + sql[i + 1]; i += 2; continue; }
        if (sql[i] === c) {
          if (sql[i + 1] === c) { v += c; i += 2; continue; }
          i++;
          break;
        }
        v += sql[i++];
      }
      out.push({ t: c === "'" ? 'str' : 'name', v, at, end: i });
      continue;
    }
    if (c === '$') {
      const m = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/.exec(sql.slice(i));
      if (m) {
        const e = sql.indexOf(m[0], i + m[0].length);
        const stop = e < 0 ? n : e;
        out.push({ t: 'str', v: sql.slice(i + m[0].length, stop), at, end: e < 0 ? n : e + m[0].length });
        i = e < 0 ? n : e + m[0].length;
        continue;
      }
    }
    if (/[A-Za-z_\u0080-￿]/.test(c)) {
      while (i < n && /[A-Za-z0-9_$\u0080-￿]/.test(sql[i])) i++;
      out.push({ t: 'word', v: sql.slice(at, i), at, end: i });
      continue;
    }
    i++;
    out.push({ t: c === ';' ? ';' : 'sym', v: c, at, end: i });
  }
  return out;
}

// The statements of a text, each { text, toks, start } (toks' positions are in the whole text);
// the separators are dropped.
function statements(sql) {
  const toks = tokens(sql);
  const out = [];
  let start = 0, from = 0;
  for (let k = 0; k <= toks.length; k++) {
    if (k < toks.length && toks[k].t !== ';') continue;
    const end = k < toks.length ? toks[k].at : sql.length;
    const own = toks.slice(from, k);
    if (own.length) out.push({ text: sql.slice(start, end), toks: own, start });
    if (k < toks.length) start = toks[k].end;
    from = k + 1;
  }
  return out;
}

// A small reader over a statement's tokens.
function reader(toks) {
  let k = 0;
  const r = {
    done: () => k >= toks.length,
    peekWord: w => toks[k]?.t === 'word' && toks[k].v.toUpperCase() === w,
    word(w) {
      if (!r.peekWord(w)) return false;
      k++;
      return true;
    },
    words(...ws) {
      const save = k;
      for (const w of ws) if (!r.word(w)) { k = save; return false; }
      return true;
    },
    expect(...ws) {
      if (!r.words(...ws)) throw fail(`syntax error: expected ${ws.join(' ')}`, 'SYNTAX');
    },
    name() {
      const t = toks[k];
      if (t?.t !== 'word' && t?.t !== 'name') throw fail('syntax error: expected a name', 'SYNTAX');
      k++;
      return t.v;
    },
    // [db.][schema.]name, as its parts.
    qualified() {
      const parts = [r.name()];
      while (toks[k]?.t === 'sym' && toks[k].v === '.') { k++; parts.push(r.name()); }
      if (parts.length > 3) throw fail(`syntax error: too many parts in ${parts.join('.')}`, 'SYNTAX');
      return parts;
    },
    string() {
      const t = toks[k];
      if (t?.t !== 'str') throw fail('syntax error: expected a quoted path', 'SYNTAX');
      k++;
      return t.v;
    },
    end() {
      if (k < toks.length) throw fail(`syntax error at or near "${toks[k].v}"`, 'SYNTAX');
    },
  };
  return r;
}

// ---------------------------------------------------------------------------------------------
// What the inspecting statements list, as a SELECT over VALUES.

const DUCK_TYPES = { int: 'BIGINT', double: 'DOUBLE', decimal: 'DOUBLE', string: 'VARCHAR', datetime: 'TIMESTAMP', bool: 'BOOLEAN', variant: 'VARCHAR' };
const duckType = t => DUCK_TYPES[t] ?? 'VARCHAR';

// Rows as a SELECT over VALUES; with none, the columns typed and no row. In T-SQL (`tsql`), which
// has no ::, no BOOLEAN and no FALSE, and drops a literal's trailing spaces unless it is N'...'.
function rows(columns, list, tsql = false) {
  const names = columns.map(([n]) => ident(n)).join(', ');
  const type = t => (!tsql ? t : t === 'BOOLEAN' ? 'BIT' : t === 'VARCHAR' ? 'VARCHAR(8000)' : t);
  const blank = t => (tsql ? `CAST(NULL AS ${type(t)})` : `NULL::${t}`);
  if (!list.length) {
    const nulls = columns.map(([, t]) => blank(t)).join(', ');
    return `SELECT * FROM (VALUES (${nulls})) t(${names}) WHERE ${tsql ? '1 = 0' : 'false'}`;
  }
  const bool = x => (tsql ? `CAST(${x ? 1 : 0} AS BIT)` : x ? 'true' : 'false');
  // (A host's column of another type, viewColumns': its value cast from text.)
  const text = x => (tsql ? `N${str(x)}` : str(x));
  const cell = (x, t) => (x == null ? blank(t) : t === 'BOOLEAN' ? bool(x) : t === 'VARCHAR' ? text(x) : `CAST(${text(String(x))} AS ${type(t)})`);
  const values = list.map(r => `(${r.map((x, i) => cell(x, columns[i][1])).join(', ')})`).join(',\n  ');
  return `SELECT * FROM (VALUES\n  ${values}) t(${names})`;
}

const ITEM_COLUMNS = [['database_name', 'VARCHAR'], ['schema_name', 'VARCHAR'], ['view_name', 'VARCHAR'], ['table_name', 'VARCHAR'],
  ['name', 'VARCHAR'], ['data_type', 'VARCHAR'], ['expression', 'VARCHAR'], ['format_string', 'VARCHAR'], ['hidden', 'BOOLEAN'],
  ['comment', 'VARCHAR'], ['ai_context', 'VARCHAR']];
const VIEW_COLUMNS = [['database_name', 'VARCHAR'], ['schema_name', 'VARCHAR'], ['view_name', 'VARCHAR'], ['path', 'VARCHAR'],
  ['tables_from', 'VARCHAR'], ['comment', 'VARCHAR'], ['ai_context', 'VARCHAR']];
const DESCRIBE_COLUMNS = [['column_name', 'VARCHAR'], ['column_type', 'VARCHAR'], ['null', 'VARCHAR'], ['key', 'VARCHAR'],
  ['default', 'VARCHAR'], ['extra', 'VARCHAR']];
const SEMANTIC_COLUMNS = [...DESCRIBE_COLUMNS, ['database_name', 'VARCHAR'], ['schema_name', 'VARCHAR'], ['view_name', 'VARCHAR'],
  ['table_name', 'VARCHAR'], ['name', 'VARCHAR'], ['format_string', 'VARCHAR'], ['hidden', 'BOOLEAN'],
  ['comment', 'VARCHAR'], ['ai_context', 'VARCHAR'], ['sql_reference', 'VARCHAR']];

// A measure's type: describe()'s, the compiler's for the measure alone.
const measureType = (v, m) => m.type;
const jsonOf = v => (v != null ? JSON.stringify(v) : null);

// (What a host may list of a model is the compiler's describe(): the views read nothing else.)
function dimensions(v, tables = v.compiler.describe().tables) {
  return tables.flatMap(t => t.columns.map(c => [v.db, v.schema, v.name, t.name, c.name, duckType(c.type), c.expression, c.formatString, t.hidden || c.hidden, c.description, jsonOf(c.aiContext)]));
}

function metrics(v) {
  return v.compiler.describe().measures.map(m =>
    [v.db, v.schema, v.name, m.table, m.name, duckType(measureType(v, m)), m.expression, m.formatString, m.hidden, m.description, jsonOf(m.aiContext)]);
}

function describe(v, tsql, viewRef = null) {
  const list = [];
  const d = v.compiler.describe();
  const counts = new Map();
  if (viewRef != null) {
    list.push([v.name, null, null, null, null, 'view', v.db, v.schema, v.name, null, v.name, null, null,
      d.description, jsonOf(d.aiContext), viewRef]);
    // Hidden columns still participate in name resolution.
    for (const t of d.tables) for (const c of t.columns) counts.set(lc(c.name), (counts.get(lc(c.name)) ?? 0) + 1);
  }
  for (const t of d.tables) {
    for (const c of t.columns) {
      const row = [`${t.name}.${c.name}`, duckType(c.type), c.nullable ? 'YES' : 'NO', c.unique ? 'PRI' : null, null, 'column'];
      if (viewRef != null) {
        const prefix = counts.get(lc(c.name)) > 1 ? `${ident(t.name)}.` : '';
        row.push(v.db, v.schema, v.name, t.name, c.name, c.formatString, t.hidden || c.hidden,
          c.description, jsonOf(c.aiContext), prefix + ident(c.name));
      }
      list.push(row);
    }
  }
  for (const m of d.measures) {
    const row = [m.name, duckType(measureType(v, m)), 'YES', null, null, 'measure'];
    if (viewRef != null) row.push(v.db, v.schema, v.name, m.table, m.name, m.formatString, m.hidden,
      m.description, jsonOf(m.aiContext), `AGG(${ident(m.name)})`);
    list.push(row);
  }
  return rows(viewRef == null ? DESCRIBE_COLUMNS : SEMANTIC_COLUMNS, list, tsql);
}

// Where a statement's query starts when something comes before it (EXPLAIN, DESCRIBE,
// CREATE TABLE ... AS, INSERT INTO ...): its first SELECT or WITH outside parentheses after the
// first token; -1 when there is none.
function queryStart(toks) {
  let depth = 0;
  for (let k = 0; k < toks.length; k++) {
    const t = toks[k];
    if (t.t === 'sym' && t.v === '(') depth++;
    else if (t.t === 'sym' && t.v === ')') depth--;
    else if (k > 0 && depth === 0 && t.t === 'word' && /^(SELECT|WITH)$/i.test(t.v)) return k;
  }
  return -1;
}

// ---------------------------------------------------------------------------------------------

// A part of a view's name as SQL writes it: bare when it can be, quoted when it must.
const part = s => (/^[A-Za-z_][A-Za-z0-9_]*$/.test(s) ? s : ident(s));

// `fullNames`: a statement reaches a view only by its whole name, db.schema.name. A host whose
// names are a contract takes this, so a shorter name can't read a view by accident; a shorter one
// is then not a view's, and goes to the engine as written. Its own calls (get, drop) are unchanged.
// `dialect`: the SQL the views' queries and the inspecting statements are written in, as
// createCompiler takes it ('duckdb' by default).
// `viewColumns`: a host's own columns of SHOW SEMANTIC VIEWS, after the built-in columns, [[name, SQL type]]
// (the DuckDB extension's data_as_of): a view's values given to define (`columns`) or annotate
// (they change after it is defined), NULL where none is.
export function makeViews(createCompiler, options = {}) {
  const { fullNames = false, dialect = 'duckdb', viewColumns = [], db: home = null } = checkOptions('createViews', options, VIEWS);
  const tsql = (typeof dialect === 'string' ? dialect : dialect?.name) === 'tsql';
  const own = new Set(viewColumns.map(([n]) => lc(n)));
  const showColumns = [...VIEW_COLUMNS, ...viewColumns.map(([n, t]) => [n, String(t).toUpperCase()])];
  // A view's values of the host's columns, checked: only those columns, each a text, number or
  // boolean (null: none).
  const columnValues = (what, values) => {
    for (const [k, x] of Object.entries(values ?? {})) {
      if (!own.has(lc(k))) throw input(`${what}: no column ${k} of SHOW SEMANTIC VIEWS (createViews' viewColumns: ${viewColumns.map(([n]) => n).join(', ') || 'none'})`);
      if (x != null && !['string', 'number', 'boolean'].includes(typeof x)) throw input(`${what}: column ${k} is a text, a number or a boolean`);
    }
    return Object.fromEntries(Object.entries(values ?? {}).map(([k, x]) => [lc(k), x]));
  };
  // Store all three parts, even when a statement can leave the database or main schema out.
  const views = new Map();
  const partsOf = (name, schema) => (schema && lc(schema) !== 'main' ? [String(schema), String(name)] : [String(name)]);
  const keyOf = (db, schema, name) => [db ?? home ?? 'memory', schema ?? 'main', name].map(lc).join('\u0000');
  const withParts = ref => [...views.values()].filter(v => v.parts.length === ref.length && v.parts.every((p, i) => lc(p) === ref[i]));

  // A view's names in full: db.name for one of the schema main as db.main.name too, so
  // `main.v` and `memory.main.v` reach it as `v` and `memory.v` do.
  const fulls = v => {
    const a = [lc(v.db ?? ''), ...v.parts.map(lc)], b = [lc(v.db ?? ''), lc(v.schema ?? 'main'), lc(v.name)];
    return a.length === b.length ? [a] : [a, b];
  };
  const endsWith = (full, ref) => ref.length <= full.length && ref.every((p, i) => p === full[full.length - ref.length + i]);

  // The view a name means, written whole (`ws.model`) or in part (`model`): null when none,
  // and an error when the part fits more than one, naming them.
  function resolve(name) {
    const ref = nameParts(name).map(lc);
    if (ref.length === 3) return views.get(keyOf(...ref)) ?? null;
    const exact = withParts(ref);
    const fits = exact.length ? exact : [...views.values()].filter(v => fulls(v).some(full => endsWith(full, ref)));
    if (fits.length > 1) {
      throw fail(`semantic view ${ref.join('.')} is ambiguous: name it in full — ${fits.map(v => v.sqlName).join(', ')}`, 'CATALOG');
    }
    return fits[0] ?? null;
  }

  // The view a statement's name means.
  function named(name) {
    if (!fullNames) return resolve(name);
    const ref = nameParts(name).map(lc);
    // `db`: a name of one part fewer than db.schema.name is read in it (ws.model, onelake.ws.model).
    const refs = home != null && ref.length === 2 ? [ref, [lc(home), ...ref]] : [ref];
    return [...views.values()].find(v => fulls(v).some(full => refs.some(r => r.length === full.length && r.every((p, i) => p === full[i])))) ?? null;
  }

  // The names a text's statements read views by, from the tokenizer rewrite reads them with
  // (comments, strings and quoted names as SQL has them): a relation's after FROM or JOIN, and
  // the one SHOW ... IN, DESCRIBE [SEMANTIC VIEW] or REFRESH SEMANTIC VIEW names. Each once, as
  // { parts, view } (view: whether a defined view is that name), those `match(parts)` keeps: a
  // host that defines views when a statement names one defines those first, then rewrites.
  function names(sql, given = {}) {
    const { match = null } = checkOptions('names', given, NAMES);
    const isName = t => t?.t === 'word' || t?.t === 'name';
    const isDot = t => t?.t === 'sym' && t.v === '.';
    const out = new Map();
    const at = (toks, k) => {
      if (!isName(toks[k])) return;
      const parts = [toks[k].v];
      for (let e = k; isDot(toks[e + 1]) && isName(toks[e + 2]); e += 2) parts.push(toks[e + 2].v);
      if (parts.length > 3) return;
      const key = parts.map(lc).join('\u0000');
      if (out.has(key) || (match && !match([...parts]))) return;
      let v = null;
      try { v = named(parts); } catch { v = null; }
      out.set(key, { parts, view: v != null });
    };
    const word = (t, re) => t?.t === 'word' && re.test(t.v);
    for (const { toks } of statements(String(sql))) {
      for (let k = 0; k < toks.length; k++) {
        if (fromClause(toks, k) || word(toks[k], /^JOIN$/i)) at(toks, k + 1);
        else if (word(toks[k], /^IN$/i) && toks.slice(Math.max(0, k - 3), k).some(t => word(t, /^(DIMENSIONS|METRICS)$/i))) at(toks, k + 1);
        else if (word(toks[k], /^(DESCRIBE|DESC)$/i)) at(toks, word(toks[k + 1], /^SEMANTIC$/i) && word(toks[k + 2], /^VIEW$/i) ? k + 3 : k + 1);
        else if (word(toks[k], /^REFRESH$/i) && word(toks[k + 1], /^SEMANTIC$/i) && word(toks[k + 2], /^VIEW$/i)) at(toks, k + 3);
      }
    }
    return [...out.values()];
  }

  function view(name) {
    const v = named(name);
    if (!v) throw fail(`semantic view ${nameParts(name).join('.')} does not exist`, 'CATALOG');
    return v;
  }
  // A view a statement reads: its error, when its model did not read (a restored view).
  const usable = v => {
    if (v.error != null) throw input(`semantic view ${v.name}: ${v.error}`);
    return v;
  };

  // mode 'restore' (a view stored by the host, defined again when it is opened): when its model
  // does not read (or `error` says why it could not be read), the view is kept with that error,
  // listed, and every statement that reads it fails with it; it replaces one of its name.
  function define(name, model, given = {}) {
    const { path = null, db: database, schema: space, mode = 'create', tablesFrom = 'search path', columns = {}, error = null, ...options } = checkOptions('define', given, DEFINE);
    const db = database ?? home ?? 'memory', schema = space ?? 'main';
    const values = columnValues('define', columns);
    const parts = partsOf(name, schema);
    const key = keyOf(db, schema, name);
    const old = views.get(key);
    if (old && mode === 'create') throw fail(`semantic view ${old.sqlName} already exists`, 'CATALOG');
    if (old && mode === 'if_not_exists') return 'exists';
    if (error != null && mode !== 'restore') throw input(`define: error is for mode 'restore' (a view kept with the reason its model does not read)`);
    let compiler = null, why = error;
    if (why == null) {
      try { compiler = createCompiler(model, { dialect, ...options }); } catch (e) {
        if (mode !== 'restore' || (e instanceof DaxError && e.code === 'INPUT' && /^createCompiler: /.test(e.message))) throw e;
        why = e.message;
      }
    }
    views.set(key, { db, schema, name, parts, path, tablesFrom, compiler, columns: values, ...(why != null ? { error: String(why) } : {}),
      get sqlName() {
        // DROP and REFRESH return a name the host can resolve even after another database opens.
        return (withParts(parts.map(lc)).length > 1 ? [db, schema, name] : parts).map(part).join('.');
      },
    });
    return 'created';
  }

  // A view's values of the host's columns (viewColumns), changed after it is defined: those given
  // replace theirs (null: none), the others are kept.
  function annotate(name, values) {
    const v = resolve(name);
    if (!v) throw fail(`semantic view ${nameParts(name).join('.')} does not exist`, 'CATALOG');
    v.columns = { ...v.columns, ...columnValues('annotate', values) };
  }

  // Update tableSource, tablesFrom, and/or host columns in place without rebuilding Model.
  function update(name, given = {}) {
    const { tableSource, tablesFrom, columns } = checkOptions('update', given, UPDATE);
    const v = resolve(name);
    if (!v) throw fail(`semantic view ${nameParts(name).join('.')} does not exist`, 'CATALOG');
    if (Object.hasOwn(given ?? {}, 'tablesFrom')) v.tablesFrom = tablesFrom ?? 'search path';
    if (columns !== undefined) v.columns = { ...v.columns, ...columnValues('update', columns) };
    if (Object.hasOwn(given ?? {}, 'tableSource') && v.compiler) v.compiler.setTableSource(tableSource);
  }

  // Merge newly discovered data facts (orphans, trailingSpaces, mixedCase) into a view's compiler in place.
  function setFacts(name, facts) {
    const v = resolve(name);
    if (!v) throw fail(`semantic view ${nameParts(name).join('.')} does not exist`, 'CATALOG');
    usable(v).compiler.setFacts(facts);
  }

  function drop(name, given = {}) {
    const { ifExists = false } = checkOptions('drop', given, DROP);
    const v = resolve(name);
    if (!v) {
      if (ifExists) return false;
      throw fail(`semantic view ${nameParts(name).join('.')} does not exist`, 'CATALOG');
    }
    views.delete(keyOf(v.db, v.schema, v.name));
    return true;
  }

  // The views' own statements, or null for any other.
  function ownStatement(toks) {
    const r = reader(toks);
    if (r.word('CREATE')) {
      const replace = r.words('OR', 'REPLACE');
      if (!r.words('SEMANTIC', 'VIEW')) return null;
      const ifNotExists = r.words('IF', 'NOT', 'EXISTS');
      // The two say opposite things of a view that exists (as SQL has it for its own objects).
      if (replace && ifNotExists) throw fail('syntax error: CREATE OR REPLACE SEMANTIC VIEW cannot be combined with IF NOT EXISTS', 'SYNTAX');
      const parts = r.qualified();
      r.expect('FROM');
      const path = r.string();
      r.end();
      const name = parts[parts.length - 1];
      const schema = parts.length > 1 ? parts[parts.length - 2] : null;
      const mode = replace ? 'replace' : ifNotExists ? 'if_not_exists' : 'create';
      // Whether one of the name is defined: the host carries the statement out (define throws
      // CATALOG for a CREATE of a view that exists), so whether that is an error is its call.
      const db = parts.length === 3 ? parts[0] : null;
      const exists = views.has(keyOf(db, schema, name));
      return { create: { db, schema, name, path, mode, exists } };
    }
    if (r.word('DROP')) {
      if (!r.words('SEMANTIC', 'VIEW')) return null;
      const ifExists = r.words('IF', 'EXISTS');
      const parts = r.qualified();
      r.end();
      const v = named(parts);
      // The name in full, so the host drops this view and no other of its name; exists: whether
      // one is defined (drop() throws CATALOG for one that is not, unless ifExists).
      return { drop: { name: v ? v.sqlName : parts.map(part).join('.'), ifExists, exists: !!v } };
    }
    if (r.word('SHOW')) {
      if (!r.word('SEMANTIC')) return null;
      if (r.word('VIEWS')) {
        r.end();
        const list = [...views.values()].map(v => {
          const m = v.compiler?.model;
          return [v.db, v.schema, v.name, v.path, v.tablesFrom, m?.description ?? null, jsonOf(m?.aiContext), ...viewColumns.map(([n]) => v.columns?.[lc(n)] ?? null)];
        });
        return { sql: rows(showColumns, list, tsql) };
      }
      const dims = r.word('DIMENSIONS');
      if (!dims) r.expect('METRICS');
      r.expect('IN');
      const v = usable(view(r.qualified()));
      if (!dims) {
        r.end();
        return { sql: rows(ITEM_COLUMNS, metrics(v), tsql) };
      }
      if (r.words('FOR', 'METRIC')) {
        const name = r.name();
        r.end();
        if (!v.compiler.describe().measures.some(m => lc(m.name) === lc(name))) throw fail(`semantic view ${v.name} has no metric ${name}`, 'CATALOG');
        return { sql: rows(ITEM_COLUMNS, dimensions(v, v.compiler.dimensionsOf(name)), tsql) };
      }
      r.end();
      return { sql: rows(ITEM_COLUMNS, dimensions(v), tsql) };
    }
    // REFRESH SEMANTIC VIEW v: for the host, which reads the data again and defines the view anew.
    if (r.word('REFRESH')) {
      if (!r.words('SEMANTIC', 'VIEW')) return null;
      const parts = r.qualified();
      r.end();
      const v = named(parts);
      return { refresh: { name: v ? v.sqlName : parts.map(part).join('.'), exists: !!v } };
    }
    if (r.word('DESCRIBE') || r.word('DESC')) {
      if (r.done()) return null;
      // DESCRIBE SEMANTIC VIEW v: a view's, or an error when there is none.
      if (r.words('SEMANTIC', 'VIEW')) {
        const parts = r.qualified();
        r.end();
        const v = usable(view(parts));
        const ref = [...parts.slice(0, -1), v.name].map(ident).join('.');
        return { sql: describe(v, tsql, ref) };
      }
      let parts;
      try {
        parts = r.qualified();
        r.end();
      } catch {
        return null;
      }
      const v = named(parts);
      if (!v) return null;
      return { sql: describe(usable(v), tsql) };
    }
    return null;
  }

  // A query's text, its model queries compiled in place; the same text when it names no view.
  // A view is named after FROM or JOIN, in full or in part (`ws.model`, `model`); each way it
  // is written is compiled as written, so the compiled text matches the query's own.
  function compiled(text, toks, probeOpts = null, collected = null) {
    const found = new Map();   // the name as written (lower-cased) -> [view, its parts]
    const isName = t => t?.t === 'word' || t?.t === 'name';
    const isDot = t => t?.t === 'sym' && t.v === '.';
    for (let k = 0; k < toks.length; k++) {
      if (!(fromClause(toks, k) || (toks[k].t === 'word' && /^JOIN$/i.test(toks[k].v))) || !isName(toks[k + 1])) continue;
      const parts = [toks[k + 1].v];
      let e = k + 1;
      while (isDot(toks[e + 1]) && isName(toks[e + 2])) { parts.push(toks[e + 2].v); e += 2; }
      if (parts.length > 3) continue;
      const v = named(parts);
      if (v) found.set(parts.map(lc).join('\u0000'), [usable(v), parts]);
    }
    // Each view's queries found in the text as written, and put in place in one pass: a view's
    // SQL is never read again for another's name (a view named like a table it reads).
    if (!found.size) return text;
    // Its ? numbered across the whole statement, as compileStatement numbers them.
    text = numberMarkers(text);
    let aliases = 0;
    const relations = [];
    for (const [v, parts] of found.values()) {
      const r = v.compiler.statementRelations(text, parts, aliases, probeOpts);
      if (r.whole) {
        if (collected) for (const p of r.whole.probes ?? []) if (!collected.has(p.key)) collected.set(p.key, p);
        return r.whole.sql;
      }
      if (collected) for (const rel of r.relations) for (const p of rel.probes ?? []) if (!collected.has(p.key)) collected.set(p.key, p);
      aliases = r.aliases;
      relations.push(...r.relations);
    }
    return spliceStatement(text, relations, [...found.values()][0][0].compiler.dialect);
  }

  // A statement's text with each (DESCRIBE v) and (SHOW SEMANTIC ...) in it replaced by the rows
  // it lists, so they can be read as subqueries; and each (DESCRIBE | EXPLAIN | SUMMARIZE <query>)
  // with its query compiled, the word kept (a client wraps a statement so: DuckDB's Python
  // client shows a relation as SELECT * FROM (<its text>)).
  function nested(s, probeOpts = null, collected = null) {
    const { toks } = s;
    const found = [];
    for (let k = 0; k < toks.length; k++) {
      const w = toks[k + 1];
      if (toks[k].t !== 'sym' || toks[k].v !== '(' || w?.t !== 'word' || !/^(DESCRIBE|DESC|SHOW|EXPLAIN|SUMMARIZE)$/i.test(w.v)) continue;
      let depth = 0, e = k;
      for (; e < toks.length; e++) {
        if (toks[e].t !== 'sym') continue;
        if (toks[e].v === '(') depth++;
        else if (toks[e].v === ')' && --depth === 0) break;
      }
      if (e >= toks.length) break;
      const inner = toks.slice(k + 1, e);
      const start = toks[k].end - s.start, end = toks[e].at - s.start;
      const own = ownStatement(inner);
      if (own?.sql) found.push({ start, end, sql: own.sql });
      // (DESCRIBE SELECT ...), (EXPLAIN SELECT ...): the query after the prefix compiled.
      else if (!own) found.push({ start, end, sql: statementSql({ text: s.text.slice(start, end), toks: inner, start: toks[k].end }, probeOpts, collected) });
      k = e;
    }
    let out = s.text;
    for (const f of found.reverse()) out = `${out.slice(0, f.start)}${f.sql}${out.slice(f.end)}`;
    return out;
  }

  // A statement that is not the views' own, as the engine runs it: the query after any prefix
  // compiled as a statement of its own, so that a model query can follow EXPLAIN or AS.
  function statementSql(s, probeOpts = null, collected = null) {
    const first = s.toks[0];
    const k = first?.t === 'word' && !/^(SELECT|WITH)$/i.test(first.v) ? queryStart(s.toks) : -1;
    if (k < 0) return compiled(nested(s, probeOpts, collected), s.toks, probeOpts, collected);
    const at = s.toks[k].at;
    const head = { text: s.text.slice(0, at - s.start), toks: s.toks.slice(0, k), start: s.start };
    const tail = { text: s.text.slice(at - s.start), toks: s.toks.slice(k), start: at };
    return nested(head, probeOpts, collected) + compiled(nested(tail, probeOpts, collected), tail.toks, probeOpts, collected);
  }

  // One entry per statement, or null when nothing in the text is a view's.
  function rewrite(sql, given = {}) {
    const checked = checkOptions('rewrite', given, REWRITE);
    const probeOpts = checked.probes ? checked : null;
    let changed = false;
    const out = [];
    for (const s of statements(String(sql))) {
      const own = ownStatement(s.toks);
      if (own) {
        changed = true;
        out.push(own);
        continue;
      }
      const collected = probeOpts ? new Map() : null;
      const c = statementSql(s, probeOpts, collected);
      if (c !== s.text) changed = true;
      out.push(collected ? { sql: c, probes: [...collected.values()] } : { sql: c });
    }
    return changed ? out : null;
  }

  return {
    define,
    annotate,
    update,
    setFacts,
    drop,
    names,
    // A view by its name, in full or in part (an error when the part fits more than one).
    get: name => resolve(name),
    list: () => [...views.values()],
    rewrite,
  };
}
