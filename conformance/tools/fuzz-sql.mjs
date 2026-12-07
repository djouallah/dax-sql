// Random report-shaped SELECTs over a model (the SQL front end, what a client sends): a few of
// the model's measures, now and then an aggregate of a fact column, by up to three dimension
// columns, with WHERE filters on them, now and then a ROLLUP, a HAVING, an ORDER BY with a top
// N, or a role. Seeded, so the same seed writes the same queries; none is picked by hand.
//   node conformance/tools/fuzz-sql.mjs <model> <count> <seed> <family>
// -> queries/<model>/<family>/<family>-NNNN.sql. The dimensions reach the facts every way the
// model relates them: through many-to-many relationships, bridges, both ways, snowflakes.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, readBim } from './suite.mjs';
import { seeded, csv } from './fuzz-grammar.mjs';

// Per model: the columns to group and filter by (each side of every relationship shape), the
// fact columns to aggregate, the roles, the tables whose measures are not a report's.
const CONFIG = {
  contoso: {
    dims: ['Product[Name]', 'Product[Color]', 'Category[Category]', 'Customer[Customer]', 'Customer[City]', 'CityTarget[City]', 'Date[Year]', 'Date[Quarter]', 'Date[Month]'],
    facts: ['Sales[Qty]', 'Sales[Amount]', 'Returns[ReturnQty]', 'CityTarget[Target]', 'Product[Price]'],
    roles: ['Paris', 'RedOnly'],
  },
  edges: {
    dims: ['Product[Product]', 'Product[Brand]', 'Product[Color]', 'Target[Brand]', 'Customer[Segment]', 'Customer[City]', 'Store[Store]', 'Country[Country]', 'Region[Region]', 'StoreProfile[Format]', 'StoreProfile[Manager]', 'Date[Year]', 'Date[Quarter]', 'Date[Month Name]'],
    facts: ['Sales[Quantity]', 'Sales[Unit Price]', 'Sales[Discount]', 'Target[Target]', 'StoreVisit[Visitors]'],
    roles: ['Retail', 'Europe'],
  },
  patterns: {
    dims: ['Product[Color]', 'Product[Brand]', 'Subcategory[Subcategory]', 'Category[Category]', 'Customer[Country]', 'Customer[Gender]', 'Account[Account]', 'Account[Account Type]', 'Employee[Title]', 'Currency[Currency]', 'Date[Year]', 'Date[Quarter]', 'Date[Month]', 'Date[Fiscal Year]'],
    facts: ['Sales[Quantity]', 'Sales[Net Price]', 'Budget[Budget]', 'Inventory[On Hand]', 'ExchangeRate[Rate]'],
    roles: ['France', 'Bikes'],
  },
  tpcds: {
    dims: ['item[i_brand]', 'item[i_category]', 'item[i_class]', 'item[i_color]', 'store[s_state]', 'store[s_city]', 'customer_address[ca_state]', 'customer_demographics[cd_marital_status]', 'customer_demographics[cd_education_status]', 'date_dim[d_year]', 'date_dim[d_qoy]', 'promotion[p_promo_name]', 'ship_mode[sm_type]', 'catalog_page[cp_type]'],
    facts: ['store_sales[ss_quantity]', 'store_sales[ss_ext_sales_price]', 'store_sales[ss_net_profit]', 'catalog_sales[cs_quantity]', 'catalog_sales[cs_ext_sales_price]'],
    roles: [],
  },
  aac: {
    dims: ['dim_duid[Region]', 'dim_duid[FuelSourceDescriptor]', 'dim_duid[TechnologyType]', 'dim_duid[Renewable]', 'dim_region[Region]', 'dim_region[State]', 'dim_calendar[date]', 'dim_interconnector[from_region]', 'dim_month[month]', 'dim_time[hour]'],
    facts: ['fct_summary[mw]', 'fct_summary[price]', 'fct_region[demand]', 'fct_region[price]', 'fct_interconnector[mw]', 'fct_summary_daily[mwh]'],
    roles: [],
  },
};

const [model, countArg, seedArg, family] = process.argv.slice(2);
const cfg = CONFIG[model];
if (!cfg || !family) throw new Error('usage: node conformance/tools/fuzz-sql.mjs <model> <count> <seed> <family>');
const COUNT = Number(countArg ?? 100), SEED = Number(seedArg ?? 1);
const rand = seeded(SEED);
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
const pick = xs => xs[Math.floor(rand() * xs.length)];
const chance = p => rand() < p;
const shuffle = xs => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// The model: column types, the measures of its tables (none of a calculation group's or a field
// parameter's table), each column's values from its CSV.
const bim = readBim(model);
const types = new Map(), measures = [];
for (const t of bim.model.tables) {
  for (const c of t.columns ?? []) types.set(`${t.name}[${c.name}]`, c.dataType);
  if (t.calculationGroup) continue;
  for (const m of t.measures ?? []) if (!m.isHidden) measures.push(m.name);
}
const parts = ref => { const m = /^(.*)\[(.*)\]$/.exec(ref); return { table: m[1], col: m[2] }; };
const valueCache = new Map();
function values(ref) {
  if (!valueCache.has(ref)) {
    const { table, col } = parts(ref);
    let vs = [];
    try { const d = csv(model, table), i = d.cols.indexOf(col); if (i >= 0) vs = [...new Set(d.rows.map(r => r[i]).filter(v => v !== ''))].sort(); } catch { /* no data */ }
    valueCache.set(ref, vs);
  }
  return valueCache.get(ref);
}

