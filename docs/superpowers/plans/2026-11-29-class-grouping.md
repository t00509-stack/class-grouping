# 班級分組系統（梅蘭竹菊）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 做一個中國風（梅蘭竹菊）的班級分組網頁系統，有「意願配對」和「隊長選秀卡牌」兩種模式，讓沒有人落單，也沒有人被當眾看出是最後才被挑的。

**Architecture:** Vite 多頁網站共有四種頁面：展示頁（投影）、老師遙控頁、學生頁、隊長選卡頁，透過 Firebase Realtime Database 即時同步。所有分組、投票、選卡規則寫成純函式（`src/core/`），用 Vitest 測試。**老師遙控頁是唯一的「裁判」**：由它執行規則，再把結果寫回資料庫。因此不需要 Cloud Functions，免費的 Spark 方案就能用。美術全部由程式產生 SVG，動畫使用 Web Animations API。

**Tech Stack:** Vite 6、TypeScript（strict）、Vitest、Firebase JS SDK v11（Auth＋Realtime Database）、Firebase Emulator＋`@firebase/rules-unit-testing`、`qrcode`。不使用 UI 框架，以原生 DOM 撰寫。

**Spec:** `docs/superpowers/specs/2026-11-29-class-grouping-design.md`（請先讀完設計文件再開始）

## Global Constraints

- 所有介面文字使用**繁體中文**。
- 班級人數一般為 25 到 32 人，程式需支援 4 到 40 人。
- 意願配對的目標組別大小為 3 到 6 人；隊長人數 N 為 2 到 6 人。
- 隊徽固定依序為：`梅、蘭、竹、菊、松、荷`（第 1 到第 6 隊）。
- **展示頁永遠不顯示私密資訊**，包括：未配對或需要確認的名單、票數、卡牌對應的學生（全部選完之前）、被隱藏的卡面答案、缺席名單。
- 卡牌名字要**全部選完才一起揭曉**。
- 心理測驗所有類型都必須是正面稱號，並在畫面註明「只是好玩」。
- 必須在 Firebase 免費的 Spark 方案內運作，不能使用 Cloud Functions。
- 學生不需要帳號（使用 Firebase 匿名登入）；老師以 Google 帳號登入。
- 房間結束時，刪除問卷答案、志願和票數，只把最後分組結果保存到 `/teachers/{uid}/results`。超過 24 小時的房間，由老師遙控頁在載入時自動清除。
- 美術不使用外部圖片，全部由程式產生 SVG。動畫只改變 `transform` 和 `opacity`，並且要遵守 `prefers-reduced-motion`。
- 隨機性一律透過可注入的 `Rng`（`() => number`），讓測試結果可重現。

## Review Focus

1. **學生手機休眠或重新整理**：同一位學生回來後，仍是同一個匿名 uid、同一個名字，已送出的答案還在，不需要重新選名字。→ Task 9 規則測試、Task 10 `claimName` 測試。
2. **有人亂點別人的名字**：已被別的 uid 認領的名字，學生無法再認領，畫面顯示「這個名字已經有人選了，請找老師」。老師可以在遙控頁重設。→ Task 9、Task 10。
3. **隊長在某一輪斷線、遲遲不選**：老師可以替該隊代選，或讓該隊這一輪跳過；選卡流程不能卡死。→ Task 7 `skipTeam` 測試。
4. **人數很少或組數很極端**：例如 7 人、目標每組 6 人，或 9 人、3 組，或某位當選隊長被標記缺席。結果仍是合法分組，不會丟出例外錯誤，也不會產生空的組。→ Task 2、Task 4、Task 5 測試。
5. **學生猜到展示頁網址或直接讀資料庫**：`/rooms/{code}/public` 不包含私密欄位；學生讀不到 `private` 和其他人的 `submissions`。→ Task 9 規則測試。

---

## 檔案結構

```
index.html            入口（選角色、輸入房間代碼）
display.html          展示頁（投影）
remote.html           老師遙控頁
student.html          學生頁
captain.html          隊長選卡頁
database.rules.json   Realtime Database 安全規則
firebase.json / .firebaserc
src/
  core/               純邏輯，不依賴 DOM 或 Firebase
    types.ts          共用型別
    rng.ts            seeded 亂數
    groupSizes.ts     分組大小與基本單位拆解
    preferences.ts    志願分數
    matching.ts       意願配對（基本單位 → 大組）
    voting.ts         隊長投票計票
    jiaobei.ts        擲筊結果
    draft.ts          選卡狀態機
    quiz.ts           心理測驗計分、卡面組裝
  data/
    questionBank.ts   預設興趣題、心理測驗題
    personalityTypes.ts  六種正面類型
  firebase/
    client.ts         初始化、登入
    schema.ts         資料庫路徑與型別
    room.ts           房間操作（建立、認領名字、送出、推送展示、結束、清除）
  art/                SVG 產生器
    paper.ts  seal.ts  plum.ts  orchid.ts  bamboo.ts  chrysanthemum.ts  pine.ts  lotus.ts
    card.ts  jiaobeiArt.ts  emblem.ts
  anim/               動畫
    inkReveal.ts  petals.ts  cardFlip.ts  sealStamp.ts  jiaobeiToss.ts  finale.ts
  ui/                 共用 UI（按鈕、宣紙面板、Toast）
    theme.css  components.ts
  pages/
    display/  remote/  student/  captain/   各頁 main.ts 與子模組
tests/
  core/*.test.ts
  firebase/rules.test.ts  room.test.ts
  art/*.test.ts
docs/
  firebase-setup.md   給老師的 Firebase 建立步驟（繁中）
  rehearsal-checklist.md
```

