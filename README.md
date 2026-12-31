# resume-generator

Turn one Markdown resume or CV into 10 Letter PDFs and 10 matching PNG previews in ten styles that satisfy strict page and fill contracts.

---

[Quickstart](#quickstart) · [Same resume, two layouts](#same-resume-two-layouts) · [What passed](#what-passed) · [Choose a style](#choose-a-style) · [How page checks work](#how-page-checks-work) · [Reference](#reference)

## Quickstart

From the repo root, with Bun and Node installed. Full fill checks require Python 3.13 with PyMuPDF; if that probe is unavailable, fill reports `SKIP` and only page counts are checked.

```powershell
bun install --frozen-lockfile
bun run export -- "examples/sample-resume.md" --gallery
```

One input with `--gallery` writes 10 PDFs and 10 PNG previews into `designs/gallery/`. Open `designs/gallery/` to compare the 10 styles. Plain `bun install` installs dependencies and Puppeteer's Chromium; `--frozen-lockfile` pins the lockfile for a reproducible install. Both commands were run on the sample resume for the evidence below, each with exit code 0.

![Terminal: real captured export run on examples/sample-resume.md](assets/readme/terminal.gif)

The GIF above is rendered from the real captured stdout of an export run on `examples/sample-resume.md`, condensed for display.

## Same resume, two layouts

The same sample resume, rendered in two styles. Crops run from the name through Technical Skills and the first Experience entry at equal scale, taken from the six-style sheet linked below.

<a href="assets/readme/gallery-sheet.jpg"><img src="assets/readme/crops/experiment-professional-top.jpg" alt="Experiment Professional crop: left-aligned serif name, contact lines, then a fine hairline rule before the Summary heading" width="400" style="max-width:100%;height:auto"></a>

**Experiment Professional** — left-aligned serif name, wide margins, and a fine hairline rule under the contact lines.

<a href="assets/readme/gallery-sheet.jpg"><img src="assets/readme/crops/indeed-simple-top.jpg" alt="Indeed Simple crop: centered bold name and centered contact lines, with no rule before the Summary heading" width="400" style="max-width:100%;height:auto"></a>

**Indeed Simple** — centered bold name over centered contact lines, and no rule before the headings.

Tap either crop to open the full six-style sheet of sample-resume previews: [assets/readme/gallery-sheet.jpg](assets/readme/gallery-sheet.jpg).

## What passed

Two observed rows from one captured sample run on `examples/sample-resume.md`:

| Style | Pages | Last-page fill | Pruned |
| --- | ---: | ---: | ---: |
| Experiment Professional | 1 | 94.6% | 0 |
| Indeed Simple | 1 | 93.8% | 0 |

For a one-page resume the minimum last-page fill is 90%, so both rows pass. Keep the counts separate: one input with `--gallery` gives these 10 renders, while the two-example gate (`bun run gate`) exports both examples in all 10 styles — 20 PDFs — and reports that total on its own. See [How page checks work](#how-page-checks-work) for the contract table and the `SKIP` caveat.

## Choose a style

Pick by the visible difference you want. The two styles above are the pair to compare first; the sheet shows four more of the ten.

- **Jake's Resume** — Georgia all-small-caps centered masthead with ruled small-caps headings; the CV default.
- **Yale General** — Times New Roman, uppercase name, bold italic contact lines, ruled small-caps headings.
- **MIT Template A** — centered Times name over a full-width hairline rule, with bold title-case ruled headings.
- **Harvard Bullet** — uniform Calibri type, centered bold name, title-case headings with no rules, dates right-aligned.
- **Oxford Saïd CV** — centered name over a hairline rule, dates-left and organization-right entry grid, indented bullets.
- **Stanford GSB** — centered all-small-caps name and contact lines, underlined regular-weight section headings.
- **Rezi Compact** — Merriweather type, large centered name, bold uppercase ruled headings, single-line role and date rows.
- **SHRM Executive** — Arial, left uppercase name with a heavy masthead rule and stacked contact lines.

<details>
<summary>Template provenance for all 10 styles</summary>

| Style | Verified real source |
| --- | --- |
| Experiment Professional | Refined serif editorial resume default: wide margins, single hairline rule |
| Jake's Resume | MIT open-source LaTeX resume (`jakegut/resume`, after `sb2nov/resume`); CV default |
| Indeed Simple | Indeed official Simple resume template (`.docx`) |
| Yale General | Yale College General Resume Template v.1, Yale OCS (`.docx`) |
| MIT Template A | MIT Career Advising and Professional Development Template A (`.docx`) |
| Harvard Bullet | Harvard MCCS Bullet Point Resume Template (`.docx`) |
| Oxford Saïd CV | Oxford Saïd Business School CV template (PDF) |
| Stanford GSB | Stanford Graduate School of Business Resume Template (`.docx`) |
| Rezi Compact | Rezi Compact `.docx` template |
| SHRM Executive | SHRM executive resume sample and Spencer Stuart executive-search standard (PDF and fonts) |

All ten styles work for both resumes and CVs, are single-column and pure grayscale, and use Letter paper. Defaults are Experiment Professional for resumes and Jake's Resume for CVs.

</details>

## How page checks work

Each export is checked against a page contract. A violation exits non-zero, so a bad export cannot pass silently.

| Source kind | Pages | Minimum fill | Detection |
| --- | --- | --- | --- |
| Resume | 1 page preferred; expands to 2 on overflow | 90% on 1 page, 70% on 2 pages | Anything not matching the CV rule |
| CV | Exactly 2 pages | 80% | Basename starts with `cv-`, `cv_`, or `cv` plus a space (case-insensitive), or ends with `-cv.md` |

Never 3 or more pages. Fill is measured on the final PDF's last page. When the PyMuPDF probe is unavailable, fill reports `SKIP` and verification falls back to page counts alone — a skipped fill check is never a fill pass. The captured gate run shows both outcomes in one transcript: measured fills in its export step and `SKIP` rows in its contract step. Contracts are defined in `sources/contracts.json` (keyed by exact basename) with defaults for unlisted files: resume `1-2`, CV `2-2`. Fill is measured from the final PDF's last page with PyMuPDF, not from browser `scrollHeight`.

How a run flows, in words: Markdown sources are shaped into sections, auto-fit retries adjust spacing while rendering, each style renders to PDF with a PNG preview, then page count and — when the probe ran — last-page fill are checked. A contract failure is a non-zero exit with machine-readable reasons under `--json`.

## Reference

### Source format

The Markdown source starts with `# Name`, then one paragraph with location, a hard break (two trailing spaces or `<br>`), then contact details. Required `##` headings, in exact form: `Summary`, `Experience`, `Technical Skills`, `Education`, `Certifications`. `Selected Projects` is optional. Experience entries use `### Role` immediately followed by a `**Date**` paragraph; that adjacency becomes the role/date header row. See `examples/sample-resume.md` and `examples/sample-cv.md`. Scaffold a correctly shaped file with `bun run new -- "<Title>" [resume|cv]`.

With no positional file, the exporter discovers Markdown in `sources/current/` if present, otherwise `examples/`. An explicit `.md` path resolves relative to the current directory first, then against the discovered source roots.

### Commands

| Command | What it does |
| --- | --- |
| `bun install` | Install dependencies and Puppeteer's Chromium |
| `bun run build` | Compile TypeScript into `dist/` |
| `bun run export -- "<file>.md" --gallery` | Build and render 10 PDFs and 10 PNGs per input to `designs/gallery/` |
| `node dist/export-resumes.js "<file>.md" --gallery` | Same, from compiled output |
| `node dist/export-resumes.js "<file>.md"` | Export to `<Desktop>\resume-generator` (fallback `<Downloads>\resume-generator`, else an actionable error asking for `--out <dir>`) |
| `node dist/export-resumes.js "<file>.md" --style <slug> --preview` | Render one style, PDF and PNG |
| `node dist/export-resumes.js --list` | List the 10 curated style slugs |
| `node dist/export-resumes.js --json` | Machine-readable diagnostics for agents |
| `node dist/export-resumes.js --verify` | Render and check contracts in a temporary directory, keeping no PDFs |
| `bun run preview` | Show gallery PDFs and PNGs |
| `bun run dashboard` | Live preview dashboard at `http://127.0.0.1:4173` |
| `bun run test` | Compile and run the Node test suite |
| `bun run gate` | Full six-step verification chain (see Verification) |
| `bun run designs -- --check` | Validate the catalog against `designs/ledger.json` |
| `bun run new -- "<Title>" [resume\|cv]` | Scaffold a correctly shaped Markdown source |

Useful flags: `--all`, `--sources <dir>`, `--out <dir>`, `--png-dir <dir>`, `--port <n>`, `--preview`, `--gallery`, `--verify`, `--no-fit`, `--auto-prune`, `--json`, `--dashboard` (alias `--serve`), `--list`, `--help`. `--all` is accepted but redundant: all 10 styles render by default unless `--style` is given. Without `--gallery`, exports default to `<Desktop>\resume-generator`, falling back to `<Downloads>\resume-generator`, else an actionable error asking for `--out <dir>`. To run the compiled CLI directly, `bun run build` compiles TypeScript into `dist/` first.

### Agent usage

[skills/resume-generator/SKILL.md](skills/resume-generator/SKILL.md) is the standalone, model-agnostic agent procedure. For agents, run the export with `--json` and inspect `results[].contractError`, `results[].fillError`, and `results[].agentHint`. If any of the 10 previews fails, edit the Markdown source: keep all five required `##` headings, preserve quantified impact, trim low-impact bullets from older roles first, shorten the Summary, and drop `Selected Projects` only if still overflowing. Re-run until all 10 pass, then report the generated paths. `--auto-prune` enables a local scoring-based bullet-pruning fallback when no agent is driving the edit and is off by default.

### Dashboard

`bun run dashboard` serves a live preview at `http://127.0.0.1:4173`, defaulting to real PDF-derived PNG previews with an `Open PDF` link. The instant HTML draft view sits behind an explicit `HTML draft` toggle and is labeled as not the PDF. Server-Sent Events watch `examples/`, `sources/current/`, and `designs/` and refresh the catalog on changes.

### Verification

`bun run gate` runs six steps in order and stops at the first failure: TypeScript build, tests, design-catalog check, export of both examples in all 10 styles (the two-example gate: 20 PDFs to `output/pdf`, reported separately from the one-input gallery count), contract verification, and PDF sanity. PDF sanity prints `SKIP` when `py -3.13` cannot import `fitz`.

### Privacy

Demo and gallery inputs are sample fixtures only. Personal sources in `sources/current/` and `sources/archive/` and in-repo generated output (`output/`, `designs/gallery/`, `*.png`) are gitignored; default exports go to `<Desktop>\resume-generator` outside the repo. Only the tracked `examples/` and code are shared; no personal data or private paths are required to use or publish the tool.

### Requirements

- Bun (pinned `packageManager: bun@1.5.0`) and Node to run the compiled CLI and tests.
- Puppeteer's Chromium, installed by `bun install`.
- `py -3.13` with PyMuPDF (`fitz`) for the authoritative fill probe; when unavailable, fill reports `SKIP` and checks fall back to page counts.
- Letter paper; system font stacks (Calibri, Aptos, Segoe UI, Arial, Helvetica, Cambria, Georgia, Times New Roman, Merriweather) with declared fallbacks.

### License

MIT — see [LICENSE](LICENSE).
