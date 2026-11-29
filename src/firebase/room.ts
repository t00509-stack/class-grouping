import {
  ref, get, set, update, remove, push, onValue, runTransaction, type Database,
} from 'firebase/database';
import type { Rng, StudentId } from '../core/types';
import { defaultRng } from '../core/rng';
import { paths, type Mode, type PublicState, type RoomMeta, type SavedResult, type Submission } from './schema';

let db: Database | null = null;
let currentUid: () => string | null = () => null;

/** 由 client.ts（正式環境）或測試注入資料庫與目前登入者 */
export function useDatabase(database: Database, uid: () => string | null): void {
  db = database;
  currentUid = uid;
}

function d(): Database {
  if (!db) throw new Error('Firebase 尚未初始化');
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
  await set(ref(d(), paths.teacherRoster(uid)), roster);
}

export async function loadRoster(uid: string): Promise<Record<StudentId, string>> {
  return (await get(ref(d(), paths.teacherRoster(uid)))).val() ?? {};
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
    const exists = (await get(ref(d(), paths.meta(code)))).exists();
    if (exists) continue;
    const meta: RoomMeta = { owner: uid, mode, createdAt, phase: 'lobby' };
    await set(ref(d(), paths.room(code)), {
      meta,
      roster: present,
      private: { absent },
      public: { scene: 'waiting', updatedAt: createdAt },
    });
    await set(ref(d(), `${paths.teacherRooms(uid)}/${code}`), createdAt);
    return code;
  }
  throw new Error('無法產生房號，請再試一次');
}

/** 'mine' 表示同一 uid 已認領過（手機休眠或重新整理後回來） */
export async function claimName(code: string, sid: StudentId): Promise<'ok' | 'mine' | 'taken'> {
  const uid = me();
  const r = ref(d(), paths.claim(code, sid));
  const cur = (await get(r)).val();
  if (cur === uid) return 'mine';
  if (cur) return 'taken';
  try {
    await set(r, uid);
    return 'ok';
  } catch {
    const again = (await get(r)).val();
    return again === uid ? 'mine' : 'taken';
  }
}

/** 找出這個 uid 已認領的名字（重新整理後自動帶回） */
export async function findMyClaim(code: string): Promise<StudentId | null> {
  const uid = me();
  const claims: Record<string, string> = (await get(ref(d(), paths.claims(code)))).val() ?? {};
  return Object.keys(claims).find((sid) => claims[sid] === uid) ?? null;
}

export async function resetClaim(code: string, sid: StudentId): Promise<void> {
  await remove(ref(d(), paths.claim(code, sid)));
}

export async function submit(code: string, sid: StudentId, patch: Omit<Submission, 'at'>): Promise<void> {
  await update(ref(d(), paths.submission(code, sid)), { ...patch, at: Date.now() });
}

export async function readMySubmission(code: string, sid: StudentId): Promise<Submission | null> {
  return (await get(ref(d(), paths.submission(code, sid)))).val();
}

/** 老師代填（沒有裝置的學生） */
export async function submitOnBehalf(code: string, sid: StudentId, patch: Omit<Submission, 'at'>): Promise<void> {
  await update(ref(d(), paths.submission(code, sid)), { ...patch, at: Date.now(), byTeacher: true });
}

/** 只寫入 /public（展示頁可見的內容） */
export async function publish(code: string, publicState: PublicState): Promise<void> {
  await set(ref(d(), paths.public(code)), stripUndefined({ ...publicState, updatedAt: Date.now() }));
}

export async function writePick(code: string, round: number, team: number, cardId: string): Promise<void> {
  await set(ref(d(), paths.pick(code, round, team)), cardId);
}

export async function writePath(path: string, value: unknown): Promise<void> {
  await set(ref(d(), path), stripUndefined(value));
}

export async function patchPath(path: string, value: Record<string, unknown>): Promise<void> {
  await update(ref(d(), path), stripUndefined(value) as Record<string, unknown>);
}

export async function readPath<T>(path: string): Promise<T | null> {
  return (await get(ref(d(), path))).val();
}

export function watch<T>(path: string, cb: (v: T | null) => void): () => void {
  return onValue(ref(d(), path), (snap) => cb(snap.val()), () => cb(null));
}

/** 寫入最終分組結果，再刪除整個房間（問卷答案、志願、票數一併刪除） */
export async function endRoom(uid: string, code: string, finalGroups: SavedResult['groups']): Promise<void> {
  const meta: RoomMeta | null = (await get(ref(d(), paths.meta(code)))).val();
  const result: SavedResult = { createdAt: Date.now(), mode: meta?.mode ?? 'match', groups: finalGroups };
  await push(ref(d(), paths.teacherResults(uid)), stripUndefined(result));
  if (meta) await remove(ref(d(), paths.room(code)));
  await remove(ref(d(), `${paths.teacherRooms(uid)}/${code}`));
}

/** 刪除自己建立、超過 24 小時的房間 */
export async function cleanupStaleRooms(uid: string, now = Date.now()): Promise<number> {
  const index: Record<string, number> = (await get(ref(d(), paths.teacherRooms(uid)))).val() ?? {};
  let removed = 0;
  for (const [code, createdAt] of Object.entries(index)) {
    if (now - createdAt <= STALE_MS) continue;
    const meta: RoomMeta | null = (await get(ref(d(), paths.meta(code)))).val();
    if (meta && meta.owner === uid) {
      await remove(ref(d(), paths.room(code)));
      removed++;
    }
    await remove(ref(d(), `${paths.teacherRooms(uid)}/${code}`));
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
  const r = await runTransaction(ref(d(), path), (cur: { seq?: number } | null) => {
    const seq = cur?.seq ?? 0;
    if (seq === expectedSeq) { applied = true; return { ...clean, seq: expectedSeq + 1 }; }
    applied = false;
    // 本機快取可能還沒讀到最新值：原樣送出，讓伺服器用真正的值重跑一次
    if (seq < expectedSeq) return cur;
    return undefined; // 別台已經先處理了
  }, { applyLocally: false });
  return r.committed && applied;
}
