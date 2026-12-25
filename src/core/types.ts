export type StudentId = string; // 座號字串，如 "07"
export interface Student { id: StudentId; name: string }
export type Prefs = Record<StudentId, StudentId[]>; // 依志願順序
export type Rng = () => number; // [0,1)
export type Emblem = '兔' | '貓' | '狗' | '狐' | '鴨' | '熊';
export const EMBLEMS: readonly Emblem[] = ['兔', '貓', '狗', '狐', '鴨', '熊'];

/** 六隊的動物；資料裡只存一個字，畫面上用全名 */
export const ANIMAL_NAME: Record<Emblem, string> = { 兔: '兔子', 貓: '貓咪', 狗: '狗狗', 狐: '狐狸', 鴨: '小鴨', 熊: '浣熊' };
export const teamName = (e: Emblem): string => `${ANIMAL_NAME[e]}隊`;
export type SizeSpec = { by: 'size'; size: number } | { by: 'count'; count: number } | { by: 'sizes'; sizes: number[] };
export interface MatchResult {
  units: StudentId[][]; // 每個長度 2 或 3（人數 < 2 時可為 1）
  groups: StudentId[][]; // 最終大組
  needsReview: StudentId[]; // 只在遙控頁標示：沒填志願或沒人選的學生
}
