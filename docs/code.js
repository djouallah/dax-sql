// Display helpers: the compiler's SQL laid out on lines and highlighted, and DAX highlighted.
// Display only: the SQL that runs is the compiler's, as it wrote it.

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const span = (c, s) => `<span class="${c}">${esc(s)}</span>`;

const SQL_TOKEN = /('(?:[^'\\]|\\.|'')*')|("(?:[^"]|"")*"|`(?:[^`]|``)*`|\[[^\]\n]*\])|(\d+(?:\.\d+)?)|([A-Za-z_][A-Za-z0-9_$]*)|(\s+)|(<=|>=|<>|!=|<=>|\|\||::|->>|->|.)/gy;
const KW = new Set(`SELECT FROM WHERE GROUP BY ORDER HAVING JOIN LEFT RIGHT FULL INNER OUTER CROSS APPLY ON AS AND OR NOT
  IN IS NULL DISTINCT CASE WHEN THEN ELSE END WITH MATERIALIZED UNION ALL EXCEPT INTERSECT EXISTS ASC DESC NULLS FIRST
  LAST CAST LIMIT OFFSET FETCH NEXT ROWS ONLY TOP OVER PARTITION FILTER QUALIFY WINDOW TRUE FALSE LATERAL BETWEEN LIKE
  RECURSIVE VALUES ROW RANGE UNBOUNDED PRECEDING FOLLOWING CURRENT`.split(/\s+/));

// The clauses that start a line, longest first.
const CLAUSES = [
  'LEFT OUTER JOIN', 'FULL OUTER JOIN', 'GROUP BY', 'ORDER BY', 'LEFT JOIN', 'RIGHT JOIN', 'FULL JOIN', 'INNER JOIN',
  'CROSS JOIN', 'CROSS APPLY', 'OUTER APPLY', 'UNION ALL', 'JOIN', 'FROM', 'WHERE', 'HAVING', 'QUALIFY', 'UNION',
  'EXCEPT', 'INTERSECT', 'LIMIT', 'OFFSET', 'WINDOW', 'SELECT',
].map(c => c.split(' '));

function lexSql(sql) {
  const out = [];
  SQL_TOKEN.lastIndex = 0;
  let m;
  while (SQL_TOKEN.lastIndex < sql.length && (m = SQL_TOKEN.exec(sql))) {
    const [t, str, id, num, word, ws] = m;
    if (ws) continue;
    out.push(str ? { k: 'str', t } : id ? { k: 'id', t } : num ? { k: 'num', t }
      : word ? { k: KW.has(word.toUpperCase()) ? 'kw' : 'word', t, u: word.toUpperCase() } : { k: 'p', t });
  }
  return out;
}

const NO_SPACE_BEFORE = new Set([',', ')', '.', '[', ']']);
const NO_SPACE_AFTER = new Set(['(', '.', '[']);

