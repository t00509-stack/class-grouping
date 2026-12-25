import QRCode from 'qrcode';
import { h, clear, pageUrl } from '../../ui/components';
import { emblemBadge, seal, cardArt, cardBack, mascot, setMood, CARD_W, CARD_H } from '../../art';
import { fitCardGrid } from './layout';
import { inkReveal, startPetals, stampSeal, tossJiaobei, finale, play, wait, reducedMotion, burst, mandala } from '../../anim';
import { EMBLEMS, type Emblem } from '../../core/types';
import type { PublicState, PublicDraft, PublicCard } from '../../firebase/schema';
import type { Toss } from '../../core/jiaobei';
import { rulesFor } from '../../data/rules';

type Stop = () => void;

/** 匾額標題：朱漆金框＋燙金字 */
function plaqueTitle(text: string, size: string): HTMLElement {
  return h('div', { class: 'plaque' }, h('h1', { class: 'title-xl gold-text', style: { fontSize: size } }, text));
}

export class DisplayRenderer {
  private scene = '';
  private stops: Stop[] = [];
  private stage: HTMLElement;
  private petals: Stop | null = null;
  private draftSeq = -1;
  private tieSeq = -1;
  private cardEls = new Map<string, HTMLElement>();
  private teamChips: HTMLElement[] = [];
  private queue: Promise<void> = Promise.resolve();
  private roundEl: HTMLElement | null = null;

  constructor(root: HTMLElement, private code: string, private petalLayer: HTMLElement) {
    this.stage = h('div', { class: 'stage' });
    root.appendChild(this.stage);
  }

  /** 依 public 狀態更新畫面；同一場景只做增量動畫 */
  render(state: PublicState | null): void {
    const s = state ?? { scene: 'waiting' };
    this.queue = this.queue.then(() => this.apply(s)).catch((e) => console.error(e));
  }

  private async apply(s: PublicState): Promise<void> {
    if (s.tieToss && s.tieToss.seq !== this.tieSeq) {
      const first = this.tieSeq === -1 && this.scene === '';
      this.tieSeq = s.tieToss.seq;
      if (!first) await this.overlayToss('同票！擲筊決定', s.tieToss.tosses as Record<string, Toss>, s.tieToss.labels);
    }
    const sceneKey = s.scene === 'finale' ? `finale:${JSON.stringify(s.reveal?.map((t) => t.members.length))}`
      : s.scene === 'rules' ? `rules:${s.rules?.mode}:${s.rules?.bindFriends}` : s.scene;
    if (sceneKey !== this.scene) {
      this.scene = sceneKey;
      await this.enter(s);
      return;
    }
    if (s.scene === 'collecting') this.updateCollecting(s);
    if (s.scene === 'draftBoard' && s.draft) await this.updateDraft(s.draft, s.cards ?? []);
  }

  private reset(): void {
    this.stops.forEach((f) => f());
    this.stops = [];
    clear(this.stage);
    this.cardEls.clear();
    this.teamChips = [];
  }

  private setPetals(emblems: Emblem[] | null): void {
    this.petals?.();
    this.petals = emblems ? startPetals(this.petalLayer, emblems, 18) : null;
  }

  private async enter(s: PublicState): Promise<void> {
    this.reset();
    const box = h('div', { class: 'stage', style: { position: 'relative', inset: 'auto', width: '100%', height: '100%' } });
    this.stage.appendChild(box);
    switch (s.scene) {
      case 'waiting': this.waiting(box); this.setPetals(['梅', '菊', '荷']); break;
      case 'collecting': this.collecting(box, s); this.setPetals(['梅', '蘭']); break;
      case 'groups': this.groups(box, s); this.setPetals(['梅', '菊', '荷', '蘭']); break;
      case 'captains': this.captains(box, s); this.setPetals(['梅']); break;
      case 'draftBoard': this.draftBoard(box, s); this.setPetals(null); break;
      case 'rules': this.rules(box, s); this.setPetals(['梅', '竹']); break;
      case 'finale': this.setPetals(null); await inkReveal(box, 900); await this.finale(box, s); this.setPetals([...EMBLEMS]); return;
      default: this.waiting(box);
    }
    await inkReveal(box, s.scene === 'waiting' ? 2200 : 1400);
  }

