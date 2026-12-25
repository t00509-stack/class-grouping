export function reducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** 執行一段 Web Animation，結束時 resolve；fill: forwards 保留結束狀態 */
export function play(el: Element, keyframes: Keyframe[], opts: KeyframeAnimationOptions): Promise<void> {
  if (reducedMotion() || typeof el.animate !== 'function') return Promise.resolve();
  const a = el.animate(keyframes, { fill: 'forwards', ...opts });
  const done = a.finished ?? new Promise<unknown>((r) => { a.onfinish = r; });
  return done.then(() => undefined, () => undefined);
}

export const wait = (ms: number) => (reducedMotion() ? Promise.resolve() : new Promise<void>((r) => setTimeout(r, ms)));

export const EASE_OUT = 'cubic-bezier(.2,.8,.2,1)';
export const EASE_BOUNCE = 'cubic-bezier(.34,1.56,.64,1)';

export function setStyle(el: HTMLElement | SVGElement, style: Partial<CSSStyleDeclaration>): void {
  Object.assign(el.style, style);
}
