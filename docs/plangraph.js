// A query plan drawn as a graph: operators as cards, laid out by ELK (the Eclipse Layout Kernel,
// loaded on demand), data flowing up from the scans. A value an operator reads from the row around
// it (outer.X: an apply's, a correlated EXISTS') is a dashed arc to the operator that gives it.

const ELK_URL = 'https://cdn.jsdelivr.net/npm/elkjs@0.12.2/lib/elk.bundled.js';
const NS = 'http://www.w3.org/2000/svg';
let elk = null;
export function loadElk() {
  elk ??= new Promise((ok, no) => {
    if (globalThis.ELK) { ok(new globalThis.ELK()); return; }
    const s = document.createElement('script');
    s.src = ELK_URL;
    s.onload = () => ok(new globalThis.ELK());
    s.onerror = () => { elk = null; no(new Error('ELK did not load')); };
    document.head.append(s);
  });
  return elk;
}

// ---------------------------------------------------------------- trees
// A node: { k, glyph, kind, detail, kids, sub (the relation of an EXISTS or a subquery),
// outer (the outer columns it reads), shared (the definition it reads, V1) }.
const KIND = { scan: 'Scan', values: 'Values', select: 'Filter', project: 'Project', output: 'Output', distinct: 'Distinct',
  aggregate: 'Aggregate', join: 'Join', cross: 'Cross join', apply: 'Apply', union: 'Union all', window: 'Window',
  sort: 'Sort', shared: 'Shared rows', series: 'Series' };

// explain.js's planTree -> nodes.
export function fromPlan({ tree, defs }) {
  const conv = n => {
    const m = /^(?:∃\d+ )?(\S+)\s*([\s\S]*)$/.exec(n.label);
    let [glyph, detail] = [m[1], m[2]];
    if (n.k === 'join' && glyph === '⟕') detail = `left · ${detail}`;
    if (n.k === 'apply') detail = /outer/.test(detail) ? 'outer' : '';
    if (detail === KIND[n.k] || detail === 'Distinct' || detail === 'Union all' || detail === 'Cross join') detail = '';
    const outer = [...new Set([...n.label.matchAll(/outer\.([^\s,()]+(?: [A-Z][^\s,()]*)*)/g)].map(x => x[1]))];
    const shared = n.k === 'shared' ? glyph === '▭' && /^V\d+$/.test(detail) ? detail : null : null;
    return { k: n.k, glyph, kind: KIND[n.k] ?? n.k, detail, sub: Boolean(n.exists), outer, shared, kids: n.kids.map(conv) };
  };
  return { root: conv(tree), defs: defs.map(d => ({ name: `V${d.n}`, root: conv(d.tree) })) };
}

// A Substrait plan (its JSON form) -> nodes.
const REL = { read: ['▭', 'scan'], filter: ['σ', 'select'], project: ['π', 'project'], aggregate: ['γ', 'aggregate'],
  join: ['⋈', 'join'], cross: ['×', 'cross'], lateralJoin: ['×ᴬ', 'apply'], set: ['∪', 'union'], sort: ['τ', 'sort'],
  fetch: ['τ', 'sort'], consistentPartitionWindow: ['ω', 'window'], window: ['ω', 'window'], reference: ['▭', 'shared'],
  extensionSingle: ['⚙', 'other'], extensionMulti: ['⚙', 'other'], extensionLeaf: ['⚙', 'other'], exchange: ['⇄', 'other'],
  expand: ['⊞', 'other'], hashJoin: ['⋈', 'join'], mergeJoin: ['⋈', 'join'], nestedLoopJoin: ['⋈', 'join'] };
