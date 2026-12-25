import './theme.css';
import { forestScene, mapleBranch } from '../art/forest';

type Child = Node | string | null | undefined | false;
type Props = Record<string, unknown> & { class?: string; style?: Partial<CSSStyleDeclaration> };

/** 極簡的 DOM 建構函式：h('button', { class: 'btn', onclick }, '文字') */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: (Child | Child[])[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = String(v);
    else if (k === 'style') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k in el && typeof v !== 'string') (el as unknown as Record<string, unknown>)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return el;
}

export function clear(el: Element): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

let toastEl: HTMLElement | null = null;
let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(msg: string, ms = 2600): void {
  if (!toastEl) { toastEl = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.appendChild(toastEl); }
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl?.classList.remove('show'), ms);
}

/**
 * 會慢慢變化的森林背景（每頁共用）：湖中神樹、紅橋、寶塔、瀑布與青綠遠山。
 * 雲和水在動、落葉飄下，光線從清晨、正午到黃昏循環。手機直拿時自動換成直幅的圖。
 */
export function installPaper(): void {
  if (document.querySelector('.scene')) return;
  const scene = forestScene();
  scene.setAttribute('aria-hidden', 'true');
  document.body.prepend(scene);
}

/** 自然框景：左上角的楓枝，永遠在內容後面，不會擋到字 */
export function installNatureFrame(): void {
  if (document.querySelector('.nature-frame')) return;
  document.querySelector('.scene')?.after(h('div', { class: 'nature-frame', 'aria-hidden': 'true' }, mapleBranch()));
  document.body.classList.add('has-frame');
}

export function roomCodeFromUrl(): string | null {
  const c = new URLSearchParams(location.search).get('room');
  return c ? c.trim().toUpperCase() : null;
}

/** 保留 ?emulator 等參數，產生同站其他頁面的網址 */
export function pageUrl(page: string, params: Record<string, string>): string {
  const u = new URL(page, location.href);
  const cur = new URLSearchParams(location.search);
  if (cur.has('emulator')) u.searchParams.set('emulator', '1');
  if (cur.has('local')) u.searchParams.set('local', '1');
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  return u.toString();
}

export function errorText(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/PERMISSION_DENIED|permission/i.test(msg)) return '沒有權限，請確認房號或請老師協助。';
  if (/network|offline/i.test(msg)) return '網路不穩，請稍後再試。';
  return msg;
}

/** 設定未完成時顯示的提示 */
export function notConfigured(app: HTMLElement): void {
  clear(app);
  app.appendChild(h('div', { class: 'wrap' }, h('div', { class: 'panel center' },
    h('h1', {}, '尚未設定 Firebase'),
    h('p', {}, '請依照 docs/firebase-setup.md 建立 Firebase 專案，並把設定貼到 src/firebase/config.ts。'),
  )));
}

export function confirmDialog(message: string, okText = '確定', cancelText = '取消'): Promise<boolean> {
  return new Promise((resolve) => {
    const close = (v: boolean) => { overlay.remove(); resolve(v); };
    const overlay = h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true' },
      h('div', { class: 'panel dialog' },
        h('p', { class: 'dialog-msg' }, message),
        h('div', { class: 'row', style: { justifyContent: 'flex-end' } },
          h('button', { class: 'btn secondary', onclick: () => close(false) }, cancelText),
          h('button', { class: 'btn', onclick: () => close(true) }, okText),
        ),
      ));
    document.body.appendChild(overlay);
  });
}

export function sortSeat<T extends string>(ids: T[]): T[] {
  return [...ids].sort((a, b) => Number(a) - Number(b) || a.localeCompare(b));
}
