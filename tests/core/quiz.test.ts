import { describe, it, expect } from 'vitest';
import { computeType, buildCardFace, shortPrompt } from '../../src/core/quiz';
import { DEFAULT_QUESTIONS } from '../../src/data/questionBank';
import { PERSONALITY_TYPES } from '../../src/data/personalityTypes';
import { mulberry32 } from '../../src/core/rng';

const personality = DEFAULT_QUESTIONS.filter((q) => q.kind === 'personality');
const interest = DEFAULT_QUESTIONS.filter((q) => q.kind === 'interest');

describe('quiz data', () => {
  it('exactly 6 distinct positive types', () => {
    expect(PERSONALITY_TYPES.length).toBe(6);
    expect(new Set(PERSONALITY_TYPES.map((t) => t.emblem)).size).toBe(6);
    expect(PERSONALITY_TYPES.map((t) => t.title)).toEqual([
      '狗狗・破冰先鋒', '兔子・細心守護', '貓咪・沉穩軍師', '狐狸・自在創意', '浣熊・可靠支柱', '小鴨・溫和調和',
    ]);
    for (const t of PERSONALITY_TYPES) expect(t.blurb.length).toBeGreaterThan(4);
  });
  it('question bank shape', () => {
    expect(new Set(DEFAULT_QUESTIONS.map((q) => q.id)).size).toBe(DEFAULT_QUESTIONS.length);
    expect(interest.length).toBeGreaterThanOrEqual(8);
    expect(personality.length).toBeGreaterThanOrEqual(12);
    expect(DEFAULT_QUESTIONS.filter((q) => q.kind === 'short').length).toBeGreaterThanOrEqual(1);
    for (const q of DEFAULT_QUESTIONS) if (q.kind !== 'short') expect(q.options.length).toBeGreaterThanOrEqual(3);
    for (const q of personality) {
      const emblems = new Set(q.options.flatMap((o) => Object.keys(o.typeScores ?? {})));
      expect(emblems.size).toBeGreaterThanOrEqual(3);
    }
  });
  it('every emblem is reachable from personality questions', () => {
    const all = new Set(personality.flatMap((q) => q.options.flatMap((o) => Object.keys(o.typeScores ?? {}))));
    expect(all.size).toBe(6);
  });
});

describe('computeType', () => {
  it('all 貓-leaning answers -> 貓', () => {
    const answers: Record<string, number> = {};
    for (const q of personality) {
      const idx = q.options.findIndex((o) => (o.typeScores?.['貓'] ?? 0) > 0);
      expect(idx).toBeGreaterThanOrEqual(0);
      answers[q.id] = idx;
    }
    expect(computeType(DEFAULT_QUESTIONS, answers, mulberry32(1))?.emblem).toBe('貓');
  });
  it('null when no personality questions', () => {
    expect(computeType(interest, { [interest[0].id]: 0 }, mulberry32(1))).toBeNull();
  });
});

describe('buildCardFace', () => {
  it('skips hidden questions and has no typeTitle without personality', () => {
    const qs = interest.slice(0, 3);
    const answers = { [qs[0].id]: 0, [qs[1].id]: 1, [qs[2].id]: 2 };
    const face = buildCardFace(qs, answers, [qs[1].id], mulberry32(1));
    expect(face.lines.length).toBe(2);
    expect(face.lines.map((l) => l.answer)).toEqual([qs[0].options[0].label, qs[2].options[2].label]);
    expect(face.typeTitle).toBeNull();
    for (const l of face.lines) expect([...l.prompt].length).toBeLessThanOrEqual(12);
  });
  it('includes short answers and type title', () => {
    const short = DEFAULT_QUESTIONS.find((q) => q.kind === 'short')!;
    const qs = [short, ...personality];
    const answers: Record<string, number | string> = { [short.id]: '我會倒著背九九乘法' };
    for (const q of personality) answers[q.id] = 0;
    const face = buildCardFace(qs, answers, [], mulberry32(1));
    expect(face.lines).toEqual([{ prompt: shortPrompt(short.prompt), answer: '我會倒著背九九乘法' }]);
    expect(face.typeTitle).not.toBeNull();
  });
  it('unanswered questions are skipped', () => {
    const qs = interest.slice(0, 2);
    const face = buildCardFace(qs, { [qs[0].id]: 0 }, [], mulberry32(1));
    expect(face.lines.length).toBe(1);
  });
});
