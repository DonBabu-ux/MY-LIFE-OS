#!/usr/bin/env python3
"""Generate the M.Y.O.S. dashboard illustration assets.

The image-generation service is unavailable in this environment, so the
premium dark-studio / pink-rim-light art is drawn deterministically here at
3x resolution and downsampled. Output is optimized WebP with alpha where the
illustration needs to blend into a glass card.
"""

from __future__ import annotations

import math
import os
from typing import Iterable

from PIL import Image, ImageDraw, ImageFilter, ImageOps

OUT = os.path.join(os.path.dirname(os.path.dirname(__file__)), "app", "assets", "illustrations")
S = 3

BG = (8, 7, 13)
PINK = (255, 46, 170)
NEON = (255, 20, 147)
PINK_LIGHT = (255, 114, 198)
PURPLE = (155, 92, 255)
DEEP_PURPLE = (87, 38, 166)
BLUE = (99, 141, 255)
WHITE = (247, 243, 250)


def rgba(c: tuple[int, int, int], a: int = 255) -> tuple[int, int, int, int]:
    return (*c, a)


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def mix(c1, c2, t: float):
    return tuple(int(lerp(c1[i], c2[i], t)) for i in range(3))


def vgrad(w: int, h: int, stops: Iterable[tuple[float, tuple[int, int, int]]]) -> Image.Image:
    stops = list(stops)
    strip = Image.new("RGB", (1, h))
    for y in range(h):
        t = y / max(1, h - 1)
        for idx in range(len(stops) - 1):
            p0, c0 = stops[idx]
            p1, c1 = stops[idx + 1]
            if p0 <= t <= p1:
                local = (t - p0) / max(1e-6, p1 - p0)
                strip.putpixel((0, y), mix(c0, c1, local))
                break
        else:
            strip.putpixel((0, y), stops[-1][1])
    return strip.resize((w, h), Image.Resampling.BILINEAR)


def glow(size: tuple[int, int], color, opacity: int, falloff: float = 1.7) -> Image.Image:
    g = ImageOps.invert(Image.radial_gradient("L").resize(size, Image.Resampling.BICUBIC))
    g = g.point(lambda v: int(opacity * ((v / 255.0) ** falloff)))
    layer = Image.new("RGBA", size, rgba(color, 0))
    layer.putalpha(g)
    return layer


def new(w: int = 512, h: int = 512) -> tuple[Image.Image, ImageDraw.ImageDraw]:
    img = Image.new("RGBA", (w * S, h * S), (0, 0, 0, 0))
    return img, ImageDraw.Draw(img, "RGBA")


def finish(img: Image.Image, w: int, h: int, name: str) -> None:
    small = img.resize((w, h), Image.Resampling.LANCZOS)
    path = os.path.join(OUT, f"{name}.webp")
    small.save(path, "WEBP", quality=86, method=6)
    print(f"{name}.webp {os.path.getsize(path)} bytes")


def rr(draw, box, radius, fill=None, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def rotated_layer(size, box, radius, fill, angle, blur=0):
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer, "RGBA")
    rr(d, box, radius, fill=fill)
    if blur:
        layer = layer.filter(ImageFilter.GaussianBlur(blur))
    return layer.rotate(angle, resample=Image.Resampling.BICUBIC, center=(size[0] / 2, size[1] / 2))


