// 그룹방 서버 시험: 진짜 서버를 내 컴퓨터에서 켜고 사람 여러 명처럼 들어가 봐요. node test/room.mjs
import assert from 'node:assert/strict';
import { unstable_startWorker } from 'wrangler';
import { WebSocket } from 'undici';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as path } from 'node:path';

const O = 'http://test.local', LIFE = 24000, IDLE = 4000, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const w = await unstable_startWorker({ config: 'wrangler.room.toml', bindings: { ALLOWED_ORIGINS: { type: 'plain_text', value: O }, IDLE_MS: { type: 'plain_text', value: String(IDLE) }, ROOM_MS: { type: 'plain_text', value: String(LIFE) } }, dev: { server: { port: 0 }, inspector: false, logLevel: 'error', persist: mkdtempSync(path(tmpdir(), 'room-')) } });
const base = String(await w.url);
const post = async (p, body, origin = O) => { const r = await fetch(new URL(p, base), { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body) }); return { s: r.status, b: await r.json().catch(() => null) }; };
const enter = (i, name = `P${i}`) => post('/join', { device: `device-${i}`, name }).then((r) => r.b);
const connect = async (seat, pass = seat.pass, after) => {
  const c = new WebSocket(`${base.replace('http', 'ws')}ws?room=${seat.room}`, { headers: { origin: O } }), got = [];
  c.addEventListener('message', (e) => got.push(JSON.parse(e.data)));
  const closed = new Promise((r) => c.addEventListener('close', (e) => r(e.code)));
  await new Promise((r, j) => { c.addEventListener('open', r); c.addEventListener('error', j); });
  if (pass) c.send(JSON.stringify({ t: 'hi', pass, after }));
  const until = async (f) => { for (let i = 0; i < 100; i++) { const x = got.find(f); if (x) return x; await wait(30); } throw new Error('안 왔어요: ' + JSON.stringify(got)); };
  return { got, closed, until, say: (text) => c.send(JSON.stringify({ t: 'say', text })), close: () => c.close() };
};
const ok = (t) => console.log('ok', t);
try {
  const t0 = Date.now(), now = (i) => post('/now', { device: `device-${i}` }).then((r) => r.b);
  const empty = await now(1); assert.ok(empty.question && !empty.mine && empty.n === 0); ok('아무도 없을 때 첫 화면');
  const seats = await Promise.all([1, 2, 3, 4, 5, 6, 7].map((i) => enter(i)));
  const rooms = Map.groupBy(seats, (s) => s.room);
  assert.deepEqual([...rooms.values()].map((r) => r.length).sort(), [1, 6]); ok('7명이 동시에 와도 6명 + 1명으로 나뉘어요');
  assert.deepEqual(await enter(1), seats[0]); ok('다시 들어와도 같은 방');
  const mine = await now(1), next1 = await now(99); assert.ok(mine.mine && mine.until); assert.ok(!next1.mine && next1.n === 1); ok('들어가기 전에 사람 수가 보여요');

  const six = [...rooms.values()].find((r) => r.length === 6), one = [...rooms.values()].find((r) => r.length === 1)[0];
  const [a, b] = await Promise.all([connect(six[0]), connect(six[1])]), other = await connect(one);
  const hi = await a.until((m) => m.t === 'hi'); await b.until((m) => m.t === 'hi');
  assert.ok(hi.question && hi.me); await a.until((m) => m.t === 'people' && m.people.length === 6 && m.people.filter((p) => p.on).length === 2); ok('오늘의 질문, 사람 6명, 접속 표시');
  a.say('Hello everyone!');
  assert.equal((await b.until((m) => m.t === 'msg')).msg.who, hi.me); await other.until((m) => m.t === 'hi'); await wait(200);
  assert.ok(!other.got.some((m) => m.t === 'msg')); ok('같은 방에만 전해져요');
  a.say('안녕하세요'); await a.until((m) => m.error === 'not_english'); a.say('x'.repeat(301)); await a.until((m) => m.error === 'length'); a.say('   '); ok('한국어·너무 긴 말은 안 보내져요');
  assert.ok(!JSON.stringify([a.got, b.got]).includes('device-') && !JSON.stringify(a.got).includes(six[1].pass)); ok('기기 번호와 자리표는 다른 사람에게 안 보여요');

  assert.equal(await (await connect(six[0], 'wrong')).closed, 4003); const anon = await connect(six[0], ''); anon.say('hi'); assert.equal(await anon.closed, 4003); ok('자리표 없이는 못 들어가요');
  assert.equal((await post('/join', { device: 'device-9', name: 'x' }, 'https://evil.com')).s, 403); assert.equal((await post('/join', { device: 'device-9', name: ' ' })).s, 400); assert.equal((await post('/join', { device: '../x', name: 'x' })).s, 400); ok('다른 사이트·이상한 요청 막기');

  b.close(); await wait(150); a.say('While you were away'); await wait(150);
  const again = await connect(six[1], six[1].pass, 1); assert.deepEqual((await again.until((m) => m.t === 'hi')).msgs.map((m) => m.text), ['While you were away']); ok('끊겼다 오면 못 본 말만 받아요');
  await post('/leave', { device: seats.indexOf(six[1]) >= 0 ? `device-${seats.indexOf(six[1]) + 1}` : '' }); assert.equal(await again.closed, 4001);
  await a.until((m) => m.t === 'people' && m.people.filter((p) => p.gone).length === 1);
  if (Date.now() - t0 < LIFE * 0.7) { assert.equal((await enter(8)).room, six[0].room); ok('나가면 그 자리에 새 사람이 들어와요'); } else console.log('-- 느려서 빈자리 채우기는 건너뜀');

  await wait(Math.max(0, t0 + IDLE + 300 - Date.now()) + 1500);
  assert.equal((await enter(9)).room, six[0].room); ok('오래 안 온 사람 자리에 새 사람이 들어와요');
  assert.equal((await enter(2)).room, seats[1].room); ok('자리를 비웠던 사람도 돌아오면 같은 방');

  for (let i = 0; i < 25; i++) a.say(`msg ${i}`); await a.until((m) => m.error === 'slow'); ok('도배 막기');
  assert.equal(await a.closed, 4000); const next = await enter(1); assert.notEqual(next.room, seats[0].room); assert.equal(await (await connect(seats[0])).closed, 4000); ok('시간이 지나면 닫히고 새 방으로 가요');
  for (let i = 20; i < 60; i++) if (!(await enter(i))?.room) { ok('같은 주소에서 너무 많이 못 들어와요'); break; } else assert.ok(i < 59);
} catch (e) { console.error(e); process.exitCode = 1; } finally { await w.dispose(); setTimeout(() => process.exit(), 300); }
