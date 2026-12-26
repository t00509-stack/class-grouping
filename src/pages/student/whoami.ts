import type { StudentId } from '../../core/types';

/**
 * 同一台平板可能輪流給好幾位同學用，資料庫只認得「這台裝置」，
 * 所以另外在這個分頁記住現在是哪一位（重新整理、手機休眠後還在；重新掃碼開新分頁就會再問一次）。
 */
const key = (code: string) => `class-grouping-who-${code}`;

/** null：這個分頁還沒選過；''：按了「換人」，正要重新選 */
export function recall(code: string): string | null {
  try { return sessionStorage.getItem(key(code)); } catch { return null; }
}
export function remember(code: string, sid: StudentId | ''): void {
  try { sessionStorage.setItem(key(code), sid); } catch { /* 無痕模式存不了，最多就是再問一次 */ }
}

export type Who = { kind: 'enter' | 'ask'; sid: StudentId } | { kind: 'pick' };

/** mine：這台裝置點過的名字；remembered：這個分頁記得的人 */
export function whoIs(mine: StudentId[], remembered: string | null): Who {
  if (remembered && mine.includes(remembered)) return { kind: 'enter', sid: remembered };
  if (remembered === null && mine.length === 1) return { kind: 'ask', sid: mine[0] };
  return { kind: 'pick' };
}