## 共用型別（Task 1 建立，之後所有 Task 共用）

```ts
// src/core/types.ts
export type StudentId = string;                  // 座號字串，如 "07"
export interface Student { id: StudentId; name: string }
export type Prefs = Record<StudentId, StudentId[]>; // 依志願順序
export type Rng = () => number;                  // [0,1)
export type Emblem = '梅' | '蘭' | '竹' | '菊' | '松' | '荷';
export const EMBLEMS: readonly Emblem[] = ['梅', '蘭', '竹', '菊', '松', '荷'];
export type SizeSpec = { by: 'size'; size: number } | { by: 'count'; count: number };
export interface MatchResult {
  units: StudentId[][];       // 每個長度 2 或 3（人數 < 2 時可為 1）
  groups: StudentId[][];      // 最終大組
  needsReview: StudentId[];   // 只在遙控頁標示：沒填志願或沒人選的學生
}
```

---

### Task 1: 專案骨架

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `vitest.config.ts`, 5 個 `*.html`, `src/core/types.ts`, `src/core/rng.ts`, `src/pages/*/main.ts`（stub）, `tests/core/rng.test.ts`

**Interfaces:**
- Produces: `src/core/types.ts`（見上方）；`mulberry32(seed: number): Rng`、`shuffle<T>(arr: readonly T[], rng: Rng): T[]`、`pick<T>(arr: readonly T[], rng: Rng): T`（皆在 `src/core/rng.ts`）

- [ ] **Step 1:** `npm create vite@latest`（vanilla-ts），加入 Vitest；在 `vite.config.ts` 的 `build.rollupOptions.input` 設定五個 HTML 進入點，`base: './'`（供 GitHub Pages 使用）。
- [ ] **Step 2: 寫失敗測試** `tests/core/rng.test.ts`
  - `mulberry32(42)` 連續產生 5 個數，兩次呼叫結果相同，且都在 `[0,1)` 範圍內。
  - `shuffle([1..10], mulberry32(1))` 是原陣列的排列，且不會修改原陣列。
- [ ] **Step 3:** 執行 `npx vitest run tests/core/rng.test.ts`，預期 FAIL。
- [ ] **Step 4:** 實作 `rng.ts`，再執行一次，預期 PASS。執行 `npm run build`，預期成功產出 5 個 HTML。
- [ ] **Step 5:** `git init`，commit：`chore: scaffold vite multi-page project`

---

### Task 2: 分組大小與基本單位拆解

**Files:**
- Create: `src/core/groupSizes.ts`
- Test: `tests/core/groupSizes.test.ts`

**Interfaces:**
- Produces:
  - `groupSizes(n: number, spec: SizeSpec): number[]`：由大到小排列，各組相差最多 1。`by:'size'` 時組數為 `max(1, round(n/size))`；`by:'count'` 時組數為 `min(count, n)`。
  - `decomposeSize(s: number): number[]`：把一組拆成基本單位，對照表為 `1→[1]`、`2→[2]`、`3→[3]`、`4→[2,2]`、`5→[2,3]`、`6→[2,2,2]`、`7→[2,2,3]`、`8→[2,2,2,2]`；超過 8 時，依「一組補 2，奇數再補一個 3」的規則延伸。

- [ ] **Step 1: 寫失敗測試**
  - `groupSizes(29,{by:'size',size:5})` → `[5,5,5,5,5,4]`
  - `groupSizes(26,{by:'size',size:5})` → `[6,5,5,5,5]`
  - `groupSizes(29,{by:'count',count:6})` → `[5,5,5,5,5,4]`
  - `groupSizes(7,{by:'size',size:6})` → `[7]`（Review Focus 4）
  - `groupSizes(3,{by:'count',count:6})` → `[1,1,1]`；任何結果的總和都等於 n
  - `decomposeSize(5)` → `[2,3]`；對 1 到 12 的每個 s，`sum(decomposeSize(s)) === s`
- [ ] **Step 2:** 執行，預期 FAIL。
- [ ] **Step 3:** 實作。
- [ ] **Step 4:** 執行，預期 PASS。
- [ ] **Step 5:** commit：`feat(core): group sizes and unit decomposition`

---

### Task 3: 志願分數

**Files:**
- Create: `src/core/preferences.ts`
- Test: `tests/core/preferences.test.ts`

