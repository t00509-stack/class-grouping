import { h, clear, sortSeat } from '../../ui/components';
import type { StudentId } from '../../core/types';

/**
 * 志願排序清單（學生頁與老師代填共用）。
 * 點名字加入、上下移動、移除；數量不限。
 */
export function prefsEditor(
  roster: Record<StudentId, string>,
  self: StudentId,
  initial: StudentId[],
  onChange: (list: StudentId[]) => void,
): HTMLElement {
  let list = initial.filter((s) => s !== self && roster[s]);
  const chosen = h('ol', { class: 'list prefs-list' });
  const pool = h('div', { class: 'row pool' });
  const root = h('div', { class: 'prefs-editor' },
    h('h3', {}, '我的志願（越上面越想同組）'),
    chosen,
    h('h3', { style: { marginTop: '16px' } }, '點名字加入'),
    pool,
  );
  const render = () => {
    clear(chosen);
    if (!list.length) chosen.appendChild(h('li', { class: 'muted' }, '還沒有選人，從下面點名字加入吧！'));
    list.forEach((sid, i) => {
      const move = (d: number) => {
        const j = i + d;
        if (j < 0 || j >= list.length) return;
        [list[i], list[j]] = [list[j], list[i]];
        list = [...list];
        render(); onChange(list);
      };
      chosen.appendChild(h('li', { draggable: 'true', 'data-sid': sid },
        h('span', { class: 'rank' }, String(i + 1)),
        h('span', { class: 'grow' }, roster[sid]),
        h('button', { class: 'btn secondary small', 'aria-label': '往上', onclick: () => move(-1), disabled: i === 0 }, '▲'),
        h('button', { class: 'btn secondary small', 'aria-label': '往下', onclick: () => move(1), disabled: i === list.length - 1 }, '▼'),
        h('button', { class: 'btn secondary small', 'aria-label': '移除', onclick: () => { list = list.filter((s) => s !== sid); render(); onChange(list); } }, '✕'),
      ));
    });
    clear(pool);
    for (const sid of sortSeat(Object.keys(roster))) {
      if (sid === self || list.includes(sid)) continue;
      pool.appendChild(h('button', { class: 'chip', onclick: () => { list = [...list, sid]; render(); onChange(list); } }, roster[sid]));
    }
  };
  // 拖曳排序（平板也可用上下鍵）
  let dragSid: string | null = null;
  chosen.addEventListener('dragstart', (e) => { dragSid = (e.target as HTMLElement).closest('li')?.getAttribute('data-sid') ?? null; });
  chosen.addEventListener('dragover', (e) => e.preventDefault());
  chosen.addEventListener('drop', (e) => {
    e.preventDefault();
    const over = (e.target as HTMLElement).closest('li')?.getAttribute('data-sid');
    if (!dragSid || !over || dragSid === over) return;
    const from = list.indexOf(dragSid), to = list.indexOf(over);
    const next = [...list];
    next.splice(from, 1);
    next.splice(to, 0, dragSid);
    list = next;
    render(); onChange(list);
  });
  render();
  return root;
}
