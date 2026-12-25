import type { Rng, StudentId } from './types';
import { pick, shuffle } from './rng';

/** 聖筊：一平一凸（允）；笑筊：兩平；陰筊：兩凸 */
export type Toss = '聖筊' | '笑筊' | '陰筊';

export function resolveContest(contenders: string[], rng: Rng): { winner: string; tosses: Record<string, Toss> } {
  if (contenders.length === 0) throw new Error('resolveContest: 沒有競爭者');
  const winner = pick(contenders, rng);
  const tosses: Record<string, Toss> = {};
  for (const c of contenders) tosses[c] = c === winner ? '聖筊' : rng() < 0.5 ? '笑筊' : '陰筊';
  return { winner, tosses };
}

export function breakTie(candidates: StudentId[], slots: number, rng: Rng): StudentId[] {
  return shuffle(candidates, rng).slice(0, Math.max(0, Math.min(slots, candidates.length)));
}
