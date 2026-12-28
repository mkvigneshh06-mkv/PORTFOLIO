"""Make the public copy of the resume without the phone number, and prove it is gone.

    python scripts/public-pdf.py make  <private.pdf> <carlito.ttf>   writes public/MK_Vignesh_Resume.pdf
    python scripts/public-pdf.py check <any.pdf>                     exits 1 if a phone number is found

Needs PyMuPDF (pip install pymupdf) and the Carlito font the resume is set in
(open licence, fonts.google.com/specimen/Carlito). The number itself is never written in this file.
"""
import hashlib
import re
import shutil
import sys
import tempfile
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "MK_Vignesh_Resume.pdf"
PHONE = re.compile(r"(?:\+\s*\d{1,3}[\s-]*)?\d(?:[\s().-]*\d){9,}")


def problems(path):
    """Look for a phone number in text, links, metadata, notes, attachments and raw objects."""
    doc = pymupdf.open(path)
    found = []

    def scan(where, text):
        # Dates such as D:20261226102411+00'00' are not phone numbers.
        text = re.sub(r"D:\d{14}[^\s)>]*", "", text or "")
        if PHONE.search(text) or "tel:" in text.lower():
            found.append(where)

    for page in doc:
        n = page.number + 1
        scan(f"page {n} text", page.get_text())
        for link in page.get_links():
            scan(f"page {n} link", str(link.get("uri", "")))
        for note in page.annots() or []:
            scan(f"page {n} note", str(note.info))
        if page.get_images():
            found.append(f"page {n} has images, look at them by eye")
    scan("metadata", " ".join(str(v) for v in (doc.metadata or {}).values()))
    scan("xml metadata", doc.get_xml_metadata())
    if doc.embfile_count():
        found.append("attachments")
    for xref in range(1, doc.xref_length()):
        for key in ("ActualText", "Alt", "Contents", "URI"):
            kind, value = doc.xref_get_key(xref, key)
            if kind == "string":
                scan(f"object {xref} {key}", value)
    if Path(path).read_bytes().count(b"%%EOF") > 1:
        found.append("older saved version still inside the file")
    return found


def make(src, font_file, out):
    doc = pymupdf.open(src)
    page = doc[0]
    lines = [l for b in page.get_text("dict")["blocks"] for l in b.get("lines", [])]
    line = next(l for l in lines if PHONE.search("".join(s["text"] for s in l["spans"])))
    text = "".join(s["text"] for s in line["spans"])
    span = line["spans"][0]
    keep = [p.strip() for p in text.split("|") if not PHONE.search(p)]
    links = [l for l in page.get_links() if l["from"].intersects(line["bbox"])]
    for l in links:
        page.delete_link(l)
    page.add_redact_annot(pymupdf.Rect(line["bbox"]), fill=False)
    page.apply_redactions()

    font = pymupdf.Font(fontfile=font_file)
    size, sep = span["size"], "  |  "
    width = font.text_length(sep.join(keep), size)
    x, y = (page.rect.width - width) / 2, line["spans"][0]["origin"][1]
    writer = pymupdf.TextWriter(page.rect)
    for i, part in enumerate(keep):
        start = x
        writer.append((x, y), part, font=font, fontsize=size)
        x += font.text_length(part, size)
        uri = next((l["uri"] for l in links if part.split("/")[-1].split("@")[0] in l.get("uri", "")), None)
        if uri:
            box = pymupdf.Rect(start, y - size, x, y + size * 0.3)
            page.insert_link({"kind": pymupdf.LINK_URI, "from": box, "uri": uri})
        if i < len(keep) - 1:
            writer.append((x, y), sep, font=font, fontsize=size)
            x += font.text_length(sep, size)
    color = [((span["color"] >> n) & 255) / 255 for n in (16, 8, 0)]
    writer.write_text(page, color=color)
    doc.subset_fonts()
    doc.set_metadata({"title": "M K Vignesh - Resume", "author": "M K Vignesh"})
    doc.del_xml_metadata()
    doc.save(out, garbage=4, deflate=True, clean=True)


if __name__ == "__main__":
    args = sys.argv[1:]
    if not (args[:1] == ["make"] and len(args) == 3) and not (args[:1] == ["check"] and len(args) == 2):
        sys.exit(__doc__)
    target = args[1]
    if args[0] == "make":
        # Checked in a private place first, so an unclean copy never reaches the public folder.
        with tempfile.TemporaryDirectory() as folder:
            draft = Path(folder) / "resume.pdf"
            make(args[1], args[2], draft)
            found = problems(draft)
            if not found:
                OUT.parent.mkdir(exist_ok=True)
                shutil.copyfile(draft, OUT)
        target = OUT
    else:
        found = problems(target)
    print("\n".join(f"FOUND: {f}" for f in found) or f"clean: {target}")
    if not found and Path(target).resolve() == OUT:
        (ROOT / "scripts" / "public-pdf.sha256").write_text(hashlib.sha256(OUT.read_bytes()).hexdigest() + "\n")
    sys.exit(1 if found else 0)
