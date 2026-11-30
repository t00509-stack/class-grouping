import { ref, get, set, update, remove, push, onValue, runTransaction, type Database } from 'firebase/database';
import type { Backend } from './backend';

/** Firebase Realtime Database 版的資料存取 */
export function createFirebaseBackend(db: Database): Backend {
  return {
    async get(path) { return (await get(ref(db, path))).val(); },
    async set(path, value) { await set(ref(db, path), value); },
    async update(path, patch) { await update(ref(db, path), patch); },
    async remove(path) { await remove(ref(db, path)); },
    async push(path, value) { await push(ref(db, path), value); },
    watch(path, cb) { return onValue(ref(db, path), (snap) => cb(snap.val()), () => cb(null)); },
    async transaction(path, fn) {
      const r = await runTransaction(ref(db, path), (cur) => fn(cur), { applyLocally: false });
      return r.committed;
    },
  };
}
