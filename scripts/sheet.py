"""Contact sheet of screenshots: python scripts/sheet.py out.png columns cell_width a.png b.png ..."""
import sys
import pymupdf

out, cols, width, files = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
pics = [pymupdf.Pixmap(f) for f in files]
height = max(p.height * width / p.width for p in pics)
gap = 10
doc = pymupdf.open()
page = doc.new_page(width=cols * (width + gap) - gap, height=-(-len(pics) // cols) * (height + gap) - gap)
for i, (f, p) in enumerate(zip(files, pics)):
    x, y = (i % cols) * (width + gap), (i // cols) * (height + gap)
    page.insert_image(pymupdf.Rect(x, y, x + width, y + p.height * width / p.width), filename=f)
page.get_pixmap().save(out)
