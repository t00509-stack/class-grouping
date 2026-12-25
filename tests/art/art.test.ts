import { describe, it, expect } from 'vitest';
import { mascot, setMood, emblemBadge, seal, cardFace, pairCardFace, cardArt, cardBack, jiaobeiPiece, paperBackground, chineseNumber } from '../../src/art';
import { EMBLEMS, teamName } from '../../src/core/types';
import { mulberry32 } from '../../src/core/rng';

describe('art', () => {
  it.each(EMBLEMS)('emblemBadge(%s) shows its animal and names the team', (e) => {
    const s = emblemBadge(e);
    expect(s.querySelectorAll('.pet-strip')).toHaveLength(1);
    expect(s.getAttribute('aria-label')).toBe(teamName(e));
  });
  it('setMood makes the animal in a badge or on its own cheer', () => {
    for (const m of [emblemBadge('兔'), mascot('兔')]) {
      expect(m.classList.contains('mascot-idle')).toBe(true);
      setMood(m, 'cheer');
      expect(m.classList.contains('mascot-cheer')).toBe(true);
      expect(m.classList.contains('mascot-idle')).toBe(false);
    }
  });
  it('seal contains its text', () => {
    expect(seal('分', 'solid').textContent).toContain('分');
    expect(seal('天命', 'outline').textContent).toBe('天命');
  });
  it('gradient ids are unique across instances', () => {
    const a = emblemBadge('兔'), b = emblemBadge('兔');
    const ids = (s: SVGSVGElement) => [...s.querySelectorAll('[id]')].map((n) => n.id);
    const overlap = ids(a).filter((x) => ids(b).includes(x));
    expect(overlap).toEqual([]);
  });
  it('pairCardFace shows both friends\' answers, marked as a pair, no names', () => {
    const a = { lines: [{ prompt: '我擅長的事', answer: '打籃球' }], typeTitle: '狗狗・破冰先鋒' };
    const b = { lines: [{ prompt: '我擅長的事', answer: '唱歌' }], typeTitle: null };
    const s = pairCardFace(a, b, 12);
    const text = s.textContent ?? '';
    expect(text).toContain('打籃球');
    expect(text).toContain('唱歌');
    expect(text).toContain('狗狗・破冰先鋒');
    expect(text).toContain('雙');
    expect(s.getAttribute('aria-label')).toContain('雙人卡');
    expect(s.innerHTML).not.toMatch(/姓名/);
    expect(cardArt({ number: 3, lines: a.lines, typeTitle: null, size: 2, lines2: b.lines }).classList.contains('card-pair')).toBe(true);
    expect(cardArt({ number: 3, lines: a.lines, typeTitle: null }).classList.contains('card-pair')).toBe(false);
  });
  it('cardFace renders all lines and no student name field', () => {
    const face = { lines: [{ prompt: '我擅長的事', answer: '畫畫設計' }, { prompt: '最喜歡的科目', answer: '自然' }], typeTitle: '貓咪・沉穩軍師' };
    const s = cardFace(face, 7);
    const text = s.textContent ?? '';
    for (const l of face.lines) { expect(text).toContain(l.prompt); expect(text).toContain(l.answer); }
    expect(text).toContain('柒');
    expect(text).toContain('貓咪・沉穩軍師');
    expect(text).toContain('只是好玩');
    expect(s.querySelector('[data-role="name"]')).toBeNull();
    expect(s.innerHTML).not.toMatch(/name|姓名/);
  });
  it('chineseNumber', () => {
    expect(chineseNumber(1)).toBe('壹');
    expect(chineseNumber(10)).toBe('拾');
    expect(chineseNumber(12)).toBe('拾貳');
    expect(chineseNumber(23)).toBe('貳拾參');
    expect(chineseNumber(30)).toBe('參拾');
  });
  it('other generators return svg', () => {
    for (const s of [cardBack(), jiaobeiPiece('flat'), jiaobeiPiece('round'), emblemBadge('熊'), paperBackground(1920, 1080, mulberry32(1))]) {
      expect(s.getAttribute('viewBox')).toBeTruthy();
    }
  });
});
