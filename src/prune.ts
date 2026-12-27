export interface PruneOptions {
  /** Fraction of prunable bullets to remove in this pass (0..1). */
  fraction: number;
  /** Drop Selected Projects only when no bullets remain to prune. */
  allowProjectDrop?: boolean;
}

export interface PruneResult {
  markdown: string;
  removed: string[];
  droppedSection?: string;
}

const REQUIRED = new Set(['Summary', 'Experience', 'Technical Skills', 'Education', 'Certifications']);
const METRIC = /(\d|%|\$|\bmillion\b|\bthousand\b|\b\d+x\b|\bms\b|\bseconds?\b)/i;

interface Candidate {
  index: number;
  score: number;
  text: string;
  section: string;
}

function sectionAt(lines: string[], index: number): string {
  for (let i = index; i >= 0; i -= 1) {
    const match = /^##\s+(.+?)\s*$/.exec(lines[i]);
    if (match) return match[1];
  }
  return '';
}

function roleRank(lines: string[], index: number): number {
  let rank = 0;
  for (let i = 0; i < index; i += 1) if (/^###\s+/.test(lines[i])) rank += 1;
  return rank;
}

function scoreBullet(text: string, section: string, rank: number, bulletsInRole: number): number {
  let score = 0;
  if (METRIC.test(text)) score += 4;
  if (/\b(helped|assisted|general duties|various tasks|responsible for)\b/i.test(text)) score -= 3;
  if (rank <= 2) score += 3;
  else if (rank >= 5) score -= 2;
  if (bulletsInRole <= 2) score += 3;
  if (text.length <= 130) score += 1;
  if (text.length > 220) score -= 2;
  if (section === 'Selected Projects') score += 1;
  if (section === 'Experience') score += 1;
  return score;
}

export function pruneMarkdown(markdown: string, options: PruneOptions): PruneResult {
  const fraction = Math.min(1, Math.max(0, options.fraction));
  const lines = markdown.split(/\r?\n/);
  const candidates: Candidate[] = [];
  const roleCounts = new Map<string, number>();

  lines.forEach((line, index) => {
    if (!/^\s*[-*]\s+\S/.test(line)) return;
    const rank = roleRank(lines, index);
    roleCounts.set(String(rank), (roleCounts.get(String(rank)) ?? 0) + 1);
  });

  lines.forEach((line, index) => {
    if (!/^\s*[-*]\s+\S/.test(line)) return;
    const section = sectionAt(lines, index);
    const rank = roleRank(lines, index);
    const total = roleCounts.get(String(rank)) ?? 1;
    candidates.push({ index, score: scoreBullet(line, section, rank, total), text: line.trim(), section });
  });

  const target = Math.max(1, Math.round(candidates.length * fraction));
  const sorted = [...candidates].sort((a, b) => a.score - b.score || b.index - a.index);
  const chosen: Candidate[] = [];
  const removedPerRole = new Map<string, number>();

  for (const candidate of sorted) {
    if (chosen.length >= target) break;
    const rank = roleRank(lines, candidate.index);
    const total = roleCounts.get(String(rank)) ?? 0;
    const already = removedPerRole.get(String(rank)) ?? 0;
    if (total - already <= 1) continue; // keep at least one bullet per role
    chosen.push(candidate);
    removedPerRole.set(String(rank), already + 1);
  }

  if (chosen.length === 0 && options.allowProjectDrop) {
    const start = lines.findIndex((line) => /^##\s+Selected Projects\s*$/.test(line));
    if (start >= 0) {
      let end = start + 1;
      while (end < lines.length && !/^##\s+/.test(lines[end])) end += 1;
      const dropped = lines.slice(start, end).join('\n').trim();
      lines.splice(start, end - start);
      return { markdown: lines.join('\n').trimEnd() + '\n', removed: [], droppedSection: 'Selected Projects' };
    }
  }

  const drop = new Set(chosen.map((c) => c.index));
  const next = lines.filter((_, index) => !drop.has(index));
  return { markdown: next.join('\n').trimEnd() + '\n', removed: chosen.map((c) => c.text) };
}

export function prunableBulletCount(markdown: string): number {
  return markdown.split(/\r?\n/).filter((line) => /^\s*[-*]\s+\S/.test(line)).length;
}
