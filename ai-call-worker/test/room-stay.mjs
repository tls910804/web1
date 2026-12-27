// 그룹방이 안 닫히는지, 방 옮기기는 하루 한 번만 무료인지, 탈퇴·1년 미사용이면 쓴 말까지 지워지는지. node test/room-stay.mjs
import assert from 'node:assert/strict';
import { start, wait, ok } from './room-kit.mjs';

const YEAR = 6000;
const { w, post, connect, login, raw } = await start({ YEAR_MS: YEAR });
const go = (p, d, more) => post(p, { device: d, name: d, ...more });
const texts = async (seat) => { const c = await connect(seat), t = (await c.until((m) => m.t === 'hi')).msgs.map((m) => m.text); c.close(); return t; };
try {
  const seats = await Promise.all([1, 2, 3, 4, 5, 6, 7].map((i) => go('/join', `p${i}`).then((r) => r.b)));
  const [big, small] = [...Map.groupBy(seats, (s) => s.room).values()].sort((a, b) => b.length - a.length);
  assert.ok(big[0].until > Date.now() + 50 * 365 * 864e5); ok('그룹방은 안 닫혀요');

  await go('/leave', `p${seats.indexOf(big[5]) + 1}`);
  const solo = `p${seats.indexOf(small[0]) + 1}`, other = `p${seats.indexOf(big[1]) + 1}`;
  const c = await connect(small[0]); await c.until((m) => m.t === 'hi'); c.say('keep me'); await c.until((m) => m.t === 'msg');
  assert.equal((await go('/join', 'p8')).s, 200); assert.equal((await go('/join', 'p9')).s, 200); // 두 방 모두에 사람이 남게
  const moved = await go('/move', other); assert.equal(moved.s, 200); assert.equal(moved.b.room, small[0].room); assert.deepEqual(await texts(moved.b), ['keep me']); ok('무료로 한 번 옮기고, 그 방의 지난 대화가 보여요');
  const again = await go('/move', other); assert.deepEqual([again.s, again.b], [402, { error: 'pay' }]); assert.equal((await go('/join', other)).b.room, moved.b.room); ok('두 번째부터는 결제 안내로, 방은 그대로예요');

  const s = await connect(moved.b); await s.until((m) => m.t === 'hi'); s.say('from mover'); await s.until((m) => m.t === 'msg' && m.msg.text === 'from mover');
  await go('/withdraw', solo); await s.until((m) => m.t === 'del' && m.ids.length === 1); assert.deepEqual(await texts(moved.b), ['from mover']); ok('탈퇴하면 쓴 말이 방에서 지워져요');

  // 1년(시험에서는 6초) 동안 안 쓴 계정
  const { key } = await login('new'); await raw('/grown', { key }); const mine = () => raw('/join', { key, name: 'New' });
  for (let i = 0; i < 6; i++) { await wait(1500); assert.equal((await mine()).s, 200); }
  await wait(500); const left = await texts((await mine()).b); assert.ok(!left.includes('from mover')); assert.equal((await go('/join', other)).s, 401); ok('오래 안 쓴 계정은 방에 남은 말까지 지워져요');
} catch (e) { console.error(e); process.exitCode = 1; } finally { await w.dispose(); setTimeout(() => process.exit(), 300); }
