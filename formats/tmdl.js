// A TMDL model (https://learn.microsoft.com/en-us/analysis-services/tmdl/tmdl-overview) as TMSL,
// and so as dax-sql's model object. Not part of the package: a reader of one format.
//   import { tmdlToModel } from 'dax-sql/formats/tmdl.js';
//   createCompiler(tmdlToModel(text))
// TMDL is a TMSL model written as indented text: an object per line (`table sales`,
// `measure 'Total' = SUM(…)`), its properties one level deeper (`dataType: int64`), a `///` line
// the description of the object after it, and an expression on the object's line or on the lines
// below, one level past its properties. It takes either form Fabric and Power BI write:
//   - one file, the whole model, often inside a script (`createOrReplace`, `database <name>`,
//     `model Model`), as Fabric publishes a semantic view;
//   - a folder (a PBIP's `definition/`): its files' texts, as an array or as { path: text },
//     each holding objects at its root (`tables/Sales.tmdl`, `relationships.tmdl`, `roles/*.tmdl`).
// Read: tables (columns, measures and theirs and the tables' annotations, partitions, hierarchies, a calculation
// group and its items), relationships, roles (a table's filter, object-level security) and
// expressions, with their properties as written. Left out: lineage tags.

import { tmslToModel } from './tmsl.js';
import { DaxError } from '../src/errors.js';

// Properties that only tie an object to where it came from: nothing here reads them.
const LINEAGE = new Set(['lineageTag', 'sourceLineageTag', 'changedProperty']);
// Properties TMSL holds as numbers.
const NUMBERS = new Set(['compatibilityLevel', 'ordinal', 'precedence']);
const LISTS = new Set(['associatedColumn', 'column']);

// A line's depth, by its leading tabs (four spaces count as one, should a file use spaces).
function depthOf(line) {
  const lead = /^[\t ]*/.exec(line)[0];
  let tabs = 0, spaces = 0;
  for (const c of lead) { if (c === '\t') tabs++; else spaces++; }
  return tabs + Math.floor(spaces / 4);
}

// A property's value as TMSL has it: a quoted string unquoted, true and false as booleans.
function valueOf(v) {
  const s = String(v).trim();
  if (s === 'true') return true;
  if (s === 'false') return false;
  const q = /^"((?:[^"]|"")*)"$/.exec(s);
  if (q) return q[1].replace(/""/g, '"');
  const sq = /^'((?:[^']|'')*)'$/.exec(s);
  if (sq) return sq[1].replace(/''/g, "'");
  return s;
}

// A name at the start of `s`: 'quoted' (with '' for ') or bare, up to a space or `=`. { name, rest }.
function nameAt(s) {
  if (s.startsWith("'")) {
    let i = 1, name = '';
    for (; i < s.length; i++) {
      if (s[i] === "'") { if (s[i + 1] === "'") { name += "'"; i++; continue; } break; }
      name += s[i];
    }
    return { name, rest: s.slice(i + 1).trim() };
  }
  const m = /^[^\s=]+/.exec(s);
  return { name: m ? m[0] : '', rest: s.slice(m ? m[0].length : 0).trim() };
}

/**
 * The lines of an expression that goes on below line `i`: those at `min` depth or deeper (blank lines between
 * them kept), or, after a ``` line, up to the closing ```. Their common indentation is taken off, what is past it
 * kept. { text, next }: `next` is the line after the expression.
 */
function expressionBelow(lines, i, min, fenced) {
  const body = [];
  let j = i + 1;
  if (fenced) {
    for (; j < lines.length && lines[j].trim() !== '```'; j++) body.push(lines[j]);
    j++;
  } else {
    // Up to the last line at `min` depth or deeper: blank lines after it belong to what follows.
    let last = i;
    for (; j < lines.length; j++) {
      if (!lines[j].trim()) continue;
      if (depthOf(lines[j]) < min) break;
      last = j;
    }
    body.push(...lines.slice(i + 1, last + 1));
    j = last + 1;
  }
  const lead = Math.min(...body.filter(l => l.trim()).map(l => /^\t*/.exec(l)[0].length));
  const text = body.map(l => (l.trim() ? l.slice(Number.isFinite(lead) ? lead : 0) : '')).join('\n');
  return { text, next: j };
}