// SQL on lines: a clause at the start of a line, a subquery indented, the items of a SELECT
// list one a line.
export function formatSql(sql) {
  const toks = lexSql(sql);
  const lines = [];
  let line = [], indent = 0;
  const stack = []; // per '(': { sub: is it a subquery, indent: the indent around it }
  let selectDepth = null; // the paren depth at which the current SELECT list is
  // A line's level: the indent, one more after a SELECT list's comma.
  let cont = false, level = null;
  const flush = (more = false) => {
    if (line.length) lines.push({ level: level ?? indent + (cont ? 1 : 0), html: line.join('') });
    line = []; level = null; cont = more;
  };
  const lineLevel = () => level ?? indent + (cont ? 1 : 0);
  const push = (html, tok, prev, before) => {
    const unary = prev?.t === '-' && (!before || before.t === '(' || before.t === ',' || before.k === 'kw' || /^[-+*\/=<>]/.test(before.t) && before.k === 'p');
    const space = line.length && prev && !unary && !NO_SPACE_AFTER.has(prev.t) && !NO_SPACE_BEFORE.has(tok.t)
      && !(tok.t === '(' && (prev.k === 'word' || (prev.k === 'kw' && /^(CAST|FILTER|OVER|ROW)$/.test(prev.u))));
    line.push((space ? ' ' : '') + html);
  };
  const render = tok => tok.k === 'kw' ? span('kw', tok.t) : tok.k === 'str' ? span('str', tok.t)
    : tok.k === 'id' ? span('id', tok.t) : tok.k === 'num' ? span('num', tok.t)
    : tok.k === 'word' ? span('fn', tok.t) : esc(tok.t);
  for (let i = 0; i < toks.length; i++) {
    const tok = toks[i], prev = toks[i - 1];
    if (tok.k === 'kw') {
      const c = CLAUSES.find(c => c.every((w, j) => toks[i + j]?.u === w));
      // A clause starts a line, unless it is the SELECT just after its subquery's '('.
      const inFn = stack.length && !stack[stack.length - 1].sub;
      const distinctFrom = tok.u === 'FROM' && prev?.u === 'DISTINCT' && /^(IS|NOT)$/.test(toks[i - 2]?.u);
      if (c && !inFn && !distinctFrom && !(tok.u === 'SELECT' && prev?.t === '(')) {
        flush();
        const words = toks.slice(i, i + c.length);
        line.push(words.map(render).join(' '));
        i += c.length - 1;
        selectDepth = tok.u === 'SELECT' ? stack.length : selectDepth === stack.length ? null : selectDepth;
        continue;
      }
      if (tok.u === 'SELECT') selectDepth = stack.length;
    }
    if (tok.t === '(') {
      const sub = toks[i + 1]?.u === 'SELECT' || toks[i + 1]?.u === 'WITH';
      push('(', tok, prev);
      const at = lineLevel();
      stack.push({ sub, indent, selectDepth, at });
      if (sub) { flush(); indent = at + 1; }
      continue;
    }
    if (tok.t === ')') {
      const top = stack.pop() ?? { sub: false, indent };
      if (top.sub) { flush(); indent = top.indent; level = top.at; }
      selectDepth = top.selectDepth;
      push(')', tok, top.sub ? null : prev);
      continue;
    }
    if (tok.t === ',' && selectDepth === stack.length) {
      push(',', tok, prev);
      flush(true);
      continue;
    }
    // A CTE after the one before: "), f2 AS (" puts f2 on its own line.
    if (prev?.t === ',' && stack.length === 0 && toks[i + 1]?.u === 'AS') flush();
    push(render(tok), tok, prev, toks[i - 2]);
  }
  flush();
  return lines.map(l => '  '.repeat(l.level) + l.html).join('\n');
}

// Plain-text SQL formatter (same layout as formatSql, for the editor's Format button).
export function formatSqlText(sql) {
  return formatSql(sql)
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"');
}

// SQL highlighted, its layout kept (for live syntax highlighting in the editor).
const SQL_HI = /(--[^\n]*|\/\*[\s\S]*?\*\/)|('(?:[^'\\]|\\.|'')*')|("(?:[^"]|"")*"|`(?:[^`]|``)*`|\[[^\]\n]*\])|(\d+(?:\.\d+)?)|([A-Za-z_][A-Za-z0-9_$]*)|(\s+)|(.)/gy;
export function highlightSql(sql) {
  let out = '', m;
  SQL_HI.lastIndex = 0;
  while (SQL_HI.lastIndex < sql.length && (m = SQL_HI.exec(sql))) {
    const [t, com, str, id, num, word, ws] = m;
    out += com ? span('com', t) : str ? span('str', t) : id ? span('id', t)
      : num ? span('num', t) : word ? (KW.has(word.toUpperCase()) ? span('kw', t) : span('fn', t))
      : ws ? t : esc(t);
  }
  return out;
}

