"""Draw desktop/assets/walletguard.ico from the app's own shield + chain mark.

The geometry is copied from frontend/public/favicon.svg (32 x 32 viewBox): a shield outlined with
a sky-to-emerald gradient and two interlocked chain links. Pillow cannot read SVG, so the shapes are
redrawn here at 1024 px and scaled down for each icon size, which keeps small sizes crisp.

Run only when the logo changes; the .ico is committed. Pillow is not an app dependency:

    pip install pillow==13.0.0
    python desktop/assets/make_icon.py
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
ICO_PATH = HERE / "walletguard.ico"

ICON_SIZES = (16, 20, 24, 32, 40, 48, 64, 128, 256)
CANVAS = 1024
UNIT = CANVAS / 32  # one SVG viewBox unit in pixels
STROKE = 2 * UNIT

FILL = (11, 18, 32, 255)  # #0B1220, the dark theme background
GRADIENT_START, GRADIENT_END = (0x38, 0xBD, 0xF8), (0x10, 0xB9, 0x81)
GRADIENT_FROM, GRADIENT_TO = (4.0, 2.0), (28.0, 30.0)  # x1,y1 -> x2,y2 in viewBox units

Point = tuple[float, float]


def cubic(p0: Point, p1: Point, p2: Point, p3: Point, steps: int = 64) -> list[Point]:
    points = []
    for i in range(1, steps + 1):
        t = i / steps
        u = 1 - t
        points.append((
            u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0],
            u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1],
        ))
    return points


def shield_outline() -> list[Point]:
    """favicon.svg: M16 2.5 4.5 7v8.2c0 7 4.9 12.4 11.5 14.3 6.6-1.9 11.5-7.3 11.5-14.3V7L16 2.5Z"""
    points: list[Point] = [(16, 2.5), (4.5, 7), (4.5, 15.2)]
    points += cubic((4.5, 15.2), (4.5, 22.2), (9.4, 27.6), (16, 29.5))
    points += cubic((16, 29.5), (22.6, 27.6), (27.5, 22.2), (27.5, 15.2))
    points += [(27.5, 7), (16, 2.5)]
    return [(x * UNIT, y * UNIT) for x, y in points]


def gradient_image() -> Image.Image:
    """The SVG's userSpaceOnUse linear gradient, evaluated for every pixel."""
    (x1, y1), (x2, y2) = GRADIENT_FROM, GRADIENT_TO
    dx, dy = x2 - x1, y2 - y1
    coords = (np.arange(CANVAS) + 0.5) / UNIT
    xs, ys = np.meshgrid(coords, coords)
    t = np.clip(((xs - x1) * dx + (ys - y1) * dy) / (dx * dx + dy * dy), 0, 1)[..., None]
    rgb = (1 - t) * np.array(GRADIENT_START) + t * np.array(GRADIENT_END)
    alpha = np.full((CANVAS, CANVAS, 1), 255)
    return Image.fromarray(np.concatenate([rgb, alpha], axis=2).round().astype(np.uint8), "RGBA")


def stroke_mask(outline: list[Point]) -> Image.Image:
    mask = Image.new("L", (CANVAS, CANVAS), 0)
    draw = ImageDraw.Draw(mask)
    # Round joins (stroke-linejoin="round"): a wide polyline plus a dot on every vertex.
    draw.line(outline, fill=255, width=round(STROKE), joint="curve")
    for x, y in outline:
        draw.ellipse((x - STROKE / 2, y - STROKE / 2, x + STROKE / 2, y + STROKE / 2), fill=255)
    # Chain links: SVG strokes are centred on the edge, Pillow draws inward, so grow by half a stroke.
    for x in (9.2, 14.8):
        box = ((x - 1) * UNIT, (13.2 - 1) * UNIT, (x + 8 + 1) * UNIT, (13.2 + 5.6 + 1) * UNIT)
        draw.rounded_rectangle(box, radius=(2.8 + 1) * UNIT, outline=255, width=round(STROKE))
    return mask


def render_mark() -> Image.Image:
    outline = shield_outline()
    image = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
    ImageDraw.Draw(image).polygon(outline, fill=FILL)
    image.paste(gradient_image(), (0, 0), stroke_mask(outline))
    return image


def main() -> None:
    mark = render_mark()
    frames = [mark.resize((size, size), Image.Resampling.LANCZOS) for size in ICON_SIZES]
    largest = frames[-1]
    largest.save(ICO_PATH, format="ICO", sizes=[(s, s) for s in ICON_SIZES], append_images=frames[:-1])
    print(f"Wrote {ICO_PATH} ({', '.join(map(str, ICON_SIZES))} px)")


if __name__ == "__main__":
    main()
