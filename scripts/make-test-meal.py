"""Draws a simple plate of rice, chicken and broccoli (PNG + Y4M fake-camera video) for the meal-photo tests.
Usage: python3 scripts/make-test-meal.py screens/test-meal.png screens/test-meal.y4m"""
import random, sys
from PIL import Image, ImageDraw, ImageFilter

png, y4m = sys.argv[1], sys.argv[2]
W, H = 960, 1280  # portrait, like a phone held over a plate
random.seed(4)
img = Image.new('RGB', (W, H), (142, 104, 72))
d = ImageDraw.Draw(img)
for y in range(0, H, 18):  # wood grain
    d.line([(0, y), (W, y + random.randint(-6, 6))], fill=(128 + random.randint(-8, 8), 92, 62), width=3)
cx, cy, r = W // 2, H // 2, 400
d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(244, 242, 236))
d.ellipse([cx - r + 40, cy - r + 40, cx + r - 40, cy + r - 40], outline=(226, 222, 212), width=6)
for _ in range(2600):  # rice
    x, y = cx - 230 + random.gauss(0, 55), cy + 60 + random.gauss(0, 60)
    d.ellipse([x, y, x + 14, y + 7], fill=(250, 248, 240), outline=(222, 216, 200))
for i in range(6):  # chicken pieces
    x, y = cx + 20 + (i % 3) * 95, cy - 210 + (i // 3) * 110
    d.rounded_rectangle([x, y, x + 88, y + 74], radius=22, fill=(176, 104, 46))
    d.line([(x + 10, y + 20), (x + 70, y + 30)], fill=(120, 64, 26), width=6)
for i in range(7):  # broccoli
    x, y = cx + 60 + (i % 4) * 70, cy + 120 + (i // 4) * 80
    for _ in range(6):
        ox, oy = random.randint(-18, 18), random.randint(-18, 18)
        d.ellipse([x + ox - 22, y + oy - 22, x + ox + 22, y + oy + 22], fill=(46, 110 + random.randint(-15, 15), 52))
d.rounded_rectangle([cx + r + 30, cy - 330, cx + r + 62, cy + 330], radius=14, fill=(196, 198, 202))  # fork
img = img.filter(ImageFilter.GaussianBlur(0.6))
img.save(png)

# Y4M (4:2:0) for Chromium's fake camera.
vw, vh = 720, 960
frame = img.resize((vw, vh)).convert('YCbCr')
y, cb, cr = frame.split()
cb, cr = cb.resize((vw // 2, vh // 2)), cr.resize((vw // 2, vh // 2))
with open(y4m, 'wb') as f:
    f.write(f'YUV4MPEG2 W{vw} H{vh} F30:1 Ip A1:1 C420jpeg\n'.encode())
    for _ in range(30):
        f.write(b'FRAME\n' + y.tobytes() + cb.tobytes() + cr.tobytes())
print('wrote', png, y4m)
