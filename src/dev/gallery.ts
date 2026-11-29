import '../ui/theme.css';
import { plant, emblemBadge, seal, cardFace, pairCardFace, cardBack, jiaobeiPiece } from '../art';
import { installNatureFrame, installPaper } from '../ui/components';
import { EMBLEMS } from '../core/types';

installPaper(7);
installNatureFrame();
const app = document.getElementById('app')!;
app.className = 'wrap';
app.style.maxWidth = '1800px';
const section = (title: string) => {
  const s = document.createElement('section');
  s.className = 'panel';
  s.innerHTML = `<h2>${title}</h2>`;
  const row = document.createElement('div');
  row.className = 'row';
  row.style.alignItems = 'flex-start';
  s.appendChild(row);
  app.appendChild(s);
  return row;
};
const sized = (svg: SVGSVGElement, w: number) => { svg.style.width = `${w}px`; svg.style.height = 'auto'; return svg; };

const plants = section('六種植物');
for (const e of EMBLEMS) plants.appendChild(sized(plant(e), 260));
const badges = section('隊徽');
for (const e of EMBLEMS) badges.appendChild(sized(emblemBadge(e), 200));
const seals = section('印章');
for (const [t, s] of [['梅', 'solid'], ['蘭', 'outline'], ['天命', 'solid'], ['聖筊', 'outline']] as const) seals.appendChild(sized(seal(t, s), 110));
const cards = section('卡牌');
cards.appendChild(sized(cardFace({ lines: [{ prompt: '我擅長的事', answer: '畫畫設計' }, { prompt: '下課最常做的事', answer: '下棋桌遊' }, { prompt: '關於我的一個冷知識', answer: '我可以用左手寫出很漂亮的字' }], typeTitle: '竹・沉穩軍師' }, 7), 260));
cards.appendChild(sized(cardFace({ lines: [{ prompt: '最喜歡的科目', answer: '自然' }, { prompt: '想擁有的超能力', answer: '跟動物說話' }], typeTitle: null }, 23), 260));
cards.appendChild(sized(pairCardFace(
  { lines: [{ prompt: '我擅長的事', answer: '打籃球' }, { prompt: '下課最常做的事', answer: '跑操場' }], typeTitle: '梅・熱血先鋒' },
  { lines: [{ prompt: '我擅長的事', answer: '唱歌' }, { prompt: '下課最常做的事', answer: '聊天' }], typeTitle: '蘭・溫暖知音' }, 12), 260));
cards.appendChild(sized(cardBack(), 260));
const jb = section('筊杯');
jb.appendChild(sized(jiaobeiPiece('flat'), 200));
jb.appendChild(sized(jiaobeiPiece('round'), 200));
