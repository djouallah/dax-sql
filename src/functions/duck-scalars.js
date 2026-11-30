import * as ir from '../ir.js';
import { semantic, unsupported } from '../errors.js';
import { isDesc } from './aggregate.js';
import { daxName } from '../plan-sql.js';

const arities = {
  SIN: 1, COS: 1, TAN: 1, ASIN: 1, ACOS: 1, ATAN: 1, COT: 1, ACOT: 1, SINH: 1, COSH: 1, TANH: 1,
  ASINH: 1, ACOSH: 1, ATANH: 1, COTH: 1, ACOTH: 1, DEGREES: 1, RADIANS: 1, SQRTPI: 1,
  BITAND: 2, BITOR: 2, BITXOR: 2, BITLSHIFT: 2, BITRSHIFT: 2, COMBIN: 2, COMBINA: 2, PERMUT: 2,
  TIMEVALUE: 1, NETWORKDAYS: [2, 4], YEARFRAC: [2, 3],
};
export const duckScalars = Object.fromEntries(Object.entries(arities).map(([name, count]) => [name, (c, args, env) => {
  if (!c.options.duckdbSemantics) throw unsupported(`function ${name}`);
  const [min, max] = Array.isArray(count) ? count : [count, count];
  if (args.length < min || args.length > max) throw semantic(`${name} expects ${min === max ? min : `${min} to ${max}`} arguments`);
  const a = (name === 'NETWORKDAYS' ? args.slice(0, 3) : args).map((v, i) => v.k === 'empty' && i >= min ? ir.lit(name === 'NETWORKDAYS' ? 1 : 0) : c.scalar(v, env));
  if (name === 'NETWORKDAYS' && args[3] && args[3].k !== 'empty') {
    const src = c.table(args[3], env);
    if (src.cols.length !== 1) throw semantic('NETWORKDAYS holidays must be one column of dates');
    const row = ir.rowOf(src), date = ir.col(row, row.kind === 'scan' && src.cols[0].lineage ? src.cols[0].lineage : 0);
    const when = ir.fn('dax_holiday_workday', [...a, date], 'bool');
    const holidays = ir.agg('dcountnb', src, row, ir.kase([[when, date]], ir.BLANK, date.t), 'int');
    return ir.fn('dax_networkdays', [...a, holidays], 'int');
  }
  if (name === 'TIMEVALUE') {
    // A text that is no time (24:00, 14:30:15.5): DAX's error (the function a blank there).
    const v = ir.fn('dax_timevalue', a, 'datetime'), blank = x => ir.fn('isblank', [x], 'bool', { nn: true });
    return ir.kase([[ir.op('and', ir.op('not', blank(a[0])), blank(v)), ir.fn('error', [ir.lit('DAX: Cannot convert value of type Text to type Date', 'string')], 'datetime')]], v, 'datetime');
  }
  return ir.fn(`dax_${name.toLowerCase()}`, a, name.startsWith('BIT') || name === 'NETWORKDAYS' ? 'int' : 'double');
}]));

duckScalars.EVALUATEANDLOG = (c, args, env) => {
  if (!args.length || args.length > 3) throw semantic('EVALUATEANDLOG expects one to three arguments');
  return c.scalar(args[0], env);
};

duckScalars.ISONORAFTER = (c, args, env) => {
  if (args.length < 2 || args.length % 3 === 1) throw semantic('ISONORAFTER expects pairs of expressions with sort directions');
  let rest = ir.lit(true, 'bool');
  for (let i = 3 * Math.floor((args.length - 1) / 3); i >= 0; i -= 3) {
    const x = c.scalar(args[i], env), y = c.scalar(args[i + 1], env);
    rest = ir.op('or', ir.op(isDesc(args[i + 2], false) ? 'lt' : 'gt', x, y), ir.op('and', ir.op('eq', x, y), rest));
  }
  return rest;
};

for (const name of ['TOCSV', 'TOJSON']) duckScalars[name] = (c, args, env) => {
  const json = name === 'TOJSON';
  if (!c.options.duckdbSemantics) throw unsupported(name);
  if (!args.length || args.length > (json ? 2 : 4)) throw semantic(`invalid arguments to ${name}`);
  const src = c.table(args[0], env);
  let input = src;
  while (input.k === 'shared') input = input.src;
  const top = input.k === 'topn' ? input : null;
  const row = top?.row ?? ir.rowOf(src);
  const arg = (i, d) => args[i] && args[i].k !== 'empty' ? c.scalar(args[i], env) : ir.lit(d);
  const sep = arg(2, ','), cols = src.cols.map((col, i) => ir.col(row, row.kind === 'scan' && col.lineage ? col.lineage : i));
  const header = ir.lit(JSON.stringify(src.cols.map(col => daxName(!src.base ? { ...col, lineage: null } : col))));
  const line = ir.fn(json ? 'dax_json_line' : 'dax_csv_line', json ? cols : [sep, ...cols], 'string');
  // Encode each complete line before aggregation so a delimiter or newline in a field cannot split a row.
  const packed = ir.agg('concat', src, row, ir.fn('dax_pack_line', [line], 'string'), 'string', [ir.lit(',')]);
  if (top) packed.order = top.order;
  return ir.fn(json ? 'dax_json_table' : 'dax_csv_table', [packed, header, arg(1, 10), top?.n ?? ir.BLANK, ...(json ? [] : [sep, arg(3, true)])], 'string');
};
