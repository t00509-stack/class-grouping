import { describe, it, expect } from 'vitest';
import { deflateRawSync } from 'node:zlib';
import { parseRosterRows, parseCsv, parseRosterText } from '../../src/pages/remote/roster';
import { readXlsx, decodeText } from '../../src/pages/remote/rosterFile';

/** 做一個最小的 .xlsx（zip）給測試用 */
function makeZip(files: Record<string, string>): ArrayBuffer {
  const enc = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const nameB = enc.encode(name);
    const data = new Uint8Array(deflateRawSync(enc.encode(text)));
    const raw = enc.encode(text);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(8, 8, true);
    lh.setUint32(18, data.length, true); lh.setUint32(22, raw.length, true); lh.setUint16(26, nameB.length, true);
    const local = new Uint8Array([...new Uint8Array(lh.buffer), ...nameB, ...data]);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(10, 8, true);
    ch.setUint32(20, data.length, true); ch.setUint32(24, raw.length, true); ch.setUint16(28, nameB.length, true);
    ch.setUint32(42, offset, true);
    centrals.push(new Uint8Array([...new Uint8Array(ch.buffer), ...nameB]));
    locals.push(local);
    offset += local.length;
  }
  const cdSize = centrals.reduce((a, c) => a + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, centrals.length, true); end.setUint16(10, centrals.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  const all = new Uint8Array([...locals.flatMap((x) => [...x]), ...centrals.flatMap((x) => [...x]), ...new Uint8Array(end.buffer)]);
  return all.buffer;
}

describe('roster import', () => {
  it('school export with header, 學號 and 性別 columns', () => {
    const rows = [['座號', '學號', '姓名', '性別'], ['1', '110501', '王小明', '男'], ['2', '110502', '李小華', '女'], ['', '', '', '']];
    expect(parseRosterRows(rows)).toEqual({ '01': '王小明', '02': '李小華' });
  });
  it('names only → numbered in order', () => {
    expect(parseRosterRows([['姓名'], ['王小明'], ['李小華']])).toEqual({ '01': '王小明', '02': '李小華' });
  });
  it('seat like 3號 and name before seat', () => {
    expect(parseRosterText('陳小美\t3號\n林大同 4')).toEqual({ '03': '陳小美', '04': '林大同' });
  });
  it('CSV with quotes and CRLF', () => {
    expect(parseCsv('座號,姓名\r\n1,"王小明"\r\n2,"李, 小華"\r\n')).toEqual([['座號', '姓名'], ['1', '王小明'], ['2', '李, 小華']]);
  });
  it('decodes Big5 CSV from Taiwanese Excel', () => {
    const big5 = new Uint8Array([0x31, 0x2c, 0xa4, 0xfd, 0xa4, 0x70, 0xa9, 0xfa]); // 1,王小明
    expect(decodeText(big5.buffer)).toBe('1,王小明');
    expect(decodeText(new TextEncoder().encode('﻿1,王小明').buffer)).toBe('1,王小明');
  });
  it('reads the first sheet of an .xlsx (shared strings, numbers, skipped columns)', async () => {
    const buf = makeZip({
      'xl/sharedStrings.xml': '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>座號</t></si><si><t>姓名</t></si><si><t>王小明</t></si><si><r><t>李</t></r><r><t>小華</t></r></si></sst>',
      'xl/worksheets/sheet1.xml': '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'
        + '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row>'
        + '<row r="2"><c r="A2"><v>1</v></c><c r="C2" t="s"><v>2</v></c></row>'
        + '<row r="3"><c r="A3"><v>2</v></c><c r="C3" t="s"><v>3</v></c></row>'
        + '<row r="4"><c r="A4"><v>3</v></c><c r="C4" t="inlineStr"><is><t>陳小美</t></is></c></row>'
        + '</sheetData></worksheet>',
    });
    const rows = await readXlsx(buf);
    expect(rows[1]).toEqual(['1', '', '王小明']);
    expect(parseRosterRows(rows)).toEqual({ '01': '王小明', '02': '李小華', '03': '陳小美' });
  });
});
