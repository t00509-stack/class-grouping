import { h, clear } from './components';
import { rulesFor, type Rules } from '../data/rules';
import type { Mode } from '../firebase/schema';

const NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];

/** 規則清單（手機、首頁、遙控頁共用） */
export function rulesList(r: Rules): HTMLElement {
  return h('div', { class: 'rules' },
    h('p', { class: 'rules-intro' }, r.intro),
    h('ol', { class: 'rules-steps' }, ...r.steps.map((s, i) => h('li', {},
      h('span', { class: 'rule-num', 'aria-hidden': 'true' }, NUM[i] ?? String(i + 1)),
      h('div', {}, h('strong', {}, s.title), h('p', {}, s.text)),
    ))),
    h('div', { class: 'rules-promise' }, h('strong', {}, '我們的約定'), h('ul', {}, ...r.promises.map((p) => h('li', {}, p)))),
  );
}

/** 兩種模式可切換的說明（首頁用） */
export function rulesTabs(): HTMLElement {
  let mode: Mode = 'match';
  const body = h('div');
  const tabs = h('div', { class: 'rules-tabs', role: 'tablist' });
  const draw = () => {
    clear(tabs); clear(body);
    for (const [m, label] of [['match', '意願配對'], ['draft', '隊長選秀']] as [Mode, string][]) {
      tabs.appendChild(h('button', { class: 'chip', role: 'tab', 'aria-selected': String(mode === m), 'aria-pressed': String(mode === m), onclick: () => { mode = m; draw(); } }, label));
    }
    body.appendChild(rulesList(rulesFor(mode)));
  };
  draw();
  return h('div', {}, tabs, body);
}

/** 規則視窗（學生頁、隊長頁的「規則」按鈕） */
export function openRules(mode: Mode, opts: { bindFriends?: boolean } = {}): void {
  const r = rulesFor(mode, opts);
  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const overlay = h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': `${r.name}規則`, onclick: (e: Event) => { if (e.target === overlay) close(); } },
    h('div', { class: 'panel dialog rules-dialog' },
      h('h2', {}, `${r.name}・怎麼玩`),
      rulesList(r),
      h('div', { class: 'row', style: { justifyContent: 'flex-end', marginTop: '12px' } }, h('button', { class: 'btn', onclick: close }, '知道了')),
    ));
  document.addEventListener('keydown', onKey);
  document.body.appendChild(overlay);
}

export function rulesButton(get: () => { mode: Mode; bindFriends?: boolean }): HTMLElement {
  return h('button', { class: 'chip rules-btn', onclick: () => { const g = get(); openRules(g.mode, { bindFriends: g.bindFriends }); } }, '規則說明');
}