# ── Wallet ─────────────────────────────────────────────────────────────────────
def wallet():
    img, d = new()
    w, h = img.size
    img.alpha_composite(glow((w, h), PINK, 90), (int(w * 0.40), int(h * 0.52)))
    d.ellipse((w * 0.18, h * 0.79, w * 0.86, h * 0.93), fill=rgba(NEON, 44))

    for i, (off, angle, c1, c2) in enumerate([
        ((-40, -18), -13, PINK_LIGHT, PINK),
        ((-14, -6), -6, PINK, PURPLE),
        ((12, 2), 2, DEEP_PURPLE, PINK),
    ]):
        box = (
            int(w * 0.31 + off[0]), int(h * 0.30 + off[1]),
            int(w * 0.69 + off[0]), int(h * 0.60 + off[1]),
        )
        card = Image.new("RGBA", img.size, (0, 0, 0, 0))
        cd = ImageDraw.Draw(card, "RGBA")
        rr(cd, box, int(16 * S), fill=rgba(c1, 255))
        g = vgrad(box[2] - box[0], box[3] - box[1], [(0, c1), (1, c2)])
        mask = Image.new("L", card.size, 0)
        ImageDraw.Draw(mask).rounded_rectangle(box, radius=int(16 * S), fill=255)
        card.paste(g, (box[0], box[1]), mask.crop((box[0], box[1], box[0] + g.width, box[1] + g.height)))
        cd = ImageDraw.Draw(card, "RGBA")
        cd.rounded_rectangle(
            (w * 0.35 + off[0], h * 0.35 + off[1], w * 0.41 + off[0], h * 0.40 + off[1]),
            radius=int(4 * S), fill=rgba(WHITE, 190),
        )
        cd.line(
            (w * 0.35 + off[0], h * 0.51 + off[1], w * 0.53 + off[0], h * 0.51 + off[1]),
            fill=rgba(WHITE, 120), width=int(2 * S),
        )
        img.alpha_composite(card.rotate(angle, resample=Image.Resampling.BICUBIC, center=(w / 2, h / 2)))

    rr(d, (w * 0.16, h * 0.46, w * 0.84, h * 0.82), int(28 * S), fill=(20, 16, 29, 255))
    rr(d, (w * 0.16, h * 0.46, w * 0.84, h * 0.82), int(28 * S), outline=rgba(PINK_LIGHT, 110), width=int(2 * S))
    d.polygon(
        [(w * 0.17, h * 0.52), (w * 0.83, h * 0.52), (w * 0.80, h * 0.66), (w * 0.20, h * 0.66)],
        fill=(31, 24, 43, 255),
    )
    d.line((w * 0.20, h * 0.52, w * 0.80, h * 0.52), fill=rgba(WHITE, 60), width=int(2 * S))
    rr(d, (w * 0.43, h * 0.61, w * 0.57, h * 0.70), int(6 * S), fill=(45, 35, 60, 255), outline=rgba(PINK, 200), width=int(2 * S))
    d.ellipse((w * 0.49, h * 0.64, w * 0.52, h * 0.67), fill=rgba(NEON, 255))
    finish(img, 512, 512, "wallet")


