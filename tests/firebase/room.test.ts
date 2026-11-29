import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { ref, get, set, type Database } from 'firebase/database';
import {
  useDatabase, createRoom, claimName, resetClaim, submit, submitOnBehalf, endRoom, cleanupStaleRooms,
  saveRoster, loadRoster, publish, writePick, generateRoomCode, commitIfSeq,
} from '../../src/firebase/room';
import { mulberry32 } from '../../src/core/rng';

let env: RulesTestEnvironment;
beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-class-grouping',
    database: { rules: readFileSync('database.rules.json', 'utf8'), host: '127.0.0.1', port: 9000 },
  });
});
afterAll(async () => { await env?.cleanup(); });
beforeEach(async () => { await env.clearDatabase(); });

// rules-unit-testing 回傳 compat 型別，實際上可用於 modular API
const as = (uid: string) => useDatabase(env.authenticatedContext(uid).database() as unknown as Database, () => uid);
const roster = { '01': '甲', '02': '乙', '03': '丙' };

describe('room operations', () => {
  it('room codes use 6 unambiguous characters', () => {
    const rng = mulberry32(1);
    for (let i = 0; i < 200; i++) expect(generateRoomCode(rng)).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  });

  it('roster round-trips', async () => {
    as('T');
    await saveRoster('T', roster);
    expect(await loadRoster('T')).toEqual(roster);
  });

  it('createRoom excludes absent students from the room roster', async () => {
    as('T');
    const code = await createRoom('T', 'match', roster, ['02']);
    const snap = await get(ref(env.authenticatedContext('T').database(), `rooms/${code}`));
    expect(Object.keys(snap.val().roster)).toEqual(['01', '03']);
    expect(snap.val().private.absent).toEqual(['02']);
    expect(snap.val().meta.owner).toBe('T');
  });

  it('claimName: ok, mine, taken; teacher reset frees it', async () => {
    as('T');
    const code = await createRoom('T', 'match', roster, []);
    as('A');
    expect(await claimName(code, '01')).toBe('ok');
    expect(await claimName(code, '01')).toBe('mine');
    as('B');
    expect(await claimName(code, '01')).toBe('taken');
    as('T');
    await resetClaim(code, '01');
    as('B');
    expect(await claimName(code, '01')).toBe('ok');
  });

  it('submit and submitOnBehalf write with timestamps', async () => {
    as('T');
    const code = await createRoom('T', 'match', roster, []);
    as('A');
    await claimName(code, '01');
    await submit(code, '01', { prefs: ['02'] });
    as('T');
    await submitOnBehalf(code, '03', { prefs: ['01'] });
    const subs = (await get(ref(env.authenticatedContext('T').database(), `rooms/${code}/submissions`))).val();
    expect(subs['01'].prefs).toEqual(['02']);
    expect(subs['01'].at).toBeTypeOf('number');
    expect(subs['03'].byTeacher).toBe(true);
  });

  it('publish only writes public; captain writePick', async () => {
    as('T');
    const code = await createRoom('T', 'draft', roster, []);
    await publish(code, { scene: 'collecting', submittedCount: 1 });
    const admin = env.authenticatedContext('T').database();
    await set(ref(admin, `rooms/${code}/captains/0`), '02');
    await set(ref(admin, `rooms/${code}/meta/phase`), 'drafting');
    as('C');
    await claimName(code, '02');
    await writePick(code, 1, 0, 'card-x');
    expect((await get(ref(admin, `rooms/${code}/picks/1/0`))).val()).toBe('card-x');
    expect((await get(ref(admin, `rooms/${code}/public/scene`))).val()).toBe('collecting');
  });

  it('endRoom saves results without submissions and deletes the room', async () => {
    as('T');
    const code = await createRoom('T', 'match', roster, []);
    await submitOnBehalf(code, '01', { prefs: ['02'] });
    await endRoom('T', code, [{ emblem: '梅', members: ['甲', '乙'] }, { emblem: '蘭', members: ['丙'] }]);
    const admin = env.authenticatedContext('T').database();
    expect((await get(ref(admin, `rooms/${code}/meta`))).exists()).toBe(false);
    const results = (await get(ref(admin, 'teachers/T/results'))).val();
    const list = Object.values(results) as { mode: string; groups: unknown[] }[];
    expect(list.length).toBe(1);
    expect(list[0].mode).toBe('match');
    expect(JSON.stringify(list[0])).not.toContain('prefs');
    expect((await get(ref(admin, `teachers/T/rooms/${code}`))).exists()).toBe(false);
  });

  it('cleanupStaleRooms deletes only rooms older than 24h', async () => {
    as('T');
    const fresh = await createRoom('T', 'match', roster, []);
    const old = await createRoom('T', 'match', roster, []);
    const admin = env.authenticatedContext('T').database();
    const now = Date.now();
    await set(ref(admin, `rooms/${old}/meta/createdAt`), now - 25 * 3600_000);
    await set(ref(admin, `teachers/T/rooms/${old}`), now - 25 * 3600_000);
    expect(await cleanupStaleRooms('T', now)).toBe(1);
    expect((await get(ref(admin, `rooms/${old}/meta`))).exists()).toBe(false);
    expect((await get(ref(admin, `rooms/${fresh}/meta`))).exists()).toBe(true);
  });

  it('commitIfSeq lets only one of two referees commit the same step (two remote tabs)', async () => {
    as('T');
    const code = await createRoom('T', 'draft', roster, []);
    const path = `rooms/${code}/private/draft`;
    expect(await commitIfSeq(path, 0, { state: 'A' })).toBe(true);
    // 第二個分頁還以為 seq 是 0
    expect(await commitIfSeq(path, 0, { state: 'B' })).toBe(false);
    const v = (await get(ref(env.authenticatedContext('T').database(), path))).val();
    expect(v).toEqual({ seq: 1, state: 'A' });
    expect(await commitIfSeq(path, 1, { state: 'C' })).toBe(true);
  });
});