// The file as a tree of objects: { type, name, value, description, props, kids }, the root's type '(root)'.
function parseTree(text) {
  const lines = String(text).replace(/^﻿/, '').split(/\r?\n/);
  const root = { type: '(root)', props: {}, kids: [] };
  const stack = [{ node: root, depth: -1 }];
  let description = [];
  const nextDepth = i => {
    for (let k = i + 1; k < lines.length; k++) if (lines[k].trim()) return depthOf(lines[k]);
    return -1;
  };
  for (let i = 0; i < lines.length;) {
    const line = lines[i];
    const s = line.trim();
    if (!s) { i++; continue; }
    const d = depthOf(line);
    if (s.startsWith('///')) { description.push(s.slice(3).replace(/^ /, '')); i++; continue; }
    if (s.startsWith('//')) { i++; continue; }
    while (stack[stack.length - 1].depth >= d) stack.pop();
    const parent = stack[stack.length - 1].node;
    // A value on its line, or written below it (an expression, on the lines at `deeper` depth or past it). A
    // property's is unquoted; an object's is its expression, kept as written ("x" is a DAX string).
    const below = (deeper, v, asProperty = true) => {
      const fenced = v === '```';
      if (v && !fenced) return { value: asProperty ? valueOf(v) : v, next: i + 1 };
      const e = expressionBelow(lines, i, deeper, fenced);
      return { value: e.text, next: e.next };
    };
    // key: value — a property of the object it is under.
    const prop = /^([A-Za-z_]\w*)\s*:\s*(.*)$/.exec(s);
    if (prop) {
      const { value, next } = below(d + 1, prop[2].trim());
      // A calendar's column group names its columns one line each (associatedColumn, column).
      if (LISTS.has(prop[1]) && parent.type === 'calendarColumnGroup') (parent.props[prop[1]] ??= []).push(value);
      else parent.props[prop[1]] = NUMBERS.has(prop[1]) && /^-?\d+(\.\d+)?$/.test(value) ? Number(value) : value;
      i = next;
      continue;
    }
    const word = /^([A-Za-z_]\w*)\s*/.exec(s);
    if (!word) { i++; continue; }
    const rest = s.slice(word[0].length);
    // A calendar's column group: `calendarColumnGroup = month`, its columns below (none: the
    // time-related columns).
    if (word[1] === 'calendarColumnGroup') {
      const node = { type: word[1], name: null, value: rest.startsWith('=') ? valueOf(rest.slice(1).trim()) : null, description: null, props: {}, kids: [] };
      parent.kids.push(node);
      stack.push({ node, depth: d });
      i++;
      continue;
    }
    // key = expression — a property written as an expression (a partition's `source = …`).
    if (rest.startsWith('=')) {
      const { value, next } = below(d + 1, rest.slice(1).trim(), false);
      parent.props[word[1]] = value;
      i = next;
      continue;
    }
    // A word alone: an object when lines go on below it (`source`, `createOrReplace`), else a flag that is set.
    if (!rest) {
      if (nextDepth(i) > d) {
        const node = { type: word[1], name: null, value: null, description: description.join('\n') || null, props: {}, kids: [] };
        parent.kids.push(node);
        stack.push({ node, depth: d });
      } else parent.props[word[1]] = true;
      description = [];
      i++;
      continue;
    }
    // type name [= value]: an object, its value (its expression, a partition's kind) on its line or below it.
    const { name, rest: after } = nameAt(rest);
    let value = null, next = i + 1;
    if (after.startsWith('=')) ({ value, next } = below(d + 2, after.slice(1).trim(), false));
    const node = { type: word[1], name, value, description: description.join('\n') || null, props: {}, kids: [] };
    description = [];
    parent.kids.push(node);
    stack.push({ node, depth: d });
    i = next;
  }
  return root;
}

