import QRCode from 'qrcode';
import { h, clear, pageUrl, sortSeat, confirmDialog, toast } from '../../ui/components';
import { watch, resetClaim, readPath, writePath, publish } from '../../firebase/room';
import { paths, type PublicState, type RoomMeta } from '../../firebase/schema';
import type { RemoteContext } from './context';

/** 房號、QR Code、展示頁連結與認領狀態 */
export function mountRoomHeader(el: HTMLElement, ctx: RemoteContext): () => void {
  const studentUrl = pageUrl('student.html', { room: ctx.code });
  const displayUrl = pageUrl('display.html', { room: ctx.code });
  const captainUrl = pageUrl('captain.html', { room: ctx.code });
  const qr = h('img', { class: 'qr', alt: '學生加入 QR Code', width: 160, height: 160 });
  QRCode.toDataURL(studentUrl, { margin: 1, width: 320, color: { dark: '#2C2C2A', light: '#FFFDF7' } }).then((u) => { qr.src = u; });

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
        h('div', { class: 'row' },
          h('a', { class: 'btn small', href: displayUrl, target: '_blank', rel: 'noopener' }, '打開展示頁（投影）'),
          h('button', { class: 'btn secondary small', onclick: () => navigator.clipboard?.writeText(studentUrl).then(() => toast('已複製學生網址')) }, '複製學生網址'),
          ctx.meta.mode === 'draft' ? h('button', { class: 'btn secondary small', onclick: () => navigator.clipboard?.writeText(captainUrl).then(() => toast('已複製隊長選卡網址')) }, '複製隊長網址') : null,
          rulesBtn,
        ),
        h('p', { class: 'muted small-note' }, '學生掃 QR Code 進入後點自己的名字。名字被別人點走時，可以在下方「重設」。'),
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
