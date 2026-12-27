import { defineDesign } from './design-kit.js';
import type { StyleProfile } from './styles.js';

const SANS = 'Calibri, Aptos, "Segoe UI", Arial, sans-serif';
const HELV = 'Arial, "Helvetica Neue", Helvetica, sans-serif';
const SERIF = 'Cambria, Georgia, "Times New Roman", serif';
const GEORGIA = 'Georgia, Cambria, "Times New Roman", serif';
const TIMES = '"Times New Roman", Cambria, Georgia, serif';
const MERRIWEATHER = '"Merriweather", Georgia, Cambria, "Times New Roman", serif';

const FLAT_SKILLS = `
  .skill-grid { display: block; margin-bottom: 3pt; }
  .skill-card { display: block; border: none; padding: 0; margin-bottom: 1.5pt; background: transparent; }
  .skill-card strong { display: inline; margin-right: 3pt; font-size: inherit; }
  .skill-card span { display: inline; font-size: inherit; }
`;

const ATS_BASE = `
  html, body { background: #FFFFFF; color: #000000; font-variant-ligatures: none;
    font-feature-settings: "liga" 0, "dlig" 0, "hlig" 0, "calt" 0; }
  .header-meta { display: flex; flex-wrap: wrap; color: #000000; gap: 1pt 8pt; }
  .header-meta .meta-line { display: inline; }
  .exp-head { display: flex; justify-content: space-between; align-items: baseline; gap: 10pt; }
  ${FLAT_SKILLS}
`;

