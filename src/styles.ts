import { readFileSync } from 'node:fs';
import { TYPE_FIELDS, PAGE_FIELDS, NUMERIC_SPACING_FIELDS, RESUME_ORDER, CV_ORDER } from './tokens.js';
import type { DesignKind, DesignStructure } from './design-kit.js';
import { catalog } from './catalog.js';

export interface Layout {
  page: { mt: number; mr: number; mb: number; ml: number };
  type: {
    bodyFont: string;
    headingFont: string;
    body: number;
    meta: number;
    h1: number;
    h2: number;
    h3: number;
    summary: number;
    lineHeight: number;
  };
  spacing: {
    h1Bottom: number;
    headerBottom: number;
    sectionTop: number;
    sectionBottom: number;
    paragraphBottom: number;
    listBottom: number;
    bulletBottom: number;
    roleTop: number;
    roleBottom: number;
    leftIndent: number;
    ruleWidth: string;
  };
}

export interface Color {
  text: string;
  heading: string;
  rule: string;
  muted: string;
  accent: string;
}

export interface FitConfig {
  spacing: [number, number];
  type: [number, number];
}

export interface StyleProfile {
  slug: string;
  label: string;
  kind: DesignKind;
  description?: string;
  tags?: string[];
  defaultFor?: 'resume' | 'cv';
  structure?: DesignStructure;
  ats?: boolean;
  sectionOrder?: SectionConfigItem[];
  fit?: FitConfig;
  page: Layout['page'];
  type: Layout['type'];
  color: Color;
  spacing: Layout['spacing'];
  extraCSS?: string;
}

export interface SectionConfigItem {
  title: string;
  className: string;
}

export const defaultFit: FitConfig = { spacing: [0.72, 1.45], type: [0.85, 1.06] };

export function effectiveFit(style: StyleProfile): FitConfig {
  return style.fit ?? defaultFit;
}

export function scaleStyle(style: StyleProfile, spacingScale: number, typeScale: number): StyleProfile {
  const spacing: StyleProfile['spacing'] = { ...style.spacing };
  for (const key of NUMERIC_SPACING_FIELDS) spacing[key] = style.spacing[key] * spacingScale;
  const type = { ...style.type };
  for (const key of TYPE_FIELDS) type[key] *= typeScale;
  type.lineHeight *= spacingScale;
  return { ...style, spacing, type };
}

function cssVars(style: StyleProfile): string {
  const spacing = NUMERIC_SPACING_FIELDS.map((key) => '--sp-' + key + ':' + style.spacing[key].toFixed(3) + 'pt').join(';');
  const type = TYPE_FIELDS.map((key) => '--t-' + key + ':' + style.type[key].toFixed(3) + 'pt').join(';');
  return ':root{' + spacing + ';' + type + ';--t-lineHeight:' + style.type.lineHeight.toFixed(4) + '}';
}

const V = (key: string): string => 'var(--sp-' + key + ')';
const T = (key: string): string => 'var(--t-' + key + ')';

