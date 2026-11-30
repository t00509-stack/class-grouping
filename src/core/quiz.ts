import { EMBLEMS, type Emblem, type Rng } from './types';
import type { Question } from '../data/questionBank';
import { PERSONALITY_TYPES, type PersonalityType } from '../data/personalityTypes';

export interface CardFace { lines: { prompt: string; answer: string }[]; typeTitle: string | null }

/** 卡面上的題目縮短版（12 個字以內） */
export function shortPrompt(prompt: string): string {
  const cleaned = prompt.replace(/[，,。．…？?！!：:]+$/u, '').replace(/…+$/u, '').trim();
  const chars = [...cleaned];
  return chars.length <= 12 ? cleaned : chars.slice(0, 11).join('') + '…';
}

export function computeType(
  questions: Question[],
  answers: Record<string, number | string>,
  rng: Rng,
): PersonalityType | null {
  const ps = questions.filter((q) => q.kind === 'personality');
  if (ps.length === 0) return null;
  const totals: Record<Emblem, number> = { 梅: 0, 蘭: 0, 竹: 0, 菊: 0, 松: 0, 荷: 0 };
  for (const q of ps) {
    const a = answers[q.id];
    if (typeof a !== 'number') continue;
    const opt = q.options[a];
    for (const [e, v] of Object.entries(opt?.typeScores ?? {})) totals[e as Emblem] += v ?? 0;
  }
  const max = Math.max(...EMBLEMS.map((e) => totals[e]));
  const best = EMBLEMS.filter((e) => totals[e] === max);
  const emblem = best[Math.floor(rng() * best.length)];
  return PERSONALITY_TYPES.find((t) => t.emblem === emblem)!;
}

export function buildCardFace(
  questions: Question[],
  answers: Record<string, number | string>,
  hidden: string[],
  rng: Rng,
): CardFace {
  const lines: CardFace['lines'] = [];
  for (const q of questions) {
    if (q.kind === 'personality' || hidden.includes(q.id)) continue;
    const a = answers[q.id];
    let answer: string | undefined;
    if (q.kind === 'short') answer = typeof a === 'string' ? a.trim().slice(0, 40) : undefined;
    else if (typeof a === 'number') answer = q.options[a]?.label;
    if (answer) lines.push({ prompt: shortPrompt(q.prompt), answer });
  }
  const anyPersonality = questions.some((q) => q.kind === 'personality' && !hidden.includes(q.id));
  const type = anyPersonality ? computeType(questions.filter((q) => !hidden.includes(q.id)), answers, rng) : null;
  return { lines, typeTitle: type?.title ?? null };
}
