import type { SizeSpec } from './types';

/** 老師自訂的各組人數合不合用：加起來剛好是出席人數，而且沒有人落單 */
export function validSizes(n: number, sizes: number[]): boolean {
  return sizes.length > 0 && sizes.every((s) => Number.isInteger(s) && s >= 2) && sizes.reduce((a, s) => a + s, 0) === n;
}

/** 算出最平均的各組人數，由大到小排列，各組相差最多 1；老師自訂人數時照老師的順序 */
export function groupSizes(n: number, spec: SizeSpec): number[] {
  if (n <= 0) return [];
  if (spec.by === 'sizes') {
    if (!validSizes(n, spec.sizes)) throw new Error('各組人數加起來要等於出席人數，而且每組至少 2 人');
    return [...spec.sizes];
  }
  const raw = spec.by === 'size'
    ? Math.max(1, Math.round(n / Math.max(1, spec.size)))
    : Math.min(Math.max(1, spec.count), n);
  // 沒有人落單：2 人以上時，組數最多 floor(n/2)，保證每組至少 2 人
  const k = Math.max(1, Math.min(raw, n >= 2 ? Math.floor(n / 2) : 1));
  const base = Math.floor(n / k);
  const extra = n % k;
  return Array.from({ length: k }, (_, i) => base + (i < extra ? 1 : 0));
}

/** 把一組拆成基本單位（二人組／三人組） */
export function decomposeSize(s: number): number[] {
  if (s <= 0) return [];
  if (s <= 3) return [s];
  if (s % 2 === 0) return Array.from({ length: s / 2 }, () => 2);
  return [...Array.from({ length: (s - 3) / 2 }, () => 2), 3];
}