// Authentic SQLBI DAX Formatter style (Marco & Alberto approved):
// - Space before '(' on function calls: SUMMARIZECOLUMNS (, CALCULATE (, ALL ( 'Product'[Brand] ), BLANK ()
// - 4-space indentation, multi-line layout for table/filter/branching calls, paired "Name", expr lines
// - Clean EVALUATE / DEFINE / VAR / RETURN / ORDER BY / START AT blocks, lossless on comments & syntax errors.
const DAX_LEX = /(\/\/[^\n]*|--[^\n]*|\/\*[\s\S]*?\*\/)|("(?:[^"]|"")*")|('(?:[^']|'')*'\[[^\]]*\])|([A-Za-z_][A-Za-z0-9_.]*\[[^\]]*\])|('(?:[^']|'')*')|(\[[^\]]*\])|(<=|>=|<>|&&|\|\||:=|==)|(\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|([A-Za-z_][A-Za-z0-9_.]*)|(\s+)|(.)/gy;
const DAX_KEYWORDS = new Set([
  'EVALUATE', 'DEFINE', 'MEASURE', 'TABLE', 'COLUMN', 'VAR', 'RETURN',
  'ORDER', 'BY', 'START', 'AT', 'ASC', 'DESC', 'IN', 'NOT', 'AND', 'OR', 'TRUE', 'FALSE',
]);
const DAX_ENUMS = new Set(['DENSE', 'SKIP', 'REL', 'ABS', 'BLANKS', 'LAST', 'FIRST', 'DEFAULT', 'NONE', 'BOTH', 'ONEWAY']);
const DAX_MULTILINE_FNS = new Set([
  'SUMMARIZECOLUMNS', 'SUMMARIZE', 'ADDCOLUMNS', 'SELECTCOLUMNS', 'ROW', 'CALCULATE', 'CALCULATETABLE',
  'FILTER', 'SUMX', 'AVERAGEX', 'MINX', 'MAXX', 'COUNTX', 'COUNTAX', 'CONCATENATEX', 'MEDIANX',
  'PERCENTILEX.INC', 'PERCENTILEX.EXC', 'RANKX', 'TOPN', 'GENERATE', 'GENERATEALL', 'SWITCH',
  'WINDOW', 'OFFSET', 'INDEX', 'GROUPBY', 'UNION', 'DATATABLE', 'IF',
]);
const DAX_PAIR_FNS = new Set(['SUMMARIZECOLUMNS', 'ADDCOLUMNS', 'SELECTCOLUMNS', 'ROW', 'SUMMARIZE', 'GROUPBY']);
const DAX_BINOPS = new Set(['=', '<>', '==', '<', '<=', '>', '>=', '+', '-', '*', '/', '^', '&', '&&', '||', 'IN', 'AND', 'OR']);
const DAX_VALUE_END = new Set(['str', 'col', 'ms', 'num', 'id', 'kw_val', ')', '}']);

function lexDaxFmt(src) {
  const toks = [];
  DAX_LEX.lastIndex = 0;
  let m;
  while (DAX_LEX.lastIndex < src.length && (m = DAX_LEX.exec(src))) {
    const [t, com, str, qcol, col, qtbl, ms, op2, num, word, ws] = m;
    if (ws) continue;
    if (com) { toks.push({ k: 'com', t }); continue; }
    if (str) { toks.push({ k: 'str', t }); continue; }
    if (qcol || col) { toks.push({ k: 'col', t }); continue; }
    if (qtbl) { toks.push({ k: 'col', t }); continue; }
    if (ms) { toks.push({ k: 'ms', t }); continue; }
    if (op2) { toks.push({ k: 'op', t, u: op2 }); continue; }
    if (num) { toks.push({ k: 'num', t }); continue; }
    if (word) {
      const u = word.toUpperCase();
      if (u === 'TRUE' || u === 'FALSE') toks.push({ k: 'kw_val', t: u, u });
      else if (DAX_KEYWORDS.has(u)) toks.push({ k: 'kw', t: u, u });
      else toks.push({ k: 'id', t: word, u });
      continue;
    }
    toks.push({ k: t === '(' || t === ')' || t === '{' || t === '}' || t === ',' || t === ';' ? t : 'op', t, u: t });
  }
  return toks;
}

const IND = n => '    '.repeat(n);

