import * as ir from '../ir.js';
import { semantic, unsupported } from '../errors.js';

// SQL argument names, followed by their DAX defaults where optional.
export const financialArgs = {
  PMT: 'r n pv fv=0 due=0', PV: 'r n pay fv=0 due=0', FV: 'r n pay pv=0 due=0',
  IPMT: 'r per n pv fv=0 due=0', PPMT: 'r per n pv fv=0 due=0',
  NPER: 'r pay pv fv=0 due=0', RATE: 'n pay pv fv=0 due=0 guess=0.1',
  CUMIPMT: 'r n pv p1 p2 due', CUMPRINC: 'r n pv p1 p2 due',
  ISPMT: 'r per n pv', EFFECT: 'r n', NOMINAL: 'r n', RRI: 'n pv fv', PDURATION: 'r pv fv',
  SLN: 'cost salvage life', SYD: 'cost salvage life per', DB: 'cost salvage life per months=12',
  DDB: 'cost salvage life per factor=2', VDB: 'cost salvage life p1 p2 factor=2 noswitch=0',
  DOLLARDE: 'val denom', DOLLARFR: 'val denom',
  DISC: 'dt mat price redeem basis=0', INTRATE: 'dt mat investment redeem basis=0',
  RECEIVED: 'dt mat investment disc basis=0', PRICEDISC: 'dt mat disc redeem basis=0',
  YIELDDISC: 'dt mat price redeem basis=0', TBILLPRICE: 'dt mat disc',
  TBILLYIELD: 'dt mat price', TBILLEQ: 'dt mat disc',
  PRICE: 'dt mat coupon yld redeem freq basis=0', YIELD: 'dt mat coupon price redeem freq basis=0',
  DURATION: 'dt mat coupon yld freq basis=0', ACCRINTM: 'dt mat coupon par=1000 basis=0',
  ...Object.fromEntries(['COUPDAYS', 'COUPDAYBS', 'COUPDAYSNC', 'COUPNCD', 'COUPPCD', 'COUPNUM']
    .map(name => [name, 'dt mat freq basis=0'])),
  XNPV: 'table amount date r', XIRR: 'table amount date guess=0.1 alt=null',
  MDURATION: 'dt mat coupon yld freq basis=0',
  ACCRINT: 'issue fcoup dt rate par freq basis=0 calc=1',
  AMORDEGRC: 'cost bought fper salvage per rate basis=0', AMORLINC: 'cost bought fper salvage per rate basis=0',
  PRICEMAT: 'dt mat issue rate yld basis=0', YIELDMAT: 'dt mat issue rate price basis=0',
  ODDFPRICE: 'dt mat issue fcoup rate yld redeem freq basis=0', ODDFYIELD: 'dt mat issue fcoup rate price redeem freq basis=0',
  ODDLPRICE: 'dt mat lcoup rate yld redeem freq basis=0', ODDLYIELD: 'dt mat lcoup rate price redeem freq basis=0',
};
// The arguments that are dates.
export const financialDates = new Set(['dt', 'mat', 'date', 'issue', 'fcoup', 'lcoup', 'bought', 'fper']);

function compile(name, spec) {
  const slots = spec.split(' ').map(s => s.split('='));
  const min = slots.filter(([, d]) => d === undefined).length;
  return (c, args, env) => {
    // (A dialect that writes them: financialFns, true for all, else the set of their names.)
    const own = c.options.financialFns;
    if (!(own === true || own?.has?.(name))) throw unsupported(name);
    if (args.length < min) throw semantic(`Too few arguments were passed to the ${name} function. The minimum argument count for the function is ${min}.`);
    if (args.length > slots.length) throw semantic(`Too many arguments were passed to the ${name} function. The maximum argument count for the function is ${slots.length}.`);
    const scalar = (i, scope = env) => {
      if (args[i] && args[i].k !== 'empty') {
        const x = c.scalar(args[i], scope);
        return x.t === 'string' && financialDates.has(slots[i][0])
          ? ir.fn('cast', [x, ir.lit('datetime')], 'datetime', { strict: true }) : x;
      }
      const def = slots[i][1];
      if (def === undefined) throw semantic(`${name}: argument ${i + 1} is required`);
      return ir.lit(def === 'null' ? null : Number(def));
    };
    const fn = `dax_${name.toLowerCase()}`;
    if (name === 'XNPV' || name === 'XIRR') {
      const src = c.table(args[0], env), row = ir.rowOf(src), inner = c.iter(env, row);
      // Keep amount/date pairs together through the standard string_agg in Substrait.
      // Its argument and result are genuinely text (Substrait has no DAX variant).
      const flow = ir.fn('dax_cashflow', [scalar(1, inner), scalar(2, inner)], 'string');
      const flows = ir.agg('concat', src, row, flow, 'string', [ir.lit(',')]);
      const tail = [scalar(3)];
      if (name === 'XIRR' && args[4] && args[4].k !== 'empty') tail.push(scalar(4));
      return ir.fn(fn, [flows, ...tail], 'double');
    }
    return ir.fn(fn, slots.map((_, i) => scalar(i)), ['COUPPCD', 'COUPNCD'].includes(name) ? 'datetime' : 'double');
  };
}

export const financial = Object.fromEntries(Object.entries(financialArgs).map(([name, spec]) => [name, compile(name, spec)]));
