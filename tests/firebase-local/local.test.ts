import { describe, it, expect } from 'vitest';
import { createLocalBackend, arrayify, prune, type LocalStorageLike } from '../../src/firebase/local';

const mem = (): LocalStorageLike => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); } };
};
const tick = () => new Promise((r) => setTimeout(r, 20));

describe('本機資料庫', () => {
  it('跟 Firebase 一樣：null 刪除、空物件消失、整數鍵讀成陣列', () => {
    expect(prune({ a: null, b: {}, c: { d: 1 } })).toEqual({ c: { d: 1 } });
    expect(arrayify({ 0: 'a', 1: 'b' })).toEqual(['a', 'b']);
    expect(arrayify({ 0: 'a', 2: 'c' })).toEqual(['a', null, 'c']);
    expect(arrayify({ 5: 'x' })).toEqual({ 5: 'x' });
  });

  it('寫入、更新、刪除、push', async () => {
    const db = createLocalBackend(mem());
    await db.set('rooms/A/meta', { phase: 'lobby', owner: 't' });
    await db.update('rooms/A/meta', { phase: 'quiz' });
    expect(await db.get('rooms/A/meta')).toEqual({ phase: 'quiz', owner: 't' });
    await db.update('rooms/A', { 'claims/01': 'u1', 'claims/02': 'u2' });
    expect(await db.get('rooms/A/claims')).toEqual({ '01': 'u1', '02': 'u2' });
    await db.remove('rooms/A/claims/01');
    expect(await db.get('rooms/A/claims/01')).toBeNull();
    await db.push('results', { x: 1 });
    expect(Object.values((await db.get('results')) as object)).toEqual([{ x: 1 }]);
    await db.remove('rooms/A');
    expect(await db.get('rooms')).toBeNull();
  });

  it('監聽：先給目前的值，之後每次改變都通知，沒變就不通知', async () => {
    const db = createLocalBackend(mem());
    const seen: unknown[] = [];
    const off = db.watch('a/b', (v) => seen.push(v));
    await tick();
    await db.set('a/b', 1);
    await db.set('a/c', 9);
    await db.set('a/b', 2);
    await tick();
    off();
    await db.set('a/b', 3);
    await tick();
    expect(seen).toEqual([null, 1, 2]);
  });

  it('同一台電腦的另一個視窗也會收到通知', async () => {
    const storage = mem();
    const a = createLocalBackend(storage);
    const b = createLocalBackend(storage);
    const seen: unknown[] = [];
    b.watch('x', (v) => seen.push(v));
    await tick();
    await a.set('x', 'hi');
    await tick();
    expect(seen).toEqual([null, 'hi']);
  });

  it('transaction：回傳 undefined 不寫入', async () => {
    const db = createLocalBackend(mem());
    expect(await db.transaction('s', () => ({ seq: 1 }))).toBe(true);
    expect(await db.transaction('s', () => undefined)).toBe(false);
    expect(await db.get('s')).toEqual({ seq: 1 });
  });
});
