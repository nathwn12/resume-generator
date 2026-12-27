import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { styleProfiles, stylesBySlug, stylesForKind, defaultStyleForKind, pageContract, requiredFill, buildCSS } from '../styles.js';
import { buildBody, validateMarkdownStructure } from '../pipeline.js';
import { validateArgv } from '../export-resumes.js';
import { pruneMarkdown, prunableBulletCount } from '../prune.js';

const root = process.cwd();

const EXPECTED_SLUGS = [
  'experiment-professional', 'jakes-resume', 'indeed-simple', 'yale-general', 'mit-template-a',
  'harvard-bullet', 'oxford-said-cv', 'stanford-gsb', 'rezi-compact', 'shrm-executive',
];

test('exactly 10 curated pre-baked styles, all usable for resume and CV', () => {
  assert.equal(styleProfiles.length, 10);
  assert.equal(new Set(styleProfiles.map((s) => s.slug)).size, 10);
  assert.deepEqual(styleProfiles.map((s) => s.slug), EXPECTED_SLUGS);
  assert.equal(styleProfiles.every((s) => s.kind === 'both'), true);
  assert.equal(styleProfiles.every((s) => s.tags?.includes('2026')), true);
  assert.equal(stylesForKind('resume').length, 10);
  assert.equal(stylesForKind('cv').length, 10);
  assert.equal(defaultStyleForKind('resume'), 'experiment-professional');
  assert.equal(defaultStyleForKind('cv'), 'jakes-resume');
  assert.ok(stylesBySlug.has('experiment-professional'));
  assert.ok(stylesBySlug.has('jakes-resume'));
  assert.equal(styleProfiles.some((s) => s.slug.includes('nocturne')), false);
  for (const style of styleProfiles) {
    const css = buildCSS(style);
    assert.match(css, /@page/);
    assert.doesNotMatch(css, /grid-template-columns\s*:\s*repeat\s*\(\s*[2-9]/);
    for (const [name, hex] of Object.entries(style.color)) {
      const match = /^#([0-9a-fA-F]{6})$/.exec(hex);
      assert.ok(match, style.slug + ' color ' + name + ' is not a 6-digit hex: ' + hex);
      const [r, g, b] = [0, 2, 4].map((i) => match[1].slice(i, i + 2).toLowerCase());
      assert.equal(r, g, style.slug + ' color ' + name + ' is not grayscale: ' + hex);
      assert.equal(g, b, style.slug + ' color ' + name + ' is not grayscale: ' + hex);
    }
    for (const match of css.matchAll(/#([0-9a-fA-F]{6})\b/g)) {
      const [r, g, b] = [0, 2, 4].map((i) => match[1].slice(i, i + 2).toLowerCase());
      assert.equal(r, g, style.slug + ' CSS color is not grayscale: #' + match[1]);
      assert.equal(g, b, style.slug + ' CSS color is not grayscale: #' + match[1]);
    }
  }
});

test('contracts: resume 1-2 pages, CV exactly 2 pages max', () => {
  const resume = pageContract('sample-resume.md');
  const cv = pageContract('sample-cv.md');
  assert.deepEqual([resume.min, resume.max], [1, 2]);
  assert.equal(resume.minFill, 0.9);
  assert.equal(requiredFill(resume, 1), 0.9);
  assert.equal(requiredFill(resume, 2), 0.7);
  assert.deepEqual([cv.min, cv.max], [2, 2]);
  assert.equal(requiredFill(cv, 2), 0.8);
});

test('examples contain all required sections and shape into sections', () => {
  for (const name of ['sample-resume.md', 'sample-cv.md']) {
    const md = fs.readFileSync(path.join(root, 'examples', name), 'utf8');
    assert.doesNotThrow(() => validateMarkdownStructure(md, name));
    const style = stylesBySlug.get('experiment-professional')!;
    const body = buildBody(md, style, name.startsWith('CV') ? 'cv' : 'resume');
    assert.match(body, /class="resume-header"/);
    assert.match(body, /data-title="Summary"/);
    assert.match(body, /class="exp-head"/);
  }
});

test('CV section order puts Experience before Technical Skills for every style', () => {
  const md = fs.readFileSync(path.join(root, 'examples/sample-cv.md'), 'utf8');
  for (const style of styleProfiles) {
    const body = buildBody(md, style, 'cv');
    assert.ok(body.indexOf('data-title="Experience"') < body.indexOf('data-title="Technical Skills"'), style.slug);
  }
});

test('validateArgv accepts supported flags and rejects typos', () => {
  assert.throws(() => validateArgv(['--bogus']), /Unknown flag/);
  assert.throws(() => validateArgv(['oops']), /Unrecognized argument/);
  assert.doesNotThrow(() => validateArgv(['--gallery', '--preview', '--style', 'jakes-resume', 'sample-resume.md']));
});

test('pruneMarkdown removes low-priority bullets, protects required sections', () => {
  const md = [
    '# Name', '## Summary', 'Short summary',
    '## Experience', '### Role A', '**2024 - 2025**',
    '- Cut latency by 94% on the main service',
    '- Helped with things and general duties around the office',
    '- Wrote documentation for internal tools and processes',
    '## Technical Skills', '**Languages:** TS',
    '## Education', 'BS CS',
    '## Certifications', 'Example',
  ].join('\n\n');
  assert.equal(prunableBulletCount(md), 3);
  const result = pruneMarkdown(md, { fraction: 0.34 });
  assert.equal(result.removed.length, 1);
  assert.match(result.removed[0], /Helped with things/);
  assert.match(result.markdown, /Cut latency by 94%/);
  assert.match(result.markdown, /## Summary/);
});
