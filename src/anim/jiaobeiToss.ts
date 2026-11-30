import type { Toss } from '../core/jiaobei';
import { jiaobeiPiece } from '../art/jiaobeiArt';
import { seal } from '../art/seal';
import { play, reducedMotion, wait } from './motion';

const FACES: Record<Toss, ['flat' | 'round', 'flat' | 'round']> = {
  聖筊: ['flat', 'round'],
  笑筊: ['flat', 'flat'],
  陰筊: ['round', 'round'],
};

/** 依序為每位競爭者拋筊：筊杯拋起、翻轉、落地，最後顯示聖筊／笑筊／陰筊 */
export async function tossJiaobei(stage: HTMLElement, tosses: Record<string, Toss>, labels: Record<string, string>): Promise<void> {
  const row = document.createElement('div');
  row.className = 'toss-row';
  stage.appendChild(row);
  // 鍵是隊伍編號：Firebase 可能把它讀成有空洞的陣列，略過空的位置
  const keys = Object.keys(tosses).filter((k) => tosses[k] && FACES[tosses[k]]);
  // 聖筊放在最後揭曉，製造懸念
  keys.sort((a, b) => (tosses[a] === '聖筊' ? 1 : 0) - (tosses[b] === '聖筊' ? 1 : 0));
  for (const k of keys) {
    const t = tosses[k];
    const cell = document.createElement('div');
    cell.className = `toss-cell toss-${t}`;
    const name = document.createElement('div');
    name.className = 'toss-label';
    name.textContent = labels[k] ?? k;
    const pair = document.createElement('div');
    pair.className = 'toss-pair';
    const pieces = FACES[t].map((side, i) => {
      const p = jiaobeiPiece(side);
      p.classList.add('toss-piece');
      if (i === 1) p.style.transform = 'scaleX(-1)';
      pair.appendChild(p);
      return p;
    });
    const result = document.createElement('div');
    result.className = 'toss-result';
    const s = seal(t, t === '聖筊' ? 'solid' : 'outline');
    result.appendChild(s);
    cell.append(name, pair, result);
    row.appendChild(cell);
    if (reducedMotion()) continue;
    result.style.opacity = '0';
    await Promise.all(pieces.map((p, i) => {
      const dir = i === 0 ? -1 : 1;
      const flips = 3 + i;
      const base = i === 1 ? ' scaleX(-1)' : '';
      return play(p, [
        { transform: `translate(0, 0) rotateX(0deg) rotate(0deg)${base}`, opacity: 1 },
        { transform: `translate(${dir * 20}px, -220px) rotateX(${flips * 180}deg) rotate(${dir * 120}deg)${base}`, opacity: 1, offset: 0.45 },
        { transform: `translate(${dir * 34}px, 0) rotateX(${flips * 360}deg) rotate(${dir * 200}deg)${base}`, opacity: 1, offset: 0.82 },
        { transform: `translate(${dir * 30}px, -14px) rotateX(${flips * 360}deg) rotate(${dir * 196}deg)${base}`, opacity: 1, offset: 0.9 },
        { transform: `translate(${dir * 30}px, 0) rotateX(${flips * 360}deg) rotate(${dir * 192}deg)${base}`, opacity: 1 },
      ], { duration: 1500, easing: 'cubic-bezier(.3,.1,.4,1)' });
    }));
    await play(result, [
      { transform: 'scale(2) rotate(-12deg)', opacity: 0 },
      { transform: 'scale(0.92) rotate(-4deg)', opacity: 1, offset: 0.7 },
      { transform: 'scale(1) rotate(-4deg)', opacity: 1 },
    ], { duration: 420, easing: 'ease-out' });
    await wait(500);
  }
}
