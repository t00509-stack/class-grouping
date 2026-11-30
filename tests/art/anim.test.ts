import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { inkReveal, startPetals, swayLeaves, flipCard, stampSeal, tossJiaobei, finale } from '../../src/anim';
import { plant, seal } from '../../src/art';

function setReduced(reduced: boolean) {
  window.matchMedia = ((q: string) => ({ matches: reduced && q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
}

let animate: ReturnType<typeof vi.fn>;
beforeEach(() => {
  animate = vi.fn(() => ({ finished: Promise.resolve(), cancel() {}, onfinish: null }));
  (Element.prototype as unknown as { animate: unknown }).animate = animate;
});
afterEach(() => { vi.useRealTimers(); });

describe('reduced motion', () => {
  beforeEach(() => setReduced(true));

  it('every animation resolves immediately without calling animate', async () => {
    const stage = document.createElement('div');
    const a = document.createElement('div'), b = document.createElement('div');
    await inkReveal(a);
    await flipCard(a, b);
    await stampSeal(a, seal('梅', 'solid'));
    await tossJiaobei(stage, { '0': '聖筊', '1': '笑筊' }, { '0': '梅隊', '1': '蘭隊' });
    await finale(stage, [{ emblem: '梅', names: ['甲', '乙'] }]);
    const stopSway = swayLeaves(plant('竹'));
    stopSway();
    const stopPetals = startPetals(stage, ['梅']);
    stopPetals();
    expect(animate).not.toHaveBeenCalled();
    // 結束狀態仍然要呈現
    expect(stage.textContent).toContain('甲');
    expect(a.querySelector('.seal')).not.toBeNull();
  });
});

describe('normal motion', () => {
  beforeEach(() => setReduced(false));

  it('startPetals never exceeds max and stop removes all', () => {
    vi.useFakeTimers();
    const box = document.createElement('div');
    // 永不結束的動畫，讓花瓣累積
    animate.mockImplementation(() => ({ finished: new Promise(() => {}), cancel() {} }));
    const stop = startPetals(box, ['梅', '菊'], 5);
    vi.advanceTimersByTime(20000);
    expect(box.querySelectorAll('.petal').length).toBeLessThanOrEqual(5);
    expect(box.querySelectorAll('.petal').length).toBeGreaterThan(0);
    stop();
    expect(box.querySelectorAll('.petal').length).toBe(0);
  });

  it('animations only touch transform/opacity/clip-path', async () => {
    const stage = document.createElement('div');
    const a = document.createElement('div'), b = document.createElement('div');
    await inkReveal(a);
    await flipCard(a, b);
    await stampSeal(a, seal('梅', 'solid'));
    await tossJiaobei(stage, { '0': '聖筊', '1': '陰筊' }, { '0': '梅隊', '1': '蘭隊' });
    await finale(stage, [{ emblem: '梅', names: ['甲'] }, { emblem: '蘭', names: ['乙'] }]);
    swayLeaves(plant('竹'))();
    expect(animate).toHaveBeenCalled();
    const allowed = new Set(['transform', 'opacity', 'clipPath', 'offset', 'easing', 'composite']);
    for (const call of animate.mock.calls as unknown as [Keyframe[]][]) {
      for (const kf of call[0]) for (const k of Object.keys(kf)) expect(allowed.has(k), k).toBe(true);
    }
    expect(stage.textContent).toContain('聖筊');
    expect(stage.textContent).toContain('乙');
  });
});

describe('擲筊資料有空洞', () => {
  it('梅隊和竹隊撞卡時，資料庫可能讀成 [聖筊, null, 笑筊]，空的位置要略過', async () => {
    setReduced(true);
    const stage = document.createElement('div');
    const tosses = ['聖筊', null, '笑筊'] as unknown as Record<string, '聖筊' | '笑筊'>;
    await tossJiaobei(stage, tosses, { '0': '梅隊', '2': '竹隊' });
    expect(stage.querySelectorAll('.toss-cell').length).toBe(2);
    expect(stage.textContent).toContain('竹隊');
  });
});
