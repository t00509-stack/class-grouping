import { el, svgRoot, radial, softShadow, linear } from './svg';
import { brushStroke, petalPath, type Pt } from './brush';
import { C } from './palette';

export function lotus(): SVGSVGElement {
  const svg = svgRoot(200, 200);
  const root = el('g', { filter: softShadow(svg, 3, 3, 0.25) });
  svg.appendChild(root);
  // 水波
  for (let i = 0; i < 3; i++) {
    root.appendChild(el('path', { d: `M${10 + i * 20},${188 - i * 4}Q100,${178 - i * 6} ${190 - i * 20},${188 - i * 4}`, stroke: C.inkWash, 'stroke-width': 1, fill: 'none', opacity: 0.35 - i * 0.08 }));
  }
  // 荷葉：橢圓透視＋放射葉脈，邊緣微捲
  const leafFill = radial(svg, [[0, '#9DB98B'], [0.55, C.lotusLeaf], [1, '#26402E']], 0.45, 0.4, 0.65);
  const leaf = el('g', { transform: 'translate(62,150) rotate(-8)' });
  leaf.appendChild(el('path', { d: 'M-54,0C-56,-22 -24,-34 6,-32C36,-30 58,-16 54,4C50,22 18,30 -8,28C-34,26 -52,18 -54,0Z', fill: leafFill }));
  leaf.appendChild(el('path', { d: 'M-54,0C-44,8 -40,14 -30,20', stroke: '#1E3324', 'stroke-width': 1.6, fill: 'none', opacity: 0.6 }));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    leaf.appendChild(el('line', { x1: 0, y1: -2, x2: Math.cos(a) * 50, y2: Math.sin(a) * 28 - 2, stroke: '#1E3324', 'stroke-width': 0.7, opacity: 0.45 }));
  }
  leaf.appendChild(el('ellipse', { cx: 0, cy: -2, rx: 4, ry: 2.4, fill: '#C9D8A8', opacity: 0.8 }));
  root.appendChild(leaf);
  // 花莖
  const stemFill = linear(svg, [[0, '#4E7458'], [1, '#2B4433']], 0, 0, 1, 0);
  root.appendChild(el('path', { d: brushStroke([[126, 196], [128, 160], [124, 120], [120, 92]] as Pt[], () => 3.2), fill: stemFill }));
  for (let i = 0; i < 8; i++) root.appendChild(el('circle', { cx: 125 + (i % 2 ? 2 : -2), cy: 110 + i * 10, r: 0.6, fill: C.ink }));
  // 荷花：後層 → 前層，越前面越亮
  const g = el('g', { transform: 'translate(120,84)' });
  const back = radial(svg, [[0, '#FFFFFF'], [0.5, C.lotusPink], [1, C.lotusDeep]], 0.5, 1, 1);
  const front = radial(svg, [[0, '#FFF7F5'], [0.55, '#F6D0D5'], [1, '#E17D91']], 0.5, 1, 1);
  const vein = (rot: number, len: number) => el('path', { d: `M0,-4Q${rot > 0 ? 2 : -2},${-len * 0.5} 0,${-len * 0.92}`, stroke: C.lotusDeep, 'stroke-width': 0.4, fill: 'none', opacity: 0.6, transform: `rotate(${rot})` });
  for (const [rot, len, wid] of [[-62, 40, 24], [62, 40, 24], [-32, 50, 28], [32, 50, 28], [0, 54, 30]] as [number, number, number][]) {
    g.appendChild(el('path', { d: petalPath(len, wid), fill: back, stroke: C.lotusDeep, 'stroke-width': 0.5, 'stroke-opacity': 0.5, transform: `rotate(${rot})`, 'data-part': 'petal' }));
    g.appendChild(vein(rot, len));
  }
  // 蓮蓬
  g.appendChild(el('ellipse', { cx: 0, cy: -14, rx: 11, ry: 5, fill: radial(svg, [[0, '#F7E59B'], [1, '#B9A146']]) }));
  for (const [x, y] of [[-5, -15], [0, -16], [5, -15], [-2.5, -12.5], [2.5, -12.5]]) g.appendChild(el('circle', { cx: x, cy: y, r: 0.9, fill: '#6E5E1E' }));
  for (let i = 0; i < 14; i++) {
    const a = Math.PI + (i / 13) * Math.PI;
    g.appendChild(el('line', { x1: Math.cos(a) * 10, y1: -14 + Math.sin(a) * 4, x2: Math.cos(a) * 14, y2: -14 + Math.sin(a) * 8, stroke: C.gold, 'stroke-width': 0.6 }));
  }
  for (const [rot, len, wid] of [[-44, 36, 22], [44, 36, 22], [-14, 32, 22], [14, 32, 22]] as [number, number, number][]) {
    g.appendChild(el('path', { d: petalPath(len, wid), fill: front, stroke: C.lotusDeep, 'stroke-width': 0.5, 'stroke-opacity': 0.45, transform: `translate(0,6) rotate(${rot})`, 'data-part': 'petal' }));
  }
  root.appendChild(g);
  // 小花苞
  root.appendChild(el('path', { d: brushStroke([[160, 196], [164, 160], [170, 138]], () => 2), fill: stemFill }));
  root.appendChild(el('path', { d: 'M170,138C158,130 162,112 172,104C180,114 182,130 170,138Z', fill: back, stroke: C.lotusDeep, 'stroke-width': 0.5 }));
  return svg;
}
