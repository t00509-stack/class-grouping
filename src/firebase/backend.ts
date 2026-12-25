/**
 * 資料存取介面：room.ts 只透過這組函式讀寫，
 * 底層可以是 Firebase（多台裝置連線），也可以是本機（同一台電腦的多個視窗）。
 */
export interface Backend {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  get(path: string): Promise<any>;
  set(path: string, value: unknown): Promise<void>;
  update(path: string, patch: Record<string, unknown>): Promise<void>;
  remove(path: string): Promise<void>;
  push(path: string, value: unknown): Promise<void>;
  watch(path: string, cb: (v: unknown) => void): () => void;
  /** fn 回傳 undefined 表示放棄；回傳值即為新的內容 */
  transaction(path: string, fn: (cur: unknown) => unknown): Promise<boolean>;
}
