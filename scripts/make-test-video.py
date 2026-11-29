"""Turns a barcode PNG into a Y4M video for Chromium's fake camera: 1 s of blank paper, then the barcode,
held at a slight angle and size change so the reader has to cope with movement.
Usage: python3 scripts/make-test-video.py screens/test-barcode.png screens/test-camera.y4m"""
import sys
from PIL import Image, ImageFilter

src, out = sys.argv[1], sys.argv[2]
W, H, FPS = 640, 480, 30
code = Image.open(src).convert('L')

def frame(t: int) -> Image.Image:
    canvas = Image.new('L', (W, H), 232)  # paper-ish background, not pure white
    if t < FPS:  # first second: no barcode in view
        return canvas
    k = (t - FPS) / FPS
    scale = 0.62 + 0.06 * (k % 1)  # slow zoom, like a hand moving closer
    bc = code.resize((int(code.width * scale), int(code.height * scale)), Image.BILINEAR)
    bc = bc.rotate(4, expand=True, fillcolor=232).filter(ImageFilter.GaussianBlur(0.8))  # slight tilt and softness
    canvas.paste(bc, ((W - bc.width) // 2, (H - bc.height) // 2))
    return canvas

with open(out, 'wb') as f:
    f.write(f'YUV4MPEG2 W{W} H{H} F{FPS}:1 Ip A1:1 C420jpeg\n'.encode())
    chroma = bytes([128]) * ((W // 2) * (H // 2))
    for t in range(FPS * 3):
        f.write(b'FRAME\n')
        f.write(frame(t).tobytes())
        f.write(chroma)
        f.write(chroma)
print('wrote', out)
