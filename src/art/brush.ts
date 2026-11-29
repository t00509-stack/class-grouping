import { fmt } from './svg';

export type Pt = [number, number];

/** Catmull-Rom 曲線取樣，讓折線變成順滑筆觸 */
export function smooth(points: Pt[], samples = 8): Pt[] {
  if (points.length < 3) return points;
  const out: Pt[] = [];
  const p = [points[0], ...points, points[points.length - 1]];
  for (let i = 1; i < p.length - 2; i++) {
    for (let s = 0; s < samples; s++) {
      const t = s / samples, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p[i - 1][0], p[i][0], p[i + 1][0], p[i + 2][0]), f(p[i - 1][1], p[i][1], p[i + 1][1], p[i + 2][1])]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

/**
 * 變寬筆觸：沿中心線兩側展開，寬度由 width(t) 決定（t: 0→1）。
 * 用來模擬毛筆的起筆、行筆、收筆。
 */
export function brushStroke(center: Pt[], width: (t: number) => number, samples = 8): string {
  const pts = smooth(center, samples);
  const n = pts.length;
  if (n < 2) return '';
  const left: Pt[] = [], right: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const w = width(i / (n - 1)) / 2;
    left.push([pts[i][0] - dy * w, pts[i][1] + dx * w]);
    right.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  const all = [...left, ...right.reverse()];
  return 'M' + all.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join('L') + 'Z';
}

/** 常用筆鋒：起筆略重、中段穩、收筆尖 */
export const taper = (max: number, head = 0.15, tail = 0.35) => (t: number) => {
  if (t < head) return max * (0.45 + 0.55 * (t / head));
  if (t > 1 - tail) return max * Math.max(0.04, (1 - t) / tail);
  return max * (1 - 0.12 * Math.sin(t * Math.PI * 3));
};

/** 葉片：兩端尖、中間寬 */
export const leafWidth = (max: number) => (t: number) => max * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t))), 0.8) + 0.3;

/** 花瓣形（以 (0,0) 為花心，往 -y 方向長）；notch > 0 時花瓣尖端有淺凹口（如梅花） */
export function petalPath(len: number, wid: number, notch = 0): string {
  const w = wid / 2;
  if (notch <= 0) {
    return `M0,0C${fmt(w * 0.9)},${fmt(-len * 0.2)} ${fmt(w * 1.1)},${fmt(-len * 0.78)} 0,${fmt(-len)}` +
      `C${fmt(-w * 1.1)},${fmt(-len * 0.78)} ${fmt(-w * 0.9)},${fmt(-len * 0.2)} 0,0Z`;
  }
  return `M0,0C${fmt(w * 0.9)},${fmt(-len * 0.15)} ${fmt(w * 1.25)},${fmt(-len * 0.8)} ${fmt(w * 0.3)},${fmt(-len)}` +
    `Q0,${fmt(-len + notch)} ${fmt(-w * 0.3)},${fmt(-len)}` +
    `C${fmt(-w * 1.25)},${fmt(-len * 0.8)} ${fmt(-w * 0.9)},${fmt(-len * 0.15)} 0,0Z`;
}
