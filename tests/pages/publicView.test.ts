import { describe, it, expect } from 'vitest';
import { toPublicGroups } from '../../src/pages/remote/publicView';
import type { MatchResult } from '../../src/core/types';

const roster = { '01': '甲', '02': '乙', '03': '丙', '04': '丁', '05': '戊' };

describe('toPublicGroups', () => {
  it('outputs emblem + names only, no needsReview, scores, ids or prefs (Review Focus 5)', () => {
    const r: MatchResult = { units: [['03', '01'], ['02', '04'], ['05']], groups: [['03', '01', '05'], ['04', '02']], needsReview: ['05'] };
    const out = toPublicGroups(r, roster);
    expect(out).toEqual([
      { emblem: '梅', label: '第一組', members: ['甲', '丙', '戊'] },
      { emblem: '蘭', label: '第二組', members: ['乙', '丁'] },
    ]);
    const json = JSON.stringify(out);
    expect(json).not.toMatch(/needsReview|score|prefs|units|"0[1-5]"/);
  });
  it('cycles emblems beyond six groups', () => {
    const groups = Array.from({ length: 8 }, (_, i) => [String(i + 1).padStart(2, '0')]);
    const r8 = Object.fromEntries(groups.flat().map((s) => [s, `S${s}`]));
    const out = toPublicGroups({ units: groups, groups, needsReview: [] }, r8);
    expect(out.map((g) => g.emblem)).toEqual(['梅', '蘭', '竹', '菊', '松', '荷', '梅', '蘭']);
    expect(out[7].label).toBe('第八組');
  });
});

import { toPublicDraft, buildReveal } from '../../src/pages/remote/publicView';
import { createDraft, submitPick, resolve, awaiting, fits, type DraftState } from '../../src/core/draft';
import { mulberry32, pick } from '../../src/core/rng';

describe('toPublicDraft / buildReveal', () => {
  const captains = ['01', '02'];
  const cards = ['k1', 'k2', 'k3', 'k4'];
  const cardOwner = { k1: '03', k2: '04', k3: '05', k4: '06' };
  const roster6 = { '01': '甲', '02': '乙', '03': '丙', '04': '丁', '05': '戊', '06': '己' };

  function finished(): DraftState {
    const rng = mulberry32(2);
    let s = createDraft(captains, cards, rng);
    while (s.phase !== 'done') {
      for (const t of [0, 1]) if (s.teams[t].cards.length < s.teams[t].cap && !s.doneThisRound.includes(t)) s = submitPick(s, t, pick(s.remaining, rng));
      s = resolve(s, rng).state;
    }
    return s;
  }

  it('public draft contains no cardOwner and no student ids (Review Focus 5)', () => {
    const s = createDraft(captains, cards, mulberry32(1));
    const pub = toPublicDraft(s, { '01': '甲', '02': '乙' }, 3);
    const json = JSON.stringify(pub);
    expect(json).not.toMatch(/cardOwner|"0[1-6]"|丙|丁|戊|己/);
    expect(pub.teams.map((t) => t.captainName)).toEqual(['甲', '乙']);
    expect(pub.seq).toBe(3);
    expect(pub.waitingTeams).toEqual([0, 1]);
  });

  it('buildReveal throws before the draft is done', () => {
    const s = createDraft(captains, cards, mulberry32(1));
    expect(() => buildReveal(s, cardOwner, roster6)).toThrow();
  });

  it('buildReveal publishes names only, never card ids (could reveal who was dealt last)', () => {
    const r = buildReveal(finished(), cardOwner, roster6);
    expect(JSON.stringify(r)).not.toMatch(/cardId|k[1-4]/);
  });

  it('buildReveal maps cards to names, sorted by seat (never pick order)', () => {
    const s = finished();
    const r = buildReveal(s, cardOwner, roster6);
    expect(r.map((t) => t.captainName)).toEqual(['甲', '乙']);
    const all = r.flatMap((t) => t.members.map((m) => m.name)).sort();
    expect(all).toEqual(['丁', '丙', '己', '戊'].sort());
    for (const t of r) {
      const seats = t.members.map((m) => Object.keys(roster6).find((k) => roster6[k as keyof typeof roster6] === m.name)!);
      expect(seats).toEqual([...seats].sort());
    }
  });
});

import { normalizeMatchDraft, normalizePublicState } from '../../src/pages/remote/publicView';

describe('normalizers (Firebase drops empty arrays)', () => {
  it('normalizeMatchDraft restores emptied groups as []', () => {
    // Firebase 讀回：中間的空組變成洞，最後的空組直接消失
    const fromDb = { units: [['01', '02']], groups: [['01', '02'], undefined, ['03']] as unknown as string[][] };
    const d = normalizeMatchDraft(fromDb as never, 4);
    expect(d.groups).toEqual([['01', '02'], [], ['03'], []]);
    expect(d.needsReview).toEqual([]);
    expect(() => d.groups.findIndex((g) => g.includes('03'))).not.toThrow();
  });
  it('normalizePublicState fills reveal members and team card lists', () => {
    const s = normalizePublicState({ scene: 'finale', reveal: [{ emblem: '梅', captainName: '甲' } as never], draft: { teams: [{ emblem: '梅', captainName: '甲', cap: 0 }] } as never });
    expect(s.reveal![0].members).toEqual([]);
    expect(s.draft!.teams[0].cardIds).toEqual([]);
    expect(s.draft!.waitingTeams).toEqual([]);
    expect(s.cards).toEqual([]);
  });
});

describe('pair cards and captain mates', () => {
  const roster = { '01': '甲', '02': '乙', '03': '丙', '04': '丁', '05': '戊', '06': '己', '07': '庚', '08': '辛' };
  const cardOwner = { p: ['04', '07'], k1: '05', k2: '06', k3: '08' };

  function finished(): DraftState {
    const rng = mulberry32(5);
    let s = createDraft(['01', '02'], ['p', 'k1', 'k2', 'k3'], rng, { sizes: { p: 2 }, mates: { '01': ['03'] } });
    let guard = 0;
    while (s.phase !== 'done' && guard++ < 50) {
      for (const t of awaiting(s)) s = submitPick(s, t, pick(s.remaining.filter((c) => fits(s, t, c)), rng));
      s = resolve(s, rng).state;
    }
    return s;
  }

  it('public draft counts people (pair = 2, mate included) without exposing the mate', () => {
    const s = createDraft(['01', '02'], ['p', 'k1', 'k2', 'k3'], mulberry32(1), { sizes: { p: 2 }, mates: { '01': ['03'] } });
    const pub = toPublicDraft(s, roster, 1);
    expect(pub.teams.map((t) => t.people)).toEqual([2, 1]);
    expect(pub.teams.map((t) => t.total)).toEqual([4, 4]);
    expect(JSON.stringify(pub)).not.toMatch(/"03"|丙|mates/);
  });

  it('reveal includes the captain mate and both pair members, sorted by seat', () => {
    const r = buildReveal(finished(), cardOwner, roster);
    expect(r[0].members.map((m) => m.name)).toContain('丙');
    const all = r.flatMap((t) => t.members.map((m) => m.name)).sort();
    expect(all).toEqual(['丙', '丁', '戊', '己', '庚', '辛'].sort());
    const pairTeam = r.find((t) => t.members.some((m) => m.name === '丁'))!;
    expect(pairTeam.members.map((m) => m.name)).toContain('庚');
    expect(r.map((t) => t.members.length + 1)).toEqual([4, 4]);
  });
});
