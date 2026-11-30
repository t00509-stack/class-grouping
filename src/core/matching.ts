import type { MatchResult, Prefs, Rng, SizeSpec, StudentId } from './types';
import { groupSizes, decomposeSize } from './groupSizes';
import { sanitizePrefs, pairScore, directed, unchosen } from './preferences';
import { shuffle } from './rng';

export const FALLBACK_BONUS = 20;
const CROSS_UNIT_WEIGHT = 0.5;

function unitScore(unit: StudentId[], prefs: Prefs): number {
  let s = 0;
  for (let i = 0; i < unit.length; i++)
    for (let j = i + 1; j < unit.length; j++) s += pairScore(prefs, unit[i], unit[j]);
  return s;
}

/** 大組分數：跨單位配對 ×0.5，加上沒人選的學生和志願中的人同組的獎勵 */
function groupScore(groupUnits: StudentId[][], prefs: Prefs, lonely: Set<StudentId>): number {
  let s = 0;
  for (let a = 0; a < groupUnits.length; a++)
    for (let b = a + 1; b < groupUnits.length; b++)
      for (const x of groupUnits[a]) for (const y of groupUnits[b]) s += pairScore(prefs, x, y) * CROSS_UNIT_WEIGHT;
  const members = groupUnits.flat();
  for (const x of members) {
    if (!lonely.has(x)) continue;
    if (members.some((y) => y !== x && directed(prefs, x, y) > 0)) s += FALLBACK_BONUS;
  }
  return s;
}

/** 整體分數（供遙控頁拖曳微調時即時顯示） */
export function scoreAssignment(
  groups: StudentId[][],
  units: StudentId[][],
  prefs: Prefs,
  present: StudentId[],
): number {
  const p = sanitizePrefs(prefs, present);
  const lonely = new Set(unchosen(p, present));
  const unitOf = new Map<StudentId, number>();
  units.forEach((u, i) => u.forEach((s) => unitOf.set(s, i)));
  let total = 0;
  for (const g of groups) {
    for (let i = 0; i < g.length; i++)
      for (let j = i + 1; j < g.length; j++) {
        const same = unitOf.get(g[i]) !== undefined && unitOf.get(g[i]) === unitOf.get(g[j]);
        total += pairScore(p, g[i], g[j]) * (same ? 1 : CROSS_UNIT_WEIGHT);
      }
    for (const x of g) {
      if (lonely.has(x) && g.some((y) => y !== x && directed(p, x, y) > 0)) total += FALLBACK_BONUS;
    }
  }
  return total;
}

function buildUnits(order: StudentId[], slots: number[], prefs: Prefs, rng: Rng): StudentId[][] {
  const free = new Set(order);
  const units: StudentId[][] = slots.map(() => []);
  const idx = (s: StudentId) => order.indexOf(s);

  // 所有配對依分數由高到低（同分依隨機順序）
  const pairs: { a: StudentId; b: StudentId; s: number }[] = [];
  for (let i = 0; i < order.length; i++)
    for (let j = i + 1; j < order.length; j++) {
      const s = pairScore(prefs, order[i], order[j]);
      if (s > 0) pairs.push({ a: order[i], b: order[j], s });
    }
  pairs.sort((x, y) => y.s - x.s || idx(x.a) - idx(y.a) || idx(x.b) - idx(y.b));

  // 三人槽：最佳配對 + 對這兩人 directed 總和最高的第三人
  slots.forEach((size, u) => {
    if (size !== 3) return;
    const best = pairs.find((p) => free.has(p.a) && free.has(p.b));
    if (!best) return;
    free.delete(best.a); free.delete(best.b);
    let third: StudentId | null = null;
    let thirdScore = 0;
    for (const c of order) {
      if (!free.has(c)) continue;
      const sc = directed(prefs, c, best.a) + directed(prefs, c, best.b);
      if (sc > thirdScore) { thirdScore = sc; third = c; }
    }
    units[u] = [best.a, best.b];
    if (third) { free.delete(third); units[u].push(third); }
  });

  // 二人槽
  slots.forEach((size, u) => {
    if (size !== 2) return;
    const best = pairs.find((p) => free.has(p.a) && free.has(p.b));
    if (!best) return;
    free.delete(best.a); free.delete(best.b);
    units[u] = [best.a, best.b];
  });

  // 剩下的人隨機補位
  const rest = shuffle([...free], rng);
  slots.forEach((size, u) => {
    while (units[u].length < size && rest.length) units[u].push(rest.pop()!);
  });
  return units;
}

