import type { Emblem } from '../core/types';

export interface PersonalityType { emblem: Emblem; title: string; blurb: string }

/** 六種類型，全部是正面稱號（只是好玩） */
export const PERSONALITY_TYPES: PersonalityType[] = [
  { emblem: '梅', title: '梅・破冰先鋒', blurb: '寒冬裡第一個開花，總是勇敢踏出第一步，讓大家熱絡起來。' },
  { emblem: '蘭', title: '蘭・細心守護', blurb: '安靜又細膩，別人沒注意到的小地方，你都默默照顧好了。' },
  { emblem: '竹', title: '竹・沉穩軍師', blurb: '遇事不慌，先想清楚再行動，是團隊最可靠的出主意的人。' },
  { emblem: '菊', title: '菊・自在創意', blurb: '腦袋裡裝滿新點子，總能用意想不到的方法解決問題。' },
  { emblem: '松', title: '松・可靠支柱', blurb: '說到做到、堅持到底，有你在大家就覺得安心。' },
  { emblem: '荷', title: '荷・溫和調和', blurb: '溫柔又懂得傾聽，意見不同時，你最能讓大家和好。' },
];

export const FOR_FUN_NOTE = '這只是好玩的小測驗，每一種類型都很棒！';
