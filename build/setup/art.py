"""Makes the pictures in art/ and stitches.h. Only needed when the icon or a word changes: the results are kept in the repository.

   python3 art.py <folder with plain.png, sewn.png and stitches.json>

   plain.png is the icon without its bird and its stitches, sewn.png the same with the stitches, both 768 px, from the icon's own
   Blender scene. The bird comes in the pieces the settings use. Needs pillow, fonttools and brotli."""
import io, json, os, sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont
here = os.path.dirname(os.path.abspath(__file__)); src = sys.argv[1]; ui = f'{here}/../../src/ui'
save = lambda im, n: im.save(f'{here}/art/{n}.png')

def shadow(im, pad, tint, much, blur, dx, dy):
    """The picture with its own soft shadow under it, on a canvas that is `pad` larger on each side."""
    big = Image.new('RGBA', (im.width + 2 * pad, im.height + 2 * pad)); big.paste(im, (pad, pad))
    a = ImageChops.offset(big.getchannel('A').filter(ImageFilter.GaussianBlur(blur)), dx, dy).point(lambda v: round(v * much))
    under = Image.new('RGBA', big.size, tint); under.putalpha(a)
    return Image.alpha_composite(under, big)

# ---- the felt, and its thread
rings = json.load(open(f'{src}/stitches.json')); plain = Image.open(f'{src}/plain.png').convert('RGBA'); sewn = Image.open(f'{src}/sewn.png').convert('RGBA')
save(shadow(plain, 48, (30, 6, 12), .42, 15, 0, 14), 'felt')
near = Image.new('L', sewn.size); d = ImageDraw.Draw(near); at = lambda x, y: (x * 7.68, 768 - y * 7.68)
for r in rings:
    for a, b, c, e, f, g in r: d.line([at(a, b), at(c, e), at(f, g)], 255, 20); [d.ellipse([p - 10, q - 10, p + 10, q + 10], 255) for p, q in (at(a, b), at(f, g))]
sewn.putalpha(ImageChops.multiply(sewn.getchannel('A'), near)); save(sewn, 'thread')
with open(f'{here}/stitches.h', 'w') as h:
    h.write('/* Made by art.py: every stitch of the icon, sheet by sheet from the outside in. Where it starts, its middle and its end, in the icon\'s units (0 to 100, y up). */\n')
    h.write(f'enum {{ STITCHES = {sum(map(len, rings))} }};\nstatic const float stitches[STITCHES][6] = {{\n')
    for r in rings: h.write(''.join('  {' + ', '.join(f'{v:.2f}f' for v in s) + '},\n' for s in r))
    h.write('};\n')

# ---- the bird
for n in ('back1', 'back2', 'body', 'eye', 'wing1', 'wing2', 'wing3'):
    im = Image.open(f'{ui}/settings/bird/red-{n}.webp').convert('RGBA')
    save(im if n == 'eye' else shadow(im, 20, (60, 12, 20), .2, 5.4, 4, 6), n)

# ---- the words, twice as large as on an ordinary screen
def font(size, weight):
    f = instantiateVariableFont(TTFont(f'{ui}/fonts/onest-latin-wght-normal.woff2'), {'wght': weight}); f.flavor = None
    b = io.BytesIO(); f.save(b); b.seek(0); return ImageFont.truetype(b, size)
def word(t, f, tint, width=0):
    l, top, r, low = f.getbbox(t, 'ls'); w = width or r - l + 4
    im = Image.new('RGBA', (w, f.size + 8), tint + (0,)); m = Image.new('L', im.size); ImageDraw.Draw(m).text(((w - (r - l)) / 2 - l, f.size - 8), t, 255, f, 'ls'); im.putalpha(m); return im
cream = (255, 248, 238); big, small = font(120, 620), font(35, 600)
wide = max(round(big.getlength(c)) for c in '0123456789')
strip = Image.new('RGBA', (wide * 10, big.size + 8), cream + (0,))
for i in range(10): strip.paste(word(str(i), big, cream, wide), (wide * i, 0)) # all as wide as the widest, so the number doesn't tremble
save(strip, 'digits'); save(word('%', font(64, 620), cream), 'percent')
for t in ('Installing', 'Updating', 'Hummingbird'): save(word(t, small, cream), t.lower())

# ---- what it says when it went wrong
def note(n, title, text):
    a, b, c = font(38, 650), font(32, 450), font(34, 600); ink = (22, 22, 22); w = round(max(a.getlength(title), max(b.getlength(x) for x in text))) + 380; h = 124 + 42 * len(text)
    im = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(im); d.rounded_rectangle([0, 0, w - 1, h - 1], 64, (255, 255, 255)); d.text((60, 74), title, ink, a, 'ls')
    for i, x in enumerate(text): d.text((60, 122 + 42 * i), x, ink, b, 'ls')
    y = h // 2; d.rounded_rectangle([w - 240, y - 44, w - 40, y + 44], 44, ink); d.text((w - 140, y), 'Close', (255, 255, 255), c, 'mm'); save(shadow(im, 40, (30, 6, 12), .4, 14, 0, 12), n)
note('nospace', 'It couldn’t be installed', ['The disk may be full. Make some room,', 'then open this file again.'])
note('inuse', 'It couldn’t be installed', ['The browser is still open and won’t close.', 'Restart the PC, then open this file again.'])
