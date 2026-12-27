import fs from 'node:fs';
import fsp from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { renderBatch, planTasks, htmlDoc, buildBody, sourceKind, pageContract, resolveExportDir } from './pipeline.js';
import { styleProfiles, stylesBySlug, stylesForKind, defaultStyleForKind, type StyleProfile } from './styles.js';

export interface DashboardOptions {
  port?: number;
  root?: string;
  outDir?: string;
}

interface SourceInfo {
  key: string;
  path: string;
  kind: 'resume' | 'cv';
  dir: string;
  contract: { min: number; max: number; minFill: number };
  size: number;
  mtimeMs: number;
}

const ROOT = process.cwd();

async function discoverSources(root: string): Promise<SourceInfo[]> {
  const currentDir = path.join(root, 'sources/current');
  const currentFiles = await listMarkdown(currentDir);
  const dirs = currentFiles.length > 0 ? [currentDir] : [path.join(root, 'examples')];
  const found: SourceInfo[] = [];
  for (const dir of dirs) {
    for (const entry of await listMarkdown(dir)) {
      const file = path.join(dir, entry.name);
      const stat = await fsp.stat(file);
      found.push({
        key: entry.name, path: file, kind: sourceKind(entry.name), dir,
        contract: pageContract(entry.name), size: stat.size, mtimeMs: stat.mtimeMs,
      });
    }
  }
  return found.sort((a, b) => a.key.localeCompare(b.key));
}

async function listMarkdown(dir: string): Promise<fs.Dirent[]> {
  try {
    const entries = await fsp.readdir(dir, { withFileTypes: true });
    return entries.filter((e) => e.isFile() && e.name.toLowerCase().endsWith('.md'));
  } catch { return []; }
}

function safeJson(res: http.ServerResponse, data: unknown, status = 200): void {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}

function sendText(res: http.ServerResponse, text: string, type = 'text/html; charset=utf-8', status = 200): void {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(text);
}

function parseUrl(url: string): URL {
  return new URL(url, 'http://localhost');
}

/** Exact preview document builder shared by /api/preview and /api/gallery. */
function previewDoc(markdown: string, src: SourceInfo, style: StyleProfile): string {
  return htmlDoc(path.basename(src.key, '.md'), buildBody(markdown, style, src.kind), style);
}

