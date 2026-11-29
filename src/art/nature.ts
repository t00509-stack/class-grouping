import { el, svgRoot, linear, radial, softShadow } from './svg';
import { brushStroke, type Pt } from './brush';
import { mulberry32 } from '../core/rng';

/** 竹葉：細長披針形，基部收細 */
function bambooLeaf(x: number, y: number, len: number, angle: number, fill: string): SVGPathElement {
  const w = len * 0.16;
  return el('path', {
    d: `M0,0C${len * 0.25},${-w} ${len * 0.7},${-w * 0.8} ${len},0C${len * 0.7},${w * 0.55} ${len * 0.25},${w * 0.8} 0,0Z`,
    fill, transform: `translate(${x},${y}) rotate(${angle})`,
  });
}

/**
 * 竹林框景（左側用；右側由 CSS 左右翻轉）：三根粗細不同的竹竿，
 * 圓柱光澤、竹節、竹葉叢，近的深遠的淡，做出前後層次。
 */
export function bambooGrove(seed = 3): SVGSVGElement {
  const rng = mulberry32(seed);
  const W = 260, H = 1080;
  const svg = svgRoot(W, H, { class: 'bamboo-grove', 'aria-hidden': 'true', preserveAspectRatio: 'xMinYMax slice' });
  const shadow = softShadow(svg, 4, 6, 0.3, '#1E3A22');
  const culms: { x: number; w: number; tone: [string, string, string]; op: number }[] = [
    { x: 150, w: 22, tone: ['#8DB880', '#B9D6A4', '#6F9A66'], op: 0.75 },
    { x: 26, w: 40, tone: ['#3E7447', '#7FB06E', '#2E5A35'], op: 1 },
    { x: 92, w: 30, tone: ['#4F8A52', '#94C07F', '#3A6B40'], op: 0.92 },
  ];
  for (const c of culms) {
    const g = el('g', { opacity: c.op, filter: shadow });
    const body = linear(svg, [[0, c.tone[2]], [0.35, c.tone[1]], [0.55, c.tone[0]], [1, c.tone[2]]], 0, 0, 1, 0);
    let y = H + 20;
    while (y > -40) {
      const seg = 120 + rng() * 60;
      g.appendChild(el('rect', { x: c.x, y: y - seg, width: c.w, height: seg - 4, rx: c.w * 0.3, fill: body }));
      // 竹節：一圈深色環＋上緣亮線
      g.appendChild(el('rect', { x: c.x - 2, y: y - 6, width: c.w + 4, height: 6, rx: 3, fill: c.tone[2] }));
      g.appendChild(el('rect', { x: c.x - 1, y: y - 7, width: c.w + 2, height: 1.6, fill: '#E6F2D8', opacity: 0.7 }));
      y -= seg;
    }
    svg.appendChild(g);
  }
  // 竹葉叢
  const leafTones = ['#3E7447', '#5E9A57', '#7FB06E', '#2E5A35'];
  for (let k = 0; k < 9; k++) {
    const cx = 40 + rng() * 170, cy = 60 + k * 115 + rng() * 40;
    const cluster = el('g', { class: 'leaf-cluster' });
    const n = 4 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const ang = 10 + rng() * 150 + (rng() < 0.5 ? 0 : 180);
      cluster.appendChild(bambooLeaf(cx, cy, 60 + rng() * 50, ang, leafTones[Math.floor(rng() * leafTones.length)]));
    }
    svg.appendChild(cluster);
  }
  return svg;
}

/** 梅花：五瓣、花心金蕊 */
function blossom(x: number, y: number, r: number, svg: SVGSVGElement, rot: number): SVGGElement {
  const g = el('g', { transform: `translate(${x},${y}) rotate(${rot})` });
  const petal = radial(svg, [[0, '#FFFFFF'], [0.55, '#F7C9CE'], [1, '#E08A97']], 0.5, 0.75, 0.75);
  for (let i = 0; i < 5; i++) {
    g.appendChild(el('ellipse', { cx: 0, cy: -r * 0.62, rx: r * 0.5, ry: r * 0.6, fill: petal, transform: `rotate(${i * 72})` }));
  }
  g.appendChild(el('circle', { r: r * 0.28, fill: '#F6D06A' }));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    g.appendChild(el('line', { x1: 0, y1: 0, x2: Math.cos(a) * r * 0.5, y2: Math.sin(a) * r * 0.5, stroke: '#B9771F', 'stroke-width': 0.8 }));
    g.appendChild(el('circle', { cx: Math.cos(a) * r * 0.52, cy: Math.sin(a) * r * 0.52, r: 1.2, fill: '#B9771F' }));
  }
  return g;
}

