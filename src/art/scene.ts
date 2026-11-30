import { el, svgRoot, linear, radial, filter } from './svg';
import type { Rng } from '../core/types';

/**
 * 田園山水背景（青綠山水）：晴空暖陽、石青石綠的遠山、山嵐、
 * 梯田丘陵、蜿蜒溪流與石拱橋、白牆灰瓦農舍、柳樹與近景草坡。
 * 遠景淡而偏藍、近景濃而偏綠，做出空氣透視的景深。整張是靜態 SVG，只畫一次。
 */
export interface SceneLayers {
  base: SVGSVGElement; sun: SVGSVGElement; clouds: SVGSVGElement; birds: SVGSVGElement;
  mist: SVGSVGElement; water: SVGSVGElement; water2: SVGSVGElement; willow: SVGSVGElement;
}

export const SKY: [number, string][] = [[0, '#A9CFDA'], [0.35, '#D3E6E4'], [0.6, '#F1F0E2'], [1, '#F4EAD2']];

const layerSvg = (w: number, h: number, name: string) =>
  svgRoot(w, h, { preserveAspectRatio: 'xMidYMid slice', class: `scene-layer scene-${name}`, 'aria-hidden': 'true' });

/** 只要靜態底圖時用（例如測試）；頁面上用 sceneLayers 做出會動的背景 */
export function sceneBackground(w: number, h: number, rng: Rng): SVGSVGElement {
  const base = sceneLayers(w, h, rng).base;
  base.classList.add('paper-bg');
  base.insertBefore(el('rect', { width: w, height: h, fill: linear(base, SKY) }), base.querySelector('defs')?.nextSibling ?? base.firstChild);
  return base;
}

/**
 * 把會動的部分拆成獨立圖層（雲、山嵐、飛鳥、水光、柳樹、太陽），
 * 每層各自用 CSS transform／opacity 動畫，平板上也只需合成不必重繪。
 */
