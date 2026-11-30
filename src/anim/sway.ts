import { reducedMotion } from './motion';

/** 竹葉、蘭葉、松針隨風微擺；回傳停止函式 */
export function swayLeaves(svg: SVGSVGElement): () => void {
  if (reducedMotion()) return () => {};
  const parts = svg.querySelectorAll<SVGElement>('[data-part="leaf"], [data-part="needles"], [data-part="flower"]');
  const anims: Animation[] = [];
  parts.forEach((p, i) => {
    if (typeof p.animate !== 'function') return;
    if (!p.style.transformOrigin) p.style.transformBox = 'fill-box';
    const amp = 1.2 + (i % 3) * 0.6;
    anims.push(p.animate(
      [{ transform: `rotate(${-amp}deg)` }, { transform: `rotate(${amp}deg)` }],
      { duration: 2600 + (i % 5) * 380, delay: -(i * 337) % 2600, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' },
    ));
  });
  return () => anims.forEach((a) => a.cancel());
}
