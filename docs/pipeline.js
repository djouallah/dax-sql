// "How it compiles": one query through the compiler, each stage drawn from what the compiler
// itself returns for it, in this tab. The rail is the pipeline (src/index.js); the pane, the stage.
import { parseQuery } from './src/parser.js';
import { planTree } from './src/explain.js';
import { tracePasses } from './src/check.js';
import { fromPlan, fromSubstrait, fromAst, count, signatures, draw, loadElk } from './plangraph.js';

// The passes of each branch are the compiler's own (src/index.js), read as they run (tracePasses).
const PASSES = b => (st.data.trace[b] ?? []).slice(1).map(x => x.name);
const DIALECTS = [['duckdb', 'DuckDB', 'correlated'], ['tsql', 'T-SQL', 'unnested'], ['polars', 'Polars', 'correlated'], ['datafusion', 'DataFusion', 'correlated']];

const CAPTION = {
  query: 'The question. A SQL query over the model is first written as DAX: every query, whatever its language, means what it means in DAX.',
  parse: 'The DAX parsed: functions, columns, measures and literals, as a tree.',
  lowered: 'Filter context, measures, relationships and DAX’s blanks turned into relational operators. DAX’s own functions are still in it: no engine could run this yet.',
  correlated: 'For DuckDB, Polars and DataFusion. The passes below simplify the plan; the applies stay (an orange arc: a value read from the row around it), and the engine unnests them itself.',
  unnested: 'For T-SQL: every apply unnested into joins and groupings, so the engine never runs a subquery once per row.',
  compare: 'One query, two plans. Glowing: what one plan has and the other does not. The applies of the correlated plan become joins and groupings in the unnested one.',
  substrait: 'The plan as Substrait, the open standard for query plans (its main branch). Each dialect’s SQL is written only from this plan read back: what Substrait cannot carry, no SQL gets.',
  sql: 'Each engine’s SQL, written from the plan read back from Substrait: T-SQL’s from the unnested plan, the others’ from the correlated one.',
};

const $ = (s, e = document) => e.querySelector(s);
let ctx = null, started = false;
// The fit of each graph shown (two, compared): run again when the pane changes size (full screen).
let fits = [];
const refit = () => requestAnimationFrame(() => fits.forEach(f => f()));
const st = { q: null, stage: 'correlated', branch: 'correlated', subView: 'graph', dialect: 'duckdb', data: null, token: 0 };

function attempt(f) { try { return { v: f() }; } catch (e) { return { error: { code: e.code ?? 'ERROR', message: e.message } }; } }

// Everything the rail and the pane need for a query, once.
function analyse(q) {
  const c = ctx.compiler();
  const isSql = /^\s*(?:--[^\n]*\n\s*)*(SELECT|WITH)\b/i.test(q);
  const dax = isSql ? attempt(() => c.sqlToDax(q).dax) : { v: q };
  const ast = dax.v ? attempt(() => fromAst(parseQuery(dax.v))) : dax;
  const plan = o => attempt(() => fromPlan(planTree(c.plan(q, o))));
  // The plan after each pass, as the passes run: { name, g, n (its operators), changed }.
  const traced = o => {
    const steps = [];
    tracePasses((name, p) => {
      if (name === 'as lowered') steps.length = 0;
      steps.push({ name, g: attempt(() => fromPlan(planTree(p))) });
    });
    try { c.plan(q, o); } catch { /* the plan's own error shows */ } finally { tracePasses(null); }
    const key = g => (g.v ? JSON.stringify([...signatures(g.v)].sort()) : '');
    steps.forEach((x, i) => { x.n = x.g.v ? count(x.g.v) : 0; x.changed = i === 0 || key(x.g) !== key(steps[i - 1].g); });
    return steps;
  };
  const trace = { correlated: traced({ correlated: true }), unnested: traced({ unnest: true }) };
  const lowered = plan({ optimize: false });
  const last = (b, o) => (trace[b].length ? trace[b].at(-1).g : plan(o));
  const correlated = last('correlated', { correlated: true }), unnested = last('unnested', { unnest: true });
  const sub = o => attempt(() => c.substrait(q, { ...o, duckdbExtensions: true }).plan);
  const substrait = { correlated: sub({ correlated: true }), unnested: sub({ unnest: true }) };
  const sql = Object.fromEntries(DIALECTS.map(([d]) => [d, attempt(() => ctx.compiler(d).compile(q).sql)]));
  return { isSql, dax, ast, lowered, correlated, unnested, substrait, sql, trace };
}

