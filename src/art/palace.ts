import { el, svgRoot, linear, radial, softShadow } from './svg';

export const EAVE_H = 190;

/**
 * 宮殿屋簷：琉璃筒瓦、瓦當、斗拱、朱漆額枋與青綠彩畫，兩端飛簷上翹。
 * vw 是 viewBox 寬度，呼叫端依螢幕比例決定，讓瓦片不變形。
 */
export function palaceEave(vw: number): SVGSVGElement {
  const H = EAVE_H;
  const svg = svgRoot(vw, H, { class: 'palace-eave', 'aria-hidden': 'true', preserveAspectRatio: 'none' });
  const shadow = softShadow(svg, 8, 8, 0.6, '#000');
  const root = el('g', { filter: shadow });
  svg.appendChild(root);

  const edge = (x: number) => {
    // 屋簷下緣：中間平，兩端上翹
    const t = Math.min(x, vw - x);
    const lift = t < 220 ? Math.pow((220 - t) / 220, 2.2) * 58 : 0;
    return 74 - lift;
  };

  // 屋面底色
  let roof = `M-20,0L${vw + 20},0L${vw + 20},${edge(vw) - 6}`;
  for (let x = vw; x >= 0; x -= 10) roof += `L${x},${edge(x)}`;
  roof += `L-20,${edge(0) - 6}Z`;
  root.appendChild(el('path', { d: roof, fill: linear(svg, [[0, '#0D2A2A'], [1, '#1E4A44']]) }));

  // 屋脊
  root.appendChild(el('rect', { x: -20, y: 0, width: vw + 40, height: 12, fill: linear(svg, [[0, '#2F6B5E'], [1, '#123430']]) }));

  // 筒瓦（每根都有圓柱光澤）
  const tube = linear(svg, [[0, '#123A36'], [0.35, '#4F9A86'], [0.5, '#8CC9B2'], [0.7, '#2D6E60'], [1, '#0E2C29']], 0, 0, 1, 0);
  const pitch = 34;
  for (let x = 4; x < vw; x += pitch) {
    const bottom = edge(x + 10);
    if (bottom - 22 > 4) root.appendChild(el('rect', { x, y: 12, width: 20, height: bottom - 22, rx: 10, fill: tube }));
    // 瓦當：金邊圓盤
    root.appendChild(el('circle', { cx: x + 10, cy: bottom - 8, r: 10.5, fill: linear(svg, [[0, '#F6E3A1'], [0.5, '#C9A24A'], [1, '#7A5A1A']]) }));
    root.appendChild(el('circle', { cx: x + 10, cy: bottom - 8, r: 6.5, fill: '#1E4A44' }));
    root.appendChild(el('circle', { cx: x + 10, cy: bottom - 8, r: 2.6, fill: '#E9C46A' }));
    // 滴水
    const mx = x + 27, my = edge(mx);
    root.appendChild(el('path', { d: `M${mx - 7},${my - 10}L${mx + 7},${my - 10}L${mx},${my + 2}Z`, fill: '#2D6E60', stroke: '#C9A24A', 'stroke-width': 1 }));
  }

  // 額枋與彩畫（不含上翹的兩端）
  const bx0 = 150, bx1 = vw - 150;
  if (bx1 > bx0) {
    // 斗拱
    for (let x = bx0 + 30; x < bx1 - 20; x += 120) {
      root.appendChild(el('rect', { x: x - 22, y: 74, width: 44, height: 8, rx: 2, fill: '#2D6E60', stroke: '#C9A24A', 'stroke-width': 1 }));
      root.appendChild(el('rect', { x: x - 12, y: 82, width: 24, height: 8, rx: 2, fill: '#1E4A44', stroke: '#C9A24A', 'stroke-width': 1 }));
    }
    root.appendChild(el('rect', { x: bx0, y: 90, width: bx1 - bx0, height: 40, fill: linear(svg, [[0, '#B23A30'], [0.45, '#8E2420'], [1, '#5A1311']]) }));
    root.appendChild(el('rect', { x: bx0, y: 92, width: bx1 - bx0, height: 2, fill: '#F2D38A', opacity: 0.9 }));
    root.appendChild(el('rect', { x: bx0, y: 126, width: bx1 - bx0, height: 2, fill: '#C9A24A' }));
    // 旋子彩畫：青綠包袱框＋金色旋花
    const gold = linear(svg, [[0, '#FFF0B8'], [0.5, '#D9B25F'], [1, '#8A6A25']]);
    const seg = 200;
    for (let x = bx0 + 20; x + seg - 40 <= bx1 - 20; x += seg) {
      const cx = x + (seg - 40) / 2;
      root.appendChild(el('rect', { x: x + 30, y: 99, width: seg - 100, height: 22, rx: 11, fill: '#1E5A6E', stroke: gold, 'stroke-width': 2 }));
      root.appendChild(el('path', { d: `M${x + 44},110h${seg - 128}`, stroke: '#E9C46A', 'stroke-width': 1.2, 'stroke-dasharray': '6 4', opacity: 0.8 }));
      for (const rx of [x + 10, x + seg - 30]) {
        const rcx = rx + 2;
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          root.appendChild(el('circle', { cx: rcx + Math.cos(a) * 9, cy: 110 + Math.sin(a) * 9, r: 5, fill: '#2A7A8C', stroke: gold, 'stroke-width': 1.2 }));
        }
        root.appendChild(el('circle', { cx: rcx, cy: 110, r: 5.5, fill: gold }));
      }
      void cx;
    }
    // 青綠帶與金點
    root.appendChild(el('rect', { x: bx0, y: 130, width: bx1 - bx0, height: 18, fill: linear(svg, [[0, '#2A7A8C'], [1, '#164A58']]) }));
    for (let x = bx0 + 12; x < bx1; x += 24) root.appendChild(el('circle', { cx: x, cy: 139, r: 3, fill: '#E9C46A' }));
    // 掛落（倒三角花邊）
    let fringe = `M${bx0},148`;
    for (let x = bx0; x < bx1; x += 28) fringe += `L${x + 14},${162}L${Math.min(x + 28, bx1)},148`;
    fringe += 'Z';
    root.appendChild(el('path', { d: fringe, fill: '#8E2420', stroke: '#D9B25F', 'stroke-width': 1.4 }));
  }

  // 飛簷翹角上的金色獸頭（簡化成捲草）
  for (const [x, flip] of [[18, 1], [vw - 18, -1]] as [number, number][]) {
    root.appendChild(el('path', {
      d: `M${x},${edge(x) - 4}c${12 * flip},-14 ${30 * flip},-18 ${36 * flip},-4c${4 * flip},10 ${-8 * flip},16 ${-14 * flip},8`,
      fill: 'none', stroke: '#E9C46A', 'stroke-width': 4, 'stroke-linecap': 'round',
    }));
  }
  // 上緣高光
  svg.appendChild(el('rect', { x: -20, y: 12, width: vw + 40, height: 3, fill: '#BFE6D6', opacity: 0.35 }));
  return svg;
}

