"""
產生標題用的書法字型子集：src/ui/fonts/kouzan-title.woff2

來源：衡山毛筆フォント（青柳衡山，著作權放棄、可自由改編與散布）
  Ubuntu/Debian：apt-get download fonts-kouzan-mouhitsu，解開後取 kouzan-mouhitsu.ttf
用法：python3 scripts/build-title-font.py /path/to/kouzan-mouhitsu.ttf

只收錄程式裡出現的中文字（標題都在原始碼裡），檔案才會小。
日文字型缺的繁體字，對應到字形幾乎一樣的日文異體字（說→説 等）；
「筊」用「笑」的竹字頭加上「交」組出來。其他缺字由下一個字型（霞鶩文楷）補上。
需要：pip install fonttools brotli
"""
import glob
import sys
from fontTools.ttLib import TTFont
from fontTools.subset import Subsetter, Options
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen

SRC = sys.argv[1]
OUT = 'src/ui/fonts/kouzan-title.woff2'

VARIANTS = {
    '說': '説', '內': '内', '啟': '啓', '拋': '抛', '揭': '掲', '歷': '歴', '每': '毎', '溫': '温',
    '狀': '状', '產': '産', '絕': '絶', '緣': '縁', '脫': '脱', '腳': '脚', '黃': '黄', '值': '値', '步': '歩',
}

chars = set()
for f in glob.glob('src/**/*.ts', recursive=True):
    for ch in open(f, encoding='utf-8').read():
        if '一' <= ch <= '鿿' or '　' <= ch <= '〿' or '＀' <= ch <= '￯':
            chars.add(ch)
chars |= set(chr(c) for c in range(0x20, 0x7f)) | set('・')

font = TTFont(SRC)
cmap = font.getBestCmap()
glyf = font['glyf']
hmtx = font['hmtx']


def add_mapping(cp: int, glyph: str) -> None:
    for t in font['cmap'].tables:
        if t.isUnicode():
            t.cmap[cp] = glyph


# 異體字對應
for tc, jp in VARIANTS.items():
    if ord(tc) not in cmap and ord(jp) in cmap:
        add_mapping(ord(tc), cmap[ord(jp)])

# 筊 = 笑的竹字頭 + 縮小的交
if ord('筊') not in cmap and ord('笑') in cmap and ord('交') in cmap:
    gs = font.getGlyphSet()
    rec_top = DecomposingRecordingPen(gs)
    gs[cmap[ord('笑')]].draw(rec_top)
    # 依輪廓拆開，只留高度在上方的筆畫（竹字頭）
    contours, cur = [], []
    for op, args in rec_top.value:
        cur.append((op, args))
        if op in ('closePath', 'endPath'):
            contours.append(cur)
            cur = []
    head = glyf[cmap[ord('笑')]]
    head.recalcBounds(glyf)
    y_cut = head.yMin + (head.yMax - head.yMin) * 0.62

    def ymin(c):
        ys = [pt[1] for _, args in c for pt in args if isinstance(pt, tuple)]
        return min(ys) if ys else 0
    pen = TTGlyphPen(gs)
    for c in contours:
        if ymin(c) >= y_cut:
            for op, args in c:
                getattr(pen, op)(*args)
    base = glyf[cmap[ord('交')]]
    base.recalcBounds(glyf)
    sy = 0.66
    dy = head.yMin - base.yMin * sy
    rec_base = DecomposingRecordingPen(gs)
    gs[cmap[ord('交')]].draw(rec_base)
    tp = TransformPen(pen, (0.94, 0, 0, sy, (base.xMax - base.xMin) * 0.03, dy))
    rec_base.replay(tp)
    name = 'uni7B4A'
    font.setGlyphOrder(font.getGlyphOrder() + [name])
    glyf[name] = pen.glyph()
    hmtx[name] = hmtx[cmap[ord('交')]]
    if 'vmtx' in font:
        font['vmtx'][name] = font['vmtx'][cmap[ord('交')]]
    add_mapping(ord('筊'), name)

cmap = font.getBestCmap()
missing = sorted(c for c in chars if ord(c) not in cmap)
print('缺字（由備用字型顯示）：', ''.join(missing))

opts = Options()
opts.flavor = 'woff2'
opts.layout_features = ['*']
opts.drop_tables += ['mort', 'morx', 'gasp']
for t in ('gasp', 'mort', 'morx'):
    if t in font:
        del font[t]
opts.name_IDs = ['*']
opts.notdef_outline = True
sub = Subsetter(opts)
sub.populate(unicodes=[ord(c) for c in chars if ord(c) in cmap])
sub.subset(font)
font.flavor = 'woff2'
font.save(OUT)
print('寫入', OUT)
