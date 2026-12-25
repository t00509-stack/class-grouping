import { h, clear, toast, sortSeat, errorText, confirmDialog } from '../../ui/components';
import { tallyVotes, replaceCaptain, type Tally } from '../../core/voting';
import { breakTie } from '../../core/jiaobei';
import { createDraft, awaiting, submitPick, skipTeam, allPicked, resolve, fits, roomLeft, teamPeople, type DraftState } from '../../core/draft';
import { bindFriends, type Binding } from '../../core/binding';
import { buildCardFace } from '../../core/quiz';
import { defaultRng, shuffle, mulberry32 } from '../../core/rng';
import { ANIMAL_NAME, EMBLEMS, teamName, type StudentId } from '../../core/types';
import { DEFAULT_QUESTIONS, type Question } from '../../data/questionBank';
import { watch, patchPath, writePath, readPath, publish, submitOnBehalf, endRoom, commitIfSeq } from '../../firebase/room';
import { paths, type RoomMeta, type Submission, type PublicCard, type PublicState } from '../../firebase/schema';
import { emblemBadge, cardFace, cardArt } from '../../art';
import { toPublicDraft, buildReveal, teamMembers } from './publicView';
import { quizEditor } from '../student/quizForm';
import { sizeEditor } from './sizeEditor';
import { confirmEnd, type RemoteContext } from './context';

interface DraftPrivate {
  elected?: StudentId[];
  captainsPublished?: boolean;
  cardOwner?: Record<string, StudentId | StudentId[]>;
  /** 老師拆開的綁定（"a|b"），只在遙控頁看得到 */
  unbound?: string[];
  /** 選卡狀態＋版本號；只透過 commitIfSeq 寫入，兩台遙控同時開也只有一台會成功 */
  draft?: { seq: number; state: DraftState };
  hidden?: string[];
  counts?: Record<StudentId, number>;
}

/** Firebase 會丟掉空陣列／空物件，讀回來時補齊 */
function normalizeDraft(s: DraftState): DraftState {
  return {
    round: s.round ?? 1,
    teams: (s.teams ?? []).map((t) => ({ ...t, cards: t.cards ?? [], ...(t.mates?.length ? { mates: t.mates } : {}) })),
    remaining: s.remaining ?? [],
    picks: s.picks ?? {},
    doneThisRound: s.doneThisRound ?? [],
    phase: s.phase ?? 'picking',
    ...(s.sizes ? { sizes: s.sizes } : {}),
  };
}

/** 綁定用固定種子：老師預覽看到的，就是開始選卡時真正的綁定 */
const seedOf = (code: string) => [...code].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0, 7);
const bindKey = (a: StudentId, b: StudentId) => [a, b].sort().join('|');

const randomId = () => Math.floor(defaultRng() * 36 ** 8).toString(36).padStart(8, '0');

