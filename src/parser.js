// Tokens -> syntax tree. A recursive-descent parser for DAX expressions and queries.
//
// Expression nodes (all carry `pos`, the offset in the text):
//   { k:'num', v }   { k:'str', v }   { k:'date', v }   { k:'bool', v }
//   { k:'col', table, name }          Table[Column], 'Table'[Column], or [Name] (table null)
//   { k:'name', name }                a bare name: a table or a variable
//   { k:'call', fn, args }            fn upper-cased; args may hold { k:'empty' } for a skipped one
//   { k:'bin', op, l, r }             ^ * / + - & = == <> < <= > >= && ||
//   { k:'neg', e }   { k:'not', e }   { k:'in', e, set }
//   { k:'row', items }                (a, b) — a row, left of IN or inside { }
//   { k:'table', rows }               { 1, 2 } or { (1, "a"), (2, "b") }
//   { k:'var', defs: [{ name, e }], body }
//   { k:'param', name }               @name, a query parameter
// A query: { defines: [...], evaluates: [{ e, order: [{ e, desc }], start: [value] }] } where a
// define is
//   { kind:'measure'|'column', table, name, e } | { kind:'var'|'table', name, e }
// and a table WITH VISUAL SHAPE (a visual calculation's) also has
//   shape: { axes: [{ name, groups: [{ cols, total }], order: [{ col, desc }] }], densify }
import { lex } from './lexer.js';
// A FUNCTION parameter's type, subtype and mode words.
const PARAM_WORDS = new Set(['ANYVAL', 'SCALAR', 'TABLE', 'ANYREF', 'VARIANT', 'INT64', 'DECIMAL', 'DOUBLE', 'STRING', 'DATETIME',
  'BOOLEAN', 'NUMERIC', 'COLUMNREF', 'TABLEREF', 'MEASUREREF', 'CALENDARREF', 'VAL', 'EXPR']);
import { syntax, unsupported } from './errors.js';

// Words that cannot be a bare name. (ASC and DESC can: they are arguments of TOPN, RANKX.)
const KEYWORDS = new Set(['VAR', 'RETURN', 'EVALUATE', 'DEFINE', 'MEASURE', 'ORDER', 'BY', 'IN', 'NOT', 'START']);

export function parseExpression(src) {
  const p = new Parser(src);
  const e = p.expr();
  p.end();
  return e;
}

export function parseQuery(src) {
  const p = new Parser(src);
  const q = p.query();
  p.end();
  return q;
}

// Words DAX reserves: unquoted, no name ('item' quoted is a table; Power BI: "The syntax for
// 'item' is incorrect").
const RESERVED = new Set(['ITEM', 'TOP']);

class Parser {
  constructor(src) {
    this.src = src;
    this.toks = lex(src);
    this.i = 0;
    const bad = this.toks.findIndex(t => t.t === 'id' && !t.q && RESERVED.has(t.v.toUpperCase()));
    if (bad >= 0) { this.i = bad; throw this.err(`The syntax for '${this.toks[bad].v}' is incorrect`); }
  }
  get tok() { return this.toks[this.i]; }
  pos() { return this.tok?.at ?? this.src.length; }
  err(msg) { return syntax(msg, this.pos(), this.src); }
  isOp(v) { return this.tok?.t === 'op' && this.tok.v === v; }
  isKw(v) { return this.tok?.t === 'id' && !this.tok.q && this.tok.v.toUpperCase() === v; }
  eat(v) {
    if (this.isOp(v) || this.isKw(v)) { this.i++; return true; }
    return false;
  }
  need(v) { if (!this.eat(v)) throw this.err(`expected ${v}`); }
  end() { if (this.i < this.toks.length) throw this.err('unexpected text'); }

