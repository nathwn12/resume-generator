---
name: resume-generator
description: Generate 10 contract-checked PDF and PNG resume or CV previews from one Markdown source; use when creating, re-exporting, or fitting a resume or CV with resume-generator.
---

# resume-generator

Turn a single Markdown resume or CV into 10 curated Letter previews (PDF, plus PNG) that satisfy page and fill contracts. Model-agnostic: any agent able to read files, run a shell command, and edit Markdown can follow this procedure. Nine styles are grounded in real, primary-source-verified professional templates; the tenth, `experiment-professional`, is the refined serif editorial resume default. All 10 are `kind: 'both'`, pure grayscale, single-column, Letter; `jakes-resume` is the CV default.

## Contracts

| Kind | Pages | Minimum fill | Filename rule |
| --- | --- | --- | --- |
| Resume | 1 page preferred, gracefully expands to 2 if it overflows | 90% on 1 page, 70% on 2 pages | Anything not matching the CV rule |
| CV | Exactly 2 pages | 80% | Basename starts with `cv-`, `cv_`, or `cv ` (case-insensitive), or ends with `-cv.md` |

Never 3+ pages. Contracts are stored in `sources/contracts.json` by exact basename; unlisted files use the defaults above. Fill is measured from the final PDF with PyMuPDF (`scripts/pdf-probe.py`), not from browser layout height.

## Styles

- `ats` — `jakes-resume` (`jakegut/resume`, MIT open-source LaTeX resume, after `sb2nov/resume`; `\pdfgentounicode=1`), `harvard-bullet` (Harvard MCCS Bullet Point Resume Template), `oxford-said-cv` (Oxford Saïd Business School CV template), `stanford-gsb` (Stanford Graduate School of Business Resume Template).
- `editorial` — `experiment-professional` (refined serif editorial, resume default), `mit-template-a` (MIT CAPD Template A), `shrm-executive` (SHRM executive resume sample + Spencer Stuart retained-search standard).
- `modern` — `indeed-simple` (Indeed's official Simple resume template), `yale-general` (Yale College General Resume Template v.1, Yale OCS), `rezi-compact` (Rezi Compact resume template).

## Required Markdown structure

Five exact `##` headings (no trailing whitespace, no `###`):

- `## Summary`
- `## Experience`
- `## Technical Skills`
- `## Education`
- `## Certifications`

Optional: `## Selected Projects`.

**Header format:** `# Name`, then one paragraph holding location, a hard break (two trailing spaces or `<br>`), then contact details (email, links).

**Role/date adjacency rule:** inside `## Experience`, write `### Role` immediately followed by a paragraph containing `**Date**` on its own (e.g. `**Mar 2023 - Present**`). Only that adjacency becomes the role/date header row; otherwise role and date stack unstyled.

## Procedure

1. **Read the source Markdown** (`<file>.md`). Verify the five required `##` headings, the header block, and `### Role` + `**Date**` adjacency. Fix structure before rendering; the exporter throws on missing sections.

2. **Run all 10 previews with JSON diagnostics:**

   ```text
   node dist/export-resumes.js "<file>.md" --gallery --json
   ```

   If `dist/` is missing, run `bun run build` first. Equivalent Bun wrapper: `bun run export -- "<file>.md" --gallery` (add `--json` for diagnostics). A single style can be checked with `--style <slug>`.

3. **Inspect every result.** A preview passes when `contractError` and `fillError` are both absent/null. On failure, read `agentHint` in the JSON output (emitted for any contract or fill failure) — it names the source, style, contract page range, bullet count, and a length-reduction suggestion (actual `pages` is on the result). Failures are often style-specific: a dense editorial style can overflow while an ATS style passes, so all 10 must pass.

4. **Prune the Markdown source** when any contract or fill error remains:
   - Keep all five required `##` headings intact.
   - Keep quantified impact (numbers, percentages, dollar values, timings, scale) and recent roles.
   - Trim low-impact bullets from older roles first; remove redundant or vague phrasing.
   - Keep at least one bullet per role; shorten the `## Summary` if needed.
   - Drop `## Selected Projects` only if shortening bullets is not enough.
   - Do not shrink fonts or hide content; do not rely on `--auto-prune` (an opt-in local fallback, off by default) unless explicitly asked to avoid agent-led editing.

5. **Re-run step 2** until all 10 previews pass. If no prunable bullets remain and the source still overflows, report the exact failing styles, pages, fill, and `agentHint` as a blocker rather than claiming success.

6. **Report the result:** the 10 PDF and PNG paths under `designs/gallery/<stem>.<slug>.pdf` and `.png`, page counts, fill percentages, and which bullets or sections were pruned.

## Flags reference

- `--gallery` — write PDF + PNG previews to `designs/gallery/` for all 10 styles (or one style with `--style`)
- `--out <dir>` — override the default export folder `<Desktop>\resume-generator` (fallback `<Downloads>\resume-generator`, else an actionable error asking for `--out <dir>`) on non-gallery exports; ignored with `--gallery` (always `designs/gallery/`) and `--verify` (temp dir)
- `--png-dir <dir>` — PNG preview directory (default: `designs/gallery/` with `--gallery`, `<Desktop>\resume-generator` when the default export folder applies, otherwise `output/png/`)
- `--sources <dir>` — override the discovery root (`sources/current/` if it has Markdown, else `examples/`)
- `--json` — machine-readable results including `pages`, `fill`, `contractError`, `fillError`, `agentHint`
- `--style <slug>` — render one style
- `--all` — accepted no-op; all 10 styles render by default unless `--style` is given
- `--preview` — write PNGs alongside PDFs (`--gallery` implies `--preview`)
- `--verify` — check contracts in a temp dir without keeping PDFs
- `--no-fit` — disable auto-fit scaling (contracts still apply)
- `--auto-prune` — opt-in local bullet pruning fallback (off by default)
- `--dashboard` (alias `--serve`) — live preview at `http://127.0.0.1:4173`, `--port <n>` to change port
- `--list` — list the 10 curated style slugs (with `--json` for details)
- `--help`, `-h` — show usage
