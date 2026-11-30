import { describe, it, expect } from 'vitest';
import { groupSizes, decomposeSize } from '../../src/core/groupSizes';

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

describe('groupSizes', () => {
  it('by size', () => {
    expect(groupSizes(29, { by: 'size', size: 5 })).toEqual([5, 5, 5, 5, 5, 4]);
    expect(groupSizes(26, { by: 'size', size: 5 })).toEqual([6, 5, 5, 5, 5]);
    expect(groupSizes(7, { by: 'size', size: 6 })).toEqual([7]);
  });
  it('by count', () => {
    expect(groupSizes(29, { by: 'count', count: 6 })).toEqual([5, 5, 5, 5, 5, 4]);
    // 沒有人落單：組數最多 floor(n/2)，不會出現一人組
    expect(groupSizes(3, { by: 'count', count: 6 })).toEqual([3]);
    expect(groupSizes(9, { by: 'count', count: 5 })).toEqual([3, 2, 2, 2]);
    expect(groupSizes(15, { by: 'count', count: 12 }).every((g) => g >= 2)).toBe(true);
    expect(groupSizes(1, { by: 'count', count: 3 })).toEqual([1]);
    expect(groupSizes(9, { by: 'count', count: 3 })).toEqual([3, 3, 3]);
  });
  it('sums to n and differs by at most 1', () => {
    for (let n = 1; n <= 40; n++) for (let s = 3; s <= 6; s++) {
      const g = groupSizes(n, { by: 'size', size: s });
      expect(sum(g)).toBe(n);
      expect(Math.max(...g) - Math.min(...g)).toBeLessThanOrEqual(1);
      expect(Math.min(...g)).toBeGreaterThan(0);
    }
  });
  it('n=0 gives []', () => {
    expect(groupSizes(0, { by: 'size', size: 4 })).toEqual([]);
  });
});

describe('decomposeSize', () => {
  it('table', () => {
    expect(decomposeSize(1)).toEqual([1]);
    expect(decomposeSize(4)).toEqual([2, 2]);
    expect(decomposeSize(5)).toEqual([2, 3]);
    expect(decomposeSize(7)).toEqual([2, 2, 3]);
  });
  it('sums for 1..12 and units are 2/3', () => {
    for (let s = 1; s <= 12; s++) {
      const d = decomposeSize(s);
      expect(sum(d)).toBe(s);
      if (s >= 2) for (const u of d) expect([2, 3]).toContain(u);
    }
  });
});
