import { h, clear, toast, errorText, sortSeat } from '../../ui/components';
import { submit, readMySubmission } from '../../firebase/room';
import type { StudentContext } from './main';

export function mountVoteForm(ctx: StudentContext): () => void {
  const n = ctx.meta.settings?.captainCount ?? 4;
  const chosen = new Set<string>();
  const grid = h('div', { class: 'names' });
  const status = h('span', { class: 'muted' });
  const btn = h('button', { class: 'btn gold', onclick: send }, '送出投票');
  ctx.root.appendChild(h('div', { class: 'panel' },
    h('h2', {}, '投票選隊長'),
    h('p', { class: 'muted' }, `最多可以選 ${n} 位（不能選自己）。投票是祕密的，大螢幕只會公布當選的人。`),
    grid,
    h('div', { class: 'row sticky-bar' }, status, h('span', { class: 'grow' }), btn),
  ));
  const draw = () => {
    clear(grid);
    for (const sid of sortSeat(Object.keys(ctx.roster))) {
      if (sid === ctx.sid) continue;
      const on = chosen.has(sid);
      grid.appendChild(h('button', {
        class: 'chip', 'aria-pressed': String(on), disabled: !on && chosen.size >= n,
        onclick: () => { if (on) chosen.delete(sid); else chosen.add(sid); draw(); },
      }, ctx.roster[sid]));
    }
    status.textContent = `已選 ${chosen.size} / ${n}`;
  };
  readMySubmission(ctx.code, ctx.sid).then((s) => {
    (s?.votes ?? []).slice(0, n).forEach((v) => chosen.add(v));
    if (s?.votes) btn.textContent = '更新投票';
    draw();
  }).catch(draw);
  async function send() {
    try {
      await submit(ctx.code, ctx.sid, { votes: [...chosen] });
      btn.textContent = '更新投票';
      toast('投票已送出！');
    } catch (e) { toast(errorText(e)); }
  }
  return () => {};
}