export function mountDraft(ctx: RemoteContext): void {
  const { code, roster, uid } = ctx;
  const present = sortSeat(Object.keys(roster));
  let meta: RoomMeta = ctx.meta;
  let subs: Record<StudentId, Submission> = {};
  let priv: DraftPrivate = {};
  let busy = false;
  /** 代填、代選畫面開著時，不要被即時更新刷掉 */
  let modal = false;
  const draftPath = `${paths.private(code)}/draft`;
  const dstate = (): DraftState | undefined => (priv.draft?.state ? normalizeDraft(priv.draft.state) : undefined);
  const dseq = (): number => priv.draft?.seq ?? 0;
  const view = h('div');
  ctx.root.appendChild(view);

  const savePriv = (patch: Partial<DraftPrivate>) => { priv = { ...priv, ...patch }; return patchPath(paths.private(code), patch as Record<string, unknown>); };
  const nameOf = (sid: StudentId) => roster[sid] ?? sid;
  const captainsList = (): StudentId[] => (priv.elected ?? []).filter(Boolean);
  const playersList = (): StudentId[] => present.filter((s) => !captainsList().includes(s));

  /** 互選綁定（老師拆開的不算）；沒開啟綁定時是空的 */
  function currentBinding(): Binding {
    if (!meta.settings?.bindFriends) return { captainMates: {}, pairs: [] };
    const unbound = new Set(priv.unbound ?? []);
    const prefs: Record<StudentId, StudentId[]> = {};
    for (const sid of present) prefs[sid] = subs[sid]?.prefs ?? [];
    // 被拆開的兩人，彼此的志願先拿掉，才不會又被綁回去
    for (const key of unbound) {
      const [a, b] = key.split('|');
      if (prefs[a]) prefs[a] = prefs[a].filter((x) => x !== b);
      if (prefs[b]) prefs[b] = prefs[b].filter((x) => x !== a);
    }
    return bindFriends(captainsList(), playersList(), prefs, mulberry32(seedOf(code)), meta.settings?.sizes);
  }

  readPath<DraftPrivate>(paths.private(code)).then((p) => {
    priv = p ?? {};
    render();
    // 私密狀態也即時同步（另一台遙控做的事，這台馬上看得到）
    watch<DraftPrivate>(paths.private(code), (v) => {
      const prevSeq = dseq();
      priv = v ?? {};
      if (meta.phase === 'drafting' && dseq() !== prevSeq) { const st = dstate(); if (st) watchRound(st); render(); void onPicks(); }
    });
    watch<RoomMeta>(paths.meta(code), (m) => { if (m && m.phase !== meta.phase) { meta = m; render(); } else if (m) meta = m; });
    watch<Record<StudentId, Submission>>(paths.submissions(code), (s) => { subs = s ?? {}; onSubs(); });
  });

  function onSubs() {
    if (meta.phase === 'vote' && !priv.captainsPublished) {
      const voted = present.filter((sid) => subs[sid]?.votes).length;
      publish(code, { scene: 'collecting', title: '投票選隊長', submittedCount: voted, totalCount: present.length }).catch(() => {});
      render();
    }
    if (meta.phase === 'quiz') {
      const players = present.filter((s) => !captainsList().includes(s));
      const done = players.filter((sid) => subs[sid]?.answers).length;
      publish(code, { scene: 'collecting', title: '填寫神祕卡牌', submittedCount: done, totalCount: players.length }).catch(() => {});
      render();
    }
  }

  function render() {
    if (modal) return;
    clear(view);
    switch (meta.phase) {
      case 'lobby': return renderLobby();
      case 'vote': return priv.captainsPublished ? renderQuizSetup() : renderVote();
      case 'quiz': return renderQuiz();
      case 'drafting': return renderDrafting();
      default: return renderFinished();
    }
  }

  // ── 1. 設定隊長人數 ──
  function renderLobby() {
    if (present.length < 4) {
      view.appendChild(h('section', { class: 'panel' }, h('h2', {}, '人數太少'), h('p', { class: 'muted' }, '隊長選秀至少需要 4 位出席同學（2 隊、每隊 2 人）。可以改用意願配對。')));
      return;
    }
    const max = Math.min(6, Math.floor(present.length / 2));
    const sel = h('select', {}, ...Array.from({ length: Math.max(1, max - 1) }, (_, i) => i + 2).map((n) => h('option', { value: String(n), selected: n === Math.min(4, max) }, `${n} 位隊長（${n} 隊）`)));
    const preview = h('p', { class: 'muted' });
    const start = h('button', {
      class: 'btn gold', onclick: async () => {
        const sizes = editor.value();
        await patchPath(paths.meta(code), { phase: 'vote', settings: { captainCount: Number(sel.value), bindFriends: bind.checked, ...(sizes ? { sizes } : {}) } });
        await publish(code, { scene: 'collecting', title: '投票選隊長', submittedCount: 0, totalCount: present.length });
      },
    }, '開始投票');
    const editor = sizeEditor(present.length, {
      title: '自己規定每隊人數', hint: '人數包含隊長。沒有勾選就平均分配，多出來的人隨機放到幾隊。',
      label: (i) => [emblemBadge(EMBLEMS[i]), teamName(EMBLEMS[i])],
      onChange: (ok) => { start.disabled = !ok; },
    });
    const upd = () => { const n = Number(sel.value); preview.textContent = `${present.length} 人分 ${n} 隊，每隊約 ${Math.floor(present.length / n)}～${Math.ceil(present.length / n)} 人。隊伍依序：${EMBLEMS.slice(0, n).map((e) => ANIMAL_NAME[e]).join('、')}`; editor.reset(n); };
    sel.addEventListener('change', upd); upd();
    const bind = h('input', { type: 'checkbox', checked: true }) as HTMLInputElement;
    view.appendChild(h('section', { class: 'panel' },
      h('h2', {}, '隊長選秀・設定'),
      sel, preview, editor.el,
      h('label', { style: { display: 'flex', gap: '8px', alignItems: 'flex-start', marginTop: '10px' } }, bind,
        h('span', {}, '互選的好朋友先綁在一起',
          h('span', { class: 'muted', style: { display: 'block', fontWeight: '400', fontSize: '.9rem' } }, '填問卷時大家（包含隊長）也填「想和誰當隊友」。跟隊長互選的同學直接加入隊長那一隊；其他互選的兩人合成一張雙人卡，讓隊長一次選走。'))),
      h('div', { class: 'row', style: { justifyContent: 'flex-end' } },
        start,
      ),
    ));
  }

  // ── 2. 投票 ──
  function renderVote() {
    const n = meta.settings?.captainCount ?? 4;
    const votes: Record<StudentId, StudentId[]> = {};
    for (const sid of present) if (subs[sid]?.votes) votes[sid] = subs[sid].votes!;
    const tally: Tally = tallyVotes(votes, n, present);
    if (JSON.stringify(tally.counts) !== JSON.stringify(priv.counts ?? {})) savePriv({ counts: tally.counts }).catch(() => {});
    let elected = priv.elected?.length ? [...priv.elected] : [...tally.elected];
    while (elected.length < n) elected.push('');
    elected = elected.slice(0, n);
    const voted = present.filter((sid) => votes[sid]).length;

    const ranked = Object.keys(tally.counts).sort((a, b) => tally.counts[b] - tally.counts[a]);
    const table = h('table', { class: 'votes' }, h('tr', {}, h('th', {}, '同學'), h('th', {}, '票數')),
      ...ranked.slice(0, 12).map((sid) => h('tr', {}, h('td', {}, nameOf(sid)), h('td', {}, String(tally.counts[sid])))));

    const slots = h('div', { class: 'teams-status' });
    const drawSlots = () => {
      clear(slots);
      elected.forEach((cur, i) => {
        const sel = h('select', {
          onchange: () => {
            const v = sel.value;
            if (v && elected.includes(v)) { toast('這位已經是隊長了'); sel.value = cur; return; }
            elected = cur && v ? replaceCaptain(elected, cur, v) : elected.map((x, j) => (j === i ? v : x));
            savePriv({ elected }).catch(() => {});
            drawSlots();
          },
        }, h('option', { value: '' }, '（請選擇）'), ...present.map((sid) => h('option', { value: sid, selected: sid === cur }, `${sid} ${nameOf(sid)}${tally.counts[sid] ? `（${tally.counts[sid]}票）` : ''}`)));
        slots.appendChild(h('div', { class: 'team-box' }, h('h3', {}, emblemBadge(EMBLEMS[i]), `${teamName(EMBLEMS[i])}隊長${meta.settings?.sizes ? `（全隊 ${meta.settings.sizes[i]} 人）` : ''}`), sel));
      });
    };
    drawSlots();

    const tieBox = tally.tie && !priv.elected?.length ? h('div', { class: 'panel' },
      h('h3', {}, `同票：${tally.tie.candidates.map(nameOf).join('、')} 爭取 ${tally.tie.slots} 個名額`),
      h('button', {
        class: 'btn gold', onclick: async () => {
          const winners = breakTie(tally.tie!.candidates, tally.tie!.slots, defaultRng);
          const tosses: Record<string, string> = {};
          const labels: Record<string, string> = {};
          for (const c of tally.tie!.candidates) { tosses[c] = winners.includes(c) ? '聖筊' : defaultRng() < 0.5 ? '笑筊' : '陰筊'; labels[c] = nameOf(c); }
          await publish(code, { scene: 'collecting', title: '投票選隊長', submittedCount: voted, totalCount: present.length, tieToss: { tosses, labels, seq: Date.now() } });
          elected = [...tally.elected, ...winners];
          await savePriv({ elected });
          render();
        },
      }, '在投影上擲筊決定'),
    ) : null;

    view.appendChild(h('section', { class: 'panel' },
      h('div', { class: 'row' }, h('h2', { class: 'grow' }, '投票選隊長（票數只有你看得到）'), h('span', { class: 'stat' }, `${voted}/${present.length}`)),
      h('div', { class: 'row', style: { alignItems: 'flex-start' } }, h('div', { class: 'grow' }, table), h('div', { class: 'grow' }, h('p', { class: 'muted' }, '可以直接改選隊長（例如人選不適合，或有人缺席）。'), slots)),
      tieBox,
      h('div', { class: 'row', style: { justifyContent: 'flex-end', marginTop: '12px' } },
        h('button', {
          class: 'btn gold', onclick: async () => {
            if (elected.some((x) => !x) || new Set(elected).size !== elected.length) return toast('每隊都要有一位不同的隊長');
            if (tally.tie && !priv.elected?.length) return toast('還有同票，請先擲筊或手動選人');
            const caps: Record<string, string> = {};
            elected.forEach((sid, i) => { caps[String(i)] = sid; });
            await writePath(paths.captains(code), caps);
            await savePriv({ elected, captainsPublished: true });
            await publish(code, { scene: 'captains', captains: elected.map((sid, i) => ({ emblem: EMBLEMS[i], name: nameOf(sid) })) });
            render();
          },
        }, '公布隊長'),
      ),
    ));
  }

  // ── 3. 選題 ──
  async function renderQuizSetup() {
    const custom = Object.values((await readPath<Record<string, Question>>(paths.teacherQuestions(uid))) ?? {});
    const bank = [...DEFAULT_QUESTIONS, ...custom];
    const picked = new Set<string>(['i-good-at', 'i-recess', 's-fun-fact', ...DEFAULT_QUESTIONS.filter((q) => q.kind === 'personality').map((q) => q.id)]);
    const list = h('div', { class: 'q-list' });
    const drawList = () => {
      clear(list);
      for (const [title, kind] of [['興趣題（答案印在卡面）', 'interest'], ['心理小測驗（算出一個正面稱號）', 'personality'], ['簡答', 'short']] as const) {
        list.appendChild(h('h3', {}, title));
        for (const q of bank.filter((x) => x.kind === kind)) {
          const cb = h('input', { type: 'checkbox', checked: picked.has(q.id), onchange: () => { if (cb.checked) picked.add(q.id); else picked.delete(q.id); } }) as HTMLInputElement;
          list.appendChild(h('label', {}, cb, h('span', {}, q.prompt, q.kind !== 'short' ? h('span', { class: 'muted' }, `　${q.options.map((o) => o.label).slice(0, 4).join('／')}${q.options.length > 4 ? '…' : ''}`) : null)));
        }
      }
    };
    drawList();
    const newPrompt = h('input', { type: 'text', placeholder: '新題目，例如：最喜歡的季節' }) as HTMLInputElement;
    const newOpts = h('input', { type: 'text', placeholder: '選項用逗號分開，例如：春,夏,秋,冬' }) as HTMLInputElement;
    view.appendChild(h('section', { class: 'panel' },
      h('h2', {}, '選擇問卷題目'),
      h('p', { class: 'muted' }, '建議 2～3 題興趣題＋心理測驗＋1 題簡答。心理測驗會變成卡面上的一行稱號。'),
      list,
      h('h3', {}, '新增自己的題目'),
      h('div', { class: 'row' }, h('div', { class: 'grow' }, newPrompt), h('div', { class: 'grow' }, newOpts),
        h('button', {
          class: 'btn secondary', onclick: async () => {
            const opts = newOpts.value.split(/[,，、]/).map((s) => s.trim()).filter(Boolean);
            if (!newPrompt.value.trim() || opts.length < 3) return toast('請輸入題目和至少 3 個選項');
            const q: Question = { id: `c-${randomId()}`, kind: 'interest', prompt: newPrompt.value.trim(), options: opts.map((label) => ({ label })) };
            await writePath(`${paths.teacherQuestions(uid)}/${q.id}`, q);
            bank.push(q); picked.add(q.id);
            newPrompt.value = ''; newOpts.value = '';
            drawList();
          },
        }, '新增')),
      h('div', { class: 'row', style: { justifyContent: 'flex-end', marginTop: '12px' } },
        h('button', {
          class: 'btn gold', onclick: async () => {
            const qs = bank.filter((q) => picked.has(q.id));
            if (!qs.some((q) => q.kind !== 'personality')) return toast('至少要選一題興趣題或簡答');
            await patchPath(paths.meta(code), { phase: 'quiz', settings: { ...meta.settings, questions: qs, questionIds: qs.map((q) => q.id) } });
            const players = present.filter((s) => !captainsList().includes(s));
            await publish(code, { scene: 'collecting', title: '填寫神祕卡牌', submittedCount: 0, totalCount: players.length });
          },
        }, '開始填問卷'),
      ),
    ));
  }

  // ── 4. 問卷進度、卡面預覽、隱藏 ──
  function renderQuiz() {
    const questions = (meta.settings?.questions ?? []) as Question[];
    const players = present.filter((s) => !captainsList().includes(s));
    const done = players.filter((s) => subs[s]?.answers);
    const missing = players.filter((s) => !subs[s]?.answers);
    const hidden = new Set(priv.hidden ?? []);
    const preview = h('div', { class: 'card-preview' });
    for (const sid of done) {
      const hiddenFor = questions.filter((q) => hidden.has(`${sid}:${q.id}`)).map((q) => q.id);
      const face = buildCardFace(questions, subs[sid].answers ?? {}, hiddenFor, () => 0.5);
      const toggles = h('div', {}, ...questions.filter((q) => q.kind !== 'personality' && subs[sid].answers?.[q.id] !== undefined).map((q) => {
        const key = `${sid}:${q.id}`;
        const cb = h('input', {
          type: 'checkbox', checked: hidden.has(key), onchange: async () => {
            if (cb.checked) hidden.add(key); else hidden.delete(key);
            await savePriv({ hidden: [...hidden] }); render();
          },
        }) as HTMLInputElement;
        return h('label', { style: { display: 'flex', gap: '6px', fontWeight: '400', fontSize: '.85rem' } }, cb, `隱藏「${q.prompt}」`);
      }));
      preview.appendChild(h('figure', {}, cardFace(face, 0), h('figcaption', {}, h('strong', {}, nameOf(sid)), toggles)));
    }
    view.appendChild(h('section', { class: 'panel' },
      h('div', { class: 'row' }, h('h2', { class: 'grow' }, '神祕卡牌問卷'), h('span', { class: 'stat' }, `${done.length}/${players.length}`)),
      bindingPanel(),
      missing.length ? h('div', {}, h('h3', {}, '還沒送出（點名字代填）'), h('div', { class: 'row' }, ...missing.map((sid) => h('button', { class: 'chip', onclick: () => proxyQuiz(sid, questions) }, `${nameOf(sid)}・代填`)))) : h('p', { class: 'ok' }, '全部都送出了！'),
      h('p', { class: 'muted' }, '下面是卡面預覽（只有你看得到名字）。答案太容易被認出來的，可以勾選隱藏。沒送出的同學也會有一張卡（只有編號）。'),
      preview,
      h('div', { class: 'row', style: { justifyContent: 'flex-end', marginTop: '12px' } },
        h('button', { class: 'btn gold', onclick: startDraft }, '產生卡牌，開始選卡'),
      ),
    ));
  }

  /** 綁定預覽（只有老師看得到）：可以拆開不適合的組合 */
  function bindingPanel(): HTMLElement | null {
    if (!meta.settings?.bindFriends) return null;
    const b = currentBinding();
    const filled = present.filter((sid) => subs[sid]?.prefs?.length).length;
    const unbound = new Set(priv.unbound ?? []);
    const split = (a: StudentId, c: StudentId) => h('button', {
      class: 'btn secondary small', onclick: async () => { unbound.add(bindKey(a, c)); await savePriv({ unbound: [...unbound] }); render(); },
    }, '拆開');
    const caps = captainsList();
    const mateRows = caps.filter((c) => b.captainMates[c]).map((c) => h('div', { class: 'bind-row' },
      emblemBadge(EMBLEMS[caps.indexOf(c)]), h('span', { class: 'grow' }, `${nameOf(c)}（隊長）＋ ${nameOf(b.captainMates[c])}`), split(c, b.captainMates[c])));
    const pairRows = b.pairs.map(([x, y]) => h('div', { class: 'bind-row' },
      h('span', { class: 'pair-tag' }, '雙人卡'), h('span', { class: 'grow' }, `${nameOf(x)} ＋ ${nameOf(y)}`), split(x, y)));
    return h('div', { class: 'bind-box' },
      h('div', { class: 'row' }, h('h3', { class: 'grow', style: { margin: '0' } }, '互選綁定（只有你看得到）'), h('span', { class: 'muted' }, `${filled}/${present.length} 人填了隊友志願`)),
      mateRows.length || pairRows.length
        ? h('div', {}, ...mateRows, ...pairRows)
        : h('p', { class: 'muted' }, '目前還沒有互相選擇的同學。'),
      unbound.size ? h('button', { class: 'btn secondary small', onclick: async () => { await savePriv({ unbound: [] }); render(); } }, `恢復拆開的 ${unbound.size} 組`) : null,
      h('p', { class: 'muted', style: { fontSize: '.85rem' } }, '每位隊長最多帶一位隊友；雙人卡的數量會自動控制在各隊放得下的範圍。'),
    );
  }

  function proxyQuiz(sid: StudentId, questions: Question[]) {
    let answers: Record<string, number | string> = subs[sid]?.answers ?? {};
    modal = true;
    clear(view);
    view.appendChild(h('section', { class: 'panel' },
      h('h2', {}, `替 ${nameOf(sid)} 代填`),
      quizEditor(questions, answers, (a) => { answers = a; }),
      h('div', { class: 'row', style: { justifyContent: 'flex-end' } },
        h('button', { class: 'btn secondary', onclick: () => { modal = false; render(); } }, '取消'),
        h('button', { class: 'btn', onclick: async () => { await submitOnBehalf(code, sid, { answers }); toast('已代填'); modal = false; render(); } }, '送出'),
      ),
    ));
  }

  async function startDraft() {
    if (!(await confirmDialog('產生卡牌後就不能再改問卷了，確定開始選卡？', '開始選卡'))) return;
    try {
      const questions = (meta.settings?.questions ?? []) as Question[];
      const players = playersList();
      const hidden = new Set(priv.hidden ?? []);
      const binding = currentBinding();
      const mates: Record<StudentId, StudentId[]> = {};
      for (const [c, m] of Object.entries(binding.captainMates)) mates[c] = [m];
      const bound = new Set([...Object.values(binding.captainMates), ...binding.pairs.flat()]);
      // 每張卡背後的同學：單人一位、雙人卡兩位
      const units: StudentId[][] = [...players.filter((s) => !bound.has(s)).map((s) => [s]), ...binding.pairs];
      const faceOf = (sid: StudentId) => {
        const hiddenFor = questions.filter((q) => hidden.has(`${sid}:${q.id}`)).map((q) => q.id);
        return buildCardFace(questions, subs[sid]?.answers ?? {}, hiddenFor, defaultRng);
      };
      const cardOwner: Record<string, StudentId | StudentId[]> = {};
      const sizes: Record<string, number> = {};
      const cards: PublicCard[] = shuffle(units, defaultRng).map((unit, i) => {
        const id = randomId() + i.toString(36);
        const [a, b] = shuffle(unit, defaultRng);
        const fa = faceOf(a);
        cardOwner[id] = b ? [a, b] : a;
        if (!b) return { id, number: i + 1, lines: fa.lines, typeTitle: fa.typeTitle };
        sizes[id] = 2;
        const fb = faceOf(b);
        return { id, number: i + 1, lines: fa.lines, typeTitle: fa.typeTitle, size: 2, lines2: fb.lines, typeTitle2: fb.typeTitle };
      });
      const state = createDraft(captainsList(), cards.map((c) => c.id), defaultRng, { sizes, mates, totals: meta.settings?.sizes });
      await savePriv({ cardOwner });
      if (!(await commitIfSeq(draftPath, 0, { state }))) { toast('另一台遙控已經開始選卡了'); return; }
      await patchPath(paths.meta(code), { phase: 'drafting' });
      await publish(code, { scene: 'draftBoard', cards, draft: toPublicDraft(state, roster, 1) });
      publicCards = cards;
    } catch (e) { toast(errorText(e)); }
  }

  // ── 5. 選卡（遙控頁是唯一裁判）──
  let publicCards: PublicCard[] | null = null;
  let picksOff: (() => void) | null = null;
  let watchedRound = -1;
  let livePicks: Record<string, string> = {};

  async function ensureCards() {
    if (!publicCards) publicCards = ((await readPath<PublicState>(paths.public(code)))?.cards) ?? [];
    return publicCards;
  }

  function watchRound(state: DraftState) {
    if (state.round === watchedRound) return;
    watchedRound = state.round;
    picksOff?.();
    livePicks = {};
    picksOff = watch<Record<string, string>>(`${paths.picks(code)}/${state.round}`, (p) => {
      livePicks = p ?? {};
      onPicks();
    });
  }

  function stateWithPicks(base: DraftState): DraftState {
    let s: DraftState = { ...base, picks: {} };
    for (const t of awaiting(base)) {
      const c = livePicks[String(t)];
      // 放不下的暗選（極少見的時間差）直接忽略，隊長頁會請他重選
      if (c && fits(base, t, c)) s = submitPick(s, t, c);
    }
    return s;
  }

  async function onPicks() {
    const base = dstate();
    if (!base || base.phase === 'done' || busy) { render(); return; }
    const s = stateWithPicks(base);
    if (!allPicked(s)) { render(); return; }
    await doResolve(s);
  }

  async function doResolve(s: DraftState) {
    if (busy) return;
    busy = true;
    try {
      const { state, resolution } = resolve(s, defaultRng);
      const from = dseq();
      // 只有一台遙控能提交這一步；另一台會收到更新後自動同步
      if (!(await commitIfSeq(draftPath, from, { state }))) return;
      priv = { ...priv, draft: { seq: from + 1, state } };
      const cards = await ensureCards();
      // 先公布新狀態，再清掉撞卡輸家的舊暗選，避免隊長在空檔又選到已被拿走的卡
      await publish(code, { scene: 'draftBoard', cards, draft: toPublicDraft(state, roster, from + 1, resolution) });
      if (state.round === s.round) {
        for (const t of awaiting(state)) await writePath(paths.pick(code, s.round, t), null);
      }
      if (state.round !== s.round) livePicks = {};
    } catch (e) { toast(errorText(e)); } finally { busy = false; }
    render();
    // 忙碌期間可能有新的暗選送到，再檢查一次
    const now = dstate();
    if (now && now.phase !== 'done') {
      watchRound(now);
      void onPicks();
    }
  }

  function renderDrafting() {
    const base = dstate();
    if (!base) { view.appendChild(h('p', {}, '讀取中…')); return; }
    watchRound(base);
    const s = stateWithPicks(base);
    const wait = new Set(awaiting(s));
    const boxes = h('div', { class: 'teams-status' });
    base.teams.forEach((t, i) => {
      const status = base.phase === 'done' ? h('span', { class: 'ok' }, '完成')
        : !wait.has(i) ? h('span', { class: 'muted' }, roomLeft(base, i) <= 0 ? '已滿' : '本輪完成')
          : s.picks[i] ? h('span', { class: 'ok' }, '已暗選') : h('span', { class: 'wait' }, '選卡中…');
      const actions = base.phase !== 'done' && wait.has(i) && !s.picks[i] ? h('div', { class: 'row', style: { marginTop: '6px' } },
        h('button', { class: 'btn secondary small', onclick: () => proxyPick(i) }, '代選'),
        h('button', {
          class: 'btn secondary small', onclick: async () => {
            if (!(await confirmDialog(`讓${teamName(t.emblem)}這一輪跳過？`, '跳過'))) return;
            // 對話框開著時狀態可能已經變了（隊長剛好送出、或已經亮牌），重新確認
            const cur = dstate();
            if (busy || !cur || cur.round !== base.round || !awaiting(cur).includes(i) || livePicks[String(i)]) {
              toast('這一隊剛剛已經選好了，不用跳過');
              render();
              return;
            }
            const next = skipTeam(cur, i);
            const from = dseq();
            if (await commitIfSeq(draftPath, from, { state: next })) {
              priv = { ...priv, draft: { seq: from + 1, state: next } };
              await publish(code, { scene: 'draftBoard', cards: await ensureCards(), draft: toPublicDraft(next, roster, from + 1) });
            }
            render();
            void onPicks();
          },
        }, '本輪跳過')) : null;
      boxes.appendChild(h('div', { class: 'team-box' },
        h('h3', {}, emblemBadge(t.emblem), `${teamName(t.emblem)}・${nameOf(t.captain)}`),
        h('div', {}, `${teamPeople(base, i)}／${teamPeople(base, i) + roomLeft(base, i)} 人　`, status),
        h('div', { class: 'muted', style: { fontSize: '.85rem' } }, teamMembers(base, i, priv.cardOwner ?? {}).map(nameOf).join('、')),
        actions));
    });
    view.appendChild(h('section', { class: 'panel' },
      h('h2', {}, base.phase === 'done' ? '選卡完成！' : `第 ${base.round} 輪選卡`),
      h('p', { class: 'muted' }, '隊長全部送出後會自動亮牌；撞卡時投影會擲筊。隊長斷線時可以代選或讓該隊本輪跳過。下方名字只有你看得到。'),
      boxes,
      h('div', { class: 'row', style: { justifyContent: 'flex-end', marginTop: '12px' } },
        base.phase === 'done'
          ? h('button', {
            class: 'btn gold', onclick: async () => {
              const reveal = buildReveal(base, priv.cardOwner ?? {}, roster);
              await publish(code, { scene: 'finale', reveal });
              await patchPath(paths.meta(code), { phase: 'finished' });
            },
          }, '揭曉！')
          : null,
      ),
    ));
  }

  async function proxyPick(team: number) {
    const base = dstate()!;
    const cards = await ensureCards();
    const remaining = cards.filter((c) => fits(base, team, c.id)).sort((a, b) => a.number - b.number);
    modal = true;
    clear(view);
    view.appendChild(h('section', { class: 'panel' },
      h('h2', {}, `替${teamName(base.teams[team].emblem)}代選`),
      h('div', { class: 'card-preview' }, ...remaining.map((c) => h('button', {
        style: { all: 'unset', cursor: 'pointer' },
        onclick: async () => { modal = false; await writePath(paths.pick(code, base.round, team), c.id); render(); },
      }, cardArt(c)))),
      h('button', { class: 'btn secondary', onclick: () => { modal = false; render(); } }, '取消'),
    ));
  }

  // ── 6. 揭曉後 ──
  function renderFinished() {
    const base = dstate();
    view.appendChild(h('section', { class: 'panel center' },
      h('h2', {}, '揭曉完成'),
      h('p', { class: 'muted' }, '結束房間後，問卷答案與票數會刪除，只保留分組結果。'),
      h('div', { class: 'row', style: { justifyContent: 'center' } },
        base ? h('button', { class: 'btn secondary', onclick: async () => { await publish(code, { scene: 'finale', reveal: buildReveal(base, priv.cardOwner ?? {}, roster) }); } }, '再播一次揭曉') : null,
        h('button', {
          class: 'btn', onclick: async () => {
            if (!(await confirmEnd())) return;
            const groups = base ? buildReveal(base, priv.cardOwner ?? {}, roster).map((t) => ({ emblem: t.emblem, members: [t.captainName, ...t.members.map((m) => m.name)] })) : [];
            await endRoom(uid, code, groups);
            toast('房間已結束，分組結果已保存');
            ctx.goHome();
          },
        }, '結束房間'),
      ),
    ));
  }
}