// SQL's names and literals.
const ident = s => (/^[A-Za-z_][A-Za-z0-9_]*$/.test(s) ? s : `"${s.replace(/"/g, '""')}"`);
const col = ref => { const { table, col: c } = parts(ref); return `${ident(table)}.${ident(c)}`; };
const isText = ref => types.get(ref) === 'string';
const isNum = ref => ['int64', 'double', 'decimal'].includes(types.get(ref));
function lit(ref, v) {
  const t = types.get(ref);
  if (t === 'string') return `'${String(v).replace(/'/g, "''")}'`;
  if (t === 'dateTime') return `DATE '${String(v).slice(0, 10)}'`;
  if (t === 'boolean') return /^true$/i.test(String(v)) ? 'TRUE' : 'FALSE';
  return String(Number(v));
}
const value = ref => (values(ref).length ? lit(ref, pick(values(ref))) : null);

// A WHERE condition on a dimension: =, <>, IN, a range, IS NULL; now and then two OR'd.
function condition(d) {
  const c = col(d), v = value(d);
  if (v == null) return `${c} IS NOT NULL`;
  switch (int(0, 6)) {
    case 0: case 1: return `${c} = ${v}`;
    case 2: return `${c} <> ${v}`;
    case 3: return `${c} IN (${[...new Set([v, value(d), value(d)])].join(', ')})`;
    case 4: return `${c} NOT IN (${v})`;
    case 5: return isNum(d) || types.get(d) === 'dateTime' ? `${c} >= ${v}` : `${c} IS NULL`;
    default: return `(${c} = ${v} OR ${condition(pick(cfg.dims))})`;
  }
}

function query() {
  const dims = shuffle(cfg.dims).slice(0, int(0, 3));
  const aggs = [];
  const names = new Set();
  const name = base => { let n = base, i = 2; while (names.has(n.toLowerCase())) n = `${base}${i++}`; names.add(n.toLowerCase()); return n; };
  // A dimension named as another's column is the result's under its table's name too.
  const dimSql = dims.map((d, i) => {
    const { table, col: c } = parts(d), clash = dims.some((e, j) => j !== i && parts(e).col.toLowerCase() === c.toLowerCase());
    names.add((clash ? `${table}_${c}` : c).toLowerCase());
    return clash ? `${col(d)} AS ${ident(`${table}_${c}`)}` : col(d);
  });
  for (let i = int(1, 3); i > 0; i--) {
    if (chance(0.15)) {
      const f = pick(cfg.facts);
      const fn = pick(['SUM', 'MIN', 'MAX', 'AVG', 'COUNT DISTINCT']);
      aggs.push({ sql: fn === 'COUNT DISTINCT' ? `COUNT(DISTINCT ${col(f)})` : `${fn}(${col(f)})`, name: name(`a${aggs.length + 1}`) });
    } else {
      const m = pick(measures);
      if (aggs.some(a => a.measure === m)) continue;
      aggs.push({ sql: `AGG(${ident(m)})`, name: name(`m${aggs.length + 1}`), measure: m });
    }
  }
  const select = [...dimSql, ...aggs.map(a => `${a.sql} AS ${a.name}`)];
  // A ROLLUP of the dimensions, the first one or two kept as groups; GROUPING of a level now and then.
  let groupBy = dims.length ? 'GROUP BY ALL' : '';
  if (dims.length && chance(0.2)) {
    const keep = int(0, dims.length - 1), rolled = dims.slice(keep);
    groupBy = `GROUP BY ${[...dims.slice(0, keep).map(col), `ROLLUP(${rolled.map(col).join(', ')})`].join(', ')}`;
    if (chance(0.5)) select.push(`GROUPING(${col(pick(rolled))}) AS ${name('subtotal')}`);
  }
  const where = chance(0.6) ? Array.from({ length: int(1, 2) }, () => condition(pick(cfg.dims))) : [];
  const having = dims.length && chance(0.15) ? `HAVING ${pick(aggs).name} ${pick(['>', '<>', '>='])} 0` : '';
  let order = '';
  if (dims.length && chance(0.25)) {
    const by = pick(aggs).name;
    // Then every other column of the SELECT, by its place: rows tied on the first are in an order
    // the query says (a subtotal row and a blank group's tie on the groups and the measure).
    const at = select.findIndex(s => s.endsWith(` AS ${by}`)) + 1;
    order = `ORDER BY ${at} DESC, ${select.map((_, i) => i + 1).filter(i => i !== at).join(', ')}`;
    if (chance(0.4)) order += ` FETCH FIRST ${int(1, 5)} ROWS WITH TIES`;
  }
  const roles = cfg.roles.length && chance(0.1) ? [pick(cfg.roles)] : null;
  const sql = [`SELECT ${select.join(', ')}`, 'FROM model', where.length ? `WHERE ${where.join(' AND ')}` : '', groupBy, having, order].filter(Boolean).join('\n');
  return { sql, roles };
}

const dir = join(ROOT, 'queries', model, family);
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
for (let i = 1; i <= COUNT; i++) {
  const id = `${family}-${String(i).padStart(4, '0')}`;
  const { sql, roles } = query();
  writeFileSync(join(dir, `${id}.sql`), `-- note: a random report query (conformance/tools/fuzz-sql.mjs ${model} ${COUNT} ${SEED} ${family}, number ${i})\n${roles ? `-- roles: ${roles.join(', ')}\n` : ''}${sql}\n`);
}
console.log(`${COUNT} queries in ${dir}`);
