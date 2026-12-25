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
      { label: '大聲問路人，馬上找到方向', typeScores: { 狗: 2 } },
      { label: '先停下來，看地圖想清楚', typeScores: { 貓: 2 } },
      { label: '陪著也走散的同學，讓他別怕', typeScores: { 兔: 1, 鴨: 1 } },
      { label: '在原地等，相信老師會回來找', typeScores: { 熊: 2 } },
      { label: '順便發現一條有趣的小路', typeScores: { 狐: 2 } },
    ],
  },
  {
    id: 'p-project', kind: 'personality', prompt: '小組要做海報，你最想先…',
    options: [
      { label: '想一個大家都沒想過的主題', typeScores: { 狐: 2 } },
      { label: '把工作分好，排出時間表', typeScores: { 貓: 2 } },
      { label: '問問每個人想做什麼', typeScores: { 鴨: 2 } },
      { label: '直接拿起筆開始畫', typeScores: { 狗: 1, 熊: 1 } },
    ],
  },
  {
    id: 'p-new-friend', kind: 'personality', prompt: '班上來了轉學生，你會…',
    options: [
      { label: '第一個過去打招呼', typeScores: { 狗: 2 } },
      { label: '注意他有沒有需要幫忙', typeScores: { 兔: 2 } },
      { label: '先觀察他喜歡什麼，再找話題', typeScores: { 貓: 2 } },
      { label: '邀他一起玩自己發明的遊戲', typeScores: { 狐: 1, 鴨: 1 } },
    ],
  },
  {
    id: 'p-argue', kind: 'personality', prompt: '兩個好朋友吵架了，你會…',
    options: [
      { label: '分別聽他們說，再幫忙和好', typeScores: { 鴨: 2 } },
      { label: '冷靜分析到底哪裡誤會了', typeScores: { 貓: 2 } },
      { label: '帶點心給他們，先讓心情變好', typeScores: { 兔: 2 } },
      { label: '一直陪在旁邊，讓他們知道你在', typeScores: { 熊: 2 } },
    ],
  },
  {
    id: 'p-rain', kind: 'personality', prompt: '運動會那天突然下大雨，你會…',
    options: [
      { label: '提議在教室玩別的遊戲', typeScores: { 狐: 2 } },
      { label: '幫忙收器材，一樣都不漏', typeScores: { 熊: 1, 兔: 1 } },
      { label: '想好備案，告訴大家怎麼做', typeScores: { 貓: 2 } },
      { label: '帶大家喊口號，讓士氣不掉', typeScores: { 狗: 2 } },
    ],
  },
  {
    id: 'p-animal', kind: 'personality', prompt: '如果你是森林裡的小動物，你會…',
    options: [
      { label: '跑在最前面，帶大家去探險', typeScores: { 狗: 2 } },
      { label: '豎起耳朵，聽誰需要幫忙', typeScores: { 兔: 2 } },
      { label: '坐在樹上，看清楚再行動', typeScores: { 貓: 2 } },
      { label: '把落葉堆變成新的溜滑梯', typeScores: { 狐: 2 } },
      { label: '蓋一間大家都能躲雨的樹屋', typeScores: { 熊: 2 } },
      { label: '排成一排，陪朋友慢慢游', typeScores: { 鴨: 2 } },
    ],
  },
  {
    id: 'p-island', kind: 'personality', prompt: '你被派到一座無人島當島主，第一件事是…',
    options: [
      { label: '爬到最高的地方大喊「我來了！」', typeScores: { 狗: 2 } },
      { label: '先畫一張全島地圖', typeScores: { 貓: 2 } },
      { label: '找找看有沒有受傷的小動物', typeScores: { 兔: 2 } },
      { label: '用椰子殼發明新玩具', typeScores: { 狐: 2 } },
      { label: '蓋一間颱風也吹不倒的小屋', typeScores: { 熊: 2 } },
      { label: '交一群海鷗朋友', typeScores: { 鴨: 2 } },
    ],
  },
  {
    id: 'p-pet-talk', kind: 'personality', prompt: '家裡的寵物突然會說話了，你第一句問牠…',
    options: [
      { label: '「要不要跟我一起去冒險？」', typeScores: { 狗: 2 } },
      { label: '「你每天到底都在想什麼？」', typeScores: { 貓: 2 } },
      { label: '「你今天有沒有哪裡不舒服？」', typeScores: { 兔: 2 } },
      { label: '「你會唱歌嗎？我們來合唱！」', typeScores: { 狐: 2 } },
      { label: '「我們會一直是好朋友嗎？」', typeScores: { 熊: 1, 鴨: 1 } },
    ],
  },
  {
    id: 'p-lunch', kind: 'personality', prompt: '營養午餐出現你最怕的菜，你會…',
    options: [
      { label: '勇敢吃一大口挑戰看看', typeScores: { 狗: 2 } },
      { label: '研究它到底有什麼營養', typeScores: { 貓: 2 } },
      { label: '跟好朋友商量交換', typeScores: { 鴨: 2 } },
      { label: '拌進飯裡變成自創料理', typeScores: { 狐: 2 } },
      { label: '默默吃完，一點都不浪費', typeScores: { 熊: 2 } },
    ],
  },
  {
    id: 'p-time-machine', kind: 'personality', prompt: '你撿到一台時光機，最想…',
    options: [
      { label: '回到古代當一天大俠', typeScores: { 狗: 2 } },
      { label: '去未來看看最新科技', typeScores: { 貓: 2 } },
      { label: '回到昨天，把沒說出口的謝謝說完', typeScores: { 兔: 2 } },
      { label: '去恐龍時代騎恐龍', typeScores: { 狐: 2 } },
      { label: '帶全班一起去，一個都不落下', typeScores: { 鴨: 2 } },
      { label: '不用了，現在就很好', typeScores: { 熊: 2 } },
    ],
  },
  {
    id: 'p-talent-show', kind: 'personality', prompt: '班上要辦才藝表演，你最想…',
    options: [
      { label: '站上台當主持人', typeScores: { 狗: 2 } },
      { label: '在後台控制燈光音效', typeScores: { 貓: 2 } },
      { label: '幫大家整理服裝道具', typeScores: { 兔: 2 } },
      { label: '表演一個沒人看過的怪才藝', typeScores: { 狐: 2 } },
      { label: '在台下當最大聲的啦啦隊', typeScores: { 鴨: 1, 熊: 1 } },
    ],
  },
  {
    id: 'p-cookies', kind: 'personality', prompt: '你只有一包餅乾，旁邊三個同學一直盯著看…',
    options: [
      { label: '平分成四份，每人一樣多', typeScores: { 貓: 2 } },
      { label: '先給看起來最餓的那個人', typeScores: { 兔: 2 } },
      { label: '來玩猜拳，贏的人多一片', typeScores: { 狐: 2 } },
      { label: '大方說：「明天我帶更多來！」', typeScores: { 狗: 2 } },
      { label: '大家一起邊吃邊聊天', typeScores: { 鴨: 2 } },
      { label: '留一片給今天請假的同學', typeScores: { 熊: 2 } },
    ],
  },
  {
    id: 'p-color', kind: 'personality', prompt: '如果今天的心情是一種顏色，會是…',
    options: [
      { label: '熱情的紅色', typeScores: { 狗: 2 } },
      { label: '安靜的淡紫色', typeScores: { 兔: 2 } },
      { label: '清爽的綠色', typeScores: { 貓: 2 } },
      { label: '繽紛的彩虹色', typeScores: { 狐: 2 } },
      { label: '穩穩的咖啡色', typeScores: { 熊: 2 } },
      { label: '溫柔的粉紅色', typeScores: { 鴨: 2 } },
    ],
  },
  {
    id: 'p-escape-room', kind: 'personality', prompt: '全班一起玩密室逃脫，你負責…',
    options: [
      { label: '第一個衝去翻找線索', typeScores: { 狗: 2 } },
      { label: '把線索排好，推理出密碼', typeScores: { 貓: 2 } },
      { label: '注意有沒有人害怕，過去陪他', typeScores: { 兔: 1, 鴨: 1 } },
      { label: '想出怪點子，結果門真的開了', typeScores: { 狐: 2 } },
      { label: '守在門口，確定每個人都在', typeScores: { 熊: 2 } },
    ],
  },

  // ── 簡答 ──
  { id: 's-fun-fact', kind: 'short', prompt: '關於我的一個冷知識', options: [] },
];
