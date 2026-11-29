export const SVG_NS = 'http://www.w3.org/2000/svg';

type Attrs = Record<string, string | number | undefined>;

export function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Attrs = {}, children: (Node | null)[] = []): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined) node.setAttribute(k, String(v));
  for (const c of children) if (c) node.appendChild(c);
  return node;
}

export function svgRoot(w: number, h: number, attrs: Attrs = {}): SVGSVGElement {
  return el('svg', { xmlns: SVG_NS, viewBox: `0 0 ${w} ${h}`, ...attrs });
}

let counter = 0;
/** 產生唯一 id，避免同頁多個 SVG 的 gradient／filter id 互相衝突 */
export function uid(prefix: string): string {
  counter += 1;
  return `${prefix}-${counter.toString(36)}`;
}

export function defs(svg: SVGSVGElement): SVGDefsElement {
  let d = svg.querySelector('defs');
  if (!d) { d = el('defs'); svg.insertBefore(d, svg.firstChild); }
  return d as SVGDefsElement;
}

export function linear(svg: SVGSVGElement, stops: [number, string, number?][], x1 = 0, y1 = 0, x2 = 0, y2 = 1): string {
  const id = uid('lg');
  defs(svg).appendChild(el('linearGradient', { id, x1, y1, x2, y2 },
    stops.map(([o, c, a]) => el('stop', { offset: o, 'stop-color': c, 'stop-opacity': a ?? 1 }))));
  return `url(#${id})`;
}

export function radial(svg: SVGSVGElement, stops: [number, string, number?][], cx = 0.5, cy = 0.5, r = 0.5, fx?: number, fy?: number): string {
  const id = uid('rg');
  defs(svg).appendChild(el('radialGradient', { id, cx, cy, r, fx, fy },
    stops.map(([o, c, a]) => el('stop', { offset: o, 'stop-color': c, 'stop-opacity': a ?? 1 }))));
  return `url(#${id})`;
}

export function filter(svg: SVGSVGElement, children: SVGElement[], attrs: Attrs = {}): string {
  const id = uid('f');
  defs(svg).appendChild(el('filter', { id, x: '-20%', y: '-20%', width: '140%', height: '140%', 'color-interpolation-filters': 'sRGB', ...attrs }, children));
  return `url(#${id})`;
}

/** 柔和的立體投影 */
export function softShadow(svg: SVGSVGElement, dy = 3, blur = 3, opacity = 0.35, color = '#2C2C2A'): string {
  return filter(svg, [el('feDropShadow', { dx: 0, dy, stdDeviation: blur, 'flood-color': color, 'flood-opacity': opacity })], { x: '-30%', y: '-30%', width: '160%', height: '170%' });
}

/** 墨色暈染：讓邊緣微微滲開 */
export function inkBleed(svg: SVGSVGElement, scale = 2.2, seed = 3): string {
  return filter(svg, [
    el('feTurbulence', { type: 'fractalNoise', baseFrequency: 0.9, numOctaves: 2, seed, result: 'n' }),
    el('feDisplacementMap', { in: 'SourceGraphic', in2: 'n', scale, xChannelSelector: 'R', yChannelSelector: 'G' }),
  ]);
}

export const fmt = (n: number) => (Math.round(n * 100) / 100).toString();
