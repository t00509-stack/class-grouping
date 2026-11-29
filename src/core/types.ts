export type StudentId = string; // 座號字串，如 "07"
export interface Student { id: StudentId; name: string }
export type Prefs = Record<StudentId, StudentId[]>; // 依志願順序
export type Rng = () => number; // [0,1)
export type Emblem = '梅' | '蘭' | '竹' | '菊' | '松' | '荷';
export const EMBLEMS: readonly Emblem[] = ['梅', '蘭', '竹', '菊', '松', '荷'];
export type SizeSpec = { by: 'size'; size: number } | { by: 'count'; count: number };
export interface MatchResult {
  units: StudentId[][]; // 每個長度 2 或 3（人數 < 2 時可為 1）
  groups: StudentId[][]; // 最終大組
  needsReview: StudentId[]; // 只在遙控頁標示：沒填志願或沒人選的學生
}
