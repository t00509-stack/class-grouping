import { describe, it, expect } from 'vitest';
import { createDraft, awaiting, submitPick, skipTeam, allPicked, resolve, type DraftState } from '../../src/core/draft';
import { mulberry32, pick } from '../../src/core/rng';

const cards = (n: number) => Array.from({ length: n }, (_, i) => `c${i}`);
const caps = ['A', 'B', 'C', 'D'];

describe('draft', () => {
  it('caps sum to card count and team sizes differ by <=1', () => {
    const s = createDraft(caps, cards(25), mulberry32(1));
    expect(s.teams.reduce((a, t) => a + t.cap, 0)).toBe(25);
    const sizes = s.teams.map((t) => t.cap + 1);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
    expect(s.teams.map((t) => t.emblem)).toEqual(['梅', '蘭', '竹', '菊']);
  });

  it('a round without collisions gives each team one card and advances', () => {
    let s = createDraft(caps, cards(24), mulberry32(1));
    s.teams.forEach((_, i) => { s = submitPick(s, i, `c${i}`); });
    expect(allPicked(s)).toBe(true);
    const r = resolve(s, mulberry32(2));
    expect(r.state.teams.map((t) => t.cards.length)).toEqual([1, 1, 1, 1]);
    expect(r.state.round).toBe(2);
    expect(r.resolution.contests).toEqual([]);
    expect(r.state.remaining.length).toBe(20);
  });

  it('collision: winner gets the card, loser re-picks in the same round', () => {
    let s = createDraft(caps, cards(24), mulberry32(1));
    s = submitPick(s, 0, 'c0');
    s = submitPick(s, 1, 'c0');
    s = submitPick(s, 2, 'c2');
    s = submitPick(s, 3, 'c3');
    const r = resolve(s, mulberry32(4));
    const c = r.resolution.contests[0];
    expect(c.card).toBe('c0');
    expect(c.contenders.sort()).toEqual([0, 1]);
    const loser = c.winner === 0 ? 1 : 0;
    expect(r.state.teams[c.winner].cards).toEqual(['c0']);
    expect(awaiting(r.state)).toEqual([loser]);
    expect(r.state.round).toBe(1);
    expect(c.tosses[String(c.winner)]).toBe('聖筊');
    const s2 = submitPick(r.state, loser, 'c5');
    const r2 = resolve(s2, mulberry32(5));
    expect(r2.state.round).toBe(2);
    expect(r2.state.teams[loser].cards).toEqual(['c5']);
  });

  it('rejects a card that is not remaining', () => {
    const s = createDraft(caps, cards(8), mulberry32(1));
    expect(() => submitPick(s, 0, 'nope')).toThrow();
  });

  it('full random simulation ends done, every card owned once, sizes within 1', () => {
    const rng = mulberry32(3);
    let s: DraftState = createDraft(caps, cards(26), rng);
    let guard = 0;
    while (s.phase !== 'done' && guard++ < 500) {
      for (const t of awaiting(s)) s = submitPick(s, t, pick(s.remaining, rng));
      s = resolve(s, rng).state;
    }
    expect(s.phase).toBe('done');
    const owned = s.teams.flatMap((t) => t.cards);
    expect(owned.sort()).toEqual(cards(26).sort());
    const sizes = s.teams.map((t) => t.cards.length + 1);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
  });

  it('skipTeam removes the team from awaiting and the draft continues', () => {
    let s = createDraft(['A', 'B', 'C'], cards(9), mulberry32(1));
    s = skipTeam(s, 2);
    expect(awaiting(s)).toEqual([0, 1]);
    s = submitPick(s, 0, 'c0');
    s = submitPick(s, 1, 'c1');
    expect(allPicked(s)).toBe(true);
    const r = resolve(s, mulberry32(1));
    expect(r.state.round).toBe(2);
    expect(awaiting(r.state)).toEqual([0, 1, 2]);
  });

  it('skipping everyone still advances (no deadlock)', () => {
    let s = createDraft(['A', 'B'], cards(4), mulberry32(1));
    s = skipTeam(skipTeam(s, 0), 1);
    expect(allPicked(s)).toBe(true);
    expect(resolve(s, mulberry32(1)).state.round).toBe(2);
  });

  it('destiny: when only one team is not full, the rest is dealt automatically', () => {
    let s = createDraft(['A', 'B', 'C'], cards(3), mulberry32(1)); // caps 1,1,1
    s = skipTeam(s, 2);
    s = submitPick(s, 0, 'c0');
    s = submitPick(s, 1, 'c1');
    const r = resolve(s, mulberry32(1));
    expect(r.resolution.destiny).toEqual([{ team: 2, card: 'c2' }]);
    expect(r.state.phase).toBe('done');
  });

  it('destiny: remaining fewer than awaiting at round start', () => {
    const base = createDraft(['A', 'B', 'C'], cards(4), mulberry32(1));
    // 手動做出：剩 1 張卡、3 隊都未滿員、本輪全部跳過
    const s: DraftState = {
      ...base,
      teams: base.teams.map((t) => ({ ...t, cap: 2, cards: [] })),
      remaining: ['c0'],
      doneThisRound: [0, 1, 2],
    };
    const r = resolve(s, mulberry32(1));
    expect(r.resolution.destiny.length).toBe(1);
    expect(r.state.phase).toBe('done');
  });
});
