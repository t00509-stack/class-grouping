import { h, clear, toast, installPaper, roomCodeFromUrl, notConfigured, errorText, pageUrl } from '../../ui/components';
import { firebaseConfig, isConfigured } from '../../firebase/config';
import { initFirebase, signInStudent } from '../../firebase/client';
import { watch, findMyClaim, writePick, readPath } from '../../firebase/room';
import { paths, type PublicState, type PublicCard } from '../../firebase/schema';
import { emblemBadge, cardArt } from '../../art';
import { EMBLEMS } from '../../core/types';
import { canFit } from '../../core/draft';
import { normalizePublicState } from '../remote/publicView';
import '../student/student.css';
import { rulesButton } from '../../ui/rules';
import type { RoomMeta } from '../../firebase/schema';
import './captain.css';

const app = document.getElementById('app')!;
installPaper(31);

async function boot() {
  if (!isConfigured && !new URLSearchParams(location.search).has('emulator')) return notConfigured(app);
  const code = roomCodeFromUrl();
  if (!code) return message('請從學生頁的「打開隊長選卡頁」進入。');
  initFirebase(firebaseConfig);
  await signInStudent();
  const sid = await findMyClaim(code).catch(() => null);
  const roomCode: string = code;
  if (!sid) return message('請先在學生頁點自己的名字。', h('a', { class: 'btn', href: pageUrl('student.html', { room: code }) }, '前往學生頁'));
  const roster = (await readPath<Record<string, string>>(paths.roster(code))) ?? {};
  const roomMeta = await readPath<RoomMeta>(paths.meta(code)).catch(() => null);
  const rulesBtn = rulesButton(() => ({ mode: 'draft', bindFriends: roomMeta?.settings?.bindFriends }));
  const mySid: string = sid;

  let team: number | null = null;
  let pub: PublicState | null = null;
  let myPick: string | null = null;
  let pickOff: (() => void) | null = null;
  let pickKey = '';
  let lastSubmitted: { round: number; card: string } | null = null;

  const head = h('div', { class: 'cap-head' });
  const body = h('div');
  clear(app);
  app.appendChild(h('div', { class: 'wrap' }, head, body));

  const watchPick = () => {
    const round = pub?.draft?.round;
    const key = `${round}|${team}`;
    if (round === undefined || team === null || key === pickKey) return;
    pickKey = key;
    pickOff?.();
    pickOff = watch<string>(paths.pick(roomCode, round, team), (v) => {
      // 撞卡輸了：老師端會清掉這一隊的暗選，請隊長重選
      // （很少見：前面亮牌後，雙人卡放不下了，也會請隊長重選）
      if (!v && myPick && lastSubmitted?.round === round) toast('這張沒拿到（撞卡時擲筊沒擲到），請重新選一張', 4500);
      myPick = v;
      draw();
    });
  };

  watch<Record<string, string>>(paths.captains(code), (caps) => {
    const e = Object.entries(caps ?? {}).find(([, s]) => s === mySid);
    team = e ? Number(e[0]) : null;
    watchPick();
    draw();
  });
  watch<PublicState>(paths.public(code), (p) => { pub = p ? normalizePublicState(p) : null; watchPick(); draw(); });

  function draw() {
    clear(head); clear(body);
    if (team === null) { body.appendChild(panel('你不是隊長', '這一頁只給隊長使用。')); return; }
    const emblem = EMBLEMS[team];
    head.append(emblemBadge(emblem), h('div', { class: 'grow' }, h('div', { class: 'muted' }, `${roster[mySid] ?? ''}`), h('h2', { style: { margin: '0' } }, `${emblem}隊隊長`)), rulesBtn);
    const d = pub?.draft;
    if (!d || pub?.scene !== 'draftBoard') { body.appendChild(panel('等老師開始選卡…', '卡牌準備好後，這裡會出現所有卡。')); return; }
    if (d.phase === 'done') { body.appendChild(panel('選卡完成！', '看大螢幕，等老師揭曉名字吧！')); return; }
    const t = d.teams[team];
    const people = t?.people ?? (t?.cardIds ?? []).length + 1;
    const total = t?.total ?? (t?.cap ?? 0) + 1;
    if (!d.waitingTeams?.includes(team)) {
      const full = people >= total;
      body.appendChild(panel(full ? '你的隊伍已經滿了' : '這一輪你已經拿到卡了', full ? '看大螢幕等其他隊伍。' : '等其他隊長選完，下一輪馬上開始。'));
      return;
    }
    if (myPick) {
      const c = (pub?.cards ?? []).find((x) => x.id === myPick);
      const box = h('div', { class: 'panel center' },
        h('h2', {}, `第 ${d.round} 輪・已送出`),
        c ? h('div', { class: 'big-card' }, face(c)) : null,
        h('p', { class: 'pulse muted' }, '等其他隊長送出…全部送出後大螢幕才會一起亮牌。'));
      body.appendChild(box);
      return;
    }
    const taken = new Set(Object.keys(d.taken ?? {}));
    const grid = h('div', { class: 'pick-grid' });
    const left = (pub?.cards ?? []).filter((c) => !taken.has(c.id));
    // 各隊空位都是公開資訊；放不下的卡（例如只剩 1 格時的雙人卡）先變灰
    const rooms = d.teams.map((x) => (x.total ?? x.cap + 1) - (x.people ?? (x.cardIds ?? []).length + 1));
    const sizes = left.map((c) => c.size ?? 1);
    let hasPair = false;
    for (const c of [...left].sort((a, b) => a.number - b.number)) {
      const ok = canFit(rooms, sizes, team, c.size ?? 1);
      if ((c.size ?? 1) > 1) hasPair = true;
      grid.appendChild(h('button', {
        'aria-label': `第${c.number}號${(c.size ?? 1) > 1 ? '雙人' : ''}卡`, class: ok ? '' : 'blocked', disabled: !ok,
        title: ok ? undefined : '你的隊伍放不下這張卡',
        onclick: () => confirmPick(c, d.round),
      }, face(c)));
    }
    body.append(
      h('div', { class: 'panel' }, h('h2', {}, `第 ${d.round} 輪：暗選一張卡`),
        h('p', { class: 'muted' }, `你的隊伍：${people}／${total} 人。其他隊長看不到你選哪張。`),
        hasPair ? h('p', { class: 'muted' }, '雙人卡是互相選擇的好朋友，選一張就一次帶走兩位。灰色的卡是你的隊伍放不下的。') : null),
      grid,
    );
  }

  function confirmPick(c: PublicCard, round: number) {
    clear(body);
    body.appendChild(h('div', { class: 'panel center' },
      h('h2', {}, '確定選這張？'),
      h('div', { class: 'big-card' }, face(c)),
      h('div', { class: 'row', style: { justifyContent: 'center' } },
        h('button', { class: 'btn secondary', onclick: draw }, '再想想'),
        h('button', {
          class: 'btn gold', onclick: async () => {
            try {
              lastSubmitted = { round, card: c.id };
              await writePick(roomCode, round, team!, c.id);
            } catch (e) { toast(errorText(e)); draw(); }
          },
        }, '就是這張！'),
      ),
    ));
  }
}

const face = (c: PublicCard) => cardArt(c);
const panel = (title: string, text: string) => h('div', { class: 'panel center' }, h('h2', {}, title), h('p', { class: 'muted' }, text));

function message(text: string, extra?: HTMLElement) {
  clear(app);
  app.appendChild(h('div', { class: 'wrap center' }, h('div', { class: 'panel' }, h('h2', {}, text), extra ?? null)));
}

boot().catch((e) => { console.error(e); toast(errorText(e)); });
