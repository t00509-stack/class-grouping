import { h, clear } from '../../ui/components';
import { groupSizes, validSizes } from '../../core/groupSizes';

export interface SizeEditor {
  el: HTMLElement;
  /** 組數改變時，重新從平均人數開始 */
  reset: (count: number) => void;
  /** 老師規定的人數；沒有勾選時是 null（照平均分配） */
  value: () => number[] | null;
}

interface Options {
  title: string;
  hint: string;
  label: (i: number) => (Node | string)[];
  /** 人數能不能用（沒勾選，或加起來剛好） */
  onChange: (ok: boolean) => void;
}

/** 設定頁的「自己規定每組人數」：勾選後每組一列，用＋－調整，加起來要剛好等於出席人數 */
export function sizeEditor(people: number, opts: Options): SizeEditor {
  let sizes: number[] = [];
  const list = h('div', { class: 'size-list' });
  const status = h('p', { class: 'size-status', role: 'status' });
  const box = h('div', { class: 'size-box', hidden: true }, list,
    h('div', { class: 'row' }, h('div', { class: 'grow' }, status),
      h('button', { class: 'btn secondary small', type: 'button', onclick: () => reset(sizes.length) }, '重新平均')));
  const toggle = h('input', { type: 'checkbox', onchange: () => { box.hidden = !toggle.checked; refresh(); } }) as HTMLInputElement;

  function refresh() {
    const diff = people - sizes.reduce((a, s) => a + s, 0);
    status.textContent = diff === 0 ? `剛好 ${people} 人，都排好了` : diff > 0 ? `還有 ${diff} 人沒有位子，請再加 ${diff} 人` : `多了 ${-diff} 人，請再減 ${-diff} 人`;
    status.className = `size-status ${diff === 0 ? 'ok' : 'wait'}`;
    opts.onChange(!toggle.checked || validSizes(people, sizes));
  }

  function draw() {
    clear(list);
    sizes.forEach((_, i) => {
      const num = h('output', {}, `${sizes[i]} 人`);
      const step = (d: number, text: string, name: string) => {
        const b = h('button', {
          class: 'size-step', type: 'button', 'aria-label': name,
          onclick: () => { sizes[i] = Math.max(2, Math.min(people, sizes[i] + d)); num.textContent = `${sizes[i]} 人`; minus.disabled = sizes[i] <= 2; refresh(); },
        }, text) as HTMLButtonElement;
        return b;
      };
      const minus = step(-1, '－', '減一人');
      minus.disabled = sizes[i] <= 2;
      list.appendChild(h('div', { class: 'size-row' }, h('span', { class: 'size-name' }, ...opts.label(i)), minus, num, step(1, '＋', '加一人')));
    });
  }

  function reset(count: number) {
    sizes = groupSizes(people, { by: 'count', count });
    draw();
    refresh();
  }

  const el = h('div', { class: 'size-editor' },
    h('label', {}, toggle, h('span', {}, opts.title, h('span', { class: 'muted' }, opts.hint))), box);
  return { el, reset, value: () => (toggle.checked ? [...sizes] : null) };
}
