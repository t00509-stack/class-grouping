import type { Emblem } from '../core/types';
import { el, svgRoot } from './svg';
import { C } from './palette';
import { plum } from './plum';
import { orchid } from './orchid';
import { bamboo } from './bamboo';
import { chrysanthemum } from './chrysanthemum';
import { pine } from './pine';
import { lotus } from './lotus';
import { BADGE } from './images';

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

/** 隊徽：金框琺瑯圓牌，中間是該隊植物的淺浮雕，外環是各隊的顏色 */
export function emblemBadge(emblem: Emblem): SVGSVGElement {
  const svg = svgRoot(240, 240, { class: `emblem-badge emblem-${emblem}`, role: 'img', 'aria-label': `${emblem}隊` });
  svg.appendChild(el('image', { href: BADGE[emblem], width: 240, height: 240 }));
  return svg;
}