const n = x => x.toLocaleString('en-US');
const kb = o => `${(JSON.stringify(o).length / 1024).toFixed(1)} KB`;
const relCount = p => { let k = 0; const w = x => { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) { x.forEach(w); return; } const ks = Object.keys(x); if (ks.length === 1 && /^(read|filter|project|aggregate|join|cross|lateralJoin|set|sort|fetch|consistentPartitionWindow|reference|extensionSingle|extensionMulti|extensionLeaf)$/.test(ks[0])) k++; Object.values(x).forEach(w); }; w(p); return k; };
const ops = r => (r.v ? `${n(count(r.v))} operators` : 'error');

function rail() {
  const d = st.data;
  const node = (stage, title, small, extra = '') => `<button type="button" class="rn${st.stage === stage ? ' on' : ''}${extra}" data-s="${stage}"><b>${title}</b><small>${small}</small></button>`;
  const arrow = '<span class="ra" aria-hidden="true"></span>';
  const chips = b => `<span class="rp" title="${PASSES(b).join(' → ')}">${PASSES(b).length} passes</span>`;
  const subSmall = b => (d.substrait[b].v ? `${relCount(d.substrait[b].v)} relations · ${kb(d.substrait[b].v)}` : 'error');
  const sqlBtn = (dk, label) => `<button type="button" class="rd${st.stage === 'sql' && st.dialect === dk ? ' on' : ''}" data-s="sql" data-d="${dk}">${label}<small>${d.sql[dk].v ? `${n(ctx.formatSql(d.sql[dk].v).split('\n').length)} lines` : `<span title="${ctx.esc(d.sql[dk].error.message)}">error</span>`}</small></button>`;
  const branch = b => `<div class="rb rb-${b}">${chips(b)}${arrow}
      ${node(b, b === 'correlated' ? 'Correlated plan' : 'Unnested plan', ops(d[b]), ' big')}${arrow}
      ${node(`substrait-${b}`, 'Substrait <i class="loop" title="read back">⟲</i>', subSmall(b), st.stage === 'substrait' && st.branch === b ? ' on' : '')}${arrow}
      <div class="rds">${DIALECTS.filter(x => x[2] === b).map(([dk, label]) => sqlBtn(dk, label)).join('')}</div></div>`;
  $('#how-rail').innerHTML = `
    ${node('query', d.isSql ? 'SQL → DAX' : 'DAX', d.isSql ? 'written as DAX' : 'the query')}${arrow}
    ${node('parse', 'Parse', d.ast.v ? `${n(count(d.ast.v))} nodes` : 'error')}${arrow}
    ${node('lowered', 'Lowered plan', d.lowered.v ? `${ops(d.lowered)} · before the passes` : 'error', ' big')}
    <span class="rfork" aria-hidden="true"></span>
    <div class="rbs">${branch('correlated')}${branch('unnested')}</div>`;
  $('#how-cmp').classList.toggle('on', st.stage === 'compare');
}

