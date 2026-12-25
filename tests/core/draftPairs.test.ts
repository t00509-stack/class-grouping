import { describe, it, expect } from 'vitest';
import { createDraft, awaiting, submitPick, resolve, fits, teamPeople, canFit, type DraftState } from '../../src/core/draft';
import { mulberry32, pick } from '../../src/core/rng';

const cards = (n: number) => Array.from({ length: n }, (_, i) => `c${i}`);

describe('draft with pair cards and captain mates', () => {
  it('captain mates count toward the team and leave fewer card slots', () => {
    // 4 隊長 + 2 位隊長隊友 + 14 張單人卡 = 20 人，每隊 5 人
    const s = createDraft(['A', 'B', 'C', 'D'], cards(14), mulberry32(1), { mates: { A: ['m1'], C: ['m2'] } });
    expect(s.teams[0].mates).toEqual(['m1']);
    expect(s.teams.map((t) => t.cap)).toEqual([3, 4, 3, 4]);
    expect(s.teams.map((_, i) => teamPeople(s, i))).toEqual([2, 1, 2, 1]);
  });

  it('caps count people: pair cards weigh 2', () => {
    const sizes = { c0: 2, c1: 2 };
    const s = createDraft(['A', 'B'], cards(6), mulberry32(2), { sizes }); // 2 + 8 = 10 人，每隊 5
    expect(s.teams.reduce((a, t) => a + t.cap, 0)).toBe(8);
  });

  it('canFit: pairs need even room left over', () => {
    expect(canFit([2, 2], [2, 2], 0, 2)).toBe(true);
    expect(canFit([2, 2], [2, 1, 1], 0, 1)).toBe(true); // 0 隊拿單人 → 剩 1,2；雙人放 1 隊
    expect(canFit([2, 1], [2, 1], 1, 1)).toBe(true);
    expect(canFit([2, 1], [2, 1], 0, 1)).toBe(false); // 0 隊拿單人後雙人卡沒地方放
    expect(canFit([1, 3], [2, 1, 1], 0, 2)).toBe(false); // 空位不夠
  });

  it('submitPick rejects a card that would make the rest impossible', () => {
    // 2 隊、各 2 格；卡：一張雙人、兩張單人
    let s = createDraft(['A', 'B'], ['p', 's1', 's2'], mulberry32(3), { sizes: { p: 2 } });
    s = { ...s, teams: s.teams.map((t) => ({ ...t, cap: 2 })) };
    s = submitPick(s, 0, 's1');
    // 0 隊已暗選單人，但還沒亮牌；1 隊仍可選
    expect(() => submitPick(s, 1, 's2')).not.toThrow();
    const r = resolve(submitPick(s, 1, 's2'), mulberry32(1));
    // 兩隊各拿單人後都剩 1 格，雙人卡放不下 → 後亮牌的那隊要重選
    expect(r.state.teams.map((t) => t.cards.length).sort()).toEqual([0, 1]);
    const loser = awaiting(r.state)[0];
    expect(r.state.teams[loser].cards).toEqual([]);
    expect(fits(r.state, loser, 's2')).toBe(false);
    expect(fits(r.state, loser, 'p')).toBe(true);
  });

  it('a full team cannot take a pair', () => {
    let s = createDraft(['A', 'B'], ['p', 's1', 's2', 's3'], mulberry32(3), { sizes: { p: 2 } });
    s = { ...s, teams: [{ ...s.teams[0], cap: 1 }, { ...s.teams[1], cap: 4 }] };
    expect(fits(s, 0, 'p')).toBe(false);
    expect(() => submitPick(s, 0, 'p')).toThrow();
  });

  it('random simulations with pairs and mates always finish with exact team sizes', () => {
    const rng = mulberry32(11);
    for (let trial = 0; trial < 200; trial++) {
      const k = 2 + Math.floor(rng() * 4);
      const captains = Array.from({ length: k }, (_, i) => `K${i}`);
      const mates: Record<string, string[]> = {};
      captains.forEach((c, i) => { if (rng() < 0.4) mates[c] = [`m${i}`]; });
      const nMates = Object.keys(mates).length;
      const nCards = 2 * k + Math.floor(rng() * 20);
      const ids = cards(nCards);
      const people = k + nMates + nCards; // 先當全部單人
      // 雙人卡數量不超過保守上限
      const tmin = Math.floor((people) / k);
      let cap = captains.reduce((a, c) => a + Math.max(0, Math.floor((tmin - 1 - (mates[c] ? 1 : 0)) / 2)), 0);
      const sizes: Record<string, number> = {};
      for (const c of ids) if (cap > 0 && rng() < 0.3) { sizes[c] = 2; cap--; }
      // 雙人卡讓總人數變多，重新確認上限仍成立（上限只會變大）
      let s: DraftState = createDraft(captains, ids, rng, { sizes, mates });
      let guard = 0;
      while (s.phase !== 'done' && guard++ < 500) {
        for (const t of awaiting(s)) {
          const ok = s.remaining.filter((c) => fits(s, t, c));
          expect(ok.length).toBeGreaterThan(0);
          s = submitPick(s, t, pick(ok, rng));
        }
        s = resolve(s, rng).state;
      }
      expect(s.phase).toBe('done');
      expect(s.teams.flatMap((t) => t.cards).sort()).toEqual([...ids].sort());
      const totals = s.teams.map((_, i) => teamPeople(s, i));
      expect(Math.max(...totals) - Math.min(...totals)).toBeLessThanOrEqual(1);
    }
  });
});
