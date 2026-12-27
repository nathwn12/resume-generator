# Sources

Markdown sources are the single input to every export. Tracked examples live in `examples/`; live personal sources belong in `sources/current/` and superseded ones in `sources/archive/`. Both `sources/current/` and `sources/archive/` are gitignored, as are `sources/stats.json` and generated artifacts.

## Discovery and naming

- With no positional file, `dist/export-resumes.js` sweeps `sources/current/` if it contains Markdown, otherwise `examples/`. `--sources <dir>` overrides the discovery root.
- An explicit `<file>.md` resolves relative to the current directory first, then against the source roots.
- Any `.md` basename is accepted. The filename determines the page contract: `sourceKind` (`src/styles.ts`) matches `/^cv[-_ ]|-cv\.md$/i`, so basenames starting with `cv-`, `cv_`, or `cv ` or ending with `-cv.md` (case-insensitive) are CVs; bare `cv` (e.g. `cv.md`) and everything else are resumes.
- `bun run new -- "<Title>" [resume|cv]` scaffolds `Resume - <Title>.md` or `CV - <Title>.md` from the matching example, inserting `<!-- TODO -->` placeholders under the five required headings. It refuses to overwrite an existing file and writes to `sources/current/` if present, else `examples/`.

## Required structure

Every source must contain these exact `##` headings (the validator checks `^##\s+Title$`; trailing spaces or `###` fail before rendering):

1. `## Summary`
2. `## Experience`
3. `## Technical Skills`
4. `## Education`
5. `## Certifications`

Optional: `## Selected Projects`.

**Header:** `# Name`, then one paragraph holding location, a hard break (two trailing spaces or `<br>`), then contact details (email, links). `wrapHeaderMeta` ignores the style's `ats` flag: it splits on `<br>` and `|` and emits `.meta-line` spans (`.meta-location` first, `.meta-contact` for the rest); styles control visual separation via CSS.

**Experience rows:** `### Role` immediately followed by a `**Date**` paragraph. Only this adjacency produces the `.exp-head` role/date row. Company or scope lines may follow as normal paragraphs; bullets use `-` or `*`.

Section display order comes from `sectionOrderFor` (`src/styles.ts`), which applies `RESUME_ORDER` (Summary, Technical Skills, Experience, Selected Projects, Education, Certifications) to resumes and `CV_ORDER` (Summary, Experience, Technical Skills, Selected Projects, Education, Certifications) to CVs for every style, not only ATS styles.

See `examples/sample-resume.md` and `examples/sample-cv.md` for complete, contract-passing references.

## Contracts

`sources/contracts.json` maps exact basenames to `{ min, max, minFill, overflowMinFill }`:

| Source kind | Pages | Minimum fill |
| --- | --- | --- |
| Resume | 1 page preferred, gracefully expands to 2 on overflow | 90% on 1 page, 70% on 2 pages |
| CV | Exactly 2 pages | 80% |

Never 3+ pages. Unlisted basenames use those defaults. Fill is measured from the final PDF by `scripts/pdf-probe.py` (PyMuPDF; `scripts/pdf-fill.py` is gate step 6 only) and auto-fit attempts to reach it before reporting a failure.

## Overflow and pruning

When a source cannot fit its contract in any of the 10 styles, `node dist/export-resumes.js "<file>.md" --gallery --json` reports `contractError`, `fillError`, and `agentHint` with the bullet count and an overflow suggestion. The authoring agent should edit the Markdown: keep the five required `##` headings, keep quantified impact, trim low-impact bullets from older roles first, shorten the Summary, and drop `Selected Projects` only if still needed. `--auto-prune` is an opt-in local fallback (off by default). See [skills/resume-generator/SKILL.md](../skills/resume-generator/SKILL.md) for the full procedure.

## Privacy

`sources/current/` and `sources/archive/` are gitignored so personal career data and private filenames stay local. Only `examples/` and code are tracked; do not commit personal sources or generated PDFs/PNGs.