export function formatDax(src) {
  if (!src || !src.trim()) return src;
  try {
    const allToks = lexDaxFmt(src);
    if (!allToks.length) return src;
    // Preserve leading comments verbatim before the query/expression.
    const leadComments = [];
    let pos = 0;
    while (pos < allToks.length && allToks[pos].k === 'com') leadComments.push(allToks[pos++].t);
    const toks = allToks.slice(pos);
    if (!toks.length) return leadComments.join('\n');
    // Abort safely on embedded comments or unmatched brackets so we never lose user text.
    if (toks.some(t => t.k === 'com')) return src;
    let pDepth = 0, bDepth = 0;
    for (const t of toks) {
      if (t.k === '(') pDepth++;
      else if (t.k === ')') { if (--pDepth < 0) return src; }
      else if (t.k === '{') bDepth++;
      else if (t.k === '}') { if (--bDepth < 0) return src; }
    }
    if (pDepth !== 0 || bDepth !== 0) return src;

    const isKw = (i, u) => toks[i]?.k === 'kw' && toks[i].u === u;
    const isOrderBy = i => isKw(i, 'ORDER') && isKw(i + 1, 'BY');
    const isStartAt = i => isKw(i, 'START') && isKw(i + 1, 'AT');
    const isDefItem = i => isKw(i, 'VAR') || isKw(i, 'MEASURE') || isKw(i, 'TABLE') || isKw(i, 'COLUMN');
    const isTopStop = i => i >= toks.length || isKw(i, 'EVALUATE') || isOrderBy(i) || isStartAt(i);

    const findMatching = (start, open, close) => {
      let d = 0;
      for (let i = start; i < toks.length; i++) {
        if (toks[i].k === open) d++;
        else if (toks[i].k === close && --d === 0) return i;
      }
      return -1;
    };

    const splitTopCommas = (start, end) => {
      const args = [];
      let cur = start, d = 0;
      for (let i = start; i < end; i++) {
        const k = toks[i].k;
        if (k === '(' || k === '{') d++;
        else if (k === ')' || k === '}') d--;
        else if (k === ',' && d === 0) { args.push([cur, i]); cur = i + 1; }
      }
      if (cur < end || args.length) args.push([cur, end]);
      return args;
    };

    const formatCall = (fnUpper, argStart, argEnd, ind) => {
      const rawArgs = splitTopCommas(argStart, argEnd);
      if (!rawArgs.length || (rawArgs.length === 1 && rawArgs[0][0] === rawArgs[0][1])) {
        return `${fnUpper} ()`;
      }
      const isPairFn = DAX_PAIR_FNS.has(fnUpper);
      const isRow = fnUpper === 'ROW';
      const isAddOrSelect = fnUpper === 'ADDCOLUMNS' || fnUpper === 'SELECTCOLUMNS';
      const args = rawArgs.map(([a, b]) => {
        if (a === b) return { empty: true, text: '', multi: false, isStr: false };
        const isStr = b - a === 1 && toks[a].k === 'str';
        // Check if this is a single-token enum keyword like Dense/Skip/REL/ASC inside RANKX/WINDOW/ORDERBY
        const singleEnum = b - a === 1 && toks[a].k === 'id' && DAX_ENUMS.has(toks[a].u);
        const text = singleEnum ? toks[a].u : formatExpr(a, b, ind + 1);
        return { empty: false, text, multi: text.includes('\n'), isStr, start: a, end: b };
      });
      // Group ("ColName", expr) pairs in SUMMARIZECOLUMNS / ADDCOLUMNS / SELECTCOLUMNS / ROW / SUMMARIZE / GROUPBY.
      const items = [];
      let i = 0;
      while (i < args.length) {
        const pairAllowed = isRow || (isAddOrSelect ? i >= 1 : isPairFn);
        if (pairAllowed && args[i].isStr && i + 1 < args.length && !args[i + 1].empty) {
          // For SUMMARIZECOLUMNS / SUMMARIZE / GROUPBY, pair string literal name with its expression.
          const nameArg = args[i], valArg = args[i + 1];
          // Re-indent valArg at ind + 2 if it's multi-line or if combined line is too long.
          const single = !valArg.multi && (nameArg.text.length + 2 + valArg.text.length <= 72);
          if (single) {
            items.push({ text: `${nameArg.text}, ${valArg.text}`, multi: false, paired: true });
          } else {
            const valText = formatExpr(valArg.start, valArg.end, ind + 2);
            items.push({ text: `${nameArg.text},\n${IND(ind + 2)}${valText}`, multi: true, paired: true });
          }
          i += 2;
        } else {
          items.push({ text: args[i].text, multi: args[i].multi, empty: args[i].empty, paired: false });
          i++;
        }
      }
      const anyMulti = items.some(it => it.multi);
      const anyPaired = items.some(it => it.paired);
      const joinedOne = items.map(it => (it.empty ? '' : it.text)).join(', ');
      const forceMulti = anyMulti || anyPaired
        || (DAX_MULTILINE_FNS.has(fnUpper) && args.length >= 2)
        || (args.length >= 2 && fnUpper.length + 4 + joinedOne.length > 56)
        || (args.length === 1 && fnUpper.length + 4 + joinedOne.length > 76);
      if (!forceMulti) return `${fnUpper} ( ${joinedOne} )`;
      const lines = items.map((it, idx) => {
        const comma = idx < items.length - 1 ? ',' : '';
        return `${IND(ind + 1)}${it.empty ? '' : it.text}${comma}`;
      });
      return `${fnUpper} (\n${lines.join('\n')}\n${IND(ind)})`;
    };

    const formatBraces = (start, end, ind) => {
      const rawArgs = splitTopCommas(start, end);
      if (!rawArgs.length || (rawArgs.length === 1 && rawArgs[0][0] === rawArgs[0][1])) return '{}';
      const parts = rawArgs.map(([a, b]) => formatExpr(a, b, ind + 1));
      const one = `{ ${parts.join(', ')} }`;
      if (!parts.some(p => p.includes('\n')) && one.length <= 64) return one;
      return `{\n${parts.map((p, idx) => `${IND(ind + 1)}${p}${idx < parts.length - 1 ? ',' : ''}`).join('\n')}\n${IND(ind)}}`;
    };

    const formatExpr = (start, end, ind) => {
      // Check for VAR ... RETURN block at start of expression.
      if (start < end && isKw(start, 'VAR')) {
        const vars = [];
        let p = start;
        while (p < end && isKw(p, 'VAR')) {
          p++; // skip VAR
          const nameTok = toks[p++];
          if (toks[p]?.t === '=') p++;
          // Find next top-level VAR or RETURN
          let d = 0, vEnd = p;
          while (vEnd < end) {
            const k = toks[vEnd].k;
            if (k === '(' || k === '{') d++;
            else if (k === ')' || k === '}') d--;
            else if (d === 0 && (isKw(vEnd, 'VAR') || isKw(vEnd, 'RETURN'))) break;
            vEnd++;
          }
          const rhsInline = formatExpr(p, vEnd, ind);
          if (!rhsInline.includes('\n') && (`VAR ${nameTok.t} = ${rhsInline}`).length <= 72) {
            vars.push(`VAR ${nameTok.t} = ${rhsInline}`);
          } else {
            const rhsBlock = formatExpr(p, vEnd, ind + 1);
            vars.push(`VAR ${nameTok.t} =\n${IND(ind + 1)}${rhsBlock}`);
          }
          p = vEnd;
        }
        if (p < end && isKw(p, 'RETURN')) {
          p++;
          const retBody = formatExpr(p, end, ind + 1);
          const head = vars.map((v, idx) => (idx === 0 ? v : `${IND(ind)}${v}`)).join('\n');
          return `${head}\n${IND(ind)}RETURN\n${IND(ind + 1)}${retBody}`;
        }
      }

      // Linear expression formatter (operators, function calls, parens, braces, atoms).
      const out = [];
      let prevKind = null;
      let i = start;
      while (i < end) {
        const tok = toks[i];
        // Function call: identifier or keyword followed by '(' (except IN/NOT/AND/OR/RETURN)
        if ((tok.k === 'id' || (tok.k === 'kw' && !DAX_BINOPS.has(tok.u) && tok.u !== 'NOT')) && toks[i + 1]?.k === '(') {
          const close = findMatching(i + 1, '(', ')');
          if (close >= 0 && close < end) {
            const call = formatCall(tok.u, i + 2, close, ind);
            if (out.length) out.push(' ');
            out.push(call);
            prevKind = ')';
            i = close + 1;
            continue;
          }
        }
        // Parenthesized expression
        if (tok.k === '(') {
          const close = findMatching(i, '(', ')');
          if (close >= 0 && close < end) {
            const inner = formatExpr(i + 1, close, ind + 1);
            if (out.length) out.push(' ');
            out.push(inner.includes('\n') ? `(\n${IND(ind + 1)}${inner}\n${IND(ind)})` : `( ${inner} )`);
            prevKind = ')';
            i = close + 1;
            continue;
          }
        }
        // Braced table constructor { ... }
        if (tok.k === '{') {
          const close = findMatching(i, '{', '}');
          if (close >= 0 && close < end) {
            const br = formatBraces(i + 1, close, ind);
            if (out.length) out.push(' ');
            out.push(br);
            prevKind = '}';
            i = close + 1;
            continue;
          }
        }
        // Unary +/- vs binary +/-
        if ((tok.t === '-' || tok.t === '+') && !DAX_VALUE_END.has(prevKind)) {
          if (out.length) out.push(' ');
          out.push(tok.t);
          prevKind = 'unary';
          i++;
          continue;
        }
        // Binary operators & keywords
        if (tok.k === 'op' || (tok.k === 'kw' && DAX_BINOPS.has(tok.u))) {
          if (out.length) out.push(' ');
          out.push(tok.t);
          prevKind = 'op';
          i++;
          continue;
        }
        // Atoms (numbers, strings, cols, measures, keywords like NOT/ASC/DESC)
        const needSpace = out.length && prevKind !== 'unary';
        if (needSpace) out.push(' ');
        out.push(tok.k === 'id' && DAX_ENUMS.has(tok.u) ? tok.u : tok.t);
        prevKind = tok.k;
        i++;
      }
      return out.join('');
    };

    // Format top-level query (DEFINE / EVALUATE / ORDER BY / START AT) or standalone DAX expression (measure).
    const hasQueryKw = isKw(0, 'DEFINE') || isKw(0, 'EVALUATE');
    if (!hasQueryKw) {
      const expr = formatExpr(0, toks.length, 0);
      return leadComments.length ? `${leadComments.join('\n')}\n${expr}` : expr;
    }

    const sections = [];
    let p = 0;
    if (isKw(p, 'DEFINE')) {
      p++;
      const defLines = ['DEFINE'];
      while (p < toks.length && !isKw(p, 'EVALUATE')) {
        const kw = toks[p].u;
        if (kw === 'VAR') {
          p++;
          const name = toks[p++]?.t ?? '';
          if (toks[p]?.t === '=') p++;
          let d = 0, eEnd = p;
          while (eEnd < toks.length) {
            const k = toks[eEnd].k;
            if (k === '(' || k === '{') d++;
            else if (k === ')' || k === '}') d--;
            else if (d === 0 && (isKw(eEnd, 'EVALUATE') || isDefItem(eEnd))) break;
            eEnd++;
          }
          const rhs = formatExpr(p, eEnd, 1);
          defLines.push(!rhs.includes('\n') && (`    VAR ${name} = ${rhs}`).length <= 76
            ? `    VAR ${name} = ${rhs}`
            : `    VAR ${name} =\n${IND(2)}${formatExpr(p, eEnd, 2)}`);
          p = eEnd;
        } else if (kw === 'MEASURE' || kw === 'TABLE' || kw === 'COLUMN') {
          p++;
          let hdr = [];
          while (p < toks.length && toks[p].t !== '=') hdr.push(toks[p++].t);
          if (toks[p]?.t === '=') p++;
          let d = 0, eEnd = p;
          while (eEnd < toks.length) {
            const k = toks[eEnd].k;
            if (k === '(' || k === '{') d++;
            else if (k === ')' || k === '}') d--;
            else if (d === 0 && (isKw(eEnd, 'EVALUATE') || isDefItem(eEnd))) break;
            eEnd++;
          }
          const rhs = formatExpr(p, eEnd, 2);
          defLines.push(!rhs.includes('\n') && (`    ${kw} ${hdr.join('')} = ${rhs}`).length <= 76
            ? `    ${kw} ${hdr.join('')} = ${rhs}`
            : `    ${kw} ${hdr.join('')} =\n${IND(2)}${rhs}`);
          p = eEnd;
        } else {
          return src;
        }
      }
      sections.push(defLines.join('\n'));
    }

    while (p < toks.length) {
      if (isKw(p, 'EVALUATE')) {
        p++;
        let d = 0, eEnd = p;
        while (eEnd < toks.length) {
          const k = toks[eEnd].k;
          if (k === '(' || k === '{') d++;
          else if (k === ')' || k === '}') d--;
          else if (d === 0 && isTopStop(eEnd)) break;
          eEnd++;
        }
        const body = formatExpr(p, eEnd, 0);
        sections.push(`EVALUATE\n${body}`);
        p = eEnd;
      } else if (isOrderBy(p)) {
        p += 2;
        let d = 0, eEnd = p;
        while (eEnd < toks.length) {
          const k = toks[eEnd].k;
          if (k === '(' || k === '{') d++;
          else if (k === ')' || k === '}') d--;
          else if (d === 0 && isTopStop(eEnd)) break;
          eEnd++;
        }
        const items = splitTopCommas(p, eEnd).map(([a, b]) => formatExpr(a, b, 1));
        sections.push(`ORDER BY\n${items.map((it, idx) => `${IND(1)}${it}${idx < items.length - 1 ? ',' : ''}`).join('\n')}`);
        p = eEnd;
      } else if (isStartAt(p)) {
        p += 2;
        let d = 0, eEnd = p;
        while (eEnd < toks.length) {
          const k = toks[eEnd].k;
          if (k === '(' || k === '{') d++;
          else if (k === ')' || k === '}') d--;
          else if (d === 0 && isTopStop(eEnd)) break;
          eEnd++;
        }
        const items = splitTopCommas(p, eEnd).map(([a, b]) => formatExpr(a, b, 1));
        sections.push(`START AT\n${items.map((it, idx) => `${IND(1)}${it}${idx < items.length - 1 ? ',' : ''}`).join('\n')}`);
        p = eEnd;
      } else {
        return src;
      }
    }
    const out = sections.join('\n');
    return leadComments.length ? `${leadComments.join('\n')}\n${out}` : out;
  } catch {
    return src;
  }
}

