import { EMBLEMS, type Emblem, type Rng, type StudentId } from './types';
import { groupSizes } from './groupSizes';
import { resolveContest, type Toss } from './jiaobei';
import { shuffle } from './rng';

/** cap：隊長和隊長隊友以外，還能放幾個人（雙人卡算 2 人） */
export interface Team { captain: StudentId; emblem: Emblem; cards: string[]; cap: number; mates?: StudentId[] }
export interface DraftState {
  round: number;
  teams: Team[];
  remaining: string[]; // 未被選走的 cardId
  picks: Record<number, string>; // teamIdx → 本輪暗選
  doneThisRound: number[]; // 本輪已拿到卡或被跳過的隊
  phase: 'picking' | 'done';
  sizes?: Record<string, number>; // 雙人卡 → 2；沒列出的是單人卡
}
export interface DraftOptions {
  sizes?: Record<string, number>;
  mates?: Record<StudentId, StudentId[]>; // 選卡前就跟隊長同隊的隊友
  totals?: number[]; // 老師規定的各隊總人數（含隊長），依隊伍順序；沒給就平均分配
}
export interface Resolution {
  assigned: { team: number; card: string }[];
  contests: { card: string; contenders: number[]; winner: number; tosses: Record<string, Toss> }[];
  destiny: { team: number; card: string }[]; // 天命分配
}

const clone = (s: DraftState): DraftState => ({
  ...s,
  teams: s.teams.map((t) => ({ ...t, cards: [...t.cards], ...(t.mates ? { mates: [...t.mates] } : {}) })),
  remaining: [...s.remaining],
  picks: { ...s.picks },
  doneThisRound: [...s.doneThisRound],
});

export const cardSize = (s: Pick<DraftState, 'sizes'>, card: string): number => s.sizes?.[card] ?? 1;
const used = (s: DraftState, team: number): number => s.teams[team].cards.reduce((a, c) => a + cardSize(s, c), 0);
/** 這一隊目前的人數（隊長＋隊長隊友＋已拿到的卡） */
export const teamPeople = (s: DraftState, team: number): number => 1 + (s.teams[team].mates?.length ?? 0) + used(s, team);
export const roomLeft = (s: DraftState, team: number): number => s.teams[team].cap - used(s, team);

/**
 * 這一隊拿走一張 size 人的卡之後，剩下的卡還能不能剛好放完。
 * rooms：各隊空位；remaining：所有還沒被拿走的卡的人數（包含這一張）。
 * 只有單人卡與雙人卡時，雙人卡張數 ≤ Σ floor(空位/2) 就一定放得完。
 */
export function canFit(rooms: number[], remaining: number[], team: number, size: number): boolean {
  if (size > (rooms[team] ?? 0)) return false;
  const r = rooms.map((x, i) => (i === team ? x - size : x));
  const rest = [...remaining];
  const at = rest.indexOf(size);
  if (at >= 0) rest.splice(at, 1);
  const pairs = rest.filter((x) => x >= 2).length;
  return pairs <= r.reduce((a, x) => a + Math.max(0, Math.floor(x / 2)), 0);
}

export function fits(s: DraftState, team: number, card: string): boolean {
  if (!s.remaining.includes(card)) return false;
  return canFit(s.teams.map((_, i) => roomLeft(s, i)), s.remaining.map((c) => cardSize(s, c)), team, cardSize(s, card));
}

