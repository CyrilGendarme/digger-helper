"""Digger Helper icons: a vinyl record inside scan-frame corners (app colours).

Regenerate from mobile/:  python store/tools/make_icons.py assets/images
Needs Pillow (the backend venv has it). Writes the app icons into assets/images
and the Play Store icon and feature graphic into store/.
"""
import glob
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

out = sys.argv[1] if len(sys.argv) > 1 else "assets/images"
BG, RED, WHITE = (17, 17, 17, 255), (196, 20, 47, 255), (240, 240, 240, 255)
SS = 4  # supersampling


def art(size, scale=1.0, bg=None):
    """Record + corners centred, occupying `scale` of the canvas."""
    S = size * SS
    im = Image.new("RGBA", (S, S), bg or (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    c = S / 2
    R = S * 0.30 * scale  # record radius
    # Record: near-black disc with a subtle rim and grooves.
    d.ellipse((c - R, c - R, c + R, c + R), fill=(28, 28, 28, 255), outline=(70, 70, 70, 255), width=int(S * 0.006))
    for k in range(6):
        r = R * (0.92 - k * 0.075)
        d.ellipse((c - r, c - r, c + r, c + r), outline=(48, 48, 48, 255), width=max(1, int(S * 0.003)))
    # Label and spindle hole.
    L = R * 0.36
    d.ellipse((c - L, c - L, c + L, c + L), fill=RED)
    h = R * 0.06
    d.ellipse((c - h, c - h, c + h, c + h), fill=bg or BG)
    # Groove highlight (a light sweep).
    hl = Image.new("L", (S, S), 0)
    ImageDraw.Draw(hl).pieslice((c - R * 0.9, c - R * 0.9, c + R * 0.9, c + R * 0.9), 200, 240, fill=60)
    hl = hl.filter(ImageFilter.GaussianBlur(S * 0.01))
    ring = Image.new("L", (S, S), 0)
    ImageDraw.Draw(ring).ellipse((c - R * 0.9, c - R * 0.9, c + R * 0.9, c + R * 0.9), fill=255)
    ImageDraw.Draw(ring).ellipse((c - L * 1.15, c - L * 1.15, c + L * 1.15, c + L * 1.15), fill=0)
    hl = Image.composite(hl, Image.new("L", (S, S), 0), ring)
    im = Image.composite(Image.new("RGBA", (S, S), (255, 255, 255, 255)), im, hl)
    # Scan-frame corners around the record.
    F = R * 1.25
    arm, w = R * 0.42, int(S * 0.028 * scale)
    d = ImageDraw.Draw(im)
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = c + sx * F, c + sy * F
            d.line([(x, y), (x - sx * arm, y)], fill=RED, width=w)
            d.line([(x, y), (x, y - sy * arm)], fill=RED, width=w)
            r = w / 2
            d.rectangle((x - r, y - r, x + r, y + r), fill=RED)
    return im.resize((size, size), Image.LANCZOS)


# iOS / store icon: opaque, square (the stores round the corners themselves).
art(1024, 1.0, BG).convert("RGB").save(f"{out}/icon.png")
# Android adaptive foreground: transparent, art inside the 66% safe zone.
art(1024, 0.72).save(f"{out}/adaptive-icon.png")
# Splash: transparent, drawn on #111111 by expo-splash-screen.
art(1024, 1.0).save(f"{out}/splash-icon.png")
art(48, 1.0, BG).save(f"{out}/favicon.png")
# Play Store listing icon (512) and feature graphic (1024x500).
art(512, 1.0, BG).convert("RGB").save(f"{out}/../../store/play-icon-512.png")
fg = Image.new("RGB", (1024, 500), BG[:3])
fg.paste(art(420, 1.0, BG).convert("RGB"), (60, 40))
fd = ImageDraw.Draw(fg)
fd.rectangle((0, 496, 1024, 500), fill=RED[:3])
display = glob.glob(f"{out}/../fonts/Staatliches*")[0]
body = glob.glob(f"{out}/../fonts/DMSans*")[0]
fd.text((530, 150), "DIGGER HELPER", font=ImageFont.truetype(display, 76), fill=WHITE[:3])
fd.text((532, 250), "Scan a sleeve. Find the record.", font=ImageFont.truetype(body, 30), fill=(200, 200, 200))
fg.save(f"{out}/../../store/play-feature-graphic.png")
print("icons written")
