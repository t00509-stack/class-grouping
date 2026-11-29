import type { Emblem } from '../core/types';
import { emblemBadge } from '../art/emblem';
import { cardBack } from '../art/card';
import { play, reducedMotion, wait, EASE_BOUNCE } from './motion';

const STRIPS = 7;

let backUrl = '';
/** 卡背只畫一次，轉成圖片給每一條遮罩共用，避免幾百個 SVG */
function cardBackUrl(): string {
  if (backUrl) return backUrl;
  try {
    const xml = new XMLSerializer().serializeToString(cardBack());
    backUrl = `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}")`;
  } catch {
    backUrl = 'linear-gradient(160deg, #9B2B27, #4A1111)';
  }
  return backUrl;
}

interface Slot { slot: HTMLElement; cover: HTMLElement; strips: HTMLElement[]; front: HTMLElement }

function makeSlot(name: string): Slot {
  const slot = document.createElement('div');
  slot.className = 'finale-slot';
  const front = document.createElement('div');
  front.className = 'finale-name';
  front.textContent = name;
  const cover = document.createElement('div');
  cover.className = 'finale-cover';
  const strips: HTMLElement[] = [];
  for (let k = 0; k < STRIPS; k++) {
    const strip = document.createElement('div');
    strip.className = 'finale-strip';
    strip.style.left = `${(k * 100) / STRIPS}%`;
    strip.style.width = `${100 / STRIPS + 0.6}%`;
    const inner = document.createElement('div');
    inner.className = 'finale-strip-inner';
    inner.style.width = `${STRIPS * 100}%`;
    inner.style.left = `${-k * 100}%`;
    inner.style.backgroundImage = cardBackUrl();
    strip.appendChild(inner);
    cover.appendChild(strip);
    strips.push(strip);
  }
  slot.append(front, cover);
  return { slot, cover, strips, front };
}

/** 揭曉方式一：像毛筆從左到右一筆一筆把牌面擦開 */
async function wipeReveal(s: Slot, ms: number): Promise<void> {
  const step = ms / (STRIPS + 2);
  await Promise.all(s.strips.map((strip, k) => play(strip, [
    { transform: 'translateY(0) scaleY(1)', opacity: 1 },
    { transform: 'translateY(6%) scaleY(1.02)', opacity: 0.85, offset: 0.35 },
    { transform: 'translateY(34%) scaleY(.6)', opacity: 0 },
  ], { duration: step * 3, delay: k * step, easing: 'cubic-bezier(.5,0,.6,1)' })));
}

/** 揭曉方式二：牌面先偷偷掀一角，停一下，再慢慢整張掀起 */
async function liftReveal(s: Slot, ms: number): Promise<void> {
  await play(s.cover, [
    { transform: 'perspective(700px) rotateX(0deg)', opacity: 1 },
    { transform: 'perspective(700px) rotateX(-28deg)', opacity: 1, offset: 0.25 },
    { transform: 'perspective(700px) rotateX(-12deg)', opacity: 1, offset: 0.42 },
    { transform: 'perspective(700px) rotateX(-70deg)', opacity: 1, offset: 0.8 },
    { transform: 'perspective(700px) rotateX(-104deg)', opacity: 0 },
  ], { duration: ms, easing: 'ease-in-out' });
}

/** 名字出現時金光一閃 */
function sparkle(s: Slot): Promise<void> {
  const jobs: Promise<void>[] = [play(s.front, [
    { transform: 'scale(.86)', opacity: 0.4 },
    { transform: 'scale(1.08)', opacity: 1, offset: 0.6 },
    { transform: 'scale(1)', opacity: 1 },
  ], { duration: 520, easing: EASE_BOUNCE })];
  for (let i = 0; i < 8; i++) {
    const dot = document.createElement('span');
    dot.className = 'finale-spark';
    s.slot.appendChild(dot);
    const a = (i / 8) * Math.PI * 2;
    jobs.push(play(dot, [
      { transform: 'translate(-50%, -50%) scale(.4)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * 70}px), calc(-50% + ${Math.sin(a) * 42}px)) scale(1)`, opacity: 0 },
    ], { duration: 700, easing: 'ease-out' }).then(() => dot.remove()));
  }
  return Promise.all(jobs).then(() => undefined);
}

/**
 * 最終揭曉：每隊的第 i 張牌同時揭開（看不出誰最後被揭曉）。
 * 每一輪先讓牌輕輕抖動製造期待，再輪流用「毛筆擦開」或「慢慢掀起」露出名字，最後各隊隊徽登場。
 */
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
    const slots = t.names.map((n) => makeSlot(n));
    for (const s of slots) list.appendChild(s.slot);
    col.append(badge, title, list);
    board.appendChild(col);
    return { col, badge, slots };
  });
  if (reducedMotion()) {
    for (const c of cols) for (const s of c.slots) s.cover.remove();
    return;
  }
  for (const c of cols) c.badge.style.opacity = '0';
  const maxLen = Math.max(0, ...cols.map((c) => c.slots.length));
  for (let i = 0; i < maxLen; i++) {
    const row = cols.map((c) => c.slots[i]).filter((s): s is Slot => !!s);
    // 抖一抖，製造期待
    await Promise.all(row.map((s) => play(s.cover, [
      { transform: 'rotate(0deg)' }, { transform: 'rotate(-2.2deg)' }, { transform: 'rotate(2deg)' },
      { transform: 'rotate(-1.2deg)' }, { transform: 'rotate(0deg)' },
    ], { duration: 460, easing: 'ease-in-out' })));
    const reveal = i % 2 === 0 ? wipeReveal : liftReveal;
    await Promise.all(row.map((s) => reveal(s, 1300).then(() => { s.cover.style.visibility = 'hidden'; return sparkle(s); })));
    await wait(220);
  }
  await Promise.all(cols.map((c, i) => play(c.badge, [
    { transform: 'scale(0.3) rotate(-30deg)', opacity: 0 },
    { transform: 'scale(1.12) rotate(4deg)', opacity: 1, offset: 0.7 },
    { transform: 'scale(1) rotate(0deg)', opacity: 1 },
  ], { duration: 900, delay: i * 120, easing: EASE_BOUNCE })));
}
