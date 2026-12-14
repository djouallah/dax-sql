// The site: views, theme, and every live example. The compiler is the one on main, served next
// to this page (src/, formats/), over the Contoso V2 semantic model (contoso-v2.js).
import { createCompiler } from './src/index.js';
import { tmslToModel } from './formats/tmsl.js';
import { tmslToOssie } from './formats/ossie.js';
import { sqlToWide } from './formats/ossie-wide.js';
import { bim, setup } from './contoso-v2.js';
import * as ex from './examples.js';
import { formatSql, highlightDax, arrowRows, cell } from './code.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plural = (n, w) => `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`;

// Lightweight deterministic YAML formatter for Apache Ossie documents (zero dependencies).
function toYaml(val, indent = 0) {
  const pad = '  '.repeat(indent);
  const scalar = v => {
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'boolean' || typeof v === 'number') return String(v);
    const s = String(v);
    if (s.includes('\n')) return `|\n${s.split('\n').map(l => `${pad}  ${l}`).join('\n')}`;
    if (!s || /^[\s#\-?:,\[\]{}&*!|>'"%@`]|[:#]\s|\s$|^(true|false|null|yes|no|on|off|~|[-+]?\d+(\.\d+)?)$/i.test(s)) {
      return JSON.stringify(s);
    }
    return s;
  };
  if (val === null || val === undefined || typeof val !== 'object') return scalar(val);
  if (Array.isArray(val)) {
    if (!val.length) return '[]';
    return val.map(item => {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const entries = Object.entries(item).filter(([, v]) => v !== undefined);
        if (!entries.length) return `${pad}- {}`;
        const [fk, fv] = entries[0];
        const first = (fv && typeof fv === 'object' && (!Array.isArray(fv) || fv.length))
          ? `${pad}- ${fk}:\n${toYaml(fv, indent + 2)}`
          : `${pad}- ${fk}: ${scalar(fv)}`;
        const rest = entries.slice(1).map(([k, v]) => (v && typeof v === 'object' && (!Array.isArray(v) || v.length))
          ? `${pad}  ${k}:\n${toYaml(v, indent + 2)}`
          : `${pad}  ${k}: ${scalar(v)}`);
        return [first, ...rest].join('\n');
      }
      return `${pad}- ${toYaml(item, indent + 1).trimStart()}`;
    }).join('\n');
  }
  const entries = Object.entries(val).filter(([, v]) => v !== undefined);
  if (!entries.length) return '{}';
  return entries.map(([k, v]) => (v && typeof v === 'object' && (!Array.isArray(v) || v.length))
    ? `${pad}${k}:\n${toYaml(v, indent + 1)}`
    : `${pad}${k}: ${scalar(v)}`).join('\n');
}

// Structured human-readable view of any TMSL model (tables, columns, relationships, measures, calc groups, roles).
function renderModelDetails(rawBim, { onInsert = false } = {}) {
  const m = rawBim.model ?? rawBim;
  const tables = m.tables ?? [];
  const rels = m.relationships ?? [];
  const roles = m.roles ?? [];
  const exprText = e => (Array.isArray(e) ? e.join('\n') : String(e ?? ''));
  const measures = tables.flatMap(t => (t.measures ?? []).map(ms => ({ table: t.name, name: ms.name, expr: exprText(ms.expression), fmt: ms.formatString ?? '' })));
  const calcGroups = tables.filter(t => t.calculationGroup);
  const tblHtml = `<div class="sm-sec"><h4>Tables &amp; Columns (${tables.length})</h4><div class="tw"><table class="sm-tbl"><thead><tr><th>Table</th><th>Columns</th></tr></thead><tbody>${tables.map(t => {
    const cols = (t.columns ?? []).filter(c => !(t.calculationGroup && c.name === 'Ordinal'));
    const kind = t.calculationGroup ? ' <span class="sm-pill">calc group</span>' : t.partitions?.[0]?.source?.type === 'calculated' ? ' <span class="sm-pill">calculated</span>' : '';
    return `<tr><td><b>${esc(t.name)}</b>${kind}</td><td>${cols.map(c => `<span class="colchip"><b>${esc(c.name)}</b> ${esc(c.dataType ?? '')}${c.type === 'calculated' ? ' (calc)' : ''}</span>`).join('')}</td></tr>`;
  }).join('')}</tbody></table></div></div>`;
  const relHtml = rels.length ? `<div class="sm-sec"><h4>Relationships (${rels.length})</h4><div class="tw"><table class="sm-tbl"><thead><tr><th>From</th><th></th><th>To</th><th>Options</th></tr></thead><tbody>${rels.map(r => {
    const fc = r.fromCardinality === 'one' ? '1' : '*', tc = r.toCardinality === 'many' ? '*' : '1';
    const flags = [
      r.isActive === false ? '<span class="sm-pill off">inactive (USERELATIONSHIP)</span>' : '<span class="sm-pill">active</span>',
      r.crossFilteringBehavior === 'bothDirections' ? '<span class="sm-pill">both-way</span>' : '',
      r.relyOnReferentialIntegrity ? '<span class="sm-pill">RI</span>' : '',
    ].filter(Boolean).join(' ');
    return `<tr><td><code>${esc(r.fromTable)}[${esc(r.fromColumn)}]</code></td><td><code>${fc} → ${tc}</code></td><td><code>${esc(r.toTable)}[${esc(r.toColumn)}]</code></td><td>${flags}</td></tr>`;
  }).join('')}</tbody></table></div></div>` : '';
  const msHtml = measures.length ? `<div class="sm-sec"><h4>Measures (${measures.length})</h4><div class="tw"><table class="sm-tbl"><thead><tr><th>Measure</th><th>Table</th><th>DAX Expression</th>${onInsert ? '<th></th>' : ''}</tr></thead><tbody>${measures.map(ms =>
    `<tr><td><code>[${esc(ms.name)}]</code></td><td><small>${esc(ms.table)}</small></td><td class="expr">${highlightDax(ms.expr)}</td>${onInsert ? `<td><button type="button" class="btn ins-go" data-t="${esc(`[${ms.name}]`)}">Use</button></td>` : ''}</tr>`
  ).join('')}</tbody></table></div></div>` : '';
  const cgHtml = calcGroups.length ? `<div class="sm-sec"><h4>Calculation Groups (${calcGroups.length})</h4><div class="tw"><table class="sm-tbl"><thead><tr><th>Group</th><th>Item</th><th>DAX Expression</th></tr></thead><tbody>${calcGroups.flatMap(t => (t.calculationGroup.calculationItems ?? []).map(it =>
    `<tr><td><b>${esc(t.name)}</b></td><td><code>${esc(it.name)}</code></td><td class="expr">${highlightDax(exprText(it.expression))}</td></tr>`
  )).join('')}</tbody></table></div></div>` : '';
  const roleHtml = roles.length ? `<div class="sm-sec"><h4>Row-Level Security Roles (${roles.length})</h4><div class="tw"><table class="sm-tbl"><thead><tr><th>Role</th><th>Table</th><th>Filter Expression</th></tr></thead><tbody>${roles.flatMap(r => (r.tablePermissions ?? []).map(tp =>
    `<tr><td><b>${esc(r.name)}</b></td><td><code>${esc(tp.name)}</code></td><td class="expr">${highlightDax(exprText(tp.filterExpression))}</td></tr>`
  )).join('')}</tbody></table></div></div>` : '';
  return `${msHtml}${relHtml}${tblHtml}${cgHtml}${roleHtml}`;
}

