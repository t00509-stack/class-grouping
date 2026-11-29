import { h, installPaper, pageUrl } from '../../ui/components';
import { plant, seal } from '../../art';
import { swayLeaves, inkReveal } from '../../anim';
import type { Emblem } from '../../core/types';

installPaper(5);
const app = document.getElementById('app')!;
const input = h('input', { type: 'text', placeholder: '房號', maxlength: 6, autocapitalize: 'characters', style: { fontSize: '1.5rem', letterSpacing: '.3em', textAlign: 'center' } }) as HTMLInputElement;
const go = () => { const c = input.value.trim().toUpperCase(); if (c) location.href = pageUrl('student.html', { room: c }); };
input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });

const plants = h('div', { class: 'row', style: { justifyContent: 'center', gap: '4px' } });
for (const e of ['梅', '蘭', '竹', '菊'] as Emblem[]) {
  const p = plant(e);
  p.style.width = '22%'; p.style.maxWidth = '150px'; p.style.height = 'auto';
  swayLeaves(p);
  plants.appendChild(p);
}
const title = h('div', { class: 'row', style: { justifyContent: 'center', gap: '12px', alignItems: 'center' } },
  h('h1', { style: { margin: '0', fontSize: 'clamp(2.2rem, 8vw, 4rem)', letterSpacing: '.3em' } }, '梅蘭竹菊'));
const s = seal('分組', 'solid'); s.style.width = '64px'; s.style.height = '64px';
title.appendChild(s);

const main = h('div', { class: 'wrap center' },
  plants, title,
  h('p', { class: 'muted' }, '沒有人落單的班級分組'),
  h('section', { class: 'panel' },
    h('h2', {}, '我是學生'),
    h('p', { class: 'muted' }, '掃老師的 QR Code，或輸入房號：'),
    input,
    h('div', { style: { marginTop: '12px' } }, h('button', { class: 'btn', onclick: go }, '進入房間')),
  ),
  h('section', { class: 'panel' },
    h('h2', {}, '我是老師'),
    h('p', { class: 'muted' }, '用手機或平板當遙控器，投影只顯示可以公開的畫面。'),
    h('a', { class: 'btn gold', href: pageUrl('remote.html', {}) }, '打開老師遙控頁'),
  ),
);
app.appendChild(main);
void inkReveal(main, 1600);
