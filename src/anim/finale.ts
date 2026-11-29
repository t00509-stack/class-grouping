import type { Emblem } from '../core/types';
import { emblemBadge } from '../art/emblem';
import { cardBack } from '../art/card';
import { play, reducedMotion, wait, EASE_BOUNCE } from './motion';
import { flipCard } from './cardFlip';

/** 最終揭曉：卡牌依序翻開露出名字，最後各隊花卉綻放 */
export async function finale(stage: HTMLElement, teams: { emblem: Emblem; names: string[] }[]): Promise<void> {
  const board = document.createElement('div');
  board.className = 'finale-board';
  stage.appendChild(board);
  const cols = teams.map((t) => {
    const col = document.createElement('section');
    col.className = `finale-team team-${t.emblem}`;
    const badge = emblemBadge(t.emblem);
    badge.classList.add('finale-badge');
    const title = document.createElement('h3');
    title.textContent = `${t.emblem}隊`;
    const list = document.createElement('div');
    list.className = 'finale-cards';
    const slots = t.names.map((n) => {
      const slot = document.createElement('div');
      slot.className = 'finale-slot';
      const back = cardBack();
      back.classList.add('finale-back');
      back.setAttribute('preserveAspectRatio', 'xMidYMid slice');
      const front = document.createElement('div');
      front.className = 'finale-name';
      front.textContent = n;
      slot.append(front, back);
      list.appendChild(slot);
      return { slot, back, front };
    });
    col.append(badge, title, list);
    board.appendChild(col);
    return { col, badge, slots };
  });
  if (reducedMotion()) {
    for (const c of cols) for (const s of c.slots) { s.back.style.opacity = '0'; s.front.style.opacity = '1'; }
    return;
  }
  for (const c of cols) { c.badge.style.opacity = '0'; for (const s of c.slots) s.front.style.opacity = '0'; }
  // 逐「輪」翻牌：每隊同時翻第 i 張，避免看出誰最後被揭曉
  const maxLen = Math.max(0, ...cols.map((c) => c.slots.length));
  for (let i = 0; i < maxLen; i++) {
    await Promise.all(cols.map((c) => (c.slots[i] ? flipCard(c.slots[i].front, c.slots[i].back, 600) : Promise.resolve())));
    await wait(120);
  }
  await Promise.all(cols.map((c, i) => play(c.badge, [
    { transform: 'scale(0.3) rotate(-30deg)', opacity: 0 },
    { transform: 'scale(1.12) rotate(4deg)', opacity: 1, offset: 0.7 },
    { transform: 'scale(1) rotate(0deg)', opacity: 1 },
  ], { duration: 900, delay: i * 120, easing: EASE_BOUNCE })));
}
