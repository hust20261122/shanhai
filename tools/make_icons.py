#!/usr/bin/env python3
"""生成应用图标：朱砂印章 +「山海」二字（取自马善政楷书字形轮廓）。

用法（在 shanhai/ 目录下，macOS）：
    uv run --with fonttools python3 tools/make_icons.py
先输出 SVG，再用 macOS 自带的 qlmanage 渲染为 PNG。
"""
import pathlib
import shutil
import subprocess
import tempfile

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
FONT = ROOT / 'tools' / 'fonts-src' / 'MaShanZheng-Regular.ttf'
OUT = ROOT / 'assets' / 'icons'


def glyph(font, ch):
    gs = font.getGlyphSet()
    name = font.getBestCmap()[ord(ch)]
    pen = SVGPathPen(gs)
    gs[name].draw(pen)
    bp = BoundsPen(gs)
    gs[name].draw(bp)
    return pen.getCommands(), bp.bounds


def svg(size, maskable=False):
    font = TTFont(FONT)
    upm = font['head'].unitsPerEm
    S = 1024
    pad = 0 if maskable else 70
    r = 0 if maskable else 190
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {S} {S}">']
    parts.append('<defs><radialGradient id="g" cx="40%" cy="35%" r="80%"><stop offset="0" stop-color="#d4452e"/><stop offset="1" stop-color="#8e2214"/></radialGradient></defs>')
    if not maskable:
        parts.append(f'<rect width="{S}" height="{S}" fill="#efe5cf"/>')
    parts.append(f'<rect x="{pad}" y="{pad}" width="{S - 2 * pad}" height="{S - 2 * pad}" rx="{r}" fill="url(#g)"/>')
    inset = pad + 46 if not maskable else 150
    parts.append(f'<rect x="{inset}" y="{inset}" width="{S - 2 * inset}" height="{S - 2 * inset}" rx="{max(0, r - 50) if not maskable else 60}" fill="none" stroke="#f6e8cc" stroke-width="22"/>')
    # 竖排「山海」
    box = (S - 2 * inset) * 0.78
    cell = box / 2
    x0 = S / 2
    y0 = S / 2 - cell
    for i, ch in enumerate('山海'):
        d, (xmin, ymin, xmax, ymax) = glyph(font, ch)
        w, h = xmax - xmin, ymax - ymin
        k = cell * 0.92 / max(w, h)
        cx = x0
        cy = y0 + cell * (i + 0.5)
        tx = cx - (xmin + w / 2) * k
        ty = cy + (ymin + h / 2) * k
        parts.append(f'<path d="{d}" fill="#fbf1dc" transform="translate({tx:.1f} {ty:.1f}) scale({k:.4f} {-k:.4f})"/>')
    parts.append('</svg>')
    return '\n'.join(parts)


def render(svg_text, size, out):
    with tempfile.TemporaryDirectory() as td:
        p = pathlib.Path(td) / 'icon.svg'
        p.write_text(svg_text, 'utf-8')
        subprocess.run(['qlmanage', '-t', '-s', str(size), '-o', td, str(p)], check=True, capture_output=True)
        shutil.copy(pathlib.Path(td) / 'icon.svg.png', out)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'icon.svg').write_text(svg(512), 'utf-8')
    for s in (180, 192, 512):
        render(svg(s), s, OUT / f'icon-{s}.png')
    render(svg(512, maskable=True), 512, OUT / 'icon-maskable-512.png')
    for p in sorted(OUT.iterdir()):
        print(p.name, p.stat().st_size)


if __name__ == '__main__':
    main()
