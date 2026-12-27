# Curated designs

A design is a `StyleProfile` in `src/catalog.ts`, built through `defineDesign` in `src/design-kit.ts`. There are exactly 10 curated styles, all `kind: "both"`: each works for both resumes and CVs. `designs/ledger.json` mirrors the catalog's slugs and labels and is validated by `bun run designs -- --check`.

The 2026 roster comprises ten primary-source-verified professional resume and CV templates: official Office/OpenXML `.docx` files, a LaTeX resume class, and PDF geometry. Every entry is single-column, Letter, and strictly grayscale (equal RGB channels). `experiment-professional` is the refined serif editorial resume default; `jakes-resume` is the CV default.

| Slug | Label | Structure | Default | Verified source | Character |
| --- | --- | --- | --- | --- | --- |
| `experiment-professional` | Experiment Professional | editorial | resume | Editorial baseline | Refined serif editorial, wide margins, restrained single hairline rule |
| `jakes-resume` | Jake's Resume | ats | cv | MIT open-source LaTeX resume (jakegut/resume, after sb2nov; `\pdfgentounicode=1`) | Georgia all-small-caps centered masthead, ruled small-caps section heads, right-aligned dates |
| `indeed-simple` | Indeed Simple | modern | — | Indeed official Simple resume template (.docx) | Arial body, centered Georgia name, bold uppercase rule-free headings, inline role/date |
| `yale-general` | Yale General | modern | — | Yale College General Resume Template v.1, Yale OCS (.docx) | Times New Roman, uppercase name, bold italic contact, ruled small-caps heads, italic roles |
| `mit-template-a` | MIT Template A | editorial | — | MIT CAPD Template A (.docx) | Centered Times name, full-width hairline rule, 14pt bold title-case ruled sections, bold role / regular date |
| `harvard-bullet` | Harvard Bullet | ats | — | Harvard MCCS Bullet Point Resume Template (.docx) | Calibri 11pt uniform typography, centered bold name and title-case headings, no rules, dates right |
| `oxford-said-cv` | Oxford Saïd CV | ats | — | Oxford Saïd Business School CV template (PDF) | Arial, centered name over hairline rule, dates-left / organization-right entry tab grid, indented bullets |
| `stanford-gsb` | Stanford GSB | ats | — | Stanford Graduate School of Business Resume Template (.docx) | Centered all-small-caps name, centered contact, underlined regular-weight section heads, dates right |
| `rezi-compact` | Rezi Compact | modern | — | Rezi Compact resume template (.docx) | Merriweather, centered 22pt name, bold uppercase ruled headings, single-line inline role/company/date entry row |
| `shrm-executive` | SHRM Executive | editorial | — | SHRM executive resume sample + Spencer Stuart retained-search standard (PDF/fonts) | Arial, left uppercase name with 1pt rule, stacked contact block, uppercase ruled headings |

## Token grammar

`designs/tokens.json` is the scale authority, loaded by `src/tokens.ts`:

| Scale | Values |
| --- | --- |
| `typePt` | 9.5, 10, 10.5, 11, 11.5, 12, 13, 14, 16, 22, 24 |
| `lineHeight` | 1.2, 1.25, 1.3, 1.35 |
| `marginIn` | 0.35, 0.4, 0.45, 0.5, 0.55, 0.6 |
| `spacingPt` | 1.5, 2, 3, 4, 6, 8, 10, 12, 16, 20 |
| `rulePt` | 0.5, 0.75, 1, 1.5 |

`defineDesign` snaps every type, spacing, line-height, and margin field to those scales. `validateDesign` rejects off-scale values, multi-column CSS (`grid-template-columns: repeat(2..9)`, `column-count`), hidden text (`display: none`, `visibility: hidden`), and `text-transform: uppercase` on `structure: 'ats'` profiles (ATS profiles use `font-variant-caps: all-small-caps` instead). `structure` is one of `ats`, `editorial`, `modern`; ATS profiles set `ats: true`. `sectionOrderFor` in `src/styles.ts` applies `RESUME_ORDER` / `CV_ORDER` from `src/tokens.ts` to every style (resumes put Technical Skills before Experience, CVs reverse them), not only ATS profiles.

## Auto-fit

`src/styles.ts` emits `@page { size: Letter; ... }` and CSS custom properties (`--sp-*`, `--t-*`, `--t-lineHeight`). `searchFit` in `src/pipeline.ts` binary-searches spacing and type scales (~6 steps) on a reused Puppeteer page, then writes one final PDF and verifies page count and fill against `sources/contracts.json`. Only `experiment-professional` declares explicit `fit: { spacing: [min, max], type: [min, max] }` bounds (`spacing [0.92, 1.45]`, `type [0.92, 1.06]`); all other profiles use `defaultFit` (`spacing [0.72, 1.45]`, `type [0.85, 1.06]`). Backoff shrinks scales further if the PDF still exceeds `contract.max`.

Fill is the last page's lowest text-block bottom divided by page height, measured from the final PDF by `scripts/pdf-probe.py` (PyMuPDF; `scripts/pdf-fill.py` is used only by gate step 6). Resume: 90% on 1 page, 70% on 2; CV: 80% on 2 pages. Never 3+ pages. `--no-fit` disables the search without disabling the checks.

## Gallery and checks

| Want | Run |
| --- | --- |
| Verify catalog and ledger | `bun run designs -- --check` |
| List style profiles | `bun run designs -- --list` or `node dist/export-resumes.js --list` |
| Generate all 10 PDFs + PNGs for one source | `node dist/export-resumes.js "<file>.md" --gallery` |
| Generate one style with preview | `node dist/export-resumes.js "<file>.md" --style <slug> --preview` |
| Run the full verification chain | `bun run gate` |

Gallery output lands in `designs/gallery/<stem>.<slug>.pdf` and `.png` (gitignored). `--preview` writes both PDFs and PNGs to the Desktop-first default export folder (`<Desktop>\resume-generator`, fallback `<Downloads>\resume-generator`) unless `--gallery`, `--verify`, or `--out` redirects them; `output/pdf/` and `output/png/` are fallbacks only when no default export folder applies.

## Adding a style

1. Add a `defineDesign` entry to `src/catalog.ts` using only values from `designs/tokens.json`. `defineDesign` throws on any violation.
2. Add a matching `{ slug, label, status: "active", kind: "both", note }` entry to `designs/ledger.json`.
3. Run `bun run designs -- --check`, `bun run test`, and `bun run export -- "examples/sample-resume.md" --gallery` plus the same for `examples/sample-cv.md`; confirm all styles pass the contract check for both kinds.
4. Update this README's style table and the `README.md` style table to match the catalog.
