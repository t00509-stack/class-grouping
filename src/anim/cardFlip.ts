import { play, reducedMotion, EASE_OUT } from './motion';

/**
 * 立體翻牌：back（卡背）轉到 90° 消失，front（卡面）從 -90° 轉正，中段抬起帶出景深。
 * 兩者需疊在同一位置，父層應有 perspective。
 */
export async function flipCard(front: Element, back: Element, ms = 700): Promise<void> {
  const f = front as HTMLElement, b = back as HTMLElement;
  if (reducedMotion()) { f.style.opacity = '1'; f.style.transform = 'none'; b.style.opacity = '0'; return; }
  const half = ms / 2;
  await play(back, [
    { transform: 'rotateY(0deg) translateZ(0) scale(1)', opacity: 1 },
    { transform: 'rotateY(89deg) translateZ(40px) scale(1.06)', opacity: 1, offset: 0.98 },
    { transform: 'rotateY(90deg) translateZ(40px) scale(1.06)', opacity: 0 },
  ], { duration: half, easing: 'cubic-bezier(.5,0,.9,.6)' });
  b.style.opacity = '0';
  f.style.opacity = '1';
  await play(front, [
    { transform: 'rotateY(-90deg) translateZ(40px) scale(1.06)', opacity: 1 },
    { transform: 'rotateY(8deg) translateZ(10px) scale(1.02)', opacity: 1, offset: 0.7 },
    { transform: 'rotateY(0deg) translateZ(0) scale(1)', opacity: 1 },
  ], { duration: half * 1.3, easing: EASE_OUT });
}
