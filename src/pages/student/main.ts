import { h, clear, toast, installPaper, roomCodeFromUrl, errorText, confirmDialog, sortSeat, pageUrl } from '../../ui/components';
import { firebaseConfig } from '../../firebase/config';
import { initFirebase, signInStudent, isLocalMode, nextLocalStudent } from '../../firebase/client';
import { watch, claimName, findMyClaims, isMyClaim, readPath } from '../../firebase/room';
import { paths, type RoomMeta } from '../../firebase/schema';
import type { StudentId } from '../../core/types';
import { emblemBadge } from '../../art/emblem';
import { mascot } from '../../art/mascot';
import { EMBLEMS } from '../../core/types';
import { rulesButton } from '../../ui/rules';
import { recall, remember, whoIs } from './whoami';
import './student.css';

const app = document.getElementById('app')!;
installPaper();

export interface StudentContext {
  code: string;
  sid: StudentId;
  roster: Record<StudentId, string>;
  meta: RoomMeta;
  root: HTMLElement;
}

async function boot() {
  const code = roomCodeFromUrl();
  if (!code) return askCode();
  initFirebase(firebaseConfig);
  await signInStudent();
  await mountStudent(code);
}

function askCode() {
  const input = h('input', { type: 'text', placeholder: '例如 ABC234', maxlength: 6, autocapitalize: 'characters', style: { fontSize: '1.6rem', letterSpacing: '.3em', textAlign: 'center' } }) as HTMLInputElement;
  clear(app);
  app.appendChild(h('div', { class: 'wrap center' }, h('div', { class: 'panel' },
    h('h1', {}, '輸入房號'), input,
    h('div', { style: { marginTop: '12px' } }, h('button', { class: 'btn', onclick: () => { if (input.value.trim()) location.href = pageUrl('student.html', { room: input.value.trim().toUpperCase() }); } }, '進入')),
  )));
}

export async function mountStudent(code: string): Promise<void> {
  const meta = await readPath<RoomMeta>(paths.meta(code)).catch(() => null);
  if (!meta) {
    clear(app);
    app.appendChild(h('div', { class: 'wrap center' }, h('div', { class: 'panel' }, h('h2', {}, '找不到這個房間'), h('p', { class: 'muted' }, '請確認房號，或請老師重新給你 QR Code。'))));
    return;
  }
  const roster = (await readPath<Record<StudentId, string>>(paths.roster(code))) ?? {};
  const mine = (await findMyClaims(code)).filter((sid) => roster[sid]);
  // 單機模式每換一位就換一個身分，不會認錯人
  if (isLocalMode()) return mine.length ? enterRoom(code, mine[0], roster) : pickName(code, roster);
  const who = whoIs(mine, recall(code));
  if (who.kind === 'enter') enterRoom(code, who.sid, roster);
  else if (who.kind === 'ask') askSame(code, who.sid, roster);
  else pickName(code, roster);
}

/** 這台裝置剛剛有人用過：先問是不是同一位，不直接打開他的頁面 */
function askSame(code: string, sid: StudentId, roster: Record<StudentId, string>) {
  clear(app);
  app.appendChild(h('div', { class: 'wrap center' }, h('div', { class: 'panel' },
    h('h1', {}, `你是「${roster[sid]}」嗎？`),
    h('p', { class: 'muted' }, '這台裝置剛剛是這位同學在用。'),
    h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '14px' } },
      h('button', { class: 'btn secondary', onclick: () => { remember(code, ''); pickName(code, roster); } }, '不是，我是別人'),
      h('button', { class: 'btn gold', onclick: () => enterRoom(code, sid, roster) }, '是我')),
  )));
}

function pickName(code: string, roster: Record<StudentId, string>) {
  clear(app);
  const grid = h('div', { class: 'names' });
  const wrap = h('div', { class: 'wrap' }, h('div', { class: 'panel' },
    h('h1', {}, '你是哪一位？'),
    h('p', { class: 'muted' }, isLocalMode() ? '點自己的名字。打勾的是已經來過的同學。' : '點自己的名字。點錯了請找老師。打勾的是用這台裝置填過的同學。'),
    grid,
  ));
  app.appendChild(wrap);
  const off = watch<Record<string, string>>(paths.claims(code), (claims) => {
    clear(grid);
    for (const sid of sortSeat(Object.keys(roster))) {
      const taken = !!claims?.[sid];
      // 單機模式大家輪流用同一台，之前點過名字的同學要能再回來（例如投完票再填問卷）
      const local = isLocalMode();
      // 共用平板：用這台填過的同學也要能再回來
      const back = taken && (local || isMyClaim(claims?.[sid]));
      grid.appendChild(h('button', {
        class: `chip ${back ? 'done' : ''}`, disabled: taken && !back, title: taken && !back ? '已有人選' : undefined,
        onclick: async () => {
          if (!(await confirmDialog(`你是「${roster[sid]}」嗎？`, '是我', '不是'))) return;
          try {
            const r = await claimName(code, sid, local);
            if (r === 'taken') return toast('這個名字已經有人選了，請找老師', 4000);
            off();
            enterRoom(code, sid, roster);
          } catch (e) { toast(errorText(e)); }
        },
      }, `${sid} ${roster[sid]}${back ? ' ✓' : ''}`));
    }
  });
}