**Interfaces:**
- Produces:
  - `sanitizePrefs(prefs: Prefs, present: StudentId[]): Prefs`：移除自己、重複和缺席者，保留原本順序；沒有送出志願的人得到 `[]`。
  - `directed(prefs, a, b): number`：b 在 a 的志願中排第 r 位（從 0 起算）時回傳 `10/(r+1)`，不在志願中則回傳 0。
  - `pairScore(prefs, a, b): number`：`directed(a,b)+directed(b,a)`，雙方都列對方時再加 `MUTUAL_BONUS = 5`。
  - `unchosen(prefs, present): StudentId[]`：沒有出現在任何人志願裡的學生。

- [ ] **Step 1: 寫失敗測試**
  - `pairScore`：A 第一志願是 B，B 第一志願是 A → `25`；只有 A 列 B（第 2 位）→ `5`。
  - `sanitizePrefs` 會移除自己和缺席者；沒有送出的人得到 `[]`。
  - `unchosen` 能正確找出沒人選的學生。
- [ ] **Step 2–4:** 執行 FAIL，實作後 PASS。
- [ ] **Step 5:** commit：`feat(core): preference scoring`

---

### Task 4: 意願配對

**Files:**
- Create: `src/core/matching.ts`
- Test: `tests/core/matching.test.ts`

**Interfaces:**
- Consumes: `groupSizes`、`decomposeSize`（Task 2）；`sanitizePrefs`、`pairScore`、`unchosen`（Task 3）；`mulberry32`、`shuffle`（Task 1）
- Produces:
  - `matchGroups(present: StudentId[], prefs: Prefs, spec: SizeSpec, rng: Rng, iterations = 4000): MatchResult`
  - `scoreAssignment(groups: StudentId[][], units: StudentId[][], prefs: Prefs, present: StudentId[]): number`（匯出，方便老師在遙控頁拖曳調整時即時顯示分數）

**演算法**（兩階段，皆為「先貪婪、再局部搜尋」）：
1. `sizes = groupSizes(n, spec)`，`unitSlots = sizes.flatMap(decomposeSize)`，得到需要多少個二人單位、多少個三人單位。
2. **貪婪建立單位**：把所有配對依 `pairScore` 由高到低排列，依序放入還沒有成員的二人槽；三人槽則由「一對分數最高的組合＋對這兩人 `directed` 分數總和最高的第三人」組成；剩下的人隨機補位（使用 rng）。
3. **局部搜尋**：反覆隨機交換兩個不同單位中的兩名成員，總分有提升（或持平）才接受。單位分數為單位內所有配對的 `pairScore` 總和。
4. **合成大組**：依 `sizes` 與 `decomposeSize` 產生每一組的槽位，用相同的尺寸配對單位，以貪婪方式放入；之後用局部搜尋交換兩組中**尺寸相同**的單位。組分數為「跨單位的 `pairScore` × 0.5」，若某位沒人選的學生和他志願中的人同組，再加 `FALLBACK_BONUS = 20`。
5. `needsReview` = `unchosen` 中最後沒有和自己志願中任何人同組的學生，加上志願為空的學生。

- [ ] **Step 1: 寫失敗測試**
  - 8 人、4 對互選的第一志願、`{by:'size',size:4}`：這 4 對都在同一個單位內。
  - 29 人、隨機志願（seed 7）：`groups` 的大小排序後等於 `[5,5,5,5,5,4]`；`units` 只有長度 2 或 3；每位學生剛好出現一次。
  - 相同 seed 的結果完全相同。
  - 沒人選的學生 X 志願裡有 Y：X 和 Y 會在同一組，且 X 不在 `needsReview` 中。
  - 志願為空的學生會出現在 `needsReview` 中。
  - 邊界案例（Review Focus 4）：7 人搭配 `{size:6}`、9 人搭配 `{count:3}`、4 人搭配 `{size:3}` 都不會丟錯，也沒有空組。
  - 效能：32 人、預設 iterations，在 500ms 內完成。
- [ ] **Step 2:** 執行，預期 FAIL。
- [ ] **Step 3:** 依上方演算法實作。
- [ ] **Step 4:** 執行，預期 PASS。
- [ ] **Step 5:** commit：`feat(core): preference-based matching into units and groups`

---

### Task 5: 隊長投票計票

**Files:**
- Create: `src/core/voting.ts`
- Test: `tests/core/voting.test.ts`

**Interfaces:**
- Produces: `tallyVotes(votes: Record<StudentId, StudentId[]>, n: number, eligible: StudentId[]): { counts: Record<StudentId, number>; elected: StudentId[]; tie: { candidates: StudentId[]; slots: number } | null }`
  - 規則：每位投票者最多算 n 票，不能投自己、不能重複，也不能投給不在 `eligible` 中的人。
  - 依票數由高到低排序。如果第 n 名有同票，`elected` 只放確定當選的人，同票者放進 `tie`，由遙控頁用擲筊決定剩下的 `slots` 個名額。
  - 有效候選人少於 n 時，`elected` 就是所有有效候選人，`tie` 為 null；當選人數不足的部分由老師在遙控頁補選。
