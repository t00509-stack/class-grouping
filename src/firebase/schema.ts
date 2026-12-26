import type { Emblem, MatchResult, StudentId } from '../core/types';
import type { DraftState } from '../core/draft';

/** 資料庫路徑（全部集中在這裡，避免各頁面拼錯） */
export const paths = {
  teacher: (uid: string) => `teachers/${uid}`,
  teacherRoster: (uid: string) => `teachers/${uid}/roster`,
  teacherResults: (uid: string) => `teachers/${uid}/results`,
  teacherQuestions: (uid: string) => `teachers/${uid}/questions`,
  teacherRooms: (uid: string) => `teachers/${uid}/rooms`, // 房間索引，供清除過期房間
  room: (code: string) => `rooms/${code}`,
  meta: (code: string) => `rooms/${code}/meta`,
  roster: (code: string) => `rooms/${code}/roster`,
  claims: (code: string) => `rooms/${code}/claims`,
  claim: (code: string, sid: StudentId) => `rooms/${code}/claims/${sid}`,
  submissions: (code: string) => `rooms/${code}/submissions`,
  submission: (code: string, sid: StudentId) => `rooms/${code}/submissions/${sid}`,
  private: (code: string) => `rooms/${code}/private`,
  captains: (code: string) => `rooms/${code}/captains`,
  picks: (code: string) => `rooms/${code}/picks`,
  pick: (code: string, round: number, team: number) => `rooms/${code}/picks/${round}/${team}`,
  public: (code: string) => `rooms/${code}/public`,
} as const;

export type Mode = 'match' | 'draft';

/** 房間流程階段（學生頁依此顯示對應表單） */
export type Phase =
  | 'lobby' // 等待學生加入
  | 'prefs' // 填志願（意願配對）
  | 'matchReview' // 老師微調中
  | 'vote' // 投票選隊長
  | 'quiz' // 填問卷
  | 'drafting' // 選卡中
  | 'finished';

export interface RoomMeta { owner: string; mode: Mode; createdAt: number; phase: Phase; settings?: RoomSettings }
export interface RoomSettings {
  size?: number; // 意願配對：每組人數
  count?: number; // 意願配對：組數
  sizes?: number[]; // 老師規定的各組（隊）人數，依組別順序；沒有就平均分配
  captainCount?: number; // 隊長選秀：隊長人數 N
  bindFriends?: boolean; // 隊長選秀：互選的同學先綁在一起
  questionIds?: string[]; // 本次問卷題目
  questions?: unknown[]; // 本次問卷題目（完整內容，學生頁直接讀取）
}

export interface Submission {
  prefs?: StudentId[];
  votes?: StudentId[];
  answers?: Record<string, number | string>;
  at: number;
  byTeacher?: boolean;
}

export interface PublicCard {
  id: string;
  number: number;
  lines: { prompt: string; answer: string }[];
  typeTitle: string | null;
  /** 雙人卡：互選的兩位同學合成一張，第二位的卡面放在 lines2 */
  size?: number;
  lines2?: { prompt: string; answer: string }[];
  typeTitle2?: string | null;
}
export interface PublicGroup { emblem: Emblem; label: string; members: string[] }

export type Scene = 'waiting' | 'collecting' | 'groups' | 'captains' | 'draftBoard' | 'contest' | 'finale' | 'rules';

export interface PublicDraftTeam {
  emblem: Emblem;
  captainName: string;
  cardIds: string[];
  cap: number;
  people?: number; // 目前人數（含隊長、隊長隊友）
  total?: number; // 這一隊最後的人數
}
export interface PublicDraft {
  round: number;
  phase: 'picking' | 'done';
  teams: PublicDraftTeam[];
  taken: Record<string, number>; // cardId → teamIdx（只公開哪隊拿走，不公開是誰）
  waitingTeams: number[]; // 本輪還在選的隊
  lastReveal?: { team: number; card: string }[];
  contests?: { card: string; contenders: number[]; winner: number; tosses: Record<string, string> }[];
  destiny?: { team: number; card: string }[];
  seq: number; // 每次更新遞增，展示頁據此播放動畫
}

export interface PublicState {
  scene: Scene;
  title?: string;
  submittedCount?: number;
  totalCount?: number;
  cards?: PublicCard[];
  draft?: PublicDraft;
  groups?: PublicGroup[];
  captains?: { emblem: Emblem; name: string }[];
  reveal?: { emblem: Emblem; captainName: string; members: { name: string }[] }[];
  rules?: { mode: Mode; bindFriends?: boolean };
  tieToss?: { tosses: Record<string, string>; labels: Record<string, string>; seq: number };
  updatedAt?: number;
}

export interface PrivateState {
  counts?: Record<StudentId, number>;
  cardOwner?: Record<string, StudentId | StudentId[]>;
  matchDraft?: { groups: StudentId[][]; units: StudentId[][]; needsReview: StudentId[] };
  absent?: StudentId[];
  hidden?: string[];
  draftState?: unknown;
}

/** 整個房間（清除過期房間時，用來整理出分組結果） */
export interface RoomData {
  meta: RoomMeta;
  roster?: Record<StudentId, string>;
  private?: {
    matchDraft?: Partial<MatchResult> & { count?: number };
    draft?: { seq: number; state: DraftState };
    cardOwner?: Record<string, StudentId | StudentId[]>;
  };
}

export interface SavedResult {
  createdAt: number;
  mode: Mode;
  groups: { emblem?: Emblem; members: string[] }[];
}
