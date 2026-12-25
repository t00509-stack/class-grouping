import { describe, it, expect } from 'vitest';
import { groupSizes, validSizes } from '../../src/core/groupSizes';
import { createDraft, awaiting, submitPick, allPicked, resolve, fits, teamPeople } from '../../src/core/draft';
import { bindFriends, pairCapacity } from '../../src/core/binding';
import { matchGroups } from '../../src/core/matching';
import { mulberry32 } from '../../src/core/rng';

const ids = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1).padStart(2, '0'));

describe('老師規定各組人數', () => {
  it('加起來要剛好，而且每組至少 2 人', () => {
    expect(validSizes(26, [6, 5, 4, 4, 4, 3])).toBe(true);
    expect(validSizes(26, [6, 5, 4, 4, 4, 4])).toBe(false);
    expect(validSizes(6, [5, 1])).toBe(false);
    expect(groupSizes(10, { by: 'sizes', sizes: [2, 5, 3] })).toEqual([2, 5, 3]);
    expect(() => groupSizes(10, { by: 'sizes', sizes: [5, 4] })).toThrow();
  });

  it('意願配對照規定的順序與人數分組', () => {
    const rng = mulberry32(4);
    for (const sizes of [[2, 7, 5, 6, 3], [8, 2, 2, 11], [12, 11]]) {
      const all = ids(sizes.reduce((a, s) => a + s, 0));
      const prefs = Object.fromEntries(all.map((s) => [s, all.filter((x) => x !== s && rng() < 0.2)]));
      const r = matchGroups(all, prefs, { by: 'sizes', sizes }, rng, 300);
      expect(r.groups.map((g) => g.length)).toEqual(sizes);
      expect(new Set(r.groups.flat()).size).toBe(all.length);
    }
  });

  it('雙人卡上限照每一隊的人數算', () => {
    expect(pairCapacity(14, 3, [0, 1, 0], [7, 4, 3])).toBe(3 + 1 + 1);
  });

  it('隊長選秀隨機玩完，每隊人數都等於規定（含好友綁定）', () => {
    const rng = mulberry32(11);
    for (let trial = 0; trial < 200; trial++) {
      const k = 2 + Math.floor(rng() * 5);
      const totals = Array.from({ length: k }, () => 2 + Math.floor(rng() * 6));
      const all = ids(totals.reduce((a, s) => a + s, 0));
      const captains = all.slice(0, k), players = all.slice(k);
      const prefs = Object.fromEntries(all.map((s) => [s, all.filter((x) => x !== s && rng() < 0.3)]));
      const b = bindFriends(captains, players, prefs, rng, totals);
      const bound = new Set([...Object.values(b.captainMates), ...b.pairs.flat()]);
      const singles = players.filter((s) => !bound.has(s));
      const sizes = Object.fromEntries(b.pairs.map((_, i) => [`p${i}`, 2]));
      const mates = Object.fromEntries(Object.entries(b.captainMates).map(([c, m]) => [c, [m]]));
      let s = createDraft(captains, [...singles, ...Object.keys(sizes)], rng, { sizes, mates, totals });
      for (let guard = 0; s.phase === 'picking' && guard < 500; guard++) {
        for (const t of awaiting(s)) {
          const ok = s.remaining.filter((c) => fits(s, t, c));
          if (ok.length) s = submitPick(s, t, ok[Math.floor(rng() * ok.length)]);
        }
        expect(allPicked(s)).toBe(true);
        s = resolve(s, rng).state;
      }
      expect(s.phase).toBe('done');
      expect(s.teams.map((_, i) => teamPeople(s, i))).toEqual(totals);
    }
  });
});