- Produces: `replaceCaptain(elected: StudentId[], out: StudentId, inn: StudentId): StudentId[]`

- [ ] **Step 1: 寫失敗測試**：投自己的票被忽略；超過 n 的票被截掉；第 n 名同票時正確產生 `tie`；被標記缺席（不在 eligible）的人不能當選（Review Focus 4）。
- [ ] **Step 2–4:** 執行 FAIL，實作後 PASS。
- [ ] **Step 5:** commit：`feat(core): captain vote tally`

---

### Task 6: 擲筊

**Files:**
- Create: `src/core/jiaobei.ts`
- Test: `tests/core/jiaobei.test.ts`

**Interfaces:**
- Produces:
  - `type Toss = '聖筊' | '笑筊' | '陰筊'`
  - `resolveContest(contenders: string[], rng: Rng): { winner: string; tosses: Record<string, Toss> }`：贏家固定擲出「聖筊」，其他人隨機擲出「笑筊」或「陰筊」，提供給動畫使用。
  - `breakTie(candidates: StudentId[], slots: number, rng: Rng): StudentId[]`

- [ ] **Step 1: 寫失敗測試**：贏家一定在 contenders 中，而且 `tosses[winner] === '聖筊'`；其他人都不是聖筊；`breakTie` 回傳 `slots` 個不重複的人。
- [ ] **Step 2–4:** 執行 FAIL，實作後 PASS。
- [ ] **Step 5:** commit：`feat(core): jiaobei contest resolution`

---

### Task 7: 選卡狀態機

**Files:**
- Create: `src/core/draft.ts`
- Test: `tests/core/draft.test.ts`

**Interfaces:**
- Consumes: `groupSizes`（Task 2）、`resolveContest`（Task 6）、`shuffle`（Task 1）、`EMBLEMS`
- Produces:
```ts
export interface Team { captain: StudentId; emblem: Emblem; cards: string[]; cap: number }
export interface DraftState {
  round: number;
  teams: Team[];
  remaining: string[];                 // 未被選走的 cardId
  picks: Record<number, string>;       // teamIdx → 本輪暗選
  doneThisRound: number[];             // 本輪已拿到卡或被跳過的隊
  phase: 'picking' | 'done';
}
export interface Resolution {
  assigned: { team: number; card: string }[];
  contests: { card: string; contenders: number[]; winner: number; tosses: Record<string, Toss> }[];
  destiny: { team: number; card: string }[];   // 天命分配
}
createDraft(captains: StudentId[], cardIds: string[], rng: Rng): DraftState
awaiting(s: DraftState): number[]               // 本輪還需要選卡的隊（未滿員、尚未拿到卡、未被跳過）
submitPick(s, team: number, card: string): DraftState   // card 不在 remaining 時丟出錯誤
skipTeam(s, team: number): DraftState           // 老師讓某隊本輪跳過
allPicked(s): boolean                           // awaiting 中的隊都已送出
resolve(s, rng): { state: DraftState; resolution: Resolution }
```
- 規則：
  - `cap`：以 `groupSizes(captains.length + cardIds.length, {by:'count', count: captains.length})` 決定各隊總人數，每隊的 cap 等於總人數減 1（扣掉隊長）。較大的 cap 以 rng 隨機分配給各隊。
  - `resolve`：只被一隊選中的卡直接歸該隊；被多隊選中的卡，用 `resolveContest` 決定歸屬，輸的隊伍留在 `awaiting` 裡，在同一輪重選。當 `awaiting` 為空時進入下一輪。
  - **天命分配**：每輪開始時，若 `remaining.length < awaiting.length`，或只剩一隊未滿員，就把剩下的卡隨機分給目前人數最少、且未滿員的隊伍，然後 `phase='done'`。
  - 所有卡都被選走後，`phase='done'`。

- [ ] **Step 1: 寫失敗測試**
  - 4 位隊長、24 張卡：沒有撞卡的一輪結束後，每隊各 1 張卡，`round` 變成 2。
  - 兩隊選同一張卡：贏家拿到該卡，輸家仍在 `awaiting(s)` 中；輸家重選後，該輪結束。
  - 完整模擬一場（每隊隨機選，rng seed 3）：最後 `phase==='done'`，每張卡剛好屬於一隊，各隊人數（含隊長）最多相差 1。
  - `skipTeam`：被跳過的隊伍本輪不在 `awaiting` 中，流程可以繼續（Review Focus 3）。
  - 天命分配：remaining 少於 awaiting 時，`resolution.destiny` 不為空，且 `phase==='done'`。
- [ ] **Step 2–4:** 執行 FAIL，實作後 PASS。
- [ ] **Step 5:** commit：`feat(core): simultaneous draft state machine`

---

### Task 8: 題庫與心理測驗

**Files:**
- Create: `src/data/questionBank.ts`、`src/data/personalityTypes.ts`、`src/core/quiz.ts`
- Test: `tests/core/quiz.test.ts`

