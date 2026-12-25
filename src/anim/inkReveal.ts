import { play, reducedMotion, EASE_OUT } from './motion';

/** 進場：墨色由中心暈開（圓形遮罩擴張），同時由淡轉濃 */
export async function inkReveal(el: Element, ms = 1800): Promise<void> {
  const h = el as HTMLElement;
  if (reducedMotion()) { h.style.opacity = '1'; h.style.clipPath = 'none'; return; }
  await play(el, [
    { clipPath: 'circle(0% at 50% 55%)', opacity: 0, transform: 'scale(1.04)' },
    { clipPath: 'circle(35% at 50% 52%)', opacity: 0.7, transform: 'scale(1.02)', offset: 0.45 },
    { clipPath: 'circle(150% at 50% 50%)', opacity: 1, transform: 'scale(1)' },
  ], { duration: ms, easing: EASE_OUT });
  h.style.clipPath = 'none';
}