  /** 規則說明：每一步一塊木牌，依序浮現 */
  private rules(box: HTMLElement, s: PublicState): void {
    const r = rulesFor(s.rules?.mode ?? 'match', { bindFriends: s.rules?.bindFriends });
    const NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
    const board = h('div', { class: 'rule-board' });
    board.style.setProperty('--cols', String(r.steps.length > 6 ? 4 : 3));
    r.steps.forEach((st, i) => {
      board.appendChild(h('div', { class: 'rule-card framed', style: { animationDelay: `${0.5 + i * 0.18}s` } },
        h('div', { class: 'rule-card-num' }, NUM[i] ?? String(i + 1)),
        h('h3', {}, st.title),
        h('p', {}, st.text)));
    });
    box.append(
      plaqueTitle(`${r.name}・怎麼玩`, '3.4vw'),
      h('div', { class: 'subtitle rule-intro' }, r.intro),
      board,
      h('div', { class: 'rule-promise' }, h('strong', {}, '我們的約定'), ...r.promises.map((p) => h('span', {}, p))),
    );
  }

  private waiting(box: HTMLElement): void {
    const studentUrl = pageUrl('student.html', { room: this.code });
    const qr = h('img', { alt: 'QR Code' });
    QRCode.toDataURL(studentUrl, { margin: 1, width: 400, color: { dark: '#2C2C2A', light: '#FFFDF7' } }).then((u) => { qr.src = u; });
    const four = h('div', { class: 'four' });
    (['梅', '蘭', '竹', '菊'] as Emblem[]).forEach((e, i) => {
      four.appendChild(h('div', { class: 'plant-wrap' }, h('div', { class: 'float', style: { animationDelay: `${-i * 1.4}s` } }, emblemBadge(e)), mascot(e)));
    });
    box.append(
      plaqueTitle('梅蘭竹菊', '5.6vw'),
      h('div', { class: 'subtitle' }, '分組時間'),
      four,
      h('div', { class: 'join framed' }, qr, h('div', {}, h('div', { class: 'hint' }, '掃描 QR Code，點自己的名字'), h('div', { class: 'code' }, this.code))),
    );
  }

  private ring: { circle: SVGCircleElement; num: HTMLElement; title: HTMLElement } | null = null;
  private collecting(box: HTMLElement, s: PublicState): void {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 200 200');
    const bg = document.createElementNS(NS, 'circle');
    Object.entries({ cx: 100, cy: 100, r: 86, fill: 'none', stroke: '#E6D7B6', 'stroke-width': 16 }).forEach(([k, v]) => bg.setAttribute(k, String(v)));
    const fg = document.createElementNS(NS, 'circle');
    Object.entries({ cx: 100, cy: 100, r: 86, fill: 'none', stroke: '#C8423A', 'stroke-width': 16, 'stroke-linecap': 'round', 'stroke-dasharray': `${2 * Math.PI * 86}`, 'stroke-dashoffset': `${2 * Math.PI * 86}` }).forEach(([k, v]) => fg.setAttribute(k, String(v)));
    fg.style.transition = 'stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)';
    svg.append(bg, fg);
    const num = h('div', { class: 'num' });
    const plaque = plaqueTitle('', '3.6vw');
    const title = plaque.querySelector('h1') as HTMLElement;
    box.append(plaque, h('div', { class: 'progress-ring' }, svg, num),
      h('div', { class: 'pet-row' }, ...EMBLEMS.map((e) => mascot(e, 'cheer'))), h('div', { class: 'subtitle' }, `房號 ${this.code}`));
    this.ring = { circle: fg, num, title };
    this.updateCollecting(s);
  }

  private updateCollecting(s: PublicState): void {
    if (!this.ring) return;
    const total = Math.max(1, s.totalCount ?? 1);
    const done = Math.min(total, s.submittedCount ?? 0);
    const c = 2 * Math.PI * 86;
    this.ring.circle.setAttribute('stroke-dashoffset', String(c * (1 - done / total)));
    clear(this.ring.num);
    this.ring.num.append(h('div', {}, `${done}`, h('small', {}, `／ ${total} 人已送出`)));
    this.ring.title.textContent = s.title ?? '填寫中';
  }

