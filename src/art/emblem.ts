import type { Emblem } from '../core/types';
import { el, svgRoot, radial, linear, softShadow } from './svg';
import { C } from './palette';
import { plum } from './plum';
import { orchid } from './orchid';
import { bamboo } from './bamboo';
import { chrysanthemum } from './chrysanthemum';
import { pine } from './pine';
import { lotus } from './lotus';
import { seal } from './seal';

const PLANTS: Record<Emblem, () => SVGSVGElement> = { 梅: plum, 蘭: orchid, 竹: bamboo, 菊: chrysanthemum, 松: pine, 荷: lotus };

export const EMBLEM_COLORS: Record<Emblem, string> = {
  梅: C.plumDeep, 蘭: C.orchidAccent, 竹: C.bamboo, 菊: C.mumDeep, 松: C.pine, 荷: C.lotusDeep,
};

export function plant(emblem: Emblem, opts: { size?: number } = {}): SVGSVGElement {
  const svg = PLANTS[emblem]();
  svg.setAttribute('class', `plant plant-${emblem}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', emblem);
  if (opts.size) { svg.setAttribute('width', String(opts.size)); svg.setAttribute('height', String(opts.size)); }
  return svg;
}

/**
 * 隊徽：像一面嵌在牆上的圓窗。外圈金色斜面、朱漆環帶上描金回紋、
 * 內圈下凹的金斜面、宣紙心微微內陷，加上漆面高光，做出浮雕立體感。
 */
export function emblemBadge(emblem: Emblem): SVGSVGElement {
  const svg = svgRoot(240, 240, { class: `emblem-badge emblem-${emblem}`, role: 'img', 'aria-label': `${emblem}隊` });
  const shadow = softShadow(svg, 7, 7, 0.55, '#000');
  const g = el('g', { filter: shadow });
  // 外圈金斜面：上亮下暗＝凸起
  const rimOuter = linear(svg, [[0, '#FFF3C4'], [0.3, '#E9C46A'], [0.55, '#A87A26'], [0.8, '#7A5418'], [1, '#C9A24A']], 0.2, 0, 0.8, 1);
  const rimInner = linear(svg, [[0, '#6E4E14'], [0.45, '#B8892F'], [1, '#FFE9A8']], 0.2, 0, 0.8, 1);
  const lacquer = radial(svg, [[0, '#B8352D'], [0.7, '#8A221E'], [1, '#4A0F0E']], 0.42, 0.3, 0.75);
  const center = radial(svg, [[0, '#FFFDF4'], [0.72, '#F4EADA'], [1, '#D9C8A4']], 0.45, 0.36, 0.66);
  g.appendChild(el('circle', { cx: 120, cy: 120, r: 116, fill: '#3A2608' }));
  g.appendChild(el('circle', { cx: 120, cy: 120, r: 114, fill: rimOuter }));
  g.appendChild(el('circle', { cx: 120, cy: 120, r: 105, fill: '#3A0B0A' }));
  g.appendChild(el('circle', { cx: 120, cy: 120, r: 103.5, fill: lacquer }));
  // 環帶上的描金回紋與珠點
  const band = el('g', { fill: 'none', stroke: '#E9C46A', 'stroke-width': 1.6, 'stroke-linecap': 'square' });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 360;
    band.appendChild(el('path', { d: 'M-5,-100v-0M-6,-91h8v-6h-5v3', transform: `translate(120 120) rotate(${a})`, opacity: 0.95 }));
    band.appendChild(el('circle', { cx: 0, cy: -95.5, r: 1.8, fill: '#FFE9A8', stroke: 'none', transform: `translate(120 120) rotate(${a + 11.25})` }));
  }
  g.appendChild(band);
  g.appendChild(el('circle', { cx: 120, cy: 120, r: 88, fill: rimInner }));
  g.appendChild(el('circle', { cx: 120, cy: 120, r: 82, fill: center }));
  // 宣紙心內陷的陰影
  g.appendChild(el('circle', { cx: 120, cy: 120, r: 82, fill: radial(svg, [[0.78, '#000', 0], [1, '#3A2608', 0.38]], 0.5, 0.56, 0.52) }));
  svg.appendChild(g);
  const p = plant(emblem);
  p.setAttribute('x', '46'); p.setAttribute('y', '42'); p.setAttribute('width', '148'); p.setAttribute('height', '148');
  svg.appendChild(p);
  const s = seal(emblem, 'solid');
  s.setAttribute('x', '150'); s.setAttribute('y', '150'); s.setAttribute('width', '44'); s.setAttribute('height', '44');
  svg.appendChild(s);
  // 金邊上的鏡面反光
  svg.appendChild(el('path', { d: 'M30,96A92,92 0 0 1 96,30', fill: 'none', stroke: '#FFFFFF', 'stroke-width': 3.2, 'stroke-linecap': 'round', opacity: 0.75 }));
  svg.appendChild(el('path', { d: 'M198,158A88,88 0 0 1 170,196', fill: 'none', stroke: '#FFE9A8', 'stroke-width': 2, 'stroke-linecap': 'round', opacity: 0.5 }));
  // 漆面玻璃高光
  svg.appendChild(el('path', { d: 'M42,104A80,80 0 0 1 198,104A100,74 0 0 0 42,104Z', fill: '#FFFFFF', opacity: 0.18 }));
  return svg;
}
