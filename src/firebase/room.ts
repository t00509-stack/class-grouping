import type { Database } from 'firebase/database';
import type { Backend } from './backend';
import { createFirebaseBackend } from './firebaseBackend';
import type { Rng, StudentId } from '../core/types';
import { defaultRng } from '../core/rng';
import { paths, type Mode, type PublicState, type RoomData, type RoomMeta, type SavedResult, type Submission } from './schema';

let db: Backend | null = null;
let currentUid: () => string | null = () => null;

/** 由 client.ts（正式環境）或測試注入資料庫與目前登入者 */
export function useDatabase(database: Database, uid: () => string | null): void {
  useBackend(createFirebaseBackend(database), uid);
}

/** 直接指定資料存取方式（本機模式用） */
export function useBackend(backend: Backend, uid: () => string | null): void {
  db = backend;
  currentUid = uid;
}

function d(): Backend {
  if (!db) throw new Error('資料庫尚未初始化');
  return db;
}
function me(): string {
  const u = currentUid();
  if (!u) throw new Error('尚未登入');
  return u;
}

const STALE_MS = 24 * 3600_000;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 排除 0 O 1 I

export function generateRoomCode(rng: Rng = defaultRng): string {
  let s = '';
  for (let i = 0; i < 6; i++) s += CODE_CHARS[Math.floor(rng() * CODE_CHARS.length)];
  return s;
}

export async function saveRoster(uid: string, roster: Record<StudentId, string>): Promise<void> {
  await d().set(paths.teacherRoster(uid), roster);
}

export async function loadRoster(uid: string): Promise<Record<StudentId, string>> {
  return (await d().get(paths.teacherRoster(uid))) ?? {};
}

export async function createRoom(
  uid: string,
  mode: Mode,
  roster: Record<StudentId, string>,
  absent: StudentId[],
): Promise<string> {
  const present: Record<StudentId, string> = {};
  for (const [sid, name] of Object.entries(roster)) if (!absent.includes(sid)) present[sid] = name;
  const createdAt = Date.now();
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = generateRoomCode();
    const exists = ((await d().get(paths.meta(code))) != null);
    if (exists) continue;
    const meta: RoomMeta = { owner: uid, mode, createdAt, phase: 'lobby' };
    await d().set(paths.room(code), {
      meta,
      roster: present,
      private: { absent },
      public: { scene: 'waiting', updatedAt: createdAt },
    });
    await d().set(`${paths.teacherRooms(uid)}/${code}`, createdAt);
    return code;
  }
  throw new Error('無法產生房號，請再試一次');
}

/** 'mine' 表示同一 uid 已認領過（手機休眠或重新整理後回來） */
export async function claimName(code: string, sid: StudentId, takeOver = false): Promise<'ok' | 'mine' | 'taken'> {
  const uid = me();
  const path = paths.claim(code, sid);
  const cur = (await d().get(path));
  if (cur === uid) return 'mine';
  if (cur && !takeOver) return 'taken';
  try {
    await d().set(path, uid);
    return 'ok';
  } catch {
    const again = (await d().get(path));
    return again === uid ? 'mine' : 'taken';
  }
}

/** 這台裝置認領過的名字；共用平板時會有好幾個 */
export async function findMyClaims(code: string): Promise<StudentId[]> {
  const claims: Record<string, string> = (await d().get(paths.claims(code))) ?? {};
  return Object.keys(claims).filter((sid) => isMyClaim(claims[sid]));
}

export const isMyClaim = (claimedBy: string | undefined): boolean => !!claimedBy && claimedBy === currentUid();

export async function resetClaim(code: string, sid: StudentId): Promise<void> {
  await d().remove(paths.claim(code, sid));
}

export async function submit(code: string, sid: StudentId, patch: Omit<Submission, 'at'>): Promise<void> {
  await d().update(paths.submission(code, sid), { ...patch, at: Date.now() });
}

export async function readMySubmission(code: string, sid: StudentId): Promise<Submission | null> {
  return (await d().get(paths.submission(code, sid)));
}

/** 老師代填（沒有裝置的學生） */
export async function submitOnBehalf(code: string, sid: StudentId, patch: Omit<Submission, 'at'>): Promise<void> {
  await d().update(paths.submission(code, sid), { ...patch, at: Date.now(), byTeacher: true });
}

/** 只寫入 /public（展示頁可見的內容） */
export async function publish(code: string, publicState: PublicState): Promise<void> {
  await d().set(paths.public(code), stripUndefined({ ...publicState, updatedAt: Date.now() }));
}