async function pane() {
  const d = st.data, my = ++st.token;
  const head = $('#how-h'), cap = $('#how-cap'), tools = $('#how-tools'), body = $('#how-body');
  const stage = st.stage;
  cap.textContent = CAPTION[stage];
  tools.innerHTML = '';
  fits = [];
  body.classList.remove('withstrip');
  st.playing = null;
  const err = r => ctx.errBlock(r.error);
  const graphBox = (cls = '') => `<div class="gbox ${cls}"><div class="gh" id="how-g${cls ? `-${cls}` : ''}"><p class="sub"><span class="spin"></span> Laying out the graph…</p></div></div>`;
  const fitBtn = '<button class="btn" type="button" id="how-fit">Fit</button>';
  const legend = '<span class="lg"><i class="f-scan"></i>rows<i class="f-rel"></i>filter · project<i class="f-agg"></i>aggregate<i class="f-join"></i>join · union<i class="f-corr"></i>apply · outer row</span>';
  const drawInto = async (id, g, opts) => {
    try {
      const r = await draw($(`#${id}`), g, opts);
      if (my !== st.token) return null;
      fits.push(r.fit);
      return r;
    } catch (e) {
      if (my === st.token) $(`#${id}`).innerHTML = ctx.errBlock({ code: 'Graph', message: String(e.message ?? e) });
      return null;
    }
  };
  if (stage === 'query') {
    head.textContent = d.isSql ? 'The query, and the DAX it is written as' : 'The query';
    body.innerHTML = `<div class="qcols">${d.isSql ? `<div><h4>SQL over the model</h4>${ctx.sqlBlock(st.q)}</div>` : ''}<div><h4>DAX</h4>${d.dax.v ? ctx.daxBlock(d.dax.v) : err(d.dax)}</div></div>`;
    return;
  }
  if (stage === 'sql') {
    const name = DIALECTS.find(x => x[0] === st.dialect)[1], from = DIALECTS.find(x => x[0] === st.dialect)[2];
    head.textContent = `${name} SQL, from the ${from} plan`;
    tools.innerHTML = `<div class="subtabs" id="how-dl">${DIALECTS.map(([dk, label]) => `<button type="button" data-d="${dk}" aria-selected="${dk === st.dialect}">${label}</button>`).join('')}</div>`;
    const r = d.sql[st.dialect];
    body.innerHTML = r.v ? `<div class="codefill">${ctx.sqlBlock(r.v)}</div>` : err(r);
    return;
  }
  if (stage === 'substrait') {
    const r = d.substrait[st.branch];
    head.textContent = `Substrait, the ${st.branch} plan`;
    tools.innerHTML = `<div class="subtabs" id="how-sv"><button type="button" data-v="graph" aria-selected="${st.subView === 'graph'}">Graph</button><button type="button" data-v="json" aria-selected="${st.subView === 'json'}">JSON</button></div>${st.subView === 'graph' ? fitBtn : ''}`;
    if (!r.v) { body.innerHTML = err(r); return; }
    if (st.subView === 'json') { body.innerHTML = `<div class="codefill">${ctx.jsonBlock(JSON.stringify(r.v, null, 2))}</div>`; return; }
    body.innerHTML = graphBox();
    const g = await drawInto('how-g', fromSubstrait(r.v));
    if (g) $('#how-fit').onclick = g.fit;
    return;
  }
  if (stage === 'compare') {
    head.textContent = `Correlated (DuckDB, Polars, DataFusion), ${ops(d.correlated)} · unnested (T-SQL), ${ops(d.unnested)}`;
    tools.innerHTML = legend;
    if (!d.correlated.v || !d.unnested.v) { body.innerHTML = err(d.correlated.v ? d.unnested : d.correlated); return; }
    body.innerHTML = `<div class="gpair">${graphBox('l')}${graphBox('r')}</div>`;
    const [a, b] = [d.correlated.v, d.unnested.v];
    await Promise.all([drawInto('how-g-l', a, { other: signatures(b) }), drawInto('how-g-r', b, { other: signatures(a) })]);
    return;
  }
  const r = stage === 'parse' ? d.ast : d[stage];
  head.textContent = { parse: 'The parse tree', lowered: 'The lowered plan, before the passes', correlated: 'The correlated plan', unnested: 'The unnested plan' }[stage] + (r.v ? ` · ${stage === 'parse' ? `${n(count(r.v))} nodes` : ops(r)}` : '');
  if (stage === 'correlated' || stage === 'unnested') { await passes(stage, my, head, tools, body, legend, fitBtn, graphBox, err); return; }
  tools.innerHTML = `${stage === 'lowered' ? legend : ''}${fitBtn}`;
  if (!r.v) { body.innerHTML = err(r); return; }
  body.innerHTML = graphBox();
  const g = await drawInto('how-g', r.v);
  if (g) $('#how-fit').onclick = g.fit;
}

