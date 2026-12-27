import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import type { StyleProfile } from './styles.js';

/** Content-addressed LRU cache + singleflight for rendered PDFs and PyMuPDF probes. */

export const PIPELINE_VERSION = '2026-12-27-pdf-probe-v1';
const MAX_ENTRIES = 64;

export interface RenderCacheEntry {
  bytes: Uint8Array;
  pages: number;
  ms: number;
  spacingScale: number;
  typeScale: number;
  pruned: number;
  droppedSection?: string;
}

export interface ProbeCacheEntry {
  pages: number;
  fill: number;
  blank: boolean;
  heading: string;
  outside: number;
  orphans: number;
}

class Lru<K, V> {
  private readonly map = new Map<K, V>();
  constructor(private readonly limit: number) { }
  get(key: K): V | undefined {
    const value = this.map.get(key);
    if (value !== undefined) {
      this.map.delete(key);
      this.map.set(key, value);
    }
    return value;
  }
  set(key: K, value: V): void {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, value);
    while (this.map.size > this.limit) {
      const oldest = this.map.keys().next().value;
      if (oldest === undefined) break;
      this.map.delete(oldest);
    }
  }
  clear(): void { this.map.clear(); }
}

const renderLru = new Lru<string, RenderCacheEntry>(MAX_ENTRIES);
const probeLru = new Lru<string, ProbeCacheEntry>(MAX_ENTRIES);
const inflight = new Map<string, Promise<RenderCacheEntry>>();
const pngHashes = new Map<string, string>();

export function sha256(...parts: Array<string | Uint8Array>): string {
  const hash = createHash('sha256');
  for (const part of parts) hash.update(part);
  return hash.digest('hex');
}

/** Fingerprint of all inputs outside the individual markdown/style (read fresh every batch). */
export function readInputFingerprint(): string {
  const root = process.cwd();
  const tokens = readFileSync(path.join(root, 'designs/tokens.json'));
  const contracts = readFileSync(path.join(root, 'sources/contracts.json'));
  return sha256(PIPELINE_VERSION, tokens, contracts);
}

export function renderKey(input: {
  markdown: string;
  fileName: string;
  style: StyleProfile;
  css: string;
  fingerprint: string;
  options: { fit?: boolean; prune?: boolean; maxPrunePasses?: number };
}): string {
  return sha256(
    input.fingerprint,
    input.fileName,
    input.style.slug,
    input.css,
    input.markdown,
    JSON.stringify([
      input.options.fit !== false,
      input.options.prune === true,
      input.options.maxPrunePasses ?? 6,
    ]),
  );
}

export function getCachedRender(key: string): RenderCacheEntry | undefined {
  return renderLru.get(key);
}

export function singleflightRender(
  key: string,
  compute: () => Promise<RenderCacheEntry>,
): Promise<RenderCacheEntry> {
  const hit = renderLru.get(key);
  if (hit) return Promise.resolve(hit);
  const active = inflight.get(key);
  if (active) return active;
  const promise = compute().then((entry) => {
    renderLru.set(key, entry);
    return entry;
  }).finally(() => {
    inflight.delete(key);
  });
  inflight.set(key, promise);
  return promise;
}

export function getCachedProbe(hash: string): ProbeCacheEntry | undefined {
  return probeLru.get(hash);
}

export function getCachedPngHash(pngPath: string): string | undefined {
  return pngHashes.get(pngPath);
}

/** One merged Python invocation: probe TSV lines + stacked PNGs for requested files. */
export function probeBatch(
  files: string[],
  previewFiles: string[],
  pngDir: string | undefined,
  hashByFile: Map<string, string>,
  pngNameByFile?: Map<string, string>,
): Map<string, ProbeCacheEntry> {
  const probes = new Map<string, ProbeCacheEntry>();
  const all = Array.from(new Set([...files, ...previewFiles]));
  if (all.length === 0) return probes;
  const args = ['-3.13', path.join(process.cwd(), 'scripts/pdf-probe.py'), ...all];
  if (previewFiles.length > 0) args.push('--preview', ...previewFiles);
  const result = spawnSync('py', args, {
    cwd: process.cwd(),
    encoding: 'utf8',
    env: pngDir ? { ...process.env, PREVIEW_OUT_DIR: pngDir } : process.env,
  });
  for (const line of (result.stdout || '').trim().split(/\r?\n/).filter(Boolean)) {
    const [file, pages, fill, blank, heading, outside, orphans] = line.split('\t');
    const entry: ProbeCacheEntry = {
      pages: Number(pages),
      fill: Number(fill),
      blank: blank === '1',
      heading: heading || '',
      outside: Number(outside),
      orphans: Number(orphans),
    };
    probes.set(file, entry);
    const hash = hashByFile.get(file);
    if (hash) probeLru.set(hash, entry);
  }
  if (probes.size > 0) {
    for (const file of previewFiles) {
      const hash = hashByFile.get(file);
      if (!hash || !probes.has(file)) continue;
      const stem = (pngNameByFile?.get(file) ?? path.basename(file, path.extname(file))) + '.png';
      const pngPath = pngDir ? path.join(pngDir, stem) : path.join(path.dirname(file), stem);
      if (existsSync(pngPath)) {
        if (pngHashes.size >= MAX_ENTRIES && !pngHashes.has(pngPath)) pngHashes.clear();
        pngHashes.set(pngPath, hash);
      }
    }
  }
  return probes;
}

export function clearRenderCache(): void {
  renderLru.clear();
  probeLru.clear();
  pngHashes.clear();
}
