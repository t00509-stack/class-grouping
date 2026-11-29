import { el, svgRoot, linear, radial, softShadow, filter } from './svg';
import { C } from './palette';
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

const t = (attrs: Record<string, string | number>, s: string) => el('text', { 'font-family': '"Noto Serif TC", "Songti TC", serif', ...attrs }, [document.createTextNode(s)]);

function cornerOrnament(x: number, y: number, rot: number): SVGGElement {
  // 回紋角花
  return el('g', { transform: `translate(${x},${y}) rotate(${rot})`, fill: 'none', stroke: C.gold, 'stroke-width': 1.6, 'stroke-linecap': 'square' }, [
    el('path', { d: 'M0,22V0H22M6,22V6H22M6,14H14V22' }),
  ]);
}

function cardFrame(svg: SVGSVGElement, body: string): SVGGElement {
  const g = el('g', { filter: softShadow(svg, 6, 6, 0.5, '#000') });
  // 卡片厚度：燙金書口（側邊）營造立體
  g.appendChild(el('rect', { x: 6, y: 10, width: CARD_W - 12, height: CARD_H - 12, rx: 18, fill: '#5E420F' }));
  g.appendChild(el('rect', { x: 6, y: 7, width: CARD_W - 12, height: CARD_H - 12, rx: 18, fill: linear(svg, [[0, '#F6E3A1'], [0.5, '#C9A24A'], [1, '#8A6A25']], 0, 0, 1, 0) }));
  g.appendChild(el('rect', { x: 6, y: 4, width: CARD_W - 12, height: CARD_H - 12, rx: 18, fill: body }));
  return g;
}

