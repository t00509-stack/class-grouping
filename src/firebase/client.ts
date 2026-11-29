import { initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  getAuth, signInAnonymously, signInWithPopup, GoogleAuthProvider, onAuthStateChanged,
  connectAuthEmulator, signOut, type Auth, type User,
} from 'firebase/auth';
import { getDatabase, connectDatabaseEmulator } from 'firebase/database';
import { useDatabase } from './room';

let auth: Auth | null = null;

export function initFirebase(config: FirebaseOptions): void {
  if (auth) return;
  const app = initializeApp(config);
  auth = getAuth(app);
  const db = getDatabase(app);
  const params = new URLSearchParams(location.search);
  if (params.has('emulator') || import.meta.env.VITE_USE_EMULATOR === '1') {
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
  const existing = await waitForUser();
  if (existing && !existing.isAnonymous) return existing.uid;
  const cred = await signInWithPopup(a(), new GoogleAuthProvider());
  return cred.user.uid;
}

/** 已登入的老師（不跳出登入視窗） */
export async function currentTeacher(): Promise<string | null> {
  const u = await waitForUser();
  return u && !u.isAnonymous ? u.uid : null;
}

export async function signOutTeacher(): Promise<void> {
  await signOut(a());
}

/** 學生匿名登入；SDK 會保存在本機，重新整理後仍是同一 uid */
export async function signInStudent(): Promise<string> {
  const existing = await waitForUser();
  if (existing) return existing.uid;
  const cred = await signInAnonymously(a());
  return cred.user.uid;
}
