import { h, toast, errorText } from '../../ui/components';
import { submit, readMySubmission } from '../../firebase/room';
import type { Question } from '../../data/questionBank';
import { FOR_FUN_NOTE } from '../../data/personalityTypes';
import type { StudentContext } from './main';

/** 問卷（學生頁與老師代填共用） */
export function quizEditor(questions: Question[], initial: Record<string, number | string>, onChange: (a: Record<string, number | string>) => void): HTMLElement {
  const answers: Record<string, number | string> = { ...initial };
  const root = h('div');
  const interest = questions.filter((q) => q.kind !== 'personality');
  const personality = questions.filter((q) => q.kind === 'personality');
  const block = (q: Question) => {
    if (q.kind === 'short') {
      const input = h('input', { type: 'text', maxlength: 40, placeholder: '寫一句就好（會印在卡上，別寫名字喔）', value: String(answers[q.id] ?? '') }) as HTMLInputElement;
      input.addEventListener('input', () => { answers[q.id] = input.value; onChange({ ...answers }); });
      return h('div', { class: 'q-block' }, h('h3', {}, q.prompt), input);
    }
    const opts = h('div', { class: 'opts' });
    const draw = () => {
      opts.replaceChildren(...q.options.map((o, i) => h('button', {
        class: 'chip', 'aria-pressed': String(answers[q.id] === i),
        onclick: () => { answers[q.id] = i; draw(); onChange({ ...answers }); },
      }, o.label)));
    };
    draw();
    return h('div', { class: 'q-block' }, h('h3', {}, q.prompt), opts);
  };
  interest.forEach((q) => root.appendChild(block(q)));
  if (personality.length) {
    root.appendChild(h('h2', { style: { marginTop: '20px' } }, '小測驗'));
    root.appendChild(h('p', { class: 'for-fun' }, FOR_FUN_NOTE));
    personality.forEach((q) => root.appendChild(block(q)));
  }
  return root;
}

export function mountQuizForm(ctx: StudentContext): () => void {
  const questions = (ctx.meta.settings?.questions ?? []) as Question[];
  let answers: Record<string, number | string> = {};
  const box = h('div');
  const status = h('span', { class: 'muted' });
  const btn = h('button', { class: 'btn gold', onclick: send }, '送出');
  ctx.root.appendChild(h('div', { class: 'panel' },
    h('h2', {}, '神祕卡牌問卷'),
    h('p', { class: 'muted' }, '你的答案會變成一張「不寫名字」的卡牌，讓隊長們猜猜看。'),
    box,
    h('div', { class: 'row sticky-bar' }, status, h('span', { class: 'grow' }), btn),
  ));
  readMySubmission(ctx.code, ctx.sid).then((s) => {
    answers = s?.answers ?? {};
    if (s?.answers) { btn.textContent = '更新答案'; status.textContent = '已送出，還可以修改'; }
    box.appendChild(quizEditor(questions, answers, (a) => { answers = a; }));
  }).catch(() => box.appendChild(quizEditor(questions, {}, (a) => { answers = a; })));
  async function send() {
    const missing = questions.filter((q) => q.kind !== 'short' && answers[q.id] === undefined).length;
    if (missing) return toast(`還有 ${missing} 題沒選喔`);
    try {
      await submit(ctx.code, ctx.sid, { answers });
      btn.textContent = '更新答案';
      status.textContent = '已送出，還可以修改';
      toast('已送出！看大螢幕等選卡吧');
    } catch (e) { toast(errorText(e)); }
  }
  return () => {};
}
