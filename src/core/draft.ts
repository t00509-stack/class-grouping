import { EMBLEMS, type Emblem, type Rng, type StudentId } from './types';
import { groupSizes } from './groupSizes';
import { resolveContest, type Toss } from './jiaobei';
import { shuffle } from './rng';

export interface Team { captain: StudentId; emblem: Emblem; cards: string[]; cap: number }
export interface DraftState {
  round: number;
  teams: Team[];
  remaining: string[]; // 未被選走的 cardId
  picks: Record<number, string>; // teamIdx → 本輪暗選
  doneThisRound: number[]; // 本輪已拿到卡或被跳過的隊
  phase: 'picking' | 'done';
}
export interface Resolution {
  assigned: { team: number; card: string }[];
  contests: { card: string; contenders: number[]; winner: number; tosses: Record<string, Toss> }[];
  destiny: { team: number; card: string }[]; // 天命分配
}

const clone = (s: DraftState): DraftState => ({
  ...s,
  teams: s.teams.map((t) => ({ ...t, cards: [...t.cards] })),
  remaining: [...s.remaining],
  picks: { ...s.picks },
  doneThisRound: [...s.doneThisRound],
});

export function createDraft(captains: StudentId[], cardIds: string[], rng: Rng): DraftState {
  if (captains.length === 0) throw new Error('至少需要一位隊長');
  if (captains.length > EMBLEMS.length) throw new Error(`隊長最多 ${EMBLEMS.length} 位`);
  const totals = groupSizes(captains.length + cardIds.length, { by: 'count', count: captains.length });
  const caps = shuffle(totals.map((t) => t - 1), rng);
  return {
    round: 1,
    teams: captains.map((captain, i) => ({ captain, emblem: EMBLEMS[i], cards: [], cap: caps[i] })),
    remaining: [...cardIds],
    picks: {},
    doneThisRound: [],
    phase: cardIds.length === 0 ? 'done' : 'picking',
  };
}

/** 本輪還需要選卡的隊（未滿員、尚未拿到卡、未被跳過） */
export function awaiting(s: DraftState): number[] {
  if (s.phase !== 'picking') return [];
  return s.teams
    .map((t, i) => (t.cards.length < t.cap && !s.doneThisRound.includes(i) ? i : -1))
    .filter((i) => i >= 0);
}

export function submitPick(s: DraftState, team: number, card: string): DraftState {
  if (s.phase !== 'picking') throw new Error('選卡已結束');
  if (!s.remaining.includes(card)) throw new Error('這張卡已經被選走了');
  if (!awaiting(s).includes(team)) throw new Error('這一隊本輪不需要選卡');
  const n = clone(s);
  n.picks[team] = card;
  return n;
}

export function skipTeam(s: DraftState, team: number): DraftState {
  const n = clone(s);
  delete n.picks[team];
  if (!n.doneThisRound.includes(team)) n.doneThisRound.push(team);
  return n;
}

export function allPicked(s: DraftState): boolean {
  return s.phase === 'picking' && awaiting(s).every((t) => s.picks[t] !== undefined);
}

function give(s: DraftState, team: number, card: string) {
  s.teams[team].cards.push(card);
  s.remaining = s.remaining.filter((c) => c !== card);
}

/** 天命分配：把剩下的卡隨機分給人數最少、未滿員的隊伍 */
function dealDestiny(s: DraftState, rng: Rng): { team: number; card: string }[] {
  const out: { team: number; card: string }[] = [];
  for (const card of shuffle(s.remaining, rng)) {
    const open = s.teams.map((_, i) => i).filter((i) => s.teams[i].cards.length < s.teams[i].cap);
    const pool = open.length ? open : s.teams.map((_, i) => i);
    const min = Math.min(...pool.map((i) => s.teams[i].cards.length));
    const fewest = pool.filter((i) => s.teams[i].cards.length === min);
    const team = fewest[Math.floor(rng() * fewest.length)];
    give(s, team, card);
    out.push({ team, card });
  }
  s.phase = 'done';
  s.picks = {};
  return out;
}

export function resolve(s: DraftState, rng: Rng): { state: DraftState; resolution: Resolution } {
  const n = clone(s);
  const resolution: Resolution = { assigned: [], contests: [], destiny: [] };
  if (n.phase === 'done') return { state: n, resolution };

  const byCard = new Map<string, number[]>();
  for (const t of awaiting(n)) {
    const c = n.picks[t];
    if (c === undefined || !n.remaining.includes(c)) continue;
    byCard.set(c, [...(byCard.get(c) ?? []), t]);
  }
  for (const [card, teams] of byCard) {
    let winner = teams[0];
    if (teams.length > 1) {
      const r = resolveContest(teams.map(String), rng);
      winner = Number(r.winner);
      resolution.contests.push({ card, contenders: teams, winner, tosses: r.tosses });
    }
    give(n, winner, card);
    n.doneThisRound.push(winner);
    resolution.assigned.push({ team: winner, card });
  }
  n.picks = {};

  if (n.remaining.length === 0) { n.phase = 'done'; return { state: n, resolution }; }

  if (awaiting(n).length === 0) {
    n.round += 1;
    n.doneThisRound = [];
    const open = awaiting(n);
    if (open.length === 0 || n.remaining.length < open.length || open.length === 1) {
      resolution.destiny = dealDestiny(n, rng);
    }
  }
  return { state: n, resolution };
}