// ---------------------------------------------------------------- theme and views
const themeBtn = $('#theme');
const setThemeLabel = () => { themeBtn.textContent = document.documentElement.dataset.theme === 'dark' ? 'Light' : 'Dark'; };
setThemeLabel();
themeBtn.addEventListener('click', () => {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('theme', t); } catch { /* private window */ }
  setThemeLabel();
});

const views = $$('section.view');
const navLinks = $$('#nav a');
const ind = $('#nav .ind');
function moveInd() {
  const a = navLinks.find(l => l.getAttribute('aria-current') === 'page');
  if (!a) { ind.classList.add('off'); return; }
  ind.classList.remove('off');
  ind.style.width = `${a.offsetWidth}px`;
  ind.style.transform = `translateX(${a.offsetLeft - 4}px)`;
}
function show() {
  let id = (location.hash || '#play').slice(1);
  if (id === 'limits') id = 'limitations';
  const view = views.find(v => v.id === id) ?? views.find(v => v.id === 'play');
  for (const v of views) v.classList.toggle('on', v === view);
  for (const a of [...navLinks, ...$$('.toplinks a[href^="#"]')]) {
    if (a.getAttribute('href') === `#${view.id}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  moveInd();
  if (view.id === 'play') { loadEngine(); pgUpdate(); }
  if (view.id === 'engines') loadEngines();
  if (view.id === 'bugs') loadBugs();
  if (view.id === 'how') showHow();
}

$('#hero-model')?.addEventListener('click', e => { e.preventDefault(); pgTab('model'); });
$('#hero-query')?.addEventListener('click', e => { e.preventDefault(); pgTab('query'); pgIn.focus(); });

// Populate live conformance badge in the hero strip without blocking initial render.
fetch('results.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => {
  const dk = j?.engines?.find(e => e.engine === 'DuckDB');
  const el = $('#hero-badge');
  if (dk && el) el.textContent = `${dk.match.toLocaleString('en-US')}/${(dk.queries ?? dk.match + dk.notMatch).toLocaleString('en-US')} match ↗`;
}).catch(() => {});

// Collapsible Contoso V2 semantic model card inside Engines -> Contoso 10M tab (uses the same model).
let benchModelLoaded = false;
$('#bench-model')?.addEventListener('toggle', ev => {
  if (!ev.target.open || benchModelLoaded) return;
  benchModelLoaded = true;
  const body = $('#bench-model-body');
  const tables = bim.model?.tables ?? [];
  const rels = bim.model?.relationships ?? [];
  const msCount = tables.reduce((s, t) => s + (t.measures?.length ?? 0), 0);
  const meta = $('#bench-model-meta');
  if (meta) meta.textContent = `${tables.length} tables · ${rels.length} relationships · ${msCount} measures`;
  const ossieYaml = toYaml(tmslToOssie(bim, 'contoso'));
  const tmslJson = JSON.stringify(bim, null, 2);
  body.innerHTML = `
    <div class="sm-head">
      <div class="subtabs" id="bm-tabs" role="tablist">
        <button type="button" role="tab" data-bm="details" aria-selected="true">Tables &amp; Measures</button>
        <button type="button" role="tab" data-bm="ossie" aria-selected="false">Ossie YAML</button>
        <button type="button" role="tab" data-bm="tmsl" aria-selected="false">TMSL</button>
      </div>
      <button type="button" class="btn" id="bm-copy" hidden>Copy</button>
    </div>
    <div id="bm-details" class="sm-grid">${renderModelDetails(bim)}</div>
    <div id="bm-ossie" class="sm-code" hidden>${codeBlock(esc(ossieYaml), 'sql')}</div>
    <div id="bm-tmsl" class="sm-code" hidden>${jsonBlock(tmslJson)}</div>`;
  let bmMode = 'details';
  const bmCopy = $('#bm-copy', body);
  const showBm = k => {
    bmMode = k;
    for (const b of $$('#bm-tabs button', body)) b.setAttribute('aria-selected', String(b.dataset.bm === k));
    $('#bm-details', body).hidden = k !== 'details';
    $('#bm-ossie', body).hidden = k !== 'ossie';
    $('#bm-tmsl', body).hidden = k !== 'tmsl';
    bmCopy.hidden = k === 'details';
    bmCopy.textContent = k === 'ossie' ? 'Copy YAML' : 'Copy TMSL';
  };
  $('#bm-tabs', body).addEventListener('click', e => { const b = e.target.closest('button[data-bm]'); if (b) showBm(b.dataset.bm); });
  bmCopy.onclick = async () => {
    try { await navigator.clipboard.writeText(bmMode === 'ossie' ? ossieYaml : tmslJson); bmCopy.textContent = 'Copied'; setTimeout(() => showBm(bmMode), 1200); } catch { /* none */ }
  };
});

// ---------------------------------------------------------------- how it compiles (pipeline.js, on demand)
let how = null;
function showHow() {
  how ??= import('./pipeline.js');
  how.then(m => m.showHow({ compiler, esc, formatSql, sqlBlock, daxBlock, jsonBlock, errBlock, examples: ex.playground,
    toPlayground: q => { pgIn.value = q; pgTab('query'); location.hash = '#play'; } }))
    .catch(e => { $('#how-body').innerHTML = errBlock({ code: 'ERROR', message: String(e.message ?? e) }); });
}

// ---------------------------------------------------------------- bugs (data/reports.json, reports.yml)
let bugs = null;
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const median = xs => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
async function loadBugs() {
  if (bugs) return;
  bugs = true;
  const body = $('#bugs-body');
  let rep;
  try { rep = await (await fetch('data/reports.json', { cache: 'no-cache' })).json(); } catch { body.innerHTML = '<div class="sub">Could not load data/reports.json.</div>'; return; }
  const items = rep.items.filter(i => i.kind === 'issue').sort((a, b) => a.opened.localeCompare(b.opened));
  const fixed = items.filter(i => i.state === 'fixed'), open = items.filter(i => i.state === 'open');
  const groups = [...new Set(items.map(i => i.engine))].map(name => ({ name, items: items.filter(i => i.engine === name) }));
  const tiles = [[items.length, 'reported upstream'], [fixed.length, 'fixed'], [open.length, 'open'],
    [fixed.length ? `${median(fixed.map(i => daysBetween(i.opened, i.closed)))} days` : '–', 'median, from report to fix']];
  const status = i => (i.state === 'fixed' ? `fixed in ${daysBetween(i.opened, i.closed)} days` : i.state === 'open' ? 'open' : esc(i.note ?? 'closed'));
  body.innerHTML = `
    <div class="bg-tiles">${tiles.map(([n, t]) => `<div><b>${n}</b><span>${t}</span></div>`).join('')}</div>
    <div class="bg-strip">
      <div class="bg-legend"><span><i class="bg-dot fixed"></i>fixed</span><span><i class="bg-dot"></i>open</span><span><i class="bg-dot closed"></i>closed, not fixed</span><span>one dot per report, oldest first · GitHub, ${esc(rep.updated.slice(0, 10))}</span></div>
      ${groups.map(g => `<div class="bg-ln"><b>${esc(g.name)}</b><div class="bg-dots">${g.items.map(i => `<a class="bg-dot ${i.state}" href="${esc(i.url)}" target="_blank" rel="noopener" title="${esc(i.id)}: ${esc(i.title)} (${status(i)})"></a>`).join('')}</div><span class="ct">${g.items.filter(i => i.state === 'fixed').length} of ${g.items.length} fixed</span></div>`).join('')}
    </div>
    <div class="bg-list"><table><thead><tr><th>Engine</th><th>Report</th><th>Opened</th><th>Status</th></tr></thead><tbody>
      ${[...items].reverse().map(i => `<tr><td>${esc(i.engine)}</td><td><a href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.id.split('/')[1])}</a> ${esc(i.title)}</td><td>${esc(i.opened)}</td><td class="st ${i.state}">${status(i)}</td></tr>`).join('')}
    </tbody></table></div>`;
}

// ---------------------------------------------------------------- the engines (CI's results)
let engines = null, benchmarks = null, benchDax = {}, engMode = 'conformance';
const ENG_SUB = {
  conformance: "The conformance suite's queries, each answered by Power BI, compiled by dax-sql and run on each engine (the latest CI run of each). Each query matches Power BI's answer or it does not; choose an engine for the ones that do not.",
  benchmark: '50 SQLBI DAX Patterns queries on Contoso V2 10M: auto-generated SQL from DAX vs manually written SQL baseline on Local Parquet. Choose a row to inspect per-query timings.',
};
function setEngTab(k) {
  engMode = k === 'benchmark' ? 'benchmark' : 'conformance';
  for (const b of $$('#eng-tabs button')) b.setAttribute('aria-selected', String(b.dataset.k === engMode));
  for (const p of $$('[data-eng-pane]')) p.hidden = p.dataset.engPane !== engMode;
  $('#eng-sub').textContent = ENG_SUB[engMode];
}
$('#eng-tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setEngTab(b.dataset.k); });

const fmtMs = ms => (ms == null ? '—' : ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(2)} s`);
const fmtSql = n => (n == null ? '—' : n < 1000 ? `${n} B` : n < 1e6 ? `${(n / 1000).toFixed(1)} KB` : `${(n / 1e6).toFixed(2)} MB`);

async function loadEngines() {
  if (engines) return;
  engines = [];
  benchmarks = [];
  const body = $('#eng-table tbody');
  const bbody = $('#bench-table tbody');
  try {
    const j = await (await fetch('results.json', { cache: 'no-cache' })).json();
    // By how many queries do not match Power BI's answer, fewest first (a results.json from before
    // the Power BI row was dropped still carries it: left out).
    engines = (j.engines ?? []).filter(e => !e.reference).sort((x, y) => x.notMatch - y.notMatch);
    benchmarks = j.benchmarks ?? [];
    benchDax = j.sqlbiDax ?? {};
  } catch {
    body.innerHTML = '<tr><td colspan="7">No results yet: CI writes them when the site is deployed.</td></tr>';
    bbody.innerHTML = '<tr><td colspan="10">No benchmark results yet: CI writes them when SQLBI Benchmark completes.</td></tr>';
    return;
  }
  body.innerHTML = engines.map((e, i) => {
    const planTitle = e.pathDetail ? ` title="${esc(e.pathDetail)}"` : '';
    const sqlTitle = e.maxSqlBytes == null ? '' : ` title="${esc(`${e.maxSqlBytes.toLocaleString('en-US')} chars${e.maxSqlId ? ` (${e.maxSqlId})` : ''}`)}"`;
    return `<tr data-i="${i}"><td><b>${esc(e.engine)}</b></td><td>${esc(e.version ?? '')}</td><td${planTitle}><small>${esc(e.path ?? '')}</small></td><td class="n sep">${e.queries ?? e.match + e.notMatch}</td>
      <td class="n"><b>${e.match}</b></td><td class="n${e.notMatch ? ' bad' : ''}"><b>${e.notMatch}</b></td><td class="n"${sqlTitle}>${fmtSql(e.maxSqlBytes)}</td></tr>`;
  }).join('');
  for (const tr of body.querySelectorAll('tr')) tr.addEventListener('click', () => engDetail(+tr.dataset.i));

  if (!benchmarks.length) {
    bbody.innerHTML = '<tr><td colspan="10">No Contoso 10M benchmark results yet.</td></tr>';
    return;
  }
  const bRows = [];
  let prevStorage = null;
  benchmarks.forEach((b, i) => {
    if (b.storage !== prevStorage) {
      prevStorage = b.storage;
      const label = b.storage === 'OneLake' ? 'OneLake (Fabric Data Warehouse)' : 'Local Parquet (GitHub Actions 2-vCPU runner)';
      bRows.push(`<tr class="grp-sep"><td colspan="10">${esc(label)}</td></tr>`);
    }
    const modeTitle = b.modeDetail ? ` title="${esc(b.modeDetail)}"` : '';
    const bad = b.pass < b.total;
    const failTitle = b.fails?.length ? ` title="${esc(b.fails.map(f => `${f.id}: ${f.detail}`).join('\n'))}"` : '';
    const ratio = b.vsFloor == null ? '—' : b.isFloor ? '1.00x (baseline)' : `${b.vsFloor.toFixed(2)}x`;
    bRows.push(`<tr data-bi="${i}"${b.isFloor ? ' class="floor"' : ''}><td><b>${esc(b.engine)}</b></td><td>${esc(b.version ?? '')}</td><td${modeTitle}><small>${esc(b.mode ?? '')}</small></td><td class="sep"><small>${esc(b.storage ?? '')}</small></td><td class="n sep${bad ? ' bad' : ''}"${failTitle}><b>${b.pass}/${b.total}</b></td><td class="n">${fmtMs(b.totalMs)}</td><td class="n">${fmtMs(b.p50Ms)}</td><td class="n">${fmtMs(b.p90Ms)}</td><td class="n">${fmtMs(b.p99Ms)}</td><td class="n"><b>${esc(ratio)}</b></td></tr>`);
  });
  bbody.innerHTML = bRows.join('');
  for (const tr of bbody.querySelectorAll('tr[data-bi]')) tr.addEventListener('click', () => benchDetail(+tr.dataset.bi));
}

function benchDetail(i) {
  const detail = $('#bench-detail');
  const rows = $$('#bench-table tbody tr[data-bi]');
  const same = rows.find(tr => +tr.dataset.bi === i)?.getAttribute('aria-selected') === 'true';
  for (const tr of rows) tr.setAttribute('aria-selected', String(!same && +tr.dataset.bi === i));
  if (same) { detail.hidden = true; detail.innerHTML = ''; return; }
  detail.hidden = false;
  const b = benchmarks[i];
  const qs = [...(b.queries ?? [])].sort((a, c) => (c.ms ?? 1e9) - (a.ms ?? 1e9));
  const summary = `${b.pass}/${b.total} matched · total ${fmtMs(b.totalMs)} · p50 ${fmtMs(b.p50Ms)} · p90 ${fmtMs(b.p90Ms)} · p99 ${fmtMs(b.p99Ms)}${b.vsFloor != null && !b.isFloor ? ` · ${b.vsFloor.toFixed(2)}x manual baseline` : ''}`;
  const engDialect = /polars/i.test(b.engine) ? 'polars' : /datafusion/i.test(b.engine) ? 'datafusion' : /fabric|tsql/i.test(b.engine) ? 'tsql' : 'duckdb';
  detail.innerHTML = `<h4>${esc(b.engine)}</h4><p class="sub">${esc(summary)}</p>`
    + `<div class="tw"><table class="bq-table"><thead><tr><th>Query</th><th>Group</th><th class="n">Time</th><th class="n">Manual</th><th class="n">vs Manual</th><th>Status</th></tr></thead><tbody>`
    + qs.map(q => {
      const ratio = q.ms != null && q.floorMs ? `${(q.ms / q.floorMs).toFixed(2)}x` : '—';
      const st = q.outcome === 'same' ? 'ok' : esc(q.detail || q.outcome);
      const dax = q.dax ?? benchDax[q.id] ?? null;
      const acts = dax ? `<span class="bq-acts"><button type="button" class="btn bq-play" data-qid="${esc(q.id)}">Open in Playground ↗</button></span>` : '';
      return `<tr><td><code>${esc(q.id)}</code>${acts}${dax ? `<details class="eng-dax"><summary>DAX</summary>${daxBlock(dax)}</details>` : ''}</td><td><small>${esc(q.group)}</small></td><td class="n">${fmtMs(q.ms)}</td><td class="n">${fmtMs(q.floorMs)}</td><td class="n">${esc(ratio)}</td><td${q.outcome !== 'same' ? ' class="bad"' : ''}>${st}</td></tr>`;
    }).join('')
    + `</tbody></table></div>`;
  detail.onclick = e => {
    const btn = e.target.closest('.bq-play');
    if (!btn) return;
    const id = btn.dataset.qid;
    const dax = qs.find(x => x.id === id)?.dax ?? benchDax[id];
    if (!dax) return;
    pgIn.value = dax;
    pgSetDialect(engDialect);
    pgOut('sql');
    pgTab('query');
    location.hash = '#play';
  };
}
function classifyMiss(m) {
  const id = m.id ?? '', d = m.detail ?? '';
  if (m.timeout) return { key: 'timeout', title: 'Timeout', why: 'Query did not finish within the time limit.' };
  if (/arithmetic overflow.*float/i.test(d)) return { key: 'float-overflow', title: 'Float overflow instead of Infinity', why: 'Overflowing FLOAT raises an arithmetic error instead of returning ±Infinity.' };
  if (/Power BI\s+-?Infinity\b/.test(d) || /slash-infinity|divide-zero-blank|divide-by-blank/.test(id) || (/scalar-constants-int64-text-blank/.test(id) && /1e\+300/.test(d))) {
    return { key: 'no-infinity', title: 'No support for Infinity', why: 'FLOAT has no ±Infinity; division by zero or blank returns blank instead.' };
  }
  if (/Power BI\s+NaN\b/.test(d) || /nan-comparisons/.test(id)) return { key: 'no-nan', title: 'No support for NaN', why: 'FLOAT has no NaN; 0 / 0 returns blank instead of NaN.' };
  if (/double-point-one-plus-point-two/.test(id)) return { key: 'exact-double-sum', title: 'Decimal-exact double SUM', why: 'SUM over FLOAT is cast to DECIMAL(38,15) for deterministic parallel sums, so 0.1 + 0.2 = 0.3 evaluates to true.' };
  if (m.kind === 'error') return { key: 'error', title: 'Engine error', why: 'The engine raised an error while running the query.' };
  if (m.kind === 'differs') return { key: 'differs', title: 'Different answer', why: 'Returned rows or values differ from Power BI.' };
  return { key: 'other', title: 'Other', why: 'Query did not match Power BI.' };
}
function engDetail(i) {
  const detail = $('#eng-detail');
  const rows = $$('#eng-table tbody tr');
  const same = rows.find(tr => +tr.dataset.i === i)?.getAttribute('aria-selected') === 'true';
  for (const tr of rows) tr.setAttribute('aria-selected', String(!same && +tr.dataset.i === i));
  if (same) { detail.hidden = true; detail.innerHTML = ''; return; }
  detail.hidden = false;
  const e = engines[i];
  if (!e.misses.length) {
    detail.innerHTML = `<h4>${esc(e.engine)}</h4><p class="sub">Every one of the ${e.queries} conformance queries matched.</p>`;
    return;
  }
  const groups = new Map();
  for (const m of e.misses) {
    const g = classifyMiss(m);
    if (!groups.has(g.key)) groups.set(g.key, { ...g, items: [] });
    groups.get(g.key).items.push(m);
  }
  const ordered = [...groups.values()].sort((a, b) => b.items.length - a.items.length || a.title.localeCompare(b.title));
  const item = m => `<li><span class="chip differs"><i>≠</i>${m.timeout ? 'timeout' : m.kind === 'differs' ? 'different answer' : m.kind === 'error' ? 'error' : 'does not work'}</span> <code>${esc(m.id)}</code>${m.detail ? `<span class="why">${esc(m.detail)}</span>` : ''}${m.dax ? `<details class="eng-dax"><summary>DAX</summary>${daxBlock(m.dax)}</details>` : ''}</li>`;
  const parts = [`${e.misses.length} conformance ${e.misses.length === 1 ? 'miss' : 'misses'}`];
  detail.innerHTML = `<h4>${esc(e.engine)}: ${parts.join(' · ')}</h4>`
    + `<div class="subtabs eng-tabs" role="tablist">${ordered.map((g, k) => `<button type="button" role="tab" data-g="${k}" aria-selected="false">${esc(g.title)} <span class="cnt">${g.items.length}</span></button>`).join('')}</div>`
    + `<div class="eng-panel" hidden></div>`;
  const panel = $('.eng-panel', detail);
  let active = -1;
  const showGroup = k => {
    active = active === k ? -1 : k;
    for (const b of $$('.eng-tabs button', detail)) b.setAttribute('aria-selected', String(+b.dataset.g === active));
    if (active < 0) { panel.hidden = true; panel.innerHTML = ''; return; }
    const g = ordered[active];
    panel.hidden = false;
    panel.innerHTML = `<p class="gwhy">${esc(g.why)}</p><ul>${g.items.map(item).join('')}</ul>`;
  };
  $('.eng-tabs', detail).addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) showGroup(+b.dataset.g); });
}
addEventListener('hashchange', () => { show(); scrollTo({ top: 0 }); });
addEventListener('resize', moveInd);
// The views fill the window under the header, whatever its height (one row, or wrapped).
const setTop = () => document.documentElement.style.setProperty('--top', `${$('.top').offsetHeight}px`);
setTop();
new ResizeObserver(setTop).observe($('.top'));

