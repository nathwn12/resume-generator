import fs from 'node:fs/promises';
import { readFileSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { marked } from 'marked';
import type { Page } from 'puppeteer';
import {
  buildCSS, scaleVars, sectionConfig, sectionOrderFor, sourceKind, requiredFill,
  effectiveFit, stylesBySlug, stylesForKind, defaultStyleForKind,
} from './styles.js';
import type { StyleProfile, SectionConfigItem, PageContract } from './styles.js';
import { pruneMarkdown, prunableBulletCount } from './prune.js';
import { closeBrowserIfNoServer, withPages } from './browser-pool.js';
import {
  getCachedRender, getCachedProbe, getCachedPngHash, probeBatch, readInputFingerprint,
  renderKey, sha256, singleflightRender, clearRenderCache,
} from './render-cache.js';
import type { RenderCacheEntry, ProbeCacheEntry } from './render-cache.js';

export interface RenderTask {
  source: string;
  key: string;
  style: StyleProfile;
  outDir?: string;
}

export interface RenderResult {
  task: RenderTask;
  bytes: Uint8Array;
  pages: number;
  ms: number;
  pdfPath: string;
  fill: number | null;
  blank: boolean;
  heading: string;
  outside: number;
  orphans: number;
  spacingScale: number;
  typeScale: number;
  pruned: number;
  droppedSection?: string;
  fillError?: string;
  contractError?: string;
  agentHint?: string;
}

export interface PipelineOptions {
  fit?: boolean;
  prune?: boolean;
  preview?: boolean;
  pngDir?: string;
  concurrency?: number;
  verify?: boolean;
  maxPrunePasses?: number;
}

const FIT_ITERATIONS = 6;
const FIT_EPSILON = 0.006;
const BACKOFF_STEP = 0.01;
const MAX_BACKOFF = 30;
const DEFAULT_CONCURRENCY = Math.min(6, Math.max(2, Math.floor(os.availableParallelism() / 2)));
const CONCURRENCY = Number(process.env.RESUME_CONCURRENCY) > 0
  ? Number(process.env.RESUME_CONCURRENCY)
  : DEFAULT_CONCURRENCY;

export const requiredSections: string[] = sectionConfig.map((s) => s.title);

/** Default export folder: Desktop/resume-generator, else Downloads/resume-generator. */
export function resolveExportDir(): string {
  const home = process.platform === 'win32' && process.env.USERPROFILE
    ? process.env.USERPROFILE
    : os.homedir();
  for (const folder of ['Desktop', 'Downloads']) {
    const candidate = path.join(home, folder);
    try {
      if (statSync(candidate).isDirectory()) return path.join(candidate, 'resume-generator');
    } catch { }
  }
  throw new Error('Could not find Desktop or Downloads. Pass --out <dir> (or choose a save folder) to export.');
}

let contractsCache: { mtimeMs: number; size: number; data: Record<string, Partial<PageContract>> } | null = null;

function loadContracts(): Record<string, Partial<PageContract>> {
  const url = new URL('../sources/contracts.json', import.meta.url);
  const stat = statSync(url);
  if (contractsCache && contractsCache.mtimeMs === stat.mtimeMs && contractsCache.size === stat.size) {
    return contractsCache.data;
  }
  const data = JSON.parse(readFileSync(url, 'utf8')) as Record<string, Partial<PageContract>>;
  contractsCache = { mtimeMs: stat.mtimeMs, size: stat.size, data };
  return data;
}

/** Resume: 1 page preferred, gracefully expands to 2. CV: 2 pages, never more. */
export function pageContract(fileName: string): PageContract {
  const kind = sourceKind(fileName);
  const contracts = loadContracts();
  const entry = contracts[fileName] ?? {};
  if (entry.min !== undefined && entry.max !== undefined) {
    return {
      min: entry.min,
      max: entry.max,
      minFill: entry.minFill ?? (kind === 'cv' ? 0.8 : 0.9),
      overflowMinFill: entry.overflowMinFill ?? 0.7,
    };
  }
  if (kind === 'cv') {
    return { min: 2, max: 2, minFill: entry.minFill ?? 0.8, overflowMinFill: 0.8 };
  }
  return { min: 1, max: 2, minFill: entry.minFill ?? 0.9, overflowMinFill: entry.overflowMinFill ?? 0.7 };
}

export function validateMarkdownStructure(markdown: string, fileName: string): void {
  const missing = requiredSections.filter((section) => !new RegExp('^##\\s+' + section + '$', 'm').test(markdown));
  if (missing.length > 0) {
    throw new Error('Missing required section(s) in ' + fileName + ': ' + missing.join(', '));
  }
}

function orderSections(html: string, order: SectionConfigItem[]): string {
  const blocks: Array<{ title: string; html: string }> = [];
  const rest = html.replace(
    /<section class="[^"]*" data-title="([^"]*)">[\s\S]*?<\/section>/g,
    (match: string, title: string) => { blocks.push({ title, html: match }); return ''; },
  );
  if (blocks.length === 0) return html;
  const ordered: string[] = [];
  for (const section of order) {
    const aliases = section.title === 'Selected Projects' ? ['Selected Projects', 'Projects'] : [section.title];
    for (const alias of aliases) {
      const index = blocks.findIndex((block) => block.title === alias);
      if (index >= 0) ordered.push(blocks.splice(index, 1)[0].html);
    }
  }
  return (rest.trimEnd() + '\n' + ordered.join('\n') +
    (blocks.length ? '\n' + blocks.map((b) => b.html).join('\n') : '')).trimEnd() + '\n';
}

function restructureExperienceHeaders(html: string, ats: boolean): string {
  return html.replace(
    /<h3>([\s\S]*?)<\/h3>\s*<p><strong>([^<]+)<\/strong><\/p>/g,
    (_m, role: string, date: string) => ats
      ? '<div class="exp-head"><span class="exp-role">' + role.trim() + '</span><span class="exp-date">' + date.trim() + '</span></div>'
      : '<div class="exp-head"><div class="exp-role">' + role.trim() + '</div><div class="exp-date">' + date.trim() + '</div></div>',
  );
}

function wrapHeaderMeta(html: string, _ats: boolean): string {
  return html.replace(
    /(<h1>[\s\S]*?<\/h1>)\s*(<p>[\s\S]*?<\/p>)/,
    (_m, heading: string, meta: string) => {
      const content = meta.replace(/^<p>|<\/p>$/g, '');
      const parts = content.split(/<br\s*\/?>/i)
        .flatMap((part) => part.split(/\s*\|\s*/))
        .map((part) => part.trim()).filter(Boolean);
      const metaHtml = parts.map((part, i) =>
        '<span class="meta-line ' + (i === 0 ? 'meta-location' : 'meta-contact') + '">' + part + '</span>').join('');
      return '<div class="resume-header">' + heading + '<div class="name-rule"></div>' +
        '<div class="header-meta">' + metaHtml + '</div></div>';
    },
  );
}

function wrapSections(html: string, ats: boolean, order: SectionConfigItem[]): string {
  const known = new Map<string, string>(sectionConfig.map((s) => [s.title, s.className]));
  if (ats) for (const s of order) known.set(s.title, s.className);
  known.set('Projects', 'projects left-lock');
  return html.replace(/(<h2>([^<]+)<\/h2>)([\s\S]*?)(?=<h2>|$)/gi,
    (match: string, heading: string, rawTitle: string, content: string) => {
      const title = rawTitle.trim();
      const className = known.get(title);
      if (!className && !ats) return match;
      return '<section class="' + (className || 'section') + '" data-title="' + title + '">' + heading + content + '</section>';
    });
}

export function buildBody(markdown: string, style: StyleProfile, kind: 'resume' | 'cv'): string {
  let html: string;
  try { html = marked.parse(markdown) as string; }
  catch (err) { throw new Error('Markdown parse error: ' + (err instanceof Error ? err.message : String(err))); }
  const ats = style.ats === true;
  const shaped = ats ? html.replace(/<div style="page-break-before[^"]*"><\/div>/g, '') : html;
  const body = wrapSections(wrapHeaderMeta(restructureExperienceHeaders(shaped, ats), ats), ats, sectionOrderFor(style, kind));
  return orderSections(body, sectionOrderFor(style, kind));
}

export function htmlDoc(title: string, body: string, style: StyleProfile): string {
  return '<!doctype html>\n<html>\n<head>\n<meta charset="utf-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1" />\n' +
    '<title>' + escapeHtml(title + ' - ' + style.label) + '</title>\n<style>' + buildCSS(style) + '</style>\n' +
    '</head>\n<body>\n<main class="resume">' + body + '</main>\n</body>\n</html>';
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] || c);
}