**Interfaces:**
- Produces:
```ts
export interface Option { label: string; typeScores?: Partial<Record<Emblem, number>> }
export interface Question { id: string; kind: 'interest' | 'personality' | 'short'; prompt: string; options: Option[] }
export interface PersonalityType { emblem: Emblem; title: string; blurb: string }
export const DEFAULT_QUESTIONS: Question[]
export const PERSONALITY_TYPES: PersonalityType[]   // 恰好 6 種
computeType(questions: Question[], answers: Record<string, number>, rng: Rng): PersonalityType | null  // 沒有心理題時回傳 null；同分時以 rng 決定
buildCardFace(questions: Question[], answers: Record<string, number | string>, hidden: string[], rng: Rng): { lines: { prompt: string; answer: string }[]; typeTitle: string | null }
```
- 類型稱號依序為（全部正面）：`梅・破冰先鋒`、`蘭・細心守護`、`竹・沉穩軍師`、`菊・自在創意`、`松・可靠支柱`、`荷・溫和調和`。每種另附一句 `blurb`。
- `DEFAULT_QUESTIONS`：至少 8 題興趣題（例如「我擅長的事」、「下課最常做的事」、「最喜歡的科目」、「分組時我常扮演的角色」）、6 題心理情境題（例如「校外教學迷路了，你會…」），以及 1 題簡答（「關於我的一個冷知識」）。所有選項都不帶負面意味。
- 卡面上每題的答案以 `prompt` 的縮短版（12 個字以內）呈現。

- [ ] **Step 1: 寫失敗測試**
  - `PERSONALITY_TYPES` 剛好 6 種，emblem 各不相同。
  - 心理題全部選偏「竹」的選項 → `computeType` 回傳竹型。
  - `buildCardFace` 會略過 `hidden` 中的題目 id；沒有心理題時 `typeTitle === null`。
  - 每個 `DEFAULT_QUESTIONS` 的 id 都不重複，且每題選擇題至少有 3 個選項。
- [ ] **Step 2–4:** 執行 FAIL，實作後 PASS。
- [ ] **Step 5:** commit：`feat(core): question bank and personality quiz`

---

### Task 9: 資料庫結構與安全規則

**Files:**
- Create: `src/firebase/schema.ts`、`database.rules.json`、`firebase.json`、`.firebaserc`（project id 用 placeholder）
- Test: `tests/firebase/rules.test.ts`（執行：`npx firebase emulators:exec --only database "vitest run tests/firebase"`）

**Interfaces:**
- Produces: `schema.ts` 匯出各路徑的產生函式與型別：
```
/teachers/{uid}/roster/{studentId}: string                 // 姓名
/teachers/{uid}/results/{resultId}: { createdAt, mode, groups: {emblem?, members: string[]}[] }
/rooms/{code}/meta: { owner: uid, mode: 'match'|'draft', createdAt: number, phase: string }
/rooms/{code}/roster/{studentId}: string                   // 本次出席名單（公開，供學生點名字）
/rooms/{code}/claims/{studentId}: uid                      // 名字認領
/rooms/{code}/submissions/{studentId}: { prefs?, votes?, answers?, at }
/rooms/{code}/private: { counts, cardOwner: {cardId: studentId}, matchDraft, absent, hidden }
/rooms/{code}/captains/{teamIdx}: studentId                // 公開：誰是第幾隊隊長
/rooms/{code}/picks/{round}/{teamIdx}: cardId
/rooms/{code}/public: { scene, cards, draft, groups?, reveal? }   // 只放展示頁可以公開的內容
```
- 規則重點：
  - `meta.owner` 可以讀寫整個房間。
  - 已登入（包含匿名）的使用者可以讀 `meta`、`roster`、`captains`、`public`。
  - `claims/{sid}` 只能在不存在時寫入自己的 uid；已存在時，只有 owner 可以刪除。
  - `submissions/{sid}` 只有 `claims/{sid} === auth.uid` 的人可寫；**只有 owner 可讀**。
  - `picks/{r}/{t}` 只有當 `claims[captains[t]] === auth.uid` 時可寫。
  - `private` 只有 owner 可讀寫。
  - `/teachers/{uid}` 只有本人可讀寫。

- [ ] **Step 1: 寫失敗測試**（使用 `@firebase/rules-unit-testing`）
  - 學生 A 認領 "07" 成功；學生 B 再認領 "07" 失敗（Review Focus 2）。
  - A 能寫入自己的 submission，但不能寫入 "08" 的。
  - 學生讀取 `submissions` 和 `private` 都被拒絕；讀取 `public` 成功（Review Focus 5）。
  - 同一個 uid 重新連線後，仍可覆寫自己的 submission（Review Focus 1）。
  - 非隊長不能寫入 picks；隊長只能寫入自己隊伍的 pick。
  - owner 可以刪除 claims（重設名字）。
- [ ] **Step 2:** 執行，預期 FAIL。
- [ ] **Step 3:** 撰寫 `database.rules.json` 和 `schema.ts`。
- [ ] **Step 4:** 執行，預期 PASS。
- [ ] **Step 5:** commit：`feat(firebase): schema and security rules`

