# AGENTS.md — resume-generator

This document is the operating contract for agents and contributors working in this repository: where the project's authority lives, which commands to run, which invariants must not be broken, and how to verify changes. Authority sits in `src/catalog.ts` and `designs/tokens.json` (designs), `designs/ledger.json` (catalog mirror), `sources/contracts.json` (page/fill contracts), and `src/pipeline.ts` (rendering and enforcement). For the generate → inspect → prune → re-run procedure on a Markdown source, follow the canonical agent skill at `skills/resume-generator/SKILL.md`.

## Commands

```text
bun install                                         # dependencies + Puppeteer Chromium
bun run build                                       # tsc → dist/ (ES2022, NodeNext, strict)
bun run test                                        # tsc && node --test dist/tests/*.test.js
bun run gate                                        # six-step verification chain
bun run designs -- --check|--list|--gallery [file.md]
bun run export -- "<file>.md" --gallery             # build + 10 PDFs/PNGs → designs/gallery/
bun run preview                                     # build + gallery PDFs/PNGs
bun run dashboard                                   # live preview → http://127.0.0.1:4173
bun run new -- "<Title>" [resume|cv]                # scaffold a Markdown source
node dist/export-resumes.js "<file>.md" [flags]     # compiled CLI (no npm arg forwarding)
```

CLI flags belong to `dist/export-resumes.js`, not the npm wrappers: `--style <slug>`, `--sources <dir>`, `--out <dir>`, `--png-dir <dir>`, `--all`, `--preview`, `--gallery`, `--verify`, `--no-fit`, `--auto-prune`, `--json`, `--dashboard` (alias `--serve`), `--port <n>`, `--list`, `--help`/`-h`. `--all` is accepted but redundant: all 10 styles render by default unless `--style` is given. With no positional `.md`, the CLI sweeps `sources/current/` if it has Markdown, else `examples/`; `--sources <dir>` overrides. Explicit `.md` paths resolve in cwd first, then against the source roots.

## File map

| Path | Role |
| --- | --- |
| `src/catalog.ts` | The 10 `defineDesign` style profiles: slugs, labels, defaults, fit bounds, identity CSS |
| `src/design-kit.ts` | `defineDesign` / `validateDesign`: token enforcement, single-column, no hidden text, no ATS uppercase |
| `src/tokens.ts`, `designs/tokens.json` | Allowed scales, `RESUME_ORDER` / `CV_ORDER`, `snap` / `isToken` |
| `src/styles.ts` | `buildCSS`, `scaleVars`, `sectionConfig`, `sectionOrderFor`, `sourceKind`, `pageContract`, `requiredFill` |
| `src/pipeline.ts` | Markdown shaping, `searchFit`, `renderBatch` (`agentHint` diagnostics), `planTasks`, cached `pageContract` |
| `src/export-resumes.ts` | CLI flags, source discovery, task planning, output paths, JSON/text reporting, exit code |
| `src/dashboard.ts` | Local HTTP dashboard, `/api/*` and `/files/` endpoints, SSE watch |
| `src/prune.ts` | Scoring-based bullet pruning for opt-in `--auto-prune` |
| `src/render-cache.ts`, `src/browser-pool.ts` | Content-addressed render/probe cache and shared Puppeteer browser pages |
| `src/tests/design-kit.test.ts`, `src/tests/resume-styles.test.ts`, `src/tests/tokens.pbt.test.ts` | Node test suite |
| `scripts/gate.mjs`, `scripts/designs.mjs`, `scripts/contracts.mjs` | Verification and catalog/contract checks |
| `scripts/pdf-probe.py` | PyMuPDF combined fill/layout probe and stacked PNG preview, called by `src/pipeline.ts` via `src/render-cache.ts` (`probeBatch`); `scripts/pdf-fill.py` is gate step 6 only |
| `scripts/new-source.mjs` | Scaffolds a Markdown source under `sources/current/` (or `examples/`) from a matching example |
| `designs/ledger.json`, `sources/contracts.json` | Catalog mirror, per-basename page/fill contracts |
| `README.md`, `skills/resume-generator/SKILL.md` | Public docs, standalone agent procedure |
| `examples/sample-resume.md`, `examples/sample-cv.md` | Tracked, contract-passing reference sources |
| `.github/workflows/ci.yml`, `.github/workflows/docs.yml` | CI gate and report-only docs checks |

## Contracts

- Resume: 1 page preferred, gracefully expands to 2; `minFill` 0.90 on 1 page, `overflowMinFill` 0.70 on 2.
- CV: exactly 2 pages; `minFill` 0.80. Never 3+ pages.
- `sourceKind` (`src/styles.ts`) classifies a basename as CV when `/^cv[-_ ]|-cv\.md$/i` matches (starts with `cv-`, `cv_`, or `cv `, or ends with `-cv.md`, case-insensitive); everything else is a resume.
- `sources/contracts.json` overrides `min`, `max`, `minFill`, and `overflowMinFill` by exact basename; unlisted files use the defaults above. `scripts/contracts.mjs --check` validates the JSON and verifies both examples with `--verify`.
- Fill is the final PDF's last-page lowest text-block bottom divided by page height, measured by `scripts/pdf-probe.py` (PyMuPDF; `scripts/pdf-fill.py` is used only by gate step 6) — also checked for blank pages, page-2 heading, out-of-bounds blocks, and orphaned headings — not browser `scrollHeight`. Any page or fill violation sets `agentHint` and exits non-zero.
- Auto-fit binary-searches CSS custom properties (`--sp-*`, `--t-*`, `--t-lineHeight`) on a reused Puppeteer page within each profile's `fit` bounds (fallback `defaultFit`), with backoff when pages exceed `contract.max`. `--no-fit` disables fitting, not enforcement. `--auto-prune` is an opt-in fallback, off by default; `pruneMarkdown` scores bullets from every section and guarantees only at least one bullet per role, not required-section immunity. Agent-led pruning lives in `skills/resume-generator/SKILL.md`.