export function createDraft(captains: StudentId[], cardIds: string[], rng: Rng, opts: DraftOptions = {}): DraftState {
  if (captains.length === 0) throw new Error('至少需要一位隊長');
  if (captains.length > EMBLEMS.length) throw new Error(`隊長最多 ${EMBLEMS.length} 位`);
  const sizes: Record<string, number> = {};
  for (const c of cardIds) if ((opts.sizes?.[c] ?? 1) > 1) sizes[c] = opts.sizes![c];
  const mateCount = (c: StudentId) => opts.mates?.[c]?.length ?? 0;
  const people = captains.length + captains.reduce((a, c) => a + mateCount(c), 0) + cardIds.reduce((a, c) => a + (sizes[c] ?? 1), 0);
  const fixed = opts.totals;
  if (fixed && fixed.length !== captains.length) throw new Error('隊伍數和規定的人數對不起來');
  const totals = groupSizes(people, fixed ? { by: 'sizes', sizes: fixed } : { by: 'count', count: captains.length });
  const pairs = Object.keys(sizes).length;
  // 老師規定人數就照規定，否則隨機分配各隊人數；確認雙人卡放得下（一般情況第一次就成立）
  let caps: number[] = [];
  for (let attempt = 0; attempt < 40; attempt++) {
    const order = fixed ? totals : shuffle(totals, rng);
    caps = captains.map((c, i) => order[i] - 1 - mateCount(c));
    if (caps.every((x) => x >= 0) && pairs <= caps.reduce((a, x) => a + Math.floor(x / 2), 0)) break;
    caps = [];
  }
  if (!caps.length) throw new Error('綁在一起的同學太多，放不進各隊的人數；請減少綁定');
  return {
    round: 1,
    teams: captains.map((captain, i) => ({
      captain, emblem: EMBLEMS[i], cards: [], cap: caps[i],
      ...(mateCount(captain) ? { mates: [...opts.mates![captain]] } : {}),
    })),
    remaining: [...cardIds],
    picks: {},
    doneThisRound: [],
    phase: cardIds.length === 0 ? 'done' : 'picking',
    ...(pairs ? { sizes } : {}),
  };
}

/** 本輪還需要選卡的隊（未滿員、尚未拿到卡、未被跳過） */
export function awaiting(s: DraftState): number[] {
  if (s.phase !== 'picking') return [];
  return s.teams
    .map((_, i) => (roomLeft(s, i) > 0 && !s.doneThisRound.includes(i) ? i : -1))
    .filter((i) => i >= 0);
}

export function submitPick(s: DraftState, team: number, card: string): DraftState {
  if (s.phase !== 'picking') throw new Error('選卡已結束');
  if (!s.remaining.includes(card)) throw new Error('這張卡已經被選走了');
  if (!awaiting(s).includes(team)) throw new Error('這一隊本輪不需要選卡');
  if (!fits(s, team, card)) throw new Error('這張卡現在放不進你的隊伍，請換一張');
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

/** 天命分配：雙人卡先放進空位最多的隊，單人卡再隨機分給人數最少、未滿員的隊 */
function dealDestiny(s: DraftState, rng: Rng): { team: number; card: string }[] {
  const out: { team: number; card: string }[] = [];
  const shuffled = shuffle(s.remaining, rng);
  const ordered = [...shuffled.filter((c) => cardSize(s, c) > 1), ...shuffled.filter((c) => cardSize(s, c) <= 1)];
  for (const card of ordered) {
    const size = cardSize(s, card);
    const all = s.teams.map((_, i) => i);
    const open = all.filter((i) => roomLeft(s, i) >= size);
    const pool = open.length ? open : all;
    const key = (i: number) => (size > 1 ? -roomLeft(s, i) : teamPeople(s, i));
    const best = Math.min(...pool.map(key));
    const ties = pool.filter((i) => key(i) === best);
    const team = ties[Math.floor(rng() * ties.length)];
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
  for (const [card, wanted] of byCard) {
    // 前面亮牌的結果可能讓這張卡放不進某隊（雙人卡），那一隊要重選
    const teams = wanted.filter((t) => fits(n, t, card));
    if (teams.length === 0) continue;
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

/** Firebase 會丟掉空陣列／空物件，讀回來時補齊 */
export function normalizeDraft(s: DraftState): DraftState {
  return {
    round: s.round ?? 1,
    teams: (s.teams ?? []).map((t) => ({ ...t, cards: t.cards ?? [], ...(t.mates?.length ? { mates: t.mates } : {}) })),
    remaining: s.remaining ?? [],
    picks: s.picks ?? {},
    doneThisRound: s.doneThisRound ?? [],
    phase: s.phase ?? 'picking',
    ...(s.sizes ? { sizes: s.sizes } : {}),
  };
}