# ── Planner ────────────────────────────────────────────────────────────────────
def planner():
    img, d = new()
    w, h = img.size
    img.alpha_composite(glow((w, h), PINK, 78), (int(w * 0.22), int(h * 0.25)))
    d.ellipse((w * 0.18, h * 0.78, w * 0.84, h * 0.90), fill=rgba(NEON, 40))

    box = (int(w * 0.24), int(h * 0.20), int(w * 0.76), int(h * 0.82))
    cover = Image.new("RGBA", img.size, (0, 0, 0, 0))
    cd = ImageDraw.Draw(cover, "RGBA")
    rr(cd, box, int(20 * S), fill=rgba(PINK, 255))
    g = vgrad(box[2] - box[0], box[3] - box[1], [(0, PINK_LIGHT), (0.5, PINK), (1, DEEP_PURPLE)])
    mask = Image.new("L", cover.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle(box, radius=int(20 * S), fill=255)
    cover.paste(g, (box[0], box[1]), mask.crop((box[0], box[1], box[0] + g.width, box[1] + g.height)))
    cd = ImageDraw.Draw(cover, "RGBA")
    cd.rounded_rectangle(
        (w * 0.31, h * 0.20, w * 0.35, h * 0.82), radius=int(6 * S), fill=(120, 34, 96, 190)
    )
    cd.line((w * 0.37, h * 0.25, w * 0.72, h * 0.25), fill=rgba(WHITE, 105), width=int(2 * S))
    cd.rounded_rectangle(
        (w * 0.44, h * 0.40, w * 0.60, h * 0.58), radius=int(28 * S),
        fill=(24, 18, 34, 235), outline=rgba(PINK_LIGHT, 220), width=int(3 * S),
    )
    cd.line((w * 0.475, h * 0.49, w * 0.505, h * 0.52, w * 0.565, h * 0.45),
            fill=rgba(PINK_LIGHT, 255), width=int(5 * S), joint="curve")
    img.alpha_composite(cover.rotate(-8, resample=Image.Resampling.BICUBIC, center=(w / 2, h / 2)))

    # Elastic band
    band = rotated_layer(
        img.size, (w * 0.60, h * 0.19, w * 0.65, h * 0.83), int(4 * S),
        rgba((30, 23, 42), 235), -8,
    )
    img.alpha_composite(band)
    finish(img, 512, 512, "planner")


# ── Phone ──────────────────────────────────────────────────────────────────────
def phone():
    img, d = new()
    w, h = img.size
    img.alpha_composite(glow((w, h), NEON, 82), (int(w * 0.30), int(h * 0.18)))
    d.ellipse((w * 0.25, h * 0.84, w * 0.78, h * 0.93), fill=rgba(PINK, 38))

    body = Image.new("RGBA", img.size, (0, 0, 0, 0))
    bd = ImageDraw.Draw(body, "RGBA")
    rr(bd, (w * 0.35, h * 0.13, w * 0.66, h * 0.87), int(34 * S), fill=(22, 18, 30, 255), outline=rgba(PINK_LIGHT, 150), width=int(3 * S))
    rr(bd, (w * 0.375, h * 0.16, w * 0.635, h * 0.84), int(26 * S), fill=(11, 9, 17, 255))
    rr(bd, (w * 0.47, h * 0.175, w * 0.54, h * 0.195), int(5 * S), fill=(32, 26, 42, 255))
    rr(bd, (w * 0.665, h * 0.30, w * 0.678, h * 0.40), int(4 * S), fill=rgba(PINK_LIGHT, 170))
    rr(bd, (w * 0.665, h * 0.43, w * 0.678, h * 0.51), int(4 * S), fill=rgba(PURPLE, 170))

    sd = ImageDraw.Draw(body, "RGBA")
    cx, cy, r = w * 0.505, h * 0.49, w * 0.095
    sd.ellipse((cx - r, cy - r, cx + r, cy + r), outline=rgba((55, 38, 70), 255), width=int(11 * S))
    sd.arc((cx - r, cy - r, cx + r, cy + r), -90, 185, fill=rgba(NEON, 255), width=int(11 * S))
    sd.arc((cx - r, cy - r, cx + r, cy + r), -90, 30, fill=rgba(PINK_LIGHT, 255), width=int(11 * S))
    sd.line((cx, cy, cx, cy - r * 0.55), fill=rgba(WHITE, 230), width=int(4 * S))
    sd.line((cx, cy, cx + r * 0.42, cy + r * 0.18), fill=rgba(WHITE, 200), width=int(4 * S))
    sd.ellipse((cx - 5 * S, cy - 5 * S, cx + 5 * S, cy + 5 * S), fill=rgba(NEON, 255))
    sd.line((w * 0.40, h * 0.20, w * 0.43, h * 0.78), fill=rgba(WHITE, 28), width=int(4 * S))

    body = body.rotate(-11, resample=Image.Resampling.BICUBIC, center=(w / 2, h / 2))
    img.alpha_composite(body)
    finish(img, 512, 512, "phone")


# ── Shoe ───────────────────────────────────────────────────────────────────────
def shoe():
    img, d = new()
    w, h = img.size
    img.alpha_composite(glow((int(w * 0.7), int(h * 0.22)), PINK, 120), (int(w * 0.15), int(h * 0.70)))
    d.ellipse((w * 0.16, h * 0.79, w * 0.84, h * 0.88), fill=rgba(NEON, 55))
    d.ellipse((w * 0.26, h * 0.82, w * 0.74, h * 0.86), fill=rgba(PINK_LIGHT, 95))

    shoe_layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(shoe_layer, "RGBA")
    # upper
    sd.polygon([
        (w * 0.18, h * 0.59), (w * 0.31, h * 0.44), (w * 0.46, h * 0.42),
        (w * 0.58, h * 0.50), (w * 0.76, h * 0.56), (w * 0.82, h * 0.64),
        (w * 0.72, h * 0.70), (w * 0.25, h * 0.70),
    ], fill=(28, 24, 36, 255))
    # heel and toe panels
    sd.polygon([(w * 0.18, h * 0.59), (w * 0.31, h * 0.44), (w * 0.38, h * 0.48), (w * 0.30, h * 0.68)], fill=(42, 35, 54, 255))
    sd.polygon([(w * 0.58, h * 0.50), (w * 0.76, h * 0.56), (w * 0.82, h * 0.64), (w * 0.66, h * 0.65)], fill=(36, 29, 48, 255))
    # pink accents
    sd.polygon([(w * 0.40, h * 0.46), (w * 0.52, h * 0.50), (w * 0.45, h * 0.64), (w * 0.34, h * 0.64)], fill=rgba(PINK, 235))
    sd.polygon([(w * 0.62, h * 0.53), (w * 0.72, h * 0.57), (w * 0.66, h * 0.63), (w * 0.57, h * 0.62)], fill=rgba(PURPLE, 220))
    # laces
    for i in range(4):
        x = w * (0.42 + i * 0.045)
        sd.line((x, h * 0.49, x + w * 0.02, h * 0.60), fill=rgba(WHITE, 145), width=int(2 * S))
    # sole
    sd.polygon([
        (w * 0.22, h * 0.68), (w * 0.74, h * 0.68), (w * 0.82, h * 0.72),
        (w * 0.76, h * 0.78), (w * 0.26, h * 0.78), (w * 0.18, h * 0.73),
    ], fill=(51, 41, 65, 255))
    sd.line((w * 0.19, h * 0.73, w * 0.77, h * 0.73), fill=rgba(NEON, 255), width=int(4 * S))
    sd.line((w * 0.26, h * 0.77, w * 0.74, h * 0.77), fill=rgba(PINK_LIGHT, 200), width=int(2 * S))
    img.alpha_composite(shoe_layer.rotate(-5, resample=Image.Resampling.BICUBIC, center=(w / 2, h / 2)))
    finish(img, 512, 512, "shoe")


# ── Shopping bag ───────────────────────────────────────────────────────────────
def shopping_bag():
    img, d = new()
    w, h = img.size
    img.alpha_composite(glow((w, h), PINK, 75), (int(w * 0.25), int(h * 0.25)))
    d.ellipse((w * 0.19, h * 0.80, w * 0.81, h * 0.91), fill=rgba(NEON, 45))

    d.arc((w * 0.37, h * 0.20, w * 0.52, h * 0.46), 180, 360, fill=rgba((38, 28, 50), 255), width=int(9 * S))
    d.arc((w * 0.49, h * 0.20, w * 0.64, h * 0.46), 180, 360, fill=rgba((38, 28, 50), 255), width=int(9 * S))

    mask = Image.new("L", img.size, 0)
    md = ImageDraw.Draw(mask)
    md.polygon([(w * 0.28, h * 0.36), (w * 0.72, h * 0.36), (w * 0.78, h * 0.82), (w * 0.22, h * 0.82)], fill=255)
    origin = (int(w * 0.20), int(h * 0.34))
    grad = vgrad(int(w * 0.6), int(h * 0.5), [(0, PINK_LIGHT), (0.45, PINK), (1, DEEP_PURPLE)])
    img.paste(grad, origin, mask.crop((origin[0], origin[1], origin[0] + grad.width, origin[1] + grad.height)))
    d.line((w * 0.28, h * 0.36, w * 0.72, h * 0.36), fill=rgba(WHITE, 150), width=int(3 * S))
    d.line((w * 0.31, h * 0.40, w * 0.27, h * 0.76), fill=rgba(WHITE, 90), width=int(6 * S))
    d.line((w * 0.69, h * 0.40, w * 0.73, h * 0.76), fill=rgba(DEEP_PURPLE, 170), width=int(8 * S))
    rr(d, (w * 0.43, h * 0.55, w * 0.57, h * 0.65), int(9 * S), fill=(30, 22, 42, 210), outline=rgba(PINK_LIGHT, 200), width=int(2 * S))
    finish(img, 512, 512, "shopping-bag")


# ── Safe ───────────────────────────────────────────────────────────────────────
def safe():
    img, d = new()
    w, h = img.size
    img.alpha_composite(glow((w, h), NEON, 85), (int(w * 0.28), int(h * 0.24)))
    d.ellipse((w * 0.17, h * 0.82, w * 0.83, h * 0.92), fill=rgba(NEON, 42))

    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((w * 0.18, h * 0.20, w * 0.82, h * 0.82), radius=int(22 * S), fill=255)
    origin = (int(w * 0.18), int(h * 0.20))
    grad = vgrad(int(w * 0.64), int(h * 0.62), [(0, (58, 54, 68)), (0.45, (34, 30, 44)), (1, (18, 15, 26))])
    img.paste(grad, origin, mask.crop((origin[0], origin[1], origin[0] + grad.width, origin[1] + grad.height)))
    rr(d, (w * 0.18, h * 0.20, w * 0.82, h * 0.82), int(22 * S), outline=rgba(PINK_LIGHT, 145), width=int(3 * S))
    rr(d, (w * 0.24, h * 0.26, w * 0.76, h * 0.76), int(16 * S), fill=(24, 21, 33, 255), outline=rgba((92, 86, 106), 220), width=int(3 * S))
    for yy in (0.32, 0.70):
        d.ellipse((w * 0.26, h * yy, w * 0.29, h * yy + 0.035), fill=rgba((104, 98, 118), 255))
        d.ellipse((w * 0.71, h * yy, w * 0.74, h * yy + 0.035), fill=rgba((104, 98, 118), 255))
    cx, cy = w * 0.50, h * 0.50
    d.ellipse((cx - w * 0.075, cy - w * 0.075, cx + w * 0.075, cy + w * 0.075), fill=(42, 37, 53, 255), outline=rgba(PINK, 220), width=int(4 * S))
    d.ellipse((cx - w * 0.028, cy - w * 0.028, cx + w * 0.028, cy + w * 0.028), fill=rgba(NEON, 255))
    d.arc((cx - w * 0.052, cy - w * 0.052, cx + w * 0.052, cy + w * 0.052), 200, 340, fill=rgba(WHITE, 140), width=int(3 * S))
    # neon padlock
    rr(d, (w * 0.44, h * 0.51, w * 0.56, h * 0.62), int(7 * S), fill=rgba(NEON, 255))
    d.arc((w * 0.455, h * 0.42, w * 0.545, h * 0.55), 180, 360, fill=rgba(PINK_LIGHT, 255), width=int(7 * S))
    d.ellipse((cx - 4 * S, cy + h * 0.08, cx + 4 * S, cy + h * 0.08 + 8 * S), fill=rgba((25, 12, 24), 255))
    finish(img, 512, 512, "safe")


# ── Cinematic header landscape ────────────────────────────────────────────────
def header():
    W, H = 1200, 600
    img = Image.new("RGBA", (W * 2, H * 2), (0, 0, 0, 255))
    d = ImageDraw.Draw(img, "RGBA")
    w, h = img.size
    sky = vgrad(w, h, [
        (0.00, (8, 7, 16)), (0.28, (30, 14, 50)), (0.52, (87, 38, 166)),
        (0.68, (172, 62, 150)), (0.78, (255, 46, 170)), (0.88, (45, 20, 62)), (1.0, BG),
    ])
    img.paste(sky, (0, 0))
    img.alpha_composite(glow((int(w * 0.34), int(h * 0.30)), NEON, 150), (int(w * 0.60), int(h * 0.40)))
    img.alpha_composite(glow((int(w * 0.28), int(h * 0.14)), PURPLE, 110), (int(w * 0.08), int(h * 0.30)))

    # stars
    import random
    random.seed(7)
    for _ in range(70):
        x = random.randint(0, w)
        y = random.randint(0, int(h * 0.34))
        r = random.randint(1, 2) * 2
        d.ellipse((x, y, x + r, y + r), fill=rgba(WHITE, random.randint(25, 95)))

    # distant mountain layers
    layers = [
        (0.55, [(0, 0.70), (0.10, 0.58), (0.20, 0.66), (0.31, 0.48), (0.43, 0.63), (0.55, 0.52), (0.68, 0.66), (0.80, 0.50), (0.92, 0.62), (1, 0.55)], (44, 26, 68, 235)),
        (0.66, [(0, 0.76), (0.12, 0.66), (0.24, 0.72), (0.36, 0.60), (0.50, 0.71), (0.62, 0.62), (0.76, 0.74), (0.88, 0.63), (1, 0.70)], (28, 18, 46, 245)),
        (0.78, [(0, 0.84), (0.14, 0.73), (0.28, 0.81), (0.42, 0.70), (0.58, 0.80), (0.72, 0.72), (0.86, 0.82), (1, 0.76)], (16, 11, 28, 255)),
    ]
    for _, points, color in layers:
        pts = [(int(x * w), int(y * h)) for x, y in points]
        pts += [(w, h), (0, h)]
        d.polygon(pts, fill=color)

    # atmospheric mist bands
    for y0, y1, alpha in ((0.62, 0.70, 34), (0.72, 0.79, 30), (0.82, 0.88, 26)):
        d.rectangle((0, int(y0 * h), w, int(y1 * h)), fill=rgba(PINK_LIGHT, alpha))

    # silhouetted tree on the left
    trunk_x = int(w * 0.12)
    base_y = int(h * 0.90)
    top_y = int(h * 0.46)
    d.line((trunk_x, base_y, trunk_x + 14, top_y), fill=(7, 5, 12, 255), width=int(14 * 2))
    for i in range(7):
        y = int(lerp(top_y + 40, base_y - 60, i / 6))
        direction = -1 if i % 2 == 0 else 1
        length = int(lerp(w * 0.10, w * 0.045, i / 6))
        d.line((trunk_x + 8, y, trunk_x + 8 + direction * length, y - int(h * 0.06)),
               fill=(7, 5, 12, 255), width=int(7 * 2))
        d.ellipse((trunk_x + 8 + direction * length - 26, y - int(h * 0.075),
                   trunk_x + 8 + direction * length + 26, y - int(h * 0.035)),
                  fill=(7, 5, 12, 255))

    # foreground hills and fade into dashboard background
    d.polygon([(0, int(h * 0.88)), (int(w * 0.22), int(h * 0.80)), (int(w * 0.45), int(h * 0.90)),
               (int(w * 0.70), int(h * 0.82)), (w, int(h * 0.90)), (w, h), (0, h)],
              fill=(8, 6, 15, 255))
    fade_h = int(h * 0.42)
    strip = Image.new("L", (1, fade_h))
    for y in range(fade_h):
        t = y / max(1, fade_h - 1)
        strip.putpixel((0, y), int(255 * (t ** 1.35)))
    fade = Image.new("RGBA", (w, fade_h), rgba(BG, 255))
    fade.putalpha(strip.resize((w, fade_h), Image.Resampling.BILINEAR))
    img.alpha_composite(fade, (0, int(h * 0.58)))
    img.resize((W, H), Image.Resampling.LANCZOS).save(
        os.path.join(OUT, "header-landscape.webp"), "WEBP", quality=84, method=6
    )
    print("header-landscape.webp", os.path.getsize(os.path.join(OUT, "header-landscape.webp")), "bytes")


# ── Abstract avatar ────────────────────────────────────────────────────────────
def avatar():
    img, d = new(256, 256)
    w, h = img.size
    img.alpha_composite(glow((w, h), PURPLE, 150), (0, 0))
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).ellipse((w * 0.10, h * 0.10, w * 0.90, h * 0.90), fill=255)
    orb = vgrad(w, h, [(0, PINK_LIGHT), (0.45, PINK), (1, DEEP_PURPLE)])
    img.paste(orb, (0, 0), mask)
    d.arc((w * 0.22, h * 0.22, w * 0.78, h * 0.78), 210, 340, fill=rgba(WHITE, 120), width=int(5 * S))
    d.arc((w * 0.30, h * 0.30, w * 0.72, h * 0.72), 30, 170, fill=rgba(PURPLE, 210), width=int(7 * S))
    d.ellipse((w * 0.42, h * 0.42, w * 0.58, h * 0.58), fill=rgba(WHITE, 105))
    finish(img, 256, 256, "avatar")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    wallet()
    planner()
    phone()
    shoe()
    shopping_bag()
    safe()
    header()
    avatar()
