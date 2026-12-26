import { h, clear, toast, sortSeat, errorText, confirmDialog } from '../../ui/components';
import { matchGroups, scoreAssignment } from '../../core/matching';
import { groupSizes } from '../../core/groupSizes';
import { defaultRng } from '../../core/rng';
import { EMBLEMS, type MatchResult, type Prefs, type SizeSpec, type StudentId } from '../../core/types';
import { watch, patchPath, writePath, readPath, publish, submitOnBehalf, endRoom } from '../../firebase/room';
import { paths, type RoomMeta, type Submission } from '../../firebase/schema';
import { emblemBadge } from '../../art/emblem';
import { toPublicGroups, groupLabel, normalizeMatchDraft } from './publicView';
import { prefsEditor } from './prefsEditor';
import { sizeEditor } from './sizeEditor';
import { confirmEnd, type RemoteContext } from './context';

export function mountMatch(ctx: RemoteContext): void {
  const { code, roster } = ctx;
  const present = sortSeat(Object.keys(roster));
  let subs: Record<StudentId, Submission> = {};
  let phase = ctx.meta.phase;
  let draft: MatchResult | null = null;
  /** 代填畫面開著時，不要被即時更新刷掉 */
  let modal = false;
  const view = h('div');
  ctx.root.appendChild(view);

  watch<RoomMeta>(paths.meta(code), (m) => { if (m && m.phase !== phase) { phase = m.phase; render(); } });
  watch<Record<StudentId, Submission>>(paths.submissions(code), (s) => {
    subs = s ?? {};
    if (phase === 'prefs') {
      render();
      const submitted = present.filter((sid) => subs[sid]?.at).length;
      publish(code, { scene: 'collecting', title: '填寫志願中', submittedCount: submitted, totalCount: present.length }).catch(() => {});
    }
  });
  readPath<MatchResult & { count?: number }>(`${paths.private(code)}/matchDraft`).then((d) => { if (d) { draft = normalizeMatchDraft(d, d.count); render(); } });
  function prefsOf(): Prefs {
    const p: Prefs = {};
    for (const sid of present) p[sid] = subs[sid]?.prefs ?? [];
    return p;
  }

  function render() {
    if (modal) return;
    clear(view);
    if (phase === 'lobby') return renderSettings();
    if (phase === 'prefs') return renderCollecting();
    return renderReview();
  }

  function renderSettings() {
    let spec: { by: 'size'; size: number } | { by: 'count'; count: number } = { by: 'size', size: 4 };
    const preview = h('p', { class: 'muted' });
    const start = h('button', {
      class: 'btn gold', onclick: async () => {
        const sizes = editor.value();
        await patchPath(paths.meta(code), { phase: 'prefs', settings: sizes ? { sizes } : spec.by === 'size' ? { size: spec.size } : { count: spec.count } });
        await publish(code, { scene: 'collecting', title: '填寫志願中', submittedCount: 0, totalCount: present.length });
      },
    }, '開始填志願');
    const editor = sizeEditor(present.length, {
      title: '自己規定每組人數', hint: '沒有勾選就平均分配。',
      label: (i) => [emblemBadge(EMBLEMS[i % EMBLEMS.length]), groupLabel(i)],
      onChange: (ok) => { start.disabled = !ok; },
    });
    const update = () => {
      const sizes = groupSizes(present.length, spec);
      preview.textContent = `${present.length} 人 → ${sizes.length} 組：${sizes.join('、')} 人`;
      editor.reset(sizes.length);
    };
    const sizeSel = h('select', { onchange: () => { spec = { by: 'size', size: Number(sizeSel.value) }; countSel.value = ''; update(); } },
      ...[3, 4, 5, 6].map((n) => h('option', { value: String(n), selected: n === 4 }, `每組約 ${n} 人`)));
    const countSel = h('select', { onchange: () => { if (countSel.value) { spec = { by: 'count', count: Number(countSel.value) }; update(); } } },
      h('option', { value: '' }, '或指定組數…'),
      // 組數最多 floor(人數/2)，保證沒有一人組
      ...Array.from({ length: Math.max(0, Math.min(12, Math.floor(present.length / 2)) - 1) }, (_, i) => i + 2).map((n) => h('option', { value: String(n) }, `${n} 組`)));
    update();
    view.appendChild(h('section', { class: 'panel' },
      h('h2', {}, '意願配對・設定'),
      h('div', { class: 'row' }, h('div', { class: 'grow' }, sizeSel), h('div', { class: 'grow' }, countSel)),
      preview, editor.el,
      h('div', { class: 'row', style: { justifyContent: 'flex-end' } },
        start,
      ),
    ));
  }

  function renderCollecting() {
    const submitted = present.filter((sid) => subs[sid]?.at);
    const missing = present.filter((sid) => !subs[sid]?.at);
    const missingList = h('div', { class: 'row' });
    for (const sid of missing) {
      missingList.appendChild(h('button', { class: 'chip', onclick: () => openProxy(sid) }, `${roster[sid]}・代填`));
    }
    view.appendChild(h('section', { class: 'panel' },
      h('h2', {}, '學生填志願中'),
      h('div', { class: 'stat' }, `${submitted.length} / ${present.length}`),
      h('p', { class: 'muted' }, '學生送出後仍可修改。投影畫面只顯示人數，不顯示名字。'),
      missing.length ? h('div', {}, h('h3', {}, '還沒送出（點名字可替他代填）'), missingList) : h('p', { class: 'ok' }, '全部都送出了！'),
      h('div', { class: 'row', style: { justifyContent: 'flex-end', marginTop: '12px' } },
        h('button', { class: 'btn gold', onclick: generate }, '產生分組'),
      ),
    ));
  }

  function openProxy(sid: StudentId) {
    let list: StudentId[] = subs[sid]?.prefs ?? [];
    modal = true;
    const box = h('section', { class: 'panel' },
      h('h2', {}, `替 ${roster[sid]} 代填志願`),
      prefsEditor(roster, sid, list, (l) => { list = l; }),
      h('div', { class: 'row', style: { justifyContent: 'flex-end', marginTop: '12px' } },
        h('button', { class: 'btn secondary', onclick: () => { modal = false; render(); } }, '取消'),
        h('button', { class: 'btn', onclick: async () => { await submitOnBehalf(code, sid, { prefs: list }); toast('已代填'); modal = false; render(); } }, '送出'),
      ),
    );
    clear(view);
    view.appendChild(box);
  }

  async function generate() {
    try {
      const s = (await readPath<{ size?: number; count?: number; sizes?: number[] }>(`${paths.meta(code)}/settings`)) ?? {};
      const spec: SizeSpec = s.sizes ? { by: 'sizes', sizes: s.sizes } : s.count ? { by: 'count', count: s.count } : { by: 'size', size: s.size ?? 4 };
      draft = matchGroups(present, prefsOf(), spec, defaultRng);
      await writePath(`${paths.private(code)}/matchDraft`, { ...draft, count: draft.groups.length });
      await patchPath(paths.meta(code), { phase: 'matchReview' });
      await publish(code, { scene: 'collecting', title: '老師正在排組', submittedCount: present.length, totalCount: present.length });
    } catch (e) { toast(errorText(e)); }
  }

  function renderReview() {
    if (!draft) { view.appendChild(h('p', { class: 'muted' }, '讀取中…')); return; }
    const d = draft;
    const review = new Set(d.needsReview);
    const scoreEl = h('span', { class: 'stat' });
    const updateScore = () => { scoreEl.textContent = String(Math.round(scoreAssignment(d.groups, d.units, prefsOf(), present))); };
    let selected: StudentId | null = null;
    const board = h('div', { class: 'board' });
    const save = () => writePath(`${paths.private(code)}/matchDraft`, { ...d, count: d.groups.length }).catch(() => {});
    const moveTo = (sid: StudentId, gi: number) => {
      const from = d.groups.findIndex((g) => g.includes(sid));
      if (from < 0 || from === gi) return;
      d.groups[from] = d.groups[from].filter((s) => s !== sid);
      d.groups[gi] = [...d.groups[gi], sid];
      selected = null;
      drawBoard(); updateScore(); save();
    };
    const drawBoard = () => {
      clear(board);
      d.groups.forEach((g, gi) => {
        const col = h('div', { class: 'group-col', 'data-g': String(gi) },
          h('h3', {}, emblemBadge(EMBLEMS[gi % EMBLEMS.length]), `${groupLabel(gi)}（${g.length}人）`));
        col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('drop'); });
        col.addEventListener('dragleave', () => col.classList.remove('drop'));
        col.addEventListener('drop', (e) => { e.preventDefault(); col.classList.remove('drop'); const sid = e.dataTransfer?.getData('text/plain'); if (sid) moveTo(sid, gi); });
        col.addEventListener('click', (e) => { if (selected && !(e.target as HTMLElement).closest('.member')) moveTo(selected, gi); });
        for (const sid of sortSeat(g)) {
          const m = h('div', { class: `member${review.has(sid) ? ' flag-review' : ''}${selected === sid ? ' selected' : ''}`, draggable: 'true' },
            h('span', {}, `${sid} ${roster[sid]}`),
            review.has(sid) ? h('span', { class: 'tag' }, (prefsOf()[sid] ?? []).length ? '沒人選他' : '沒填志願') : null);
          m.addEventListener('dragstart', (e) => e.dataTransfer?.setData('text/plain', sid));
          m.addEventListener('click', () => { selected = selected === sid ? null : sid; drawBoard(); });
          col.appendChild(m);
        }
        board.appendChild(col);
      });
    };
    drawBoard(); updateScore();
    view.appendChild(h('section', { class: 'panel' },
      h('div', { class: 'row' }, h('h2', { class: 'grow' }, '分組結果（只有你看得到）'), h('span', { class: 'muted' }, '滿意度 '), scoreEl),
      h('p', { class: 'muted' }, '淡朱色的同學需要你確認（沒填志願或沒人選他）；這些標示不會出現在投影上。拖曳名字，或先點名字再點另一組，就能調整。'),
      board,
      h('div', { class: 'row', style: { justifyContent: 'flex-end', marginTop: '14px' } },
        h('button', { class: 'btn secondary', onclick: async () => { if (await confirmDialog('重新產生會覆蓋目前的調整，確定？', '重新產生')) { await generate(); render(); } } }, '重新產生'),
        h('button', {
          class: 'btn gold', onclick: async () => {
            if (d.groups.some((g) => g.length === 0)) return toast('有空的組，請先調整');
            await publish(code, { scene: 'groups', groups: toPublicGroups(d, roster) });
            toast('已送上投影');
          },
        }, '送上投影'),
        h('button', {
          class: 'btn', onclick: async () => {
            if (!(await confirmEnd())) return;
            await endRoom(ctx.uid, code, toPublicGroups(d, roster).map((g) => ({ emblem: g.emblem, members: g.members })));
            toast('房間已結束，分組結果已保存');
            ctx.goHome(true);
          },
        }, '結束房間'),
      ),
    ));
  }

  render();
}