  query() {
    const defines = [], evaluates = [];
    if (this.eat('DEFINE')) {
      for (;;) {
        const pos = this.pos();
        if (this.eat('MEASURE') || this.isKw('COLUMN')) {
          const kind = this.toks[this.i - 1].v.toUpperCase() === 'MEASURE' ? 'measure' : (this.i++, 'column');
          const t = this.tok;
          if (t?.t !== 'id') throw this.err('expected Table[Name]');
          this.i++;
          const c = this.tok;
          if (c?.t !== 'col') throw this.err('expected Table[Name]');
          this.i++;
          this.need('=');
          defines.push({ kind, table: t.v, name: c.v, e: this.expr(), pos });
        } else if (this.eat('VAR') || this.eat('TABLE')) {
          const kind = this.toks[this.i - 1].v.toUpperCase() === 'VAR' ? 'var' : 'table';
          const name = this.tok;
          if (name?.t !== 'id') throw this.err('expected a name');
          this.i++;
          this.need('=');
          const d = { kind, name: name.v, e: this.expr(), pos };
          if (kind === 'table' && this.isKw('WITH')) d.shape = this.visualShape();
          defines.push(d);
        } else if (this.eat('FUNCTION')) {
          const identifier = () => {
            if (this.tok?.t !== 'id') throw this.err('expected an identifier');
            return this.toks[this.i++].v;
          };
          const name = identifier(), params = [];
          this.need('='); this.need('(');
          if (!this.eat(')')) {
            do {
              // name [: [type] [subtype] [VAL|EXPR]]: `m : EXPR`, `n : SCALAR INT64 VAL`, `t : TABLE`.
              const param = identifier();
              let type = 'ANYVAL', mode = 'VAL';
              if (this.eat(':')) {
                const words = [];
                while (this.tok?.t === 'id' && !this.tok.q && PARAM_WORDS.has(this.tok.v.toUpperCase())) words.push(this.toks[this.i++].v.toUpperCase());
                if (!words.length) throw unsupported(`FUNCTION parameter type ${this.tok?.v ?? ''}`.trim());
                for (const w of words) {
                  if (w === 'VAL' || w === 'EXPR') mode = w;
                  else if (w !== 'SCALAR' || type === 'ANYVAL') type = w;
                }
              }
              if (params.some(p => p.name.toUpperCase() === param.toUpperCase())) throw this.err(`duplicate parameter ${param}`);
              params.push({ name: param, type, mode });
            } while (this.eat(','));
            this.need(')');
          }
          this.need('=>');
          defines.push({ kind: 'function', name, params, e: this.expr(), pos });
        } else break;
      }
    }
    while (this.eat('EVALUATE')) {
      const e = this.expr(), order = [];
      if (this.eat('ORDER')) {
        this.need('BY');
        do {
          const o = this.expr();
          const desc = this.eat('DESC');
          if (!desc) this.eat('ASC');
          order.push({ e: o, desc });
        } while (this.eat(','));
      }
      const start = [];
      if (this.eat('START')) {
        if (!order.length) throw this.err('START AT needs an ORDER BY');
        this.need('AT');
        do start.push(this.expr()); while (this.eat(','));
        if (start.length > order.length) throw this.err('START AT has more values than ORDER BY has columns');
      }
      evaluates.push({ e, order, start });
    }
    if (!evaluates.length) throw this.err('expected EVALUATE');
    return { defines, evaluates };
  }

  // WITH VISUAL SHAPE AXIS rows GROUP [a] TOTAL [IsTotal] ... ORDER BY [a] ASC ... DENSIFY "name"
  visualShape() {
    this.need('WITH'); this.need('VISUAL'); this.need('SHAPE');
    const axes = [];
    while (this.eat('AXIS')) {
      if (this.tok?.t !== 'id') throw this.err('expected an axis name');
      const axis = { name: this.tok.v, groups: [], order: [] };
      this.i++;
      while (this.eat('GROUP')) {
        const cols = [];
        do cols.push(this.columnName()); while (this.eat(','));
        axis.groups.push({ cols, total: this.eat('TOTAL') ? this.columnName() : null });
      }
      if (this.eat('ORDER')) {
        this.need('BY');
        do {
          const col = this.columnName(), desc = this.eat('DESC');
          if (!desc) this.eat('ASC');
          axis.order.push({ col, desc });
        } while (this.eat(','));
      }
      axes.push(axis);
    }
    if (!axes.length) throw this.err('expected AXIS');
    let densify = null;
    if (this.eat('DENSIFY')) {
      if (this.tok?.t !== 'str') throw this.err('expected a column name, as text');
      densify = this.tok.v;
      this.i++;
    }
    return { axes, densify };
  }
  columnName() {
    if (this.tok?.t !== 'col') throw this.err('expected [Column]');
    return this.toks[this.i++].v;
  }

  expr() {
    if (!this.isKw('VAR')) return this.or();
    const pos = this.pos(), defs = [];
    while (this.eat('VAR')) {
      const name = this.tok;
      if (name?.t !== 'id') throw this.err('expected a variable name');
      this.i++;
      this.need('=');
      defs.push({ name: name.v, e: this.expr() });
    }
    this.need('RETURN');
    return { k: 'var', defs, body: this.expr(), pos };
  }