const CHILD = ['input', 'left', 'right', 'inputs'];
const isRel = x => x && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).length === 1 && Object.hasOwn(REL, Object.keys(x)[0]);
const relsIn = x => {
  if (!x || typeof x !== 'object') return [];
  if (isRel(x)) return [x];
  return Object.values(x).flatMap(relsIn);
};
const cap = s => s[0].toUpperCase() + s.slice(1);
export function fromSubstrait(plan) {
  const conv = rel => {
    const key = Object.keys(rel)[0], body = rel[key] ?? {};
    const [glyph, k] = REL[key];
    const own = Object.fromEntries(Object.entries(body).filter(([f]) => !CHILD.includes(f)));
    const kids = CHILD.flatMap(f => (body[f] == null ? [] : [body[f]].flat())).filter(isRel).map(conv);
    // A subquery in an expression: its relation, drawn as one more input.
    const subs = [];
    const findSub = x => {
      if (!x || typeof x !== 'object') return;
      if (Object.hasOwn(x, 'subquery')) { subs.push(...relsIn(x.subquery)); return; }
      for (const v of Object.values(x)) findSub(v);
    };
    findSub(own);
    const json = JSON.stringify(own);
    let detail = '';
    if (key === 'read') detail = body.namedTable?.names?.join('.') ?? (body.virtualTable ? `${(body.virtualTable.expressions ?? body.virtualTable.values ?? []).length} literal rows` : '');
    else if (/join/i.test(key)) detail = (body.type ?? '').replace(/^JOIN_TYPE_/, '').toLowerCase();
    else if (key === 'aggregate') detail = body.common?.hint?.alias === 'distinct' ? 'distinct' : `${(body.groupings ?? []).length ? 'grouped, ' : ''}${(body.measures ?? []).length} measures`;
    else if (key === 'project') detail = `${(body.expressions ?? []).length} expressions`;
    else if (key === 'set') detail = (body.op ?? '').replace(/^SET_OP_/, '').toLowerCase().replace(/_/g, ' ');
    else if (key === 'fetch') detail = `fetch ${body.count ?? body.countExpr?.literal?.i64 ?? ''}`;
    else if (key === 'sort') detail = `${(body.sorts ?? []).length} keys`;
    if (key === 'reference') detail = `#${body.subtreeOrdinal ?? 0}`;
    const outer = json.includes('outerReference') ? ['outer reference'] : [];
    return { k, glyph, kind: `${cap(key)}Rel`, detail, outer, sub: false, shared: key === 'reference' ? detail : null,
      kids: [...kids, ...subs.map(r => ({ ...conv(r), sub: true }))] };
  };
  // The relations a ReferenceRel reads (by their ordinal), and the root.
  const defs = plan.relations.map((r, i) => (r.rel ? { name: `#${i}`, root: conv(r.rel) } : null)).filter(Boolean);
  return { root: conv(plan.relations.find(r => r.root).root.input), defs };
}

// A DAX query's parse tree (parser.js) -> nodes.
export function fromAst(ast) {
  const conv = x => {
    const kids = [];
    let glyph = '•', kind = x.k, detail = '', k = 'other';
    switch (x.k) {
      case 'call': glyph = 'ƒ'; kind = x.fn; k = 'call'; kids.push(...x.args); break;
      case 'col': glyph = '⌗'; kind = 'Name'; detail = `${x.table ? `'${x.table}'` : ''}[${x.name}]`; k = 'col'; break;
      case 'str': glyph = '“'; kind = 'Text'; detail = `"${x.v}"`; k = 'lit'; break;
      case 'num': glyph = '#'; kind = 'Number'; detail = String(x.v); k = 'lit'; break;
      case 'bin': glyph = x.op; kind = 'Operator'; k = 'op'; kids.push(x.l, x.r); break;
      case 'un': glyph = x.op; kind = 'Operator'; k = 'op'; kids.push(x.e ?? x.a); break;
      default:
        kind = x.k;
        for (const [f, v] of Object.entries(x)) {
          if (f === 'pos' || f === 'k') continue;
          if (v && typeof v === 'object' && v.k) kids.push(v);
          else if (Array.isArray(v)) kids.push(...v.filter(y => y && typeof y === 'object' && y.k));
          else if (typeof v === 'string' || typeof v === 'number') detail ||= String(v);
        }
    }
    if (x.k === 'col' && !x.table) { glyph = '▮'; kind = 'Measure'; detail = `[${x.name}]`; k = 'measure'; }
    return { k, glyph, kind, detail, outer: [], sub: false, shared: null, kids: kids.filter(Boolean).map(conv) };
  };
  const evals = (ast.evaluates ?? []).map(e => ({ k: 'eval', glyph: '▶', kind: 'EVALUATE', detail: '', outer: [], sub: false, shared: null,
    kids: [conv(e.e)] }));
  const defs = (ast.defines ?? []).map(d => ({ k: 'def', glyph: '≔', kind: `DEFINE ${d.kind ?? ''}`.trim(), detail: d.name ?? '', outer: [], sub: false, shared: null,
    kids: d.expr ? [conv(d.expr)] : d.e ? [conv(d.e)] : [] }));
  const root = { k: 'query', glyph: '⌘', kind: 'Query', detail: '', outer: [], sub: false, shared: null, kids: [...defs, ...evals] };
  return { root: evals.length === 1 && !defs.length ? evals[0] : root, defs: [] };
}

