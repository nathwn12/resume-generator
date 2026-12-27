#!/usr/bin/env python3
"""Combined PDF conformance probe + stacked PNG preview in one interpreter.

Prints one TSV line per file (fill ratio, blank-page flag, page-2 heading,
outside-page block count, orphaned-heading count) and writes its own stacked
PNG previews (via stacked()) for files listed after --preview (or all files
when a preview output directory is set via --preview-out-dir/PREVIEW_OUT_DIR).
"""

import argparse
import io
import os
import sys

import fitz

HEADINGS = {
    "summary",
    "technical skills",
    "experience",
    "selected projects",
    "education",
    "certifications",
}


def fill(doc):
    page = doc[-1]
    blocks = [b for b in page.get_text("blocks") if b[4].strip()]
    if not blocks:
        return 0.0
    return max(b[3] for b in blocks) / page.rect.height


def start_heading(doc):
    if doc.page_count != 2:
        return ""
    blocks = [
        b[4].strip().splitlines()[0].strip()
        for b in doc.load_page(1).get_text("blocks")
        if b[4].strip()
    ]
    head = next(
        (b for b in blocks[:3] if b.rstrip(":").strip().lower() in HEADINGS), None
    )
    return head or ""


def layout_issues(doc):
    outside = 0
    orphans = 0
    for page in doc:
        blocks = [b for b in page.get_text("blocks") if b[4].strip()]
        for block in blocks:
            if (
                block[0] < -1
                or block[1] < -1
                or block[2] > page.rect.width + 1
                or block[3] > page.rect.height + 1
            ):
                outside += 1
        for index, block in enumerate(blocks):
            lines = [line.strip() for line in block[4].strip().splitlines() if line.strip()]
            if not lines:
                continue
            text = lines[0].rstrip(":").lower()
            if text in HEADINGS and len(lines) == 1 and index == len(blocks) - 1:
                orphans += 1
    return outside, orphans


def stacked(doc, out_path):
    from PIL import Image
    zoom = 96 / 72
    pages = [
        Image.open(io.BytesIO(
            doc.load_page(i).get_pixmap(matrix=fitz.Matrix(zoom, zoom), alpha=False).tobytes("png")
        )).convert("RGB")
        for i in range(doc.page_count)
    ]
    gutter = 18 if len(pages) > 1 else 0
    width = max(p.width for p in pages)
    height = sum(p.height for p in pages) + gutter * (len(pages) - 1)
    canvas = Image.new("RGB", (width, height), (208, 208, 208))
    y = 0
    for page in pages:
        canvas.paste(page, (0, y))
        y += page.height + gutter
    canvas.save(out_path)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("files", nargs="*")
    parser.add_argument("--preview", nargs="*", default=[])
    parser.add_argument("--preview-out-dir")
    args = parser.parse_args()
    out_dir = args.preview_out_dir or os.environ.get("PREVIEW_OUT_DIR")
    preview_set = set(args.preview) if args.preview else (set(args.files) if out_dir else set())
    rc = 0
    for name in args.files:
        doc = fitz.open(name)
        blank = [
            i + 1
            for i in range(doc.page_count)
            if not doc.load_page(i).get_text().strip()
        ]
        outside, orphans = layout_issues(doc)
        print(
            f"{name}\t{doc.page_count}\t{fill(doc):.4f}\t{int(bool(blank))}\t{start_heading(doc)}\t{outside}\t{orphans}",
            flush=True,
        )
        if name in preview_set:
            stem = os.path.splitext(os.path.basename(name))[0] + ".png"
            out_path = os.path.join(out_dir, stem) if out_dir else os.path.join(os.path.dirname(name), stem)
            stacked(doc, out_path)
        if blank or outside or orphans:
            rc = 1
    raise SystemExit(rc)


if __name__ == "__main__":
    main()
