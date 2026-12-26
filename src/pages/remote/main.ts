import { h, clear, toast, installPaper, roomCodeFromUrl, errorText, sortSeat } from '../../ui/components';
import { firebaseConfig } from '../../firebase/config';
import { initFirebase, signInTeacher, currentTeacher, signOutTeacher, isLocalMode } from '../../firebase/client';
import { cleanupStaleRooms, loadRoster, saveRoster, createRoom, readPath } from '../../firebase/room';
import { paths, type Mode, type RoomMeta } from '../../firebase/schema';
import { parseRosterText, rosterToText } from './roster';
import { mountRoomHeader } from './roomSetup';
import type { RemoteContext } from './context';
import { groupsFromRoom, mountResults } from './results';
import { EMBLEMS } from '../../core/types';
import { emblemBadge } from '../../art/emblem';
import './remote.css';

const app = document.getElementById('app')!;
installPaper();

async function boot() {
  initFirebase(firebaseConfig);
  const uid = await currentTeacher();
  if (!uid) return showLogin();
  await afterLogin(uid);
}

function showLogin() {
  clear(app);
  app.appendChild(h('div', { class: 'wrap center' },
    h('div', { class: 'hero' }, ...EMBLEMS.map((e) => emblemBadge(e))),
    h('h1', { class: 'on-scene' }, '森林好朋友・分組遙控'),
    h('p', { class: 'on-scene' }, '老師專用。請用自己的 Google 帳號登入，名單只存在你的帳號底下。'),
    h('button', {
      class: 'btn gold', onclick: async () => {
        try { await afterLogin(await signInTeacher()); } catch (e) { toast(errorText(e)); }
      },
    }, '使用 Google 登入'),
  ));
}

async function afterLogin(uid: string) {
  try {
    const n = await cleanupStaleRooms(uid, Date.now(), groupsFromRoom);
    if (n) toast(`已自動清除 ${n} 個超過 24 小時的房間，分好的結果已保存`);
  } catch (e) { console.warn(e); }
  const code = roomCodeFromUrl();
  if (code) {
    const meta = await readPath<RoomMeta>(paths.meta(code)).catch(() => null);
    if (meta && meta.owner === uid) return openRoom(uid, code, meta);
    history.replaceState(null, '', location.pathname + (location.search.includes('emulator') ? '?emulator=1' : ''));
  }
  await showHome(uid);
}