export function count({ root, defs }) {
  const c = n => 1 + n.kids.reduce((s, k) => s + c(k), 0);
  return c(root) + defs.reduce((s, d) => s + c(d.root), 0);
}
const sig = n => `${n.glyph} ${n.kind} ${n.detail}`;
export function signatures({ root, defs }) {
  const m = new Map();
  const walk = n => { m.set(sig(n), (m.get(sig(n)) ?? 0) + 1); n.kids.forEach(walk); };
  walk(root); defs.forEach(d => walk(d.root));
  return m;
}

// ---------------------------------------------------------------- layout and drawing
const FAMILY = { scan: 'scan', values: 'scan', shared: 'scan', series: 'scan', col: 'scan', lit: 'scan',
  select: 'rel', project: 'rel', output: 'rel', distinct: 'rel', op: 'rel',
  aggregate: 'agg', window: 'agg', call: 'agg', measure: 'agg',
  join: 'join', cross: 'join', union: 'join',
  apply: 'corr', sort: 'sort', eval: 'sort', query: 'sort', def: 'sort' };
let ctx2d;
const measure = (text, font) => { ctx2d ??= document.createElement('canvas').getContext('2d'); ctx2d.font = font; return ctx2d.measureText(text).width; };
const HEAD_FONT = '650 12.5px system-ui, -apple-system, "Segoe UI", sans-serif';
const DETAIL_FONT = '11px ui-monospace, "Cascadia Mono", Consolas, monospace';
const MAXW = 250, H = 46;
const clip = (text, w) => {
  if (measure(text, DETAIL_FONT) <= w) return text;
  let lo = 0, hi = text.length;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (measure(`${text.slice(0, m)}…`, DETAIL_FONT) <= w) lo = m; else hi = m - 1; }
  return `${text.slice(0, lo)}…`;
};
const el = (tag, attrs = {}, text) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  return e;
};

