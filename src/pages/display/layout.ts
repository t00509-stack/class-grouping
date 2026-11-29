/**
 * 依可用空間挑選欄數，讓所有卡牌一次放得下、而且卡牌盡量大。
 * aspect = 卡寬 / 卡高。
 */
export function fitCardGrid(n: number, width: number, height: number, aspect: number, gap: number): { cols: number; cardW: number } {
  if (n <= 0) return { cols: 1, cardW: 0 };
  let best = { cols: 1, cardW: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const byW = (width - gap * (cols - 1)) / cols;
    const byH = ((height - gap * (rows - 1)) / rows) * aspect;
    const w = Math.max(0, Math.min(byW, byH));
    if (w > best.cardW + 0.5) best = { cols, cardW: w };
  }
  return { cols: best.cols, cardW: Math.floor(best.cardW) };
}
