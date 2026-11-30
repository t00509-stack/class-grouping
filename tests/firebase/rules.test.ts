import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { ref, set, get, remove, update } from 'firebase/database';

const CODE = 'ABC234';
const R = `rooms/${CODE}`;
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-class-grouping',
    database: { rules: readFileSync('database.rules.json', 'utf8'), host: '127.0.0.1', port: 9000 },
  });
});
afterAll(async () => { await env?.cleanup(); });

beforeEach(async () => {
  await env.clearDatabase();
  await env.withSecurityRulesDisabled(async (ctx) => {
    await set(ref(ctx.database(), R), {
      meta: { owner: 'teacher', mode: 'draft', createdAt: Date.now(), phase: 'drafting' },
      roster: { '07': '王小明', '08': '李小華', '09': '陳小美' },
      captains: { 0: '09' },
      claims: { '09': 'cap' },
      private: { counts: { '07': 3 } },
      public: { scene: 'waiting' },
    });
  });
});

const db = (uid: string) => env.authenticatedContext(uid).database();

describe('room rules', () => {
  it('claim: first wins, second is rejected (Review Focus 2)', async () => {
    await assertSucceeds(set(ref(db('A'), `${R}/claims/07`), 'A'));
    await assertFails(set(ref(db('B'), `${R}/claims/07`), 'B'));
  });

  it('cannot claim with someone else uid or for a name not in roster', async () => {
    await assertFails(set(ref(db('A'), `${R}/claims/07`), 'B'));
    await assertFails(set(ref(db('A'), `${R}/claims/99`), 'A'));
  });

  it('cannot delete own claim; owner can reset it', async () => {
    await assertSucceeds(set(ref(db('A'), `${R}/claims/07`), 'A'));
    await assertFails(remove(ref(db('A'), `${R}/claims/07`)));
    await assertSucceeds(remove(ref(db('teacher'), `${R}/claims/07`)));
  });

  it('submission: own allowed, others denied', async () => {
    await set(ref(db('A'), `${R}/claims/07`), 'A');
    await assertSucceeds(set(ref(db('A'), `${R}/submissions/07`), { prefs: ['08'], at: 1 }));
    await assertFails(set(ref(db('A'), `${R}/submissions/08`), { prefs: ['07'], at: 1 }));
  });

  it('same uid can overwrite and read back own submission after reconnect (Review Focus 1)', async () => {
    await set(ref(db('A'), `${R}/claims/07`), 'A');
    await set(ref(db('A'), `${R}/submissions/07`), { prefs: ['08'], at: 1 });
    const again = db('A');
    await assertSucceeds(set(ref(again, `${R}/submissions/07`), { prefs: ['09', '08'], at: 2 }));
    await assertSucceeds(get(ref(again, `${R}/submissions/07`)));
  });

  it('students cannot read submissions/private/picks root; can read public (Review Focus 5)', async () => {
    await set(ref(db('A'), `${R}/claims/07`), 'A');
    await assertFails(get(ref(db('A'), `${R}/submissions`)));
    await assertFails(get(ref(db('A'), `${R}/submissions/08`)));
    await assertFails(get(ref(db('A'), `${R}/private`)));
    await assertFails(get(ref(db('A'), `${R}`)));
    await assertFails(get(ref(db('A'), `${R}/picks`)));
    await assertSucceeds(get(ref(db('A'), `${R}/public`)));
    await assertSucceeds(get(ref(db('A'), `${R}/meta`)));
    await assertSucceeds(get(ref(db('A'), `${R}/roster`)));
  });

  it('unauthenticated users read nothing', async () => {
    const anon = env.unauthenticatedContext().database();
    await assertFails(get(ref(anon, `${R}/public`)));
  });

  it('picks: non-captain denied, captain only for own team', async () => {
    await set(ref(db('A'), `${R}/claims/07`), 'A');
    await assertFails(set(ref(db('A'), `${R}/picks/1/0`), 'card1'));
    await assertSucceeds(set(ref(db('cap'), `${R}/picks/1/0`), 'card1'));
    await assertFails(set(ref(db('cap'), `${R}/picks/1/1`), 'card1'));
  });

  it('students cannot write public, meta or captains', async () => {
    await assertFails(set(ref(db('A'), `${R}/public/scene`), 'groups'));
    await assertFails(set(ref(db('A'), `${R}/meta/phase`), 'finished'));
    await assertFails(set(ref(db('A'), `${R}/captains/0`), '07'));
  });

  it('owner can read and write everything in the room', async () => {
    await assertSucceeds(get(ref(db('teacher'), R)));
    await assertSucceeds(update(ref(db('teacher'), `${R}/private`), { hidden: ['q1'] }));
  });

  it('anyone signed in can create a new room only as its owner', async () => {
    const meta = { owner: 'T2', mode: 'match', createdAt: 1, phase: 'lobby' };
    await assertFails(set(ref(db('T2'), 'rooms/XYZ789'), { meta: { ...meta, owner: 'other' } }));
    await assertSucceeds(set(ref(db('T2'), 'rooms/XYZ789'), { meta }));
    await assertFails(set(ref(db('T3'), 'rooms/XYZ789'), { meta: { ...meta, owner: 'T3' } }));
  });

  it('teachers data is private to its owner', async () => {
    await assertSucceeds(set(ref(db('T'), 'teachers/T/roster/01'), '甲'));
    await assertFails(get(ref(db('U'), 'teachers/T')));
  });
});