// A branch's plan, pass after pass: a strip of the passes (each with what it did to the operator
// count), and ▶, which replays them, the graph turning from one plan into the next.
async function passes(b, my, head, tools, body, legend, fitBtn, graphBox, err) {
  const steps = st.data.trace[b];
  if (!steps.length || !steps.at(-1).g.v) { tools.innerHTML = legend; body.innerHTML = err(st.data[b]); return; }
  const name = b === 'correlated' ? 'The correlated plan' : 'The unnested plan';
  const strip = steps.map((x, i) => {
    const delta = i ? x.n - steps[i - 1].n : 0;
    return `<button type="button" class="ps${x.changed ? '' : ' same'}${x.name === 'unnest' ? ' hot' : ''}" data-step="${i}" title="${i ? (x.changed ? `${x.name}: ${x.n} operators` : `${x.name}: no change to this query`) : 'the lowered plan'}">${i ? x.name : 'lowered'}${delta ? `<sup>${delta > 0 ? '+' : '−'}${Math.abs(delta)}</sup>` : ''}</button>`;
  }).join('<span>›</span>');
  tools.innerHTML = `${legend}<button class="btn run" type="button" id="how-play">&#9654; Watch the passes</button>${fitBtn}`;
  body.innerHTML = `<div class="pstrip" id="how-ps">${strip}</div>${graphBox()}`;
  body.classList.add('withstrip');
  const host = $('#how-g');
  let fit = null;
  const show = async (i, morph) => {
    st.step = i;
    const x = steps[i];
    for (const c of body.querySelectorAll('.ps')) {
      const k = Number(c.dataset.step);
      c.classList.toggle('on', k === i); c.classList.toggle('done', k < i);
    }
    head.textContent = i === steps.length - 1 ? `${name} · ${n(x.n)} operators`
      : i === 0 ? `${name}: the lowered plan, before the passes · ${n(x.n)} operators`
        : `${name}: after ${x.name}, pass ${i} of ${steps.length - 1} · ${n(x.n)} operators`;
    if (!x.g.v) { host.innerHTML = err(x.g); return; }
    try { const r = await draw(host, x.g.v, { morph, whole: Boolean(st.playing) }); if (r) { fit = r.fit; fits = [r.fit]; } } catch (e) { host.innerHTML = ctx.errBlock({ code: 'Graph', message: String(e.message ?? e) }); }
  };
  await show(steps.length - 1, false);
  if (my !== st.token) return;
  $('#how-fit').onclick = () => fit?.();
  if (st.autoplay) { st.autoplay = false; setTimeout(() => { if (my === st.token) play(); }, 600); }
  body.querySelector('#how-ps').onclick = e => {
    const c = e.target.closest('.ps');
    if (c) { st.playing = null; show(Number(c.dataset.step), true); }
  };
  const play = async () => {
    const run = {};
    st.playing = run;
    const btn = $('#how-play');
    btn.textContent = '■ Stop';
    btn.onclick = () => { st.playing = null; };
    await show(0, false);
    fit?.();
    for (let i = 1; i < steps.length; i++) {
      await new Promise(r => setTimeout(r, steps[i - 1].changed || i === 1 ? 1700 : 350));
      if (st.playing !== run || my !== st.token) break;
      await show(i, true);
    }
    if (my === st.token) {
      btn.innerHTML = '&#9654; Watch the passes';
      btn.onclick = play;
    }
    if (st.playing === run) st.playing = null;
    const done = st.onReplay;
    st.onReplay = null;
    done?.();
  };
  $('#how-play').onclick = play;
}

