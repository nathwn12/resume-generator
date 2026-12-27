import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ledger = JSON.parse(fs.readFileSync(path.join(root, 'designs/ledger.json'), 'utf8'));
const { styleProfiles } = await import(pathToFileURL(path.join(root, 'dist/styles.js')).href);
const { buildCSS } = await import(pathToFileURL(path.join(root, 'dist/styles.js')).href);

function check() {
  const found = [];
  const seen = new Set();
  for (const entry of ledger) {
    if (seen.has(entry.slug)) found.push('duplicate ledger entry: ' + entry.slug);
    seen.add(entry.slug);
    if (entry.status !== 'active') found.push('unexpected status: ' + entry.slug);
    if (!['resume', 'cv', 'both'].includes(entry.kind)) found.push('invalid kind: ' + entry.slug);
    if (!styleProfiles.some((s) => s.slug === entry.slug)) found.push('no profile for: ' + entry.slug);
  }
  for (const style of styleProfiles) if (!seen.has(style.slug)) found.push('no ledger entry for: ' + style.slug);
  const slugs = ledger.map((e) => e.slug);
  if (slugs.length !== 10) found.push('expected exactly 10 curated styles, got ' + slugs.length);
  const byLabel = new Map(ledger.map((e) => [e.slug, e.label]));
  for (const style of styleProfiles) {
    if (byLabel.get(style.slug) !== style.label) found.push('label mismatch: ' + style.slug);
    if (!buildCSS(style).includes('@page')) found.push('invalid CSS: ' + style.slug);
  }
  for (const line of found) console.log('VIOLATION ' + line);
  console.log('designs --check: ' + slugs.length + ' styles, ' + found.length + ' violations');
  return found.length === 0;
}

function list() {
  for (const style of styleProfiles) {
    console.log([style.slug, style.label, style.kind, style.structure ?? 'modern',
      style.ats ? 'ATS' : '', style.type.bodyFont, style.description ?? ''].join(' | '));
  }
}

const args = process.argv.slice(2);
if (args.includes('--check')) {
  if (!check()) process.exitCode = 1;
} else if (args.includes('--list')) {
  list();
} else if (args.includes('--gallery')) {
  const index = args.indexOf('--gallery');
  const source = args[index + 1] && !args[index + 1].startsWith('--') ? args[index + 1] : 'examples/sample-resume.md';
  const result = spawnSync(process.execPath, [path.join(root, 'dist/export-resumes.js'), source, '--gallery'], {
    cwd: root, stdio: 'inherit',
  });
  process.exitCode = result.status ?? 1;
} else {
  console.log('usage: node scripts/designs.mjs [--check|--list|--gallery [file.md]]');
  process.exitCode = 1;
}