## Design and token rules

- Declare styles in `src/catalog.ts` through `defineDesign` only. Every type size, line height, margin, and spacing value must come from the `designs/tokens.json` scales (`typePt`, `lineHeight`, `marginIn` capped at 0.6in, `spacingPt`, `rulePt`); `defineDesign` snaps and `validateDesign` rejects off-scale values.
- Layout stays single-column, Letter, pure grayscale. CSS may not hide text (`display: none`, `visibility: hidden`) or use multi-column layout (`grid-template-columns: repeat(2..9)`, `column-count`). `structure: 'ats'` forbids `text-transform: uppercase`; use `font-variant-caps` (`small-caps` / `all-small-caps`) instead.
- `designs/ledger.json` holds exactly 10 `active` entries whose slugs and labels match `src/catalog.ts`, all `kind: "both"`: `ats` (`jakes-resume`, `harvard-bullet`, `oxford-said-cv`, `stanford-gsb`), `editorial` (`experiment-professional`, `mit-template-a`, `shrm-executive`), `modern` (`indeed-simple`, `yale-general`, `rezi-compact`). Defaults: `experiment-professional` for resumes, `jakes-resume` for CVs. `node scripts/designs.mjs --check` enforces this.

## Markdown source rules

- Required `##` headings, exact: `Summary`, `Experience`, `Technical Skills`, `Education`, `Certifications`. Optional: `Selected Projects`. `validateMarkdownStructure` checks `^##\s+Title$`; trailing whitespace or `###` fails before rendering.
- Header block: `# Name`, then one paragraph holding location, a hard break (two trailing spaces or `<br>`), then contact details. `wrapHeaderMeta` ignores the style's `ats` flag: it splits on `<br>` and `|` and emits `.meta-line` spans (`.meta-location` first, `.meta-contact` for the rest).
- Experience rows: `### Role` immediately followed by a `**Date**` paragraph. Only that adjacency becomes the `.exp-head` role/date row; any other shape leaves them stacked unstyled.
- `RESUME_ORDER` puts Technical Skills before Experience; `CV_ORDER` puts Experience before Technical Skills; `sectionOrderFor` applies these to every style (all 10 are `kind: 'both'`, so `sectionOrder` is unset).

## Output rules

- Default export directory: `<Desktop>\resume-generator`, fallback `<Downloads>\resume-generator`, else an actionable error asking for `--out <dir>`.
- `--out <dir>` overrides non-gallery exports. `--gallery` always writes PDF + PNG previews to `designs/gallery/` (implies `--preview`) and ignores `--out`. `--verify` renders in a temporary directory and keeps no PDFs. `--png-dir <dir>` overrides the PNG directory (default: same as `--out`, or `output/png/` when no default export folder applies).
- Locked write targets fall back to `.updated.pdf`. Generated artifacts (`output/`, `designs/gallery/`, `*.png`) are gitignored.

## Verification

- `bun run gate` runs six steps in order and stops on the first failure: (1) `bun run build`, (2) `bun run test`, (3) `node scripts/designs.mjs --check`, (4) export both examples in all 10 styles (20 PDFs) to `output/pdf` (no PNGs), (5) `node scripts/contracts.mjs --check`, (6) PDF sanity via the gate-only `py -3.13 scripts/pdf-fill.py` on `output/pdf/*.pdf` — step 6 prints `SKIP` when `py -3.13` cannot import `fitz`.
- CI (`.github/workflows/ci.yml`) runs `bun install --frozen-lockfile`, `bun run test`, and `node scripts/designs.mjs --check`. `.github/workflows/docs.yml` runs an offline Markdown link check (report-only).
- For a single source, run `node dist/export-resumes.js "<file>.md" --gallery --json` and require all 10 results to have no `contractError` or `fillError` before reporting success.

## House rules

- No personal names, private paths, or owner-specific branding in public documentation. Personal sources (`sources/current/`, `sources/archive/`, `sources/stats.json`) and generated output stay gitignored; default exports land outside the repo.
- Match the existing TypeScript style: single quotes, ESM with `.js` import specifiers, strict types. Keep changes inside the relevant module and update `src/tests/` for behavior changes.

## Execution routing

Before acting, anticipate the scale (files, surfaces, verification gates) and blast radius (local vs shared/remote, reversibility). Inline work is reserved for a single small local edit; batched, multi-file, or multi-gate work is partitioned into disjoint write scopes — one writer per file — and parallelized with `general` subagents up to the measured host cap `min(logical_processors, floor(free_ram_gb / 2)) - 1`. Verify with a separate fresh lane or a deterministic check, not by blessing your own orchestration.