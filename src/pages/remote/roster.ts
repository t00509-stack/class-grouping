import type { StudentId } from '../../core/types';

const HEADER = /^(座號|座号|號碼|编号|編號|號|姓名|名字|學生|學生姓名|學號|性別|男|女|備註|班級|no\.?|name)$/i;
const SEAT = /^0*(\d{1,3})(號)?$/;
const HAS_NAME_CHAR = /[\p{Script=Han}A-Za-z]/u;

/**
 * 把表格（Excel、CSV、貼上的文字）變成名單。
 * 每列找「座號」（1～3 位數字）和「姓名」（第一個有中文或英文字母、又不是標題字的格子）。
 * 學號這種長數字、性別欄、標題列都會略過。整份都沒有座號時，依順序編 01、02…
 * 同一個座號出現兩次，以後面的為準。
 */
export function parseRosterRows(rows: string[][]): Record<StudentId, string> {
  const parsed = rows.map((cells) => {
    const cs = cells.map((c) => String(c ?? '').trim()).filter(Boolean);
    const seatCell = cs.find((c) => SEAT.test(c));
    const name = cs.find((c) => !SEAT.test(c) && !/^\d+$/.test(c) && HAS_NAME_CHAR.test(c) && !HEADER.test(c) && [...c].length <= 20);
    return { seat: seatCell ? SEAT.exec(seatCell)![1] : null, name };
  });
  const out: Record<StudentId, string> = {};
  const anySeat = parsed.some((p) => p.seat && p.name);
  let n = 0;
  for (const p of parsed) {
    if (!p.name) continue;
    if (anySeat) {
      if (!p.seat || Number(p.seat) === 0) continue;
      out[p.seat.padStart(2, '0')] = p.name;
    } else {
      n += 1;
      out[String(n).padStart(2, '0')] = p.name;
    }
  }
  return out;
}

/** 把一行切成格子：Tab、逗號、全形逗號、頓號或空白 */
export function splitLine(line: string): string[] {
  if (line.includes('\t')) return line.split('\t');
  return line.split(/\s*[,，、]\s*|\s+/);
}

/** 解析「座號 姓名」多行文字；支援空白、逗號、全形逗號、Tab；座號補零為兩位數 */
export function parseRosterText(text: string): Record<StudentId, string> {
  return parseRosterRows(text.split(/\r?\n/).map(splitLine));
}

/** 簡易 CSV（支援引號包住的逗號與換行） */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',' || ch === '\t' || ch === ';') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

export function rosterToText(roster: Record<StudentId, string>): string {
  return Object.keys(roster).sort((a, b) => Number(a) - Number(b)).map((k) => `${k} ${roster[k]}`).join('\n');
}