function select(q) {
  st.q = q;
  st.data = analyse(q);
  rail();
  const shown = pane();
  // The rail lights up, stage after stage.
  const nodes = [...document.querySelectorAll('#how-rail .rn, #how-rail .rd, #how-rail .rp')];
  nodes.forEach((x, i) => { x.style.setProperty('--i', i); x.classList.remove('pulse'); void x.getBoundingClientRect(); x.classList.add('pulse'); });
  return shown;
}

// The tour: a simple aggregate, then a measure that changes the filter through the whole pipeline,
// passes and all. It stops at the first click or key (run.stopped).
const TOUR = [
  { card: 'A simple aggregate', q: 'Sales by year', steps: [['query', 3000], ['parse', 3000], ['lowered', 3500], ['correlated', 3000], ['sql', 3500, { dialect: 'duckdb' }]] },
  { card: 'A measure that changes the filter: correlated, then unnested', q: 'Measures that change the filter',
    steps: [['query', 3500], ['parse', 3000], ['lowered', 3500], ['correlated', 3000], ['unnested', 2500, { replay: true }], ['compare', 5000],
      ['substrait', 3500, { branch: 'unnested', subView: 'graph' }], ...DIALECTS.map(([d]) => ['sql', 2500, { dialect: d }])] },
];

async function tour(run) {
  const pick = $('#how-ex'), card = $('#how-card');
  const wait = ms => new Promise(r => { const t = setTimeout(r, ms); run.wake = () => { clearTimeout(t); r(); }; });
  for (const part of TOUR) {
    if (run.stopped) return;
    const k = ctx.examples.findIndex(([name]) => name === part.q);
    if (k < 0) continue;
    pick.value = String(k);
    card.textContent = part.card; card.classList.add('on');
    st.stage = part.steps[0][0];
    await select(ctx.examples[k][1]);
    await wait(2200);
    card.classList.remove('on');
    for (const [i, [stage, ms, extra = {}]] of part.steps.entries()) {
      if (run.stopped) return;
      const { replay, ...rest } = extra;
      Object.assign(st, rest, { stage });
      let replayed = null;
      if (replay) { st.autoplay = true; replayed = new Promise(r => { st.onReplay = r; run.wake = r; }); }
      rail();
      if (i) await pane(); // the first stage, select() has drawn
      if (replayed && st.autoplay) { st.autoplay = false; st.onReplay = null; replayed = null; } // no plan to replay
      if (replayed) await replayed;
      await wait(ms);
    }
  }
}