function enterRoom(code: string, sid: StudentId, roster: Record<StudentId, string>) {
  remember(code, sid);
  clear(app);
  let lastMeta: RoomMeta | null = null;
  const header = h('div', { class: 'student-head' }, emblemBadge('兔'), h('div', { class: 'grow' }, h('div', { class: 'muted' }, `房號 ${code}`), h('h2', { style: { margin: '0' } }, `${roster[sid]}，你好！`)),
    rulesButton(() => ({ mode: lastMeta?.mode ?? 'match', bindFriends: lastMeta?.settings?.bindFriends })),
    isLocalMode() ? null : h('button', {
      class: 'btn secondary small', onclick: async () => {
        if (!(await confirmDialog('要換別的同學用這台嗎？已經送出的會保留，還沒送出的不會。', '換人', '不用'))) return;
        remember(code, '');
        location.reload();
      },
    }, '換人'));
  // 單機模式：大家輪流用同一台裝置，填完換下一位
  const nextBar = isLocalMode() ? h('div', { class: 'next-student' },
    h('span', { class: 'muted' }, '填完了嗎？'),
    h('button', {
      class: 'btn gold', onclick: async () => {
        if (!(await confirmDialog('確定填完了？按下後換下一位同學，你填的內容會保留。', '換下一位', '還沒'))) return;
        nextLocalStudent();
        location.reload();
      },
    }, '換下一位同學'),
  ) : null;
  const root = h('div');
  app.appendChild(h('div', { class: 'wrap' }, header, root, nextBar));
  let phase = '';
  let captainTeam: number | null = null;
  let cleanup: (() => void) | null = null;
  const route = async (meta: RoomMeta) => {
    const key = `${meta.phase}|${captainTeam}`;
    if (key === phase) return;
    phase = key;
    cleanup?.();
    cleanup = null;
    clear(root);
    const ctx: StudentContext = { code, sid, roster, meta, root };
    switch (meta.phase) {
      case 'prefs': cleanup = (await import('./prefsForm')).mountPrefsForm(ctx); break;
      case 'vote': cleanup = (await import('./voteForm')).mountVoteForm(ctx); break;
      case 'quiz': {
        const bind = !!meta.settings?.bindFriends;
        if (captainTeam !== null) {
          waiting(root, '你是隊長！不用填問卷，等一下用隊長頁選卡。', captainLink(code, sid));
          if (bind) cleanup = (await import('./prefsForm')).mountPrefsForm(ctx, { ...FRIENDS, hint: '你和誰「互相選擇」，他就會在選卡前直接加入你的隊伍（最多一位）。只有老師看得到。' });
          break;
        }
        const offs: (() => void)[] = [];
        if (bind) offs.push((await import('./prefsForm')).mountPrefsForm(ctx, FRIENDS));
        offs.push((await import('./quizForm')).mountQuizForm(ctx));
        cleanup = () => offs.forEach((f) => f());
        break;
      }
      case 'drafting':
        if (captainTeam !== null) waiting(root, '輪到隊長選卡了！', captainLink(code, sid));
        else waiting(root, '隊長們正在暗選卡牌，看大螢幕吧！');
        break;
      case 'lobby': waiting(root, '等老師開始…'); break;
      default: waiting(root, '請看大螢幕！');
    }
  };
  watch<RoomMeta>(paths.meta(code), (m) => {
    if (!m) { clear(root); waiting(root, '這個房間已經結束了，謝謝參與！'); phase = 'ended'; return; }
    lastMeta = m;
    route(m);
  });
  watch<Record<string, string>>(paths.captains(code), (caps) => {
    const entry = Object.entries(caps ?? {}).find(([, s]) => s === sid);
    captainTeam = entry ? Number(entry[0]) : null;
    if (lastMeta) route(lastMeta);
  });
}

const FRIENDS = {
  friends: true,
  title: '想和誰當隊友？（可以不填）',
  hint: '和你「互相選擇」的好朋友會綁在一起：變成一張雙人卡讓隊長一起選走，或直接加入隊長的隊伍。越上面越想同隊，只有老師看得到。',
  button: '送出隊友志願',
};

function captainLink(code: string, sid: StudentId): HTMLElement {
  return h('a', { class: 'btn gold', href: pageUrl('captain.html', isLocalMode() ? { room: code, as: sid } : { room: code }) }, '打開隊長選卡頁');
}

export function waiting(root: HTMLElement, text: string, extra?: HTMLElement) {
  const art = h('div', { class: 'waiting-art' }, ...EMBLEMS.map((e) => mascot(e)));
  root.appendChild(h('div', { class: 'panel center' }, art, h('h2', {}, text), extra ?? null));
}

boot().catch((e) => { console.error(e); toast(errorText(e)); });
