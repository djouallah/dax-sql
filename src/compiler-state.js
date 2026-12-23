import { Compiler } from './compiler.js';
import { newRow } from './ir.js';
import { Ctx } from './context.js';
import { parseExpression } from './parser.js';
import { DaxError, semantic } from './errors.js';
import { paddedOf } from './passes/trim.js';

// Calculated objects, role predicates and cached SQL all belong to one snapshot.
export function compilerState(model, dialect, options) {
  const base = new Compiler(model, { ...options, duckdbSemantics: dialect.duckdbSemantics, variantType: !!dialect.variantType, daxDates: true, financialFns: dialect.financialFns ?? false, daxFns: dialect.daxFns });

  // A calculated column: its expression on a row of its table, in an empty filter context.
  const calc = new Map();
  const calcColumn = col => {
    // One the query defines (DEFINE COLUMN) was compiled with the query.
    if (col.query) return col.query;
    let c = calc.get(col);
    if (!c) {
      const row = newRow(col.table.columns.filter(x => !x.query).map(x => ({ name: x.name, lineage: x, t: x.type })), 'scan', { base: col.table });
      calc.set(col, { busy: true });
      let ast;
      try { ast = parseExpression(col.expr); } catch (e) {
        calc.delete(col);
        if (e instanceof DaxError) e.message = `calculated column '${col.table.name}'[${col.name}]: ${e.message}`;
        throw e;
      }
      try { c = { row, expr: base.scalar(ast, base.env({ rows: [row] })) }; } catch (e) { calc.delete(col); throw e; }
      calc.set(col, c);
    }
    if (c.busy) throw new DaxError(`calculated column '${col.table.name}'[${col.name}] refers to itself`);
    return c;
  };

  // A calculated table: its expression in an empty filter context.
  const tables = new Map();
  const calcTable = table => {
    // A table the query defines: its expression compiled with the query (Compiler.compile).
    if (table.queryIr) return table.queryIr;
    let t = tables.get(table);
    if (t === 'busy') throw new DaxError(`calculated table '${table.name}' refers to itself`);
    if (!t) {
      tables.set(table, 'busy');
      try { t = base.table(parseExpression(table.calc), base.env()); } catch (e) {
        tables.delete(table);
        if (e instanceof DaxError) e.message = `calculated table '${table.name}': ${e.message}`;
        throw e;
      }
      tables.set(table, t);
    }
    return t;
  };

  // Row-level security: each role's table filters, as predicates on a row of their table.
  // Compiled again when setFacts changes the facts a predicate is compiled with.
  const roleNames = options.roles == null ? [] : [options.roles].flat();
  const compileSecurity = () => roleNames.map(name => {
    const role = model.roles.find(r => r.name.toLowerCase() === String(name).toLowerCase());
    if (!role) throw semantic(`the model has no role ${name}`);
    return {
      name: role.name,
      filters: role.filters.map(f => {
        const row = newRow(f.table.columns.map(x => ({ name: x.name, lineage: x, t: x.type })), 'scan', { base: f.table });
        let ast;
        try { ast = parseExpression(f.text); } catch (e) {
          if (e instanceof DaxError) e.message = `role ${role.name}, '${f.table.name}': ${e.message}`;
          throw e;
        }
        return { table: f.table, row, pred: base.scalar(ast, base.env({ rows: [row] })) };
      }),
    };
  }).map(role => ({
    ...role,
    // As a filter context: each table filter a predicate on its table's columns, moving along
    // the relationships as security does.
    ctx: new Ctx(role.filters.map(f => ({ kind: 'pred', cols: f.table.columns, row: f.row, pred: f.pred })),
      { security: true, active: new Map(), cross: new Map() }),
  }));
  const security = compileSecurity();

  // Object-level security: what every role hides (one shows what another hides), as the names a
  // query writes see it (Model.fork). Roles that hide objects together with others that filter
  // rows are an error in Power BI; one role can do both.
  const roles = roleNames.map(name => model.roles.find(r => r.name.toLowerCase() === String(name).toLowerCase()));
  // The error is a query's, as in Power BI: the compiler is made, each query refused.
  const rolesError = roles.length > 1 && roles.some(r => r.hidden.length) && roles.some(r => r.filters.length)
    ? 'The combination of active roles results in a dynamic security configuration that is currently not supported' : null;
  if (roles.length && roles.every(r => r.hidden.length)) {
    const hides = (r, t, c) => r.hidden.some(h => h.table === t || (c && h.column === c));
    base.hidden = {
      tables: new Set([...model.tables.values()].filter(t => roles.every(r => hides(r, t)))),
      columns: new Set([...model.tables.values()].flatMap(t => t.columns).filter(c => roles.every(r => hides(r, c.table, c)))),
    };
  }

  const cache = new Map();
  return { base, rolesError, cache, padded: paddedOf(options), calcColumn, calcTable, security };
}