  private groups(box: HTMLElement, s: PublicState): void {
    const groups = s.groups ?? [];
    const cols = groups.length <= 4 ? groups.length : groups.length <= 6 ? 3 : groups.length <= 8 ? 4 : 5;
    const grid = h('div', { class: 'groups-grid', style: { ['--cols' as string]: String(Math.max(1, cols)) } as Partial<CSSStyleDeclaration> });
    grid.style.setProperty('--cols', String(Math.max(1, cols)));
    const t = plaqueTitle('分組結果', '3.2vw');
    t.style.marginBottom = '6vh';
    box.append(t, grid);
    groups.forEach((g, i) => {
      const card = h('div', { class: 'group-card framed' }, emblemBadge(g.emblem), mascot(g.emblem, 'cheer'), h('h3', {}, g.label ?? `${g.emblem}隊`), h('div', { class: 'names' }, ...g.members.map((m) => h('span', {}, m))));
      grid.appendChild(card);
      if (!reducedMotion()) {
        card.style.opacity = '0';
        void wait(300 + i * 140).then(() => play(card, [
          { transform: 'translateY(40px) rotateX(35deg) scale(.9)', opacity: 0 },
          { transform: 'translateY(0) rotateX(0) scale(1)', opacity: 1 },
        ], { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)' }));
      }
    });
  }

  private captains(box: HTMLElement, s: PublicState): void {
    const row = h('div', { class: 'captains-row' });
    (s.captains ?? []).forEach((c, i) => {
      const pet = mascot(c.emblem);
      const card = h('div', { class: 'captain-card' }, h('div', { class: 'captain-badge' }, emblemBadge(c.emblem), pet),
        h('div', { class: 'name-plate' }, h('div', { class: 'name' }, c.name), h('div', { class: 'muted' }, `${c.emblem}隊隊長`)));
      row.appendChild(card);
      if (!reducedMotion()) {
        card.style.opacity = '0';
        void wait(400 + i * 220).then(() => play(card, [
          { transform: 'scale(.4) rotate(-20deg)', opacity: 0 },
          { transform: 'scale(1.08) rotate(3deg)', opacity: 1, offset: 0.7 },
          { transform: 'scale(1) rotate(0)', opacity: 1 },
        ], { duration: 800, easing: 'cubic-bezier(.34,1.56,.64,1)' })).then(() => { setMood(pet, 'cheer'); return burst(card); });
      }
    });
    box.append(plaqueTitle('隊長出爐', '3.6vw'), row);
  }

  private draftBoard(box: HTMLElement, s: PublicState): void {
    const d = s.draft;
    const cards = s.cards ?? [];
    const top = h('div', { class: 'draft-top' });
    const roundEl = h('div', { class: 'round-badge' });
    top.appendChild(roundEl);
    this.teamChips = (d?.teams ?? []).map((t) => {
      const chip = h('div', { class: 'team-chip' }, emblemBadge(t.emblem), h('span', {}, t.captainName), h('span', { class: 'cnt' }));
      top.appendChild(chip);
      return chip;
    });
    const grid = h('div', { class: 'cards-grid' });
    for (const c of [...cards].sort((a, b) => a.number - b.number)) {
      const el = h('div', { class: 'dcard', 'data-card': c.id }, cardArt(c));
      this.cardEls.set(c.id, el);
      grid.appendChild(el);
    }
    box.append(top, grid);
    // 依投影畫面大小挑欄數，讓卡牌盡量大、又一次全部放得下
    const layout = () => {
      const cs = getComputedStyle(box);
      const px = (v: string) => parseFloat(v) || 0;
      const W = box.clientWidth - px(cs.paddingLeft) - px(cs.paddingRight);
      const H = box.clientHeight - px(cs.paddingTop) - px(cs.paddingBottom) - top.offsetHeight - px(getComputedStyle(top).marginBottom) - 8;
      const gap = Math.max(8, Math.round(window.innerWidth * 0.01));
      const { cols, cardW } = fitCardGrid(cards.length, W, H, CARD_W / CARD_H, gap);
      grid.style.gridTemplateColumns = `repeat(${cols}, ${cardW}px)`;
      grid.style.gap = `${gap}px`;
    };
    layout();
    window.addEventListener('resize', layout);
    this.stops.push(() => window.removeEventListener('resize', layout));
    if (d) {
      this.draftSeq = d.seq;
      // 初次載入：已被選走的卡直接蓋印，不播動畫
      for (const [cid, team] of Object.entries(d.taken ?? {})) this.markTaken(cid, d.teams[team]?.emblem, false);
      this.updateHeader(d, roundEl);
    }
    this.roundEl = roundEl;
  }

  private updateHeader(d: PublicDraft, roundEl?: HTMLElement): void {
    const el = roundEl ?? this.roundEl;
    if (el) el.textContent = d.phase === 'done' ? '選卡完成' : `第 ${d.round} 輪`;
    const waitingSet = new Set(d.waitingTeams ?? []);
    d.teams.forEach((t, i) => {
      const chip = this.teamChips[i];
      if (!chip) return;
      chip.classList.toggle('idle', d.phase === 'done' || !waitingSet.has(i));
      const cnt = chip.querySelector('.cnt');
      if (cnt) cnt.textContent = `${t.people ?? (t.cardIds ?? []).length + 1}／${t.total ?? t.cap + 1} 人`;
    });
  }

  private markTaken(cardId: string, emblem: Emblem | undefined, animate: boolean): Promise<void> {
    const el = this.cardEls.get(cardId);
    if (!el || !emblem || el.classList.contains('taken')) return Promise.resolve();
    el.classList.add('taken');
    if (!animate) {
      const s = seal(emblem, 'solid');
      const wrap = h('div', { class: 'stamp', style: { position: 'absolute', right: '8%', bottom: '8%', width: '38%', transform: 'rotate(-6deg)' } });
      s.style.width = '100%'; s.style.height = 'auto';
      wrap.appendChild(s);
      el.appendChild(wrap);
      return Promise.resolve();
    }
    return stampSeal(el, seal(emblem, 'solid'), 520).then(() => { void burst(el, { stars: 8 }); });
  }

  private async updateDraft(d: PublicDraft, _cards: PublicCard[]): Promise<void> {
    if (d.seq === this.draftSeq) { this.updateHeader(d); return; }
    this.draftSeq = d.seq;
    const teamName = (i: number) => `${d.teams[i]?.emblem ?? ''}隊`;
    // 撞卡：擲筊
    for (const c of d.contests ?? []) {
      const labels: Record<string, string> = {};
      for (const t of c.contenders) labels[String(t)] = `${teamName(t)}・${d.teams[t]?.captainName ?? ''}`;
      const cardNo = this.cardEls.get(c.card)?.querySelector('[data-role="number"]')?.textContent ?? '';
      const emblems = Object.fromEntries(c.contenders.filter((t) => d.teams[t]).map((t) => [String(t), d.teams[t].emblem]));
      await this.overlayToss(`撞卡！${cardNo ? `第${cardNo}號` : ''}　擲筊決定`, c.tosses as Record<string, Toss>, labels, emblems);
    }
    // 本輪亮牌：依序蓋上花印
    for (const r of d.lastReveal ?? []) {
      await this.markTaken(r.card, d.teams[r.team]?.emblem, true);
      await wait(160);
    }
    if (d.destiny?.length) {
      await this.overlayDestiny();
      for (const r of d.destiny) { await this.markTaken(r.card, d.teams[r.team]?.emblem, true); await wait(140); }
    }
    // 補上漏掉的（例如展示頁中途重新整理）
    for (const [cid, team] of Object.entries(d.taken ?? {})) await this.markTaken(cid, d.teams[team]?.emblem, false);
    this.updateHeader(d);
  }

  private async overlayToss(title: string, tosses: Record<string, Toss>, labels: Record<string, string>, emblems: Record<string, Emblem> = {}): Promise<void> {
    const ov = h('div', { class: 'overlay-stage' }, mandala());
    const inner = h('div', {}, h('div', { class: 'overlay-title gold-text' }, title));
    ov.appendChild(inner);
    document.body.appendChild(ov);
    await play(ov, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
    await tossJiaobei(inner, tosses, labels, emblems);
    await wait(1600);
    await play(ov, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 });
    ov.remove();
  }

  private async overlayDestiny(): Promise<void> {
    const ov = h('div', { class: 'overlay-stage' }, mandala());
    const sealBox = h('div', { style: { position: 'relative', width: '16vw', height: '16vw', margin: '0 auto' } }, seal('天命', 'solid'));
    ov.appendChild(h('div', { class: 'center' }, h('div', { class: 'overlay-title gold-text' }, '天命分配'), sealBox, h('div', { class: 'subtitle' }, '最後幾張卡，交給天意')));
    document.body.appendChild(ov);
    await play(sealBox, [
      { transform: 'scale(2.4) rotate(-14deg)', opacity: 0 },
      { transform: 'scale(.92) rotate(-4deg)', opacity: 1, offset: 0.7 },
      { transform: 'scale(1) rotate(-4deg)', opacity: 1 },
    ], { duration: 700, easing: 'ease-out' });
    void burst(sealBox, { stars: 18 });
    await wait(1400);
    await play(ov, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 });
    ov.remove();
  }

  private async finale(box: HTMLElement, s: PublicState): Promise<void> {
    const teams = s.reveal ?? [];
    const t = plaqueTitle('揭曉', '3vw');
    t.style.marginBottom = '3vh';
    box.appendChild(t);
    const stage = h('div', { style: { width: '100%' } });
    box.appendChild(stage);
    const done = finale(stage, teams.map((t) => ({ emblem: t.emblem, names: t.members.map((m) => m.name) })));
    const board = stage.querySelector('.finale-board') as HTMLElement | null;
    if (board) {
      board.style.setProperty('--cols', String(Math.min(teams.length, teams.length > 4 ? 3 : 4)));
      board.querySelectorAll('.finale-team').forEach((col, i) => {
        col.querySelector('h3')?.after(h('div', { class: 'finale-captain' }, `隊長　${teams[i].captainName}`));
      });
    }
    await done;
  }

  /** 卡背預載（避免第一次揭曉時卡頓） */
  static warmup(): void { cardBack(); }
}
