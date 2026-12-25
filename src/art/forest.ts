import { el, svgRoot, linear } from './svg';
import { mulberry32 } from '../core/rng';
import { ART } from './images';
import { mascot } from './mascot';
import type { Emblem } from '../core/types';

/** 楓葉（跟神樹同色），給落葉用 */
const LEAF = 'M0,-12L2.6,-6.4L7.6,-8.6L6.2,-3.4L11.6,-1.6L7,2L8,6.4L2.6,5.2L.7,8L.7,13H-.7V8L-2.6,5.2L-8,6.4L-7,2L-11.6,-1.6L-6.2,-3.4L-7.6,-8.6L-2.6,-6.4Z';

const div = (cls: string, ...kids: Element[]) => {
  const d = document.createElement('div');
  d.className = cls;
  d.append(...kids);
  return d;
};

/** 橫幅與直幅各自的瀑布、湖面位置（跟算好的圖對齊，單位是圖上的像素） */
interface Spots { w: number; h: number; fall: { x: number; y: number; w: number; h: number }; lake: { x0: number; x1: number; y0: number; y1: number }; sun: [number, number] }
export const WIDE: Spots = { w: 2560, h: 1440, fall: { x: 1062, y: 510, w: 136, h: 420 }, lake: { x0: 240, x1: 1560, y0: 975, y1: 1330 }, sun: [1900, -60] };
export const TALL: Spots = { w: 1080, h: 1920, fall: { x: 108, y: 885, w: 104, h: 340 }, lake: { x0: 5, x1: 420, y0: 1275, y1: 1540 }, sun: [800, 420] };

/** 疊在森林圖上會動的部分：瀑布水流、湖面閃光、從樹冠後面灑下來的光束 */
function motionLayer(S: Spots, cls: string): SVGSVGElement[] {
  const rng = mulberry32(17);
  const make = (name: string) => svgRoot(S.w, S.h, { class: `scene-layer ${cls} ${name}`, preserveAspectRatio: 'xMidYMid slice' });
  const glints = [make('glint a'), make('glint b')];
  for (const g of glints) {
    for (let i = 0; i < 34; i++) {
      const t = rng();
      const y = S.lake.y0 + t * (S.lake.y1 - S.lake.y0);
      const len = (10 + rng() * 26) * (0.5 + t);
      const x = S.lake.x0 + (0.12 * (1 - t) + rng() * (1 - 0.24 * (1 - t))) * (S.lake.x1 - S.lake.x0);
      g.appendChild(el('ellipse', { cx: x, cy: y, rx: len, ry: 1.1 + t * 1.6, fill: '#F4FFFF', opacity: 0.35 + rng() * 0.5 }));
    }
  }
  const fall = make('fall');
  const view = el('svg', { x: S.fall.x, y: S.fall.y, width: S.fall.w, height: S.fall.h, viewBox: `0 0 ${S.fall.w} ${S.fall.h}` });
  const flow = el('g', { class: 'fall-flow', style: `--fall:${S.fall.h}px` });
  for (let i = 0; i < 46; i++) {
    const x = S.fall.w * (0.14 + rng() * 0.72), y = rng() * S.fall.h, len = 30 + rng() * 80;
    // 上下各畫一份，往下捲一個高度時剛好接起來
    for (const dy of [-S.fall.h, 0]) flow.appendChild(el('rect', { x, y: y + dy, width: 1.6 + rng() * 2.4, height: len, rx: 2, fill: '#FFFFFF', opacity: 0.55 }));
  }
  view.appendChild(flow);
  fall.appendChild(view);
  // 光束分兩層輪流變亮：只動整層的透明度，不用每格重畫
  const rays = [make('rays a'), make('rays b')];
  const beams = rays.map((r) => linear(r, [[0, '#FFF6D2', 0.5], [0.55, '#FFF6D2', 0.15], [1, '#FFF6D2', 0]]));
  const [sx, sy] = S.sun;
  for (let i = 0; i < 6; i++) {
    const a = -0.95 + i * 0.27, L = S.h * (0.75 + rng() * 0.3), w = 40 + rng() * 70;
    const x = sx + Math.sin(a) * L, y = sy + Math.cos(a) * L;
    rays[i % 2].appendChild(el('path', { d: `M${sx - 8},${sy}L${sx + 8},${sy}L${x + w},${y}L${x - w},${y}Z`, fill: beams[i % 2] }));
  }
  return [...glints, fall, ...rays];
}