export function fitGeometry(style: StyleProfile, kind: 'resume' | 'cv'): {
  viewportWidth: number; pageHeight: number; target: number; metric: 'tallest' | 'scrollHeight';
} {
  const pxPerInch = 96;
  const pageHeight = (11 - style.page.mt - style.page.mb) * pxPerInch;
  return {
    viewportWidth: Math.round((8.5 - style.page.ml - style.page.mr) * pxPerInch),
    pageHeight,
    target: kind === 'cv' ? pageHeight * 2.2 : pageHeight * (1 - FIT_EPSILON),
    metric: kind === 'cv' ? 'scrollHeight' : 'tallest',
  };
}

function applyVarsScript(vars: Record<string, string>): { scrollHeight: number; tallest: number } {
  const root = document.documentElement;
  for (const [key, value] of Object.entries(vars)) root.style.setProperty(key, value);
  const body = document.body;
  const scrollHeight = body.scrollHeight;
  const bodyTop = body.getBoundingClientRect().top;
  const cuts: number[] = [];
  for (const element of Array.from(body.querySelectorAll('*'))) {
    const css = getComputedStyle(element) as CSSStyleDeclaration & { pageBreakBefore?: string };
    const before = css.breakBefore || css.pageBreakBefore || '';
    if (before === 'always') cuts.push(element.getBoundingClientRect().top - bodyTop);
    if (element.getAttribute('style') && /page-break-before\s*:\s*always|break-before\s*:\s*always/i.test(element.getAttribute('style')!)) {
      cuts.push(element.getBoundingClientRect().top - bodyTop);
    }
  }
  cuts.sort((a, b) => a - b);
  const bounds = [0, ...cuts, scrollHeight];
  let tallest = 0;
  for (let i = 1; i < bounds.length; i += 1) tallest = Math.max(tallest, bounds[i] - bounds[i - 1]);
  return { scrollHeight, tallest };
}