// Draws `g` (fromPlan's, fromSubstrait's or fromAst's) into `host`; `other`: a plan's signatures to
// mark what this one alone has; `morph`: the graph drawn before in `host` turns into this one (an
// operator both have moves to its new place, one this lacks fades out, one it adds fades in), the
// view kept. Returns { fit }.
// `whole`: fit the whole graph, however small (a replay shows its shape).
export async function draw(host, g, { other = null, morph = false, whole: wholeFit = false } = {}) {
  const before = morph ? host.__pg : null;
  const ELK = await loadElk();
  const nodes = [], edges = [], info = new Map();
  let id = 0;
  const otherLeft = other ? new Map(other) : null;
  // Binders: the operator that gives the outer row (an apply's right side, an EXISTS' holder).
  const add = (n, binders, parentId, viaSub) => {
    const nid = `n${id++}`;
    const textW = Math.max(measure(`${n.glyph}  ${n.kind}`, HEAD_FONT), n.detail ? Math.min(measure(n.detail, DETAIL_FONT), MAXW - 24) : 0);
    const w = Math.max(96, Math.min(MAXW, textW + 30));
    let fresh = false;
    if (otherLeft) {
      const s = sig(n), c = otherLeft.get(s) ?? 0;
      if (c > 0) otherLeft.set(s, c - 1); else fresh = true;
    }
    nodes.push({ id: nid, width: w, height: n.detail ? H : 32 });
    info.set(nid, { n, w, fresh });
    if (parentId) edges.push({ id: `e${edges.length}`, sources: [nid], targets: [parentId], cls: viaSub ? 'sub' : 'flow' });
    if (n.outer.length && binders.length) {
      const b = binders[binders.length - 1];
      // Laid out as data flows (up, to the binder); drawn with its arrow at the reader: the outer
      // row's value comes down to it.
      edges.push({ id: `e${edges.length}`, sources: [nid], targets: [b], cls: 'corr', label: `outer: ${n.outer.join(', ')}` });
    }
    n.kids.forEach((kid, i) => {
      const binds = (n.k === 'apply' && i === 1) || kid.sub;
      add(kid, binds ? [...binders, nid] : binders, nid, kid.sub);
    });
    if (n.shared) shared.push([n.shared, nid]);
    return nid;
  };
  const shared = [];
  add(g.root, [], null, false);
  const defRoots = new Map(g.defs.map(d => [d.name, add(d.root, [], null, false)]));
  for (const [name, nid] of shared) if (defRoots.has(name)) edges.push({ id: `e${edges.length}`, sources: [defRoots.get(name)], targets: [nid], cls: 'def' });
  for (const e of edges) if (e.label) e.labels = [{ text: e.label, width: measure(e.label, DETAIL_FONT) + 8, height: 14 }];

  const graph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered', 'elk.direction': 'UP', 'elk.edgeRouting': 'ORTHOGONAL',
      'elk.layered.spacing.nodeNodeBetweenLayers': '34', 'elk.spacing.nodeNode': '18', 'elk.spacing.edgeNode': '14',
      'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF', 'elk.layered.crossingMinimization.semiInteractive': 'false',
      'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES', 'elk.edgeLabels.inline': 'true',
    },
    children: nodes,
    edges: edges.map(({ id: eid, sources, targets, labels }) => ({ id: eid, sources, targets, labels })),
  };
  const out = await ELK.layout(graph);

  const svg = el('svg', { class: 'pgx', role: 'img' });
  const defsEl = el('defs');
  for (const [mid, cls] of [['ah', 'flow'], ['ahc', 'corr'], ['ahs', 'sub']]) {
    const m = el('marker', { id: `${mid}-${host.id}`, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' });
    m.append(el('path', { d: 'M0 0L10 5L0 10z', class: `mk ${cls}` }));
    defsEl.append(m);
  }
  svg.append(defsEl);
  const vp = el('g', { class: 'vp' });
  svg.append(vp);
  const H0 = out.height;
  const ghostLayer = el('g'), edgeLayer = el('g', before ? { class: 'late' } : {}), nodeLayer = el('g'), labelLayer = el('g', before ? { class: 'late' } : {});
  vp.append(ghostLayer, edgeLayer, nodeLayer, labelLayer);
  // What the graph before had, by signature: its cards, where they were.
  const old = new Map();
  for (const o of before?.cards ?? []) { if (!old.has(o.sig)) old.set(o.sig, []); old.get(o.sig).push(o); }
  const cards = [];
  const byId = new Map(edges.map(e => [e.id, e]));
  for (const e of out.edges ?? []) {
    const meta = byId.get(e.id);
    for (const s of e.sections ?? []) {
      const pts = [s.startPoint, ...(s.bendPoints ?? []), s.endPoint];
      const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
      const mk = meta.cls === 'corr' ? 'ahc' : meta.cls === 'sub' ? 'ahs' : 'ah';
      const p = el('path', { d, class: `edge ${meta.cls}`, [meta.cls === 'corr' ? 'marker-start' : 'marker-end']: `url(#${mk}-${host.id})` });
      p.style.setProperty('--d', `${(1 - pts[0].y / (H0 || 1)) * 0.9 + 0.3}s`);
      edgeLayer.append(p);
    }
    for (const l of e.labels ?? []) {
      const t = el('text', { x: l.x + 4, y: l.y + 11, class: 'elabel' }, l.text);
      labelLayer.append(t);
    }
  }
  for (const n of out.children) {
    const { n: node, w, fresh } = info.get(n.id);
    const fam = FAMILY[node.k] ?? 'other';
    const key = sig(node), was = old.get(key)?.shift();
    const g2 = el('g', { class: `nd f-${fam}${fresh ? ' fresh' : ''}${node.outer.length ? ' reads-outer' : ''}${before ? (was ? ' kept' : ' born') : ''}` });
    g2.style.transform = `translate(${(was ?? n).x}px,${(was ?? n).y}px)`;
    if (was) requestAnimationFrame(() => requestAnimationFrame(() => { g2.style.transform = `translate(${n.x}px,${n.y}px)`; }));
    cards.push({ sig: key, x: n.x, y: n.y, el: g2 });
    g2.style.setProperty('--d', `${(1 - n.y / (H0 || 1)) * 0.9}s`);
    g2.append(el('title', {}, `${node.glyph} ${node.kind}${node.detail ? `\n${node.detail}` : ''}`));
    g2.append(el('rect', { width: w, height: n.height, rx: 8, class: 'box' }));
    g2.append(el('rect', { width: 4, height: n.height - 12, x: 0, y: 6, rx: 2, class: 'bar' }));
    const head = el('text', { x: 12, y: 19, class: 'hd' });
    head.append(el('tspan', { class: 'gl' }, node.glyph), el('tspan', { dx: 6 }, node.kind));
    g2.append(head);
    if (node.detail) g2.append(el('text', { x: 12, y: 36, class: 'dt' }, clip(node.detail, w - 20)));
    nodeLayer.append(g2);
  }
  // The operators this graph no longer has, fading where they were.
  for (const list of old.values()) for (const o of list) {
    const ghost = o.el.cloneNode(true);
    ghost.setAttribute('class', `${o.el.getAttribute('class').replace(/ (kept|born)/g, '')} dying`);
    ghost.style.transform = `translate(${o.x}px,${o.y}px)`;
    ghostLayer.append(ghost);
  }
  host.replaceChildren(svg);

  // Pan and zoom: the viewport's transform (a morph keeps the one before).
  let { s, tx, ty } = before?.view ?? { s: 1, tx: 0, ty: 0 };
  const apply = () => { vp.style.transform = `translate(${tx}px,${ty}px) scale(${s})`; };
  // Fit: the whole graph, unless its text would be too small to read; then the top of it (the
  // query's output), centred on the root, the rest a drag away.
  const top = out.children.find(c => c.id === 'n0');
  const fit = () => {
    const W = host.clientWidth || 800, Hh = host.clientHeight || 500;
    const whole = Math.min(1.15, (W - 24) / (out.width || 1), (Hh - 24) / (out.height || 1));
    s = wholeFit ? whole : Math.max(whole, 0.72);
    if (s === whole) { tx = (W - out.width * s) / 2; ty = (Hh - out.height * s) / 2; } else {
      const cx = top.x + top.width / 2;
      tx = Math.min(12, Math.max(W - 12 - out.width * s, W / 2 - cx * s));
      ty = 12 - top.y * s;
    }
    apply();
  };
  svg.addEventListener('wheel', e => {
    e.preventDefault();
    const r = svg.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    const f = Math.exp(-e.deltaY * 0.0015), ns = Math.max(0.1, Math.min(4, s * f));
    tx = mx - (mx - tx) * (ns / s); ty = my - (my - ty) * (ns / s); s = ns; apply();
  }, { passive: false });
  let drag = null;
  svg.addEventListener('pointerdown', e => { drag = { x: e.clientX - tx, y: e.clientY - ty }; svg.setPointerCapture(e.pointerId); svg.classList.add('grab'); });
  svg.addEventListener('pointermove', e => { if (drag) { tx = e.clientX - drag.x; ty = e.clientY - drag.y; apply(); } });
  svg.addEventListener('pointerup', () => { drag = null; svg.classList.remove('grab'); });
  svg.addEventListener('dblclick', fit);
  if (before) {
    // From the view before to this graph's whole: the viewport glides as the cards move.
    apply();
    if (wholeFit) requestAnimationFrame(() => requestAnimationFrame(() => { vp.classList.add('glide'); fit(); setTimeout(() => vp.classList.remove('glide'), 900); }));
  } else fit();
  host.__pg = { cards, get view() { return { s, tx, ty }; } };
  return { fit, width: out.width, height: out.height };
}
