import { awaiting, teamPeople, roomLeft, type DraftState, type Resolution } from '../../core/draft';
import type { PublicDraft, PublicState } from '../../firebase/schema';
import { EMBLEMS, type MatchResult, type StudentId } from '../../core/types';
import type { PublicGroup } from '../../firebase/schema';

const CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
export function groupLabel(i: number): string {
  const n = i + 1;
  if (n <= 10) return `第${CN[n]}組`;
  return `第${n < 20 ? '十' : CN[Math.floor(n / 10)] + '十'}${n % 10 ? CN[n % 10] : ''}組`;
}

const bySeat = (a: StudentId, b: StudentId) => Number(a) - Number(b) || a.localeCompare(b);

/** 送上投影的分組：只有隊徽、組名和姓名（依座號排序，不透露配對過程） */
export function toPublicGroups(result: Partial<MatchResult> & Pick<MatchResult, 'groups'>, roster: Record<StudentId, string>): PublicGroup[] {
  return result.groups.map((g, i) => ({
    emblem: EMBLEMS[i % EMBLEMS.length],
    label: groupLabel(i),
    members: [...g].sort(bySeat).map((sid) => roster[sid] ?? sid),
  }));
}


/** 選卡狀態的公開版本：只有隊徽、隊長名字、哪隊拿了哪張卡（卡牌對應的學生絕不外流） */
export function toPublicDraft(
  state: DraftState,
  captainNames: Record<StudentId, string>,
  seq: number,
  resolution?: Resolution,
): PublicDraft {
  const taken: Record<string, number> = {};
  state.teams.forEach((t, i) => t.cards.forEach((c) => { taken[c] = i; }));
  return {
    round: state.round,
    phase: state.phase,
    teams: state.teams.map((t, i) => ({
      emblem: t.emblem, captainName: captainNames[t.captain] ?? '', cardIds: [...t.cards], cap: t.cap,
      people: teamPeople(state, i), total: teamPeople(state, i) + roomLeft(state, i),
    })),
    taken,
    waitingTeams: awaiting(state),
    lastReveal: resolution?.assigned ?? [],
    contests: (resolution?.contests ?? []).map((c) => ({ card: c.card, contenders: c.contenders, winner: c.winner, tosses: { ...c.tosses } })),
    destiny: resolution?.destiny ?? [],
    seq,
  };
}

/** 一張卡背後是哪幾位同學（雙人卡兩位） */
export const ownersOf = (cardOwner: Record<string, StudentId | StudentId[]>, cardId: string): StudentId[] => {
  const o = cardOwner[cardId];
  return o === undefined ? [] : Array.isArray(o) ? o : [o];
};

/** 每隊的成員（不含隊長）：隊長隊友＋卡牌主人 */
export function teamMembers(state: DraftState, team: number, cardOwner: Record<string, StudentId | StudentId[]>): StudentId[] {
  const t = state.teams[team];
  return [...(t.mates ?? []), ...t.cards.flatMap((c) => ownersOf(cardOwner, c))];
}

/** 全部選完後才能產生揭曉名單；每隊依座號排序，不透露被選的先後 */
export function buildReveal(
  state: DraftState,
  cardOwner: Record<string, StudentId | StudentId[]>,
  roster: Record<StudentId, string>,
): NonNullable<PublicState['reveal']> {
  if (state.phase !== 'done') throw new Error('選卡還沒結束，不能揭曉');
  return state.teams.map((t, i) => ({
    emblem: t.emblem,
    captainName: roster[t.captain] ?? '',
    members: teamMembers(state, i, cardOwner).sort(bySeat).map((sid) => ({ name: roster[sid] ?? '？' })),
  }));
}

/** Firebase 會把空陣列存成「不存在」、陣列中間的空值變成洞；讀回時補齊 */
export function normalizeMatchDraft(d: Partial<MatchResult> | null, groupCount?: number): MatchResult {
  const raw = (d?.groups ?? []) as (StudentId[] | undefined | null)[];
  const len = Math.max(groupCount ?? 0, raw.length);
  return {
    units: Array.from({ length: (d?.units ?? []).length }, (_, i) => (d?.units as (StudentId[] | undefined)[])[i] ?? []),
    groups: Array.from({ length: len }, (_, i) => raw[i] ?? []),
    needsReview: d?.needsReview ?? [],
  };
}

export function normalizePublicState(s: PublicState | null): PublicState {
  const st: PublicState = { ...(s ?? { scene: 'waiting' }) };
  st.cards = (st.cards ?? []).map((c) => ({
    ...c, lines: c.lines ?? [], typeTitle: c.typeTitle ?? null,
    ...(c.size && c.size > 1 ? { lines2: c.lines2 ?? [], typeTitle2: c.typeTitle2 ?? null } : {}),
  }));
  if (st.draft) {
    st.draft = {
      ...st.draft,
      teams: (st.draft.teams ?? []).map((t) => ({ ...t, cardIds: t.cardIds ?? [], captainName: t.captainName ?? '' })),
      taken: st.draft.taken ?? {},
      waitingTeams: st.draft.waitingTeams ?? [],
      lastReveal: st.draft.lastReveal ?? [],
      contests: st.draft.contests ?? [],
      destiny: st.draft.destiny ?? [],
    };
  }
  if (st.reveal) st.reveal = st.reveal.map((t) => ({ ...t, members: t.members ?? [] }));
  if (st.groups) st.groups = st.groups.map((g) => ({ ...g, members: g.members ?? [] }));
  return st;
}
