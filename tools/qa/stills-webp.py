#!/usr/bin/env python3
"""A still from tools/qa/stills.js as a WebP of a given size under a byte limit.
     python tools/qa/stills-webp.py <in.png> <out.webp> <WxH> <max kB> [x0,y0,x1,y1 crop in source pixels]
   Crop (optional), Lanczos resize, then the highest quality that fits the limit. Prints size, quality and bytes."""
import io, sys
from PIL import Image
src, dst, size, cap = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4])
w, h = (int(v) for v in size.lower().split('x'))
im = Image.open(src).convert('RGB')
if len(sys.argv) > 5:
    im = im.crop(tuple(int(v) for v in sys.argv[5].split(',')))
if abs(im.width / im.height - w / h) > 0.01:
    sys.exit('aspect of the source (%d x %d) does not match %s: give a crop' % (im.width, im.height, size))
im = im.resize((w, h), Image.LANCZOS)
best = None
for q in range(95, 39, -3):
    b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6)
    if b.tell() <= cap * 1024:
        best = (q, b.getvalue()); break
if best is None:
    sys.exit('does not fit %s kB even at quality 40' % cap)
open(dst, 'wb').write(best[1])
print('%s %dx%d quality %d %d bytes' % (dst, w, h, best[0], len(best[1])))