/** 從左上角伸進畫面的梅枝，開滿粉白梅花 */
export function blossomBranch(seed = 5): SVGSVGElement {
  const rng = mulberry32(seed);
  const svg = svgRoot(900, 420, { class: 'blossom-branch', 'aria-hidden': 'true' });
  const bark = linear(svg, [[0, '#6B5640'], [1, '#3A2E22']]);
  const g = el('g', { filter: softShadow(svg, 5, 5, 0.3, '#2A2018') });
  const main: Pt[] = [[-20, 30], [140, 60], [300, 70], [470, 110], [640, 150], [820, 190]];
  g.appendChild(el('path', { d: brushStroke(main, (t) => 34 * (1 - t) + 5), fill: bark }));
  const twigs: Pt[][] = [
    [[200, 66], [250, 140], [270, 210], [300, 260]],
    [[380, 88], [420, 40], [470, 10]],
    [[520, 122], [560, 200], [600, 250]],
    [[700, 165], [730, 110], [780, 80]],
    [[90, 48], [110, 120], [100, 180]],
  ];
  for (const t of twigs) g.appendChild(el('path', { d: brushStroke(t, (u) => 12 * (1 - u) + 2), fill: bark }));
  svg.appendChild(g);
  const spots: Pt[] = [...main.slice(1), ...twigs.flat()];
  for (const [x, y] of spots) {
    svg.appendChild(blossom(x + (rng() - 0.5) * 30, y + (rng() - 0.5) * 24, 13 + rng() * 9, svg, rng() * 70));
    if (rng() < 0.7) svg.appendChild(el('circle', { cx: x + (rng() - 0.5) * 50, cy: y + (rng() - 0.5) * 40, r: 4 + rng() * 3, fill: '#E08A97' }));
  }
  return svg;
}

/** 從右上角垂下的柳條 */
export function hangingWillow(seed = 9): SVGSVGElement {
  const rng = mulberry32(seed);
  const W = 700, H = 560;
  const svg = svgRoot(W, H, { class: 'hanging-willow', 'aria-hidden': 'true' });
  const bark = linear(svg, [[0, '#6B5640'], [1, '#4A3A2A']]);
  const bough: Pt[] = [[W + 20, 10], [560, 30], [400, 40], [240, 70], [120, 90]];
  svg.appendChild(el('path', { d: brushStroke(bough, (t) => 26 * (1 - t) + 4), fill: bark }));
  const tones = ['#7FAE5C', '#9CC47E', '#5E9A57', '#B5D68F'];
  for (let k = 0; k < 34; k++) {
    const t = rng();
    const sx = 130 + t * (W - 130), sy = 90 - t * 80 + 10;
    const len = 180 + rng() * 300;
    const bend = (rng() - 0.5) * 40;
    const strand = el('g', { class: 'willow-strand' });
    strand.appendChild(el('path', { d: `M${sx},${sy}Q${sx + bend},${sy + len * 0.5} ${sx + bend * 0.4},${sy + len}`, fill: 'none', stroke: '#6E8A4A', 'stroke-width': 1.2, opacity: 0.7 }));
    // 柳葉沿著枝條排列
    for (let i = 1; i < 14; i++) {
      const u = i / 14;
      const px = (1 - u) * (1 - u) * sx + 2 * (1 - u) * u * (sx + bend) + u * u * (sx + bend * 0.4);
      const py = (1 - u) * (1 - u) * sy + 2 * (1 - u) * u * (sy + len * 0.5) + u * u * (sy + len);
      const side = i % 2 === 0 ? 1 : -1;
      strand.appendChild(el('ellipse', { cx: px + side * 5, cy: py, rx: 3, ry: 10, fill: tones[(k + i) % tones.length], transform: `rotate(${side * 28} ${px + side * 5} ${py})` }));
    }
    svg.appendChild(strand);
  }
  return svg;
}
