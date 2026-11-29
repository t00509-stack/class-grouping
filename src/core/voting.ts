import type { StudentId } from './types';

export interface Tally {
  counts: Record<StudentId, number>;
  elected: StudentId[];
  tie: { candidates: StudentId[]; slots: number } | null;
}

/** 計票：每人最多 n 票、不能投自己、不能重複、只能投 eligible（缺席者不能投也不能被投） */
export function tallyVotes(votes: Record<StudentId, StudentId[]>, n: number, eligible: StudentId[]): Tally {
  const ok = new Set(eligible);
  const counts: Record<StudentId, number> = {};
  for (const voter of Object.keys(votes).sort()) {
    if (!ok.has(voter)) continue;
    const seen = new Set<StudentId>();
    for (const c of votes[voter] ?? []) {
      if (seen.size >= n) break;
      if (c === voter || !ok.has(c) || seen.has(c)) continue;
      seen.add(c);
      counts[c] = (counts[c] ?? 0) + 1;
    }
  }
  const ranked = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
  if (ranked.length <= n) return { counts, elected: ranked, tie: null };
  const cutoff = counts[ranked[n - 1]];
  const elected = ranked.filter((c) => counts[c] > cutoff);
  const tied = ranked.filter((c) => counts[c] === cutoff);
  const slots = n - elected.length;
  if (tied.length === slots) return { counts, elected: [...elected, ...tied], tie: null };
  return { counts, elected, tie: { candidates: tied, slots } };
}

export function replaceCaptain(elected: StudentId[], out: StudentId, inn: StudentId): StudentId[] {
  if (!elected.includes(out)) throw new Error(`${out} 不是目前的隊長`);
  if (elected.includes(inn)) throw new Error(`${inn} 已經是隊長`);
  return elected.map((c) => (c === out ? inn : c));
}