export function sceneLayers(w: number, h: number, rng: Rng): SceneLayers {
  const svg = layerSvg(w, h, 'base');
  const sunL = layerSvg(w, h, 'sun');
  const cloudL = layerSvg(w, h, 'clouds');
  const birdL = layerSvg(w, h, 'birds');
  const mistL = layerSvg(w, h, 'mist');
  const waterL = layerSvg(w, h, 'water');
  const water2L = layerSvg(w, h, 'water2');
  const willowL = layerSvg(w, h, 'willow');
  // 晴空
  // 晴空畫在最底層的 CSS 背景（.scene），太陽才能在山後面
  // 暖陽與光暈
  const sx = w * 0.8, sy = h * 0.18, sr = Math.min(w, h) * 0.06;
  sunL.appendChild(el('circle', { cx: sx, cy: sy, r: sr * 6, fill: radial(sunL, [[0, '#FFF4D2', 0.75], [0.4, '#FCE7B8', 0.25], [1, '#FCE7B8', 0]]) }));
  sunL.appendChild(el('circle', { cx: sx, cy: sy, r: sr, fill: radial(sunL, [[0, '#FFFDF2'], [1, '#FBE3A6']], 0.45, 0.42, 0.6) }));

  // 淡雲（祥雲以白描呈現）
  const cloudFill = linear(cloudL, [[0, '#FFFFFF', 0.95], [1, '#EEF3F0', 0.85]]);
  for (const [cx, cy, sc] of [[0.12, 0.2, 0.7], [0.5, 0.12, 0.5], [0.9, 0.34, 0.6], [1.15, 0.24, 0.55], [-0.15, 0.3, 0.5]] as [number, number, number][]) {
    const c = auspiciousCloud(cx * w, cy * h, sc * Math.min(w, h) * 0.00095, cloudFill, '#C9A24A');
    c.setAttribute('opacity', '0.9');
    cloudL.appendChild(c);
  }

  // 飛鳥
  const birds = el('g', { fill: 'none', stroke: '#4A5A55', 'stroke-width': 2, 'stroke-linecap': 'round', opacity: 0.55 });
  for (let i = 0; i < 6; i++) {
    const bx = w * (0.02 + rng() * 0.2), by = h * (0.14 + rng() * 0.12), bs = 6 + rng() * 6;
    birds.appendChild(el('path', { d: `M${bx - bs},${by - bs * 0.4}Q${bx - bs * 0.4},${by - bs * 0.7} ${bx},${by}Q${bx + bs * 0.4},${by - bs * 0.7} ${bx + bs},${by - bs * 0.4}` }));
  }
  birdL.appendChild(birds);

  // 會飄動的山嵐（獨立圖層）
  const drift = filter(mistL, [el('feGaussianBlur', { stdDeviation: h * 0.025 })], { x: '-10%', y: '-60%', width: '120%', height: '220%' });
  for (const [cx, cy, rx, op] of [[0.25, 0.63, 0.35, 0.7], [0.75, 0.7, 0.4, 0.6], [0.45, 0.8, 0.45, 0.45]] as [number, number, number, number][]) {
    mistL.appendChild(el('ellipse', { cx: w * cx, cy: h * cy, rx: w * rx, ry: h * 0.035, fill: '#FFFFFF', opacity: op, filter: drift }));
  }

  const mist = filter(svg, [el('feGaussianBlur', { stdDeviation: h * 0.02 })], { x: '-10%', y: '-60%', width: '120%', height: '220%' });
  const fogBand = (y: number, op: number) => svg.appendChild(el('ellipse', { cx: w * (0.3 + rng() * 0.4), cy: y, rx: w * 0.62, ry: h * 0.04, fill: '#FFFFFF', opacity: op, filter: mist }));

  // 青綠遠山：峰頂石青、山腳石綠
  const peaks = [
    { base: 0.6, amp: 0.3, n: 4, top: '#9FBFCB', bottom: '#CFE0D6', op: 0.9 },
    { base: 0.66, amp: 0.27, n: 5, top: '#5F97A6', bottom: '#A8C9A0', op: 1 },
  ];
  peaks.forEach((L, i) => {
    const d = ridge(w, h, L.base, L.amp, L.n, rng);
    svg.appendChild(el('path', { d, fill: linear(svg, [[0, L.top], [0.55, L.bottom], [1, L.bottom]]), opacity: L.op }));
    svg.appendChild(el('path', { d, fill: 'none', stroke: '#FFFFFF', 'stroke-width': 2, opacity: 0.35 }));
    // 皴紋
    const cun = el('g', { stroke: '#2F5F66', 'stroke-width': 1.4, opacity: 0.18 + i * 0.06, fill: 'none', 'stroke-linecap': 'round' });
    for (let k = 0; k < 26; k++) {
      const x = rng() * w, y = h * (L.base - L.amp * 0.55 + rng() * L.amp * 0.5);
      cun.appendChild(el('path', { d: `M${x},${y}q${4 + rng() * 6},${16 + rng() * 14} ${-2 + rng() * 4},${30 + rng() * 24}` }));
    }
    svg.appendChild(cun);
    fogBand(h * (L.base + 0.01), 0.75);
  });

  // 梯田丘陵
  const hill = (base: number, amp: number, n: number, c1: string, c2: string, terraces: boolean) => {
    const d = ridge(w, h, base, amp, n, rng);
    svg.appendChild(el('path', { d, fill: linear(svg, [[0, c1], [1, c2]]) }));
    if (terraces) {
      const t = el('g', { fill: 'none', stroke: '#E9F2C8', 'stroke-width': 2.2, opacity: 0.75, 'stroke-linecap': 'round' });
      for (let k = 0; k < 9; k++) {
        const y = h * (base - amp * 0.35 + k * 0.022);
        const x0 = w * (0.05 + rng() * 0.15), x1 = w * (0.4 + rng() * 0.2);
        t.appendChild(el('path', { d: `M${x0},${y}Q${(x0 + x1) / 2},${y - h * 0.03} ${x1},${y + h * 0.005}` }));
        const x2 = w * (0.62 + rng() * 0.1), x3 = w * (0.92 + rng() * 0.08);
        t.appendChild(el('path', { d: `M${x2},${y + h * 0.01}Q${(x2 + x3) / 2},${y - h * 0.025} ${x3},${y + h * 0.008}` }));
      }
      svg.appendChild(t);
    }
  };
  hill(0.76, 0.12, 4, '#9CC47E', '#B9D68F', true);
  fogBand(h * 0.77, 0.45);

  hill(0.86, 0.08, 3, '#7DB06A', '#5E9A57', false);

  // 小橋流水（放在右側，不會被中間的面板擋住）
  const R = (x: number, y: number) => `${w * x},${h * y}`;
  const river = `M${R(0.795, 0.765)}C${R(0.75, 0.81)} ${R(0.86, 0.85)} ${R(0.8, 0.9)}S${R(0.7, 0.97)} ${R(0.72, 1.02)}L${R(1.02, 1.02)}C${R(0.97, 0.97)} ${R(0.99, 0.9)} ${R(0.93, 0.86)}S${R(0.83, 0.8)} ${R(0.815, 0.765)}Z`;
  svg.appendChild(el('path', { d: river, fill: linear(svg, [[0, '#CDE8EA'], [0.5, '#A6D3DB'], [1, '#7FB8C6']]) }));
  // 岸邊石頭
  for (const [x, y, r] of [[0.775, 0.93, 0.012], [0.79, 0.95, 0.008], [0.96, 0.9, 0.01], [0.985, 0.94, 0.014], [0.81, 0.86, 0.007]] as [number, number, number][]) {
    svg.appendChild(el('ellipse', { cx: w * x, cy: h * y, rx: w * r, ry: w * r * 0.55, fill: linear(svg, [[0, '#C9C4B4'], [1, '#8A8574']]) }));
  }
  // 兩組錯開的水光，交替淡入淡出就像水在流
  const rippleSet = (target: SVGSVGElement, shift: number) => {
    const g = el('g', { stroke: '#FFFFFF', 'stroke-width': 2.4, 'stroke-linecap': 'round' });
    for (let k = 0; k < 14; k++) {
      const t = (k + shift) / 14;
      const y = h * (0.78 + t * 0.22);
      const cx = w * (0.81 + Math.sin(t * 5.5) * 0.04 + (t > 0.55 ? (t - 0.55) * 0.06 : 0));
      const len = w * (0.012 + t * 0.03);
      g.appendChild(el('path', { d: `M${cx - len / 2},${y}q${len / 2},${-4} ${len},0`, fill: 'none', opacity: 0.55 + 0.4 * ((k % 3) / 2) }));
    }
    target.appendChild(g);
  };
  rippleSet(waterL, 0);
  rippleSet(water2L, 0.5);

  // 石拱橋（有厚度的橋身、欄杆、倒影）
  const bx = w * 0.855, by = h * 0.875, bw = w * 0.17, rise = h * 0.075;
  svg.appendChild(el('path', { d: `M${bx - bw * 0.3},${by + 14}A${bw * 0.3},${h * 0.05} 0 0 0 ${bx + bw * 0.3},${by + 14}`, fill: 'none', stroke: '#8FBFC9', 'stroke-width': 6, opacity: 0.6, transform: `translate(0 ${h * 0.012}) scale(1 -1) translate(0 ${-(by + 14) * 2})` }));
  svg.appendChild(el('path', { d: `M${bx - bw / 2},${by + 4}Q${bx},${by - rise} ${bx + bw / 2},${by + 4}L${bx + bw / 2},${by + 16}L${bx + bw * 0.3},${by + 16}A${bw * 0.3},${h * 0.05} 0 0 0 ${bx - bw * 0.3},${by + 16}L${bx - bw / 2},${by + 16}Z`, fill: linear(svg, [[0, '#EEE9DC'], [1, '#B4AE9C']]), stroke: '#7E7A6C', 'stroke-width': 1.6 }));
  // 拱石紋
  const voussoir = el('g', { stroke: '#8E8A7C', 'stroke-width': 1.2, opacity: 0.7 });
  for (let k = 1; k < 10; k++) {
    const a = Math.PI * (k / 10);
    const ix = bx - Math.cos(a) * bw * 0.3, iy = by + 16 - Math.sin(a) * h * 0.05;
    voussoir.appendChild(el('line', { x1: ix, y1: iy, x2: ix - Math.cos(a) * 10, y2: iy - Math.sin(a) * 10 }));
  }
  svg.appendChild(voussoir);
  // 欄杆
  const rail = el('g', { stroke: '#6E6A5E', 'stroke-width': 2.4, fill: 'none', 'stroke-linecap': 'round' });
  rail.appendChild(el('path', { d: `M${bx - bw / 2 + 6},${by - 8}Q${bx},${by - rise - 14} ${bx + bw / 2 - 6},${by - 8}` }));
  for (let k = 0; k <= 8; k++) {
    const t = k / 8;
    const x = bx - bw / 2 + 6 + t * (bw - 12);
    const yTop = (1 - t) * (1 - t) * (by - 8) + 2 * (1 - t) * t * (by - rise - 14) + t * t * (by - 8);
    rail.appendChild(el('line', { x1: x, y1: yTop, x2: x, y2: yTop + 12 }));
  }
  svg.appendChild(rail);

  // 白牆灰瓦農舍（左側山坡）
  house(svg, w * 0.2, h * 0.775, Math.min(w, h) * 0.065);
  house(svg, w * 0.285, h * 0.79, Math.min(w, h) * 0.048);

  // 圓冠樹
  for (const [tx, ty, ts] of [[0.14, 0.785, 0.9], [0.33, 0.8, 0.8], [0.74, 0.79, 0.9], [0.95, 0.82, 0.75]] as [number, number, number][]) {
    roundTree(svg, w * tx, h * ty, Math.min(w, h) * 0.045 * ts);
  }

  // 近景草坡（左側）
  const near = `M0,${h}L0,${h * 0.9}C${w * 0.12},${h * 0.86} ${w * 0.24},${h * 0.9} ${w * 0.34},${h * 0.95}L${w * 0.34},${h}Z`;
  svg.appendChild(el('path', { d: near, fill: linear(svg, [[0, '#6FA55E'], [1, '#4E8447']]) }));
  const flowers = el('g');
  for (let k = 0; k < 40; k++) {
    const x = rng() * w * 0.32;
    const y = h * (0.92 + rng() * 0.08);
    flowers.appendChild(el('circle', { cx: x, cy: y, r: 2 + rng() * 2.5, fill: ['#F6D06A', '#F3B9C0', '#FFFFFF'][k % 3], opacity: 0.9 }));
  }
  svg.appendChild(flowers);

  // 柳樹（左側近景）
  willow(willowL, w * 0.07, h * 0.9, h * 0.5, rng);

  // 暖色暈邊
  svg.appendChild(el('rect', { width: w, height: h, fill: radial(svg, [[0.6, '#F4EAD2', 0], [1, '#C9B48A', 0.35]], 0.5, 0.45, 0.8) }));
  return { base: svg, sun: sunL, clouds: cloudL, birds: birdL, mist: mistL, water: waterL, water2: water2L, willow: willowL };
}

