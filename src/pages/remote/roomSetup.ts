import QRCode from 'qrcode';
import { h, clear, pageUrl, sortSeat, confirmDialog, toast } from '../../ui/components';
import { watch, resetClaim, readPath, writePath, publish } from '../../firebase/room';
import { paths, type PublicState, type RoomMeta } from '../../firebase/schema';
import type { RemoteContext } from './context';
import { isLocalMode } from '../../firebase/client';

/** 房號、QR Code、展示頁連結與認領狀態 */
export function mountRoomHeader(el: HTMLElement, ctx: RemoteContext): () => void {
  const studentUrl = pageUrl('student.html', { room: ctx.code });
  const displayUrl = pageUrl('display.html', { room: ctx.code });
  const captainUrl = pageUrl('captain.html', { room: ctx.code });
  const local = isLocalMode();
  const qr = local ? null : h('img', { class: 'qr', alt: '學生加入 QR Code', width: 160, height: 160 });
  if (qr) QRCode.toDataURL(studentUrl, { margin: 1, width: 320, color: { dark: '#2C2C2A', light: '#FFFDF7' } }).then((u) => { qr.src = u; });
  const openWin = (label: string, url: string, cls = 'btn small') =>
    h('a', { class: cls, href: url, target: '_blank', rel: 'noopener' }, label);

  const claimList = h('div', { class: 'claims' });
  const summary = h('span', { class: 'muted' });
  const details = h('details', { class: 'claims-details' }, h('summary', {}, '學生加入狀態　', summary), claimList);

  // 在投影上說明規則；關掉後回到原本的畫面
  const backPath = `${paths.private(ctx.code)}/beforeRules`;
  let showingRules = false;
  const rulesBtn = h('button', {
    class: 'btn secondary small', onclick: async () => {
      try {
        if (!showingRules) {
          const cur = await readPath<PublicState>(paths.public(ctx.code));
          if (cur && cur.scene !== 'rules') await writePath(backPath, cur);
          const meta = await readPath<RoomMeta>(paths.meta(ctx.code));
          await publish(ctx.code, { scene: 'rules', rules: { mode: ctx.meta.mode, bindFriends: meta?.settings?.bindFriends ?? true } });
        } else {
          const back = await readPath<PublicState>(backPath);
          await publish(ctx.code, back ?? { scene: 'waiting' });
          await writePath(backPath, null);
        }
      } catch (e) { toast(String(e)); }
    },
  }, '在投影說明規則');
  const offPublic = watch<PublicState>(paths.public(ctx.code), (p) => {
    showingRules = p?.scene === 'rules';
    rulesBtn.textContent = showingRules ? '關閉規則說明' : '在投影說明規則';
    rulesBtn.classList.toggle('gold', showingRules);
  });

  el.appendChild(h('section', { class: 'panel room-header' },
    h('div', { class: 'row', style: { alignItems: 'flex-start' } },
      qr,
      h('div', { class: 'grow' },
        h('div', { class: 'muted' }, `${ctx.meta.mode === 'match' ? '意願配對' : '隊長選秀'}・房號`),
        h('div', { class: 'big-code' }, ctx.code),
        local ? h('div', { class: 'row' },
          openWin('打開投影畫面', displayUrl),
          openWin('打開學生填寫畫面', studentUrl, 'btn secondary small'),
          ctx.meta.mode === 'draft' ? openWin('打開隊長選卡畫面', captainUrl, 'btn secondary small') : null,
          rulesBtn,
        ) : h('div', { class: 'row' },
          openWin('打開展示頁（投影）', displayUrl),
          h('button', { class: 'btn secondary small', onclick: () => navigator.clipboard?.writeText(studentUrl).then(() => toast('已複製學生網址')) }, '複製學生網址'),
          ctx.meta.mode === 'draft' ? h('button', { class: 'btn secondary small', onclick: () => navigator.clipboard?.writeText(captainUrl).then(() => toast('已複製隊長選卡網址')) }, '複製隊長網址') : null,
          rulesBtn,
        ),
        h('p', { class: 'muted small-note' }, local
          ? '單機模式：全部在這台電腦上進行。投影畫面拖到投影機那一側並全螢幕；學生輪流到這台電腦或平板點自己的名字填寫，填完按「換下一位同學」。老師也可以在下方幫學生代填。'
          : '學生掃 QR Code 進入後點自己的名字。名字被別人點走時，可以在下方「重設」。'),
      ),
    ),
    details,
  ));

  const offClaims = watch<Record<string, string>>(paths.claims(ctx.code), (claims) => {
    const c = claims ?? {};
    const ids = sortSeat(Object.keys(ctx.roster));
    summary.textContent = `${ids.filter((s) => c[s]).length} / ${ids.length} 人已加入`;
    clear(claimList);
    for (const sid of ids) {
      const claimed = !!c[sid];
      claimList.appendChild(h('div', { class: `claim ${claimed ? 'on' : ''}` },
        h('span', {}, `${sid} ${ctx.roster[sid]}`),
        claimed ? h('button', {
          class: 'btn secondary small', onclick: async () => {
            if (await confirmDialog(`要重設「${ctx.roster[sid]}」嗎？重設後他需要重新點名字。`, '重設')) await resetClaim(ctx.code, sid);
          },
        }, '重設') : h('span', { class: 'muted' }, '未加入'),
      ));
    }
  });
  return () => { offClaims(); offPublic(); };
}
