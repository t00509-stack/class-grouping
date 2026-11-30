import { initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  getAuth, signInAnonymously, signInWithPopup, signInWithCredential, GoogleAuthProvider, onAuthStateChanged,
  connectAuthEmulator, signOut, type Auth, type User,
} from 'firebase/auth';
import { getDatabase, connectDatabaseEmulator } from 'firebase/database';
import { useDatabase, useBackend } from './room';
import { createLocalBackend } from './local';
import { isConfigured } from './config';

let auth: Auth | null = null;
let emulator = false;
let local = false;
let localUser: string | null = null;

/** 本機模式：沒有設定 Firebase 時，資料存在這台電腦的瀏覽器裡，同一台電腦的視窗互相同步 */
export function isLocalMode(): boolean {
  return local;
}

const TAB_UID = 'class-grouping-uid';
function tabUid(): string {
  let u: string | null = null;
  try { u = sessionStorage.getItem(TAB_UID); } catch { /* 無痕模式 */ }
  if (!u) {
    u = `local-${Math.random().toString(36).slice(2, 10)}`;
    try { sessionStorage.setItem(TAB_UID, u); } catch { /* 無痕模式 */ }
  }
  return u;
}

/** 本機模式輪流使用同一台裝置：換下一位同學時，換一個新的身分 */
export function nextLocalStudent(): void {
  try { sessionStorage.removeItem(TAB_UID); } catch { /* 無痕模式 */ }
  localUser = tabUid();
}

/** 本機模擬器用的設定（網址加上 ?emulator=1 時使用，不會連到真正的 Firebase） */
const EMULATOR_CONFIG: FirebaseOptions = {
  apiKey: 'demo-key',
  authDomain: 'demo-class-grouping.firebaseapp.com',
  databaseURL: 'http://127.0.0.1:9000?ns=demo-class-grouping-default-rtdb',
  projectId: 'demo-class-grouping',
};

export function initFirebase(config: FirebaseOptions): void {
  if (auth || local) return;
  const params = new URLSearchParams(location.search);
  emulator = params.has('emulator') || import.meta.env.VITE_USE_EMULATOR === '1';
  if (!emulator && (!isConfigured || params.has('local') || import.meta.env.VITE_LOCAL_ONLY === '1')) {
    local = true;
    useBackend(createLocalBackend(), () => localUser);
    return;
  }
  const app = initializeApp(emulator ? EMULATOR_CONFIG : config);
  auth = getAuth(app);
  const db = getDatabase(app);
  if (emulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectDatabaseEmulator(db, '127.0.0.1', 9000);
  }
  useDatabase(db, () => auth?.currentUser?.uid ?? null);
}

function a(): Auth {
  if (!auth) throw new Error('Firebase 尚未初始化');
  return auth;
}

function waitForUser(): Promise<User | null> {
  return new Promise((resolve) => {
    const off = onAuthStateChanged(a(), (u) => { off(); resolve(u); });
  });
}

/** 老師以 Google 帳號登入，回傳 uid */
export async function signInTeacher(): Promise<string> {
  if (local) return (localUser = 'local-teacher');
  const existing = await waitForUser();
  if (existing && !existing.isAnonymous) return existing.uid;
  if (emulator) {
    // 模擬器接受未簽章的假 Google 憑證，方便本機演練
    const who = new URLSearchParams(location.search).get('teacher') ?? 'teacher-demo';
    const cred = await signInWithCredential(a(), GoogleAuthProvider.credential(JSON.stringify({ sub: who, email: `${who}@example.com`, email_verified: true })));
    return cred.user.uid;
  }
  const cred = await signInWithPopup(a(), new GoogleAuthProvider());
  return cred.user.uid;
}

/** 已登入的老師（不跳出登入視窗） */
export async function currentTeacher(): Promise<string | null> {
  if (local) return (localUser = 'local-teacher');
  const u = await waitForUser();
  return u && !u.isAnonymous ? u.uid : null;
}

export async function signOutTeacher(): Promise<void> {
  if (local) return;
  await signOut(a());
}

/** 學生匿名登入；SDK 會保存在本機，重新整理後仍是同一 uid */
export async function signInStudent(): Promise<string> {
  if (local) return (localUser = tabUid());
  const existing = await waitForUser();
  if (existing) return existing.uid;
  const cred = await signInAnonymously(a());
  return cred.user.uid;
}
