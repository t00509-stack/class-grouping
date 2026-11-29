import { h, clear, installPaper, installNatureFrame, roomCodeFromUrl, notConfigured, toast, errorText } from '../../ui/components';
import { firebaseConfig, isConfigured } from '../../firebase/config';
import { initFirebase, signInStudent } from '../../firebase/client';
import { watch } from '../../firebase/room';
import { paths, type PublicState, type RoomMeta } from '../../firebase/schema';
import { DisplayRenderer } from './scenes';
import { normalizePublicState } from '../remote/publicView';
import './display.css';

const app = document.getElementById('app')!;
installPaper(3);
installNatureFrame({ bamboo: true });

/** 展示頁：只讀 /public，永遠不碰私密資料 */
async function boot() {
  if (!isConfigured && !new URLSearchParams(location.search).has('emulator')) return notConfigured(app);
  const code = roomCodeFromUrl();
  if (!code) {
    clear(app);
    app.appendChild(h('div', { class: 'stage' }, h('h1', { class: 'title-xl' }, '梅蘭竹菊'), h('p', { class: 'subtitle' }, '請從老師遙控頁打開展示頁')));
    return;
  }
  initFirebase(firebaseConfig);
  await signInStudent();
  const petalLayer = h('div', { class: 'petal-layer', 'aria-hidden': 'true' });
  document.body.appendChild(petalLayer);
  const r = new DisplayRenderer(app, code, petalLayer);
  app.appendChild(h('div', { class: 'corner-code' }, `房號 ${code}`));
  watch<RoomMeta>(paths.meta(code), (m) => { if (!m) r.render({ scene: 'waiting', title: '房間已結束' }); });
  watch<PublicState>(paths.public(code), (s) => r.render(normalizePublicState(s)));
  // 投影時避免螢幕休眠
  (navigator as Navigator & { wakeLock?: { request: (t: string) => Promise<unknown> } }).wakeLock?.request('screen').catch(() => {});
}

boot().catch((e) => { console.error(e); toast(errorText(e)); });
