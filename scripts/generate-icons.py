# Generates Android launcher icons and splash screens from the W800 mark.
# Requires Pillow: python3 scripts/generate-icons.py
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
RES = os.path.join(ROOT, 'android/app/src/main/res')
ICONS = os.path.join(ROOT, 'resources/icons')
BG = (16, 17, 19)
SILVER = (217, 221, 226)
INNER = (85, 90, 97)
SCALE = 4


def draw_mark(size, canvas_ratio=1.0, rounded=False, circle=False):
    """Renders the silver lens ring mark on a dark background."""
    s = size * SCALE
    img = Image.new('RGBA', (s, s), BG + ((0 if circle else 255),))
    d = ImageDraw.Draw(img)
    if circle:
        d.ellipse((0, 0, s - 1, s - 1), fill=BG + (255,))
    elif rounded:
        r = int(s * 0.22)
        d.rounded_rectangle((0, 0, s - 1, s - 1), radius=r, fill=BG + (255,))
    cx = cy = s / 2
    unit = s * canvas_ratio
    # subtle metal gradient halo
    for i in range(24, 0, -1):
        rr = unit * (0.14 + i * 0.004)
        d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=(24 + i, 26 + i, 29 + i, 255))
    r_outer = unit * 0.29
    w_outer = max(2, int(unit * 0.035))
    d.ellipse((cx - r_outer, cy - r_outer, cx + r_outer, cy + r_outer), outline=SILVER + (255,), width=w_outer)
    r_mid = unit * 0.19
    w_mid = max(2, int(unit * 0.03))
    d.ellipse((cx - r_mid, cy - r_mid, cx + r_mid, cy + r_mid), outline=INNER + (255,), width=w_mid)
    r_inner = unit * 0.125
    w_inner = max(2, int(unit * 0.04))
    d.ellipse((cx - r_inner, cy - r_inner, cx + r_inner, cy + r_inner), fill=(34, 37, 42, 255), outline=SILVER + (255,), width=w_inner)
    d.ellipse((cx - unit * 0.035, cy - unit * 0.035, cx + unit * 0.035, cy + unit * 0.035), fill=(231, 233, 236, 255))
    # tiny gold status dot
    dr = unit * 0.022
    d.ellipse((cx + unit * 0.17, cy - unit * 0.24, cx + unit * 0.17 + dr * 2, cy - unit * 0.24 + dr * 2), fill=(200, 169, 107, 255))
    return img.resize((size, size), Image.LANCZOS)


def save(img, *parts):
    path = os.path.join(*parts)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, optimize=True)


DENSITIES = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}


def main():
    # Web / README icon
    save(draw_mark(512, rounded=True), ICONS, 'icon-512.png')
    for name, mult in DENSITIES.items():
        folder = os.path.join(RES, f'mipmap-{name}')
        legacy = int(48 * mult)
        fg = int(108 * mult)
        save(draw_mark(legacy, 0.98, rounded=True), folder, 'ic_launcher.png')
        save(draw_mark(legacy, 0.98, circle=True), folder, 'ic_launcher_round.png')
        save(draw_mark(fg, 0.72), folder, 'ic_launcher_foreground.png')

    def splash(w, h, out_dir, text=True):
        s = 2
        W, H = w * s, h * s
        img = Image.new('RGB', (W, H), BG)
        mark_size = int(min(W, H) * 0.28)
        mark = draw_mark(mark_size)
        img.paste(mark, ((W - mark_size) // 2, int(H * 0.5 - mark_size * 0.62)))
        if text:
            d = ImageDraw.Draw(img)
            try:
                font = ImageFont.load_default(size=max(18, int(min(W, H) * 0.045)))
                small = ImageFont.load_default(size=max(12, int(min(W, H) * 0.024)))
            except TypeError:
                font = small = ImageFont.load_default()
            label = 'CyberShot W800'
            box = d.textbbox((0, 0), label, font=font)
            d.text(((W - (box[2] - box[0])) // 2, int(H * 0.5 + mark_size * 0.48)), label, fill=(235, 237, 240), font=font)
            sub = 'DIGITAL STILL CAMERA'
            box2 = d.textbbox((0, 0), sub, font=small)
            d.text(((W - (box2[2] - box2[0])) // 2, int(H * 0.5 + mark_size * 0.48) + int(min(W, H) * 0.075)), sub, fill=(150, 156, 165), font=small)
        save(img.resize((w, h), Image.LANCZOS), out_dir, 'splash.png')

    splash(480, 320, os.path.join(RES, 'drawable'))
    portrait = {'mdpi': (320, 480), 'hdpi': (480, 800), 'xhdpi': (720, 1280), 'xxhdpi': (960, 1600), 'xxxhdpi': (1280, 1920)}
    for name, (w, h) in portrait.items():
        splash(w, h, os.path.join(RES, f'drawable-port-{name}'))
        splash(h, w, os.path.join(RES, f'drawable-land-{name}'))

    print('icons and splash screens generated')


if __name__ == '__main__':
    main()
