import { describe, it, expect } from 'vitest';
import { fitCardGrid } from '../../src/pages/display/layout';

const ASPECT = 300 / 420;

describe('fitCardGrid', () => {
  it('8 張卡在 1080p 投影上排成兩列，卡牌比單列大很多', () => {
    const r = fitCardGrid(8, 1800, 880, ASPECT, 18);
    expect(r.cols).toBe(4);
    expect(r.cardW).toBeGreaterThan(300);
  });

  it('卡牌總高不超出可用高度、總寬不超出可用寬度', () => {
    for (const n of [1, 3, 8, 12, 17, 24, 30, 36]) {
      const r = fitCardGrid(n, 1800, 880, ASPECT, 18);
      const rows = Math.ceil(n / r.cols);
      expect(r.cols * r.cardW + (r.cols - 1) * 18).toBeLessThanOrEqual(1800 + 0.01);
      expect(rows * (r.cardW / ASPECT) + (rows - 1) * 18).toBeLessThanOrEqual(880 + 0.01);
    }
  });

  it('沒有卡時回傳一欄、寬度 0', () => {
    expect(fitCardGrid(0, 1800, 880, ASPECT, 18)).toEqual({ cols: 1, cardW: 0 });
  });
});