function house(svg: SVGSVGElement, x: number, y: number, s: number): void {
  const g = el('g', { transform: `translate(${x},${y})` });
  g.appendChild(el('rect', { x: -s, y: -s * 0.75, width: s * 2, height: s * 0.85, fill: linear(svg, [[0, '#FFFFFF'], [1, '#E6E2D6']]), stroke: '#B9B3A2', 'stroke-width': 1 }));
  g.appendChild(el('path', { d: `M${-s * 1.25},${-s * 0.7}Q${-s * 1.1},${-s * 0.82} ${-s * 0.9},${-s * 1.3}L${s * 0.9},${-s * 1.3}Q${s * 1.1},${-s * 0.82} ${s * 1.25},${-s * 0.7}Z`, fill: linear(svg, [[0, '#6E7778'], [1, '#3E4648']]) }));
  g.appendChild(el('rect', { x: -s * 0.95, y: -s * 1.36, width: s * 1.9, height: s * 0.1, rx: 2, fill: '#2F3637' }));
  g.appendChild(el('rect', { x: -s * 0.2, y: -s * 0.4, width: s * 0.4, height: s * 0.5, fill: '#5A4632' }));
  g.appendChild(el('rect', { x: -s * 0.75, y: -s * 0.5, width: s * 0.32, height: s * 0.26, fill: '#7A6A52' }));
  g.appendChild(el('rect', { x: s * 0.43, y: -s * 0.5, width: s * 0.32, height: s * 0.26, fill: '#7A6A52' }));
  svg.appendChild(g);
}

