import type { Emblem } from '../core/types';
import { reducedMotion } from './motion';
import { SVG_NS } from '../art/svg';

/** 各隊的小腳印顏色 */
const PAW: Record<Emblem, string> = { 兔: '#F29BB8', 貓: '#B79AD6', 狗: '#7DB4DC', 狐: '#F0A264', 鴨: '#F3CC57', 熊: '#86BE8E' };

function petalEl(emblem: Emblem): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '-13 -13 26 26');
  svg.setAttribute('class', 'petal');
  svg.setAttribute('aria-hidden', 'true');
  const g = document.createElementNS(SVG_NS, 'g');
  g.setAttribute('fill', PAW[emblem]);
  g.setAttribute('stroke', '#FFFFFF');
  g.setAttribute('stroke-width', '1.2');
  for (const [cx, cy, rx, ry] of [[0, 4, 6.4, 5.2], [-8, -2.5, 2.7, 3.4], [-3.2, -7.5, 2.8, 3.6], [3.2, -7.5, 2.8, 3.6], [8, -2.5, 2.7, 3.4]]) {
    const e = document.createElementNS(SVG_NS, 'ellipse');
    Object.entries({ cx, cy, rx, ry }).forEach(([k, v]) => e.setAttribute(k, String(v)));
    g.appendChild(e);
  }
  svg.appendChild(g);
  Object.assign(svg.style, {
    position: 'absolute', left: '0', top: '0', width: '26px', height: '28px', pointerEvents: 'none',
    willChange: 'transform, opacity', opacity: '0',
  });
  return svg;
}

/**
 * 小腳印緩緩飄落（幅度小、數量有上限）。回傳停止函式。
 * 每個腳印只動 transform／opacity，交給合成器處理，平板也順。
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
