import { describe, it, expect } from 'vitest';
import { parseRosterText, rosterToText } from '../../src/pages/remote/roster';

describe('parseRosterText', () => {
  it('supports space, comma, full-width comma and tab separators; pads seat numbers', () => {
    const text = '07 王小明\n7,王小明二\n8，李小華\n9\t陳小美\n\n  10   林大同  \n';
    expect(parseRosterText(text)).toEqual({ '07': '王小明二', '08': '李小華', '09': '陳小美', '10': '林大同' });
  });
  it('ignores blank and malformed lines', () => {
    expect(parseRosterText('\n\n座號 姓名\nabc\n3 甲\n')).toEqual({ '03': '甲' });
  });
  it('round-trips through rosterToText sorted by seat', () => {
    const r = { '10': '乙', '02': '甲' };
    expect(rosterToText(r)).toBe('02 甲\n10 乙');
    expect(parseRosterText(rosterToText(r))).toEqual(r);
  });
});
