import { el, svgRoot, linear, softShadow, radial } from './svg';
import { brushStroke, petalPath, type Pt } from './brush';
import { C } from './palette';

/** 蘭葉的「鳳眼」：行筆中段一收一放 */
const orchidLeaf = (max: number, pinch = 0.45) => (t: number) => {
  const base = max * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.7);
  const dip = 1 - 0.75 * Math.exp(-Math.pow((t - pinch) / 0.05, 2));
  return Math.max(0.25, base * dip);
};

export function orchid(): SVGSVGElement {
  const svg = svgRoot(200, 200);
  const root = el('g', { filter: softShadow(svg, 2, 2, 0.22) });
  svg.appendChild(root);
  const leafFill = linear(svg, [[0, C.ink], [0.7, '#3B4A33'], [1, C.orchidGreen]], 0, 1, 1, 0);
  const leaves: { pts: Pt[]; w: number; pinch: number }[] = [
    { pts: [[96, 186], [80, 140], [52, 96], [20, 74], [6, 80]], w: 6, pinch: 0.55 },
    { pts: [[100, 186], [108, 130], [132, 80], [170, 46], [192, 44]], w: 6.5, pinch: 0.4 },
    { pts: [[98, 186], [92, 150], [96, 110], [116, 70], [122, 52]], w: 4.5, pinch: 0.6 },
    { pts: [[102, 186], [126, 160], [160, 142], [190, 146]], w: 5, pinch: 0.5 },
    { pts: [[95, 186], [70, 166], [40, 156], [14, 160]], w: 4.5, pinch: 0.45 },
    { pts: [[99, 186], [86, 150], [66, 128], [54, 128]], w: 3.5, pinch: 0.5 },
  ];
  for (const l of leaves) {
    root.appendChild(el('path', { d: brushStroke(l.pts, orchidLeaf(l.w, l.pinch), 10), fill: leafFill, 'data-part': 'leaf', style: `transform-origin:${l.pts[0][0]}px ${l.pts[0][1]}px` }));
  }
  // 花莖與花
  const stem: Pt[] = [[100, 184], [104, 150], [112, 118], [126, 96]];
  root.appendChild(el('path', { d: brushStroke(stem, () => 1.6), fill: C.orchidGreen, opacity: 0.85 }));
  const petal = radial(svg, [[0, '#FFFFFF'], [0.6, C.orchidPetal], [1, '#B9B48D']], 0.5, 0.9, 0.9);
  const flowers: [number, number, number, number][] = [[126, 94, 14, -20], [112, 118, 11, 25], [140, 108, 10, -60]];
  for (const [x, y, r, rot] of flowers) {
    const g = el('g', { transform: `translate(${x},${y}) rotate(${rot})`, 'data-part': 'flower' });
    for (const [a, s] of [[-70, 1], [-25, 1.1], [20, 1], [65, 0.95], [160, 0.75]] as [number, number][]) {
      g.appendChild(el('path', { d: petalPath(r * s * 1.3, r * 0.5), fill: petal, stroke: C.orchidGreen, 'stroke-width': 0.4, 'stroke-opacity': 0.6, transform: `rotate(${a})` }));
    }
    // 唇瓣斑點
    g.appendChild(el('path', { d: petalPath(r * 0.6, r * 0.45), fill: C.orchidAccent, opacity: 0.85, transform: 'rotate(180)' }));
    g.appendChild(el('circle', { cx: 0, cy: 3, r: 1.1, fill: C.cinnabar }));
    g.appendChild(el('circle', { cx: 2, cy: 4.5, r: 0.7, fill: C.cinnabar }));
    root.appendChild(g);
  }
  // 根部土坡淡墨
  root.appendChild(el('ellipse', { cx: 100, cy: 188, rx: 34, ry: 5, fill: C.inkWash, opacity: 0.3 }));
  return svg;
}
