import fs from 'node:fs/promises';
import path from 'node:path';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { styleProfiles } from './styles.js';
import { renderBatch, planTasks, requiredSections, pageContract, resolveExportDir } from './pipeline.js';
import { startDashboard } from './dashboard.js';

const cwd = process.cwd();
const argv = process.argv.slice(2);

const BOOLEAN_FLAGS = new Set([
  '--preview', '--verify', '--no-fit', '--auto-prune', '--json', '--all', '--gallery',
  '--dashboard', '--serve', '--list', '--help', '-h',
]);
const VALUE_FLAGS = new Set(['--style', '--out', '--sources', '--port', '--png-dir']);

const USAGE = `Usage: node dist/export-resumes.js [options] [file.md ...]

Options:
  --style <slug>     Render only that style (omit to render all 10, preferred first)
  --sources <dir>    Source directory (default: sources/current if present, else examples)
  --out <dir>        PDF output directory (default: Desktop/resume-generator,
                     else Downloads/resume-generator; temp dir with --verify, keeps no PDFs)
  --png-dir <dir>    PNG preview directory (default: Desktop-first export folder when
                     no --out/--gallery/--verify, else output/png/)
  --all              Accepted no-op (all styles render by default)
  --preview          Also write PNG previews
  --gallery          Write the 10 style previews (PDF + PNG) to designs/gallery/
  --verify           Render, check contracts/fill, do not keep PDFs
  --no-fit           Skip scale fitting (contracts still apply)
  --auto-prune       Auto-prune bullets on overflow (off by default: the agent prunes)
  --json             Machine-readable JSON report (agent-friendly)
  --dashboard        Start the live preview dashboard (--port <n>)
  --list             List curated styles
  --help, -h         Show this help

Required Markdown sections: ${requiredSections.join(', ')}
Page contracts: Resume = 1 page preferred, expands to 2 on overflow (90% on 1 page, 70% on 2), CV = 2 pages (>= 80% fill).`;

export function validateArgv(args: string[]): void {
  const unknown: string[] = [];
  const stray: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (VALUE_FLAGS.has(arg)) { i += 1; continue; }
    if (BOOLEAN_FLAGS.has(arg)) continue;
    if (arg.startsWith('-')) unknown.push(arg);
    else if (!arg.toLowerCase().endsWith('.md')) stray.push(arg);
  }
  if (unknown.length) throw new Error('Unknown flag(s): ' + unknown.join(', '));
  if (stray.length) throw new Error('Unrecognized argument(s): ' + stray.join(', '));
}

function valueOf(flag: string): string | undefined {
  const index = argv.indexOf(flag);
  if (index < 0) return undefined;
  const value = argv[index + 1];
  if (!value || value.startsWith('--')) throw new Error(flag + ' requires a value.');
  return value;
}

async function resolveSource(arg: string, roots: string[]): Promise<string> {
  const candidates = [path.resolve(cwd, arg), ...roots.map((r) => path.join(r, path.basename(arg)))];
  for (const candidate of candidates) {
    try { if ((await fs.stat(candidate)).isFile()) return candidate; } catch { }
  }
  throw new Error('Source not found: ' + arg + ' (tried ' + candidates.join(', ') + ')');
}

async function discoverSources(dir: string): Promise<string[]> {
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    return entries.filter((e) => e.isFile() && e.name.toLowerCase().endsWith('.md'))
      .map((e) => path.join(dir, e.name)).sort();
  } catch { return []; }
}

function contractText(min: number, max: number): string {
  return min === max ? String(min) : min + '/' + max;
}

