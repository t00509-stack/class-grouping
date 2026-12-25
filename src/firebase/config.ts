import type { FirebaseOptions } from 'firebase/app';

/**
 * Firebase 專案設定。
 * 請依照 docs/firebase-setup.md 建立 Firebase 專案後，把「專案設定 → 一般 → 您的應用程式」
 * 裡的 firebaseConfig 貼到這裡（這些值會出現在網頁中，不是密碼，可以放心提交到 GitHub）。
 */
export const firebaseConfig: FirebaseOptions = {
  apiKey: 'AIzaSyBJXPl3rGYV7K9X9DemfC1rJMb4-h1Na_Y',
  authDomain: 'class-grouping-e474f.firebaseapp.com',
  databaseURL: 'https://class-grouping-e474f-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'class-grouping-e474f',
  appId: '1:913015180197:web:032e2d15a7f68be78f364c',
};

export const isConfigured = !firebaseConfig.apiKey?.startsWith('YOUR_');