export const catalog: StyleProfile[] = [
  defineDesign({
    id: 'experiment-professional',
    label: 'Experiment Professional',
    kind: 'both',
    structure: 'editorial',
    defaultFor: 'resume',
    description: 'Refined serif editorial with wide margins and a restrained single hairline rule. The adopted default.',
    tags: ['2026', 'default', 'editorial', 'serif', '1-page', '2-page'],
    fit: { spacing: [0.92, 1.45], type: [0.92, 1.06] },
    identity: {
      bodyFont: SERIF,
      headingFont: SERIF,
      colors: { text: '#222222', heading: '#000000', rule: '#BBBBBB', muted: '#555555', accent: '#000000' },
      css: `
        h2 { text-transform: uppercase; letter-spacing: 0.6pt; border-bottom: 0.75pt solid #BBBBBB; }
        .name-rule { width: 100%; border-bottom: 1pt solid #000000; }
        .exp-role { color: #000000; }
      `,
    },
    tokens: {
      body: 11, meta: 10, h1: 22, h2: 12, h3: 11.5, summary: 11, lineHeight: 1.25, margins: 0.5,
      spacing: { h1Bottom: 2, headerBottom: 6, sectionTop: 10, sectionBottom: 3, paragraphBottom: 3,
        listBottom: 3, bulletBottom: 1.5, roleTop: 4, roleBottom: 1.5, leftIndent: 16 },
    },
  }),

  defineDesign({
    id: 'jakes-resume',
    label: "Jake's Resume",
    kind: 'both',
    structure: 'ats',
    defaultFor: 'cv',
    description: 'MIT open-source LaTeX resume (jakegut/resume, after sb2nov; \\pdfgentounicode=1): Georgia all-small-caps centered masthead, ruled small-caps section heads, inline role/date.',
    tags: ['2026', 'ats', 'jakes-resume', 'cv-default', 'serif', 'monochrome', '1-page', '2-page'],
    identity: {
      bodyFont: GEORGIA,
      headingFont: GEORGIA,
      colors: { text: '#000000', heading: '#000000', rule: '#000000', muted: '#000000', accent: '#000000' },
      css: `
        ${ATS_BASE}
        h1 { text-align: center; font-variant-caps: all-small-caps; font-weight: 700; letter-spacing: 0; }
        .header-meta { justify-content: center; gap: 1pt 4pt; }
        .name-rule { border-bottom: none; margin-bottom: 0; }
        h2 { text-align: left; font-variant-caps: all-small-caps; text-transform: none; letter-spacing: 0;
          font-weight: 700; border-bottom: 0.75pt solid #000000; }
        .exp-head { justify-content: space-between; }
        .exp-date { font-weight: 400; }
        p, li { color: #000000; }
        @media print { h2, h3, .exp-head, .company-line { break-after: avoid; } li, p { break-inside: avoid; } }
      `,
    },
    tokens: {
      body: 10.5, meta: 9.5, h1: 24, h2: 12, h3: 10.5, summary: 10.5, lineHeight: 1.2, margins: 0.5,
      spacing: { h1Bottom: 2, headerBottom: 8, sectionTop: 10, sectionBottom: 3, paragraphBottom: 2,
        listBottom: 3, bulletBottom: 2, roleTop: 6, roleBottom: 1.5, leftIndent: 12 },
    },
  }),

  defineDesign({
    id: 'indeed-simple',
    label: 'Indeed Simple',
    kind: 'both',
    structure: 'modern',
    description: 'Indeed official Simple resume template (.docx): Arial body, centered Georgia name, bold uppercase rule-free section heads, inline role/date.',
    tags: ['2026', 'modern', 'indeed', 'simple', 'sans', '1-page', '2-page'],
    identity: {
      bodyFont: HELV,
      headingFont: HELV,
      colors: { text: '#000000', heading: '#000000', rule: '#000000', muted: '#000000', accent: '#000000' },
      css: `
        ${ATS_BASE}
        h1 { text-align: center; font-family: ${GEORGIA}; font-weight: 700; letter-spacing: 0; }
        .header-meta { justify-content: center; gap: 1pt 4pt; }
        .name-rule { border-bottom: none; margin-bottom: 0; }
        h2 { text-align: left; text-transform: uppercase; font-weight: 700; letter-spacing: 0.4pt;
          border-bottom: none; padding-bottom: 0; }
        .exp-head { justify-content: flex-start; gap: 10pt; }
        .exp-role { font-weight: 700; }
        .exp-date { font-weight: 400; }
        p, li { color: #000000; }
      `,
    },
    tokens: {
      body: 11, meta: 10.5, h1: 22, h2: 11, h3: 11, summary: 11, lineHeight: 1.25, margins: 0.6,
      spacing: { h1Bottom: 2, headerBottom: 8, sectionTop: 10, sectionBottom: 3, paragraphBottom: 3,
        listBottom: 3, bulletBottom: 1.5, roleTop: 4, roleBottom: 1.5, leftIndent: 16 },
    },
  }),

  defineDesign({
    id: 'yale-general',
    label: 'Yale General',
    kind: 'both',
    structure: 'modern',
    description: 'Yale College General Resume Template v.1 (Yale OCS, .docx): Times New Roman, uppercase name, bold italic pipe-separated contact, ruled small-caps heads, italic roles.',
    tags: ['2026', 'modern', 'yale', 'ocs', 'serif', '1-page', '2-page'],
    identity: {
      bodyFont: TIMES,
      headingFont: TIMES,
      colors: { text: '#000000', heading: '#000000', rule: '#000000', muted: '#000000', accent: '#000000' },
      css: `
        ${ATS_BASE}
        h1 { text-align: left; text-transform: uppercase; font-weight: 700; letter-spacing: 0.4pt; }
        .header-meta { justify-content: flex-start; font-size: 11pt; font-style: italic; font-weight: 700; gap: 1pt 4pt; }
        .name-rule { border-bottom: none; margin-bottom: 0; }
        h2 { text-align: left; font-weight: 700; font-variant-caps: all-small-caps; text-transform: none;
          letter-spacing: 0.3pt; border-bottom: 0.75pt solid #000000; }
        .exp-head { justify-content: space-between; }
        .exp-role { font-style: italic; }
        .exp-date { font-weight: 400; }
        p, li { color: #000000; }
      `,
    },
    tokens: {
      body: 11, meta: 10.5, h1: 16, h2: 11, h3: 11, summary: 11, lineHeight: 1.2, margins: 0.5,
      spacing: { h1Bottom: 2, headerBottom: 6, sectionTop: 10, sectionBottom: 3, paragraphBottom: 2,
        listBottom: 3, bulletBottom: 1.5, roleTop: 4, roleBottom: 1.5, leftIndent: 16 },
    },
  }),

  defineDesign({
    id: 'mit-template-a',
    label: 'MIT Template A',
    kind: 'both',
    structure: 'editorial',
    description: 'MIT CAPD Template A (.docx): centered Times name, full-width hairline rule, 14pt bold title-case ruled sections, bold role left and regular date right.',
    tags: ['2026', 'editorial', 'mit', 'capd', 'serif', '1-page', '2-page'],
    identity: {
      bodyFont: TIMES,
      headingFont: TIMES,
      colors: { text: '#000000', heading: '#000000', rule: '#000000', muted: '#000000', accent: '#000000' },
      css: `
        ${ATS_BASE}
        h1 { text-align: center; font-weight: 700; letter-spacing: 0; }
        .header-meta { justify-content: center; gap: 1pt 4pt; }
        .name-rule { width: 100%; border-bottom: 0.5pt solid #000000; }
        h2 { text-align: left; font-weight: 700; text-transform: none; letter-spacing: 0;
          border-bottom: 0.5pt solid #000000; }
        .exp-head { justify-content: space-between; }
        .exp-role { font-weight: 700; }
        .exp-date { font-weight: 400; }
        p, li { color: #000000; }
      `,
    },
    tokens: {
      body: 11, meta: 10.5, h1: 16, h2: 14, h3: 11.5, summary: 11, lineHeight: 1.2, margins: 0.6,
      spacing: { h1Bottom: 2, headerBottom: 6, sectionTop: 10, sectionBottom: 3, paragraphBottom: 2,
        listBottom: 3, bulletBottom: 1.5, roleTop: 4, roleBottom: 1.5, leftIndent: 16 },
    },
  }),

  defineDesign({
    id: 'harvard-bullet',
    label: 'Harvard Bullet',
    kind: 'both',
    structure: 'ats',
    description: 'Harvard MCCS Bullet Point Resume Template (.docx): Calibri 11pt uniform typography, centered bold name and title-case headings, no rules, dates right.',
    tags: ['2026', 'ats', 'harvard', 'mccs', 'sans', '1-page', '2-page'],
    identity: {
      bodyFont: SANS,
      headingFont: SANS,
      colors: { text: '#000000', heading: '#000000', rule: '#000000', muted: '#000000', accent: '#000000' },
      css: `
        ${ATS_BASE}
        h1 { text-align: center; font-weight: 700; letter-spacing: 0; }
        .header-meta { justify-content: center; gap: 1pt 4pt; }
        .name-rule { border-bottom: none; margin-bottom: 0; }
        h2 { text-align: center; font-weight: 700; text-transform: none; letter-spacing: 0;
          border-bottom: none; padding-bottom: 0; }
        .exp-head { justify-content: space-between; }
        .exp-date { font-weight: 400; }
        p, li { color: #000000; }
      `,
    },
    tokens: {
      body: 11, meta: 10.5, h1: 14, h2: 11, h3: 11, summary: 11, lineHeight: 1.2, margins: 0.4,
      spacing: { h1Bottom: 2, headerBottom: 6, sectionTop: 10, sectionBottom: 3, paragraphBottom: 2,
        listBottom: 3, bulletBottom: 1.5, roleTop: 4, roleBottom: 1.5, leftIndent: 16 },
    },
  }),

  defineDesign({
    id: 'oxford-said-cv',
    label: 'Oxford Saïd CV',
    kind: 'both',
    structure: 'ats',
    description: 'Oxford Saïd Business School CV template (PDF): Arial, centered name over hairline rule, dates-left/org-right entry tab grid, indented bullets.',
    tags: ['2026', 'ats', 'oxford-said', 'cv', 'dates-left', 'sans', '1-page', '2-page'],
    identity: {
      bodyFont: HELV,
      headingFont: HELV,
      colors: { text: '#000000', heading: '#000000', rule: '#000000', muted: '#000000', accent: '#000000' },
      css: `
        ${ATS_BASE}
        h1 { text-align: center; font-weight: 700; letter-spacing: 0; }
        .header-meta { justify-content: center; gap: 1pt 4pt; }
        .name-rule { border-bottom: 0.5pt solid #000000; }
        h2 { text-align: left; font-weight: 700; text-transform: none; letter-spacing: 0;
          border-bottom: 0.5pt solid #000000; }
        .exp-head { flex-direction: row-reverse; justify-content: space-between; align-items: baseline; }
        .exp-date { font-weight: 700; }
        .exp-role { font-style: italic; }
        ul { padding-left: 20pt; }
        p, li { color: #000000; }
      `,
    },
    tokens: {
      body: 10, meta: 9.5, h1: 12, h2: 10.5, h3: 10, summary: 10, lineHeight: 1.2, margins: 0.6,
      spacing: { h1Bottom: 2, headerBottom: 6, sectionTop: 10, sectionBottom: 3, paragraphBottom: 2,
        listBottom: 3, bulletBottom: 1.5, roleTop: 4, roleBottom: 1.5, leftIndent: 20 },
    },
  }),

  defineDesign({
    id: 'stanford-gsb',
    label: 'Stanford GSB',
    kind: 'both',
    structure: 'ats',
    description: 'Stanford Graduate School of Business Resume Template (.docx): centered all-small-caps name, centered contact, underlined regular-weight section heads, dates right.',
    tags: ['2026', 'ats', 'stanford', 'gsb', 'sans', '1-page', '2-page'],
    identity: {
      bodyFont: SANS,
      headingFont: SANS,
      colors: { text: '#000000', heading: '#000000', rule: '#000000', muted: '#000000', accent: '#000000' },
      css: `
        ${ATS_BASE}
        h1 { text-align: center; font-variant-caps: all-small-caps; font-weight: 700; letter-spacing: 0.6pt; }
        .header-meta { justify-content: center; gap: 1pt 4pt; }
        .name-rule { border-bottom: none; margin-bottom: 0; }
        h2 { text-align: left; font-weight: 400; text-transform: none; letter-spacing: 0;
          text-decoration: underline; text-underline-offset: 2pt; border-bottom: none; padding-bottom: 0; }
        .exp-head { justify-content: space-between; }
        .exp-date { font-weight: 400; }
        p, li { color: #000000; }
      `,
    },
    tokens: {
      body: 11, meta: 10.5, h1: 16, h2: 11, h3: 11, summary: 11, lineHeight: 1.2, margins: 0.6,
      spacing: { h1Bottom: 2, headerBottom: 6, sectionTop: 10, sectionBottom: 3, paragraphBottom: 2,
        listBottom: 3, bulletBottom: 1.5, roleTop: 4, roleBottom: 1.5, leftIndent: 16 },
    },
  }),

  defineDesign({
    id: 'rezi-compact',
    label: 'Rezi Compact',
    kind: 'both',
    structure: 'modern',
    description: 'Rezi Compact resume template (.docx): Merriweather, centered 22pt name, bold uppercase ruled heads, single-line inline role/company/date entry row.',
    tags: ['2026', 'modern', 'rezi', 'compact', 'serif', '1-page', '2-page'],
    identity: {
      bodyFont: MERRIWEATHER,
      headingFont: MERRIWEATHER,
      colors: { text: '#000000', heading: '#000000', rule: '#000000', muted: '#000000', accent: '#000000' },
      css: `
        ${ATS_BASE}
        h1 { text-align: center; font-weight: 700; letter-spacing: 0; }
        .header-meta { justify-content: center; gap: 1pt 4pt; }
        .name-rule { border-bottom: none; margin-bottom: 0; }
        h2 { text-align: left; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5pt;
          border-bottom: 0.75pt solid #000000; }
        .exp-head { justify-content: flex-start; flex-wrap: wrap; gap: 2pt 6pt; }
        .exp-role { font-weight: 700; }
        .exp-date { font-weight: 400; font-size: 9.5pt; }
        p, li { color: #000000; }
      `,
    },
    tokens: {
      body: 10, meta: 9.5, h1: 22, h2: 11.5, h3: 10.5, summary: 10, lineHeight: 1.2, margins: 0.5,
      spacing: { h1Bottom: 2, headerBottom: 6, sectionTop: 10, sectionBottom: 3, paragraphBottom: 2,
        listBottom: 3, bulletBottom: 1.5, roleTop: 4, roleBottom: 1.5, leftIndent: 16 },
    },
  }),

  defineDesign({
    id: 'shrm-executive',
    label: 'SHRM Executive',
    kind: 'both',
    structure: 'editorial',
    description: 'SHRM executive resume sample + Spencer Stuart retained-search standard (PDF/fonts): Arial, left uppercase name with 1pt masthead rule, two-line contact, leadership standfirst, bold achievement lead-ins.',
    tags: ['2026', 'editorial', 'shrm', 'executive', 'leadership', 'sans', '1-page', '2-page'],
    identity: {
      bodyFont: HELV,
      headingFont: HELV,
      colors: { text: '#000000', heading: '#000000', rule: '#000000', muted: '#000000', accent: '#000000' },
      css: `
        ${ATS_BASE}
        h1 { text-align: left; text-transform: uppercase; font-weight: 700; letter-spacing: 1pt; }
        .header-meta { display: block; text-align: left; }
        .header-meta .meta-line { display: block; }
        .name-rule { border-bottom: 1pt solid #000000; margin-bottom: 8pt; }
        h2 { text-align: left; text-transform: uppercase; font-weight: 700; letter-spacing: 0.8pt;
          border-bottom: 0.75pt solid #000000; }
        .summary p { font-weight: 400; text-align: left; }
        .summary h2 { letter-spacing: 0.8pt; }
        .exp-head { justify-content: space-between; }
        .exp-date { font-weight: 400; }
        li strong { font-weight: 700; }
        p, li { color: #000000; }
      `,
    },
    tokens: {
      body: 10.5, meta: 9.5, h1: 16, h2: 12, h3: 11, summary: 11, lineHeight: 1.25, margins: 0.5,
      spacing: { h1Bottom: 2, headerBottom: 8, sectionTop: 10, sectionBottom: 3, paragraphBottom: 2,
        listBottom: 3, bulletBottom: 1.5, roleTop: 4, roleBottom: 1.5, leftIndent: 16 },
    },
  }),
];
