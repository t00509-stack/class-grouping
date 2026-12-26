import { h, clear, toast, errorText, confirmDialog } from '../../ui/components';
import { normalizeDraft } from '../../core/draft';
import { teamName } from '../../core/types';
import { deleteResult, loadResults, type StoredResult } from '../../firebase/room';
import type { RoomData, SavedResult } from '../../firebase/schema';
import { emblemBadge } from '../../art/emblem';
import { buildReveal, groupLabel, normalizeMatchDraft, toPublicGroups } from './publicView';

/** 從還沒結束的房間整理出分組；還沒分完就是 null */
export function groupsFromRoom(room: RoomData): SavedResult['groups'] | null {
  const roster = room.roster ?? {};
  const p = room.private ?? {};
  if (room.meta.mode === 'match') {
    if (!p.matchDraft) return null;
    const groups = toPublicGroups(normalizeMatchDraft(p.matchDraft, p.matchDraft.count), roster);
    return groups.map((g) => ({ emblem: g.emblem, members: g.members }));
  }
  if (!p.draft?.state) return null;
  const state = normalizeDraft(p.draft.state);
  return state.phase === 'done' ? revealGroups(buildReveal(state, p.cardOwner ?? {}, roster)) : null;
}

/** 隊長選秀要保存的樣子：每隊第一位是隊長 */
export const revealGroups = (reveal: ReturnType<typeof buildReveal>): SavedResult['groups'] =>
  reveal.map((t) => ({ emblem: t.emblem, members: [t.captainName, ...t.members.map((m) => m.name)] }));

/** 畫面和複製共用：組名＋成員（隊長選秀的第一位標上隊長） */
export function resultGroups(r: SavedResult): { label: string; members: string[] }[] {
  return r.groups.map((g, i) => ({
    label: r.mode === 'draft' && g.emblem ? teamName(g.emblem) : groupLabel(i),
    members: (g.members ?? []).map((m, j) => (r.mode === 'draft' && j === 0 ? `${m}（隊長）` : m)),
  }));
}

const MODE_NAME = { match: '意願配對', draft: '隊長選秀' };
const two = (n: number) => String(n).padStart(2, '0');
const dateText = (t: number) => { const d = new Date(t); return `${d.getFullYear()}/${two(d.getMonth() + 1)}/${two(d.getDate())}`; };
const timeText = (t: number) => { const d = new Date(t); return `${two(d.getHours())}:${two(d.getMinutes())}`; };

export function resultText(r: SavedResult): string {
  return [`${dateText(r.createdAt)} ${MODE_NAME[r.mode]}`,
    ...resultGroups(r).map((g) => `${g.label}（${g.members.length}人）：${g.members.join('、')}`)].join('\n');
}

async function copyText(text: string): Promise<void> {
  try { await navigator.clipboard.writeText(text); return; } catch { /* 單機版直接開檔案時沒有剪貼簿權限，改用舊方法 */ }
  const ta = h('textarea', { style: { position: 'fixed', opacity: '0' } }) as HTMLTextAreaElement;
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  if (!ok) throw new Error('無法複製，請直接選取畫面上的文字');
}

/** 印成一張 A4：平常藏著，只有列印時才出現 */
function printResult(r: SavedResult): void {
  document.querySelector('.print-sheet')?.remove();
  const groups = resultGroups(r);
  const sheet = h('div', { class: `print-sheet${groups.length > 8 ? ' many' : ''}` },
    h('h1', {}, '分組名單'),
    h('p', { class: 'print-date' }, `${dateText(r.createdAt)}　${MODE_NAME[r.mode]}`),
    h('div', { class: 'print-groups' }, ...groups.map((g, i) => {
      const emblem = r.groups[i].emblem;
      return h('section', {},
        h('h2', {}, emblem ? emblemBadge(emblem) : null, g.label, h('small', {}, `${g.members.length} 人`)),
        h('ul', {}, ...g.members.map((m) => h('li', { class: m.endsWith('（隊長）') ? 'captain' : undefined }, m))));
    })));
  document.body.appendChild(sheet);
  window.addEventListener('afterprint', () => sheet.remove(), { once: true });
  window.print();
}

const SHOWN = 5;

/** 老師首頁的「過去的分組結果」；openLatest：剛結束房間時直接打開最新一筆 */
export async function mountResults(el: HTMLElement, uid: string, openLatest = false): Promise<void> {
  let list: StoredResult[];
  try { list = await loadResults(uid); } catch (e) {
    el.appendChild(h('section', { class: 'panel' }, h('h2', {}, '過去的分組結果'), h('p', { class: 'muted' }, `暫時讀不到：${errorText(e)}`)));
    return;
  }
  let showAll = false;
  const row = (r: StoredResult, open: boolean) => h('details', { class: 'result', open },
    h('summary', {}, h('strong', {}, dateText(r.createdAt)), ` ${timeText(r.createdAt)}　${MODE_NAME[r.mode]}・${r.groups.length} ${r.mode === 'draft' ? '隊' : '組'}`),
    h('div', { class: 'board' }, ...resultGroups(r).map((g, i) => h('div', { class: 'group-col' },
      h('h3', {}, r.groups[i].emblem ? emblemBadge(r.groups[i].emblem!) : null, `${g.label}（${g.members.length}人）`),
      h('p', { class: 'result-names' }, g.members.join('、'))))),
    h('div', { class: 'row', style: { justifyContent: 'flex-end', marginTop: '10px' } },
      h('button', {
        class: 'btn secondary small', onclick: async () => {
          if (!(await confirmDialog('刪除這一次的分組結果？刪除後無法復原。', '刪除'))) return;
          try { await deleteResult(uid, r.key); list = list.filter((x) => x !== r); draw(); toast('已刪除'); } catch (e) { toast(errorText(e)); }
        },
      }, '刪除'),
      h('button', {
        class: 'btn secondary small', onclick: async () => {
          try { await copyText(resultText(r)); toast('已複製，可以貼到 Word、Excel 或 LINE'); } catch (e) { toast(errorText(e), 4000); }
        },
      }, '複製名單'),
      h('button', { class: 'btn gold small', onclick: () => printResult(r) }, '列印')));
  const draw = (openFirst = false) => {
    clear(el);
    if (!list.length) return;
    el.appendChild(h('section', { class: 'panel' },
      h('h2', {}, '過去的分組結果'),
      h('p', { class: 'muted' }, '只有你看得到。點日期就能打開。'),
      ...(showAll ? list : list.slice(0, SHOWN)).map((r, i) => row(r, openFirst && i === 0)),
      !showAll && list.length > SHOWN ? h('button', { class: 'btn secondary small', style: { marginTop: '10px' }, onclick: () => { showAll = true; draw(); } }, `看全部 ${list.length} 次`) : null));
  };
  draw(openLatest);
}