// DAX highlighted, its layout kept.
const DAX_TOKEN = /(\/\/[^\n]*|--[^\n]*|\/\*[\s\S]*?\*\/)|("(?:[^"]|"")*")|('(?:[^']|'')*'(?:\[[^\]]*\])?|[A-Za-z_][A-Za-z0-9_]*\[[^\]]*\])|(\[[^\]]*\])|(\d+(?:\.\d+)?)|([A-Za-z_][A-Za-z0-9_.]*)|(\s+)|(.)/gy;
const DAX_KW = new Set(['EVALUATE', 'DEFINE', 'VAR', 'RETURN', 'MEASURE', 'TABLE', 'COLUMN', 'ORDER', 'BY', 'ASC', 'DESC', 'START', 'AT', 'TRUE', 'FALSE', 'IN', 'NOT', 'AND', 'OR']);
export function highlightDax(dax) {
  let out = '', m;
  DAX_TOKEN.lastIndex = 0;
  while (DAX_TOKEN.lastIndex < dax.length && (m = DAX_TOKEN.exec(dax))) {
    const [t, com, str, colref, measure, num, word, ws] = m;
    out += com ? span('com', t) : str ? span('str', t) : colref ? span('id', t) : measure ? span('ms', t)
      : num ? span('num', t) : word ? (DAX_KW.has(t.toUpperCase()) ? span('kw', t) : span('fn', t))
      : ws ? t : esc(t);
  }
  return out;
}