const kidsOf = (n, type) => n.kids.filter(k => k.type === type);
function findNode(n, type) {
  for (const k of n.kids) {
    if (k.type === type) return k;
    const found = findNode(k, type);
    if (found) return found;
  }
  return null;
}
// An object's own properties as TMSL's, lineage left out, and its description.
function propsOf(n, skip = []) {
  const out = {};
  for (const [k, v] of Object.entries(n.props)) if (!LINEAGE.has(k) && !skip.includes(k)) out[k] = v;
  if (n.description) out.description = n.description;
  return out;
}
const some = list => (list.length ? list : undefined);

// 'Table name'.'column' or table.column: { table, column }.
function columnRef(ref) {
  const s = String(ref).trim();
  // A bare table name ends at the dot; a quoted one may hold dots.
  const { name: table, rest } = s.startsWith("'") ? nameAt(s) : { name: s.split('.')[0], rest: s.slice(s.split('.')[0].length) };
  return { table, column: rest.startsWith('.') ? nameAt(rest.slice(1)).name : '' };
}

// An extended property's value: JSON (Power BI's ParameterMetadata) is TMSL's json property.
function extended(p) {
  let v;
  try { v = JSON.parse(p.value); } catch { return { name: p.name, value: p.value }; }
  return v && typeof v === 'object' ? { name: p.name, type: 'json', value: v } : { name: p.name, value: typeof v === 'string' ? v : p.value };
}
function column(n) {
  const ext = kidsOf(n, 'extendedProperty').map(extended);
  return { name: n.name, ...(n.value != null ? { type: 'calculated', expression: n.value } : {}), ...propsOf(n),
           extendedProperties: some(ext) };
}
function measure(n) {
  const notes = kidsOf(n, 'annotation').map(a => ({ name: a.name, value: a.value ?? '' }));
  return { name: n.name, expression: n.value ?? '', ...propsOf(n), annotations: some(notes) };
}
function partition(n) {
  const kind = n.value || 'm';
  const holder = kidsOf(n, 'source')[0];
  const source = holder ? { type: kind, ...propsOf(holder) }
    : { type: kind, ...(n.props.source != null ? { expression: n.props.source } : {}) };
  return { name: n.name, ...propsOf(n, ['source']), source };
}
function hierarchy(n) {
  return { name: n.name, ...propsOf(n), levels: kidsOf(n, 'level').map((l, i) => ({ name: l.name, ordinal: i, ...propsOf(l) })) };
}
// perspective P / perspectiveTable T / perspectiveColumn C, perspectiveMeasure M, perspectiveHierarchy H.
function perspective(n) {
  return { name: n.name, tables: kidsOf(n, 'perspectiveTable').map(t => ({ name: t.name, ...propsOf(t),
    columns: some(kidsOf(t, 'perspectiveColumn').map(c => ({ name: c.name }))),
    measures: some(kidsOf(t, 'perspectiveMeasure').map(c => ({ name: c.name }))),
    hierarchies: some(kidsOf(t, 'perspectiveHierarchy').map(c => ({ name: c.name }))) })) };
}
// cultureInfo C / model / table T (caption, description, displayFolder) / column, measure,
// hierarchy / level; perspective P: the culture's translations, as TMSL holds them.
const TRANSLATED = { caption: 'translatedCaption', description: 'translatedDescription', displayFolder: 'translatedDisplayFolder' };
function translated(n) {
  const p = propsOf(n), out = { name: n.name };
  for (const [k, t] of Object.entries(TRANSLATED)) if (p[k] != null) out[t] = p[k];
  return out;
}
function culture(n) {
  const m = kidsOf(n, 'model')[0] ?? kidsOf(kidsOf(n, 'translations')[0] ?? { kids: [] }, 'model')[0];
  if (!m) return { name: n.name };
  return { name: n.name, translations: { model: { name: m.name, tables: kidsOf(m, 'table').map(t => ({ ...translated(t),
    columns: some(kidsOf(t, 'column').map(translated)), measures: some(kidsOf(t, 'measure').map(translated)),
    hierarchies: some(kidsOf(t, 'hierarchy').map(h => ({ ...translated(h), levels: some(kidsOf(h, 'level').map(translated)) }))) })),
    perspectives: some(kidsOf(m, 'perspective').map(translated)) } } };
}
function calendar(n) {
  return { name: n.name, ...propsOf(n), calendarColumnGroups: kidsOf(n, 'calendarColumnGroup').map(g => ({
    ...(g.value ? { timeUnit: g.value } : {}),
    ...(g.props.primaryColumn != null ? { primaryColumn: g.props.primaryColumn } : {}),
    ...(g.props.associatedColumn ? { associatedColumns: g.props.associatedColumn } : {}),
    ...(g.props.column ? { columns: g.props.column } : {}),
  })) };
}
function calculationGroup(n) {
  return { ...propsOf(n), calculationItems: kidsOf(n, 'calculationItem').map(it => ({ name: it.name, expression: it.value ?? '', ...propsOf(it) })) };
}
function table(n) {
  const group = kidsOf(n, 'calculationGroup')[0];
  return {
    name: n.name, ...propsOf(n),
    columns: kidsOf(n, 'column').map(column),
    measures: some(kidsOf(n, 'measure').map(measure)),
    hierarchies: some(kidsOf(n, 'hierarchy').map(hierarchy)),
    partitions: some(kidsOf(n, 'partition').map(partition)),
    calculationGroup: group ? calculationGroup(group) : undefined,
    calendars: some(kidsOf(n, 'calendar').map(calendar)),
    // A table's annotations (a key of several columns: formats/ossie.js's PrimaryKey).
    annotations: some(kidsOf(n, 'annotation').map(a => ({ name: a.name, value: a.value ?? '' }))),
  };
}
function relationship(n) {
  const from = columnRef(n.props.fromColumn ?? ''), to = columnRef(n.props.toColumn ?? '');
  return { name: n.name, ...propsOf(n, ['fromColumn', 'toColumn']),
           fromTable: from.table, fromColumn: from.column, toTable: to.table, toColumn: to.column };
}
function expression(n) {
  return { name: n.name, kind: 'm', ...propsOf(n), expression: n.value ?? '' };
}
const defined = o => JSON.parse(JSON.stringify(o));   // undefined fields gone, as a TMSL file has none
// A role: its tables' filters (`tablePermission Sales = [Region] = "West"`) and what it hides
// (`metadataPermission: none` on a tablePermission or on a columnPermission under one).
function role(n) {
  return { name: n.name, ...propsOf(n), tablePermissions: kidsOf(n, 'tablePermission').map(p => ({
    name: p.name, ...propsOf(p, ['filterExpression']),
    ...(p.value != null || p.props.filterExpression != null ? { filterExpression: p.value ?? p.props.filterExpression } : {}),
    columnPermissions: some(kidsOf(p, 'columnPermission').map(c => ({ name: c.name, ...propsOf(c) }))),
  })) };
}

