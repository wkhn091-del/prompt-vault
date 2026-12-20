"""Generate full-bleed Prompt Vault PWA icons (no black padding)."""
from __future__ import annotations

import os

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def make_icon(size: int, path: str) -> None:
    img = Image.new("RGBA", (size, size))
    px = img.load()
    c0 = (255, 107, 181)  # #FF6BB5
    c1 = (192, 132, 252)  # #C084FC
    c2 = (99, 102, 241)  # #6366F1
    denom = 2 * (size - 1)
    for y in range(size):
        for x in range(size):
            t = (x + y) / denom
            if t <= 0.55:
                u = t / 0.55
                r = int(c0[0] + (c1[0] - c0[0]) * u)
                g = int(c0[1] + (c1[1] - c0[1]) * u)
                b = int(c0[2] + (c1[2] - c0[2]) * u)
            else:
                u = (t - 0.55) / 0.45
                r = int(c1[0] + (c2[0] - c1[0]) * u)
                g = int(c1[1] + (c2[1] - c1[1]) * u)
                b = int(c1[2] + (c2[2] - c1[2]) * u)
            px[x, y] = (r, g, b, 255)

    draw = ImageDraw.Draw(img)
    font = None
    for candidate in (
        r"C:\Windows\Fonts\segoeuib.ttf",
        r"C:\Windows\Fonts\arialbd.ttf",
    ):
        if os.path.exists(candidate):
            font = ImageFont.truetype(candidate, int(size * 0.55))
            break
    if font is None:
        font = ImageFont.load_default()

    text = "M"
    bbox = draw.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    x = (size - tw) / 2 - bbox[0]
    y = (size - th) / 2 - bbox[1] - size * 0.02
    draw.text((x, y), text, font=font, fill=(255, 255, 255, 255))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, "PNG")
    print("wrote", path, img.size, "corner", img.getpixel((0, 0)))


def main() -> None:
    icons = os.path.join(ROOT, "public", "icons")
    make_icon(512, os.path.join(icons, "icon-512.png"))
    make_icon(192, os.path.join(icons, "icon-192.png"))
    make_icon(180, os.path.join(icons, "apple-touch-icon.png"))
    make_icon(512, os.path.join(ROOT, "public", "logo-m.png"))
    # Bump SW cache so installed clients pick up new icons
    sw_path = os.path.join(ROOT, "public", "sw.js")
    with open(sw_path, encoding="utf-8") as f:
        sw = f.read()
    if "prompt-vault-shell-v1" in sw:
        sw = sw.replace("prompt-vault-shell-v1", "prompt-vault-shell-v2")
        with open(sw_path, "w", encoding="utf-8", newline="\n") as f:
            f.write(sw)
        print("bumped SW cache to v2")


if __name__ == "__main__":
    main()
