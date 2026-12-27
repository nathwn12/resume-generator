#!/usr/bin/env python3
"""Authoritative PDF conformance probe: fill, blank pages, breaks and bounds."""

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
            # A heading merged with its following body in one PDF text block is not orphaned.
            if text in HEADINGS and len(lines) == 1 and index == len(blocks) - 1:
                orphans += 1
    return outside, orphans


if len(sys.argv) > 1:
    rc = 0
    for name in sys.argv[1:]:
        doc = fitz.open(name)
        blank = [
            i + 1
            for i in range(doc.page_count)
            if not doc.load_page(i).get_text().strip()
        ]
        outside, orphans = layout_issues(doc)
        print(
            f"{name}\t{doc.page_count}\t{fill(doc):.4f}\t{int(bool(blank))}\t{start_heading(doc)}\t{outside}\t{orphans}"
        )
        if blank or outside or orphans:
            rc = 1
    raise SystemExit(rc)

doc = fitz.open(stream=sys.stdin.buffer.read(), filetype="pdf")
print(f"{fill(doc):.4f}")
