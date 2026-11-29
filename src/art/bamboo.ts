import { el, svgRoot, linear, softShadow } from './svg';
import { brushStroke, leafWidth, type Pt } from './brush';
import { C } from './palette';
import { mulberry32 } from '../core/rng';

function bambooLeaf(cx: number, cy: number, angle: number, len: number, wid: number, fill: string): SVGPathElement {
  const a = (angle * Math.PI) / 180;
  const bend = 0.18;
  const pts: Pt[] = [];
  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    const along = t * len;
    const side = Math.sin(t * Math.PI) * len * bend * 0.3 + t * t * len * bend * 0.4;
    pts.push([cx + Math.cos(a) * along - Math.sin(a) * side, cy + Math.sin(a) * along + Math.cos(a) * side]);
  }
  return el('path', { d: brushStroke(pts, (t) => leafWidth(wid)(Math.pow(t, 0.75)), 8), fill, 'data-part': 'leaf', style: `transform-origin:${cx}px ${cy}px` });
}

export function bamboo(): SVGSVGElement {
  const rng = mulberry32(303);
  const svg = svgRoot(200, 200);
  const root = el('g', { filter: softShadow(svg, 2.5, 2.5, 0.25) });
  svg.appendChild(root);
  // 圓柱立體感：左亮、中深、右反光
  const stalkFill = linear(svg, [[0, C.bambooLight], [0.35, C.bamboo], [0.75, '#24402C'], [1, '#5C8460']], 0, 0, 1, 0);
  const stalkBack = linear(svg, [[0, '#A9BFA0'], [0.5, '#7F9978'], [1, '#93AA8A']], 0, 0, 1, 0);
  const stalks = [
    { x: 64, w: 13, fill: stalkFill, top: 4, op: 1, nodes: [178, 136, 96, 58, 22] },
    { x: 104, w: 9, fill: stalkBack, top: 20, op: 0.75, nodes: [168, 124, 82, 44] },
    { x: 138, w: 11, fill: stalkFill, top: 12, op: 1, nodes: [186, 146, 106, 66, 30] },
  ];
  for (const s of stalks) {
    const g = el('g', { opacity: s.op });
    let prev = 200;
    for (const n of s.nodes) {
      if (n < s.top) break;
      const lean = (200 - n) * 0.04;
      g.appendChild(el('rect', { x: s.x - s.w / 2 + lean, y: n + 1.5, width: s.w, height: prev - n - 3, rx: s.w * 0.3, fill: s.fill }));
      // 竹節：一筆濃墨，兩端微翹
      g.appendChild(el('path', { d: `M${s.x - s.w / 2 - 1.5 + lean},${n + 1}Q${s.x + lean},${n - 2.6} ${s.x + s.w / 2 + 1.5 + lean},${n + 1}Q${s.x + lean},${n + 3} ${s.x - s.w / 2 - 1.5 + lean},${n + 1}Z`, fill: C.ink }));
      // 高光
      g.appendChild(el('rect', { x: s.x - s.w / 2 + 2 + lean, y: n + 4, width: 1.6, height: Math.max(0, prev - n - 9), rx: 0.8, fill: '#FFFFFF', opacity: 0.28 }));
      prev = n;
    }
    root.appendChild(g);
  }
  // 竹葉：「个」「介」字疊組
  const leafDark = linear(svg, [[0, C.ink], [1, '#2F4A36']], 0, 0, 1, 1);
  const leafLight = linear(svg, [[0, '#4F6E55'], [1, '#86A385']], 0, 0, 1, 1);
  const clusters: [number, number, number][] = [[64, 58, -1], [138, 66, 1], [104, 40, 1], [138, 30, -1], [64, 22, 1]];
  for (const [x, y, dir] of clusters) {
    const base = dir > 0 ? 20 : 160;
    for (let i = 0; i < 4; i++) {
      const ang = base + dir * (i * 26 - 20) + (rng() - 0.5) * 10;
      const fill = i % 2 ? leafLight : leafDark;
      root.appendChild(bambooLeaf(x + (rng() - 0.5) * 6, y + (rng() - 0.5) * 4, ang, 34 + rng() * 14, 6.5 + rng() * 2, fill));
    }
  }
  return svg;
}
