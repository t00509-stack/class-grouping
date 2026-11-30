import { el, svgRoot, linear, softShadow, radial } from './svg';
import { brushStroke, taper, type Pt } from './brush';
import { C } from './palette';
import { mulberry32 } from '../core/rng';

function needleCluster(svg: SVGSVGElement, x: number, y: number, r: number, rng: () => number, dark: boolean): SVGGElement {
  const g = el('g', { transform: `translate(${x},${y})`, 'data-part': 'needles', style: `transform-origin:${x}px ${y}px` });
  // 松針簇：半圓扇形放射，先淡墨底、再濃墨針
  g.appendChild(el('ellipse', { cx: 0, cy: -r * 0.25, rx: r * 1.05, ry: r * 0.55, fill: radial(svg, [[0, dark ? '#4C6B57' : '#7E9A86', 0.55], [1, '#4C6B57', 0]]) }));
  const n = 26;
  for (let i = 0; i < n; i++) {
    const a = Math.PI + (i / (n - 1)) * Math.PI + (rng() - 0.5) * 0.08;
    const l = r * (0.8 + rng() * 0.3);
    g.appendChild(el('line', {
      x1: 0, y1: 0, x2: Math.cos(a) * l, y2: Math.sin(a) * l * 0.75,
      stroke: dark ? C.pine : '#557A62', 'stroke-width': 0.9, 'stroke-linecap': 'round', opacity: 0.9,
    }));
  }
  g.appendChild(el('circle', { r: 1.6, fill: C.ink }));
  return g;
}

export function pine(): SVGSVGElement {
  const rng = mulberry32(505);
  const svg = svgRoot(200, 200);
  const root = el('g', { filter: softShadow(svg, 2.5, 2.5, 0.27) });
  svg.appendChild(root);
  const bark = linear(svg, [[0, '#7A6248'], [0.4, C.pineBark], [1, '#2E241B']], 0, 0, 1, 0);
  const trunk: Pt[] = [[70, 200], [76, 168], [70, 136], [84, 104], [104, 80], [116, 56]];
  root.appendChild(el('path', { d: brushStroke(trunk, (t) => 20 - t * 12), fill: bark }));
  // 樹皮鱗片
  for (let i = 0; i < 26; i++) {
    const p = trunk[1 + Math.floor(rng() * 4)];
    const cx = p[0] + (rng() - 0.5) * 7, cy = p[1] + (rng() - 0.5) * 20;
    root.appendChild(el('ellipse', { cx, cy, rx: 2.6 + rng() * 2, ry: 1.3 + rng() * 0.8, fill: 'none', stroke: '#2A2018', 'stroke-width': 0.8, opacity: 0.6, transform: `rotate(${(rng() - 0.5) * 30} ${cx} ${cy})` }));
  }
  const limbs: Pt[][] = [
    [[84, 104], [116, 98], [150, 86], [184, 80]],
    [[74, 140], [50, 128], [26, 124], [10, 112]],
    [[104, 80], [90, 58], [70, 44], [50, 40]],
    [[110, 64], [138, 46], [164, 36]],
  ];
  for (const l of limbs) root.appendChild(el('path', { d: brushStroke(l, taper(6, 0.05, 0.4)), fill: bark }));
  const clusters: [number, number, number, boolean][] = [
    [184, 80, 22, true], [150, 86, 20, false], [120, 96, 18, true], [10, 112, 18, true], [34, 124, 20, false],
    [50, 40, 20, true], [76, 46, 18, false], [164, 36, 22, true], [138, 46, 18, false], [116, 54, 20, true],
  ];
  for (const [x, y, r, d] of clusters) root.appendChild(needleCluster(svg, x, y, r, rng, d));
  return svg;
}