// Record: the tab shared, cut to the animation (Chrome, Edge: Region Capture), the tour played,
// and the video downloaded: MP4 where the browser writes it (Chrome, Edge, Safari), else WebM.
async function record() {
  let stream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, cursor: 'never' }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include' });
  } catch { return; }
  const [track] = stream.getVideoTracks();
  const how = $('#how');
  try {
    if (window.CropTarget && track.cropTo) await track.cropTo(await CropTarget.fromElement(document.fullscreenElement ?? how));
  } catch { /* another tab or window shared: recorded whole */ }
  // Recorded through a 1920×1080 canvas, the capture fitted in it: the crop's own size (the pane
  // times the screen's scale, 2400×1592 say) makes Chrome's hardware H.264 write broken frames.
  const video = Object.assign(document.createElement('video'), { srcObject: stream, muted: true, playsInline: true });
  await video.play();
  const canvas = Object.assign(document.createElement('canvas'), { width: 1920, height: 1080 });
  const g = canvas.getContext('2d');
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--page').trim() || '#08090c';
  let painting = true;
  const paint = () => {
    if (!painting) return;
    const vw = video.videoWidth, vh = video.videoHeight;
    if (vw && vh) {
      const s = Math.min(1920 / vw, 1080 / vh), w = vw * s, h = vh * s;
      g.fillStyle = bg; g.fillRect(0, 0, 1920, 1080);
      g.drawImage(video, (1920 - w) / 2, (1080 - h) / 2, w, h);
    }
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(paint); else requestAnimationFrame(paint);
  };
  paint();
  const out = canvas.captureStream(30);
  const type = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)) ?? '';
  const rec = new MediaRecorder(out, { mimeType: type, videoBitsPerSecond: 8_000_000, videoKeyFrameIntervalDuration: 2000 });
  const chunks = [];
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  const run = { stopped: false, wake: null };
  const stop = () => { if (run.stopped) return; run.stopped = true; run.wake?.(); };
  const onKey = e => { if (e.key !== 'F' && e.key !== 'f') stop(); };
  track.addEventListener('ended', stop);
  how.classList.add('recording');
  await new Promise(r => setTimeout(r, 600));
  how.addEventListener('pointerdown', stop, true);
  document.addEventListener('keydown', onKey, true);
  const finished = new Promise(r => { rec.onstop = r; });
  rec.start(1000);
  try { await tour(run); } finally {
    await new Promise(r => setTimeout(r, 400));
    rec.stop();
    await finished;
    painting = false;
    out.getTracks().forEach(t => t.stop());
    stream.getTracks().forEach(t => t.stop());
    how.removeEventListener('pointerdown', stop, true);
    document.removeEventListener('keydown', onKey, true);
    how.classList.remove('recording');
    $('#how-card').classList.remove('on');
    st.onReplay = null;
    const blob = new Blob(chunks, { type: rec.mimeType || type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `dax-sql-how-it-compiles.${/mp4/.test(blob.type) ? 'mp4' : 'webm'}`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  }
}

export function showHow(c) {
  ctx = c;
  loadElk().catch(() => {});
  if (started) { pane(); return; }
  started = true;
  const pick = $('#how-ex');
  const examples = ctx.examples;
  pick.innerHTML = examples.map(([name], k) => `<option value="${k}">${ctx.esc(name)}</option>`).join('');
  const first = examples.findIndex(([name]) => name === 'Measures that change the filter');
  pick.value = String(first < 0 ? 0 : first);
  pick.addEventListener('change', () => select(examples[Number(pick.value)][1]));
  $('#how-open').addEventListener('click', () => ctx.toPlayground(st.q));
  // Full screen: the pane alone, the graph given the whole screen (F).
  const pane0 = document.querySelector('#how .howpane');
  const fullScreen = () => (document.fullscreenElement ? document.exitFullscreen() : pane0.requestFullscreen?.());
  $('#how-fs').addEventListener('click', fullScreen);
  document.addEventListener('fullscreenchange', () => {
    $('#how-fs').innerHTML = document.fullscreenElement ? '&#x2715; Exit full screen' : '&#x26F6; Full screen';
    refit();
  });
  document.addEventListener('keydown', e => {
    if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey && (location.hash || '#how') === '#how'
      && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) { e.preventDefault(); fullScreen(); }
  });
  $('#how-cmp').addEventListener('click', () => { st.stage = 'compare'; rail(); pane(); });
  // The unnested branch is where the passes change the most: the applies taken apart, then folded.
  $('#how-watch').addEventListener('click', () => { st.stage = 'unnested'; st.autoplay = true; rail(); pane(); });
  if (navigator.mediaDevices?.getDisplayMedia && window.MediaRecorder) $('#how-rec').addEventListener('click', record);
  else $('#how-rec').hidden = true;
  $('#how-rail').addEventListener('click', e => {
    const b = e.target.closest('button[data-s]');
    if (!b) return;
    let s = b.dataset.s;
    if (s.startsWith('substrait-')) { st.branch = s.slice(10); s = 'substrait'; }
    if (s === 'sql') st.dialect = b.dataset.d;
    st.stage = s;
    rail(); pane();
  });
  $('#how-tools').addEventListener('click', e => {
    const d = e.target.closest('button[data-d]'), v = e.target.closest('button[data-v]');
    if (d) { st.dialect = d.dataset.d; rail(); pane(); }
    if (v) { st.subView = v.dataset.v; pane(); }
  });
  select(examples[Number(pick.value)][1]);
}
