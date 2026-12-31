# resume-generator

Write one Markdown resume or CV. Export 10 curated Letter PDFs — plus PNG previews — that satisfy strict page and fill contracts.

AI-agnostic, local-first, single-column, pure grayscale. Applicant-tracking parsers and human reviewers read the same source, without hidden text, tiny fonts, decorative boxes, or three-page dumps. Ten styles ship in the catalog; `experiment-professional` is the refined serif editorial resume default, and the other nine are grounded in real, primary-source-verified resume or CV templates.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Bun 1.5.0](https://img.shields.io/badge/bun-1.5.0-black)](https://bun.sh)
[![Styles: 10](https://img.shields.io/badge/curated%20styles-10-38bdf8)](#10-curated-styles)
[![Paper: Letter](https://img.shields.io/badge/paper-Letter-lightgrey)](#page-contracts)

![resume-generator hero](assets/readme/hero.png)

## Quickstart — 2 commands

```powershell
bun install --frozen-lockfile
bun run export -- "examples/sample-resume.md" --gallery
```

Plain `bun install` installs dependencies and Puppeteer's Chromium; `--frozen-lockfile` pins the lockfile for a reproducible install.

This compiles TypeScript and writes all 10 PDFs and PNGs into `designs/gallery/`. Without `--gallery`, exports default to `<Desktop>\resume-generator` (fallback `<Downloads>\resume-generator`, otherwise an actionable error asking for `--out <dir>`); `--out <dir>` overrides. To run the compiled CLI directly:

```powershell
bun run build
node dist/export-resumes.js "examples/sample-resume.md" --gallery
node dist/export-resumes.js "examples/sample-cv.md" --gallery --json
```

With no positional file, the exporter discovers Markdown in `sources/current/` if present, otherwise `examples/`. An explicit `.md` path resolves relative to the current directory first, then against the discovered source roots.

![Terminal: real captured export run on examples/sample-resume.md](assets/readme/terminal.gif)

The GIF above is rendered from the real captured stdout of an export run on `examples/sample-resume.md`, condensed for display.

## What you get

- 10 Letter PDFs and 10 PNG previews in `designs/gallery/` from one Markdown source, with `--gallery`.
- A non-zero exit on any page or fill contract violation, so a bad export cannot pass silently.
- Machine-readable diagnostics with `--json`, including `results[].contractError`, `results[].fillError`, and `results[].agentHint` for agents.
- A live preview dashboard at `http://127.0.0.1:4173` with `bun run dashboard`.

## Gallery

Six of the ten fresh `sample-resume` PNG previews, downsized to a 3 × 2 sheet:

![Gallery sheet: six sample-resume style previews](assets/readme/gallery-sheet.jpg)

Source PNGs rendered from `examples/sample-resume.md`: `sample-resume.experiment-professional.png`, `sample-resume.jakes-resume.png`, `sample-resume.indeed-simple.png`, `sample-resume.mit-template-a.png`, `sample-resume.harvard-bullet.png`, `sample-resume.rezi-compact.png`.

## How it works

![How it works diagram](assets/readme/diagram.png)

Four stages: **Sources** (`sample-resume.md`, `sample-cv.md`, `sources/current/`) → **Tokens** (`marked` parse, style tokens, auto-fit checks) → **Render** (10 styles, Letter layout, PNG preview) → **PDF** (`designs/gallery/`, 10 PDFs + 10 PNGs, resume + CV).

Under the hood, `src/pipeline.ts` runs `marked` → HTML shaping (`wrapHeaderMeta`, `restructureExperienceHeaders`, `wrapSections`, `orderSections`) → one Puppeteer browser with shared pages → `searchFit` CSS-variable binary search → `page.pdf` → `pdf-lib` page count → a single batch `scripts/pdf-probe.py` PyMuPDF probe for fill, blank pages, page-2 heading, out-of-bounds blocks, and orphaned headings. Auto-fit adjusts spacing and type through CSS custom properties on a reused browser page (roughly six binary-search steps, PDF page-count renders with backoff when pages exceed the contract, and one batch PyMuPDF probe of the finished PDFs). Text is never silently rewritten.

## Features, grouped

| Group | Styles | Character |
| --- | --- | --- |
| `ats` | `jakes-resume`, `harvard-bullet`, `oxford-said-cv`, `stanford-gsb` | Applicant-tracking-first layouts grounded in university template sources |
| `editorial` | `experiment-professional`, `mit-template-a`, `shrm-executive` | Serif/editorial statements, hairline rules, wide margins |
| `modern` | `indeed-simple`, `yale-general`, `rezi-compact` | Clean contemporary templates from Indeed, Yale OCS, and Rezi sources |

All ten styles are `kind: "both"`, pure grayscale, single-column, and Letter. Defaults are `experiment-professional` for resumes and `jakes-resume` for CVs.

## 10 curated styles

| Slug | Label | Structure | Verified real source | Character |
| --- | --- | --- | --- | --- |
| `experiment-professional` | Experiment Professional | editorial | Refined serif editorial resume default: wide margins, single hairline rule | Refined serif editorial, wide margins, single hairline rule |
| `jakes-resume` | Jake's Resume | ats | MIT open-source LaTeX resume (`jakegut/resume`, after `sb2nov/resume`; `\pdfgentounicode=1`); CV default | Georgia all-small-caps centered masthead, ruled small-caps headings, right-aligned dates |
| `indeed-simple` | Indeed Simple | modern | Indeed official Simple resume template (`.docx`) | Arial body, centered Georgia name, bold uppercase rule-free headings, inline role/date |
| `yale-general` | Yale General | modern | Yale College General Resume Template v.1, Yale OCS (`.docx`) | Times New Roman, uppercase name, bold italic contact, ruled small-caps headings, italic roles |
| `mit-template-a` | MIT Template A | editorial | MIT Career Advising & Professional Development Template A (`.docx`) | Centered Times name, full-width hairline rule, 14pt bold title-case ruled sections, bold role / regular date |
| `harvard-bullet` | Harvard Bullet | ats | Harvard MCCS Bullet Point Resume Template (`.docx`) | Calibri 11pt uniform typography, centered bold name and title-case headings, no rules, dates right |
| `oxford-said-cv` | Oxford Saïd CV | ats | Oxford Saïd Business School CV template (PDF) | Arial, centered name over hairline rule, dates-left / organization-right entry tab grid, indented bullets |
| `stanford-gsb` | Stanford GSB | ats | Stanford Graduate School of Business Resume Template (`.docx`) | Centered all-small-caps name, centered contact, underlined regular-weight section headings, dates right |
| `rezi-compact` | Rezi Compact | modern | Rezi Compact `.docx` template | Merriweather, centered 22pt name, bold uppercase ruled headings, single-line inline role/company/date entry row |
| `shrm-executive` | SHRM Executive | editorial | SHRM executive resume sample + Spencer Stuart executive-search standard (PDF/fonts) | Arial, left uppercase name with 1pt masthead rule, stacked contact block, uppercase ruled headings, bold lead-in styling via `li strong` |

`--gallery` renders each style once for the chosen source; with multiple sources it multiplies sources by styles. `designs/ledger.json` mirrors the catalog and is checked by `bun run designs -- --check`.

## Page contracts

| Source kind | Pages | Minimum fill | Detection |
| --- | --- | --- | --- |
| Resume | 1 page preferred; gracefully expands to 2 on overflow | 90% on 1 page, 70% on 2 pages | Anything not matching the CV rule |
| CV | Exactly 2 pages | 80% | Basename starts with `cv-`, `cv_`, or `cv ` (case-insensitive), or ends with `-cv.md` |

Never 3+ pages. Contracts are defined in `sources/contracts.json` (keyed by exact basename) with defaults for unlisted files: resume `1–2`, CV `2–2`. Fill is measured from the final PDF's last page with PyMuPDF, not from browser `scrollHeight`. A run exits non-zero on any page or fill violation.

## Commands

| Command | What it does |
| --- | --- |
| `bun install` | Install dependencies and Puppeteer's Chromium |
| `bun run build` | Compile TypeScript into `dist/` |
| `bun run export -- "<file>.md" --gallery` | Build and render 10 PDFs + PNGs to `designs/gallery/` |
| `node dist/export-resumes.js "<file>.md" --gallery` | Same, from compiled output |
| `node dist/export-resumes.js "<file>.md"` | Export to `<Desktop>\resume-generator` (fallback `<Downloads>\resume-generator`, else `--out <dir>`) |
| `node dist/export-resumes.js "<file>.md" --style <slug> --preview` | Render one style, PDF + PNG |
| `node dist/export-resumes.js --list` | List the 10 curated style slugs |
| `node dist/export-resumes.js --json` | Machine-readable diagnostics for agents |
| `node dist/export-resumes.js --verify` | Render and check contracts in a temporary directory, keeping no PDFs |
| `bun run preview` | Gallery PDFs + PNGs |
| `bun run dashboard` | Live preview dashboard at `http://127.0.0.1:4173` |
| `bun run test` | Compile and run the Node test suite |
| `bun run gate` | Full six-step verification chain |
| `bun run designs -- --check` | Validate the catalog against `designs/ledger.json` |
| `bun run new -- "<Title>" [resume\|cv]` | Scaffold a correctly shaped Markdown source |

Additional CLI flags: `--all`, `--sources <dir>`, `--out <dir>`, `--png-dir <dir>`, `--port <n>`, `--preview`, `--gallery`, `--verify`, `--no-fit`, `--auto-prune`, `--json`, `--dashboard` (alias `--serve`), `--list`, `--help`. `--all` is accepted but redundant: all 10 styles render by default unless `--style` is given. Flags belong to `dist/export-resumes.js`, not the npm wrappers.

## Agent usage

[skills/resume-generator/SKILL.md](skills/resume-generator/SKILL.md) is the standalone, model-agnostic agent procedure. The short loop:

```powershell
node dist/export-resumes.js "<file>.md" --gallery --json
```

Inspect `results[].contractError`, `results[].fillError`, and `results[].agentHint`. If any of the 10 previews fails, edit the Markdown source: keep all five required `##` headings, preserve quantified impact, trim low-impact bullets from older roles first, shorten the Summary, and drop `Selected Projects` only if still overflowing. Re-run until all 10 pass, then report the generated paths.

`--auto-prune` enables a local scoring-based bullet pruning loop as a fallback when no agent is driving the edit; it is off by default.

## Live dashboard

```powershell
bun run dashboard
```

Open `http://127.0.0.1:4173`. The dashboard defaults to real PDF-derived PNG previews with an `Open PDF` link; the instant HTML draft view is behind an explicit `HTML draft` toggle and is labelled as not the PDF. Filter styles by structure or tag, switch sources, view a 10-up gallery, export PDF + PNG for one style or all styles into the Desktop-first folder, and watch contract, fill, pruned-bullet, and render-time metrics. Server-Sent Events watch `examples/`, `sources/current/`, and `designs/` and refresh the catalog on changes.

## Architecture

- `src/catalog.ts` — the 10 `defineDesign` style profiles; `src/design-kit.ts` validates token choices, single-column layout, no hidden text, and no uppercase transforms in ATS styles. `designs/tokens.json` holds the allowed scales (margin cap 0.6in). ATS small-caps use `font-variant-caps` (`small-caps` / `all-small-caps`), never `text-transform: uppercase`.
- `src/styles.ts` — `buildCSS` emits Letter `@page` rules and CSS custom properties (`--sp-*`, `--t-*`); `scaleVars` updates them in place; `pageContract` reads `sources/contracts.json`; `requiredFill` applies a loaded contract; section order comes from `RESUME_ORDER` / `CV_ORDER` in `src/tokens.ts`.
- `src/pipeline.ts` — `marked` → HTML shaping (`wrapHeaderMeta`, `restructureExperienceHeaders`, `wrapSections`, `orderSections`) → `htmlDoc` → one Puppeteer browser with shared pages → `searchFit` CSS-variable binary search → `page.pdf` → `pdf-lib` page count → single batch `scripts/pdf-probe.py` PyMuPDF probe (via `src/render-cache.ts`) for fill, blank pages, page-2 heading, out-of-bounds blocks, and orphaned headings. Optional backoff shrinks scales when pages exceed the contract.
- `src/prune.ts` — bullet scoring for the opt-in `--auto-prune` fallback; scores bullets from every section and keeps at least one bullet per role.
- `src/export-resumes.ts` — CLI flags, source discovery, task planning, JSON/text reporting, and non-zero exit on contract failure.
- `src/dashboard.ts` — local HTTP dashboard, preview and export endpoints, file serving, and SSE watch.
- `scripts/gate.mjs` — six-step verification: TypeScript build, tests, design catalog check, export of both examples in all 10 styles (20 PDFs) to `output/pdf`, contract verification, and PDF sanity.

## Source format

Required `##` headings (exact): `Summary`, `Experience`, `Technical Skills`, `Education`, `Certifications`. Optional: `Selected Projects`. Header: `# Name`, then one paragraph with location, a hard break (two trailing spaces or `<br>`), then contact details. Experience entries use `### Role` immediately followed by a `**Date**` paragraph; that adjacency becomes the role/date header row. See `examples/sample-resume.md` and `examples/sample-cv.md`.

## Verification

```powershell
bun run gate
bun run test
bun run designs -- --check
```

`bun run gate` runs the six steps in order and stops on the first failure; step 4 exports both examples in all 10 styles (20 PDFs) to `output/pdf` so PDF sanity has PDFs to check, and PDF sanity prints `SKIP` when `py -3.13` cannot import `fitz`.

## Privacy

Personal sources in `sources/current/` and `sources/archive/` and in-repo generated output (`output/`, `designs/gallery/`, `*.png`) are gitignored; default exports go to `<Desktop>\resume-generator` outside the repo. Only the tracked `examples/` and code are shared; no personal data or private paths are required to use or publish the tool, and public documentation carries no personal names or owner-specific branding.

## Requirements

- Bun (pinned `packageManager: bun@1.5.0`) and Node to run the compiled CLI and tests.
- Puppeteer Chromium, installed by `bun install`.
- `py -3.13` with PyMuPDF (`fitz`) for the authoritative fill and layout probe; when unavailable, fill reports `SKIP` and verification falls back to page counts.
- Letter paper; system font stacks (Calibri, Aptos, Segoe UI, Arial, Helvetica, Cambria, Georgia, Times New Roman, Merriweather) with declared fallbacks.

## License

MIT — see [LICENSE](LICENSE).


