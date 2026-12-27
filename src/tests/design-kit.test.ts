import test from 'node:test';
import assert from 'node:assert/strict';

import { defineDesign, validateDesign } from '../design-kit.js';
import type { DesignSpec } from '../design-kit.js';
import { buildCSS } from '../styles.js';
import { tokens, snap, isToken } from '../tokens.js';

let counter = 0;

function makeSpec(tokenPatch: Partial<DesignSpec['tokens']> = {}, kind: DesignSpec['kind'] = 'resume'): DesignSpec {
  counter += 1;
  return {
    id: 'probe-' + counter,
    label: 'Probe ' + counter,
    kind,
    structure: 'ats',
    identity: {
      bodyFont: 'Arial, sans-serif',
      headingFont: 'Arial, sans-serif',
      colors: { text: '#000000', heading: '#000000', rule: '#000000', muted: '#333333', accent: '#000000' },
    },
    tokens: {
      body: 11, meta: 10, h1: 22, h2: 12, h3: 11, summary: 10.5,
      lineHeight: 1.2, margins: 0.5, ...tokenPatch,
    },
  };
}

test('margins expand: a single number fills all sides and a tuple maps mt/mr/mb/ml', () => {
  assert.deepEqual(defineDesign(makeSpec({ margins: 0.5 })).page, { mt: 0.5, mr: 0.5, mb: 0.5, ml: 0.5 });
  assert.deepEqual(defineDesign(makeSpec({ margins: [0.35, 0.4, 0.5, 0.6] })).page,
    { mt: 0.35, mr: 0.4, mb: 0.5, ml: 0.6 });
});

test('resume and CV orders differ in skills/experience position', () => {
  const resume = defineDesign(makeSpec({}, 'resume'));
  const cv = defineDesign(makeSpec({}, 'cv'));
  assert.equal(resume.sectionOrder?.[1].title, 'Technical Skills');
  assert.equal(cv.sectionOrder?.[1].title, 'Experience');
});

test('validateDesign enforces tokens, single column, visible text and ATS rules', () => {
  const profile = defineDesign(makeSpec());
  assert.ok(validateDesign(profile, makeSpec({ spacing: { sectionTop: 7 } })).includes('token spacing.sectionTop=7'));
  assert.throws(() => defineDesign(makeSpec({ body: 13.5 })), /token type\.body=13\.5/);
  assert.throws(() => defineDesign({
    ...makeSpec(),
    identity: { ...makeSpec().identity, css: '.skill-grid { grid-template-columns: repeat(2, 1fr); }' },
  }), /single column/);
  assert.throws(() => defineDesign({
    ...makeSpec(),
    identity: { ...makeSpec().identity, css: '.x { display: none; }' },
  }), /may not hide text/);
  assert.throws(() => defineDesign({
    ...makeSpec(),
    identity: { ...makeSpec().identity, css: 'h2 { text-transform: uppercase; }' },
  }), /uppercase is forbidden/);
  assert.equal(buildCSS(profile).includes('@page'), true);
});

test('token scales match designs/tokens.json and snap/isToken behave on them', () => {
  assert.deepEqual(tokens.spacingPt, [1.5, 2, 3, 4, 6, 8, 10, 12, 16, 20]);
  assert.deepEqual(tokens.typePt, [9.5, 10, 10.5, 11, 11.5, 12, 13, 14, 16, 22, 24]);
  assert.deepEqual(tokens.lineHeight, [1.2, 1.25, 1.3, 1.35]);
  assert.deepEqual(tokens.marginIn, [0.35, 0.4, 0.45, 0.5, 0.55, 0.6]);
  assert.deepEqual(tokens.rulePt, [0.5, 0.75, 1, 1.5]);
  assert.equal(snap(7, tokens.spacingPt), 8);
  assert.equal(isToken(11, tokens.typePt), true);
  assert.equal(isToken(13, tokens.typePt), true);
});
