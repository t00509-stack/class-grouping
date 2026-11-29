import type { Prefs, StudentId } from './types';

export const MUTUAL_BONUS = 5;

/** 移除自己、重複和缺席者，保留原順序；沒送出的人得到 [] */
export function sanitizePrefs(prefs: Prefs, present: StudentId[]): Prefs {
  const here = new Set(present);
  const out: Prefs = {};
  for (const s of present) {
    const seen = new Set<StudentId>();
    out[s] = (prefs[s] ?? []).filter((t) => {
      if (t === s || !here.has(t) || seen.has(t)) return false;
      seen.add(t);
      return true;
    });
  }
  return out;
}

/** b 在 a 志願中第 r 位（0 起算）→ 10/(r+1)；不在 → 0 */
export function directed(prefs: Prefs, a: StudentId, b: StudentId): number {
  const r = (prefs[a] ?? []).indexOf(b);
  return r < 0 ? 0 : 10 / (r + 1);
}

export function pairScore(prefs: Prefs, a: StudentId, b: StudentId): number {
  const ab = directed(prefs, a, b);
  const ba = directed(prefs, b, a);
  return ab + ba + (ab > 0 && ba > 0 ? MUTUAL_BONUS : 0);
}

/** 沒有出現在任何人志願裡的學生 */
export function unchosen(prefs: Prefs, present: StudentId[]): StudentId[] {
  const chosen = new Set<StudentId>();
  for (const s of present) for (const t of prefs[s] ?? []) if (t !== s) chosen.add(t);
  return present.filter((s) => !chosen.has(s));
}
