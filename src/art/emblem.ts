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

/** 隊徽：金邊漆盤＋宣紙心＋花卉＋朱印，以多層漸層做出浮雕立體感 */
export function emblemBadge(emblem: Emblem): SVGSVGElement {
  const svg = svgRoot(240, 240, { class: `emblem-badge emblem-${emblem}`, role: 'img', 'aria-label': `${emblem}隊` });
  const shadow = softShadow(svg, 6, 6, 0.4);
  const g = el('g', { filter: shadow });
  const rimOuter = linear(svg, [[0, C.goldLight], [0.45, C.gold], [0.55, '#9C7A2E'], [1, '#E8CD86']], 0, 0, 0.3, 1);
  const rimInner = linear(svg, [[0, '#8A6A25'], [0.5, C.gold], [1, C.goldLight]], 0, 0, 0.3, 1);
  const lacquer = radial(svg, [[0, '#9A2A26'], [0.8, C.lacquer], [1, '#4E1212']], 0.45, 0.35, 0.7);
  const center = radial(svg, [[0, '#FBF7EC'], [0.8, C.paper], [1, C.paperDeep]], 0.45, 0.38, 0.65);
  g.appendChild(el('circle', { cx: 120, cy: 120, r: 112, fill: rimOuter }));
  g.appendChild(el('circle', { cx: 120, cy: 120, r: 104, fill: lacquer }));
  // 回紋點綴
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    g.appendChild(el('rect', { x: 120 + Math.cos(a) * 96 - 2.5, y: 120 + Math.sin(a) * 96 - 2.5, width: 5, height: 5, fill: C.gold, opacity: 0.85, transform: `rotate(${(a * 180) / Math.PI + 45} ${120 + Math.cos(a) * 96} ${120 + Math.sin(a) * 96})` }));
  }
  g.appendChild(el('circle', { cx: 120, cy: 120, r: 88, fill: rimInner }));
  g.appendChild(el('circle', { cx: 120, cy: 120, r: 84, fill: center }));
  svg.appendChild(g);
  const p = plant(emblem);
  p.setAttribute('x', '44'); p.setAttribute('y', '40'); p.setAttribute('width', '152'); p.setAttribute('height', '152');
  svg.appendChild(p);
  const s = seal(emblem, 'solid');
  s.setAttribute('x', '150'); s.setAttribute('y', '150'); s.setAttribute('width', '46'); s.setAttribute('height', '46');
  svg.appendChild(s);
  // 上方高光弧，增加漆面光澤
  svg.appendChild(el('path', { d: 'M40,92A84,84 0 0 1 200,92A96,70 0 0 0 40,92Z', fill: '#FFFFFF', opacity: 0.16 }));
  return svg;
}
