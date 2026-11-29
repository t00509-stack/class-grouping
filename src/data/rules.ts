import type { Mode } from '../firebase/schema';

export interface RuleStep { title: string; text: string }
export interface Rules { name: string; intro: string; steps: RuleStep[]; promises: string[] }

/** 大家的約定：兩種模式都一樣 */
const PROMISES = [
  '你選了誰、誰選了你，只有老師看得到',
  '大螢幕不會出現誰先被選、誰最後被選',
  '每組人數平均，沒有人落單',
];

/** 兩種分組方式的規則（學生看得懂的版本）。bindFriends：隊長選秀是否開啟「互選綁定」 */
export function rulesFor(mode: Mode, opts: { bindFriends?: boolean } = {}): Rules {
  if (mode === 'match') {
    return {
      name: '意願配對',
      intro: '把想同組的同學排出順序，電腦會找出讓最多人滿意的分法。',
      steps: [
        { title: '排志願', text: '在手機上點出想同組的同學，越上面越想同組。選幾位都可以，不選也沒關係。' },
        { title: '只有老師看得到', text: '你的志願不會出現在大螢幕，其他同學也看不到。' },
        { title: '電腦配對', text: '互相選擇的同學最容易分在一起，電腦會讓最多人滿意。' },
        { title: '照顧每個人', text: '沒填志願或比較少被選到的同學，老師會特別留意，一定有適合的組。' },
        { title: '公布分組', text: '老師確認後才公布。大螢幕只有各組名單，看不出誰選了誰。' },
      ],
      promises: PROMISES,
    };
  }
  const steps: RuleStep[] = [
    { title: '投票選隊長', text: '投給你覺得適合當隊長的同學。票數只有老師看得到，同票就在大螢幕擲筊決定。' },
    { title: '填神祕卡牌', text: '其他同學填小問卷，答案會變成一張只有編號、沒有名字的卡。心理測驗的稱號只是好玩。' },
  ];
  if (opts.bindFriends ?? true) {
    steps.push({ title: '好朋友綁在一起', text: '也可以填「想和誰當隊友」。互相選擇的兩人合成一張雙人卡；跟隊長互選的同學，直接加入隊長那一隊。' });
  }
  steps.push(
    { title: '隊長暗選', text: '每一輪，隊長同時在手機上暗選一張卡。全部送出後，大螢幕才一起亮牌、蓋上隊徽印。' },
    { title: '撞卡就擲筊', text: '兩位隊長選到同一張卡，就在大螢幕擲筊。擲到聖筊的隊伍拿到卡，其他隊重選。' },
    { title: '天命分配', text: '最後剩下的幾張卡交給天意自動分配，所以沒有人是「最後一個被選」。' },
    { title: '揭曉', text: '全部選完，卡牌才一張張掀開。每隊名單照座號排，看不出選的先後。' },
  );
  return {
    name: '隊長選秀',
    intro: '隊長看不到名字，只看卡牌上的興趣和個性來選隊友。',
    steps,
    promises: PROMISES,
  };
}
