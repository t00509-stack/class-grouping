import { el, svgRoot } from './svg';
import { ART } from './images';

/** 長條圖：筊杯翻一圈共 24 格，每格 300×300。第 0 格平面朝上，第 12 格凸面朝上 */
export const JB_FRAMES = 24;
const CELL = 300;

/** 筊杯（新月形木塊）。flat＝平面朝上（木色），round＝凸面朝上（紅漆） */
export function jiaobeiPiece(side: 'flat' | 'round'): SVGSVGElement {
  const k = side === 'flat' ? 0 : JB_FRAMES / 2;
  const svg = svgRoot(CELL, 170, { viewBox: `${k * CELL} 65 ${CELL} 170`, class: `jiaobei jiaobei-${side}`, role: 'img', 'aria-label': side === 'flat' ? '平面' : '凸面' });
  svg.appendChild(el('image', { href: ART.jiaobei, width: CELL * JB_FRAMES, height: CELL }));
  return svg;
}

/** 會翻滾的筊杯：外框露出一格，裡面的長條一格一格平移。start 是停下來時的那一格 */
export function jiaobeiSpinner(side: 'flat' | 'round'): { box: HTMLElement; strip: HTMLElement; start: number } {
  const start = side === 'flat' ? 0 : JB_FRAMES / 2;
  const box = document.createElement('div');
  box.className = 'toss-piece';
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', side === 'flat' ? '平面' : '凸面');
  const strip = document.createElement('img');
  strip.src = ART.jiaobei;
  strip.alt = '';
  strip.style.transform = `translateX(${(-start / JB_FRAMES) * 100}%)`;
  box.appendChild(strip);
  return { box, strip, start };
}
