import { readFileSync } from 'node:fs';

export interface TokenScales {
  spacingPt: number[];
  typePt: number[];
  lineHeight: number[];
  marginIn: number[];
  rulePt: number[];
}

export const TYPE_FIELDS = ['body', 'meta', 'h1', 'h2', 'h3', 'summary'] as const;

export const PAGE_FIELDS = ['mt', 'mr', 'mb', 'ml'] as const;

export const NUMERIC_SPACING_FIELDS = [
  'h1Bottom',
  'headerBottom',
  'sectionTop',
  'sectionBottom',
  'paragraphBottom',
  'listBottom',
  'bulletBottom',
  'roleTop',
  'roleBottom',
  'leftIndent',
] as const;

const SECTION_DEFS = {
  summary: { title: 'Summary', className: 'summary' },
  experience: { title: 'Experience', className: 'experience' },
  skills: { title: 'Technical Skills', className: 'skills left-lock' },
  projects: { title: 'Selected Projects', className: 'projects left-lock' },
  education: { title: 'Education', className: 'education left-lock' },
  certifications: { title: 'Certifications', className: 'certifications left-lock' },
};

export const RESUME_ORDER = [
  SECTION_DEFS.summary,
  SECTION_DEFS.skills,
  SECTION_DEFS.experience,
  SECTION_DEFS.projects,
  SECTION_DEFS.education,
  SECTION_DEFS.certifications,
];

export const CV_ORDER = [
  SECTION_DEFS.summary,
  SECTION_DEFS.experience,
  SECTION_DEFS.skills,
  SECTION_DEFS.projects,
  SECTION_DEFS.education,
  SECTION_DEFS.certifications,
];

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function numberScale(raw: unknown, field: string): number[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error('tokens.json: ' + field + ' must be a non-empty array of numbers');
  }
  const scale: number[] = [];
  for (const [index, entry] of raw.entries()) {
    if (typeof entry !== 'number' || !Number.isFinite(entry)) {
      throw new Error('tokens.json: ' + field + '[' + index + '] must be a finite number');
    }
    scale.push(entry);
  }
  return scale;
}

function parseTokenScales(raw: unknown): TokenScales {
  if (!isRecord(raw)) {
    throw new Error('tokens.json: expected an object of number scales');
  }
  return {
    spacingPt: numberScale(raw.spacingPt, 'spacingPt'),
    typePt: numberScale(raw.typePt, 'typePt'),
    lineHeight: numberScale(raw.lineHeight, 'lineHeight'),
    marginIn: numberScale(raw.marginIn, 'marginIn'),
    rulePt: numberScale(raw.rulePt, 'rulePt'),
  };
}

export const tokens: TokenScales = parseTokenScales(
  JSON.parse(readFileSync(new URL('../designs/tokens.json', import.meta.url), 'utf8')),
);

export function snap(value: number, scale: number[]): number {
  let best = scale[0];
  let bestDiff = Math.abs(value - best);
  for (const candidate of scale) {
    const diff = Math.abs(value - candidate);
    if (diff <= bestDiff + 1e-9) {
      best = candidate;
      bestDiff = diff;
    }
  }
  return best;
}

export function isToken(value: number, scale: number[], tolerance = 0.01): boolean {
  return scale.some((candidate) => Math.abs(candidate - value) <= tolerance);
}
