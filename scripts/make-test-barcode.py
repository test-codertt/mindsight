"""Draws an EAN-13 barcode PNG for the scanner test. Usage: python3 scripts/make-test-barcode.py 4006381333931 out.png"""
import sys
from PIL import Image, ImageDraw

L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111']
R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100']
PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']

def bits(code: str) -> str:
    d = [int(c) for c in code]
    out = '101'
    for i, digit in enumerate(d[1:7]):
        out += (L if PARITY[d[0]][i] == 'L' else G)[digit]
    out += '01010'
    for digit in d[7:]:
        out += R[digit]
    return out + '101'

code, path = sys.argv[1], sys.argv[2]
b = bits(code)
module, quiet, h = 6, 12, 240
img = Image.new('L', ((len(b) + 2 * quiet) * module, h + 40), 255)
draw = ImageDraw.Draw(img)
for i, bit in enumerate(b):
    if bit == '1':
        x = (quiet + i) * module
        draw.rectangle([x, 20, x + module - 1, 20 + h], fill=0)
img.save(path)
