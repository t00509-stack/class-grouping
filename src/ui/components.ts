import './theme.css';
import { sceneLayers } from '../art/scene';
import { bambooGrove, blossomBranch, hangingWillow } from '../art/nature';
import { mulberry32 } from '../core/rng';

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
 * 會慢慢變化的田園山水背景（每頁共用）：
 * 雲與山嵐飄移、柳枝擺動、飛鳥飛過、溪水閃光，光線從清晨、正午到黃昏循環。
 */
export function installPaper(seed = 7): void {
  if (document.querySelector('.scene')) return;
  const L = sceneLayers(1920, 1080, mulberry32(seed));
  const scene = h('div', { class: 'scene paper-bg', 'aria-hidden': 'true' },
    L.sun, L.base, L.mist, L.clouds, L.birds, L.water, L.water2, L.willow,
    h('div', { class: 'scene-tint dawn' }), h('div', { class: 'scene-tint dusk' }));
  document.body.prepend(scene);
  // 直式螢幕（手機）只看得到中間一段：改成靠右對齊，讓小橋流水留在畫面裡
  const svgs = [...scene.querySelectorAll('svg')];
  const portrait = window.matchMedia('(orientation: portrait)');
  const fit = () => svgs.forEach((s) => s.setAttribute('preserveAspectRatio', portrait.matches ? 'xMaxYMid slice' : 'xMidYMid slice'));
  fit();
  portrait.addEventListener?.('change', fit);
}

/**
 * 自然框景：左上伸進來的梅枝、右上垂下的柳條、左右兩側的竹林，
 * 都會隨風輕輕擺動（只用 transform 動畫）。
 */
export function installNatureFrame(opts: { bamboo?: boolean } = {}): void {
  if (document.querySelector('.nature-frame')) return;
  const frame = h('div', { class: `nature-frame${opts.bamboo ? ' with-bamboo' : ''}`, 'aria-hidden': 'true' });
  if (opts.bamboo) {
    frame.append(
      h('div', { class: 'grove left' }, h('div', { class: 'sway' }, bambooGrove(3))),
      h('div', { class: 'grove right' }, h('div', { class: 'sway' }, bambooGrove(8))),
    );
  }
  frame.append(
    h('div', { class: 'branch-wrap' }, blossomBranch(5)),
    h('div', { class: 'willow-wrap' }, hangingWillow(9)),
  );
  document.body.appendChild(frame);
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
