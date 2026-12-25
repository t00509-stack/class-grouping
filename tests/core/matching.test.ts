import { describe, it, expect } from 'vitest';
import { matchGroups, scoreAssignment } from '../../src/core/matching';
import { mulberry32, shuffle } from '../../src/core/rng';
import type { Prefs, StudentId } from '../../src/core/types';

const ids = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1).padStart(2, '0'));

function randomPrefs(present: StudentId[], seed: number): Prefs {
  const rng = mulberry32(seed);
  const p: Prefs = {};
  for (const s of present) {
    const others = shuffle(present.filter((t) => t !== s), rng);
    p[s] = others.slice(0, 1 + Math.floor(rng() * 5));
  }
  return p;
}

function expectValid(present: StudentId[], groups: StudentId[][]) {
  const all = groups.flat();
  expect(all.length).toBe(present.length);
  expect(new Set(all).size).toBe(present.length);
  expect([...all].sort()).toEqual([...present].sort());
  for (const g of groups) expect(g.length).toBeGreaterThan(0);
}

describe('matchGroups', () => {
  it('keeps 4 mutual first-choice pairs in the same unit', () => {
    const present = ids(8);
    const prefs: Prefs = {};
    for (let i = 0; i < 8; i += 2) { prefs[present[i]] = [present[i + 1]]; prefs[present[i + 1]] = [present[i]]; }
    const r = matchGroups(present, prefs, { by: 'size', size: 4 }, mulberry32(1));
    for (let i = 0; i < 8; i += 2) {
      expect(r.units.some((u) => u.includes(present[i]) && u.includes(present[i + 1]))).toBe(true);
    }
    expectValid(present, r.groups);
  });

  it('29 students random prefs: sizes [5,5,5,5,5,4], units of 2/3, each once', () => {
    const present = ids(29);
    const r = matchGroups(present, randomPrefs(present, 7), { by: 'size', size: 5 }, mulberry32(7));
    expect(r.groups.map((g) => g.length).sort((a, b) => b - a)).toEqual([5, 5, 5, 5, 5, 4]);
    for (const u of r.units) expect([2, 3]).toContain(u.length);
    expectValid(present, r.groups);
    expectValid(present, r.units);
  });

  it('is deterministic for the same seed', () => {
    const present = ids(20);
    const prefs = randomPrefs(present, 11);
    const a = matchGroups(present, prefs, { by: 'size', size: 4 }, mulberry32(3));
    const b = matchGroups(present, prefs, { by: 'size', size: 4 }, mulberry32(3));
    expect(a).toEqual(b);
  });

  it('unchosen student lands with someone from their own list', () => {
    const present = ids(12);
    const prefs: Prefs = {};
    // 01..10 pair up mutually; 11 and 12 are unchosen and both list 05
    for (let i = 0; i < 10; i += 2) { prefs[present[i]] = [present[i + 1]]; prefs[present[i + 1]] = [present[i]]; }
    prefs[present[10]] = [present[4]];
    prefs[present[11]] = [present[4]];
    const r = matchGroups(present, prefs, { by: 'size', size: 4 }, mulberry32(5));
    const g = r.groups.find((x) => x.includes(present[11]))!;
    expect(g).toContain(present[4]);
    expect(r.needsReview).not.toContain(present[11]);
  });

  it('empty preference list goes to needsReview', () => {
    const present = ids(9);
    const prefs = randomPrefs(present, 2);
    prefs[present[3]] = [];
    const r = matchGroups(present, prefs, { by: 'size', size: 3 }, mulberry32(2));
    expect(r.needsReview).toContain(present[3]);
  });

  it.each([
    [7, { by: 'size', size: 6 } as const],
    [9, { by: 'count', count: 3 } as const],
    [4, { by: 'size', size: 3 } as const],
    [1, { by: 'size', size: 3 } as const],
    [3, { by: 'count', count: 6 } as const],
    [40, { by: 'size', size: 6 } as const],
  ])('edge case n=%i does not throw and has no empty group', (n, spec) => {
    const present = ids(n);
    const r = matchGroups(present, randomPrefs(present, n), spec, mulberry32(n));
    expectValid(present, r.groups);
  });

  it('handles nobody submitting at all', () => {
    const present = ids(10);
    const r = matchGroups(present, {}, { by: 'size', size: 5 }, mulberry32(1));
    expectValid(present, r.groups);
    expect(r.needsReview.length).toBe(10);
  });

  it('32 students within 500ms', () => {
    const present = ids(32);
    const prefs = randomPrefs(present, 9);
    const t = performance.now();
    matchGroups(present, prefs, { by: 'size', size: 4 }, mulberry32(9));
    expect(performance.now() - t).toBeLessThan(500);
  });

  it('scoreAssignment rewards mutual pairs together', () => {
    const prefs: Prefs = { A: ['B'], B: ['A'], C: ['D'], D: ['C'] };
    const present = ['A', 'B', 'C', 'D'];
    const good = scoreAssignment([['A', 'B'], ['C', 'D']], [['A', 'B'], ['C', 'D']], prefs, present);
    const bad = scoreAssignment([['A', 'C'], ['B', 'D']], [['A', 'C'], ['B', 'D']], prefs, present);
    expect(good).toBeGreaterThan(bad);
  });
});