// A result's rows from an Arrow table (DuckDB-WASM), as plain values.
export function arrowRows(table) {
  const fields = table.schema.fields;
  const conv = fields.map(f => {
    const t = String(f.type);
    if (/^Date/.test(t)) return v => v == null ? null : new Date(Number(v)).toISOString().slice(0, 10);
    if (/^Timestamp/.test(t)) {
      const unit = f.type.unit ?? 1; // 0 s, 1 ms, 2 us, 3 ns
      const div = [1e-3, 1, 1e3, 1e6][unit];
      return v => v == null ? null : new Date(Number(v) / div).toISOString().replace('T', ' ').replace(/\.000Z$|Z$/, '');
    }
    if (/^Decimal/.test(t)) {
      const scale = f.type.scale;
      return v => v == null ? null : Number(String(v)) / 10 ** scale;
    }
    return v => typeof v === 'bigint' ? Number(v) : v;
  });
  const cols = fields.map((f, i) => table.getChildAt(i));
  const rows = [];
  for (let r = 0; r < table.numRows; r++) rows.push(cols.map((c, i) => conv[i](c.get(r))));
  return { names: fields.map(f => f.name), rows };
}

// A value as a cell's text.
export function cell(v) {
  if (v == null) return '';
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : v.toLocaleString('en-US', { maximumFractionDigits: 4 });
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  return String(v);
}
