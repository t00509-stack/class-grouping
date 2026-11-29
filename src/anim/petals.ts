import type { Emblem } from '../core/types';
import { reducedMotion } from './motion';
import { SVG_NS } from '../art/svg';
import { petalPath } from '../art/brush';

const PETAL_STYLE: Record<Emblem, { fill: string; stroke: string; len: number; wid: number; notch: number }> = {
  梅: { fill: '#F2C9C4', stroke: '#C95F63', len: 12, wid: 12, notch: 1.6 },
  蘭: { fill: '#E6E1C8', stroke: '#8DA07A', len: 16, wid: 6, notch: 0 },
  竹: { fill: '#6F9675', stroke: '#2F4A36', len: 20, wid: 5, notch: 0 },
  菊: { fill: '#E9BC4E', stroke: '#B9771F', len: 14, wid: 4, notch: 0 },
  松: { fill: '#5D7F69', stroke: '#2F4A3A', len: 16, wid: 2, notch: 0 },
  荷: { fill: '#F3BFC6', stroke: '#D86A80', len: 16, wid: 12, notch: 0 },
};

function petalEl(emblem: Emblem): SVGSVGElement {
  const s = PETAL_STYLE[emblem];
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '-12 -24 24 26');
  svg.setAttribute('class', 'petal');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(SVG_NS, 'path');
  p.setAttribute('d', petalPath(s.len, s.wid, s.notch));
  p.setAttribute('fill', s.fill);
  p.setAttribute('stroke', s.stroke);
  p.setAttribute('stroke-width', '0.6');
  svg.appendChild(p);
  Object.assign(svg.style, {
    position: 'absolute', left: '0', top: '0', width: '26px', height: '28px', pointerEvents: 'none',
    willChange: 'transform, opacity', opacity: '0',
  });
  return svg;
}

/**
 * 花瓣緩緩飄落（幅度小、數量有上限）。回傳停止函式。
 * 每片花瓣只動 transform／opacity，交給合成器處理，平板也順。
 */
export function startPetals(container: HTMLElement, emblems: Emblem[], max = 24): () => void {
  if (reducedMotion() || emblems.length === 0) return () => {};
  const live = new Set<Element>();
  let stopped = false;
  const spawn = () => {
    if (stopped || live.size >= max) return;
    const emblem = emblems[Math.floor(Math.random() * emblems.length)];
    const el = petalEl(emblem);
    const w = container.clientWidth || window.innerWidth || 1280;
    const h = container.clientHeight || window.innerHeight || 720;
    const x0 = Math.random() * w;
    const drift = (Math.random() - 0.3) * w * 0.25;
    const dur = 9000 + Math.random() * 7000;
    const r0 = Math.random() * 360;
    const spin = (Math.random() - 0.5) * 540;
    const s = 0.6 + Math.random() * 0.7;
    container.appendChild(el);
    live.add(el);
    const a = el.animate([
      { transform: `translate(${x0}px, -40px) rotate(${r0}deg) scale(${s})`, opacity: 0 },
      { transform: `translate(${x0 + drift * 0.3 + 30}px, ${h * 0.25}px) rotate(${r0 + spin * 0.3}deg) rotateX(50deg) scale(${s})`, opacity: 0.9, offset: 0.25 },
      { transform: `translate(${x0 + drift * 0.6 - 30}px, ${h * 0.6}px) rotate(${r0 + spin * 0.65}deg) rotateX(-40deg) scale(${s})`, opacity: 0.85, offset: 0.6 },
      { transform: `translate(${x0 + drift}px, ${h + 40}px) rotate(${r0 + spin}deg) scale(${s})`, opacity: 0 },
    ], { duration: dur, easing: 'linear', fill: 'forwards' });
    const cleanup = () => { live.delete(el); el.remove(); };
    (a.finished ?? Promise.resolve()).then(cleanup, cleanup);
  };
  const timer = setInterval(spawn, 650);
  spawn();
  return () => {
    stopped = true;
    clearInterval(timer);
    for (const el of live) el.remove();
    live.clear();
  };
}
