import { teamName, type Emblem } from '../core/types';
import { el, svgRoot, uid, defs } from './svg';
import { BADGE, MASCOT } from './images';
import { PET, petDelay, type Mood } from './mascot';

/** 隊徽：鎏金腳印圓框，動物站在框裡，會動、跳起來時耳朵會超出框外 */
export function emblemBadge(emblem: Emblem, mood: Mood = 'idle'): SVGSVGElement {
  const svg = svgRoot(240, 240, { class: `emblem-badge emblem-${emblem} mascot-${mood}`, role: 'img', 'aria-label': teamName(emblem) });
  const ring = () => el('image', { href: BADGE[emblem], width: 240, height: 240 });
  svg.appendChild(ring());
  const w = 178, h = (w * PET.h) / PET.w;
  // 尺寸寫在 style：各頁的「… svg { width }」規則也會套到內層 svg，會把動物縮沒或露出整條連續圖
  svg.appendChild(el('svg', { style: `width:${w}px;height:${h}px;filter:none;overflow:hidden`, x: 120 - w / 2, y: 214 - h, width: w, height: h, viewBox: `0 0 ${PET.w} ${PET.h}` }, [
    el('image', { class: 'pet-strip', href: MASCOT[emblem], width: PET.w * PET.frames, height: PET.h * 2, style: `animation-delay:${petDelay()}` }),
  ]));
  // 圓框的下緣再疊一次，動物看起來是站在框裡面
  const id = uid('front');
  defs(svg).appendChild(el('clipPath', { id }, [el('path', { d: 'M0,240V150H34A92,92 0 0 0 206,150H240V240Z' })]));
  svg.appendChild(el('g', { 'clip-path': `url(#${id})` }, [ring()]));
  return svg;
}
