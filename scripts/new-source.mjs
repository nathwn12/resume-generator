import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const title = args.find((a) => !a.startsWith('--'));
const kindArg = args.find((a) => a === 'resume' || a === 'cv');
const kind = kindArg || 'resume';
if (!title) {
  console.error('usage: bun run new -- "<Title>" [resume|cv]');
  process.exit(1);
}
const template = fs.readFileSync(path.join(root, kind === 'cv' ? 'examples/sample-cv.md' : 'examples/sample-resume.md'), 'utf8');
const header = template.slice(0, template.search(/^## /m));
const headings = ['Summary', 'Experience', 'Technical Skills', 'Education', 'Certifications'];
const body = headings.map((h) => '## ' + h + '\n\n<!-- TODO -->\n').join('\n');
const targetName = (kind === 'cv' ? 'CV - ' : 'Resume - ') + title + '.md';
const dir = fs.existsSync(path.join(root, 'sources/current')) ? path.join(root, 'sources/current') : path.join(root, 'examples');
const target = path.join(dir, targetName);
try {
  fs.writeFileSync(target, header + body, { encoding: 'utf8', flag: 'wx' });
} catch (error) {
  if (error.code === 'EEXIST') { console.error('Refusing to overwrite: ' + targetName); process.exit(1); }
  throw error;
}
console.log('Created ' + path.relative(root, target));
console.log('Next: bun run export -- "' + targetName + '" --gallery');
