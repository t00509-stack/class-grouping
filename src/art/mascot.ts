import { teamName, type Emblem } from '../core/types';
import { MASCOT } from './images';

/** 長條圖的規格：14 格，每格 240×312；上排站著、下排開心 */
export const PET = { frames: 14, w: 240, h: 312 };
export type Mood = 'idle' | 'cheer';

/** 每隻的節拍錯開一點，不會全部同時動 */
export const petDelay = (): string => `${-Math.random() * 2}s`;

/**
 * 會動的動物：外框只露出一格，用 CSS 一格一格平移長條圖（只動 transform）。
 */
export function mascot(emblem: Emblem, mood: Mood = 'idle'): HTMLElement {
  const box = document.createElement('div');
  box.className = `mascot mascot-${mood}`;
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', teamName(emblem));
  const strip = document.createElement('img');
  strip.src = MASCOT[emblem];
  strip.alt = '';
  strip.draggable = false;
  strip.style.animationDelay = petDelay();
  box.appendChild(strip);
  return box;
}

/** 換心情：站著 ↔ 開心跳（動物本身或徽章都可以） */
export function setMood(box: Element, mood: Mood): void {
  box.classList.toggle('mascot-idle', mood === 'idle');
  box.classList.toggle('mascot-cheer', mood === 'cheer');
}