async function searchFit(page: Page, style: StyleProfile, geometry: { target: number; metric: 'tallest' | 'scrollHeight' }) {
  const fit = effectiveFit(style);
  const target = geometry.target;
  const measure = (s: number, t: number) => page.evaluate(applyVarsScript, scaleVars(style, s, t));
  const over = (probe: { scrollHeight: number; tallest: number }) => probe[geometry.metric] > target;
  const [sMin, sMax] = fit.spacing;
  const [tMin, tMax] = fit.type;
  const grow = async (low: number, high: number, axis: 'spacing' | 'type', s: number, t: number): Promise<number> => {
    for (let i = 0; i < FIT_ITERATIONS; i += 1) {
      const mid = (low + high) / 2;
      const probe = axis === 'spacing' ? await measure(mid, t) : await measure(s, mid);
      if (over(probe)) high = mid; else low = mid;
    }
    return low;
  };
  let spacingScale = sMax;
  let typeScale = 1;
  let probe = await measure(spacingScale, typeScale);
  if (over(probe)) {
    spacingScale = sMin;
    probe = await measure(spacingScale, typeScale);
  }
  if (over(probe)) {
    typeScale = await grow(tMin, 1, 'type', spacingScale, typeScale);
    spacingScale = await grow(spacingScale, sMax, 'spacing', spacingScale, typeScale);
    probe = await measure(spacingScale, typeScale);
  } else if (spacingScale < sMax) {
    spacingScale = await grow(spacingScale, sMax, 'spacing', spacingScale, typeScale);
    probe = await measure(spacingScale, typeScale);
  }
  if (!over(probe) && probe[geometry.metric] < target && typeScale < tMax) {
    typeScale = await grow(typeScale, tMax, 'type', spacingScale, typeScale);
  }
  return { spacingScale, typeScale };
}