// ---------------------------------------------------------------- the compiler
const compilers = new Map();
function compiler(dialect = 'duckdb') {
  if (!compilers.has(dialect)) compilers.set(dialect, createCompiler(tmslToModel(bim), { dialect }));
  return compilers.get(dialect);
}
function compile(query, { dialect = 'duckdb' } = {}) {
  try {
    return compiler(dialect).compile(query);
  } catch (e) {
    return { error: { code: e.code ?? 'ERROR', message: e.message } };
  }
}
const stats = sql => ({ lines: formatSql(sql).split('\n').length, selects: (sql.match(/\bSELECT\b/gi) ?? []).length, chars: sql.length });

// ---------------------------------------------------------------- the engine (DuckDB-WASM, on demand)
const WASM = 'https://cdn.jsdelivr.net/npm/@duckdb/duckdb-wasm@1.32.0/+esm';
let engine = null, engineState = 'off'; // off | loading | ready | failed
const onEngine = new Set();
const engineChanged = () => { for (const f of onEngine) f(); };
function loadEngine() {
  if (engine) return engine;
  engineState = 'loading'; engineChanged();
  engine = (async () => {
    const duckdb = await import(WASM);
    const bundle = await duckdb.selectBundle(duckdb.getJsDelivrBundles());
    const url = URL.createObjectURL(new Blob([`importScripts("${bundle.mainWorker}");`], { type: 'text/javascript' }));
    const db = new duckdb.AsyncDuckDB(new duckdb.ConsoleLogger(duckdb.LogLevel.WARNING), new Worker(url));
    await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
    URL.revokeObjectURL(url);
    const con = await db.connect();
    // Prefer official Contoso V2 100k ZSTD Parquet hosted alongside the site (~5 MB, 100k real rows);
    // fall back cleanly to the embedded miniature Contoso V2 dataset when running offline/locally.
    const tables = ['sales', 'product', 'customer', 'store', 'date', 'currencyexchange'];
    let loadedParquet = false;
    try {
      const probe = await fetch('data/sales.parquet', { method: 'HEAD' });
      if (probe.ok) {
        const bufs = await Promise.all(tables.map(async t => {
          const res = await fetch(`data/${t}.parquet`);
          if (!res.ok) throw new Error(`HTTP ${res.status} for ${t}.parquet`);
          return [t, new Uint8Array(await res.arrayBuffer())];
        }));
        for (const [t, buf] of bufs) {
          await db.registerFileBuffer(`${t}.parquet`, buf);
          await con.query(`CREATE TABLE "${t}" AS SELECT * FROM read_parquet('${t}.parquet')`);
        }
        loadedParquet = true;
      }
    } catch { /* fall back to embedded sample */ }
    if (!loadedParquet) {
      for (const s of setup.split(';').map(x => x.trim()).filter(Boolean)) await con.query(s);
    }
    return con;
  })();
  engine.then(() => { engineState = 'ready'; engineChanged(); }, e => {
    console.error(e); engine = null; engineState = 'failed'; engineChanged();
  });
  return engine;
}
let chain = Promise.resolve();
function run(sql) {
  const p = chain.catch(() => {}).then(async () => {
    const con = await loadEngine();
    const t0 = performance.now();
    const t = await con.query(sql);
    return { ...arrowRows(t), ms: performance.now() - t0 };
  });
  chain = p;
  return p;
}

