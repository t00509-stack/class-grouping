import { describe, it, expect } from 'vitest';
import { bindFriends, pairCapacity } from '../../src/core/binding';
import { mulberry32 } from '../../src/core/rng';

const ids = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1).padStart(2, '0'));

describe('bindFriends', () => {
  it('binds a mutual captain–player pair as a captain mate', () => {
    const r = bindFriends(['01', '02'], ids(10).slice(2), { '01': ['05'], '05': ['01'] }, mulberry32(1));
    expect(r.captainMates).toEqual({ '01': '05' });
    expect(r.pairs).toEqual([]);
  });

  it('one-sided choices never bind', () => {
    const r = bindFriends(['01', '02'], ids(10).slice(2), { '01': ['05'], '06': ['07'], '07': [] }, mulberry32(1));
    expect(r.captainMates).toEqual({});
    expect(r.pairs).toEqual([]);
  });

  it('mutual players become a pair; each person in at most one binding', () => {
    const prefs = { '03': ['04', '05'], '04': ['03', '05'], '05': ['03', '04'] };
    const r = bindFriends(['01', '02'], ids(12).slice(2), prefs, mulberry32(2));
    expect(r.pairs.length).toBe(1);
    const flat = r.pairs.flat();
    expect(new Set(flat).size).toBe(flat.length);
  });

  it('prefers the higher-ranked mutual pair', () => {
    const prefs = { '03': ['04', '05'], '04': ['03'], '05': ['03'] };
    const r = bindFriends(['01', '02'], ids(12).slice(2), prefs, mulberry32(3));
    expect(r.pairs).toEqual([['03', '04']]);
  });

  it('captain gets at most one mate and captains never bind to each other', () => {
    const prefs = { '01': ['02', '03', '04'], '02': ['01'], '03': ['01'], '04': ['01'] };
    const r = bindFriends(['01', '02'], ids(10).slice(2), prefs, mulberry32(4));
    expect(Object.keys(r.captainMates)).toEqual(['01']);
    expect(r.captainMates['01']).toBe('03');
    expect(r.pairs.flat()).not.toContain('03');
  });

  it('a player mutual with a captain joins the captain rather than forming a pair', () => {
    const prefs = { '01': ['05'], '05': ['01', '06'], '06': ['05'] };
    const r = bindFriends(['01', '02'], ids(10).slice(2), prefs, mulberry32(5));
    expect(r.captainMates).toEqual({ '01': '05' });
    expect(r.pairs).toEqual([]);
  });

  it('limits pairs so every team can still be filled exactly', () => {
    // 6 人分 3 隊、每隊 2 人：隊長以外每隊只剩 1 格，雙人卡一張都放不下
    const players = ids(6).slice(3);
    const prefs = { '04': ['05'], '05': ['04'] };
    const r = bindFriends(['01', '02', '03'], players, prefs, mulberry32(6));
    expect(r.pairs).toEqual([]);
  });

  it('pairCapacity is the number of pairs that always fit', () => {
    // 20 人 4 隊每隊 5 人，隊長外 4 格 → 每隊 2 對
    expect(pairCapacity(20, 4, [0, 0, 0, 0])).toBe(8);
    // 有隊長帶隊友的隊只剩 3 格 → 1 對
    expect(pairCapacity(20, 4, [1, 0, 0, 0])).toBe(7);
    // 21 人：最小隊 5 人，保守估計
    expect(pairCapacity(21, 4, [0, 0, 0, 0])).toBe(8);
  });

  it('random classes: bindings are disjoint and within capacity', () => {
    const rng = mulberry32(9);
    for (let trial = 0; trial < 50; trial++) {
      const all = ids(20 + Math.floor(rng() * 10));
      const k = 2 + Math.floor(rng() * 4);
      const captains = all.slice(0, k);
      const players = all.slice(k);
      const prefs: Record<string, string[]> = {};
      for (const s of all) prefs[s] = all.filter(() => rng() < 0.15);
      const r = bindFriends(captains, players, prefs, rng);
      const used = [...Object.keys(r.captainMates), ...Object.values(r.captainMates), ...r.pairs.flat()];
      expect(new Set(used).size).toBe(used.length);
      const mates = captains.map((c) => (r.captainMates[c] ? 1 : 0));
      expect(r.pairs.length).toBeLessThanOrEqual(pairCapacity(all.length, k, mates));
      for (const [a, b] of r.pairs) {
        expect(prefs[a]).toContain(b);
        expect(prefs[b]).toContain(a);
      }
    }
  });
});
