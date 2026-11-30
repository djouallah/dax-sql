const trig = new Set('sin cos tan asin acos atan cot sinh cosh tanh asinh acosh atanh degrees radians'.split(' '));
const integer = x => `CAST(trunc(CAST(${x} AS DOUBLE)) AS BIGINT)`;
const date = x => `CAST(${x} AS DATE)`;
const err = text => `error('DAX: ${text}')`;
export function mathSQL(name, [x, y, z, h]) {
  const f = name.slice(4);
  if (trig.has(f)) return `${f}(CAST(${x} AS DOUBLE))`;
  switch (f) {
    case 'gcd': case 'lcm': return `${f}(CAST(${x} AS BIGINT), CAST(${y} AS BIGINT))`;
    case 'rand': return 'random()';
    case 'randbetween': return `CAST(floor(random() * (floor(${y}) - ceil(${x}) + 1)) + ceil(${x}) AS BIGINT)`;
    case 'unichar': return `chr(CAST(${x} AS INTEGER))`;
    case 'acot': return `atan2(1, ${x})`;
    case 'coth': return `(1 / tanh(${x}))`;
    case 'acoth': return `atanh(1 / ${x})`;
    case 'sqrtpi': return `sqrt(pi() * ${x})`;
    case 'bitand': case 'bitor': case 'bitxor': case 'bitlshift': case 'bitrshift': {
      // A number rounded to a whole one (Power BI: BITAND(5.7, 3) is 2); a shift the other way
      // when negative, by its count's low six bits (BITLSHIFT(1, 64) is 1), as .NET's shifts.
      const shift = f === 'bitlshift' || f === 'bitrshift';
      const a = `CAST(round(${x}) AS BIGINT)`, b = `CAST(${shift ? 'trunc' : 'round'}(${y}) AS BIGINT)`;
      if (f === 'bitxor') return `xor(${a}, ${b})`;
      if (f === 'bitand' || f === 'bitor') return `(${a} ${f === 'bitand' ? '&' : '|'} ${b})`;
      const width = `(abs(${b}) % 64)`, left = `CAST(CAST(${a} AS BIT) << CAST(${width} AS INTEGER) AS BIGINT)`;
      return `CASE WHEN ${b} ${f === 'bitlshift' ? '>=' : '<'} 0 THEN ${left} ELSE (${a} >> ${width}) END`;
    }
    case 'combin': case 'combina': case 'permut': {
      const n = `CAST(round(${x}) AS BIGINT)`, k = `CAST(round(${y}) AS BIGINT)`;
      const total = f === 'combina' ? `(${n} + ${k} - 1)` : n;
      return `CASE WHEN ${n} < 0 OR ${k} < 0 OR (${k} <> 0 AND ${total} < ${k}) THEN 'NaN'::DOUBLE
        WHEN ${k} = 0 THEN 1 ELSE round(exp(lgamma(${total} + 1) - lgamma(${total} - ${k} + 1)${f === 'permut' ? '' : ` - lgamma(${k} + 1)`})) END`;
    }
    // A time of day (13:30, 1:30 PM, 0:00:01), or a date and time's; a blank where the text is
    // none (24:00, a fraction of a second).
    case 'timevalue': {
      const times = ['%H:%M', '%H:%M:%S', '%I:%M %p', '%I:%M:%S %p', '%m/%d/%Y %I:%M %p', '%m/%d/%Y %I:%M:%S %p', '%m/%d/%Y %H:%M', '%m/%d/%Y %H:%M:%S'];
      return `[(DATE '1899-12-30' + CAST(COALESCE(try_strptime(dax_t, [${times.map(f => `'${f}'`).join(', ')}]), TRY_CAST(dax_t AS TIMESTAMP)) AS TIME)) FOR dax_t IN [trim(CAST(${x} AS VARCHAR))]][1]`;
    }
    case 'holiday_workday': case 'networkdays': {
      const s = date(`coalesce(${x}, DATE '1899-12-30')`), e = date(`coalesce(${y}, DATE '1899-12-30')`), w = z ? integer(z) : '1';
      const work = d => `CASE WHEN ${w} BETWEEN 1 AND 7 THEN ((isodow(${d}) + 8 - ${w}) % 7 NOT IN (0,6)) WHEN ${w} BETWEEN 11 AND 17 THEN (isodow(${d}) % 7 <> ${w} - 11) ELSE ${err('invalid weekend code')} END`;
      if (f === 'holiday_workday') return `(${date(h)} BETWEEN least(${s},${e}) AND greatest(${s},${e}) AND ${work(date(h))})`;
      const days = `(abs(${e} - ${s}) + 1)`;
      const week = `CASE WHEN ${w} BETWEEN 1 AND 7 THEN 5 WHEN ${w} BETWEEN 11 AND 17 THEN 6 ELSE ${err('invalid weekend code')} END`;
      const rem = `len([i FOR i IN range(${days}%7) IF ${work(`least(${s},${e}) + cast(i AS INTEGER)`)}])`;
      return `CASE WHEN ${x} IS NULL AND ${y} IS NULL THEN NULL ELSE (CASE WHEN ${s} > ${e} THEN -1 ELSE 1 END * ((${days}//7)*${week} + ${rem} - coalesce(${h ?? '0'},0))) END`;
    }
    case 'yearfrac': {
      const a = date(x), b = date(y), s = `least(${a},${b})`, e = `greatest(${a},${b})`, days = `(${e} - ${s})`;
      const start = `CASE WHEN month(${s})=2 AND ${s}=last_day(${s}) THEN 30 ELSE least(30,day(${s})) END`;
      const end = `CASE WHEN month(${e})=2 AND ${e}=last_day(${e}) AND month(${s})=2 AND ${s}=last_day(${s}) THEN 30 WHEN ${start}>=30 THEN least(30,day(${e})) ELSE day(${e}) END`;
      const base = `((year(${e})-year(${s}))*360 + (month(${e})-month(${s}))*30)`;
      const ly = v => `(day(last_day(make_date(year(${v}),2,1)))=29)`;
      const denom = `CASE WHEN ${e} > ${s} + INTERVAL 1 YEAR THEN (make_date(year(${e})+1,1,1)-make_date(year(${s}),1,1))/(year(${e})-year(${s})+1)
        WHEN (year(${e})=year(${s}) AND ${ly(s)}) OR (${ly(s)} AND month(${s})<=2) OR (${ly(e)} AND ${e}>=last_day(make_date(year(${e}),2,1))) THEN 366 ELSE 365 END`;
      return `CASE WHEN ${a} IS NULL OR ${b} IS NULL THEN NULL ELSE CASE ${z ?? '0'} WHEN 0 THEN (${base}+${end}-${start})/360
        WHEN 1 THEN ${days}/(${denom}) WHEN 2 THEN ${days}/360 WHEN 3 THEN ${days}/365 WHEN 4 THEN (${base}+least(30,day(${e}))-least(30,day(${s})))/360 ELSE ${err('invalid YEARFRAC basis')} END END`;
    }
  }
}