/** 宮燈：朱紅燈身、金色燈頂燈座、內透暖光、流蘇 */
export function lantern(): SVGSVGElement {
  const svg = svgRoot(120, 280, { class: 'lantern', 'aria-hidden': 'true' });
  svg.appendChild(el('ellipse', { cx: 60, cy: 150, rx: 60, ry: 74, fill: radial(svg, [[0, '#FFC36B', 0.55], [1, '#FF8A3D', 0]]) }));
  svg.appendChild(el('line', { x1: 60, y1: 0, x2: 60, y2: 70, stroke: '#C9A24A', 'stroke-width': 2.5 }));
  const gold = linear(svg, [[0, '#FFF0B8'], [0.5, '#D9B25F'], [1, '#7A5A1A']], 0, 0, 1, 0);
  svg.appendChild(el('rect', { x: 38, y: 68, width: 44, height: 14, rx: 4, fill: gold }));
  svg.appendChild(el('ellipse', { cx: 60, cy: 145, rx: 44, ry: 62, fill: radial(svg, [[0, '#FFD27A'], [0.35, '#F0603E'], [0.8, '#B5221C'], [1, '#6E1210']], 0.45, 0.42, 0.6) }));
  const ribs = el('g', { fill: 'none', stroke: '#6E1210', 'stroke-width': 1.6, opacity: 0.55 });
  for (const k of [-0.66, -0.33, 0, 0.33, 0.66]) ribs.appendChild(el('path', { d: `M60,84Q${60 + k * 88},145 60,206` }));
  svg.appendChild(ribs);
  svg.appendChild(el('ellipse', { cx: 46, cy: 118, rx: 10, ry: 22, fill: '#FFFFFF', opacity: 0.22 }));
  svg.appendChild(el('rect', { x: 38, y: 204, width: 44, height: 14, rx: 4, fill: gold }));
  const tassel = el('g', { stroke: '#B5221C', 'stroke-width': 2.2 });
  for (let i = -3; i <= 3; i++) tassel.appendChild(el('line', { x1: 60 + i * 2.5, y1: 226, x2: 60 + i * 4, y2: 272 }));
  svg.appendChild(el('circle', { cx: 60, cy: 224, r: 6, fill: gold }));
  svg.appendChild(tassel);
  return svg;
}
