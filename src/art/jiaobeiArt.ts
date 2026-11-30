import { el, svgRoot, linear, radial, softShadow } from './svg';
import { C } from './palette';

/**
 * 筊杯（新月形木片）。flat＝平面朝上，round＝凸面朝上。
 * 凸面用強烈的高光漸層做出圓潤立體感，平面則顯示木紋。
 */
export function jiaobeiPiece(side: 'flat' | 'round'): SVGSVGElement {
  const svg = svgRoot(160, 100, { class: `jiaobei jiaobei-${side}`, role: 'img', 'aria-label': side === 'flat' ? '平面' : '凸面' });
  const shape = 'M12,62C14,30 52,10 86,12C120,14 150,36 148,60C140,52 116,40 84,40C52,40 26,50 12,62Z';
  const g = el('g', { filter: softShadow(svg, 4, 3, 0.4) });
  if (side === 'round') {
    const body = radial(svg, [[0, '#E2584C'], [0.45, C.cinnabar], [1, '#4A0F0F']], 0.45, 0.25, 0.75, 0.4, 0.15);
    g.appendChild(el('path', { d: shape, fill: body }));
    g.appendChild(el('path', { d: 'M34,34C54,20 84,18 110,24C88,22 58,26 38,38Z', fill: '#FFFFFF', opacity: 0.45 }));
    g.appendChild(el('path', { d: 'M20,58C40,44 66,38 84,38C110,38 132,46 144,56', stroke: '#2E0A0A', 'stroke-width': 1.2, fill: 'none', opacity: 0.6 }));
  } else {
    const body = linear(svg, [[0, '#D9A36A'], [0.5, '#C08A52'], [1, '#8B5E34']], 0, 0, 0, 1);
    g.appendChild(el('path', { d: shape, fill: C.cinnabar }));
    g.appendChild(el('path', { d: 'M18,58C24,34 54,18 86,18C118,20 142,38 142,56C132,48 112,38 84,38C54,38 32,46 18,58Z', fill: body }));
    const grain = el('g', { stroke: '#7A4B24', 'stroke-width': 0.8, fill: 'none', opacity: 0.55 });
    for (let i = 0; i < 5; i++) grain.appendChild(el('path', { d: `M${28 + i * 4},${52 - i * 4}C${50 + i * 4},${30 - i * 2} ${110 - i * 4},${30 - i * 2} ${134 - i * 4},${50 - i * 4}` }));
    g.appendChild(grain);
  }
  svg.appendChild(g);
  return svg;
}