/** 卡面共用的紙底、燙金框、角花與朱紅編號圓印 */
function faceChrome(svg: SVGSVGElement, number: number, numberY = 64): void {
  const body = linear(svg, [[0, '#FBF6EA'], [0.5, C.paper], [1, '#E9DDC3']], 0, 0, 0.4, 1);
  svg.appendChild(cardFrame(svg, body));
  const fiber = filter(svg, [
    el('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.02 0.2', numOctaves: 2, seed: number, result: 't' }),
    el('feColorMatrix', { in: 't', type: 'matrix', values: '0 0 0 0 0.45  0 0 0 0 0.38  0 0 0 0 0.28  0 0 0 0.4 -0.1' }),
    el('feComposite', { in2: 'SourceGraphic', operator: 'in' }),
  ], { x: 0, y: 0, width: '100%', height: '100%' });
  svg.appendChild(el('rect', { x: 6, y: 4, width: CARD_W - 12, height: CARD_H - 12, rx: 18, fill: '#000', filter: fiber, opacity: 0.6 }));
  // 金色雙框（燙金漸層）
  const foil = linear(svg, [[0, '#FFF0B8'], [0.25, '#C9A24A'], [0.5, '#F6E3A1'], [0.75, '#9C7A2E'], [1, '#E9C46A']], 0, 0, 1, 1);
  svg.appendChild(el('rect', { x: 15, y: 13, width: CARD_W - 30, height: CARD_H - 30, rx: 12, fill: 'none', stroke: foil, 'stroke-width': 3.2 }));
  svg.appendChild(el('rect', { x: 22, y: 20, width: CARD_W - 44, height: CARD_H - 44, rx: 9, fill: 'none', stroke: C.gold, 'stroke-width': 0.8, opacity: 0.8 }));
  svg.appendChild(cornerOrnament(28, 26, 0));
  svg.appendChild(cornerOrnament(CARD_W - 28, 26, 90));
  svg.appendChild(cornerOrnament(CARD_W - 28, CARD_H - 38, 180));
  svg.appendChild(cornerOrnament(28, CARD_H - 38, 270));
  // 編號：朱紅圓印
  const numFill = radial(svg, [[0, C.cinnabarBright], [0.8, C.cinnabar], [1, C.lacquer]], 0.4, 0.35, 0.7);
  svg.appendChild(el('circle', { cx: CARD_W / 2, cy: numberY, r: 30, fill: numFill }));
  svg.appendChild(el('circle', { cx: CARD_W / 2, cy: numberY, r: 25, fill: 'none', stroke: C.paper, 'stroke-width': 1, opacity: 0.7 }));
  const num = chineseNumber(number);
  svg.appendChild(t({ x: CARD_W / 2, y: numberY + 1, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': [...num].length > 2 ? 15 : [...num].length > 1 ? 20 : 28, 'font-weight': 900, fill: C.paper, 'data-role': 'number' }, num));
}

const gloss = (svg: SVGSVGElement) =>
  el('rect', { x: 6, y: 4, width: CARD_W - 12, height: (CARD_H - 12) * 0.45, rx: 18, fill: linear(svg, [[0, '#FFFFFF', 0.35], [1, '#FFFFFF', 0]]) });

/** 卡面：只顯示編號與答案，不顯示任何名字 */
export function cardFace(face: CardFace, number: number): SVGSVGElement {
  const svg = svgRoot(CARD_W, CARD_H, { class: 'card card-face', role: 'img', 'aria-label': `第${number}號卡` });
  faceChrome(svg, number);

  let y = 116;
  if (face.typeTitle) {
    svg.appendChild(el('rect', { x: 40, y: y - 16, width: CARD_W - 80, height: 32, rx: 4, fill: linear(svg, [[0, C.lacquer], [0.5, C.cinnabar], [1, C.lacquer]], 0, 0, 1, 0) }));
    svg.appendChild(t({ x: CARD_W / 2, y: y + 1, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 17, 'font-weight': 700, fill: C.goldLight, 'data-role': 'type' }, face.typeTitle));
    y += 30;
  }
  const lines = face.lines.slice(0, 5);
  const room = CARD_H - 70 - y;
  const per = lines.length ? room / lines.length : 0;
  const answerLines = per > 60 ? 2 : 1;
  for (const line of lines) {
    svg.appendChild(t({ x: 40, y: y + 14, 'font-size': 12, fill: C.inkLight, 'data-role': 'prompt' }, line.prompt));
    const wrapped = wrap(line.answer, 13, answerLines);
    wrapped.forEach((w, i) => svg.appendChild(t({ x: 40, y: y + 36 + i * 21, 'font-size': 18, 'font-weight': 700, fill: C.ink, 'data-role': 'answer' }, w)));
    svg.appendChild(el('line', { x1: 40, x2: CARD_W - 40, y1: y + per - 4, y2: y + per - 4, stroke: C.inkLight, 'stroke-width': 0.5, 'stroke-dasharray': '2 3', opacity: 0.6 }));
    y += per;
  }
  if (face.typeTitle) svg.appendChild(t({ x: CARD_W / 2, y: CARD_H - 42, 'text-anchor': 'middle', 'font-size': 9.5, fill: C.inkLight, opacity: 0.85 }, FOR_FUN_NOTE));
  // 光澤
  svg.appendChild(gloss(svg));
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
  svg.appendChild(t({ x: 36, y: y0 + 10, 'font-size': 11, 'font-weight': 700, fill: C.cinnabar, 'data-role': 'half' }, label));
  let y = y0 + 4;
  if (face.typeTitle) {
    svg.appendChild(el('rect', { x: 78, y: y - 6, width: CARD_W - 118, height: 22, rx: 3, fill: linear(svg, [[0, C.lacquer], [0.5, C.cinnabar], [1, C.lacquer]], 0, 0, 1, 0) }));
    svg.appendChild(t({ x: 78 + (CARD_W - 118) / 2, y: y + 5, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 12.5, 'font-weight': 700, fill: C.goldLight, 'data-role': 'type' }, face.typeTitle));
  }
  y += 24;
  const lines = face.lines.slice(0, face.typeTitle ? 2 : 3);
  const per = lines.length ? Math.min(44, (y0 + h - y) / lines.length) : 0;
  for (const line of lines) {
    svg.appendChild(t({ x: 40, y: y + 11, 'font-size': 10.5, fill: C.inkLight, 'data-role': 'prompt' }, line.prompt));
    svg.appendChild(t({ x: 40, y: y + 30, 'font-size': 16, 'font-weight': 700, fill: C.ink, 'data-role': 'answer' }, wrap(line.answer, 14, 1)[0] ?? ''));
    y += per;
  }
}

/** 雙人卡：互選的兩位好朋友合成一張，像兩張疊在一起；隊長拿這張就一次帶走兩人 */
export function pairCardFace(a: CardFace, b: CardFace, number: number): SVGSVGElement {
  const svg = svgRoot(CARD_W, CARD_H, { class: 'card card-face card-pair', role: 'img', 'aria-label': `第${number}號雙人卡` });
  // 後面那一張：微微錯開，看得出是兩張疊著
  svg.appendChild(el('rect', { x: 10, y: 2, width: CARD_W - 16, height: CARD_H - 10, rx: 18, fill: '#C9A24A', transform: `rotate(2.4 ${CARD_W / 2} ${CARD_H / 2})` }));
  svg.appendChild(el('rect', { x: 12, y: 4, width: CARD_W - 20, height: CARD_H - 14, rx: 17, fill: '#F1E6CF', transform: `rotate(2.4 ${CARD_W / 2} ${CARD_H / 2})` }));
  faceChrome(svg, number, 58);
  // 「雙人卡」金邊朱漆籤
  const tag = linear(svg, [[0, C.cinnabarBright], [1, C.lacquer]], 0, 0, 0, 1);
  for (const x of [44, CARD_W - 44]) {
    svg.appendChild(el('rect', { x: x - 18, y: 40, width: 36, height: 40, rx: 4, fill: tag, stroke: C.gold, 'stroke-width': 1.4 }));
  }
  svg.appendChild(t({ x: 44, y: 60, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 15, 'font-weight': 900, fill: C.goldLight }, '雙'));
  svg.appendChild(t({ x: CARD_W - 44, y: 60, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 15, 'font-weight': 900, fill: C.goldLight }, '人'));
  svg.appendChild(t({ x: CARD_W / 2, y: 104, 'text-anchor': 'middle', 'font-size': 11.5, fill: C.inkLight, 'letter-spacing': 3, 'data-role': 'pair-note' }, '兩位好朋友・一起加入'));
  pairHalf(svg, a, 118, 130, '其一');
  svg.appendChild(knot(svg, CARD_W / 2, 258));
  pairHalf(svg, b, 276, 112, '其二');
  svg.appendChild(gloss(svg));
  return svg;
}

/** 卡背：朱漆描金，四君子圓窗 */
export function cardBack(): SVGSVGElement {
  const svg = svgRoot(CARD_W, CARD_H, { class: 'card card-back', role: 'img', 'aria-label': '卡背' });
  const body = linear(svg, [[0, '#9B2B27'], [0.5, C.lacquer], [1, '#4A1111']], 0, 0, 0.5, 1);
  svg.appendChild(cardFrame(svg, body));
  svg.appendChild(el('rect', { x: 18, y: 16, width: CARD_W - 36, height: CARD_H - 36, rx: 12, fill: 'none', stroke: C.gold, 'stroke-width': 2.2 }));
  // 回紋邊
  const fret = el('g', { stroke: C.gold, 'stroke-width': 1.2, fill: 'none', opacity: 0.75 });
  for (let x = 34; x < CARD_W - 40; x += 18) {
    fret.appendChild(el('path', { d: `M${x},34h12v8h-8v-4` }));
    fret.appendChild(el('path', { d: `M${x},${CARD_H - 46}h12v-8h-8v4` }));
  }
  svg.appendChild(fret);
  // 中央圓窗與雲紋
  const cx = CARD_W / 2, cy = CARD_H / 2 - 4;
  svg.appendChild(el('circle', { cx, cy, r: 78, fill: radial(svg, [[0, '#B8433A'], [1, '#6A1A18']], 0.4, 0.35, 0.7), stroke: C.gold, 'stroke-width': 3 }));
  svg.appendChild(el('circle', { cx, cy, r: 70, fill: 'none', stroke: C.goldLight, 'stroke-width': 0.8, 'stroke-dasharray': '3 4' }));
  const petals = el('g', { transform: `translate(${cx},${cy})`, fill: 'none', stroke: C.goldLight, 'stroke-width': 1.4 });
  for (let i = 0; i < 8; i++) {
    petals.appendChild(el('path', { d: 'M0,-12C14,-24 14,-46 0,-56C-14,-46 -14,-24 0,-12Z', transform: `rotate(${i * 45})` }));
  }
  petals.appendChild(el('circle', { r: 10, fill: C.gold, stroke: 'none' }));
  svg.appendChild(petals);
  for (const [ch, x, y] of [['梅', cx - 92, 70], ['蘭', cx + 92, 70], ['竹', cx - 92, CARD_H - 76], ['菊', cx + 92, CARD_H - 76]] as [string, number, number][]) {
    svg.appendChild(t({ x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 20, 'font-weight': 700, fill: C.goldLight, opacity: 0.85 }, ch));
  }
  svg.appendChild(el('rect', { x: 6, y: 4, width: CARD_W - 12, height: (CARD_H - 12) * 0.5, rx: 18, fill: linear(svg, [[0, '#FFFFFF', 0.22], [1, '#FFFFFF', 0]]) }));
  return svg;
}

type Line = { prompt: string; answer: string };
/** 依卡牌資料畫出單人卡或雙人卡 */
export function cardArt(c: { number: number; lines?: Line[]; typeTitle?: string | null; size?: number; lines2?: Line[]; typeTitle2?: string | null }): SVGSVGElement {
  const a = { lines: c.lines ?? [], typeTitle: c.typeTitle ?? null };
  if ((c.size ?? 1) > 1) return pairCardFace(a, { lines: c.lines2 ?? [], typeTitle: c.typeTitle2 ?? null }, c.number);
  return cardFace(a, c.number);
}
