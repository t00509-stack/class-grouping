import { el, svgRoot, radial, filter } from './svg';
import { C } from './palette';
import type { Rng } from '../core/types';

/** 宣紙背景：纖維紋理、淡墨暈邊、幾抹遠山似的淡墨 */
export function paperBackground(w: number, h: number, rng: Rng): SVGSVGElement {
  const svg = svgRoot(w, h, { preserveAspectRatio: 'xMidYMid slice', class: 'paper-bg', 'aria-hidden': 'true' });
  svg.appendChild(el('rect', { width: w, height: h, fill: C.paper }));
  const fibers = filter(svg, [
    el('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.012 0.09', numOctaves: 3, seed: Math.floor(rng() * 999), result: 't' }),
    el('feColorMatrix', { in: 't', type: 'matrix', values: '0 0 0 0 0.42  0 0 0 0 0.36  0 0 0 0 0.27  0 0 0 0.55 -0.12' }),
  ], { x: 0, y: 0, width: '100%', height: '100%' });
  svg.appendChild(el('rect', { width: w, height: h, filter: fibers, opacity: 0.32 }));
  const grain = filter(svg, [
    el('feTurbulence', { type: 'fractalNoise', baseFrequency: 0.75, numOctaves: 1, seed: Math.floor(rng() * 999), result: 'g' }),
    el('feColorMatrix', { in: 'g', type: 'matrix', values: '0 0 0 0 0.3  0 0 0 0 0.25  0 0 0 0 0.2  0 0 0 0.35 -0.1' }),
  ], { x: 0, y: 0, width: '100%', height: '100%' });
  svg.appendChild(el('rect', { width: w, height: h, filter: grain, opacity: 0.35 }));
  // 淡墨遠山
  const wash = filter(svg, [el('feGaussianBlur', { stdDeviation: Math.max(w, h) * 0.012 })], { x: '-10%', y: '-10%', width: '120%', height: '120%' });
  const hills = el('g', { filter: wash, opacity: 0.12 });
  for (let i = 0; i < 3; i++) {
    const y0 = h * (0.72 + i * 0.07);
    let d = `M0,${h}L0,${y0}`;
    const steps = 6;
    for (let s = 1; s <= steps; s++) {
      const x = (w / steps) * s;
      const peak = y0 - h * (0.05 + rng() * 0.12);
      d += `Q${x - w / steps / 2},${peak} ${x},${y0 - rng() * h * 0.03}`;
    }
    d += `L${w},${h}Z`;
    hills.appendChild(el('path', { d, fill: C.ink, opacity: 0.5 + i * 0.25 }));
  }
  svg.appendChild(hills);
  // 暈邊
  svg.appendChild(el('rect', { width: w, height: h, fill: radial(svg, [[0.55, C.paper, 0], [1, C.inkLight, 0.38]], 0.5, 0.5, 0.75) }));
  return svg;
}