async function main(): Promise<void> {
  if (argv.includes('--help') || argv.includes('-h')) { console.log(USAGE); return; }
  validateArgv(argv);
  const json = argv.includes('--json');
  if (argv.includes('--list')) {
    const rows = styleProfiles.map((s) => ({
      slug: s.slug, label: s.label, kind: s.kind, structure: s.structure ?? 'modern',
      ats: !!s.ats, defaultFor: s.defaultFor ?? '', tags: s.tags ?? [], description: s.description ?? '',
    }));
    if (json) console.log(JSON.stringify(rows, null, 2));
    else for (const r of rows) console.log([r.slug, r.label, r.kind, r.structure, r.ats ? 'ATS' : ''].join(' | '));
    return;
  }
  if (argv.includes('--dashboard') || argv.includes('--serve')) {
    const port = valueOf('--port');
    await startDashboard({ port: port ? Number(port) : undefined });
    return;
  }

  const styleSlug = valueOf('--style');
  const sourcesDir = valueOf('--sources');
  const currentDir = path.join(cwd, 'sources/current');
  const roots = sourcesDir
    ? [resolve(cwd, sourcesDir)]
    : [(await discoverSources(currentDir)).length > 0 ? currentDir : path.join(cwd, 'examples')];

  const positional = argv.filter((arg, i) =>
    arg.toLowerCase().endsWith('.md') && (VALUE_FLAGS.has(argv[i - 1] || '') === false));
  const sources = positional.length > 0
    ? await Promise.all(positional.map((arg) => resolveSource(arg, roots)))
    : await discoverSources(roots[0]);
  if (sources.length === 0) throw new Error('No resume Markdown found. Put files in examples/ or sources/current/, or pass a .md path.');

  const tasks = planTasks(sources.map((source) => ({ source, key: path.basename(source) })), styleSlug);
  const gallery = argv.includes('--gallery');
  const verify = argv.includes('--verify');
  const preview = argv.includes('--preview') || gallery;
  const outFlag = valueOf('--out');
  const pngFlag = valueOf('--png-dir');
  const defaultDir = (!gallery && !verify && !outFlag) ? resolveExportDir() : undefined;
  const pngDir = gallery ? path.join(cwd, 'designs/gallery')
    : (pngFlag ? resolve(cwd, pngFlag) : (defaultDir ?? path.join(cwd, 'output/png')));
  const outDir = gallery ? path.join(cwd, 'designs/gallery')
    : (outFlag ? resolve(cwd, outFlag) : (defaultDir ?? path.join(cwd, 'output/pdf')));
  for (const task of tasks) task.outDir = outDir;

  const started = performance.now();
  const results = await renderBatch(tasks, {
    fit: !argv.includes('--no-fit'),
    prune: argv.includes('--auto-prune'),
    preview,
    pngDir,
    verify,
  });
  const totalMs = performance.now() - started;

  if (json) {
    console.log(JSON.stringify({
      totalMs: Math.round(totalMs),
      results: results.map((r) => ({
        source: r.task.key, style: r.task.style.slug, label: r.task.style.label,
        pages: r.pages, fill: r.fill, spacingScale: Number(r.spacingScale.toFixed(3)),
        typeScale: Number(r.typeScale.toFixed(3)), pruned: r.pruned, droppedSection: r.droppedSection,
        ms: Math.round(r.ms), pdfPath: r.pdfPath, fillError: r.fillError, contractError: r.contractError, agentHint: r.agentHint,
      })),
    }, null, 2));
  } else {
    for (const r of results) {
      const contract = pageContract(r.task.key);
      console.log([
        r.task.key, r.task.style.label, 'pages=' + r.pages,
        'contract=' + contractText(contract.min, contract.max),
        'fill=' + (r.fill === null ? 'SKIP' : (r.fill * 100).toFixed(1) + '%'),
        'pruned=' + r.pruned, Math.round(r.ms) + 'ms',
      ].join(' | '));
      if (!argv.includes('--verify')) console.log('  -> ' + r.pdfPath);
    }
    console.log('Total: ' + results.length + ' renders in ' + (totalMs / 1000).toFixed(3) + 's');
  }

  const failures = results.filter((r) => r.contractError || r.fillError);
  if (failures.length) {
    for (const f of failures) console.error(f.agentHint || f.contractError || f.fillError);
    throw new Error(failures.length + ' render(s) failed the page/fill contract.');
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main().catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
