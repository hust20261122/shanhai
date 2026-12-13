#!/usr/bin/env python3
"""按游戏实际用到的字裁剪字体子集。

用法（在 shanhai/ 目录下）：
    python3 tools/build_fonts.py

需要 uv（会通过 uvx 临时调用 fonttools + brotli），原始字体放在 tools/fonts-src/（不入库）：
    MaShanZheng-Regular.ttf   https://github.com/google/fonts/tree/main/ofl/mashanzheng
    ZhiMangXing-Regular.ttf   https://github.com/google/fonts/tree/main/ofl/zhimangxing
    LXGWWenKai-Regular.ttf    https://github.com/lxgw/LxgwWenKai
三者均为 SIL Open Font License 1.1。
"""
import os
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'tools' / 'fonts-src'
OUT = ROOT / 'assets' / 'fonts'

FONTS = {
    'brush': 'MaShanZheng-Regular.ttf',
    'art': 'ZhiMangXing-Regular.ttf',
    'kai': 'LXGWWenKai-Regular.ttf',
}

# 运行时可能拼出的字符（数字、标点、中文数字等）
BASE = (
    '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
    ' !"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~'
    '，。！？、：；「」『』（）《》〈〉【】—…·～“”‘’×÷＋－％'
    '零一二三四五六七八九十百千万'
    '０１２３４５６７８９'
    '←→↑↓▾▸◆◇○●★☆'
)


def collect():
    chars = set(BASE)
    for p in ROOT.rglob('*'):
        if not p.is_file() or 'fonts-src' in p.parts or 'assets' in p.parts:
            continue
        if p.suffix not in ('.js', '.html', '.css', '.json', '.webmanifest'):
            continue
        try:
            chars.update(p.read_text('utf-8'))
        except Exception:
            pass
    return ''.join(sorted(c for c in chars if c.isprintable() or c == ' '))


def main():
    text = collect()
    OUT.mkdir(parents=True, exist_ok=True)
    tf = ROOT / 'tools' / '.chars.txt'
    tf.write_text(text, 'utf-8')
    cjk = sum(1 for c in text if '一' <= c <= '鿿')
    print(f'字符总数 {len(text)}，其中汉字 {cjk}')
    for key, name in FONTS.items():
        src = SRC / name
        if not src.exists():
            print(f'缺少 {src}，跳过', file=sys.stderr)
            continue
        out = OUT / f'{key}.woff2'
        cmd = [
            'uvx', '--with', 'brotli', '--from', 'fonttools', 'pyftsubset', str(src),
            f'--text-file={tf}', '--flavor=woff2', f'--output-file={out}',
            '--layout-features=*', '--no-hinting', '--desubroutinize', '--name-IDs=*', '--name-languages=*',
        ]
        subprocess.run(cmd, check=True)
        print(f'{key}: {out.stat().st_size / 1024:.0f} KB')
    tf.unlink(missing_ok=True)


if __name__ == '__main__':
    main()