// The objects of `type` in a file, at its root or inside its script, database and model.
const HOLDERS = new Set(['createOrReplace', 'createOrReplaceScript', 'database', 'model']);
function collect(n, type) {
  return n.kids.flatMap(k => (k.type === type ? [k] : HOLDERS.has(k.type) ? collect(k, type) : []));
}
const filesOf = t => (typeof t === 'string' ? [t] : Array.isArray(t) ? t : Object.values(t ?? {}));

/**
 * A TMDL model as TMSL: { name, compatibilityLevel?, model }. `text` is one file's text, or a
 * folder's files' texts (an array, or { path: text }). A text with no model and no table throws.
 */
export function tmdlToTmsl(text) {
  const roots = filesOf(text).map(parseTree);
  const all = type => roots.flatMap(r => collect(r, type));
  const [db] = all('database'), [model] = all('model');
  const tables = all('table');
  if (!model && !tables.length) throw new Error('this TMDL has no model in it');
  return defined({
    name: (db && db.name) || (model && model.name) || 'Model',
    compatibilityLevel: db ? db.props.compatibilityLevel : undefined,
    model: {
      ...(model ? propsOf(model) : {}),
      tables: tables.map(table),
      relationships: some(all('relationship').map(relationship)),
      roles: some(all('role').map(role)),
      perspectives: some(all('perspective').map(perspective)),
      cultures: some(all('cultureInfo').map(culture)),
      expressions: some(all('expression').map(expression)),
    },
  });
}

