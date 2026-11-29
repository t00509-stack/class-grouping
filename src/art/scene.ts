import { el, svgRoot, linear, radial, filter } from './svg';
import type { Rng } from '../core/types';

/**
 * 夜色山水背景：深藍夜空、暖色天際、明月、祥雲、四層遠近山巒與山嵐。
 * 遠山偏藍偏淡、近山偏深，做出空氣透視的景深。整張是靜態 SVG，只畫一次。
 */
export function sceneBackground(w: number, h: number, rng: Rng): SVGSVGElement {
  const svg = svgRoot(w, h, { preserveAspectRatio: 'xMidYMid slice', class: 'paper-bg scene-bg', 'aria-hidden': 'true' });
  // 天空
  svg.appendChild(el('rect', { width: w, height: h, fill: linear(svg, [[0, '#0A1120'], [0.38, '#15233A'], [0.62, '#2E2D45'], [0.8, '#6A3B3A'], [1, '#2A1A1E']]) }));

  // 星點
  const stars = el('g', { fill: '#FFF4D6' });
  for (let i = 0; i < 90; i++) {
    stars.appendChild(el('circle', { cx: rng() * w, cy: rng() * h * 0.5, r: 0.6 + rng() * 1.4, opacity: 0.15 + rng() * 0.55 }));
  }
  svg.appendChild(stars);

  // 明月與月暈
  const mx = w * 0.8, my = h * 0.22, mr = Math.min(w, h) * 0.085;
  svg.appendChild(el('circle', { cx: mx, cy: my, r: mr * 4.2, fill: radial(svg, [[0, '#FFE7B0', 0.32], [0.35, '#E8B872', 0.12], [1, '#E8B872', 0]]) }));
  svg.appendChild(el('circle', { cx: mx, cy: my, r: mr, fill: radial(svg, [[0, '#FFFBEA'], [0.7, '#F7E3AE'], [1, '#E9C77E']], 0.42, 0.4, 0.62) }));
  const moonSoft = filter(svg, [el('feGaussianBlur', { stdDeviation: mr * 0.06 })]);
  const craters = el('g', { fill: '#C99F5A', opacity: 0.22, filter: moonSoft });
  for (const [dx, dy, r] of [[-0.3, -0.2, 0.22], [0.25, 0.1, 0.16], [-0.05, 0.35, 0.12], [0.32, -0.35, 0.09]]) {
    craters.appendChild(el('circle', { cx: mx + dx * mr, cy: my + dy * mr, r: r * mr }));
  }
  svg.appendChild(craters);

  // 祥雲（描金）
  const cloudFill = linear(svg, [[0, '#2B3A55', 0.95], [1, '#1A2438', 0.85]]);
  const clouds: [number, number, number][] = [[0.1, 0.3, 0.8], [0.9, 0.36, 0.95], [0.2, 0.52, 0.55], [0.72, 0.5, 0.6]];
  for (const [cx, cy, s] of clouds) {
    const c = auspiciousCloud(cx * w, cy * h, s * Math.min(w, h) * 0.00095, cloudFill);
    c.setAttribute('opacity', '0.85');
    svg.appendChild(c);
  }

  // 山巒：由遠到近
  const mist = filter(svg, [el('feGaussianBlur', { stdDeviation: h * 0.018 })], { x: '-10%', y: '-50%', width: '120%', height: '200%' });
  const layers = [
    { base: 0.66, amp: 0.2, color: ['#4A5470', '#3A4560'], n: 5 },
    { base: 0.74, amp: 0.18, color: ['#2F3A55', '#253049'], n: 6 },
    { base: 0.83, amp: 0.15, color: ['#1C2638', '#151D2C'], n: 7 },
    { base: 0.93, amp: 0.12, color: ['#0F1522', '#0A0F19'], n: 8 },
  ];
  layers.forEach((L, i) => {
    const fill = linear(svg, [[0, L.color[0]], [1, L.color[1]]]);
    const d = ridge(w, h, L.base, L.amp, L.n, rng);
    svg.appendChild(el('path', { d, fill }));
    // 月光勾邊
    svg.appendChild(el('path', { d, fill: 'none', stroke: '#F3D8A0', 'stroke-width': 1.5, opacity: 0.18 - i * 0.03 }));
    // 山嵐
    svg.appendChild(el('ellipse', { cx: w * (0.2 + rng() * 0.6), cy: h * (L.base + 0.02), rx: w * 0.55, ry: h * 0.035, fill: '#C9C6D6', opacity: 0.16 - i * 0.025, filter: mist }));
  });

  // 金箔點點
  const leaf = el('g', { fill: '#E9C46A' });
  for (let i = 0; i < 40; i++) {
    const x = rng() * w, y = rng() * h * 0.9, s = 1 + rng() * 2.4;
    leaf.appendChild(el('rect', { x, y, width: s, height: s * (0.6 + rng() * 0.8), opacity: 0.25 + rng() * 0.4, transform: `rotate(${rng() * 90} ${x} ${y})` }));
  }
  svg.appendChild(leaf);

  // 暗角
  svg.appendChild(el('rect', { width: w, height: h, fill: radial(svg, [[0.55, '#000', 0], [1, '#000', 0.55]], 0.5, 0.45, 0.78) }));
  return svg;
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
export function auspiciousCloud(x: number, y: number, s: number, fill: string): SVGGElement {
  const g = el('g', { transform: `translate(${x},${y}) scale(${s})`, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  const body = 'M-150,30C-178,30 -186,0 -164,-12C-170,-44 -128,-56 -110,-34C-104,-70 -52,-78 -36,-44C-24,-88 40,-90 50,-44C70,-70 118,-58 112,-22C140,-30 166,-6 150,18C146,28 136,30 126,30Z';
  g.appendChild(el('path', { d: body, fill, stroke: '#D9B25F', 'stroke-width': 3.2 }));
  // 內部描金捲紋
  const curl = el('g', { fill: 'none', stroke: '#D9B25F', 'stroke-width': 2.4, opacity: 0.9 });
  curl.appendChild(el('path', { d: 'M-130,20C-150,18 -150,-6 -132,-6C-120,-6 -118,8 -128,10' }));
  curl.appendChild(el('path', { d: 'M-20,-6C-26,-40 20,-48 28,-20C32,-6 16,2 8,-8' }));
  curl.appendChild(el('path', { d: 'M100,20C116,18 122,-2 106,-6C96,-8 92,4 100,8' }));
  curl.appendChild(el('path', { d: 'M-110,30C-90,14 -60,12 -40,24M30,24C52,10 80,12 96,26' }));
  g.appendChild(curl);
  // 拖尾
  g.appendChild(el('path', { d: 'M126,30C170,32 200,22 230,6', fill: 'none', stroke: '#D9B25F', 'stroke-width': 3, opacity: 0.85 }));
  return g;
}
