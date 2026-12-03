#!/usr/bin/env python3
"""Rebuild the contact sheets of a firstplay.sh recording without playing it again.

  tools/look/sheets.py [dir] [cell] [tile]     defaults: .shots/firstplay 640x400 3x4
"""
import glob
import os
import subprocess
import sys

d = sys.argv[1] if len(sys.argv) > 1 else '.shots/firstplay'
cell = sys.argv[2] if len(sys.argv) > 2 else '640x400'
tile = sys.argv[3] if len(sys.argv) > 3 else '3x4'
per = int(tile.split('x')[0]) * int(tile.split('x')[1])
font = os.environ.get('FP_FONT', '/System/Library/Fonts/Supplemental/Arial.ttf')
os.chdir(d)
log = {line.split(' ', 1)[0]: line.strip() for line in open('log.txt') if line[:3].isdigit()}
for f in glob.glob('sheet-*.jpg'):
    os.remove(f)
frames = sorted(glob.glob('[0-9][0-9][0-9].png'))
for f in frames:
    i = f[:3]
    subprocess.run(['magick', f, '-resize', cell, '-font', font, '-gravity', 'NorthWest', '-fill', 'white', '-undercolor', '#000a',
                    '-pointsize', '15', '-annotate', '+4+4', f' {log.get(i, i)} ', f'lab-{i}.png'], check=True)
for k in range(0, len(frames), per):
    batch = [f'lab-{f}' for f in frames[k:k + per]]
    subprocess.run(['magick', 'montage', *batch, '-tile', tile, '-geometry', f'{cell}+2+2', '-background', '#111', '-quality', '80',
                    f'sheet-{k // per + 1:02d}.jpg'], check=True)
for f in glob.glob('lab-*.png'):
    os.remove(f)
print(len(frames), 'frames,', (len(frames) + per - 1) // per, 'sheets')