function roundTree(svg: SVGSVGElement, x: number, y: number, r: number): void {
  svg.appendChild(el('rect', { x: x - r * 0.08, y: y - r * 0.4, width: r * 0.16, height: r * 0.9, fill: '#5A4632' }));
  const fill = radial(svg, [[0, '#9CCB7A'], [0.7, '#5E9A57'], [1, '#3F7444']], 0.4, 0.35, 0.7);
  for (const [dx, dy, rr] of [[-0.45, -0.75, 0.6], [0.45, -0.8, 0.62], [0, -1.15, 0.7]]) {
    svg.appendChild(el('circle', { cx: x + dx * r, cy: y + dy * r, r: rr * r, fill }));
  }
}

function willow(svg: SVGSVGElement, x: number, y: number, hgt: number, rng: Rng): void {
  const trunk = linear(svg, [[0, '#6B5640'], [1, '#4A3A2A']], 0, 0, 1, 0);
  svg.appendChild(el('path', { d: `M${x - 14},${y}C${x - 6},${y - hgt * 0.4} ${x + 20},${y - hgt * 0.6} ${x + 10},${y - hgt}L${x + 24},${y - hgt}C${x + 34},${y - hgt * 0.6} ${x + 10},${y - hgt * 0.4} ${x + 14},${y}Z`, fill: trunk }));
  const strands = el('g', { fill: 'none', 'stroke-linecap': 'round' });
  for (let k = 0; k < 46; k++) {
    const sx = x + 17 + (rng() - 0.3) * hgt * 0.7;
    const sy = y - hgt * (0.85 + rng() * 0.2);
    const len = hgt * (0.35 + rng() * 0.4);
    const sway = (rng() - 0.5) * 30;
    strands.appendChild(el('path', { d: `M${x + 17},${y - hgt * 0.98}Q${sx},${sy - 20} ${sx + sway * 0.2},${sy}T${sx + sway},${sy + len}`, stroke: ['#7FAE5C', '#9CC47E', '#5E9A57'][k % 3], 'stroke-width': 2 + rng() * 1.5, opacity: 0.85 }));
  }
  svg.appendChild(strands);
}