async function showHome(uid: string, openLatest = false) {
  clear(app);
  const roster = await loadRoster(uid);
  const wrap = h('div', { class: 'wrap' });
  app.appendChild(wrap);
  wrap.appendChild(h('header', { class: 'row' },
    h('h1', { class: 'grow on-scene' }, '森林好朋友・分組遙控'),
    isLocalMode()
      ? h('span', { class: 'small-note on-scene' }, '單機模式・資料只存在這台電腦')
      : h('button', { class: 'btn secondary small', onclick: async () => { await signOutTeacher(); showLogin(); } }, '登出'),
  ));

  // 進行中的房間
  const myRooms = (await readPath<Record<string, number>>(paths.teacherRooms(uid))) ?? {};
  if (Object.keys(myRooms).length) {
    const list = h('div', { class: 'row' });
    for (const [code, at] of Object.entries(myRooms)) {
      list.appendChild(h('button', {
        class: 'btn secondary', onclick: async () => {
          const meta = await readPath<RoomMeta>(paths.meta(code));
          if (meta) openRoom(uid, code, meta); else toast('這個房間已經不存在');
        },
      }, `回到房間 ${code}（${new Date(at).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })}）`));
    }
    wrap.appendChild(h('section', { class: 'panel' }, h('h2', {}, '進行中的房間'), list));
  }

  // 過去的分組結果
  const results = h('div');
  wrap.appendChild(results);
  await mountResults(results, uid, openLatest);

  // 名單
  const ta = h('textarea', { placeholder: '每行一位，例如：\n01 王小明\n02 李小華\n（可以直接從 Excel 複製兩欄貼上）' }) as HTMLTextAreaElement;
  ta.value = rosterToText(roster);
  const countEl = h('span', { class: 'muted' });
  const refreshCount = () => { countEl.textContent = `共 ${Object.keys(parseRosterText(ta.value)).length} 人`; };
  ta.addEventListener('input', refreshCount);
  refreshCount();
  const fileInput = h('input', { type: 'file', accept: '.xlsx,.csv,.txt,text/csv,text/plain', style: { display: 'none' } }) as HTMLInputElement;
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    try {
      const { readRosterFile } = await import('./rosterFile');
      const r = await readRosterFile(file);
      const n = Object.keys(r).length;
      if (n < 2) return toast('檔案裡找不到「座號＋姓名」，請確認是全班名單', 4000);
      ta.value = rosterToText(r);
      refreshCount();
      toast(`讀到 ${n} 位同學，確認無誤後按「儲存名單」`, 4000);
    } catch (e) { toast(errorText(e), 4000); }
  });
  wrap.appendChild(h('section', { class: 'panel' },
    h('h2', {}, '全班名單'),
    h('div', { class: 'row', style: { marginBottom: '8px' } },
      h('button', { class: 'btn small', onclick: () => fileInput.click() }, '匯入名單檔'),
      h('span', { class: 'muted', style: { fontSize: '.9rem' } }, '支援 Excel（.xlsx）、CSV、文字檔。也可以在 Excel 選取座號和姓名兩欄，複製後貼到下面。'),
      fileInput),
    ta,
    h('div', { class: 'row', style: { marginTop: '10px' } },
      countEl, h('span', { class: 'grow' }),
      h('button', {
        class: 'btn secondary', onclick: async () => {
          const r = parseRosterText(ta.value);
          if (Object.keys(r).length < 2) return toast('名單至少要兩個人');
          await saveRoster(uid, r);
          toast('名單已儲存');
          showHome(uid);
        },
      }, '儲存名單'),
    ),
  ));

  if (Object.keys(roster).length < 2) {
    wrap.appendChild(h('p', { class: 'center on-scene' }, '先輸入並儲存名單，就可以開房間。'));
    return;
  }

  // 開房間：模式＋缺席
  let mode: Mode = 'match';
  const absent = new Set<string>();
  const modeCards = h('div', { class: 'mode-cards' });
  const renderModes = () => {
    clear(modeCards);
    for (const [m, title, desc] of [
      ['match', '意願配對', '學生排出想同組的同學，系統找出最多人滿意的分法，沒有人落單。'],
      ['draft', '隊長選秀', '投票選出隊長，同學填問卷變成神秘卡牌，隊長同時暗選，最後才揭曉名字。'],
    ] as [Mode, string, string][]) {
      modeCards.appendChild(h('button', {
        class: `mode-card${mode === m ? ' selected' : ''}`, 'aria-pressed': String(mode === m),
        onclick: () => { mode = m; renderModes(); },
      }, h('strong', {}, title), h('span', {}, desc)));
    }
  };
  renderModes();
  const absentBox = h('div', { class: 'row' });
  for (const sid of sortSeat(Object.keys(roster))) {
    const chip = h('button', {
      class: 'chip', 'aria-pressed': 'false', onclick: () => {
        if (absent.has(sid)) absent.delete(sid); else absent.add(sid);
        chip.setAttribute('aria-pressed', String(absent.has(sid)));
      },
    }, `${sid} ${roster[sid]}`);
    absentBox.appendChild(chip);
  }
  wrap.appendChild(h('section', { class: 'panel' },
    h('h2', {}, '開新房間'),
    h('h3', {}, '1. 選擇模式'), modeCards,
    h('h3', {}, '2. 點選今天缺席的同學'), absentBox,
    h('div', { class: 'row', style: { marginTop: '16px', justifyContent: 'flex-end' } },
      h('button', {
        class: 'btn gold', onclick: async () => {
          const presentCount = Object.keys(roster).length - absent.size;
          if (presentCount < 2) return toast('出席人數太少');
          try {
            const code = await createRoom(uid, mode, roster, [...absent]);
            const meta = await readPath<RoomMeta>(paths.meta(code));
            openRoom(uid, code, meta!);
          } catch (e) { toast(errorText(e)); }
        },
      }, '建立房間'),
    ),
  ));
}

async function openRoom(uid: string, code: string, meta: RoomMeta) {
  const params = new URLSearchParams(location.search);
  params.set('room', code);
  history.replaceState(null, '', `${location.pathname}?${params}`);
  clear(app);
  const roster = (await readPath<Record<string, string>>(paths.roster(code))) ?? {};
  const absent = (await readPath<string[]>(`${paths.private(code)}/absent`)) ?? [];
  const wrap = h('div', { class: 'wrap' });
  app.appendChild(wrap);
  const header = h('div');
  const root = h('div');
  wrap.append(header, root);
  const goHome = (showResult = false) => {
    params.delete('room');
    history.replaceState(null, '', `${location.pathname}${params.toString() ? `?${params}` : ''}`);
    showHome(uid, showResult);
  };
  const ctx: RemoteContext = { uid, code, roster, absent, meta, root, goHome };
  mountRoomHeader(header, ctx);
  if (meta.mode === 'match') (await import('./matchMode')).mountMatch(ctx);
  else (await import('./draftMode')).mountDraft(ctx);
}

boot().catch((e) => { console.error(e); toast(errorText(e)); });