export function buildCSS(style: StyleProfile): string {
  return `
${cssVars(style)}
@page {
  size: Letter;
  margin: ${style.page.mt}in ${style.page.mr}in ${style.page.mb}in ${style.page.ml}in;
}
* { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  background: #ffffff;
  color: ${style.color.text};
  font-family: ${style.type.bodyFont};
  font-size: ${T('body')};
  line-height: var(--t-lineHeight);
}
body {
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
main.resume { width: 100%; }
h1, h2, h3, p, ul, li { margin: 0; }
a { color: inherit; text-decoration: none; }
h1 {
  font-family: ${style.type.headingFont};
  font-size: ${T('h1')};
  font-weight: 700;
  letter-spacing: -0.2pt;
  text-align: left;
  color: ${style.color.text};
  margin-bottom: ${V('h1Bottom')};
}
.header-meta {
  margin-bottom: ${V('headerBottom')};
  font-size: ${T('meta')};
  line-height: 1.2;
  color: ${style.color.muted};
  display: flex;
  flex-wrap: wrap;
  gap: 2pt 10pt;
  justify-content: flex-start;
}
.header-meta .meta-line { overflow-wrap: anywhere; word-break: break-word; }
.header-meta .meta-location,
.header-meta .meta-contact,
.header-meta .meta-extra { font-weight: 400; }
.name-rule {
  width: ${style.spacing.ruleWidth};
  margin: 0 0 ${V('headerBottom')};
  border-bottom: 0.75pt solid ${style.color.rule};
}
h2 {
  margin-top: ${V('sectionTop')};
  margin-bottom: ${V('sectionBottom')};
  padding-bottom: 2pt;
  font-family: ${style.type.headingFont};
  font-size: ${T('h2')};
  font-weight: 700;
  letter-spacing: 0.2pt;
  color: ${style.color.heading};
  border-bottom: 0.75pt solid ${style.color.rule};
}
.summary p {
  font-size: ${T('summary')};
  text-align: left;
  margin-bottom: ${V('paragraphBottom')};
}
p { margin-bottom: ${V('paragraphBottom')}; text-align: left; text-wrap: pretty; }
.summary p, li { text-wrap: pretty; }
h2 { text-wrap: balance; }
ul { margin-bottom: ${V('listBottom')}; padding-left: ${V('leftIndent')}; }
li { margin-bottom: ${V('bulletBottom')}; }
.exp-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 10pt;
  margin-top: ${V('roleTop')};
  margin-bottom: ${V('roleBottom')};
}
.exp-role, .exp-date {
  font-family: ${style.type.headingFont};
  font-size: ${T('h3')};
  font-weight: 700;
  line-height: 1.15;
}
.exp-role { color: ${style.color.accent}; }
.exp-date { color: ${style.color.muted}; white-space: nowrap; }
.left-lock p, .left-lock ul, .left-lock li, .left-lock strong { text-align: left; }
.skills p, .education p, .certifications p { margin-bottom: 2.5pt; }
.skills strong, .education strong, .certifications strong { color: ${style.color.text}; }
.skill-grid { display: block; margin-bottom: ${V('listBottom')}; }
.skill-card {
  display: block;
  border: none;
  border-radius: 0;
  padding: 0;
  background: transparent;
  margin-bottom: 1.5pt;
}
.skill-card strong {
  display: inline;
  margin-right: 3pt;
  font-family: ${style.type.headingFont};
  font-size: ${T('h3')};
  font-weight: 700;
  color: ${style.color.heading};
}
.skill-card span { display: inline; font-size: ${T('body')}; }
@media print {
  h2, h3, .company-line, .exp-head { break-after: avoid; page-break-after: avoid; }
  li, p { break-inside: avoid; page-break-inside: avoid; }
  p { orphans: 2; widows: 2; }
}
${style.extraCSS || ''}
`;
}

export function scaleVars(style: StyleProfile, spacingScale: number, typeScale: number): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const key of NUMERIC_SPACING_FIELDS) vars['--sp-' + key] = (style.spacing[key] * spacingScale).toFixed(3) + 'pt';
  for (const key of TYPE_FIELDS) vars['--t-' + key] = (style.type[key] * typeScale).toFixed(3) + 'pt';
  vars['--t-lineHeight'] = (style.type.lineHeight * spacingScale).toFixed(4);
  return vars;
}

export const sectionConfig: SectionConfigItem[] = [
  { title: 'Summary', className: 'summary' },
  { title: 'Experience', className: 'experience' },
  { title: 'Technical Skills', className: 'skills left-lock' },
  { title: 'Selected Projects', className: 'projects left-lock' },
  { title: 'Education', className: 'education left-lock' },
  { title: 'Certifications', className: 'certifications left-lock' },
];

export const styleProfiles: StyleProfile[] = catalog;
export const stylesBySlug = new Map(styleProfiles.map((s) => [s.slug, s]));

export function stylesForKind(kind: 'resume' | 'cv'): StyleProfile[] {
  return styleProfiles.filter((s) => s.kind === 'both' || s.kind === kind);
}

export function defaultStyleForKind(kind: 'resume' | 'cv'): string {
  return styleProfiles.find((s) => s.defaultFor === kind)?.slug ?? stylesForKind(kind)[0]?.slug ?? 'experiment-professional';
}

export const styleMapping: Record<string, string[]> = {};

export function sectionOrderFor(style: StyleProfile, kind: 'resume' | 'cv'): SectionConfigItem[] {
  return style.sectionOrder ?? (kind === 'cv' ? CV_ORDER : RESUME_ORDER);
}

export function sourceKind(fileName: string): 'resume' | 'cv' {
  return /^cv[-_ ]|-cv\.md$/i.test(fileName) ? 'cv' : 'resume';
}

export interface PageContract {
  min: number;
  max: number;
  minFill: number;
  overflowMinFill: number;
}

/** Resume: 1 page preferred, gracefully expands to 2. CV: 2 pages, never more. */
export function pageContract(fileName: string): PageContract {
  const kind = sourceKind(fileName);
  const contracts = JSON.parse(readFileSync(new URL('../sources/contracts.json', import.meta.url), 'utf8')) as Record<string, Partial<PageContract>>;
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

export function requiredFill(contract: PageContract, pages: number): number {
  return pages > contract.min ? contract.overflowMinFill : contract.minFill;
}
