import { h, toast, errorText } from '../../ui/components';
import { submit, readMySubmission } from '../../firebase/room';
import { prefsEditor } from '../remote/prefsEditor';
import type { StudentContext } from './main';

export function mountPrefsForm(ctx: StudentContext): () => void {
  let list: string[] = [];
  let sent = false;
  const status = h('span', { class: 'muted' });
  const box = h('div');
  const btn = h('button', { class: 'btn gold', onclick: send }, '送出志願');
  ctx.root.appendChild(h('div', { class: 'panel' },
    h('h2', {}, '你想和誰同一組？'),
    h('p', { class: 'muted' }, '想選幾位都可以，越上面越想同組。只有老師看得到你的志願。'),
    box,
    h('div', { class: 'row sticky-bar' }, status, h('span', { class: 'grow' }), btn),
  ));
  readMySubmission(ctx.code, ctx.sid).then((s) => {
    list = s?.prefs ?? [];
    if (s?.at) { sent = true; status.textContent = '已送出，還可以修改'; btn.textContent = '更新志願'; }
    box.appendChild(prefsEditor(ctx.roster, ctx.sid, list, (l) => { list = l; if (sent) status.textContent = '有修改，記得再按一次送出'; }));
  }).catch(() => box.appendChild(prefsEditor(ctx.roster, ctx.sid, [], (l) => { list = l; })));

  async function send() {
    try {
      await submit(ctx.code, ctx.sid, { prefs: list });
      sent = true;
      status.textContent = '已送出！還可以修改';
      btn.textContent = '更新志願';
      toast(list.length ? '志願已送出' : '已送出（沒有選人也沒關係，老師會幫你安排）');
    } catch (e) { toast(errorText(e)); }
  }
  return () => {};
}
