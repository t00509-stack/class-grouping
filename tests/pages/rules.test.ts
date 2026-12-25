import { describe, it, expect } from 'vitest';
import { rulesFor } from '../../src/data/rules';
import { rulesList } from '../../src/ui/rules';

describe('rules', () => {
  it('match rules promise privacy and nobody left out', () => {
    const r = rulesFor('match');
    expect(r.steps.length).toBeGreaterThanOrEqual(4);
    expect(r.promises.join()).toMatch(/只有老師看得到/);
    expect(r.promises.join()).toMatch(/沒有人落單/);
  });
  it('draft rules include the friend-binding step only when it is on', () => {
    expect(rulesFor('draft', { bindFriends: true }).steps.map((s) => s.title)).toContain('好朋友綁在一起');
    expect(rulesFor('draft', { bindFriends: false }).steps.map((s) => s.title)).not.toContain('好朋友綁在一起');
    expect(rulesFor('draft').steps.map((s) => s.title)).toEqual(expect.arrayContaining(['撞卡就擲筊', '天命分配', '揭曉']));
  });
  it('rulesList renders every step', () => {
    const r = rulesFor('draft');
    const el = rulesList(r);
    expect(el.querySelectorAll('.rules-steps li').length).toBe(r.steps.length);
    expect(el.textContent).toContain('我們的約定');
  });
});
