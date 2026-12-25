import { el, svgRoot, linear } from './svg';
import { C, KAI } from './palette';
import { ART, MEDAL, MEDAL_PLAIN } from './images';
import { ANIMAL_NAME, EMBLEMS, type Emblem } from '../core/types';
import type { CardFace } from '../core/quiz';
import { FOR_FUN_NOTE } from '../data/personalityTypes';

const DIGITS = ['零', '壹', '貳', '參', '肆', '伍', '陸', '柒', '捌', '玖'];

/** 中文大寫數字：1→壹、10→拾、23→貳拾參 */
export function chineseNumber(n: number): string {
  if (n <= 0) return DIGITS[0];
  if (n < 10) return DIGITS[n];
  const tens = Math.floor(n / 10), ones = n % 10;
  return (tens > 1 ? DIGITS[tens] : tens === 1 && n < 20 ? '' : DIGITS[tens]) + '拾' + (ones ? DIGITS[ones] : '');
}

export const CARD_W = 300;
export const CARD_H = 420;

/** 依字數換行（SVG 沒有自動換行） */
export function wrap(text: string, perLine: number, maxLines: number): string[] {
  const chars = [...text];
  const lines: string[] = [];
  for (let i = 0; i < chars.length && lines.length < maxLines; i += perLine) lines.push(chars.slice(i, i + perLine).join(''));
  if (chars.length > perLine * maxLines) lines[maxLines - 1] = [...lines[maxLines - 1]].slice(0, perLine - 1).join('') + '…';
  return lines;
}

const t = (attrs: Record<string, string | number>, s: string) => el('text', { 'font-family': KAI, ...attrs }, [document.createTextNode(s)]);

/** 類型稱號開頭的動物（「狗狗・破冰先鋒」→ 狗），用來決定圓牌與飾帶的顏色 */
const typeEmblem = (title: string | null): Emblem | null => EMBLEMS.find((e) => title?.startsWith(ANIMAL_NAME[e])) ?? null;

/** 飾帶顏色：深、亮 */
const RIBBON: Record<Emblem, [string, string]> = {
  兔: ['#963A5E', '#D7678F'], 貓: ['#4C3470', '#7F5FAE'], 狗: ['#174F7C', '#3C86BC'],
  狐: ['#94400E', '#D27430'], 鴨: ['#8A620A', '#C79A22'], 熊: ['#1F5A3A', '#3B8E5E'],
};
const RED: [string, string] = [C.lacquer, C.cinnabarBright];

