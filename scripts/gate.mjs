import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const steps = [];

function run(name, command, args) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' });
  const ok = result.status === 0;
  steps.push(name + '=' + (ok ? 'PASS' : 'FAIL'));
  if (!ok) {
    console.log('[gate] FAIL at ' + name + ' (' + command + ' ' + args.join(' ') + ')');
    process.exit(1);
  }
  return result;
}

console.log('[gate] 1/6 typescript build');
run('tsc', 'bun', ['run', 'build']);
console.log('[gate] 2/6 tests');
run('tests', 'bun', ['run', 'test']);
console.log('[gate] 3/6 design catalog');
run('designs', process.execPath, [path.join(root, 'scripts/designs.mjs'), '--check']);
console.log('[gate] 4/6 export 10 previews for both examples');
run('export', process.execPath, [path.join(root, 'dist/export-resumes.js'),
  'examples/sample-resume.md', 'examples/sample-cv.md', '--out', path.join(root, 'output/pdf')]);
console.log('[gate] 5/6 contract verification');
run('contracts', process.execPath, [path.join(root, 'scripts/contracts.mjs'), '--check']);
console.log('[gate] 6/6 pdf sanity');
const probe = spawnSync('py', ['-3.13', '-c', 'import fitz'], { cwd: root, encoding: 'utf8' });
if (probe.status !== 0) {
  console.log('[gate] pdf-sanity SKIP: py -3.13 cannot import fitz (' + (probe.stderr || '').trim() + ')');
  steps.push('pdf-sanity=SKIP');
} else {
  const pdfDir = path.join(root, 'output/pdf');
  const pdfs = fs.existsSync(pdfDir)
    ? fs.readdirSync(pdfDir).filter((f) => f.toLowerCase().endsWith('.pdf')).map((f) => path.join(pdfDir, f))
    : [];
  if (pdfs.length === 0) {
    console.log('[gate] FAIL at pdf-sanity: no PDFs in output/pdf');
    process.exit(1);
  }
  const result = spawnSync('py', ['-3.13', path.join(root, 'scripts/pdf-fill.py'), ...pdfs], {
    cwd: root, stdio: 'inherit',
  });
  if (result.status !== 0) { steps.push('pdf-sanity=FAIL'); process.exit(1); }
  steps.push('pdf-sanity=PASS');
}
console.log('[gate] ' + steps.join(' | '));
