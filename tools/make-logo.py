# -*- coding: utf-8 -*-
"""Derive the app's logo assets from the original artwork.

The source is 1408x768 with the artwork occupying only 410x561 in the middle —
79% empty margin, which would make every CSS size look wrong. Everything here is
produced by trimming to the real ink box and resizing from that.

The art is flat purple line work on transparency, so a 256-colour palette is
visually identical to full RGBA and roughly a quarter of the bytes. This ships
on every page load, so that matters.
"""
import os
from PIL import Image

SRC = 'assets/logo-source.png'      # the untouched original
OUT = 'public/icons'

im = Image.open(SRC).convert('RGBA')

# A faint halo of alpha 1-15 covers the whole canvas, so getbbox() (which counts
# any alpha > 0) returns the full frame and trims nothing. Clear the halo first,
# then measure — otherwise the artwork keeps its empty margin and renders as a
# speck, and the halo itself shows as a ghost box on a dark background.
ALPHA_FLOOR = 8
alpha = im.getchannel('A')
im.putalpha(alpha.point(lambda v: 0 if v <= ALPHA_FLOOR else v))

box = im.getchannel('A').point(lambda v: 255 if v > 0 else 0).getbbox()
art = im.crop(box)
print('source %s -> trimmed %s  (box %s)' % (im.size, art.size, box))


def fit(img, w, h):
    out = img.copy()
    out.thumbnail((w, h), Image.LANCZOS)
    return out


def square(img, size, pad_ratio):
    """Centre the art on a transparent square, leaving pad_ratio breathing room."""
    inner = int(round(size * (1 - 2 * pad_ratio)))
    w, h = img.size
    scale = min(inner / w, inner / h)
    nw, nh = max(1, int(round(w * scale))), max(1, int(round(h * scale)))
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    resized = img.resize((nw, nh), Image.LANCZOS)
    canvas.paste(resized, ((size - nw) // 2, (size - nh) // 2), resized)
    return canvas


def save_small(img, path):
    """Palette-quantise while keeping a real alpha channel."""
    q = img.quantize(colors=256, method=Image.FASTOCTREE).convert('RGBA')
    q.putalpha(img.getchannel('A'))
    q.quantize(colors=256, method=Image.FASTOCTREE).save(path, optimize=True)


os.makedirs(OUT, exist_ok=True)

# The in-app logo. Biggest on-screen use is the auth panel at ~96px tall, so
# 256 covers it at 2x with room to spare.
save_small(fit(art, 256, 256), 'public/logo.png')

# Favicon. The full logo is fine at 48 but turns to a pale smudge at 16 — the
# circuit filigree is finer than the pixel grid. So the small entries use a tight
# crop of the trunk, which is the one part of the mark with enough mass to
# survive: a browser picks the nearest size and never composites them, so each
# entry only has to work on its own.
def crop_frac(img, l, t, r, b):
    w, h = img.size
    return img.crop((int(w * l), int(h * t), int(w * r), int(h * b)))

TRUNK = crop_frac(art, 0.33, 0.33, 0.67, 0.72)

# All three entries use the trunk, not just the small ones. A browser picks 16
# for a tab and 48 for a bookmark bar, and mixing the full tree in at 48 meant
# the same site showed two different marks depending on where you looked.
ico_16 = square(TRUNK, 16, 0.02)
ico_32 = square(TRUNK, 32, 0.02)
ico_48 = square(TRUNK, 48, 0.02)
# `sizes` drives the loop; for each entry Pillow looks for a supplied image of
# exactly that size and only resizes the base when it finds none. So every size
# has to be listed AND supplied, or the extras are silently dropped.
ico_48.save('public/favicon.ico', format='ICO',
            sizes=[(16, 16), (32, 32), (48, 48)],
            append_images=[ico_32, ico_16])

# PWA icons. The plain ones keep transparency; the maskable one is flattened and
# padded hard, because Android crops it to the launcher's shape and anything
# near the edge is lost.
save_small(square(art, 192, 0.06), os.path.join(OUT, 'icon-192.png'))
save_small(square(art, 512, 0.06), os.path.join(OUT, 'icon-512.png'))

maskable = square(art, 512, 0.20)
bg = Image.new('RGBA', maskable.size, (250, 248, 244, 255))
save_small(Image.alpha_composite(bg, maskable), os.path.join(OUT, 'icon-maskable-512.png'))

print()
total = 0
for f in ['public/logo.png', 'public/favicon.ico',
          'public/icons/icon-192.png', 'public/icons/icon-512.png',
          'public/icons/icon-maskable-512.png']:
    kb = os.path.getsize(f) / 1024
    total += kb
    print('  %-38s %6.1f KB  %s' % (f, kb, Image.open(f).size))
print('  %-38s %6.1f KB' % ('total', total))