/** 落葉與螢光點：數量固定，只動 transform／opacity */
function drifters(): HTMLElement {
  const rng = mulberry32(5);
  const box = div('drifters');
  const tones = ['#C8322B', '#E0563A', '#A82424', '#E98A3C'];
  for (let i = 0; i < 9; i++) {
    const s = svgRoot(24, 26, { viewBox: '-12 -13 24 27', class: 'maple-leaf' });
    s.appendChild(el('path', { d: LEAF, fill: tones[i % tones.length] }));
    const outer = div('leaf-fall', s);
    outer.style.cssText = `left:${(35 + rng() * 68).toFixed(1)}%;animation-duration:${(13 + rng() * 11).toFixed(1)}s;animation-delay:${(-rng() * 24).toFixed(1)}s`;
    s.style.cssText = `width:${(13 + rng() * 13).toFixed(0)}px;animation-delay:${(-rng() * 6).toFixed(1)}s`;
    box.appendChild(outer);
  }
  for (let i = 0; i < 14; i++) {
    const g = div('mote');
    g.style.cssText = `left:${(rng() * 100).toFixed(1)}%;top:${(45 + rng() * 48).toFixed(1)}%;animation-duration:${(6 + rng() * 7).toFixed(1)}s;animation-delay:${(-rng() * 13).toFixed(1)}s`;
    box.appendChild(g);
  }
  return box;
}

/** 住在森林裡的小動物：位置是大圖上的百分比，外框跟大圖一樣置中裁切，所以會貼著草地 */
type Critter = [emblem: Emblem, left: number, bottom: number, width: number, cls?: string];
const CRITTERS_WIDE: Critter[] = [['鴨', 14, 25, 5, 'swim'], ['兔', 2.5, 1.5, 8.6], ['熊', 11.5, 3, 8.2], ['貓', 88, 2.5, 8.6]];
const CRITTERS_TALL: Critter[] = [['鴨', 8, 21, 11, 'swim'], ['兔', 4, 5, 20], ['熊', 76, 7, 19]];
function critters(list: Critter[], cls: string): HTMLElement {
  return div(`critters ${cls}`, ...list.map(([e, left, bottom, width, extra]) => {
    const pet = mascot(e);
    const box = div(`critter ${extra ?? ''}`, pet);
    box.style.cssText = `left:${left}%;bottom:${bottom}%;width:${width}%`;
    return box;
  }));
}

/** 整個森林背景：天空 → 太陽 → 雲 → 森林大圖 → 水、光、葉子 → 清晨與黃昏的光線 */
export function forestScene(): HTMLElement {
  const land = document.createElement('picture');
  const src = document.createElement('source');
  src.media = '(orientation: portrait)';
  src.srcset = ART.tall;
  const img = document.createElement('img');
  img.src = ART.wide;
  img.alt = '';
  img.className = 'scene-land';
  land.append(src, img);
  const cloud = (c: string) => {
    const d = div(`cloud-band ${c}`);
    d.style.backgroundImage = `url("${ART.clouds}")`;
    return d;
  };
  return div('scene', div('scene-sun'), cloud('far'), cloud('near'), land,
    ...motionLayer(WIDE, 'only-wide'), ...motionLayer(TALL, 'only-tall'),
    div('scene-mist'), critters(CRITTERS_WIDE, 'wide only-wide'), critters(CRITTERS_TALL, 'tall only-tall'), drifters(), div('scene-tint dawn'), div('scene-tint dusk'));
}

/** 左上角伸進來的楓枝，在內容後面隨風輕輕擺動 */
export function mapleBranch(): HTMLElement {
  const img = document.createElement('img');
  img.src = ART.maple;
  img.alt = '';
  return div('branch-wrap', img);
}