// A TMDL model as dax-sql's model object: tmslToModel(tmdlToTmsl(text)).
export const tmdlToModel = text => tmslToModel(tmdlToTmsl(text));

// --- TMSL written as TMDL --------------------------------------------------------------------
// A TMSL model as TMDL, as Power BI and Fabric write it, which tmdlToTmsl reads back as the same
// model (each conformance model is checked so: formats/test/tmdl.test.js):
//   tmslToTmdl(bim)                    one file: a script (createOrReplace, its database, its
//                                      model), as Fabric publishes a semantic view;
//   tmslToTmdl(bim, { folder: true })  a folder, { path: text } as a PBIP's definition/ holds it
//                                      (database.tmdl, model.tmdl, tables/<name>.tmdl,
//                                      relationships.tmdl, expressions.tmdl, roles/<name>.tmdl).
// Written: tables (columns, measures, partitions, a calculation group, annotations), the
// model's properties and shared expressions (a Direct Lake model's source), relationships and
// roles; descriptions as `///` lines. Left out, as tmdlToTmsl leaves them out: lineage tags,
// perspectives, cultures.
const W = (() => {
  const T = d => '\t'.repeat(d);
  const q = n => (/^[A-Za-z_]\w*$/.test(n) ? n : `'${String(n).replace(/'/g, "''")}'`);
  const text = e => (Array.isArray(e) ? e.join('\n') : String(e));
  // An expression after `=`: on its line, or on the lines below at depth `at`.
  const after = (e, at) => (text(e).includes('\n') ? '\n' + text(e).split('\n').map(l => T(at) + l).join('\n') : ' ' + text(e));
  const propVal = v => {
    if (typeof v !== 'string') return String(v);
    if (v === '' || v === 'true' || v === 'false' || v === '```' || /^\s|\s$/.test(v) || /^".*"$/.test(v) || /^'.*'$/.test(v)) {
      return `"${v.replace(/"/g, '""')}"`;
    }
    return v;
  };
  const SKIP = new Set(['name', 'description', 'type', 'expression', 'columns', 'measures', 'partitions', 'calculationGroup',
    'calculationItems', 'annotations', 'extendedProperties', 'tablePermissions', 'columnPermissions', 'filterExpression', 'kind',
    'tables', 'relationships', 'roles', 'expressions', 'calendars', 'calendarColumnGroups', 'hierarchies', 'levels', 'perspectives', 'cultures']);
  function obj(d, type, name, value, o = {}, kids = []) {
    let out = o.description ? text(o.description).split('\n').map(l => `${T(d)}/// ${l}\n`).join('') : '';
    out += `${T(d)}${type}${name != null ? ' ' + q(name) : ''}${value != null ? ' =' + after(value, d + 2) : ''}\n`;
    for (const [k, v] of Object.entries(o)) {
      if (SKIP.has(k) || v == null || (v === false && k.startsWith('is') && k !== 'isActive' && k !== 'isNullable')) continue;
      if (v === true) out += `${T(d + 1)}${k}\n`;
      else if (typeof v === 'object' && !Array.isArray(v) && v.expression != null) out += `${T(d + 1)}${k} =${after(v.expression, d + 2)}\n`;
      else if (typeof v !== 'object') out += `${T(d + 1)}${k}: ${propVal(v)}\n`;
    }
    return out + '\n' + kids.join('');
  }
  const note = (a, d) => obj(d, 'annotation', a.name, a.value);
  const column = (c, d) => obj(d, 'column', c.name, c.type === 'calculated' ? c.expression : null, c,
    (c.extendedProperties ?? []).map(p => obj(d + 1, 'extendedProperty', p.name, JSON.stringify(p.value))));
  const measure = (m, d) => obj(d, 'measure', m.name, m.expression, m, (m.annotations ?? []).map(a => note(a, d + 1)));
  function partition(p, d) {
    const s = p.source ?? {};
    if (s.type === 'calculated') return obj(d, 'partition', p.name, 'calculated', { mode: p.mode, source: { expression: s.expression } });
    if (s.type === 'calculationGroup') return obj(d, 'partition', p.name, 'calculationGroup', { mode: p.mode });
    if (s.expression != null && Object.keys(s).every(k => k === 'type' || k === 'expression')) {
      return obj(d, 'partition', p.name, s.type ?? 'm', { mode: p.mode, source: { expression: s.expression } });
    }
    const { type, ...where } = s;
    const srcProps = where.expression != null ? { ...where, expression: { expression: where.expression } } : where;
    return obj(d, 'partition', p.name, type ?? 'entity', { mode: p.mode }, [obj(d + 1, 'source', null, null, srcProps)]);
  }
  const calculationGroup = (g, d) => obj(d, 'calculationGroup', null, null, g,
    (g.calculationItems ?? []).map(it => obj(d + 1, 'calculationItem', it.name, it.expression, it)));
  // A calendar: its column groups, each `calendarColumnGroup = unit` (time-related: no unit).
  const calendar = (k, d) => obj(d, 'calendar', k.name, null, k, (k.calendarColumnGroups ?? []).map(g =>
    `${T(d + 1)}calendarColumnGroup${g.timeUnit ? ' = ' + g.timeUnit : ''}\n`
    + (g.primaryColumn != null ? `${T(d + 2)}primaryColumn: ${q(g.primaryColumn)}\n` : '')
    + (g.associatedColumns ?? []).map(c => `${T(d + 2)}associatedColumn: ${q(c)}\n`).join('')
    + (g.columns ?? []).map(c => `${T(d + 2)}column: ${q(c)}\n`).join('') + '\n'));
  const table = (t, d) => obj(d, 'table', t.name, null, t, [
    ...(t.calculationGroup ? [calculationGroup(t.calculationGroup, d + 1)] : []),
    ...(t.columns ?? []).map(c => column(c, d + 1)),
    ...(t.calendars ?? []).map(k => calendar(k, d + 1)),
    ...(t.hierarchies ?? []).map(h => obj(d + 1, 'hierarchy', h.name, null, h,
      (h.levels ?? []).map(l => obj(d + 2, 'level', l.name, null, { column: l.column })))),
    ...(t.measures ?? []).map(m => measure(m, d + 1)),
    ...(t.partitions ?? []).map(p => partition(p, d + 1)),
    ...(t.annotations ?? []).map(a => note(a, d + 1)),
  ]);
  const relationship = (r, i, d) => obj(d, 'relationship', r.name ?? `rel${i}`, null,
    { ...r, fromTable: undefined, toTable: undefined, fromColumn: `${q(r.fromTable)}.${q(r.fromColumn)}`, toColumn: `${q(r.toTable)}.${q(r.toColumn)}` });
  const role = (r, d) => obj(d, 'role', r.name, null, r, (r.tablePermissions ?? []).map(p =>
    obj(d + 1, 'tablePermission', p.name, p.filterExpression ?? null, p,
      (p.columnPermissions ?? []).map(c => obj(d + 2, 'columnPermission', c.name, null, c)))));
  const expression = (e, d) => obj(d, 'expression', e.name, e.expression ?? '', e, (e.annotations ?? []).map(a => note(a, d + 1)));
  const perspective = (p, d) => obj(d, 'perspective', p.name, null, {}, (p.tables ?? []).map(t => obj(d + 1, 'perspectiveTable', t.name, null, { includeAll: t.includeAll }, [
    ...(t.columns ?? []).map(c => obj(d + 2, 'perspectiveColumn', c.name, null)),
    ...(t.measures ?? []).map(c => obj(d + 2, 'perspectiveMeasure', c.name, null)),
    ...(t.hierarchies ?? []).map(c => obj(d + 2, 'perspectiveHierarchy', c.name, null)),
  ])));
  const tr = (o, d, type, kids = []) => obj(d, type, o.name, null, { caption: o.translatedCaption, description: o.translatedDescription, displayFolder: o.translatedDisplayFolder }, kids);
  const cultureInfo = (cu, d) => obj(d, 'cultureInfo', cu.name, null, {}, cu.translations?.model ? [obj(d + 1, 'model', cu.translations.model.name ?? 'Model', null, {}, [
    ...(cu.translations.model.tables ?? []).map(t => tr(t, d + 2, 'table', [
      ...(t.columns ?? []).map(c => tr(c, d + 3, 'column')),
      ...(t.measures ?? []).map(m => tr(m, d + 3, 'measure')),
      ...(t.hierarchies ?? []).map(h => tr(h, d + 3, 'hierarchy', (h.levels ?? []).map(l => tr(l, d + 4, 'level')))),
    ])),
    ...(cu.translations.model.perspectives ?? []).map(p => tr(p, d + 2, 'perspective')),
  ])] : []);
  const modelOf = bim => ({ culture: 'en-US', ...(bim.model ?? {}) });
  const parts = (bim, d) => [
    ...(bim.model?.tables ?? []).map(t => table(t, d)),
    ...(bim.model?.relationships ?? []).map((r, i) => relationship(r, i, d)),
    ...(bim.model?.expressions ?? []).map(e => expression(e, d)),
    ...(bim.model?.roles ?? []).map(r => role(r, d)),
    ...(bim.model?.perspectives ?? []).map(p => perspective(p, d)),
    ...(bim.model?.cultures ?? []).map(cu => cultureInfo(cu, d)),
  ];
  const script = bim => 'createOrReplace\n\n' + obj(1, 'database', bim.name ?? 'Model', null, { compatibilityLevel: bim.compatibilityLevel }, [
    obj(2, 'model', 'Model', null, modelOf(bim), parts(bim, 3))]);
  const folder = bim => ({
    'database.tmdl': obj(0, 'database', bim.name ?? 'Model', null, { compatibilityLevel: bim.compatibilityLevel }),
    'model.tmdl': obj(0, 'model', 'Model', null, modelOf(bim)) + (bim.model?.tables ?? []).map(t => `ref table ${q(t.name)}\n`).join(''),
    ...Object.fromEntries((bim.model?.tables ?? []).map(t => [`tables/${t.name}.tmdl`, table(t, 0)])),
    ...(bim.model?.relationships?.length ? { 'relationships.tmdl': bim.model.relationships.map((r, i) => relationship(r, i, 0)).join('') } : {}),
    ...(bim.model?.expressions?.length ? { 'expressions.tmdl': bim.model.expressions.map(e => expression(e, 0)).join('') } : {}),
    ...Object.fromEntries((bim.model?.roles ?? []).map(r => [`roles/${r.name}.tmdl`, role(r, 0)])),
    ...Object.fromEntries((bim.model?.perspectives ?? []).map(p => [`perspectives/${p.name}.tmdl`, perspective(p, 0)])),
    ...Object.fromEntries((bim.model?.cultures ?? []).map(cu => [`cultures/${cu.name}.tmdl`, cultureInfo(cu, 0)])),
  });
  return { script, folder };
})();

export function tmslToTmdl(bim, { folder = false } = {}) {
  if (!bim || typeof bim !== 'object' || !Array.isArray(bim.model?.tables)) {
    throw new DaxError('tmslToTmdl: a TMSL model is { model: { tables } }', { code: 'INPUT' });
  }
  if (typeof folder !== 'boolean') throw new DaxError('tmslToTmdl: folder is true or false', { code: 'INPUT' });
  return folder ? W.folder(bim) : W.script(bim);
}