  chain(next, ops) {
    let l = next();
    for (;;) {
      const op = ops.find(o => this.isOp(o));
      if (!op) return l;
      const pos = this.pos();
      this.i++;
      l = { k: 'bin', op, l, r: next(), pos };
    }
  }
  or() { return this.chain(() => this.and(), ['||']); }
  and() { return this.chain(() => this.not(), ['&&']); }
  not() {
    const pos = this.pos();
    // NOT(x) is the function form; NOT x the operator. Both mean the same.
    if (this.isKw('NOT')) { this.i++; return { k: 'not', e: this.not(), pos }; }
    return this.cmp();
  }
  // Comparisons and IN, read left to right: 1 < 2 = TRUE() is (1 < 2) = TRUE().
  cmp() {
    let l = this.cat();
    for (;;) {
      const op = ['==', '=', '<>', '<=', '>=', '<', '>'].find(o => this.isOp(o));
      const pos = this.pos();
      if (op) { this.i++; l = { k: 'bin', op, l, r: this.cat(), pos }; }
      else if (this.eat('IN')) l = { k: 'in', e: l, set: this.cat(), pos };
      else return l;
    }
  }
  cat() { return this.chain(() => this.add(), ['&']); }
  add() { return this.chain(() => this.mul(), ['+', '-']); }
  mul() { return this.chain(() => this.unary(), ['*', '/']); }
  // ^ binds tighter than a sign, as DAX has it: -2^2 is -4. Its right side can have a sign: 2^-1.
  unary() {
    const pos = this.pos();
    if (this.eat('-')) return { k: 'neg', e: this.unary(), pos };
    if (this.eat('+')) return this.unary();
    return this.pow();
  }
  pow() {
    let l = this.primary();
    for (;;) {
      const pos = this.pos();
      if (!this.eat('^')) return l;
      l = { k: 'bin', op: '^', l, r: this.signed(), pos };
    }
  }
  signed() {
    const pos = this.pos();
    if (this.eat('-')) return { k: 'neg', e: this.signed(), pos };
    if (this.eat('+')) return this.signed();
    return this.primary();
  }
  args(close) {
    const a = [];
    if (this.eat(close)) return a;
    for (;;) {
      // An argument can be left out: f(a, , c).
      if (this.isOp(',') || this.isOp(close)) a.push({ k: 'empty', pos: this.pos() });
      else a.push(this.expr());
      if (this.eat(',')) continue;
      this.need(close);
      return a;
    }
  }
  primary() {
    const t = this.tok;
    if (!t) throw this.err('the expression ends too soon');
    // VAR ... RETURN where an operand stands (1 + VAR v = 2 RETURN v * 3): its RETURN reads as
    // far as an expression does, as Power BI reads it.
    if (this.isKw('VAR')) return this.expr();
    const pos = t.at;
    this.i++;
    if (t.t === 'num') return { k: 'num', v: t.v, pos };
    if (t.t === 'str') return { k: 'str', v: t.v, pos };
    if (t.t === 'date') return { k: 'date', v: t.v, pos };
    if (t.t === 'col') return { k: 'col', table: null, name: t.v, pos };
    if (t.t === 'param') return { k: 'param', name: t.v, pos };
    if (t.t === 'op' && t.v === '(') {
      const first = this.expr();
      if (this.eat(',')) {
        const items = [first];
        do items.push(this.expr()); while (this.eat(','));
        this.need(')');
        return { k: 'row', items, pos };
      }
      this.need(')');
      return first;
    }
    if (t.t === 'op' && t.v === '{') {
      const items = this.args('}');
      return { k: 'table', rows: items.map(x => x.k === 'row' ? x.items : [x]), pos };
    }
    if (t.t === 'id') {
      // Table[Column]: an unquoted name takes its column with no space between; a quoted
      // one can have space before it.
      if (this.tok?.t === 'col' && (t.q || this.tok.at === t.end)) {
        const c = this.tok;
        this.i++;
        return { k: 'col', table: t.v, name: c.v, pos };
      }
      if (!t.q && this.isOp('(')) {
        this.i++;
        return { k: 'call', fn: t.v.toUpperCase(), args: this.args(')'), pos };
      }
      const up = t.v.toUpperCase();
      if (!t.q && (up === 'TRUE' || up === 'FALSE')) return { k: 'bool', v: up === 'TRUE', pos };
      // ORDERBY's order: ASC or DESC, then BLANKS FIRST, BLANKS LAST or BLANKS DEFAULT.
      if (!t.q && (up === 'ASC' || up === 'DESC' || up === 'BLANKS')) {
        const blanks = up === 'BLANKS' ? t : this.tok?.t === 'id' && !this.tok.q && this.tok.v.toUpperCase() === 'BLANKS' ? this.tok : null;
        // BLANKS alone is a name: DATEADD's truncation (BLANKS or ANCHORED).
        const order = w => w?.t === 'id' && !w.q && ['FIRST', 'LAST', 'DEFAULT'].includes(w.v.toUpperCase());
        if (blanks === t && !order(this.tok)) return { k: 'name', name: t.v, pos };
        if (blanks) {
          if (blanks !== t) this.i++;
          const w = this.tok;
          if (w?.t !== 'id' || !['FIRST', 'LAST', 'DEFAULT'].includes(w.v.toUpperCase())) throw this.err('expected FIRST, LAST or DEFAULT after BLANKS');
          this.i++;
          return { k: 'name', name: up === 'BLANKS' ? 'ASC' : t.v, blanks: w.v.toLowerCase(), pos };
        }
      }
      if (!t.q && KEYWORDS.has(up)) { this.i--; throw this.err(`unexpected ${t.v}`); }
      // A visual calculation's axes, more than one: ROWS COLUMNS (the first along the second).
      const axis = w => w?.t === 'id' && !w.q && (w.v.toUpperCase() === 'ROWS' || w.v.toUpperCase() === 'COLUMNS');
      if (axis(t) && axis(this.tok)) { const w = this.tok; this.i++; return { k: 'name', name: `${t.v} ${w.v}`, axes: [t.v, w.v], pos }; }
      return { k: 'name', name: t.v, pos };
    }
    this.i--;
    throw this.err('unexpected token');
  }
}
