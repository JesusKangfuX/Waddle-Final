# ต่อภาพหน้าจอเป็นแผ่นเดียว: python scripts/sheet.py out.png [--top N] [--offset N] img1 img2 ...
import sys
from PIL import Image, ImageDraw
args = sys.argv[1:]
out = args.pop(0)
top, offset = 844, 0
while args and args[0].startswith("--"):
    k = args.pop(0); v = int(args.pop(0))
    if k == "--top": top = v
    if k == "--offset": offset = v
ims = [Image.open(p) for p in args]
w = 390
g = Image.new("RGB", (len(ims) * (w + 10) - 10, top + 22), "white")
d = ImageDraw.Draw(g)
for i, (im, p) in enumerate(zip(ims, args)):
    crop = im.crop((0, offset, w, min(im.size[1], offset + top)))
    g.paste(crop, (i * (w + 10), 22))
    d.text((i * (w + 10) + 4, 4), p.split("/")[-1][:-4] + f"  ({im.size[1]}px)", fill="black")
g.save(out)
