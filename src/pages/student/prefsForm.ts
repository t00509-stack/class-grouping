import { h, toast, errorText } from '../../ui/components';
import { submit, readMySubmission } from '../../firebase/room';
import { prefsEditor } from '../remote/prefsEditor';
import type { StudentContext } from './main';

export interface PrefsFormOptions { title?: string; hint?: string; button?: string; friends?: boolean }

/** friends：隊長選卡前填「想和誰當隊友」（和問卷同一頁，可以不填） */
export function mountPrefsForm(ctx: StudentContext, opts: PrefsFormOptions = {}): () => void {
  let list: string[] = [];
  let sent = false;
  const status = h('span', { class: 'muted' });
  const box = h('div');
  const label = opts.button ?? '送出志願';
  const btn = h('button', { class: 'btn gold', onclick: send }, label);
  ctx.root.appendChild(h('div', { class: 'panel' },
    h('h2', {}, opts.title ?? '你想和誰同一組？'),
    h('p', { class: 'muted' }, opts.hint ?? '想選幾位都可以，越上面越想同組。只有老師看得到你的志願。'),
    box,
    h('div', { class: 'row sticky-bar' }, status, h('span', { class: 'grow' }), btn),
  ));
  readMySubmission(ctx.code, ctx.sid).then((s) => {
    list = s?.prefs ?? [];
    if (opts.friends ? !!s?.prefs : !!s?.at) { sent = true; status.textContent = '已送出，還可以修改'; btn.textContent = '更新志願'; }
    box.appendChild(prefsEditor(ctx.roster, ctx.sid, list, (l) => { list = l; if (sent) status.textContent = '有修改，記得再按一次送出'; }));
  }).catch(() => box.appendChild(prefsEditor(ctx.roster, ctx.sid, [], (l) => { list = l; })));

  async function send() {
    try {
      await submit(ctx.code, ctx.sid, { prefs: list });
      sent = true;
      status.textContent = '已送出！還可以修改';
      btn.textContent = '更新志願';
      toast(opts.friends ? (list.length ? '已送出！' : '已送出（沒有選人也沒關係）') : list.length ? '志願已送出' : '已送出（沒有選人也沒關係，老師會幫你安排）');
    } catch (e) { toast(errorText(e)); }
  }
  return () => {};
}
