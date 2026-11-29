import type { FirebaseOptions } from 'firebase/app';

/**
 * Firebase 專案設定。
 * 請依照 docs/firebase-setup.md 建立 Firebase 專案後，把「專案設定 → 一般 → 您的應用程式」
 * 裡的 firebaseConfig 貼到這裡（這些值會出現在網頁中，不是密碼，可以放心提交到 GitHub）。
 */
export const firebaseConfig: FirebaseOptions = {
  apiKey: 'YOUR_API_KEY',
  authDomain: 'your-firebase-project-id.firebaseapp.com',
  databaseURL: 'https://your-firebase-project-id-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'your-firebase-project-id',
  appId: 'YOUR_APP_ID',
};

export const isConfigured = !firebaseConfig.apiKey?.startsWith('YOUR_');
