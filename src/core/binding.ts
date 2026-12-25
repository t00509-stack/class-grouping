import type { Prefs, Rng, StudentId } from './types';
import { groupSizes } from './groupSizes';
import { pairScore, sanitizePrefs } from './preferences';
import { shuffle } from './rng';

/** 隊長選卡前的綁定：隊長帶一位互選的隊友；其他互選的兩人合成一張雙人卡 */
export interface Binding {
  captainMates: Record<StudentId, StudentId>;
  pairs: [StudentId, StudentId][];
}

/**
 * 保證放得下的雙人卡數量：用最小隊伍人數保守估計，
 * 不論之後各隊人數怎麼分配，每隊空位 r 都至少能放 floor(r/2) 張雙人卡。
 * 老師規定了各隊人數（fixed）時，直接照每一隊的人數算。
 */
export function pairCapacity(people: number, teams: number, mates: number[], fixed?: number[]): number {
  if (fixed) return mates.reduce((sum, m, i) => sum + Math.max(0, Math.floor((fixed[i] - 1 - m) / 2)), 0);
  const totals = groupSizes(people, { by: 'count', count: teams });
  const tmin = Math.min(...totals);
  return mates.reduce((sum, m) => sum + Math.max(0, Math.floor((tmin - 1 - m) / 2)), 0);
}

const isMutual = (p: Prefs, a: StudentId, b: StudentId) => (p[a] ?? []).includes(b) && (p[b] ?? []).includes(a);

export function bindFriends(captains: StudentId[], players: StudentId[], prefs: Prefs, rng: Rng, fixed?: number[]): Binding {
  const p = sanitizePrefs(prefs, [...captains, ...players]);
  // 同分時依隨機順序，不偏袒座號
  const order = new Map(shuffle([...captains, ...players], rng).map((s, i) => [s, i]));
  const byScore = (x: { a: StudentId; b: StudentId; s: number }, y: { a: StudentId; b: StudentId; s: number }) =>
    y.s - x.s || order.get(x.a)! - order.get(y.a)! || order.get(x.b)! - order.get(y.b)!;
  const taken = new Set<StudentId>();

  const captainMates: Record<StudentId, StudentId> = {};
  const capEdges = captains.flatMap((a) => players.filter((b) => isMutual(p, a, b)).map((b) => ({ a, b, s: pairScore(p, a, b) })));
  for (const e of capEdges.sort(byScore)) {
    if (taken.has(e.a) || taken.has(e.b)) continue;
    captainMates[e.a] = e.b;
    taken.add(e.a); taken.add(e.b);
  }

  const people = captains.length + players.length;
  const limit = pairCapacity(people, captains.length, captains.map((c) => (captainMates[c] ? 1 : 0)), fixed);
  const rest = players.filter((s) => !taken.has(s));
  const edges: { a: StudentId; b: StudentId; s: number }[] = [];
  for (let i = 0; i < rest.length; i++)
    for (let j = i + 1; j < rest.length; j++)
      if (isMutual(p, rest[i], rest[j])) edges.push({ a: rest[i], b: rest[j], s: pairScore(p, rest[i], rest[j]) });
  const pairs: [StudentId, StudentId][] = [];
  for (const e of edges.sort(byScore)) {
    if (pairs.length >= limit) break;
    if (taken.has(e.a) || taken.has(e.b)) continue;
    pairs.push([e.a, e.b]);
    taken.add(e.a); taken.add(e.b);
  }
  return { captainMates, pairs };
}
