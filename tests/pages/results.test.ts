import { describe, it, expect, beforeEach } from 'vitest';
import { createLocalBackend } from '../../src/firebase/local';
import { useBackend, createRoom, endRoom, cleanupStaleRooms, loadResults, deleteResult, readPath, writePath } from '../../src/firebase/room';
import { groupsFromRoom, resultGroups, resultText } from '../../src/pages/remote/results';
import type { SavedResult } from '../../src/firebase/schema';

const roster = { '01': '甲', '02': '乙', '03': '丙', '04': '丁' };
const DAY = 24 * 3600_000;

beforeEach(() => {
  const m = new Map<string, string>();
  useBackend(createLocalBackend({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); } }), () => 'T');
});

const doneDraft = {
  seq: 3,
  state: { round: 2, phase: 'done', teams: [{ emblem: '兔', captain: '01', cap: 1, cards: ['x'] }, { emblem: '貓', captain: '03', cap: 0, mates: ['04'] }] },
};

describe('過去的分組結果', () => {
  it('結束房間後讀得回來，新的在前面，也可以刪除', async () => {
    const a = await createRoom('T', 'match', roster, []);
    await writePath(`rooms/${a}/meta/createdAt`, 1000);
    await endRoom('T', a, [{ emblem: '兔', members: ['甲', '乙'] }]);
    const b = await createRoom('T', 'draft', roster, []);
    await endRoom('T', b, [{ emblem: '貓', members: ['丙', '丁'] }]);
    const list = await loadResults('T');
    expect(list.map((r) => r.mode)).toEqual(['draft', 'match']);
    expect(list[1].groups[0].members).toEqual(['甲', '乙']);
    await deleteResult('T', list[0].key);
    expect((await loadResults('T')).map((r) => r.mode)).toEqual(['match']);
  });

  it('兩台遙控都按結束，只留一份', async () => {
    const a = await createRoom('T', 'draft', roster, []);
    await endRoom('T', a, [{ emblem: '兔', members: ['甲'] }]);
    await endRoom('T', a, [{ emblem: '兔', members: ['甲'] }]);
    const list = await loadResults('T');
    expect(list.length).toBe(1);
    expect(list[0].mode).toBe('draft');
  });

  it('以前用 push 存的結果也讀得到', async () => {
    await writePath('teachers/T/results/-Nabc', { createdAt: 5, mode: 'match', groups: [{ emblem: '兔', members: ['甲'] }] });
    expect((await loadResults('T'))[0].key).toBe('-Nabc');
  });

  it('超過 24 小時沒結束的房間：清除前先保存分組，沒分完的不保存', async () => {
    const mk = async (mode: 'match' | 'draft', priv: unknown) => {
      const code = await createRoom('T', mode, roster, []);
      await writePath(`rooms/${code}/private`, priv);
      await writePath(`teachers/T/rooms/${code}`, Date.now() - 2 * DAY);
      return code;
    };
    const codes = [
      await mk('match', { matchDraft: { groups: [['02', '01'], ['03', '04']], count: 2 } }),
      await mk('draft', { draft: doneDraft, cardOwner: { x: '02' } }),
      await mk('draft', { draft: { ...doneDraft, state: { ...doneDraft.state, phase: 'picking' } }, cardOwner: { x: '02' } }),
      await mk('match', { absent: ['01'] }),
    ];
    expect(await cleanupStaleRooms('T', Date.now(), groupsFromRoom)).toBe(4);
    for (const c of codes) expect(await readPath(`rooms/${c}`)).toBeNull();
    const list = await loadResults('T');
    expect(list.length).toBe(2);
    expect(list.find((r) => r.mode === 'match')!.groups.map((g) => g.members)).toEqual([['甲', '乙'], ['丙', '丁']]);
    expect(list.find((r) => r.mode === 'draft')!.groups.map((g) => g.members)).toEqual([['甲', '乙'], ['丙', '丁']]);
  });

  it('組名與複製的文字', () => {
    const at = new Date(2026, 11, 25, 10, 5).getTime();
    const match: SavedResult = { createdAt: at, mode: 'match', groups: Array.from({ length: 7 }, () => ({ emblem: '兔', members: ['甲', '乙'] })) };
    expect(resultGroups(match)[6].label).toBe('第七組');
    const draft: SavedResult = { createdAt: at, mode: 'draft', groups: [{ emblem: '兔', members: ['甲', '乙'] }, { emblem: '貓', members: ['丙'] }] };
    expect(resultText(draft)).toBe('2026/12/25 隊長選秀\n兔子隊（2人）：甲（隊長）、乙\n貓咪隊（1人）：丙（隊長）');
  });
});
