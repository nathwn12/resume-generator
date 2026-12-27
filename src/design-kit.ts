import type { StyleProfile, FitConfig } from './styles.js';
import { tokens, snap, isToken, TYPE_FIELDS, PAGE_FIELDS, NUMERIC_SPACING_FIELDS, RESUME_ORDER, CV_ORDER } from './tokens.js';

export type DesignKind = 'resume' | 'cv' | 'both';
export type DesignStructure = 'ats' | 'editorial' | 'modern';

export interface DesignColors {
  text: string;
  heading: string;
  rule: string;
  muted: string;
  accent: string;
}

export interface DesignSpec {
  id: string;
  label: string;
  kind: DesignKind;
  structure: DesignStructure;
  description?: string;
  tags?: string[];
  defaultFor?: 'resume' | 'cv';
  fit?: FitConfig;
  identity: {
    bodyFont: string;
    headingFont: string;
    colors: DesignColors;
    css?: string;
  };
  tokens: {
    body: number;
    meta: number;
    h1: number;
    h2: number;
    h3: number;
    summary: number;
    lineHeight: number;
    margins: number | [number, number, number, number];
    spacing?: Record<string, number | string>;
  };
}

export const kitSpecs = new Map<string, DesignSpec>();

function expandMargins(margins: DesignSpec['tokens']['margins']): [number, number, number, number] {
  return typeof margins === 'number' ? [margins, margins, margins, margins] : margins;
}

const BASE_SPACING: StyleProfile['spacing'] = {
  h1Bottom: 2,
  headerBottom: 6,
  sectionTop: 8,
  sectionBottom: 3,
  paragraphBottom: 3,
  listBottom: 3,
  bulletBottom: 1.5,
  roleTop: 4,
  roleBottom: 1.5,
  leftIndent: 14,
  ruleWidth: '100%',
};

export function validateDesign(profile: StyleProfile, spec: DesignSpec): string[] {
  const violations: string[] = [];
  if (!spec.id) violations.push('required field missing: id');
  if (!spec.label) violations.push('required field missing: label');
  if (!['resume', 'cv', 'both'].includes(spec.kind)) violations.push('invalid kind: ' + spec.kind);
  if (!['ats', 'editorial', 'modern'].includes(spec.structure)) violations.push('invalid structure: ' + spec.structure);
  if (!spec.identity?.bodyFont) violations.push('required field missing: identity.bodyFont');
  if (!spec.identity?.headingFont) violations.push('required field missing: identity.headingFont');
  if (!spec.identity?.colors) violations.push('required field missing: identity.colors');

  for (const field of TYPE_FIELDS) {
    const value = spec.tokens?.[field];
    if (!isToken(value, tokens.typePt)) violations.push('token type.' + field + '=' + value);
  }
  if (!isToken(spec.tokens?.lineHeight, tokens.lineHeight)) {
    violations.push('token type.lineHeight=' + spec.tokens?.lineHeight);
  }
  const margins = spec.tokens?.margins === undefined ? undefined : expandMargins(spec.tokens.margins);
  if (!margins || margins.length !== 4 || margins.some((value) => !isToken(value, tokens.marginIn))) {
    violations.push('token page.margins=' + JSON.stringify(spec.tokens?.margins));
  }
  const knownSpacingFields = new Set<string>(NUMERIC_SPACING_FIELDS);
  for (const [field, value] of Object.entries(spec.tokens?.spacing || {})) {
    if (!knownSpacingFields.has(field)) continue;
    if (typeof value === 'number' && !isToken(value, tokens.spacingPt)) {
      violations.push('token spacing.' + field + '=' + value);
    }
  }

  const css = spec.identity?.css || '';
  if (/grid-template-columns\s*:\s*repeat\s*\(\s*[2-9]|column-count\s*:\s*[2-9]/.test(css)) {
    violations.push('layout: design must stay single column');
  }
  if (/display\s*:\s*none|visibility\s*:\s*hidden/.test(css)) {
    violations.push('layout: CSS may not hide text');
  }
  if (spec.structure === 'ats' && /text-transform\s*:\s*uppercase/.test(css)) {
    violations.push('ATS: text-transform uppercase is forbidden');
  }
  if (profile && spec.structure === 'ats' && profile.ats !== true) {
    violations.push('ATS: profile.ats must be true');
  }
  return violations;
}

export function defineDesign(spec: DesignSpec): StyleProfile {
  const margins = expandMargins(spec.tokens.margins);
  const specSpacing = spec.tokens.spacing || {};
  const spacing: StyleProfile['spacing'] = { ...BASE_SPACING };
  for (const field of NUMERIC_SPACING_FIELDS) {
    const value = specSpacing[field];
    if (typeof value === 'number') spacing[field] = snap(value, tokens.spacingPt);
  }
  if (typeof specSpacing.ruleWidth === 'string') spacing.ruleWidth = specSpacing.ruleWidth;
  const page: StyleProfile['page'] = { mt: 0, mr: 0, mb: 0, ml: 0 };
  for (const [index, field] of PAGE_FIELDS.entries()) {
    page[field] = margins[index];
  }
  const type: StyleProfile['type'] = {
    bodyFont: spec.identity.bodyFont,
    headingFont: spec.identity.headingFont,
    body: 0,
    meta: 0,
    h1: 0,
    h2: 0,
    h3: 0,
    summary: 0,
    lineHeight: snap(spec.tokens.lineHeight, tokens.lineHeight),
  };
  for (const field of TYPE_FIELDS) {
    type[field] = snap(spec.tokens[field], tokens.typePt);
  }
  const profile: StyleProfile = {
    slug: spec.id,
    label: spec.label,
    kind: spec.kind,
    description: spec.description,
    tags: spec.tags,
    defaultFor: spec.defaultFor,
    structure: spec.structure,
    ats: spec.structure === 'ats',
    fit: spec.fit,
    sectionOrder: spec.structure === 'ats' && spec.kind !== 'both'
      ? (spec.kind === 'cv' ? CV_ORDER : RESUME_ORDER)
      : undefined,
    page,
    type,
    color: { ...spec.identity.colors },
    spacing,
    extraCSS: spec.identity.css,
  };
  const violations = validateDesign(profile, spec);
  if (violations.length > 0) {
    throw new Error('Invalid design ' + spec.id + ': ' + violations.join('; '));
  }
  kitSpecs.set(spec.id, spec);
  return profile;
}