---

### Task 10: 房間操作

**Files:**
- Create: `src/firebase/client.ts`、`src/firebase/room.ts`
- Test: `tests/firebase/room.test.ts`（以 emulator 執行）

**Interfaces:**
- Consumes: `schema.ts`（Task 9）
- Produces:
```ts
initFirebase(config): void
signInTeacher(): Promise<string>           // Google 登入，回傳 uid
signInStudent(): Promise<string>           // 匿名登入；SDK 會在本機保存，重新整理後仍是同一 uid
saveRoster(uid, roster: Record<StudentId,string>): Promise<void>
loadRoster(uid): Promise<Record<StudentId,string>>
createRoom(uid, mode, roster, absent: StudentId[]): Promise<string>  // 回傳 6 碼房號（排除易混淆字元 0 O 1 I）
claimName(code, sid): Promise<'ok' | 'mine' | 'taken'>              // 'mine' 表示同一 uid 已認領過
resetClaim(code, sid): Promise<void>
submit(code, sid, patch): Promise<void>
submitOnBehalf(code, sid, patch): Promise<void>   // 老師代填
publish(code, publicState): Promise<void>         // 只寫入 /public
writePick(code, round, team, cardId): Promise<void>
watch<T>(path, cb: (v: T | null) => void): () => void
endRoom(uid, code, finalGroups): Promise<void>    // 寫入 results，再刪除整個 room
cleanupStaleRooms(uid, now = Date.now()): Promise<number>  // 刪除 owner 是自己、且 createdAt 超過 24h 的房間
```

- [ ] **Step 1: 寫失敗測試**：`claimName` 依序回傳 ok、mine（同 uid）、taken（不同 uid）；`endRoom` 執行後 room 不存在，results 新增一筆且不含 submissions；`cleanupStaleRooms` 只刪除超過 24h 的房間。
- [ ] **Step 2–4:** 執行 FAIL，實作後 PASS。
- [ ] **Step 5:** commit：`feat(firebase): room operations`

---

### Task 11: 美術（SVG 產生器）

**Files:**
- Create: `src/art/*.ts`、`src/ui/theme.css`
- Test: `tests/art/art.test.ts`（使用 jsdom）

**Interfaces:**
- Produces（皆回傳 `SVGSVGElement`；可動的部位用 `data-part` 標記，供 Task 12 使用）：
```ts
paperBackground(w, h, rng): SVGSVGElement      // 宣紙紋理（feTurbulence 纖維、淡墨暈邊）
plant(emblem: Emblem, opts?: { size?: number }): SVGSVGElement
  // 梅：枝幹以變寬 path 模擬筆鋒，花瓣 data-part="petal"
  // 蘭：葉片長弧線、粗細變化，花 data-part="flower"
  // 竹：竹節、竹葉 data-part="leaf"
  // 菊：多層細長花瓣 data-part="petal"
  // 松：松針簇 data-part="needles"
  // 荷：荷葉、荷花 data-part="petal"
seal(text: string, style: 'solid' | 'outline'): SVGSVGElement   // 朱印，邊緣不規則
emblemBadge(emblem: Emblem): SVGSVGElement
cardFace(face: ReturnType<typeof buildCardFace>, number: number): SVGSVGElement  // 宣紙卡，編號用中文數字（壹貳參…）
cardBack(): SVGSVGElement
jiaobeiPiece(side: 'flat' | 'round'): SVGSVGElement
```
- 配色（寫在 `theme.css` 的 CSS 變數）：`--paper:#F4EEDF`、`--ink:#2C2C2A`、`--ink-light:#6B5D45`、`--cinnabar:#A32D2D`、`--gold:#C9A24A`、`--lacquer:#7A1F1F`。字體使用 `"Noto Serif TC"`（Google Fonts）。
- 美術要求：**畫到最精緻的程度**，以國畫筆觸為目標，包括：筆畫粗細變化、墨色濃淡（多層半透明）、留白、花瓣錯落。避免幾何化的圓形花朵。

- [ ] **Step 1: 寫失敗測試**：每個 emblem 的 `plant()` 都回傳 svg 且有 `viewBox`；梅、菊、荷至少有 5 個 `[data-part="petal"]`；`seal('梅','solid')` 包含文字「梅」；`cardFace` 會呈現傳入的所有 lines，且**不包含任何學生姓名欄位**。
- [ ] **Step 2–4:** 執行 FAIL，實作後 PASS。
- [ ] **Step 5: 視覺檢查**：建立 `art-gallery.html`（只在開發時使用，不列入 build input），列出所有美術元件。執行 `npm run dev`，截圖檢查：六種植物都能清楚辨識、具水墨感；投影尺寸（1920×1080）和平板尺寸都清楚。
- [ ] **Step 6:** commit：`feat(art): ink-painting SVG generators`

---

### Task 12: 動畫

**Files:**
- Create: `src/anim/*.ts`
- Test: `tests/art/anim.test.ts`（jsdom；以 stub 取代 `Element.animate`）

