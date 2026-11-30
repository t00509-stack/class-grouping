import { describe, it, expect } from 'vitest';
import { plant, emblemBadge, seal, cardFace, pairCardFace, cardArt, cardBack, jiaobeiPiece, paperBackground, chineseNumber } from '../../src/art';
import { EMBLEMS } from '../../src/core/types';
import { mulberry32 } from '../../src/core/rng';

describe('art', () => {
  it.each(EMBLEMS)('plant(%s) returns svg with viewBox', (e) => {
    const s = plant(e);
    expect(s.tagName.toLowerCase()).toBe('svg');
    expect(s.getAttribute('viewBox')).toBeTruthy();
  });
  it.each(['梅', '菊', '荷'] as const)('%s has >= 5 petals', (e) => {
    expect(plant(e).querySelectorAll('[data-part="petal"]').length).toBeGreaterThanOrEqual(5);
  });
  it('animated parts are tagged', () => {
    expect(plant('竹').querySelectorAll('[data-part="leaf"]').length).toBeGreaterThan(5);
    expect(plant('蘭').querySelectorAll('[data-part="flower"]').length).toBeGreaterThan(0);
    expect(plant('松').querySelectorAll('[data-part="needles"]').length).toBeGreaterThan(3);
  });
  it('seal contains its text', () => {
    expect(seal('梅', 'solid').textContent).toContain('梅');
    expect(seal('天命', 'outline').textContent).toBe('天命');
  });
  it('gradient ids are unique across instances', () => {
    const a = plant('梅'), b = plant('梅');
    const ids = (s: SVGSVGElement) => [...s.querySelectorAll('[id]')].map((n) => n.id);
    const overlap = ids(a).filter((x) => ids(b).includes(x));
    expect(overlap).toEqual([]);
  });
  it('pairCardFace shows both friends\' answers, marked as a pair, no names', () => {
    const a = { lines: [{ prompt: '我擅長的事', answer: '打籃球' }], typeTitle: '梅・熱血先鋒' };
    const b = { lines: [{ prompt: '我擅長的事', answer: '唱歌' }], typeTitle: null };
    const s = pairCardFace(a, b, 12);
    const text = s.textContent ?? '';
    expect(text).toContain('打籃球');
    expect(text).toContain('唱歌');
    expect(text).toContain('梅・熱血先鋒');
    expect(text).toContain('雙');
    expect(s.getAttribute('aria-label')).toContain('雙人卡');
    expect(s.innerHTML).not.toMatch(/姓名/);
    expect(cardArt({ number: 3, lines: a.lines, typeTitle: null, size: 2, lines2: b.lines }).classList.contains('card-pair')).toBe(true);
    expect(cardArt({ number: 3, lines: a.lines, typeTitle: null }).classList.contains('card-pair')).toBe(false);
  });
  it('cardFace renders all lines and no student name field', () => {
    const face = { lines: [{ prompt: '我擅長的事', answer: '畫畫設計' }, { prompt: '最喜歡的科目', answer: '自然' }], typeTitle: '竹・沉穩軍師' };
    const s = cardFace(face, 7);
    const text = s.textContent ?? '';
    for (const l of face.lines) { expect(text).toContain(l.prompt); expect(text).toContain(l.answer); }
    expect(text).toContain('柒');
    expect(text).toContain('竹・沉穩軍師');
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
    for (const s of [cardBack(), jiaobeiPiece('flat'), jiaobeiPiece('round'), emblemBadge('荷'), paperBackground(1920, 1080, mulberry32(1))]) {
      expect(s.getAttribute('viewBox')).toBeTruthy();
    }
  });
});
