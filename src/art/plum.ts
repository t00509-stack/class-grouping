import { el, svgRoot, radial, softShadow, linear } from './svg';
import { brushStroke, taper, petalPath, type Pt } from './brush';
import { C } from './palette';
import { mulberry32 } from '../core/rng';

function blossom(svg: SVGSVGElement, x: number, y: number, r: number, rot: number, rng: () => number): SVGGElement {
  const g = el('g', { transform: `translate(${x},${y}) rotate(${rot})` });
  const fill = radial(svg, [[0, '#FFFFFF'], [0.45, C.plumPink], [1, C.plumDeep]], 0.5, 0.95, 0.9);
  for (let i = 0; i < 5; i++) {
    const a = i * 72 + (rng() - 0.5) * 10;
    const len = r * (0.92 + rng() * 0.16);
    g.appendChild(el('path', {
      d: petalPath(len, r * 1.05, r * 0.12), fill, stroke: C.plumDeep, 'stroke-width': 0.5, 'stroke-opacity': 0.55,
      transform: `rotate(${a})`, 'data-part': 'petal',
    }));
  }
  // 花心與花蕊
  g.appendChild(el('circle', { r: r * 0.28, fill: radial(svg, [[0, '#F7E3A1'], [1, C.mumDeep]]) }));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rng() * 0.3;
    const l = r * (0.55 + rng() * 0.25);
    const ex = Math.cos(a) * l, ey = Math.sin(a) * l;
    g.appendChild(el('line', { x1: 0, y1: 0, x2: ex, y2: ey, stroke: C.lacquer, 'stroke-width': 0.6, 'stroke-linecap': 'round', opacity: 0.8 }));
    g.appendChild(el('circle', { cx: ex, cy: ey, r: 0.9, fill: C.gold }));
  }
  return g;
}

export function plum(): SVGSVGElement {
  const rng = mulberry32(101);
  const svg = svgRoot(200, 200);
  const shadow = softShadow(svg, 2.5, 2.5, 0.28);
  const root = el('g', { filter: shadow });
  svg.appendChild(root);

  const barkFill = linear(svg, [[0, C.ink], [0.6, '#3D3631'], [1, C.inkLight]], 0, 0, 1, 1);
  const branches: { pts: Pt[]; w: number }[] = [
    { pts: [[18, 190], [40, 160], [52, 128], [80, 104], [112, 88], [150, 60], [186, 40]], w: 11 },
    { pts: [[80, 104], [86, 78], [100, 52], [96, 26]], w: 5 },
    { pts: [[112, 88], [130, 100], [158, 104], [182, 120]], w: 4.5 },
    { pts: [[52, 128], [30, 112], [18, 86]], w: 4 },
  ];
  for (const b of branches) {
    // 濃墨主筆 + 淡墨飛白
    root.appendChild(el('path', { d: brushStroke(b.pts, taper(b.w, 0.08, 0.5)), fill: barkFill }));
    root.appendChild(el('path', { d: brushStroke(b.pts.map(([x, y]) => [x + 1.2, y - 1] as Pt), taper(b.w * 0.45, 0.1, 0.5)), fill: C.inkWash, opacity: 0.35 }));
  }
  // 苔點
  for (let i = 0; i < 14; i++) {
    const b = branches[0].pts[1 + Math.floor(rng() * 5)];
    root.appendChild(el('ellipse', { cx: b[0] + (rng() - 0.5) * 12, cy: b[1] + (rng() - 0.5) * 8, rx: 1.2 + rng() * 1.6, ry: 0.8 + rng(), fill: C.ink, opacity: 0.85 }));
  }
  const spots: [number, number, number][] = [
    [96, 30, 13], [150, 62, 15], [118, 86, 12], [176, 118, 11], [62, 120, 10], [24, 92, 9], [88, 70, 9], [184, 42, 8],
  ];
  for (const [x, y, r] of spots) root.appendChild(blossom(svg, x, y, r, rng() * 72, rng));
  // 花苞
  for (const [x, y] of [[104, 18], [160, 96], [36, 104], [190, 34], [70, 94]] as Pt[]) {
    root.appendChild(el('circle', { cx: x, cy: y, r: 3.4, fill: radial(svg, [[0, C.plumPink], [1, C.cinnabar]], 0.35, 0.3, 0.7) }));
    root.appendChild(el('path', { d: `M${x - 2.6},${y + 1.6}Q${x},${y + 4.8} ${x + 2.6},${y + 1.6}`, fill: C.ink, opacity: 0.8 }));
  }
  return svg;
}