// ---------------------------------------------------------------- rendering helpers
const codeBlock = (html, cls = '') => `<pre class="code ${cls}"><code>${html}</code></pre>`;
const daxBlock = q => codeBlock(highlightDax(q), 'dax');
const sqlBlock = sql => codeBlock(formatSql(sql), 'sql');
const errBlock = e => `<div class="err"><span class="chip refused"><i>&times;</i>${esc(e.code)}</span> <code>${esc(e.message.split('\n')[0])}</code></div>`;
function rowsTable({ names, rows }) {
  const num = names.map((_, i) => rows.some(r => typeof r[i] === 'number') && rows.every(r => r[i] == null || typeof r[i] === 'number'));
  return `<div class="tw"><table><thead><tr>${names.map((n, i) => `<th${num[i] ? ' class="n"' : ''}>${esc(n)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr>${r.map((v, i) => `<td${num[i] ? ' class="n"' : ''}>${v == null ? '<span class="muted">blank</span>' : esc(cell(v))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

// The rows of some SQL, or a button that loads the engine.
function rowsBox(el, getSql, { dialect = () => 'duckdb', auto = false } = {}) {
  let token = 0;
  async function render() {
    const sql = getSql();
    const my = ++token;
    if (dialect() !== 'duckdb') { el.innerHTML = '<p class="sub">T-SQL runs on Fabric. This page runs DuckDB: switch to DuckDB to see the rows.</p>'; return; }
    if (!sql) { el.innerHTML = ''; return; }
    if (auto && engineState === 'off') loadEngine();
    if (engineState === 'off' || engineState === 'failed') {
      el.innerHTML = `<div class="runbox"><button class="btn run" type="button">&#9654; Run it</button>
        <span class="sub">${engineState === 'failed' ? 'DuckDB-WASM did not load. Try again?' : 'Loads DuckDB-WASM into this tab once (about 35 MB), then runs every example on this page.'}</span></div>`;
      $('button', el).onclick = () => loadEngine();
      return;
    }
    if (engineState === 'loading') { el.innerHTML = '<p class="sub"><span class="spin"></span> Loading DuckDB-WASM&hellip;</p>'; return; }
    try {
      const res = await run(sql);
      if (my !== token) return;
      el.innerHTML = `${rowsTable(res)}<p class="sub tiny">${plural(res.rows.length, 'row')} from DuckDB-WASM, in ${res.ms.toFixed(0)} ms</p>`;
    } catch (e) {
      if (my !== token) return;
      el.innerHTML = errBlock({ code: 'DuckDB', message: String(e.message ?? e) });
    }
  }
  onEngine.add(render);
  return render;
}

// ---------------------------------------------------------------- 1. the problem
{
  const steps = ex.problem;
  let i = 0, timer = null;
  const stepper = $('#stepper');
  stepper.innerHTML = steps.map((s, k) => `<button type="button" data-i="${k}"><b>${k + 1}</b>${esc(s.title)}</button>`).join('');
  // The SQL that answers the step: the hand-written one, or the compiler's.
  const sqlOf = s => s.lang === 'sql' ? s.sql : s.dax ? compile(s.dax).sql : null;
  const rowsEl = $('#p-rows');
  const rows = rowsBox(rowsEl, () => sqlOf(steps[i]));
  const chips = (kind, list) => `<div class="ctxs">${list.map(t => `<div class="ctx ctx-${kind}"><span class="ck">${kind}</span><span>${esc(t)}</span></div>`).join('')}</div>`;
  // The model's part of the story, read from the model itself.
  const raw = bim.model;
  const ref = (t, c) => `${/\s|^Date$/.test(t) ? `'${t}'` : t}[${c}]`;
  const modelText = s => [
    '// relationships: how the tables meet',
    ...s.rels.map(n => raw.relationships.find(r => r.name === n))
      .map(r => `${ref(r.fromTable, r.fromColumn)} -> ${ref(r.toTable, r.toColumn)}`),
    '',
    '// measures: what the numbers mean',
    ...s.measures.map(m => `[${m}] := ${raw.tables.flatMap(t => t.measures ?? []).find(x => x.name === m).expression}`),
  ].join('\n');
  // The joins the compiler wrote, read from its SQL.
  const joinsOf = sql => {
    const alias = new Map([...sql.matchAll(/"([^"]+)" AS (\w+)/g)].map(m => [m[2], m[1]]));
    return [...sql.matchAll(/JOIN "([^"]+)" AS (\w+) ON (\w+)\."([^"]+)" = (\w+)\."([^"]+)"/g)].map(m => {
      const [, t, a, l, lc, r, rc] = m;
      const [mine, other, otherCol] = l === a ? [lc, r, rc] : [rc, l, lc];
      return `${alias.get(other) ?? other} meets ${t} on ${otherCol}${otherCol === mine ? '' : ` = ${mine}`}`;
    });
  };
  // Step 5: the hand-written SQL and the compiler's, run side by side.
  async function compare() {
    const s = steps[i], el = $('#p-cmp');
    if (!s.compare || !el || engineState !== 'ready') return;
    const [x, y] = await Promise.all([run(s.sql), run(compile(s.dax).sql)]);
    const norm = r => JSON.stringify(r.rows.map(row => row.map(cell)));
    el.innerHTML = norm(x) === norm(y)
      ? `<span class="chip match"><i>=</i>the same ${plural(x.rows.length, 'row')} as the hand-written SQL</span>`
      : '<span class="chip differs"><i>&times;</i>the rows differ from the hand-written SQL</span>';
  }
  onEngine.add(compare);
  function render() {
    const s = steps[i];
    for (const b of $$('button', stepper)) {
      const k = Number(b.dataset.i);
      b.classList.toggle('done', k < i);
      if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    }
    $('#caption').textContent = s.say;
    $('#p-write-h').textContent = s.writeHead ?? (s.lang === 'model' ? 'What the model holds, written once'
      : s.lang === 'sql' ? (s.compare ? 'What you wrote, by hand' : 'What you write, by hand') : 'What you write');
    $('#p-write').innerHTML = s.lang === 'sql' ? sqlBlock(s.write) : daxBlock(s.lang === 'model' ? modelText(s) : s.write);
    rowsEl.parentElement.hidden = s.lang === 'model';
    const right = $('#p-right'), head = $('#p-right-h'), meta = $('#p-meta');
    meta.textContent = '';
    if (s.lang === 'model') {
      head.textContent = 'Written once, for every question';
      right.innerHTML = `${chips('model', s.checks)}<p class="sub">A model answers nothing by itself: it is asked. The whole model is in the <a href="#play">Playground</a>.</p>`;
    } else if (!s.dax) {
      head.textContent = s.rightHead ?? 'What you must get right, in every query';
      right.innerHTML = chips(s.who ?? 'you', s.checks);
    } else {
      const sql = compile(s.dax).sql, st = stats(sql);
      meta.textContent = `${plural(st.lines, 'line')} · ${plural(st.selects, 'SELECT')}`;
      if (s.compare) {
        head.textContent = 'The SQL dax-sql compiled from the names: the same joins';
        right.innerHTML = `${chips('join', joinsOf(sql))}${sqlBlock(sql)}<div id="p-cmp"></div>`;
        compare();
      } else {
        head.textContent = 'The model did these';
        right.innerHTML = `${chips('model', s.checks)}<h4>The SQL that runs, compiled in your browser</h4>${sqlBlock(sql)}`;
      }
    }
    for (const el of $$('#walk .rv')) { el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
    if (s.lang !== 'model') rows();
  }
  const go = k => { i = Math.max(0, Math.min(steps.length - 1, k)); render(); };
  stepper.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { stop(); go(Number(b.dataset.i)); } });
  $('#p-prev').onclick = () => { stop(); go(i - 1); };
  $('#p-next').onclick = () => { stop(); go(i + 1); };
  const stop = () => { clearInterval(timer); timer = null; $('#p-play').textContent = 'Play'; };
  $('#p-play').onclick = () => {
    if (timer) { stop(); return; }
    go(0);
    $('#p-play').textContent = 'Stop';
    timer = setInterval(() => { if (i >= steps.length - 1) stop(); else go(i + 1); }, 9000);
  };
  render();
}

// ---------------------------------------------------------------- 2. the playground
// The query, the SQL the compiler emits (DuckDB's, with its rewrites, as it ships), and DuckDB's answer.
const pgIn = $('#pg-in'), pgEx = $('#pg-ex');
const pg = { compiled: null };
pgEx.innerHTML = ex.playground.map(([name], k) => `<option value="${k}">${esc(name)}</option>`).join('');
let saved = null;
try { saved = localStorage.getItem('pg-v2'); } catch { /* none */ }
if (saved && compile(saved, { dialect: 'duckdb' }).error) saved = null;
pgIn.value = saved ?? ex.playground[0][1];
const pgRows = rowsBox($('#pg-rows'), () => pg.duckCompiled?.sql, { auto: true });
// Two tabs: the model, and the live query.
function pgTab(k) {
  for (const b of $$('#pg-tabs button')) b.setAttribute('aria-selected', String(b.dataset.k === k));
  for (const p of $$('#play [data-pane]')) p.classList.toggle('on', p.dataset.pane === k);
  try { localStorage.setItem('pgTab-v2', k); } catch { /* none */ }
}
$('#pg-tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pgTab(b.dataset.k); });
let pgTab0 = 'query';
try { pgTab0 = localStorage.getItem('pgTab-v2') ?? 'query'; } catch { /* none */ }
pgTab(pgTab0);
// What the SQL stands for, beside it: its DAX, or the query of Apache Ossie's Wide Table Query
// Interface (Layer 3, JSON) over the model read as Ossie, or why it has none.
let ossieDoc = null;
pg.sf = 'dax';
try { pg.sf = localStorage.getItem('pgSf') ?? 'dax'; } catch { /* none */ }
function pgStandFor() {
  const el = $('#pg-dax'), s = pg.standFor;
  if (!s) { el.innerHTML = ''; return; }
  const tab = (k, label) => `<button type="button" role="tab" data-sf="${k}" aria-selected="${pg.sf === k}">${label}</button>`;
  const body = pg.sf === 'wide'
    ? (s.wide.query ? jsonBlock(JSON.stringify(s.wide.query, null, 2)) : `<p class="sfnote">No Layer 3 form: ${esc(s.wide.why)}</p>`)
    : daxBlock(s.dax);
  el.innerHTML = `<div class="sfhead"><h4>This SQL stands for</h4><div class="subtabs" id="pg-sf" role="tablist">${tab('dax', 'DAX')}${tab('wide', 'Ossie JSON')}</div></div>${body}`;
}
$('#pg-dax').addEventListener('click', e => {
  const b = e.target.closest('button[data-sf]');
  if (!b) return;
  pg.sf = b.dataset.sf;
  try { localStorage.setItem('pgSf', pg.sf); } catch { /* none */ }
  pgStandFor();
});
pg.dialect = 'duckdb';
try { pg.dialect = localStorage.getItem('pgDialect') ?? 'duckdb'; } catch { /* none */ }
function pgUpdate() {
  const text = pgIn.value;
  try { localStorage.setItem('pg-v2', text); } catch { /* none */ }
  pg.duckCompiled = compile(text, { dialect: 'duckdb' });
  pg.compiled = pg.dialect === 'duckdb' ? pg.duckCompiled : compile(text, { dialect: pg.dialect });
  const isSql = /^\s*(?:--[^\n]*\n\s*)*(SELECT|WITH)\b/i.test(text);
  pg.standFor = null;
  if (isSql) {
    let dax = null;
    try { ({ dax } = compiler().sqlToDax(text)); } catch { /* the SQL's own error shows */ }
    if (dax) {
      ossieDoc ??= tmslToOssie(bim, 'contoso');
      pg.standFor = { dax, wide: sqlToWide(ossieDoc, text) };
    }
  }
  pgStandFor();
  pg.dax = isSql ? null : text;
  if (isSql) { try { pg.dax = compiler().sqlToDax(text).dax; } catch { /* the SQL's own error shows */ } }
  pg.substrait = undefined;
  if (pg.compiled.error) {
    $('#pg-err').innerHTML = errBlock(pg.compiled.error);
    $('#pg-sql').innerHTML = ''; $('#pg-meta').textContent = ''; $('#pg-cols').innerHTML = '';
    pg.compiled = null;
  } else {
    $('#pg-err').innerHTML = '';
    pgOutput();
    const cols = (pg.duckCompiled?.columns ?? pg.compiled.columns ?? []);
    $('#pg-cols').innerHTML = cols.map(c => `<span class="colchip"><b>${esc(c.name)}</b> ${esc(c.type)}</span>`).join('');
  }
  pgRows();
}
// The right pane: the SQL for the selected target dialect, or the engine-neutral Substrait IR plan.
function pgSubstrait() {
  if (pg.substrait === undefined) {
    try { pg.substrait = { json: JSON.stringify(compiler().substrait(pg.dax, { correlated: true }).plan, null, 2) }; }
    catch (e) { pg.substrait = { error: { code: e.code ?? 'ERROR', message: e.message } }; }
  }
  return pg.substrait;
}
const JSON_TOKEN = /(&quot;(?:[^&]|&(?!quot;))*?&quot;)(\s*:)?|\b(-?\d+(?:\.\d+)?)\b/g;
const jsonBlock = json => codeBlock(esc(json).replace(JSON_TOKEN, (m, str, colon, num) =>
  num !== undefined ? `<span class="num">${num}</span>` : colon ? `<span class="id">${str}</span>${colon}` : `<span class="str">${str}</span>`), 'sql');
function pgOutput() {
  if (!pg.compiled) return;
  const sub = pg.out === 'substrait';
  $('#pg-dialect').hidden = sub;
  $('#pg-copy').textContent = sub ? 'Copy plan' : 'Copy SQL';
  const text = sub ? pgSubstrait().json : pg.compiled.sql;
  if (!text) { $('#pg-meta').textContent = ''; $('#pg-sql').innerHTML = errBlock(pgSubstrait().error); return; }
  const lines = sub ? text.split('\n').length : stats(text).lines;
  $('#pg-meta').textContent = `${plural(lines, 'line')} · ${plural(text.length, 'character')}`;
  $('#pg-sql').innerHTML = sub ? jsonBlock(text) : sqlBlock(text);
}
function pgOut(k) {
  pg.out = k === 'substrait' ? 'substrait' : 'sql';
  for (const b of $$('#pg-out button')) b.setAttribute('aria-selected', String(b.dataset.k === pg.out));
  try { localStorage.setItem('pgOut-v2', pg.out); } catch { /* none */ }
  pgOutput();
}
function pgSetDialect(d) {
  pg.dialect = ['duckdb', 'polars', 'datafusion', 'tsql'].includes(d) ? d : 'duckdb';
  for (const b of $$('#pg-dialect button')) b.setAttribute('aria-selected', String(b.dataset.d === pg.dialect));
  try { localStorage.setItem('pgDialect', pg.dialect); } catch { /* none */ }
  pgUpdate();
}
$('#pg-out').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pgOut(b.dataset.k); });
$('#pg-dialect').addEventListener('click', e => { const b = e.target.closest('button[data-d]'); if (b) pgSetDialect(b.dataset.d); });
try { pg.out = localStorage.getItem('pgOut-v2') ?? 'sql'; } catch { pg.out = 'sql'; }
for (const b of $$('#pg-dialect button')) b.setAttribute('aria-selected', String(b.dataset.d === pg.dialect));
pgOut(pg.out);
let pgTimer;
pgIn.addEventListener('input', () => { clearTimeout(pgTimer); pgTimer = setTimeout(pgUpdate, 250); });
pgIn.addEventListener('keydown', e => {
  if (e.key === 'Tab') { e.preventDefault(); insert('  '); }
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); clearTimeout(pgTimer); pgUpdate(); }
});
pgEx.addEventListener('change', () => { pgIn.value = ex.playground[Number(pgEx.value)][1]; pgUpdate(); });
$('#pg-copy').onclick = async () => {
  if (!pg.compiled) return;
  const text = pg.out === 'substrait' ? pgSubstrait().json : pg.compiled.sql;
  if (!text) return;
  try { await navigator.clipboard.writeText(text); $('#pg-copy').textContent = 'Copied'; setTimeout(pgOutput, 1200); } catch { /* no clipboard */ }
};
function insert(text) {
  const { selectionStart: a, selectionEnd: b, value } = pgIn;
  pgIn.value = value.slice(0, a) + text + value.slice(b);
  pgIn.selectionStart = pgIn.selectionEnd = a + text.length;
  pgIn.focus();
  clearTimeout(pgTimer); pgTimer = setTimeout(pgUpdate, 250);
}

// The semantic model as a graph, from the model itself: its tables, their columns and measures, and
// its relationships. Click a name to insert it.
{
  const tables = bim.model.tables;
  const rels = bim.model.relationships ?? [];
  // Contoso V2 star-schema layout: Sales center spanning 2 rows, surrounded by Product, Store, Customer, Date.
  const place = { Product: [1, 1], Store: [1, 2], Sales: [2, '1 / span 2'], Customer: [3, 1], Date: [3, 2] };
  const related = new Set(rels.flatMap(r => [r.fromTable, r.toTable]));
  const q = t => (/^[A-Za-z_][A-Za-z0-9_]*$/.test(t) ? t : `'${t.replace(/'/g, "''")}'`);
  const kindOf = t => t.calculationGroup ? 'calculation group' : t.partitions?.[0]?.source?.type === 'calculated'
    ? (t.columns.some(c => c.extendedProperties?.some(p => p.name === 'ParameterMetadata')) ? 'field parameter' : 'calculated table') : '';
  const card = t => {
    const cols = t.columns.filter(c => !(t.calculationGroup && c.name === 'Ordinal'))
      .map(c => `<button type="button" class="ins col" data-t="${esc(`${q(t.name)}[${c.name}]`)}">${esc(c.name)}</button>`).join('');
    const ms = (t.measures ?? []).map(m => `<button type="button" class="ins ms" data-t="${esc(`[${m.name}]`)}" title="${esc(`[${m.name}] := ${m.expression}`)}">${esc(m.name)}</button>`).join('');
    const items = t.calculationGroup ? `<div class="names sub tiny" style="padding-top:0">items: ${t.calculationGroup.calculationItems.map(i => esc(i.name)).join(', ')}</div>` : '';
    const kind = kindOf(t);
    return `<div class="mt${(t.measures ?? []).length > 5 ? ' fact' : ''}" data-table="${esc(t.name)}"><header>${esc(t.name)}<span data-count>${kind}</span></header><div class="names">${cols}${ms}</div>${items}</div>`;
  };
  const graph = $('#pg-graph');
  const inGraph = tables.filter(t => related.has(t.name) && place[t.name]);
  graph.innerHTML = `<svg class="mg-lines" aria-hidden="true"></svg>${inGraph.map(t => {
    const [c, r] = place[t.name];
    return card(t).replace('<div class="mt', `<div style="grid-column:${c};grid-row:${r}" class="mt`);
  }).join('')}`;
  const others = tables.filter(t => !inGraph.includes(t));
  if (others.length) graph.insertAdjacentHTML('beforeend', `<div class="mg-others" style="grid-column:4;grid-row:1 / span 2"><h4>Also in the model</h4>${others.map(card).join('')}</div>`);

  // Model summary & subviews (Diagram | Measures & Rules | Ossie YAML | TMSL).
  const msCount = tables.reduce((s, t) => s + (t.measures?.length ?? 0), 0);
  const roleCount = (bim.model.roles ?? []).length;
  $('#pg-mmeta').textContent = `${tables.length} tables · ${rels.length} relationships · ${msCount} measures${roleCount ? ` · ${roleCount} RLS roles` : ''}`;
  const detailsEl = $('#pg-mv-details');
  detailsEl.innerHTML = renderModelDetails(bim, { onInsert: true });
  detailsEl.addEventListener('click', e => {
    const b = e.target.closest('.ins-go');
    if (b) { pgTab('query'); insert(b.dataset.t); }
  });
  let mvMode = 'diagram', pgOssieYaml = null, pgTmslJson = null;
  const mCopy = $('#pg-mcopy');
  const setMv = k => {
    mvMode = k;
    for (const b of $$('#pg-mviews button')) b.setAttribute('aria-selected', String(b.dataset.mv === k));
    $('#pg-mv-diagram').hidden = k !== 'diagram';
    detailsEl.hidden = k !== 'details';
    $('#pg-mv-ossie').hidden = k !== 'ossie';
    $('#pg-mv-tmsl').hidden = k !== 'tmsl';
    if (k === 'ossie' && !pgOssieYaml) {
      ossieDoc ??= tmslToOssie(bim, 'contoso');
      pgOssieYaml = toYaml(ossieDoc);
      $('#pg-mv-ossie').innerHTML = codeBlock(esc(pgOssieYaml), 'sql');
    }
    if (k === 'tmsl' && !pgTmslJson) {
      pgTmslJson = JSON.stringify(bim, null, 2);
      $('#pg-mv-tmsl').innerHTML = jsonBlock(pgTmslJson);
    }
    mCopy.hidden = k !== 'ossie' && k !== 'tmsl';
    mCopy.textContent = k === 'ossie' ? 'Copy YAML' : 'Copy TMSL';
    if (k === 'diagram') requestAnimationFrame(draw);
  };
  $('#pg-mviews').addEventListener('click', e => { const b = e.target.closest('button[data-mv]'); if (b) setMv(b.dataset.mv); });
  mCopy.onclick = async () => {
    const txt = mvMode === 'ossie' ? pgOssieYaml : pgTmslJson;
    if (!txt) return;
    try { await navigator.clipboard.writeText(txt); mCopy.textContent = 'Copied'; setTimeout(() => setMv(mvMode), 1200); } catch { /* none */ }
  };

  // Clicking a measure or column in the diagram inspects its exact definition first (with 1-click Insert);
  // double-clicking inserts immediately into Live query.
  const insp = $('#pg-minsp');
  const measureByKey = new Map(tables.flatMap(t => (t.measures ?? []).map(m => [`[${m.name}]`, { table: t.name, ...m }])));
  const colByKey = new Map(tables.flatMap(t => (t.columns ?? []).map(c => [`${q(t.name)}[${c.name}]`, { table: t.name, ...c }])));
  graph.addEventListener('click', e => {
    const b = e.target.closest('.ins');
    if (!b) return;
    const key = b.dataset.t;
    const ms = measureByKey.get(key);
    const col = colByKey.get(key);
    if (ms) {
      const expr = Array.isArray(ms.expression) ? ms.expression.join('\n') : String(ms.expression ?? '');
      insp.innerHTML = `<div><div><b>${esc(key)}</b> <span class="sm-pill">measure · ${esc(ms.table)}</span></div><code>${highlightDax(expr)}</code></div><button type="button" class="btn run" id="pg-minsp-go">Insert into query →</button>`;
    } else if (col) {
      const extra = col.expression ? ` = ${Array.isArray(col.expression) ? col.expression.join(' ') : col.expression}` : '';
      insp.innerHTML = `<div><div><b>${esc(key)}</b> <span class="sm-pill">${esc(col.dataType ?? 'column')}${col.type === 'calculated' ? ' · calculated' : ''}</span></div>${extra ? `<code>${highlightDax(extra)}</code>` : `<small class="sub">Column on ${esc(col.table)}</small>`}</div><button type="button" class="btn run" id="pg-minsp-go">Insert into query →</button>`;
    }
    $('#pg-minsp-go', insp)?.addEventListener('click', () => { pgTab('query'); insert(key); });
  });
  graph.addEventListener('dblclick', e => { const b = e.target.closest('.ins'); if (b) { pgTab('query'); insert(b.dataset.t); } });

  // The relationships: a line from card to card, clipped at their borders; 1 and * at its ends.
  const svg = $('svg', graph);
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text) e.textContent = text; return e; };
  function draw() {
    if (!graph.offsetWidth) return;
    svg.replaceChildren();
    const g = graph.getBoundingClientRect();
    const box = name => { const r = graph.querySelector(`.mt[data-table="${CSS.escape(name)}"]`)?.getBoundingClientRect(); return r && { x: r.left - g.left + r.width / 2, y: r.top - g.top + r.height / 2, w: r.width / 2, h: r.height / 2 }; };
    const edge = (b, dx, dy) => { const t = Math.min(dx ? b.w / Math.abs(dx) : Infinity, dy ? b.h / Math.abs(dy) : Infinity); return [b.x + dx * t, b.y + dy * t]; };
    const pairs = new Map();
    for (const r of rels) { const k = [r.fromTable, r.toTable].sort().join('|'); pairs.set(k, (pairs.get(k) ?? 0) + 1); }
    const seen = new Map();
    for (const r of rels) {
      const a = box(r.fromTable), b = box(r.toTable);
      if (!a || !b) continue;
      const k = [r.fromTable, r.toTable].sort().join('|');
      const n = pairs.get(k), i = seen.get(k) ?? 0; seen.set(k, i + 1);
      let dx = b.x - a.x, dy = b.y - a.y; const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
      const off = n > 1 ? (i - (n - 1) / 2) * 44 : 0; // parallel relationships side by side
      const A = { ...a, x: a.x - dy * off, y: a.y + dx * off }, B = { ...b, x: b.x - dy * off, y: b.y + dx * off };
      const [x1, y1] = edge(A, dx, dy), [x2, y2] = edge(B, -dx, -dy);
      const m2m = r.fromCardinality === 'many' && r.toCardinality === 'many';
      const cls = m2m ? 'm2m' : r.isActive === false ? 'inactive' : '';
      svg.append(el('line', { x1, y1, x2, y2, class: cls }));
      const end = (x, y, ux, uy, t) => svg.append(el('text', { x: x + ux * 12 - uy * 8, y: y + uy * 12 + ux * 8 + 4, 'text-anchor': 'middle', class: 'card' }, t));
      end(x1, y1, dx, dy, r.fromCardinality === 'one' ? '1' : '*');
      end(x2, y2, -dx, -dy, r.toCardinality === 'many' ? '*' : '1');
      if (n > 1 || r.isActive === false || m2m) {
        const label = m2m ? `${r.fromColumn}, many-to-many` : `${r.fromColumn}${r.isActive === false ? ' (inactive)' : ''}`;
        // On the line's outer side: the way its offset moved it.
        const side = off < 0 ? -1 : 1, px = -dy * side, py = dx * side;
        svg.append(el('text', { x: (x1 + x2) / 2 + px * 8, y: (y1 + y2) / 2 + py * 8 + 4,
          'text-anchor': Math.abs(px) < 0.3 ? 'middle' : px > 0 ? 'start' : 'end' }, label));
      }
    }
  }
  new ResizeObserver(draw).observe(graph);

  // Each table's rows, once DuckDB is there.
  let counted = false;
  onEngine.add(async () => {
    if (engineState !== 'ready' || counted) return;
    counted = true;
    for (const t of inGraph) {
      try {
        const ent = t.partitions?.[0]?.source?.entityName ?? t.name;
        const { rows } = await run(`SELECT count(*) FROM "${ent.replace(/"/g, '""')}"`);
        const span = graph.querySelector(`.mt[data-table="${CSS.escape(t.name)}"] [data-count]`);
        span.textContent = `${rows[0][0].toLocaleString('en-US')} rows`;
      } catch { /* a table the data lacks */ }
    }
  });
}
show();
document.documentElement.classList.add('ready');
// ?run: load the engine at once, so a shared link opens with its rows.
if (new URLSearchParams(location.search).has('run')) loadEngine();

// The Limitations line: each engine's numbers from the latest CI run, never written by hand.
fetch('results.json', { cache: 'no-cache' }).then(r => r.json()).then(j => {
  const n = x => x.toLocaleString('en-US');
  const live = j.engines.filter(e => !e.reference)
    .map(e => `${e.engine} ${n(e.match)} of ${n(e.queries)} match, ${n(e.notMatch)} do not`).join('; ');
  if (live) $('#lim-live').textContent = live;
}).catch(() => {});