async function countPages(bytes: Uint8Array): Promise<number> {
  const { PDFDocument } = await import('pdf-lib');
  const pdf = await PDFDocument.load(bytes);
  return pdf.getPageCount();
}

export interface PdfProbe {
  file: string;
  pages: number;
  fill: number;
  blank: boolean;
  heading: string;
  outside: number;
  orphans: number;
}

export function pdfFillBatch(files: string[]): PdfProbe[] {
  if (files.length === 0) return [];
  const hashByFile = new Map(files.map((file) => [file, '']));
  const probes = probeBatch(files, [], undefined, hashByFile);
  return files.map((file) => ({ file, ...(probes.get(file) ?? {
    pages: 0, fill: 0, blank: false, heading: '', outside: 0, orphans: 0,
  }) }));
}

async function renderOne(page: Page, task: RenderTask, markdownInput: string, options: PipelineOptions): Promise<RenderCacheEntry> {
  const started = performance.now();
  let markdown = markdownInput;
  validateMarkdownStructure(markdown, task.key);
  const kind = sourceKind(task.key);
  const stem = path.basename(task.key, '.md');
  const contract = pageContract(task.key);
  const bounds = effectiveFit(task.style);
  const geometry = fitGeometry(task.style, kind);
  const maxPasses = options.maxPrunePasses ?? 6;
  let pruned = 0;
  let droppedSection: string | undefined;
  let spacingScale = 1;
  let typeScale = 1;
  let bytes: Uint8Array = new Uint8Array();
  let pages = 1;
  let body = buildBody(markdown, task.style, kind);
  let doc = htmlDoc(stem, body, task.style);

  await page.setViewport({ width: geometry.viewportWidth, height: 600 });
  await page.setContent(doc, { waitUntil: 'load' });

  const renderScaled = async (s: number, t: number): Promise<{ bytes: Uint8Array; pages: number }> => {
    await page.evaluate(applyVarsScript, scaleVars(task.style, s, t));
    const pdfBytes = await page.pdf({
      format: 'Letter', printBackground: true,
      margin: { top: '0', right: '0', bottom: '0', left: '0' },
    });
    return { bytes: pdfBytes, pages: await countPages(pdfBytes) };
  };

  for (let pass = 0; pass <= maxPasses; pass += 1) {
    if (options.fit !== false) {
      ({ spacingScale, typeScale } = await searchFit(page, task.style, geometry));
    } else {
      spacingScale = 1; typeScale = 1;
    }
    const rendered = await renderScaled(spacingScale, typeScale);
    bytes = rendered.bytes;
    pages = rendered.pages;

    if (options.fit !== false) {
      for (let step = 0; step < MAX_BACKOFF && pages > contract.max; step += 1) {
        const prevSpacing = spacingScale;
        const prevType = typeScale;
        spacingScale = Math.max(bounds.spacing[0], spacingScale - BACKOFF_STEP);
        typeScale = Math.max(bounds.type[0], typeScale - BACKOFF_STEP);
        if (spacingScale === prevSpacing && typeScale === prevType) break;
        const back = await renderScaled(spacingScale, typeScale);
        bytes = back.bytes;
        pages = back.pages;
      }
    }
    if (pages <= contract.max || options.prune !== true || pass === maxPasses) break;
    const result = pruneMarkdown(markdown, {
      fraction: 0.15,
      allowProjectDrop: prunableBulletCount(markdown) === 0,
    });
    pruned += result.removed.length;
    if (result.droppedSection) droppedSection = result.droppedSection;
    if (result.removed.length === 0 && !result.droppedSection) break;
    markdown = result.markdown;
    body = buildBody(markdown, task.style, kind);
    doc = htmlDoc(stem, body, task.style);
    await page.setContent(doc, { waitUntil: 'load' });
  }

  return {
    bytes, pages, ms: performance.now() - started,
    spacingScale, typeScale, pruned, droppedSection,
  };
}

