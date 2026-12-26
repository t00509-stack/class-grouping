import { describe, it, expect } from 'vitest';
import { whoIs } from '../../src/pages/student/whoami';

describe('共用平板：現在是哪一位', () => {
  it('同一個分頁重新整理，直接回到自己的頁面', () => {
    expect(whoIs(['01', '02'], '02')).toEqual({ kind: 'enter', sid: '02' });
  });
  it('新開的分頁先問是不是上一位，不直接進去', () => {
    expect(whoIs(['01'], null)).toEqual({ kind: 'ask', sid: '01' });
  });
  it('按了換人、沒人用過、好幾個人用過，都從名單選', () => {
    expect(whoIs(['01'], '')).toEqual({ kind: 'pick' });
    expect(whoIs([], null)).toEqual({ kind: 'pick' });
    expect(whoIs(['01', '02'], null)).toEqual({ kind: 'pick' });
  });
  it('名字被老師重設後，要重新選', () => {
    expect(whoIs([], '01')).toEqual({ kind: 'pick' });
    expect(whoIs(['02'], '01')).toEqual({ kind: 'pick' });
  });
});