export async function writePick(code: string, round: number, team: number, cardId: string): Promise<void> {
  await d().set(paths.pick(code, round, team), cardId);
}

export async function writePath(path: string, value: unknown): Promise<void> {
  await d().set(path, stripUndefined(value));
}

export async function patchPath(path: string, value: Record<string, unknown>): Promise<void> {
  await d().update(path, stripUndefined(value) as Record<string, unknown>);
}

export async function readPath<T>(path: string): Promise<T | null> {
  return (await d().get(path));
}

export function watch<T>(path: string, cb: (v: T | null) => void): () => void {
  return d().watch(path, (v) => cb(v as T | null));
}

/** 同一個房間永遠寫到同一個位置：兩台遙控都按結束、或清除中斷重來，也只會有一份 */
async function saveResult(uid: string, code: string, meta: RoomMeta, groups: SavedResult['groups']): Promise<void> {
  const result: SavedResult = { createdAt: meta.createdAt, mode: meta.mode, groups };
  await d().set(`${paths.teacherResults(uid)}/${code}-${meta.createdAt}`, stripUndefined(result));
}

/** 寫入最終分組結果，再刪除整個房間（問卷答案、志願、票數一併刪除） */
export async function endRoom(uid: string, code: string, finalGroups: SavedResult['groups']): Promise<void> {
  const meta: RoomMeta | null = (await d().get(paths.meta(code)));
  // 房間已經不在：另一台遙控結束過了，結果也已經存好
  if (meta) {
    await saveResult(uid, code, meta, finalGroups);
    await d().remove(paths.room(code));
  }
  await d().remove(`${paths.teacherRooms(uid)}/${code}`);
}

export interface StoredResult extends SavedResult { key: string }

/** 以前的分組結果，新的在前面 */
export async function loadResults(uid: string): Promise<StoredResult[]> {
  const all: Record<string, SavedResult> = (await d().get(paths.teacherResults(uid))) ?? {};
  return Object.entries(all)
    .map(([key, r]) => ({ ...r, key, groups: r.groups ?? [] }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteResult(uid: string, key: string): Promise<void> {
  await d().remove(`${paths.teacherResults(uid)}/${key}`);
}

/** 刪除自己建立、超過 24 小時的房間；已經分好的先存成分組結果（groupsOf 回傳 null 表示還沒分完） */
export async function cleanupStaleRooms(
  uid: string,
  now = Date.now(),
  groupsOf: (room: RoomData) => SavedResult['groups'] | null = () => null,
): Promise<number> {
  const index: Record<string, number> = (await d().get(paths.teacherRooms(uid))) ?? {};
  let removed = 0;
  for (const [code, createdAt] of Object.entries(index)) {
    if (now - createdAt <= STALE_MS) continue;
    const meta: RoomMeta | null = (await d().get(paths.meta(code)));
    if (meta && meta.owner === uid) {
      const room: RoomData = await d().get(paths.room(code));
      const groups = groupsOf(room);
      if (groups?.length) await saveResult(uid, code, meta, groups);
      await d().remove(paths.room(code));
      removed++;
    }
    await d().remove(`${paths.teacherRooms(uid)}/${code}`);
  }
  return removed;
}

/** Firebase 不接受 undefined，寫入前移除 */
export function stripUndefined<T>(v: T): T {
  if (Array.isArray(v)) return v.map((x) => stripUndefined(x)) as T;
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) if (x !== undefined) out[k] = stripUndefined(x);
    return out as T;
  }
  return v;
}

/**
 * 只有當 path 底下的 seq 仍是 expectedSeq 時才寫入（並把 seq 加一）。
 * 兩台遙控同時開著時，同一步只會有一台成功，避免投影與最後結果不一致。
 */
export async function commitIfSeq(path: string, expectedSeq: number, value: Record<string, unknown>): Promise<boolean> {
  const clean = stripUndefined(value);
  let applied = false;
  const committed = await d().transaction(path, (raw) => {
    const cur = raw as { seq?: number } | null;
    const seq = cur?.seq ?? 0;
    if (seq === expectedSeq) { applied = true; return { ...clean, seq: expectedSeq + 1 }; }
    applied = false;
    // 本機快取可能還沒讀到最新值：原樣送出，讓伺服器用真正的值重跑一次
    if (seq < expectedSeq) return cur;
    return undefined; // 別台已經先處理了
  });
  return committed && applied;
}
