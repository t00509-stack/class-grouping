import type { Emblem } from '../core/types';
import { MASCOT } from './images';

/** 每隊的吉祥物（六隊各一種動物，松配鹿取「松鹿長青」） */
export const MASCOT_NAME: Record<Emblem, string> = { 梅: '玉兔', 蘭: '孔雀', 竹: '青龍', 菊: '小狐狸', 松: '小鹿', 荷: '小鴨' };

/**
 * 會動的吉祥物：圖是「上排站著、下排開心」各 14 格的長條，
 * 外框只露出一格，用 CSS 一格一格平移（只動 transform）。
 */
export function mascot(emblem: Emblem, mood: 'idle' | 'cheer' = 'idle'): HTMLElement {
  const box = document.createElement('div');
  box.className = `mascot mascot-${mood}`;
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', `${emblem}隊的${MASCOT_NAME[emblem]}`);
  const strip = document.createElement('img');
  strip.src = MASCOT[emblem];
  strip.alt = '';
  strip.draggable = false;
  // 每隻的節拍錯開一點，不會全部同時動
  strip.style.animationDelay = `${-Math.random() * 2}s`;
  box.appendChild(strip);
  return box;
}

/** 換心情：站著 ↔ 開心跳 */
export function setMood(box: Element, mood: 'idle' | 'cheer'): void {
  box.classList.toggle('mascot-idle', mood === 'idle');
  box.classList.toggle('mascot-cheer', mood === 'cheer');
}
