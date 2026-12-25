import type { Toss } from '../core/jiaobei';
import type { Emblem } from '../core/types';
import { jiaobeiSpinner, JB_FRAMES } from '../art/jiaobeiArt';
import { mascot, setMood } from '../art/mascot';
import { burst } from './fx';
import { seal } from '../art/seal';
import { play, reducedMotion, wait } from './motion';

const FACES: Record<Toss, ['flat' | 'round', 'flat' | 'round']> = {
  聖筊: ['flat', 'round'],
  笑筊: ['flat', 'flat'],
  陰筊: ['round', 'round'],
};

/** 一格一格換圖的關鍵影格：從 start 往回翻 loops 圈，停在 start */
function spinFrames(start: number, loops: number): Keyframe[] {
  const n = loops * JB_FRAMES;
  return Array.from({ length: n + 1 }, (_, i) => ({
    transform: `translateX(${(-((start + n - i) % JB_FRAMES) / JB_FRAMES) * 100}%)`, offset: i / n, easing: 'steps(1, end)',
  }));
}

/** 依序為每位競爭者拋筊：筊杯拋起、翻轉、落地，最後顯示聖筊／笑筊／陰筊 */
export async function tossJiaobei(stage: HTMLElement, tosses: Record<string, Toss>, labels: Record<string, string>, emblems: Record<string, Emblem> = {}): Promise<void> {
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
    const pieces = FACES[t].map((side) => {
      const p = jiaobeiSpinner(side);
      pair.appendChild(p.box);
      return p;
    });
    const pet = emblems[k] ? mascot(emblems[k]) : null;
    const result = document.createElement('div');
    result.className = 'toss-result';
    const s = seal(t, t === '聖筊' ? 'solid' : 'outline');
    result.appendChild(s);
    cell.append(...(pet ? [pet] : []), name, pair, result);
    row.appendChild(cell);
    if (reducedMotion()) continue;
    result.style.opacity = '0';
    await Promise.all(pieces.map(({ box, strip, start }, i) => {
      const dir = i === 0 ? -1 : 1;
      const ms = 1500 + i * 120;
      // 落地彈兩下，翻滾在第一次落地時停住
      return Promise.all([
        play(box, [
          { transform: 'translate(0, 0) rotate(0deg)', easing: 'cubic-bezier(.2,.7,.5,1)' },
          { transform: `translate(${dir * 12}%, -190%) rotate(${dir * 24}deg)`, offset: 0.4, easing: 'cubic-bezier(.5,0,.8,.4)' },
          { transform: `translate(${dir * 14}%, 0) rotate(${dir * 6}deg)`, offset: 0.76, easing: 'ease-out' },
          { transform: `translate(${dir * 14}%, -16%) rotate(${dir * 9}deg)`, offset: 0.86, easing: 'ease-in' },
          { transform: `translate(${dir * 14}%, 0) rotate(${dir * 7}deg)`, offset: 1 },
        ], { duration: ms }),
        play(strip, spinFrames(start, 2 + i), { duration: ms * 0.76 }),
      ]);
    }));
    await play(result, [
      { transform: 'scale(2) rotate(-12deg)', opacity: 0 },
      { transform: 'scale(0.92) rotate(-4deg)', opacity: 1, offset: 0.7 },
      { transform: 'scale(1) rotate(-4deg)', opacity: 1 },
    ], { duration: 420, easing: 'ease-out' });
    if (t === '聖筊') {
      if (pet) setMood(pet, 'cheer');
      cell.classList.add('winner');
      void burst(result);
    }
    await wait(500);
  }
}