**Interfaces:**
- Consumes: Task 11 的 `data-part`
- Produces（皆回傳 `Promise<void>`，在動畫結束時 resolve；`prefers-reduced-motion` 時直接跳到結束狀態並立即 resolve）：
```ts
inkReveal(el: Element, ms = 1800)            // 進場：墨色由中心暈開（mask 圓形擴張＋模糊淡出）
startPetals(container: HTMLElement, emblems: Emblem[], max = 24): () => void  // 回傳停止函式；同時存在的花瓣不超過 max
swayLeaves(svg: SVGSVGElement): () => void   // 竹葉／蘭葉微擺
flipCard(front: Element, back: Element, ms = 700)
stampSeal(target: Element, seal: SVGSVGElement, ms = 450)   // 由上方壓下、微晃、墨點擴散
tossJiaobei(stage: HTMLElement, tosses: Record<string, Toss>, labels: Record<string,string>)  // 依序為每位競爭者拋筊，最後顯示聖筊／笑筊／陰筊
finale(stage: HTMLElement, teams: { emblem: Emblem; names: string[] }[])  // 卡牌依序翻開露出名字，再讓各隊花卉綻放
```
- 只能改變 `transform`、`opacity`（mask 也可以），不能在動畫中改變 layout。

- [ ] **Step 1: 寫失敗測試**：在 `matchMedia('(prefers-reduced-motion: reduce)')` 為 true 時，每個函式都會立即 resolve，且不呼叫 `animate`；`startPetals` 同時存在的花瓣數不超過 max，呼叫停止函式後全部移除。
- [ ] **Step 2–4:** 執行 FAIL，實作後 PASS。
- [ ] **Step 5: 視覺檢查**：在 `art-gallery.html` 為每個動畫加上播放按鈕。在 Chrome DevTools 的 Performance 面板模擬 4× CPU throttling，確認 `startPetals` 和 `finale` 維持約 60fps、沒有長任務。
- [ ] **Step 6:** commit：`feat(anim): ink-style animations`

---

### Task 13: 老師遙控頁：登入、名單、開房間

**Files:**
- Create: `src/pages/remote/main.ts`、`roster.ts`、`roomSetup.ts`、`src/ui/components.ts`

**Interfaces:**
- Consumes: Task 10 全部；`qrcode`
- Produces: `RemoteContext { uid; code; roster; absent: StudentId[] }`，供 Task 14、15 使用；`mountRemote(ctx)` 會依 `meta.mode` 載入對應模式的模組。

畫面流程：Google 登入 → 自動執行 `cleanupStaleRooms` → 名單頁（可貼上「座號 姓名」多行文字，或逐筆編輯，並存檔）→ 選擇模式 → 勾選今日缺席 → 建立房間 → 顯示房號、QR Code（指向 `student.html?room=CODE`），以及「打開展示頁」的連結（`display.html?room=CODE`）→ 認領狀態列表（未認領、已認領，可點擊「重設」）。

- [ ] **Step 1:** 為 `parseRosterText(text: string): Record<StudentId,string>` 寫失敗測試：支援 `07 王小明`、`7,王小明`、Tab 分隔；座號一律補零為兩位數；空行忽略。
- [ ] **Step 2–4:** 執行 FAIL，實作後 PASS；完成上述畫面。
- [ ] **Step 5: 手動驗證**：在 emulator 上，用兩個瀏覽器分頁模擬老師和學生，完成「開房 → 學生認領 → 老師重設」的流程。
- [ ] **Step 6:** commit：`feat(remote): login, roster, room setup`

---

### Task 14: 意願配對模式（遙控頁、學生頁、展示頁）

**Files:**
- Create: `src/pages/remote/matchMode.ts`、`src/pages/student/main.ts`、`src/pages/student/prefsForm.ts`、`src/pages/display/main.ts`、`src/pages/display/scenes.ts`

**Interfaces:**
- Consumes: `matchGroups`、`scoreAssignment`（Task 4）；Task 10、11、12；Task 13 的 `RemoteContext`
- Produces:
  - 學生頁的 `mountStudent(code)`：選名字 → 依 `meta.phase` 顯示對應表單。Task 15 會再增加投票和問卷表單。
  - 展示頁的 `renderScene(publicState)`，scene 包含：`'waiting'`（水墨等待畫面＋QR）、`'collecting'`（顯示已送出人數，不列名字）、`'groups'`（分組結果）、`'draftBoard'`、`'contest'`、`'finale'`。Task 15 會使用後三個。

流程：
1. 遙控頁設定 SizeSpec，按下「開始填志願」。
2. 學生頁顯示排序清單：從名單點選同學加入，可上下拖曳調整順序、移除，然後送出。送出後仍可修改。
3. 遙控頁顯示已送出人數，以及未送出的名單（可替他代填）。
4. 老師按「產生分組」，在遙控頁看到結果：`needsReview` 的學生以淡朱色標示，可拖曳學生在組之間移動，分數即時更新。
5. 老師按「送上投影」，`publish` 只寫入各組的隊徽與名單；展示頁播放墨色暈開並呈現各組。
6. 按「結束房間」執行 `endRoom`。