const DASH_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<link rel="icon" href="data:," />
<title>resume-generator · PDF preview</title>
<style>
  :root {
    --void: #0E0A0B; --tile: #25181F; --panel: #2E2226; --line: #46343B;
    --line2: #693A43; --mauve: #B99FA3; --pale: #E3CFC9; --cream: #F3E3E0;
    --blood: #F9726E; --deepred: #A81E3A; --skin: #EFDCD6; --ink: #221619;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; font: 14px/1.45 "Segoe UI", system-ui, sans-serif; }
  body { background: var(--void); color: var(--cream); display: grid; grid-template-rows: auto 1fr; }
  header { display: flex; align-items: center; flex-wrap: wrap; gap: 10px 14px; min-height: 56px; padding: 8px 18px; background: var(--tile); border-bottom: 1px solid var(--line); }
  header h1 { font-size: 15px; margin: 0; letter-spacing: .04em; text-transform: uppercase; color: var(--cream); }
  header .tag { font-size: 11px; color: var(--blood); letter-spacing: .08em; text-transform: uppercase; }
  select, button, input { font: inherit; color: var(--cream); background: var(--panel); border: 1px solid var(--line); border-radius: 6px; padding: 6px 10px; }
  button { cursor: pointer; }
  button:hover, select:hover { border-color: var(--line2); }
  button.primary { background: var(--deepred); border-color: var(--deepred); color: #fff; font-weight: 600; }
  button.primary:hover { filter: brightness(1.15); }
  button.on { border-color: var(--blood); color: var(--blood); }
  .shell { display: grid; grid-template-columns: 270px 1fr 250px; min-height: 0; }
  aside { background: var(--tile); border-right: 1px solid var(--line); overflow: auto; padding: 14px; }
  aside.right { border-right: 0; border-left: 1px solid var(--line); }
  .label { font-size: 10px; text-transform: uppercase; letter-spacing: .12em; color: var(--mauve); margin: 12px 0 8px; }
  .label:first-child { margin-top: 0; }
  .chips { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 12px; }
  .chip { font-size: 11px; padding: 4px 9px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--mauve); }
  .chip.on { border-color: var(--blood); color: var(--blood); }
  .style-list { display: grid; gap: 5px; }
  .style { text-align: left; width: 100%; padding: 8px 10px; display: flex; flex-direction: column; gap: 3px; background: transparent; border: 1px solid transparent; }
  .style:hover { background: var(--panel); }
  .style.on { background: var(--panel); border-color: var(--blood); }
  .style b { color: var(--cream); font-weight: 600; }
  .style span { font-size: 11px; color: var(--mauve); }
  .stage { background: #1A1416; display: flex; flex-direction: column; min-width: 0; }
  .stage-bar { display: flex; align-items: center; gap: 10px; padding: 9px 14px; border-bottom: 1px solid var(--line); font-size: 12px; color: var(--mauve); }
  .stage-bar .spacer { flex: 1; }
  .frame-wrap { flex: 1; overflow: auto; display: flex; justify-content: center; padding: 20px; }
  iframe { width: 816px; min-height: 1056px; border: 1px solid var(--line); background: #fff; box-shadow: 0 18px 48px #0008; }
  .png-preview { display: block; width: 816px; max-width: 100%; height: auto; background: #fff; border: 1px solid var(--line); box-shadow: 0 18px 48px #0008; }
  iframe[hidden], .png-preview[hidden], .pdf-link[hidden] { display: none; }
  .pdf-link { font-size: 12px; color: var(--blood); text-decoration: none; }
  .pdf-link:hover { text-decoration: underline; }
  .gcard-img { display: block; width: 100%; height: auto; background: #fff; }
  .gcard-foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 10px; color: var(--mauve); }
  .gcard-pdf { color: var(--blood); text-decoration: none; }
  .gcard-pdf:hover { text-decoration: underline; }
  .badge.draft { border-color: var(--blood); color: var(--blood); }
  .frame-wrap[hidden], .gallery[hidden] { display: none; }
  .gallery { flex: 1; overflow: auto; padding: 14px; display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 12px; align-content: start; }
  .gcard { min-width: 0; display: flex; flex-direction: column; gap: 6px; padding: 10px; background: var(--tile); border: 1px solid var(--line); border-radius: 6px; cursor: pointer; }
  .gcard:hover { border-color: var(--line2); }
  .gcard.on { border-color: var(--blood); }
  .gcard-head { display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; }
  .gcard-title { font-size: 12px; font-weight: 600; color: var(--cream); }
  .gcard-badges { display: flex; gap: 4px; margin-left: auto; }
  .badge { font-size: 9px; text-transform: uppercase; letter-spacing: .06em; padding: 2px 5px; border-radius: 3px; border: 1px solid var(--line2); color: var(--pale); background: var(--panel); }
  .gcard-slug { font-size: 10px; color: var(--mauve); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .gcard-view { position: relative; width: 100%; overflow: hidden; background: #fff; border: 1px solid var(--line); }
  .gcard-frame { position: absolute; top: 0; left: 0; width: auto; min-height: 0; height: 1056px; border: 0; transform-origin: top left; pointer-events: none; background: #fff; box-shadow: none; }
  .metrics { display: grid; gap: 8px; font-size: 12px; }
  .metric { display: flex; justify-content: space-between; padding: 7px 9px; background: var(--panel); border: 1px solid var(--line); border-radius: 5px; }
  .metric span { color: var(--mauve); }
  .metric b { color: var(--pale); }
  .metric b.ok { color: var(--blood); }
  .desc { font-size: 12px; color: var(--mauve); margin: 10px 0; }
  .links { display: grid; gap: 6px; margin-top: 14px; }
  .links a { color: var(--blood); text-decoration: none; font-size: 12px; }
  .links a:hover { text-decoration: underline; }
  .status { font-size: 11px; color: var(--mauve); }
  @media (max-width: 1000px) { .shell { grid-template-columns: 220px 1fr; } aside.right { display: none; } }
  @media (max-width: 680px) { .shell { grid-template-columns: 1fr; grid-template-rows: auto 1fr; } aside { border-right: 0; border-bottom: 1px solid var(--line); } .gallery { grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); } }
</style>
</head>
<body>
<header>
  <h1>resume-generator</h1>
  <span class="tag">PDF preview</span>
  <div style="flex:1"></div>
  <select id="source" title="Source markdown"></select>
  <button id="galleryBtn" title="Toggle 10-up PDF gallery" aria-pressed="false">10-up Gallery</button>
  <button id="draftBtn" title="Toggle instant HTML draft view (not the PDF)" aria-pressed="false">HTML draft</button>
  <button id="export" class="primary">Export PDF + PNG</button>
  <button id="exportAll">Export all styles</button>
</header>
<div class="shell">
  <aside>
    <div class="label">Filter</div>
    <div class="chips" id="filters"></div>
    <div class="label">Styles</div>
    <div class="style-list" id="styles"></div>
  </aside>
  <main class="stage">
    <div class="stage-bar">
      <span id="stageTitle">—</span>
      <span class="spacer"></span>
      <a id="openPdf" class="pdf-link" href="#" target="_blank" hidden>Open PDF ↗</a>
      <span id="status" class="status"></span>
    </div>
    <div class="frame-wrap" id="frameWrap"><img id="png" class="png-preview" alt="Generated PDF preview" hidden /><iframe id="frame" title="HTML draft preview" hidden></iframe></div>
    <div id="gallery" class="gallery" hidden></div>
  </main>
  <aside class="right">
    <div class="label">Selected style</div>
    <div id="styleTitle" style="font-weight:600"></div>
    <div class="desc" id="styleDesc"></div>
    <div class="label">Contract &amp; fit</div>
    <div class="metrics" id="metrics"></div>
    <div class="label">Artifacts</div>
    <div class="links" id="links"></div>
    <div class="status" id="exportDir"></div>
  </aside>
</div>
<script>
const state = { sources: [], styles: [], source: '', style: '', filter: 'all', last: null, view: 'single', draft: false, gallery: null, realGallery: null, realSingle: null };
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const pagesLabel = (n) => String(n) + (n === 1 ? ' page' : ' pages');

async function loadCatalog() {
  const data = await fetch('/api/catalog').then(r => r.json());
  state.sources = data.sources; state.styles = data.styles;
  $('exportDir').textContent = data.exportDir ? 'Saves to: ' + data.exportDir : '';
  $('source').innerHTML = state.sources.map(s => '<option value="' + esc(s.key) + '">' + esc(s.key) + ' (' + s.kind + ')</option>').join('');
  const filters = ['all', 'ats', 'editorial', 'modern', '2026'];
  $('filters').innerHTML = filters.map(f => '<button class="chip' + (f === state.filter ? ' on' : '') + '" data-f="' + f + '">' + f + '</button>').join('');
  $('filters').onclick = (e) => { const b = e.target.closest('[data-f]'); if (!b) return; state.filter = b.dataset.f; drawStyles(); if (state.view === 'gallery') (state.draft ? drawGallery() : drawRealGallery()); };
  $('source').onchange = () => { state.source = $('source').value; state.gallery = null; pickStyle(); };
  $('galleryBtn').onclick = toggleGallery;
  $('draftBtn').onclick = toggleDraft;
  $('gallery').onclick = (e) => { if (e.target.closest('a')) return; const c = e.target.closest('.gcard'); if (c) selectGalleryCard(c.dataset.slug); };
  $('gallery').onkeydown = (e) => { if (e.key !== 'Enter' && e.key !== ' ') return; const c = e.target.closest('.gcard'); if (c) { e.preventDefault(); selectGalleryCard(c.dataset.slug); } };
  window.addEventListener('resize', layoutGallery);
  if (window.ResizeObserver) new ResizeObserver(layoutGallery).observe(document.querySelector('.stage'));
  $('export').onclick = () => runExport(state.style);
  $('exportAll').onclick = () => runExport(null);
  if (!state.sources.some(s => s.key === state.source)) state.source = state.sources[0]?.key || '';
  $('source').value = state.source;
  pickStyle();
}
function visibleStyles() {
  return state.styles.filter(s => {
    const kind = state.sources.find(x => x.key === state.source)?.kind || 'resume';
    if (s.kind !== 'both' && s.kind !== kind) return false;
    if (state.filter === 'all') return true;
    if (state.filter === '2026') return (s.tags || []).includes('2026');
    return s.structure === state.filter;
  });
}
function pickStyle() {
  const list = visibleStyles();
  if (!list.some(s => s.slug === state.style)) state.style = list[0]?.slug || '';
  drawStyles();
  if (state.view === 'gallery') loadGallery(); else drawPreview();
}
function drawStyles() {
  const list = visibleStyles();
  $('styles').innerHTML = list.map(s =>
    '<button class="style' + (s.slug === state.style ? ' on' : '') + '" data-slug="' + esc(s.slug) + '">' +
    '<b>' + esc(s.label) + '</b><span>' + esc(s.slug) + (s.ats ? ' · ATS' : '') + '</span></button>').join('');
  $('styles').onclick = (e) => { const b = e.target.closest('[data-slug]'); if (!b) return; state.style = b.dataset.slug; drawStyles(); drawPreview(); };
  const cur = list.find(s => s.slug === state.style);
  $('styleTitle').textContent = cur ? cur.label : '';
  $('styleDesc').textContent = cur ? (cur.description || '') : '';
  drawMetrics();
}
function showRealResult(r) {
  state.last = r;
  $('png').src = r && r.pngUrl ? r.pngUrl : '';
  $('png').hidden = !r || !r.pngUrl;
  $('frame').hidden = !!(r && r.pngUrl);
  $('openPdf').href = r && r.pdfUrl ? r.pdfUrl : '#';
  $('openPdf').hidden = !r || !r.pdfUrl;
  drawMetrics();
}
async function drawPreview() {
  if (!state.source || !state.style) return;
  const source = state.source, style = state.style;
  $('stageTitle').textContent = source + ' · ' + style;
  if (state.draft) {
    $('frame').src = '/api/preview?source=' + encodeURIComponent(source) + '&style=' + encodeURIComponent(style);
    $('frame').hidden = false;
    $('png').hidden = true;
    $('openPdf').hidden = true;
    $('status').textContent = 'HTML DRAFT — not the PDF';
    return;
  }
  const cached = state.realSingle && state.realSingle.source === source && state.realSingle.style === style;
  if (cached) {
    showRealResult(state.realSingle.result);
    $('status').textContent = 'PDF preview (cached) · ' + pagesLabel(state.realSingle.result.pages || 0);
    return;
  }
  $('status').textContent = 'Generating PDF preview…';
  try {
    const params = new URLSearchParams({ source, style });
    const data = await fetch('/api/export?' + params.toString()).then(r => r.json());
    if (data.error) throw new Error(data.error);
    if (state.view !== 'single' || state.source !== source || state.style !== style || state.draft) return;
    const result = data.results[0] || null;
    state.realSingle = { source, style, result };
    showRealResult(result);
    $('status').textContent = 'PDF preview · ' + (result ? pagesLabel(result.pages) : 'no output');
  } catch (e) { $('status').textContent = 'ERROR: ' + e.message; }
}
function toggleDraft() {
  state.draft = !state.draft;
  $('draftBtn').classList.toggle('on', state.draft);
  $('draftBtn').setAttribute('aria-pressed', state.draft ? 'true' : 'false');
  $('draftBtn').textContent = state.draft ? 'HTML draft: ON' : 'HTML draft';
  state.gallery = null;
  if (state.view === 'gallery') loadGallery(); else drawPreview();
}
function toggleGallery() {
  const on = state.view !== 'gallery';
  state.view = on ? 'gallery' : 'single';
  $('galleryBtn').classList.toggle('on', on);
  $('galleryBtn').setAttribute('aria-pressed', on ? 'true' : 'false');
  $('frameWrap').hidden = on;
  $('gallery').hidden = !on;
  if (on) loadGallery(); else drawPreview();
}
function selectGalleryCard(slug) {
  state.style = slug;
  state.view = 'single';
  $('galleryBtn').classList.remove('on');
  $('galleryBtn').setAttribute('aria-pressed', 'false');
  $('frameWrap').hidden = false;
  $('gallery').hidden = true;
  drawStyles();
  drawPreview();
}
function loadGallery() {
  if (!state.source) return;
  const source = state.source;
  if (state.draft) return loadDraftGallery(source);
  if (state.realGallery && state.realGallery.source === source) {
    drawRealGallery();
    $('stageTitle').textContent = source + ' · 10-up PDF previews';
    $('status').textContent = 'PDF previews (cached) · ' + state.realGallery.results.length + ' styles';
    return;
  }
  return loadRealGallery(source);
}
async function loadRealGallery(source) {
  $('status').textContent = 'Generating real previews…';
  try {
    const started = performance.now();
    const data = await fetch('/api/export?source=' + encodeURIComponent(source)).then(r => r.json());
    if (data.error) throw new Error(data.error);
    if (state.view !== 'gallery' || state.source !== source || state.draft) return;
    state.realGallery = { source, results: data.results || [] };
    drawRealGallery();
    $('stageTitle').textContent = source + ' · 10-up PDF previews';
    const ms = Math.round(performance.now() - started);
    $('status').textContent = state.realGallery.results.length + ' PDF previews in ' +
      (ms < 1000 ? ms + ' ms' : (ms / 1000).toFixed(1) + ' s');
  } catch (e) { $('status').textContent = 'ERROR: ' + e.message; }
}
function drawRealGallery() {
  const host = $('gallery');
  host.textContent = '';
  const allowed = new Set(visibleStyles().map(s => s.slug));
  for (const r of (state.realGallery?.results || []).filter(x => allowed.has(x.style))) {
    const meta = state.styles.find(s => s.slug === r.style) || {};
    const card = document.createElement('div');
    card.className = 'gcard' + (r.style === state.style ? ' on' : '');
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.dataset.slug = r.style;
    const head = document.createElement('div');
    head.className = 'gcard-head';
    const title = document.createElement('div');
    title.className = 'gcard-title';
    title.textContent = meta.label || r.style;
    const badges = document.createElement('div');
    badges.className = 'gcard-badges';
    for (const b of [r.ats || meta.ats ? 'ATS' : null, meta.structure]) if (b) {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = b;
      badges.appendChild(badge);
    }
    head.append(title, badges);
    const slug = document.createElement('div');
    slug.className = 'gcard-slug';
    slug.textContent = r.style;
    const view = document.createElement('div');
    view.className = 'gcard-view';
    if (r.pngUrl) {
      const img = document.createElement('img');
      img.className = 'gcard-img';
      img.src = r.pngUrl;
      img.alt = (meta.label || r.style) + ' PDF preview';
      img.loading = 'lazy';
      view.appendChild(img);
    }
    const foot = document.createElement('div');
    foot.className = 'gcard-foot';
    const info = document.createElement('span');
    info.textContent = pagesLabel(r.pages) + (r.fill != null ? ' · ' + (r.fill * 100).toFixed(0) + '% fill' : '');
    foot.appendChild(info);
    if (r.pdfUrl) {
      const link = document.createElement('a');
      link.className = 'gcard-pdf';
      link.href = r.pdfUrl;
      link.target = '_blank';
      link.textContent = 'Open PDF ↗';
      foot.appendChild(link);
    }
    card.append(head, slug, view, foot);
    host.appendChild(card);
  }
  layoutGallery();
}
async function loadDraftGallery(source) {
  $('status').textContent = 'loading HTML draft gallery…';
  try {
    const started = performance.now();
    const data = await fetch('/api/gallery?source=' + encodeURIComponent(source)).then(r => r.json());
    if (data.error) throw new Error(data.error);
    if (state.view !== 'gallery' || state.source !== source || !state.draft) return;
    state.gallery = data.styles || [];
    drawGallery();
    $('stageTitle').textContent = source + ' · HTML DRAFT gallery (not the PDF)';
    $('status').textContent = 'HTML DRAFT — ' + state.gallery.length + ' styles in ' + Math.round(performance.now() - started) + ' ms';
  } catch (e) { $('status').textContent = 'ERROR: ' + e.message; }
}
function drawGallery() {
  const host = $('gallery');
  host.textContent = '';
  const allowed = new Set(visibleStyles().map(s => s.slug));
  for (const g of (state.gallery || []).filter(x => allowed.has(x.slug))) {
    const meta = state.styles.find(s => s.slug === g.slug) || {};
    const width = meta.viewportWidth || 816;
    const card = document.createElement('div');
    card.className = 'gcard' + (g.slug === state.style ? ' on' : '');
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.dataset.slug = g.slug;
    const head = document.createElement('div');
    head.className = 'gcard-head';
    const title = document.createElement('div');
    title.className = 'gcard-title';
    title.textContent = g.label;
    const badges = document.createElement('div');
    badges.className = 'gcard-badges';
    for (const b of [state.draft ? 'HTML DRAFT' : null, g.ats ? 'ATS' : null, g.structure]) if (b) {
      const badge = document.createElement('span');
      badge.className = 'badge' + (b === 'HTML DRAFT' ? ' draft' : '');
      badge.textContent = b;
      badges.appendChild(badge);
    }
    head.append(title, badges);
    const slug = document.createElement('div');
    slug.className = 'gcard-slug';
    slug.textContent = g.slug;
    const view = document.createElement('div');
    view.className = 'gcard-view';
    const frame = document.createElement('iframe');
    frame.className = 'gcard-frame';
    frame.setAttribute('title', 'HTML draft gallery: ' + g.label);
    frame.setAttribute('tabindex', '-1');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.width = width + 'px';
    frame.srcdoc = g.html;
    view.appendChild(frame);
    card.append(head, slug, view);
    host.appendChild(card);
  }
  layoutGallery();
}
function layoutGallery() {
  if (state.view !== 'gallery') return;
  for (const card of $('gallery').children) {
    const frame = card.querySelector('iframe');
    const view = card.querySelector('.gcard-view');
    if (!frame || !view) continue;
    const width = parseFloat(frame.style.width) || 816;
    const scale = Math.min(1, view.clientWidth / width);
    frame.style.transform = 'scale(' + scale + ')';
    view.style.height = Math.round(1056 * scale) + 'px';
  }
}
function drawMetrics() {
  const src = state.sources.find(s => s.key === state.source);
  const contractText = src ? (src.kind === 'resume' ? '1 page (max 2)' : '2 pages (max 2)') : '';
  const rows = src ? [['Source type', src.kind], ['Contract', contractText], ['Min fill', Math.round(src.contract.minFill * 100) + '%']] : [];
  if (state.last) {
    rows.push(['Rendered', pagesLabel(state.last.pages)], ['Fill', state.last.fill != null ? (state.last.fill * 100).toFixed(1) + '%' : '—']);
    rows.push(['Pruned', state.last.pruned + ' bullets'], ['Render time', Math.round(state.last.ms) + ' ms']);
  }
  $('metrics').innerHTML = rows.map(([k, v]) => '<div class="metric"><span>' + esc(k) + '</span><b>' + esc(v) + '</b></div>').join('');
  const links = state.last ? [
    ['PDF', state.last.pdfUrl], ['PNG', state.last.pngUrl]
  ].filter(([, u]) => u) : [];
  $('links').innerHTML = links.length
    ? links.map(([label, url]) => '<a href="' + esc(url) + '" target="_blank">' + label + ' ↗</a>').join('')
    : '<span class="status">Export to generate PDF + PNG</span>';
}
async function runExport(style) {
  $('status').textContent = style ? 'rendering…' : 'generating all PDF previews…';
  const params = new URLSearchParams({ source: state.source });
  if (style) params.set('style', style);
  try {
    const data = await fetch('/api/export?' + params.toString()).then(r => r.json());
    if (data.error) throw new Error(data.error);
    state.last = data.results[0] || null;
    if (!style) state.realGallery = { source: state.source, results: data.results || [] };
    else if (state.last) state.realSingle = { source: state.source, style, result: state.last };
    if (!state.draft) {
      if (state.view === 'gallery') drawRealGallery(); else showRealResult(state.last);
    }
    drawMetrics();
    $('status').textContent = data.results.length + ' render(s) in ' + (data.totalMs / 1000).toFixed(2) + 's';
  } catch (e) { $('status').textContent = 'ERROR: ' + e.message; }
}
const events = new EventSource('/api/events');
events.onmessage = () => { loadCatalog(); };
loadCatalog();
</script>
</body>
</html>`;

export async function startDashboard(options: DashboardOptions = {}): Promise<{ port: number; close: () => void }> {
  const root = options.root ?? ROOT;
  const exportDir = options.outDir ?? resolveExportDir();
  const port = options.port ?? Number(process.env.PORT || 4173);
  const clients = new Set<http.ServerResponse>();
  const broadcast = () => { for (const res of clients) res.write('data: refresh\n\n'); };

  await fsp.mkdir(exportDir, { recursive: true });
  const watchers: fs.FSWatcher[] = [];
  for (const dir of [path.join(root, 'examples'), path.join(root, 'sources/current'), path.join(root, 'designs')]) {
    try {
      const watcher = fs.watch(dir, { recursive: false }, () => broadcast());
      watchers.push(watcher);
    } catch { }
  }

  const server = http.createServer(async (req, res) => {
    const url = parseUrl(req.url || '/');
    try {
      if (url.pathname === '/') return sendText(res, DASH_HTML);
      if (url.pathname === '/api/events') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
        clients.add(res);
        req.on('close', () => clients.delete(res));
        return;
      }
      if (url.pathname === '/api/catalog') {
        const sources = await discoverSources(root);
        return safeJson(res, {
          sources,
          styles: styleProfiles.map((s) => ({
            slug: s.slug, label: s.label, description: s.description, tags: s.tags,
            kind: s.kind, structure: s.structure ?? 'modern', ats: !!s.ats,
            defaultFor: s.defaultFor, fonts: [s.type.bodyFont, s.type.headingFont], colors: s.color,
            viewportWidth: Math.round((8.5 - s.page.ml - s.page.mr) * 96),
          })),
          defaultStyle: { resume: defaultStyleForKind('resume'), cv: defaultStyleForKind('cv') },
          exportDir,
        });
      }
      if (url.pathname === '/api/preview') {
        const sources = await discoverSources(root);
        const key = url.searchParams.get('source') || '';
        const slug = url.searchParams.get('style') || defaultStyleForKind(sourceKind(key));
        const src = sources.find((s) => s.key === key);
        const style = stylesBySlug.get(slug);
        if (!src || !style) return sendText(res, 'Not found: ' + key + ' / ' + slug, 'text/plain', 404);
        const markdown = await fsp.readFile(src.path, 'utf8');
        return sendText(res, previewDoc(markdown, src, style));
      }
      if (url.pathname === '/api/gallery') {
        const sources = await discoverSources(root);
        const key = url.searchParams.get('source') || '';
        const src = sources.find((s) => s.key === key);
        if (!src) return safeJson(res, { error: 'Unknown source: ' + key }, 404);
        const markdown = await fsp.readFile(src.path, 'utf8');
        return safeJson(res, {
          source: src.key,
          styles: stylesForKind(src.kind).map((style) => ({
            slug: style.slug,
            label: style.label,
            html: previewDoc(markdown, src, style),
            ats: !!style.ats,
            structure: style.structure ?? 'modern',
            description: style.description ?? '',
          })),
        });
      }
      if (url.pathname === '/api/export') {
        const sources = await discoverSources(root);
        const key = url.searchParams.get('source') || '';
        const slug = url.searchParams.get('style') || undefined;
        const src = sources.find((s) => s.key === key);
        if (!src) return safeJson(res, { error: 'Unknown source: ' + key }, 404);
        const started = Date.now();
        const tasks = planTasks([{ source: src.path, key: src.key }], slug);
        const results = await renderBatch(tasks, { preview: true, pngDir: exportDir });
        broadcast();
        return safeJson(res, {
          totalMs: Date.now() - started,
          exportDir,
          results: results.map((r) => ({
            source: r.task.key, style: r.task.style.slug, pages: r.pages, fill: r.fill,
            pruned: r.pruned, droppedSection: r.droppedSection, ms: Math.round(r.ms),
            fillError: r.fillError, contractError: r.contractError,
            pdfUrl: '/files/' + encodeURIComponent(path.basename(r.pdfPath)),
            pngUrl: r.task.style.slug
              ? '/files/' + encodeURIComponent(path.basename(r.task.key, '.md') + '.' + r.task.style.slug + '.png')
              : '',
          })),
        });
      }
      if (url.pathname.startsWith('/files/')) {
        const rel = decodeURIComponent(url.pathname.slice('/files/'.length));
        const full = path.resolve(exportDir, rel);
        if (!full.startsWith(path.resolve(exportDir) + path.sep)) return sendText(res, 'Forbidden', 'text/plain', 403);
        const ext = path.extname(full).toLowerCase();
        const type = ext === '.pdf' ? 'application/pdf' : ext === '.png' ? 'image/png' : 'application/octet-stream';
        const data = await fsp.readFile(full);
        res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
        return res.end(data);
      }
      return sendText(res, 'Not found', 'text/plain', 404);
    } catch (err) {
      return safeJson(res, { error: err instanceof Error ? err.message : String(err) }, 500);
    }
  });

  await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));
  const address = server.address();
  const actualPort = typeof address === 'object' && address ? address.port : port;
  console.log('Dashboard: http://127.0.0.1:' + actualPort);
  return {
    port: actualPort,
    close: () => { for (const w of watchers) w.close(); server.close(); },
  };
}
