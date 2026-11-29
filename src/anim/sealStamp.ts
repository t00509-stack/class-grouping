import { play, reducedMotion } from './motion';

/** 朱印由上方壓下、微晃、印泥擴散 */
export async function stampSeal(target: Element, seal: SVGSVGElement, ms = 450): Promise<void> {
  const host = target as HTMLElement;
  if (host.style && !host.style.position) host.style.position = 'relative';
  const wrap = document.createElement('div');
  wrap.className = 'stamp';
  Object.assign(wrap.style, { position: 'absolute', right: '8%', bottom: '8%', width: '34%', aspectRatio: '1', pointerEvents: 'none' });
  seal.style.width = '100%';
  seal.style.height = '100%';
  wrap.appendChild(seal);
  host.appendChild(wrap);
  const rot = -8 + Math.random() * 6;
  if (reducedMotion()) { wrap.style.transform = `rotate(${rot}deg)`; return; }
  const ring = document.createElement('div');
  Object.assign(ring.style, { position: 'absolute', inset: '-10%', borderRadius: '18%', background: 'radial-gradient(circle, rgba(163,45,45,.35), rgba(163,45,45,0) 70%)', opacity: '0' });
  wrap.prepend(ring);
  await play(wrap, [
    { transform: `translateY(-60%) rotate(${rot - 10}deg) scale(2.2)`, opacity: 0 },
    { transform: `translateY(0) rotate(${rot}deg) scale(0.9)`, opacity: 1, offset: 0.6 },
    { transform: `translateY(0) rotate(${rot + 1.5}deg) scale(1.04)`, opacity: 1, offset: 0.8 },
    { transform: `translateY(0) rotate(${rot}deg) scale(1)`, opacity: 1 },
  ], { duration: ms, easing: 'cubic-bezier(.5,0,.6,1)' });
  void play(ring, [{ transform: 'scale(0.6)', opacity: 0.9 }, { transform: 'scale(1.5)', opacity: 0 }], { duration: 500, easing: 'ease-out' });
}
