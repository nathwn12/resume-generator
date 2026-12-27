import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const contracts = JSON.parse(fs.readFileSync(path.join(root, 'sources/contracts.json'), 'utf8'));
const problems = [];
for (const [name, range] of Object.entries(contracts)) {
  if (!Number.isInteger(range.min) || !Number.isInteger(range.max) || range.min < 1 || range.min > range.max) {
    problems.push('invalid contract for ' + name + ': ' + JSON.stringify(range));
  }
}
for (const problem of problems) console.log('VIOLATION ' + problem);
console.log('contracts.json: ' + Object.keys(contracts).length + ' entries, ' + problems.length + ' violations');
if (problems.length) process.exit(1);
if (!process.argv.includes('--check')) { console.log('usage: node scripts/contracts.mjs --check'); process.exit(1); }
const run = spawnSync(process.execPath, [path.join(root, 'dist/export-resumes.js'), '--verify', 'examples/sample-resume.md', 'examples/sample-cv.md'], {
  cwd: root, stdio: 'inherit',
});
process.exitCode = run.status ?? 1;
