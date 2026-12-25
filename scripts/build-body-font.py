"""
產生內文用的標楷體網頁字型：src/ui/fonts/kai/*.woff2 與 src/ui/kai.css

來源：全字庫正楷體 TW-Kai（國家發展委員會，政府資料開放授權條款第 1 版，相容 CC BY 4.0）
  Ubuntu/Debian：apt-get download fonts-cns11643-kai，解開後取 TW-Kai-98_1.ttf
用法：python3 scripts/build-body-font.py /path/to/TW-Kai-98_1.ttf

切成很多小檔，用 unicode-range 宣告，瀏覽器只下載畫面上用到的字：
第 0 包是程式裡出現的字（所有介面文字），其餘是 Big5 常用字與次常用字（學生名字用得到）。
裝置有內建標楷體（Windows 的 DFKai-SB、Mac 的 BiauKai）時，直接用內建的，不下載。
需要：pip install fonttools brotli
"""
import glob
import os
import sys
from fontTools.ttLib import TTFont
from fontTools.subset import Subsetter, Options

SRC = sys.argv[1]
OUT_DIR = 'src/ui/fonts/kai'
CSS = 'src/ui/kai.css'
CHUNK = 220

ui = []
seen = set()
for f in sorted(glob.glob('src/**/*.ts', recursive=True)):
    for ch in open(f, encoding='utf-8').read():
        if ord(ch) > 0x2000 and ch not in seen:
            seen.add(ch); ui.append(ch)
for c in range(0x20, 0x7f):
    if chr(c) not in seen:
        seen.add(chr(c)); ui.append(chr(c))

big5 = []
for lead in list(range(0xA1, 0xC7)) + list(range(0xC9, 0xFA)):
    for trail in list(range(0x40, 0x7F)) + list(range(0xA1, 0xFF)):
        try:
            ch = bytes([lead, trail]).decode('big5')
        except UnicodeDecodeError:
            continue
        if ch not in seen:
            seen.add(ch); big5.append(ch)

font = TTFont(SRC)
cmap = font.getBestCmap()
ui = [c for c in ui if ord(c) in cmap]
big5 = [c for c in big5 if ord(c) in cmap]
chunks = [ui] + [big5[i:i + CHUNK] for i in range(0, len(big5), CHUNK)]

os.makedirs(OUT_DIR, exist_ok=True)
for old in glob.glob(f'{OUT_DIR}/*.woff2'):
    os.remove(old)


def ranges(cps):
    cps = sorted(cps)
    out, start, prev = [], cps[0], cps[0]
    for c in cps[1:]:
        if c == prev + 1:
            prev = c; continue
        out.append((start, prev)); start = prev = c
    out.append((start, prev))
    return ','.join(f'U+{a:X}' if a == b else f'U+{a:X}-{b:X}' for a, b in out)


css = ['/* 自動產生：scripts/build-body-font.py。全字庫正楷體 TW-Kai（政府資料開放授權條款第 1 版） */']
total = 0
for i, chars in enumerate(chunks):
    opts = Options()
    opts.flavor = 'woff2'
    opts.layout_features = []
    opts.name_IDs = ['*']
    opts.hinting = False
    opts.notdef_outline = False
    sub = Subsetter(opts)
    sub.populate(unicodes=[ord(c) for c in chars])
    f = TTFont(SRC)
    sub.subset(f)
    f.flavor = 'woff2'
    path = f'{OUT_DIR}/kai-{i:02d}.woff2'
    f.save(path)
    total += os.path.getsize(path)
    css.append(
        '@font-face { font-family: "TW Kai Web"; font-display: swap; '
        f"src: url('./fonts/kai/kai-{i:02d}.woff2') format('woff2'); "
        f'unicode-range: {ranges([ord(c) for c in chars])}; }}'
    )
open(CSS, 'w', encoding='utf-8').write('\n'.join(css) + '\n')
print(f'{len(chunks)} 包，介面字 {len(ui)} 字（{os.path.getsize(f"{OUT_DIR}/kai-00.woff2") // 1024} KB），全部 {total // 1024} KB')
