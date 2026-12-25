import { play, reducedMotion } from './motion';
import { el, svgRoot, linear, radial } from '../art/svg';

/** 八瓣蓮花光陣（金線） */
export function mandala(): SVGSVGElement {
  const s = svgRoot(400, 400, { viewBox: '-200 -200 400 400', class: 'mandala', 'aria-hidden': 'true' });
  const g = el('g', { fill: 'none', stroke: '#FFE08A', 'stroke-width': 2 });
  for (const r of [192, 178, 118, 52]) g.appendChild(el('circle', { r, 'stroke-width': r === 178 ? 1 : 2.4 }));
  for (let i = 0; i < 16; i++) {
    const rot = `rotate(${i * 22.5})`;
    if (i % 2 === 0) g.appendChild(el('path', { d: 'M0,-52C34,-78 30,-104 0,-118C-30,-104 -34,-78 0,-52Z', transform: rot }));
    g.appendChild(el('path', { d: 'M0,-118C22,-138 20,-160 0,-178C-20,-160 -22,-138 0,-118Z', transform: rot, 'stroke-width': 1.4 }));
    g.appendChild(el('circle', { cy: -185, r: 3, fill: '#FFE08A', stroke: 'none', transform: `rotate(${i * 22.5 + 11.25})` }));
  }
  s.appendChild(g);
  return s;
}

function star(): SVGSVGElement {
  const s = svgRoot(40, 40, { viewBox: '-20 -20 40 40', class: 'fx-star' });
  s.appendChild(el('path', { d: 'M0,-19C1.6,-4 4,-1.6 19,0C4,1.6 1.6,4 0,19C-1.6,4 -4,1.6 -19,0C-4,-1.6 -1.6,-4 0,-19Z', fill: radial(s, [[0, '#FFFFFF'], [0.4, '#FFF0B0'], [1, '#FFC64A']]) }));
  return s;
}

/**
 * 在元件上放一次光效：地上的蓮花光陣展開、一道光柱升起、星星往外飛。
 * 播完自動移除；只動 transform／opacity。host 需要是定位元素。
 */
export async function burst(host: HTMLElement, opts: { pillar?: boolean; stars?: number } = {}): Promise<void> {
  if (reducedMotion()) return;
  const box = document.createElement('div');
  box.className = 'fx-burst';
  host.appendChild(box);
  const jobs: Promise<void>[] = [];
  const ring = document.createElement('div');
  ring.className = 'fx-ring';
  ring.appendChild(mandala());
  box.appendChild(ring);
  jobs.push(play(ring, [
    { transform: 'rotateX(64deg) rotate(0deg) scale(.2)', opacity: 0 },
    { transform: 'rotateX(64deg) rotate(50deg) scale(1)', opacity: 1, offset: 0.35 },
    { transform: 'rotateX(64deg) rotate(120deg) scale(1.15)', opacity: 0 },
  ], { duration: 1500, easing: 'cubic-bezier(.2,.7,.3,1)' }));
  if (opts.pillar !== false) {
    const p = svgRoot(100, 300, { class: 'fx-pillar', preserveAspectRatio: 'none' });
    p.appendChild(el('rect', { width: 100, height: 300, fill: linear(p, [[0, '#FFE9A0', 0], [0.5, '#FFF4C8', 0.75], [1, '#FFE9A0', 0]], 0, 0, 1, 0) }));
    box.appendChild(p);
    jobs.push(play(p, [
      { transform: 'scale(.3, 0)', opacity: 0 },
      { transform: 'scale(1, 1)', opacity: 0.9, offset: 0.3 },
      { transform: 'scale(.1, 1.1)', opacity: 0 },
    ], { duration: 1200, easing: 'ease-out' }));
  }
  const n = opts.stars ?? 12;
  for (let i = 0; i < n; i++) {
    const s = star();
    box.appendChild(s);
    const a = (i / n) * Math.PI * 2 + (i % 3) * 0.2, d = 42 + (i % 4) * 14;
    const x = Math.cos(a) * d, y = Math.sin(a) * d * 0.8 - 14;
    jobs.push(play(s, [
      { transform: 'translate(-50%, -50%) scale(0) rotate(0deg)', opacity: 1 },
      { transform: `translate(calc(-50% + ${(x * 1.6).toFixed(1)}px), calc(-50% + ${(y * 1.6).toFixed(1)}px)) scale(1) rotate(90deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(calc(-50% + ${(x * 2.1).toFixed(1)}px), calc(-50% + ${(y * 1.9 + 22).toFixed(1)}px)) scale(0) rotate(180deg)`, opacity: 0 },
    ], { duration: 1000 + (i % 5) * 90, easing: 'cubic-bezier(.15,.7,.4,1)' }));
  }
  await Promise.all(jobs);
  box.remove();
}
