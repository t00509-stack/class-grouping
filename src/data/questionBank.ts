import type { Emblem } from '../core/types';

export interface Option { label: string; typeScores?: Partial<Record<Emblem, number>> }
export interface Question { id: string; kind: 'interest' | 'personality' | 'short'; prompt: string; options: Option[] }

const opts = (...labels: string[]): Option[] => labels.map((label) => ({ label }));

export const DEFAULT_QUESTIONS: Question[] = [
  // ── 興趣選擇（答案直接印在卡面）──
  { id: 'i-good-at', kind: 'interest', prompt: '我擅長的事', options: opts('畫畫設計', '運動體能', '說故事表演', '動手做東西', '整理規劃', '計算推理', '唱歌樂器') },
  { id: 'i-recess', kind: 'interest', prompt: '下課最常做的事', options: opts('打球跑跳', '看書', '跟朋友聊天', '下棋桌遊', '畫畫摺紙', '幫老師忙') },
  { id: 'i-subject', kind: 'interest', prompt: '最喜歡的科目', options: opts('國語', '數學', '自然', '社會', '英語', '體育', '藝術', '音樂') },
  { id: 'i-role', kind: 'interest', prompt: '分組時我常扮演的角色', options: opts('出點子的人', '負責統整的人', '動手執行的人', '上台報告的人', '查資料的人', '讓氣氛變好的人') },
  { id: 'i-weekend', kind: 'interest', prompt: '假日最想去的地方', options: opts('山上森林', '海邊', '博物館', '遊樂園', '圖書館', '待在家') },
  { id: 'i-animal', kind: 'interest', prompt: '最喜歡的動物', options: opts('貓', '狗', '鳥', '海洋生物', '恐龍', '昆蟲') },
  { id: 'i-superpower', kind: 'interest', prompt: '想擁有的超能力', options: opts('瞬間移動', '隱形', '讀心術', '時間暫停', '飛行', '跟動物說話') },
  { id: 'i-snack', kind: 'interest', prompt: '最愛的點心', options: opts('水果', '餅乾', '珍珠奶茶', '雞蛋糕', '冰淇淋', '鹹酥雞') },
  { id: 'i-book', kind: 'interest', prompt: '最喜歡的書類型', options: opts('冒險故事', '漫畫', '科普知識', '推理偵探', '奇幻魔法', '歷史故事') },
  { id: 'i-future', kind: 'interest', prompt: '長大想試試的工作', options: opts('科學家', '老師', '藝術創作', '運動員', '醫護人員', '工程師', '廚師') },

  // ── 心理測驗（數題情境題，算出一個正面類型）──
  {
    id: 'p-lost', kind: 'personality', prompt: '校外教學和大家走散了，你會…',
    options: [
      { label: '大聲問路人，馬上找到方向', typeScores: { 梅: 2 } },
      { label: '先停下來，看地圖想清楚', typeScores: { 竹: 2 } },
      { label: '陪著也走散的同學，讓他別怕', typeScores: { 蘭: 1, 荷: 1 } },
      { label: '在原地等，相信老師會回來找', typeScores: { 松: 2 } },
      { label: '順便發現一條有趣的小路', typeScores: { 菊: 2 } },
    ],
  },
  {
    id: 'p-project', kind: 'personality', prompt: '小組要做海報，你最想先…',
    options: [
      { label: '想一個大家都沒想過的主題', typeScores: { 菊: 2 } },
      { label: '把工作分好，排出時間表', typeScores: { 竹: 2 } },
      { label: '問問每個人想做什麼', typeScores: { 荷: 2 } },
      { label: '直接拿起筆開始畫', typeScores: { 梅: 1, 松: 1 } },
    ],
  },
  {
    id: 'p-new-friend', kind: 'personality', prompt: '班上來了轉學生，你會…',
    options: [
      { label: '第一個過去打招呼', typeScores: { 梅: 2 } },
      { label: '注意他有沒有需要幫忙', typeScores: { 蘭: 2 } },
      { label: '先觀察他喜歡什麼，再找話題', typeScores: { 竹: 2 } },
      { label: '邀他一起玩自己發明的遊戲', typeScores: { 菊: 1, 荷: 1 } },
    ],
  },
  {
    id: 'p-argue', kind: 'personality', prompt: '兩個好朋友吵架了，你會…',
    options: [
      { label: '分別聽他們說，再幫忙和好', typeScores: { 荷: 2 } },
      { label: '冷靜分析到底哪裡誤會了', typeScores: { 竹: 2 } },
      { label: '帶點心給他們，先讓心情變好', typeScores: { 蘭: 2 } },
      { label: '一直陪在旁邊，讓他們知道你在', typeScores: { 松: 2 } },
    ],
  },
  {
    id: 'p-rain', kind: 'personality', prompt: '運動會那天突然下大雨，你會…',
    options: [
      { label: '提議在教室玩別的遊戲', typeScores: { 菊: 2 } },
      { label: '幫忙收器材，一樣都不漏', typeScores: { 松: 1, 蘭: 1 } },
      { label: '想好備案，告訴大家怎麼做', typeScores: { 竹: 2 } },
      { label: '帶大家喊口號，讓士氣不掉', typeScores: { 梅: 2 } },
    ],
  },
  {
    id: 'p-plant', kind: 'personality', prompt: '如果你是一棵植物，你想長在…',
    options: [
      { label: '雪地裡，第一個開花', typeScores: { 梅: 2 } },
      { label: '山谷裡，安靜地散發香氣', typeScores: { 蘭: 2 } },
      { label: '竹林裡，風吹也挺得直', typeScores: { 竹: 2 } },
      { label: '秋天的院子，開得自由自在', typeScores: { 菊: 2 } },
      { label: '高山上，幾百年都不倒', typeScores: { 松: 2 } },
      { label: '池塘裡，和魚兒做朋友', typeScores: { 荷: 2 } },
    ],
  },

  // ── 簡答 ──
  { id: 's-fun-fact', kind: 'short', prompt: '關於我的一個冷知識', options: [] },
];
