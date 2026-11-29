import type { StudentId } from '../../core/types';

/** 解析「座號 姓名」多行文字；支援空白、逗號、全形逗號、Tab；座號補零為兩位數 */
export function parseRosterText(text: string): Record<StudentId, string> {
  const out: Record<StudentId, string> = {};
  for (const raw of text.split(/\r?\n/)) {
    const m = raw.trim().match(/^(\d{1,3})\s*[,，\t\s、]\s*(.+)$/);
    if (!m) continue;
    const name = m[2].trim();
    if (!name) continue;
    out[m[1].padStart(2, '0')] = name;
  }
  return out;
}

export function rosterToText(roster: Record<StudentId, string>): string {
  return Object.keys(roster).sort((a, b) => Number(a) - Number(b)).map((k) => `${k} ${roster[k]}`).join('\n');
}