- [ ] **Step 1:** 為 `toPublicGroups(result: MatchResult, roster): PublicGroups` 寫失敗測試：輸出**不包含 `needsReview`**，也不包含任何分數或志願（Review Focus 5）。
- [ ] **Step 2–4:** 執行 FAIL，實作後 PASS；完成三個頁面的流程。
- [ ] **Step 5: 手動驗證**：在 emulator 上用 4 個分頁模擬學生，走完整流程；中途重新整理學生頁，確認不用重選名字，且志願還在（Review Focus 1）。
- [ ] **Step 6:** commit：`feat: preference matching mode end-to-end`

---

### Task 15: 隊長選秀模式（遙控頁、學生頁、隊長頁、展示頁）

**Files:**
- Create: `src/pages/remote/draftMode.ts`、`src/pages/student/voteForm.ts`、`src/pages/student/quizForm.ts`、`src/pages/captain/main.ts`

**Interfaces:**
- Consumes: `tallyVotes`、`replaceCaptain`（Task 5）；`breakTie`、`resolveContest`（Task 6）；Task 7 全部；`buildCardFace`、`DEFAULT_QUESTIONS`（Task 8）；Task 10 到 14

流程：
1. **投票**：遙控頁設定 N，學生頁顯示名單，最多可選 N 人（不能選自己）。遙控頁看得到 `counts`，展示頁只顯示「投票中」和已投人數。有 `tie` 時，在展示頁播放擲筊並套用 `breakTie` 的結果。老師可以 `replaceCaptain`，也可以補選。按「公布隊長」後，展示頁只顯示各隊的隊徽和隊長名字。
2. **問卷**：遙控頁從題庫勾選 3 到 4 題，並可新增或修改題目（存到 `/teachers/{uid}/questions`）。學生頁作答（不含隊長）。遙控頁可預覽每張卡面，勾選要隱藏的題目答案，存到 `private.hidden`。產生卡牌時，cardId 使用隨機 id，`private.cardOwner` 記錄卡牌對應的學生，再用 rng 打亂卡牌順序後寫入 `public.cards`（只包含卡面內容和編號）。
3. **選卡**：隊長頁只顯示 `public.cards` 中還沒被選走的卡，點選後確認，執行 `writePick`。遙控頁監聽 picks，當 `allPicked` 時執行 `resolve`，再把結果 `publish` 到展示頁：先翻牌並蓋上花印，如有撞卡則播放 `tossJiaobei`；接著自動開始下一輪。遙控頁有「代選」和「本輪跳過」按鈕（Review Focus 3）。
4. **揭曉**：`phase==='done'` 後，老師按「揭曉」才把 `cardOwner` 對應出的名字寫入 `public.reveal`，展示頁播放 `finale`。
5. 按「結束房間」。

- [ ] **Step 1: 寫失敗測試**
  - `toPublicDraft(state, faces): PublicDraft` 的輸出**不包含 `cardOwner`、也不包含任何學生 id**（Review Focus 5）。
  - `buildReveal(state, cardOwner, roster, captains)` 只在 `phase==='done'` 時回傳結果，否則丟出錯誤。
- [ ] **Step 2–4:** 執行 FAIL，實作後 PASS；完成四個頁面的流程。
- [ ] **Step 5: 手動驗證**：在 emulator 上模擬 3 位隊長和 8 位學生，刻意讓兩位隊長選同一張卡；把一位隊長的分頁關掉，再用「本輪跳過」讓流程繼續。
- [ ] **Step 6:** commit：`feat: captain draft mode end-to-end`

---

### Task 16: 部署與老師文件

**Files:**
- Create: `docs/firebase-setup.md`、`docs/rehearsal-checklist.md`、`.github/workflows/deploy.yml`、`src/firebase/config.example.ts`
- Modify: `README.md`

- [ ] **Step 1:** 撰寫 `docs/firebase-setup.md`（繁中，含步驟截圖位置說明）：建立專案 → 啟用 Google 登入與匿名登入 → 建立 Realtime Database（亞洲區）→ 部署規則（`npx firebase deploy --only database`）→ 把設定貼進 `src/firebase/config.ts` → 在 Authentication 設定中把 GitHub Pages 網域加入授權網域。
- [ ] **Step 2:** 撰寫 GitHub Actions：push 到 main 時執行 `npm ci && npm test && npm run build`，再部署到 GitHub Pages。
- [ ] **Step 3:** 撰寫 `docs/rehearsal-checklist.md`：課前用一台平板加一支手機，演練兩種模式；檢查投影上沒有出現任何私密資訊（對照 Global Constraints）。
- [ ] **Step 4:** 執行 `npm test && npm run build`，預期全部 PASS、build 成功。
- [ ] **Step 5:** commit：`docs: firebase setup, deploy workflow, rehearsal checklist`
