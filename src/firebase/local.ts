import type { Backend } from './backend';

/**
 * 本機資料庫：整棵資料樹存在瀏覽器的 localStorage。
 * 同一台電腦、同一個瀏覽器開的多個視窗（遙控、投影、學生、隊長）會即時同步，
 * 不需要網路，也不需要任何帳號或設定。
 *
 * 行為盡量貼近 Firebase：寫入 null 等於刪除、空物件會消失、
 * 鍵是 0,1,2… 的物件讀出來會變成陣列。
 */
const KEY = 'class-grouping-db';
const CHANNEL = 'class-grouping-db';

type Tree = Record<string, unknown>;
type Listener = { path: string; cb: (v: unknown) => void; last: string };

export interface LocalStorageLike {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

function split(path: string): string[] {
  return path.split('/').filter(Boolean);
}

function clone<T>(v: T): T {
  return v === undefined ? v : JSON.parse(JSON.stringify(v));
}

/** 刪掉 null／undefined 與空物件（Firebase 不會保存它們） */
export function prune(v: unknown): unknown {
  if (v === null || v === undefined) return undefined;
  if (Array.isArray(v)) {
    const o: Tree = {};
    v.forEach((x, i) => { const p = prune(x); if (p !== undefined) o[String(i)] = p; });
    return Object.keys(o).length ? o : undefined;
  }
  if (typeof v === 'object') {
    const o: Tree = {};
    for (const [k, x] of Object.entries(v as Tree)) { const p = prune(x); if (p !== undefined) o[k] = p; }
    return Object.keys(o).length ? o : undefined;
  }
  return v;
}

/** 跟 Firebase 一樣：鍵全是整數、且超過一半有值時，讀出來是陣列 */
export function arrayify(v: unknown): unknown {
  if (!v || typeof v !== 'object') return v;
  const o = v as Tree;
  const keys = Object.keys(o);
  const out: Tree = {};
  for (const k of keys) out[k] = arrayify(o[k]);
  if (keys.length && keys.every((k) => /^(0|[1-9]\d*)$/.test(k))) {
    const max = Math.max(...keys.map(Number));
    if (keys.length * 2 > max + 1) {
      const arr: unknown[] = [];
      for (let i = 0; i <= max; i++) arr.push(i in out ? out[i] : null);
      return arr;
    }
  }
  return out;
}

function readAt(tree: Tree, parts: string[]): unknown {
  let cur: unknown = tree;
  for (const p of parts) {
    if (!cur || typeof cur !== 'object') return undefined;
    cur = (cur as Tree)[p];
  }
  return cur;
}

function writeAt(tree: Tree, parts: string[], value: unknown): Tree {
  if (!parts.length) return (prune(value) as Tree) ?? {};
  const root = tree;
  let cur: Tree = root;
  for (const p of parts.slice(0, -1)) {
    const next = cur[p];
    if (!next || typeof next !== 'object') cur[p] = {};
    cur = cur[p] as Tree;
  }
  const last = parts[parts.length - 1];
  const p = prune(value);
  if (p === undefined) delete cur[last]; else cur[last] = p;
  return (prune(root) as Tree) ?? {};
}

export function createLocalBackend(storage: LocalStorageLike = window.localStorage): Backend & { reset(): void } {
  const listeners = new Set<Listener>();
  const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL) : null;

  const load = (): Tree => {
    try { return (JSON.parse(storage.getItem(KEY) ?? '{}') as Tree) ?? {}; } catch { return {}; }
  };
  const valueAt = (tree: Tree, path: string) => {
    const v = readAt(tree, split(path));
    return v === undefined ? null : arrayify(clone(v));
  };
  const notify = () => {
    const tree = load();
    for (const l of listeners) {
      const v = valueAt(tree, l.path);
      const s = JSON.stringify(v);
      if (s === l.last) continue;
      l.last = s;
      l.cb(v);
    }
  };
  const save = (tree: Tree) => {
    storage.setItem(KEY, JSON.stringify(tree));
    channel?.postMessage('changed');
    // 同一視窗的監聽者稍後通知，跟 Firebase 一樣是非同步的
    queueMicrotask(notify);
  };
  if (channel) channel.onmessage = () => notify();
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => { if (e.key === KEY) notify(); });
  }

  const mutate = (fn: (t: Tree) => Tree) => save(fn(load()));

  return {
    async get(path) { return valueAt(load(), path); },
    async set(path, value) { mutate((t) => writeAt(t, split(path), clone(value))); },
    async update(path, patch) {
      mutate((t) => {
        let tree = t;
        for (const [k, v] of Object.entries(patch)) tree = writeAt(tree, [...split(path), ...split(k)], clone(v));
        return tree;
      });
    },
    async remove(path) { mutate((t) => writeAt(t, split(path), null)); },
    async push(path, value) {
      const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      mutate((t) => writeAt(t, [...split(path), id], clone(value)));
    },
    watch(path, cb) {
      const v = valueAt(load(), path);
      const l: Listener = { path, cb, last: JSON.stringify(v) };
      listeners.add(l);
      queueMicrotask(() => { if (listeners.has(l)) cb(v); });
      return () => { listeners.delete(l); };
    },
    async transaction(path, fn) {
      const tree = load();
      const next = fn(valueAt(tree, path));
      if (next === undefined) return false;
      save(writeAt(tree, split(path), clone(next)));
      return true;
    },
    reset() { save({}); },
  };
}