/** 有摺角的飾帶，中間寫稱號 */
function ribbon(svg: SVGSVGElement, title: string, x: number, y: number, w: number, h: number, size: number): void {
  const e = typeEmblem(title);
  const [dark, light] = e ? RIBBON[e] : RED;
  const tail = h * 0.5, dy = h * 0.2;
  for (const s of [-1, 1]) {
    const ex = s < 0 ? x : x + w;
    svg.appendChild(el('path', { d: `M${ex - s * tail},${y + dy}H${ex + s * tail}l${-s * tail * 0.55},${h / 2}l${s * tail * 0.55},${h / 2}H${ex - s * tail}Z`, fill: dark }));
    svg.appendChild(el('path', { d: `M${ex},${y + h}l${-s * tail},${dy}V${y + h}Z`, fill: '#2A1208', opacity: 0.55 }));
  }
  svg.appendChild(el('rect', { x, y, width: w, height: h, rx: 3, fill: linear(svg, [[0, light], [0.55, dark], [1, light]], 0, 0, 0, 1) }));
  for (const yy of [y + 3, y + h - 3]) svg.appendChild(el('line', { x1: x + 3, x2: x + w - 3, y1: yy, y2: yy, stroke: C.goldLight, 'stroke-width': 0.9 }));
  svg.appendChild(t({ x: x + w / 2, y: y + h / 2 + 1, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': size, 'font-weight': 700, 'letter-spacing': 1, fill: '#FFF6DA', 'data-role': 'type' }, title));
}

/** 卡面底圖（宣紙＋鎏金雕框）與中間的編號圓牌 */
function faceChrome(svg: SVGSVGElement, number: number, type: string | null, cy = 62): void {
  svg.appendChild(el('image', { href: ART.cardFront, width: CARD_W, height: CARD_H }));
  const e = typeEmblem(type), d = 92;
  svg.appendChild(el('image', { href: e ? MEDAL[e] : MEDAL_PLAIN, x: CARD_W / 2 - d / 2, y: cy - d / 2, width: d, height: d }));
  const num = chineseNumber(number), n = [...num].length;
  svg.appendChild(t({
    x: CARD_W / 2, y: cy + 1, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': n > 2 ? 20 : n > 1 ? 26 : 36, 'font-weight': 900,
    fill: '#FFF6DA', stroke: '#3A0B0A', 'stroke-width': 2.4, 'stroke-opacity': 0.45, 'paint-order': 'stroke', 'data-role': 'number',
  }, num));
}

/** 一題：小字題目、大字答案。答案太長先縮小字，再不行才換行 */
function answer(svg: SVGSVGElement, line: { prompt: string; answer: string }, x: number, y: number, per: number, width: number, big: number): void {
  const promptSize = Math.min(14, big * 0.68), len = Math.max(1, [...line.answer].length);
  svg.appendChild(t({ x, y: y + promptSize, 'font-size': promptSize, fill: C.inkLight, 'data-role': 'prompt' }, line.prompt));
  const one = Math.min(big, width / len);
  const twoLines = one < 15 && per - promptSize > 40;
  const size = twoLines ? 16 : Math.max(one, 14);
  wrap(line.answer, Math.floor(width / size), twoLines ? 2 : 1).forEach((w, i) =>
    svg.appendChild(t({ x, y: y + promptSize + (twoLines ? 18 : big + 2) + i * 19, 'font-size': size, 'font-weight': 700, fill: C.ink, 'data-role': 'answer' }, w)));
}

/** 卡面：只顯示編號與答案，不顯示任何名字 */
export function cardFace(face: CardFace, number: number): SVGSVGElement {
  const svg = svgRoot(CARD_W, CARD_H, { class: 'card card-face', role: 'img', 'aria-label': `第${number}號卡` });
  faceChrome(svg, number, face.typeTitle);
  let y = 122;
  if (face.typeTitle) {
    ribbon(svg, face.typeTitle, 56, 112, CARD_W - 112, 34, 20);
    y = 162;
  }
  const lines = face.lines.slice(0, 5);
  const per = lines.length ? Math.min(80, (374 - y) / lines.length) : 0;
  lines.forEach((line, i) => {
    answer(svg, line, 42, y, per, CARD_W - 84, per > 52 ? 24 : 19);
    if (i < lines.length - 1) svg.appendChild(el('line', { x1: 42, x2: CARD_W - 42, y1: y + per - 8, y2: y + per - 8, stroke: C.gold, 'stroke-width': 0.9, 'stroke-dasharray': '2 4' }));
    y += per;
  });
  if (face.typeTitle) svg.appendChild(t({ x: CARD_W / 2, y: CARD_H - 32, 'text-anchor': 'middle', 'font-size': 9.5, fill: C.inkLight }, FOR_FUN_NOTE));
  return svg;
}

/** 同心結：雙人卡中間的金色結飾 */
function knot(svg: SVGSVGElement, cx: number, cy: number): SVGGElement {
  const gold = linear(svg, [[0, '#FFF0B8'], [0.5, C.gold], [1, '#8A6A25']], 0, 0, 1, 1);
  return el('g', { transform: `translate(${cx},${cy})` }, [
    el('line', { x1: -(CARD_W / 2 - 44), x2: -22, y1: 0, y2: 0, stroke: C.gold, 'stroke-width': 1, 'stroke-dasharray': '3 3' }),
    el('line', { x1: 22, x2: CARD_W / 2 - 44, y1: 0, y2: 0, stroke: C.gold, 'stroke-width': 1, 'stroke-dasharray': '3 3' }),
    el('circle', { cx: -7, cy: 0, r: 10, fill: 'none', stroke: gold, 'stroke-width': 3 }),
    el('circle', { cx: 7, cy: 0, r: 10, fill: 'none', stroke: gold, 'stroke-width': 3 }),
    el('path', { d: 'M-4,10L-9,22M4,10L9,22', stroke: C.cinnabar, 'stroke-width': 2.4, 'stroke-linecap': 'round' }),
  ]);
}

/** 雙人卡的一半：小稱號＋最多 3 行答案（單行） */
function pairHalf(svg: SVGSVGElement, face: CardFace, y0: number, h: number, label: string): void {
  svg.appendChild(t({ x: 36, y: y0 + 15, 'font-size': 14, 'font-weight': 700, fill: C.cinnabar, 'data-role': 'half' }, label));
  if (face.typeTitle) ribbon(svg, face.typeTitle, 88, y0, CARD_W - 140, 22, 14);
  const y = y0 + 28;
  const lines = face.lines.slice(0, face.typeTitle ? 2 : 3);
  const per = lines.length ? Math.min(42, (y0 + h - y) / lines.length) : 0;
  lines.forEach((line, i) => answer(svg, line, 40, y + i * per, per, CARD_W - 80, 18));
}

/** 雙人卡：互選的兩位好朋友合成一張，像兩張疊在一起；隊長拿這張就一次帶走兩人 */
export function pairCardFace(a: CardFace, b: CardFace, number: number): SVGSVGElement {
  const svg = svgRoot(CARD_W, CARD_H, { class: 'card card-face card-pair', role: 'img', 'aria-label': `第${number}號雙人卡` });
  // 後面那一張：微微錯開，看得出是兩張疊著
  svg.appendChild(el('rect', { x: 10, y: 2, width: CARD_W - 16, height: CARD_H - 10, rx: 18, fill: '#C9A24A', transform: `rotate(2.4 ${CARD_W / 2} ${CARD_H / 2})` }));
  svg.appendChild(el('rect', { x: 12, y: 4, width: CARD_W - 20, height: CARD_H - 14, rx: 17, fill: '#F1E6CF', transform: `rotate(2.4 ${CARD_W / 2} ${CARD_H / 2})` }));
  faceChrome(svg, number, null, 58);
  // 「雙人卡」金邊朱漆籤
  const tag = linear(svg, [[0, C.cinnabarBright], [1, C.lacquer]], 0, 0, 0, 1);
  for (const x of [44, CARD_W - 44]) {
    svg.appendChild(el('rect', { x: x - 18, y: 40, width: 36, height: 40, rx: 4, fill: tag, stroke: C.gold, 'stroke-width': 1.4 }));
  }
  svg.appendChild(t({ x: 44, y: 60, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 15, 'font-weight': 900, fill: C.goldLight }, '雙'));
  svg.appendChild(t({ x: CARD_W - 44, y: 60, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 15, 'font-weight': 900, fill: C.goldLight }, '人'));
  svg.appendChild(t({ x: CARD_W / 2, y: 116, 'text-anchor': 'middle', 'font-size': 13, fill: C.inkLight, 'letter-spacing': 3, 'data-role': 'pair-note' }, '兩位好朋友・一起加入'));
  pairHalf(svg, a, 124, 112, '其一');
  svg.appendChild(knot(svg, CARD_W / 2, 246));
  pairHalf(svg, b, 262, 110, '其二');
  return svg;
}

/** 卡背：朱漆描金大腳掌 */
export function cardBack(): SVGSVGElement {
  const svg = svgRoot(CARD_W, CARD_H, { class: 'card card-back', role: 'img', 'aria-label': '卡背' });
  svg.appendChild(el('image', { href: ART.cardBack, width: CARD_W, height: CARD_H }));
  return svg;
}

type Line = { prompt: string; answer: string };
/** 依卡牌資料畫出單人卡或雙人卡 */
export function cardArt(c: { number: number; lines?: Line[]; typeTitle?: string | null; size?: number; lines2?: Line[]; typeTitle2?: string | null }): SVGSVGElement {
  const a = { lines: c.lines ?? [], typeTitle: c.typeTitle ?? null };
  if ((c.size ?? 1) > 1) return pairCardFace(a, { lines: c.lines2 ?? [], typeTitle: c.typeTitle2 ?? null }, c.number);
  return cardFace(a, c.number);
}