async function writeOutput(bytes: Uint8Array, targetPath: string): Promise<string> {
  try { await fs.writeFile(targetPath, bytes); return targetPath; }
  catch (error: unknown) {
    const err = error as NodeJS.ErrnoException;
    if (err && (err.code === 'EBUSY' || err.code === 'EPERM')) {
      const ext = path.extname(targetPath);
      const alt = targetPath.slice(0, -ext.length) + '.updated' + ext;
      await fs.writeFile(alt, bytes);
      return alt;
    }
    throw error;
  }
}

export async function renderBatch(tasks: RenderTask[], options: PipelineOptions = {}): Promise<RenderResult[]> {
  if (tasks.length === 0) return [];
  const results: RenderResult[] = new Array(tasks.length);
  const entries: RenderCacheEntry[] = new Array(tasks.length);
  const tempDir = options.verify ? await fs.mkdtemp(path.join(os.tmpdir(), 'resume-gen-')) : undefined;
  const fingerprint = readInputFingerprint();
  const workerCount = Math.min(options.concurrency ?? CONCURRENCY, tasks.length);

  const work = await Promise.all(tasks.map(async (task, index) => {
    const markdown = await fs.readFile(task.source, 'utf8');
    const key = renderKey({
      markdown, fileName: task.key, style: task.style, css: buildCSS(task.style),
      fingerprint, options,
    });
    return { index, task, markdown, key, cached: options.verify ? undefined : getCachedRender(key) };
  }));
  const pending = work.filter((item) => !item.cached);
  const pagesNeeded = Math.min(workerCount, pending.length);
  if (pagesNeeded > 0) {
    await withPages(pagesNeeded, async (pages) => {
      let next = 0;
      const workers = pages.map((page) => (async () => {
        while (true) {
          const item = pending[next++];
          if (!item) return;
          const compute = () => renderOne(page, item.task, item.markdown, options);
          entries[item.index] = options.verify
            ? await compute()
            : await singleflightRender(item.key, compute);
        }
      })());
      const failures = await Promise.all(workers.map((p) => p.then(() => null, (e) => e)));
      if (failures.find(Boolean)) throw failures.find(Boolean);
    });
  }
  for (const item of work) {
    if (item.cached) entries[item.index] = item.cached;
  }

  const outFiles: string[] = [];
  const hashByFile = new Map<string, string>();
  const pngNameByFile = new Map<string, string>();
  for (let index = 0; index < results.length; index += 1) {
    const entry = entries[index];
    const task = tasks[index];
    const stem = path.basename(task.key, '.md');
    const dir = tempDir ?? task.outDir ?? path.join(process.cwd(), 'output/pdf');
    if (!options.verify) await fs.mkdir(dir, { recursive: true });
    const pdfPath = path.join(dir, stem + '.' + task.style.slug + '.pdf');
    const written = options.verify ? pdfPath : await writeOutput(entry.bytes, pdfPath);
    outFiles.push(written);
    hashByFile.set(written, sha256(entry.bytes));
    pngNameByFile.set(written, stem + '.' + task.style.slug);
    results[index] = {
      task, bytes: entry.bytes, pages: entry.pages, ms: entry.ms, pdfPath: written,
      fill: null, blank: false, heading: '', outside: 0, orphans: 0,
      spacingScale: entry.spacingScale, typeScale: entry.typeScale,
      pruned: entry.pruned, droppedSection: entry.droppedSection,
    };
  }

  const missingProbeFiles: string[] = [];
  for (const file of outFiles) {
    if (getCachedProbe(hashByFile.get(file)!) === undefined) missingProbeFiles.push(file);
  }
  const pngDir = options.preview && options.pngDir ? options.pngDir : undefined;
  const previewFiles: string[] = [];
  if (pngDir) {
    await fs.mkdir(pngDir, { recursive: true });
    for (const file of outFiles) {
      const pngPath = path.join(pngDir, pngNameByFile.get(file)! + '.png');
      if (getCachedPngHash(pngPath) !== hashByFile.get(file)) previewFiles.push(file);
    }
  }
  const fileProbes = probeBatch(missingProbeFiles, previewFiles, pngDir, hashByFile, pngNameByFile);

  for (const result of results) {
    const probe: ProbeCacheEntry | undefined = fileProbes.get(result.pdfPath)
      ?? getCachedProbe(hashByFile.get(result.pdfPath)!);
    const contract = pageContract(result.task.key);
    result.pages = probe?.pages ?? result.pages;
    result.fill = probe?.fill ?? null;
    result.blank = probe?.blank ?? false;
    result.heading = probe?.heading ?? '';
    result.outside = probe?.outside ?? 0;
    result.orphans = probe?.orphans ?? 0;
    if (result.pages < contract.min || result.pages > contract.max) {
      result.contractError = result.task.key + ' | ' + result.task.style.label + ' | pages=' + result.pages +
        ' expected ' + contract.min + '-' + contract.max + (result.pruned ? ' (pruned ' + result.pruned + ' bullets)' : '');
    }
    const floor = requiredFill(contract, result.pages);
    if (result.fill !== null && result.fill < floor) {
      result.fillError = result.task.key + ' | ' + result.task.style.label +
        ' | fill=' + (result.fill * 100).toFixed(1) + '% < minFill=' + (floor * 100).toFixed(0) + '%';
    }
  }
  if (tempDir) await fs.rm(tempDir, { recursive: true, force: true });
  for (const result of results) {
    const contract = pageContract(result.task.key);
    if (result.contractError || result.fillError) {
      const bullets = (await fs.readFile(result.task.source, 'utf8')).split(/\r?\n/)
        .filter((line) => /^\s*[-*]\s+\S/.test(line)).length;
      result.agentHint = [
        'Source ' + result.task.key + ' exceeded the ' + contract.min + '-' + contract.max + ' page contract in style ' + result.task.style.slug + '.',
        'Reduce length by ~' + Math.max(1, Math.round((result.pages - contract.max) * 25)) + '% (currently ' + bullets + ' bullets):',
        'shorten the Summary, drop low-impact bullets from older roles, or remove Selected Projects.',
        'Keep all five required ## headings and re-run to regenerate all 10 previews.',
      ].join(' ');
    }
  }
  await closeBrowserIfNoServer();
  return results;
}

export function planTasks(sources: Array<{ source: string; key: string }>, styleSlug?: string): RenderTask[] {
  const tasks: RenderTask[] = [];
  for (const { source, key } of sources) {
    const kind = sourceKind(key);
    let slugs: string[];
    if (styleSlug) {
      const style = stylesBySlug.get(styleSlug);
      if (!style) throw new Error('Unknown style slug: ' + styleSlug);
      if (style.kind !== 'both' && style.kind !== kind) {
        throw new Error('Style ' + styleSlug + ' is ' + style.kind + '-only; cannot render ' + key);
      }
      slugs = [styleSlug];
    } else {
      slugs = stylesForKind(kind).map((s) => s.slug);
      const preferred = stylesForKind(kind).find((s) => s.defaultFor === kind);
      if (preferred) slugs = [preferred.slug, ...slugs.filter((s) => s !== preferred.slug)];
    }
    for (const slug of slugs) tasks.push({ source, key, style: stylesBySlug.get(slug)! });
  }
  return tasks;
}

export { defaultStyleForKind, sourceKind, clearRenderCache };
