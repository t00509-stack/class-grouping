import { h, installPaper, installNatureFrame, pageUrl } from '../../ui/components';
import { emblemBadge, seal, mascot } from '../../art';
import { inkReveal } from '../../anim';
import type { Emblem } from '../../core/types';
import { rulesTabs } from '../../ui/rules';
import { isConfigured as hasFirebase } from '../../firebase/config';

const isConfigured = hasFirebase && import.meta.env.VITE_LOCAL_ONLY !== '1';
import './index.css';

installPaper();
installNatureFrame();
const app = document.getElementById('app')!;
const input = h('input', { type: 'text', placeholder: '房號', maxlength: 6, autocapitalize: 'characters', style: { fontSize: '1.5rem', letterSpacing: '.3em', textAlign: 'center' } }) as HTMLInputElement;
const go = () => { const c = input.value.trim().toUpperCase(); if (c) location.href = pageUrl('student.html', { room: c }); };
input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });

const badges = h('div', { class: 'hero-badges' });
(['梅', '蘭', '竹', '菊'] as Emblem[]).forEach((e, i) => {
  const b = emblemBadge(e);
  const wrap = h('div', {}, h('div', { class: 'float', style: { animationDelay: `${-i * 1.3}s` } }, b), mascot(e));
  badges.appendChild(wrap);
});
const s = seal('分組', 'solid');
s.classList.add('plaque-seal');
const title = h('div', { class: 'plaque' }, h('h1', { class: 'gold-text hero-title' }, '梅蘭竹菊'), s);

const main = h('div', { class: 'wrap center' },
  badges,
  title,
  h('p', { class: 'hero-sub on-scene' }, '沒有人落單的班級分組'),
  !isConfigured ? h('section', { class: 'panel' },
    h('h2', {}, '開始分組'),
    h('p', { class: 'muted' }, '單機版：只要這台電腦接上投影機就能用，不用帳號、不用網路。資料只存在這台電腦的瀏覽器裡。'),
    h('a', { class: 'btn gold', href: pageUrl('remote.html', {}) }, '打開老師控制台'),
  ) : null,
  isConfigured ? h('section', { class: 'panel' },
    h('h2', {}, '我是學生'),
    h('p', { class: 'muted' }, '掃老師的 QR Code，或輸入房號：'),
    input,
    h('div', { style: { marginTop: '14px' } }, h('button', { class: 'btn', onclick: go }, '進入房間')),
  ) : null,
  isConfigured ? h('section', { class: 'panel' },
    h('h2', {}, '我是老師'),
    h('p', { class: 'muted' }, '用手機或平板當遙控器，投影只顯示可以公開的畫面。'),
    h('a', { class: 'btn gold', href: pageUrl('remote.html', {}) }, '打開老師遙控頁'),
  ) : null,
  h('section', { class: 'panel', id: 'rules' },
    h('h2', {}, '玩法說明'),
    h('p', { class: 'muted' }, '有兩種分組方式，老師開房間時選一種。'),
    rulesTabs(),
  ),
  h('p', { class: 'credits on-scene' }, '字型：標題「衡山毛筆フォント」（青柳衡山）；內文「全字庫正楷體」（國家發展委員會，政府資料開放授權條款第 1 版）。'),
);
app.appendChild(main);
void inkReveal(main, 1600);