function improveUnits(units: StudentId[][], prefs: Prefs, rng: Rng, iterations: number): void {
  if (units.length < 2) return;
  const scores = units.map((u) => unitScore(u, prefs));
  for (let it = 0; it < iterations; it++) {
    const a = Math.floor(rng() * units.length);
    let b = Math.floor(rng() * (units.length - 1));
    if (b >= a) b++;
    const ua = units[a], ub = units[b];
    if (!ua.length || !ub.length) continue;
    const i = Math.floor(rng() * ua.length), j = Math.floor(rng() * ub.length);
    [ua[i], ub[j]] = [ub[j], ua[i]];
    const na = unitScore(ua, prefs), nb = unitScore(ub, prefs);
    if (na + nb >= scores[a] + scores[b]) { scores[a] = na; scores[b] = nb; }
    else [ua[i], ub[j]] = [ub[j], ua[i]];
  }
}

export function matchGroups(
  present: StudentId[],
  prefs: Prefs,
  spec: SizeSpec,
  rng: Rng,
  iterations = 4000,
): MatchResult {
  const n = present.length;
  if (n === 0) return { units: [], groups: [], needsReview: [] };
  const p = sanitizePrefs(prefs, present);
  const lonely = new Set(unchosen(p, present));
  const sizes = groupSizes(n, spec);
  const groupSlots = sizes.map(decomposeSize);
  const unitSlots = groupSlots.flat();

  const order = shuffle(present, rng);
  const units = buildUnits(order, unitSlots, p, rng);
  improveUnits(units, p, rng, iterations);

  // 合成大組：每組依槽位尺寸貪婪挑單位
  const pool = units.map((u, i) => ({ u, i }));
  const used = new Set<number>();
  const groupUnits: StudentId[][][] = groupSlots.map(() => []);
  groupSlots.forEach((slots, g) => {
    for (const size of slots) {
      let best = -1, bestGain = -Infinity;
      for (const { u, i } of pool) {
        if (used.has(i) || u.length !== size) continue;
        const gain = groupScore([...groupUnits[g], u], p, lonely) - groupScore(groupUnits[g], p, lonely);
        if (gain > bestGain) { bestGain = gain; best = i; }
      }
      if (best >= 0) { used.add(best); groupUnits[g].push(units[best]); }
    }
  });

  // 局部搜尋：交換兩組中尺寸相同的單位
  if (groupUnits.length >= 2) {
    const gScores = groupUnits.map((g) => groupScore(g, p, lonely));
    for (let it = 0; it < iterations; it++) {
      const a = Math.floor(rng() * groupUnits.length);
      let b = Math.floor(rng() * (groupUnits.length - 1));
      if (b >= a) b++;
      const ga = groupUnits[a], gb = groupUnits[b];
      if (!ga.length || !gb.length) continue;
      const i = Math.floor(rng() * ga.length);
      const cands = gb.map((u, j) => (u.length === ga[i].length ? j : -1)).filter((j) => j >= 0);
      if (!cands.length) continue;
      const j = cands[Math.floor(rng() * cands.length)];
      [ga[i], gb[j]] = [gb[j], ga[i]];
      const na = groupScore(ga, p, lonely), nb = groupScore(gb, p, lonely);
      if (na + nb >= gScores[a] + gScores[b]) { gScores[a] = na; gScores[b] = nb; }
      else [ga[i], gb[j]] = [gb[j], ga[i]];
    }
  }

  const groups = groupUnits.map((g) => g.flat()).filter((g) => g.length > 0);
  const groupOf = new Map<StudentId, StudentId[]>();
  groups.forEach((g) => g.forEach((s) => groupOf.set(s, g)));
  const needsReview = present.filter((s) => {
    if (p[s].length === 0) return true;
    if (!lonely.has(s)) return false;
    return !groupOf.get(s)!.some((y) => y !== s && directed(p, s, y) > 0);
  });

  return { units: units.filter((u) => u.length > 0), groups, needsReview };
}