/** 有圓潤主峰的山脊線（像國畫裡的山） */
function ridge(w: number, h: number, base: number, amp: number, n: number, rng: Rng): string {
  const step = w / n;
  let x = -step * 0.5;
  let d = `M${x},${h}L${x},${h * base}`;
  for (let i = 0; i <= n; i++) {
    const peakX = x + step * (0.35 + rng() * 0.3);
    const peakY = h * (base - amp * (0.45 + rng() * 0.55));
    const nextX = x + step;
    const valleyY = h * (base - amp * rng() * 0.15);
    d += `C${peakX - step * 0.32},${h * base - (h * base - peakY) * 0.2} ${peakX - step * 0.22},${peakY} ${peakX},${peakY}`;
    d += `C${peakX + step * 0.2},${peakY} ${nextX - step * 0.25},${valleyY - (valleyY - peakY) * 0.15} ${nextX},${valleyY}`;
    x = nextX;
  }
  d += `L${x},${h}Z`;
  return d;
}

/** 祥雲：三朵雲頭，兩端捲成旋渦，描金邊 */
export function auspiciousCloud(x: number, y: number, s: number, fill: string, line = '#D9B25F'): SVGGElement {
  const g = el('g', { transform: `translate(${x},${y}) scale(${s})`, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  const body = 'M-150,30C-178,30 -186,0 -164,-12C-170,-44 -128,-56 -110,-34C-104,-70 -52,-78 -36,-44C-24,-88 40,-90 50,-44C70,-70 118,-58 112,-22C140,-30 166,-6 150,18C146,28 136,30 126,30Z';
  g.appendChild(el('path', { d: body, fill, stroke: line, 'stroke-width': 3.2 }));
  // 內部描金捲紋
  const curl = el('g', { fill: 'none', stroke: line, 'stroke-width': 2.4, opacity: 0.9 });
  curl.appendChild(el('path', { d: 'M-130,20C-150,18 -150,-6 -132,-6C-120,-6 -118,8 -128,10' }));
  curl.appendChild(el('path', { d: 'M-20,-6C-26,-40 20,-48 28,-20C32,-6 16,2 8,-8' }));
  curl.appendChild(el('path', { d: 'M100,20C116,18 122,-2 106,-6C96,-8 92,4 100,8' }));
  curl.appendChild(el('path', { d: 'M-110,30C-90,14 -60,12 -40,24M30,24C52,10 80,12 96,26' }));
  g.appendChild(curl);
  // 拖尾
  g.appendChild(el('path', { d: 'M126,30C170,32 200,22 230,6', fill: 'none', stroke: line, 'stroke-width': 3, opacity: 0.85 }));
  return g;
}
