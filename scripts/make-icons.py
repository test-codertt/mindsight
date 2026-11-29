"""Draws the app icon as PNGs (iOS needs PNG for the home-screen icon). Run: python3 scripts/make-icons.py"""
from PIL import Image, ImageDraw

def icon(size: int, path: str, full_bleed: bool = False) -> None:
    s = 4  # draw big, then scale down for smooth edges
    W = size * s
    img = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    k = W / 512
    if full_bleed:
        d.rectangle([0, 0, W, W], fill='#2f6b4a')
    else:
        d.rounded_rectangle([0, 0, W - 1, W - 1], radius=int(112 * k), fill='#2f6b4a')
    cx, cy = 256 * k, 272 * k
    r = 150 * k
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill='#faf8f3')
    r2 = 104 * k
    d.ellipse([cx - r2, cy - r2, cx + r2, cy + r2], outline='#d9d2c1', width=int(10 * k))
    # two leaves
    d.ellipse([cx - 6 * k, cy - 70 * k, cx + 74 * k, cy + 4 * k], fill='#2f6b4a')
    d.ellipse([cx - 62 * k, cy - 62 * k, cx + 6 * k, cy + 10 * k], fill='#4f8f68')
    img = img.resize((size, size), Image.LANCZOS)
    if full_bleed:
        img = img.convert('RGB')
    img.save(path)

icon(192, 'public/icon-192.png')
icon(512, 'public/icon-512.png')
icon(180, 'public/apple-touch-icon.png', full_bleed=True)  # iOS rounds the corners itself
