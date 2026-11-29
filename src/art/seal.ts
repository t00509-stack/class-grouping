import { el, svgRoot, filter, linear } from './svg';
import { C } from './palette';

/**
 * 朱印。solid＝白文印（紅底白字），outline＝朱文印（紅框紅字）。
 * 以 feTurbulence＋feDisplacementMap 做出不規則的石刻邊緣與斑駁印泥。
 */
export function seal(text: string, style: 'solid' | 'outline'): SVGSVGElement {
  const svg = svgRoot(100, 100, { class: 'seal', role: 'img', 'aria-label': `${text}印` });
  const seed = [...text].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 97;
  const rough = filter(svg, [
    el('feTurbulence', { type: 'fractalNoise', baseFrequency: 0.06, numOctaves: 3, seed, result: 'n' }),
    el('feDisplacementMap', { in: 'SourceGraphic', in2: 'n', scale: 4.5, xChannelSelector: 'R', yChannelSelector: 'G', result: 'd' }),
    el('feTurbulence', { type: 'fractalNoise', baseFrequency: 0.55, numOctaves: 2, seed: seed + 1, result: 'speck' }),
    el('feColorMatrix', { in: 'speck', type: 'matrix', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.75', result: 'mask' }),
    el('feComposite', { in: 'd', in2: 'mask', operator: 'in' }),
  ], { x: '-10%', y: '-10%', width: '120%', height: '120%' });
  const ink = linear(svg, [[0, C.cinnabarBright], [0.6, C.cinnabar], [1, C.lacquer]], 0, 0, 1, 1);
  const chars = [...text];
  const g = el('g', { filter: rough });
  const fontSize = chars.length <= 1 ? 62 : chars.length === 2 ? 40 : 30;
  const textEls = () => {
    if (chars.length <= 2) {
      return chars.map((ch, i) => el('text', {
        x: 50, y: chars.length === 1 ? 52 : 30 + i * 40, 'text-anchor': 'middle', 'dominant-baseline': 'central',
        'font-family': '"Noto Serif TC", "Songti TC", serif', 'font-weight': 900, 'font-size': fontSize,
        fill: style === 'solid' ? C.paper : ink,
      }, [document.createTextNode(ch)]));
    }
    // 三、四字：右上起直排兩行
    return chars.slice(0, 4).map((ch, i) => el('text', {
      x: i < 2 ? 70 : 30, y: i % 2 === 0 ? 30 : 70, 'text-anchor': 'middle', 'dominant-baseline': 'central',
      'font-family': '"Noto Serif TC", "Songti TC", serif', 'font-weight': 900, 'font-size': fontSize,
      fill: style === 'solid' ? C.paper : ink,
    }, [document.createTextNode(ch)]));
  };
  if (style === 'solid') {
    g.appendChild(el('rect', { x: 8, y: 8, width: 84, height: 84, rx: 5, fill: ink }));
  } else {
    g.appendChild(el('rect', { x: 9, y: 9, width: 82, height: 82, rx: 4, fill: 'none', stroke: ink, 'stroke-width': 6 }));
  }
  for (const t of textEls()) g.appendChild(t);
  svg.appendChild(g);
  return svg;
}
