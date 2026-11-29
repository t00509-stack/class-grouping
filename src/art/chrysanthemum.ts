import { el, svgRoot, radial, softShadow, linear } from './svg';
import { brushStroke, petalPath, taper, type Pt } from './brush';
import { C } from './palette';
import { mulberry32 } from '../core/rng';

function mumHead(svg: SVGSVGElement, x: number, y: number, r: number, rng: () => number, tilt = 0.82): SVGGElement {
  // tilt < 1 讓花朵略帶透視，看起來朝向觀者
  const g = el('g', { transform: `translate(${x},${y}) scale(1,${tilt})` });
  const layers = [
    { n: 22, len: r, wid: r * 0.17, stops: [[0, C.mumDeep], [0.5, C.mumGold], [1, '#F8E08E']] as [number, string][] },
    { n: 18, len: r * 0.78, wid: r * 0.18, stops: [[0, '#A9661A'], [0.6, C.mumGold], [1, '#FBE7A6']] as [number, string][] },
    { n: 14, len: r * 0.55, wid: r * 0.2, stops: [[0, '#8E5314'], [0.7, '#D9A23A'], [1, '#F7DC8C']] as [number, string][] },
    { n: 9, len: r * 0.32, wid: r * 0.22, stops: [[0, '#7A4511'], [1, '#E8B850']] as [number, string][] },
  ];
  for (const [li, L] of layers.entries()) {
    const fill = radial(svg, L.stops, 0.5, 1, 1);
    for (let i = 0; i < L.n; i++) {
      const a = (i / L.n) * 360 + li * 9 + (rng() - 0.5) * 8;
      const len = L.len * (0.85 + rng() * 0.25);
      g.appendChild(el('path', {
        d: petalPath(len, L.wid), fill, stroke: '#8E5314', 'stroke-width': 0.35, 'stroke-opacity': 0.5,
        transform: `rotate(${a})`, 'data-part': 'petal',
      }));
    }
  }
  g.appendChild(el('circle', { r: r * 0.12, fill: radial(svg, [[0, '#F6D77A'], [1, '#8E5314']]) }));
  return g;
}

function mumLeaf(cx: number, cy: number, rot: number, s: number, fill: string): SVGGElement {
  // 菊葉：五裂掌狀，以墨色層層暈開
  const g = el('g', { transform: `translate(${cx},${cy}) rotate(${rot}) scale(${s})` });
  g.appendChild(el('path', {
    d: 'M0,0C-8,-2 -18,-4 -20,-12C-22,-18 -15,-21 -12,-22C-18,-28 -12,-37 -4,-34C-5,-41 5,-41 4,-34C12,-37 18,-28 12,-22C15,-21 22,-18 20,-12C18,-4 8,-2 0,0Z',
    fill,
  }));
  g.appendChild(el('path', { d: 'M0,0L0,-36M0,-14L-14,-24M0,-14L14,-24', stroke: C.ink, 'stroke-width': 0.9, fill: 'none', opacity: 0.7 }));
  return g;
}

export function chrysanthemum(): SVGSVGElement {
  const rng = mulberry32(404);
  const svg = svgRoot(200, 200);
  const root = el('g', { filter: softShadow(svg, 2.5, 2.5, 0.26) });
  svg.appendChild(root);
  const stems: Pt[][] = [[[100, 198], [98, 160], [92, 120], [84, 82]], [[102, 198], [112, 160], [130, 130], [150, 112]]];
  for (const s of stems) root.appendChild(el('path', { d: brushStroke(s, taper(3.2, 0.05, 0.2)), fill: C.ink, opacity: 0.85 }));
  const leafFill = linear(svg, [[0, C.ink], [1, '#465A3A']], 0, 0, 0, 1);
  const leafWash = linear(svg, [[0, '#57704A'], [1, '#8FA57E']], 0, 0, 0, 1);
  root.appendChild(mumLeaf(96, 150, -50, 1, leafFill));
  root.appendChild(mumLeaf(104, 166, 40, 0.9, leafWash));
  root.appendChild(mumLeaf(122, 138, 70, 0.75, leafFill));
  root.appendChild(mumLeaf(90, 118, -30, 0.7, leafWash));
  root.appendChild(mumHead(svg, 84, 76, 46, rng));
  root.appendChild(mumHead(svg, 152, 108, 26, rng, 0.75));
  // 花苞
  root.appendChild(el('circle', { cx: 60, cy: 136, r: 7, fill: radial(svg, [[0, '#F8E08E'], [1, C.mumDeep]], 0.4, 0.3, 0.8) }));
  root.appendChild(el('path', { d: 'M53,138Q60,148 67,138Q60,142 53,138Z', fill: C.ink }));
  root.appendChild(el('path', { d: brushStroke([[60, 142], [70, 160], [94, 170]], () => 1.6), fill: C.ink, opacity: 0.7 }));
  return svg;
}
