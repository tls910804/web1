// 그룹방 서버 시험: 진짜 서버를 내 컴퓨터에서 켜고 사람 여러 명처럼 들어가 봐요. node test/room.mjs
import assert from 'node:assert/strict';
import { unstable_startWorker } from 'wrangler';
import { WebSocket } from 'undici';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as path } from 'node:path';

const O = 'http://test.local', LIFE = 40000, IDLE = 8000, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const w = await unstable_startWorker({ config: 'wrangler.room.toml', bindings: { ALLOWED_ORIGINS: { type: 'plain_text', value: O }, IDLE_MS: { type: 'plain_text', value: String(IDLE) }, ROOM_MS: { type: 'plain_text', value: String(LIFE) } }, dev: { server: { port: 0 }, inspector: false, logLevel: 'error', persist: mkdtempSync(path(tmpdir(), 'room-')) } });
const base = String(await w.url);
const post = async (p, body, origin = O) => { const r = await fetch(new URL(p, base), { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body) }); return { s: r.status, b: await r.json().catch(() => null) }; };
const PIC = `data:image/jpeg;base64,/9j/${'A'.repeat(400)}`;
const enter = (i, more) => post('/join', { device: `device-${i}`, name: `P${i}`, ...more }).then((r) => r.b);
const join = (i, learn) => post('/join', { device: `device-${i}`, name: `P${i}`, learn });
const move = (i) => post('/move', { device: `device-${i}`, name: `P${i}` });
const connect = async (seat, pass = seat.pass, after) => {
  const c = new WebSocket(`${base.replace('http', 'ws')}ws?room=${seat.room}`, { headers: { origin: O } }), got = [];
  c.addEventListener('message', (e) => got.push(JSON.parse(e.data)));
  const closed = new Promise((r) => c.addEventListener('close', (e) => r(e.code)));
  await new Promise((r, j) => { c.addEventListener('open', r); c.addEventListener('error', j); });
  if (pass) c.send(JSON.stringify({ t: 'hi', pass, after }));
  const until = async (f) => { for (let i = 0; i < 100; i++) { const x = got.find(f); if (x) return x; await wait(30); } throw new Error('안 왔어요: ' + JSON.stringify(got)); };
  return { got, closed, until, say: (text) => c.send(JSON.stringify({ t: 'say', text })), send: (o) => c.send(JSON.stringify(o)), close: () => c.close() };
};
const ok = (t) => console.log('ok', t);
try {
  await enter(0); await post('/leave', { device: 'device-0' }); // 서버를 먼저 깨워요
  const t0 = Date.now(), seats = await Promise.all([1, 2, 3, 4, 5, 6, 7].map((i) => enter(i)));
  const rooms = Map.groupBy(seats, (s) => s.room);
  assert.deepEqual([...rooms.values()].map((r) => r.length).sort(), [1, 6]); ok('7명이 동시에 와도 6명 + 1명으로 나뉘어요');
  assert.deepEqual(await enter(1), seats[0]); ok('다시 들어와도 같은 방');

  const six = [...rooms.values()].find((r) => r.length === 6), one = [...rooms.values()].find((r) => r.length === 1)[0];
  const [a, b] = await Promise.all([connect(six[0]), connect(six[1])]), other = await connect(one);
  const hi = await a.until((m) => m.t === 'hi'); await b.until((m) => m.t === 'hi');
  assert.ok(hi.question && hi.me); await a.until((m) => m.t === 'people' && m.people.filter((p) => !p.gone).length === 6 && m.people.filter((p) => p.on).length === 2); ok('오늘의 질문, 사람 6명, 접속 표시');
  a.say('Hello everyone!');
  assert.equal((await b.until((m) => m.t === 'msg')).msg.who, hi.me); await other.until((m) => m.t === 'hi'); await wait(200);
  assert.ok(!other.got.some((m) => m.t === 'msg')); ok('같은 방에만 전해져요');
  a.say('안녕하세요'); await a.until((m) => m.error === 'not_english'); a.say('x'.repeat(301)); await a.until((m) => m.error === 'length'); a.say('   '); ok('한국어·너무 긴 말은 안 보내져요');
  await enter(seats.indexOf(six[0]) + 1, { name: 'Mango', bio: '  I like \n dogs  ', pic: PIC });
  await b.until((m) => m.t === 'pics' && m.pics[hi.me] === PIC); await b.until((m) => m.t === 'people' && m.people.some((p) => p.name === 'Mango' && p.bio === 'I like dogs'));
  const late = await connect(six[2]); await late.until((m) => m.t === 'pics' && m.pics[hi.me] === PIC); ok('프로필을 바꾸면 모두에게 보이고, 늦게 온 사람도 받아요');
  for (const pic of ['https://evil.com/a.jpg', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:image/jpeg;base64,/9j/"onerror=1']) await enter(seats.indexOf(six[2]) + 1, { pic, bio: 'x'.repeat(99) });
  await b.until((m) => m.t === 'people' && m.people.some((p) => p.bio === 'x'.repeat(40))); assert.equal(b.got.filter((m) => m.t === 'pics').length, 2); assert.equal((await post('/join', { device: 'device-9', name: 'x', pic: 'x'.repeat(40000) })).s, 413); late.close(); ok('이상한 사진과 너무 긴 소개는 막아요');
  assert.ok(!JSON.stringify([a.got, b.got]).includes('device-') && !JSON.stringify(a.got).includes(six[1].pass)); ok('기기 번호와 자리표는 다른 사람에게 안 보여요');

  const bMe = (await b.until((m) => m.t === 'hi')).me;
  b.send({ t: 'yes', to: hi.me }); await b.until((m) => m.error === 'expired'); ok('요청이 없으면 수락할 수 없어요');
  a.send({ t: 'ask', to: bMe }); assert.equal((await b.until((m) => m.t === 'ask')).from, hi.me);
  b.send({ t: 'yes', to: hi.me }); const da = await a.until((m) => m.t === 'dm'), db = await b.until((m) => m.t === 'dm');
  assert.equal(da.room, db.room); assert.notEqual(da.pass, db.pass); assert.ok(da.asked && !db.asked && da.with.name === b.got.findLast((m) => m.t === 'people').people.find((x) => x.id === bMe).name); ok('1대1 요청을 수락하면 둘만의 방이 생겨요');
  const [x, y] = await Promise.all([connect(da), connect(db)]); const xh = await x.until((m) => m.t === 'hi'); assert.equal(xh.question, ''); assert.ok(xh.until > Date.now() + 6 * 864e5);
  x.say('Just us now'); assert.equal((await y.until((m) => m.t === 'msg')).msg.text, 'Just us now'); assert.ok(!b.got.some((m) => m.t === 'msg' && m.msg.text === 'Just us now')); ok('1대1 방 말은 둘에게만 가요');
  x.send({ t: 'ask', to: (await y.until((m) => m.t === 'hi')).me }); await x.until((m) => m.error === 'bad'); ok('1대1 방 안에서는 또 요청 못 해요');
  a.send({ t: 'bye' }); await a.until((m) => m.error === 'bad'); y.send({ t: 'bye' }); assert.equal(await y.closed, 4001); await x.until((m) => m.t === 'people' && m.people.some((p) => p.gone)); x.close(); ok('1대1 방에서 나가면 상대에게 보여요 (그룹방에서는 못 해요)');

  assert.equal(await (await connect(six[0], 'wrong')).closed, 4003); const anon = await connect(six[0], ''); anon.say('hi'); assert.equal(await anon.closed, 4003); ok('자리표 없이는 못 들어가요');
  assert.equal((await post('/join', { device: 'device-9', name: 'x' }, 'https://evil.com')).s, 403); assert.equal((await post('/join', { device: 'device-9', name: ' ' })).s, 400); assert.equal((await post('/join', { device: '../x', name: 'x' })).s, 400); ok('다른 사이트·이상한 요청 막기');

  const LANGS = { ko: ['오늘 BTS 노래 들었어요', '私はパンを食べた', 'How are you'], ja: ['今日はラーメン', '안녕하세요', '我今天很好'], zh: ['我今天吃了拉面', 'おはよう', 'How are you'], es: ['¡Hola! Comí paella', '안녕하세요'], id: ['Halo, apa kabar?', '你好'], vi: ['Hôm nay tôi ăn phở', 'おはよう'] };
  for (const [learn, [good, ...bad]] of Object.entries(LANGS)) {
    const [s, s2] = [(await join(50, learn)).b, (await join(51, learn)).b]; assert.equal(s.room, s2.room); assert.ok(!seats.some((x) => x.room === s.room));
    const m = await connect(s); assert.notEqual((await m.until((x) => x.t === 'hi')).question, hi.question);
    for (const [i, t] of bad.entries()) { m.say(t); for (let k = 0; k < 100 && m.got.filter((x) => x.error === 'not_english').length <= i; k++) await wait(30); assert.equal(m.got.filter((x) => x.error === 'not_english').length, i + 1, `${learn}: ${t}`); }
    m.say(good); assert.equal((await m.until((x) => x.t === 'msg')).msg.text, good);
    if (learn === 'ja') { // 1대1 방도 그 언어로
      const n = await connect(s2), nMe = (await n.until((x) => x.t === 'hi')).me; m.send({ t: 'ask', to: nMe }); const { from } = await n.until((x) => x.t === 'ask'); n.send({ t: 'yes', to: from });
      const d = await connect(await m.until((x) => x.t === 'dm')); await d.until((x) => x.t === 'hi'); d.say('안녕'); await d.until((x) => x.error === 'not_english'); d.say('やっほー'); await d.until((x) => x.t === 'msg'); d.close(); n.close();
    }
    m.close(); for (const i of [50, 51]) assert.equal((await post('/leave', { device: `device-${i}`, learn })).s, 200);
  }
  ok('언어마다 방이 나뉘고, 그 언어가 아닌 글자는 막아요 (1대1 방도)');
  for (const learn of ['fr', '__proto__', 5, '']) assert.equal((await join(52, learn)).s, 400); ok('모르는 언어는 거절해요');
  assert.deepEqual((await join(1, 'en')).b, await enter(1)); ok('언어를 안 보내는 예전 앱은 영어 방');

  b.close(); await wait(150); a.say('While you were away'); await wait(150);
  const again = await connect(six[1], six[1].pass, 1); assert.deepEqual((await again.until((m) => m.t === 'hi')).msgs.map((m) => m.text), ['While you were away']); ok('끊겼다 오면 못 본 말만 받아요');
  await post('/leave', { device: seats.indexOf(six[1]) >= 0 ? `device-${seats.indexOf(six[1]) + 1}` : '' }); assert.equal(await again.closed, 4001);
  await a.until((m) => m.t === 'people' && m.people.filter((p) => !p.gone).length === 5);
  if (Date.now() - t0 < LIFE * 0.7) { const solo = seats.indexOf(one) + 1, moved = await move(solo);
    assert.equal(moved.b.room, six[0].room); assert.equal(await other.closed, 4001); ok('다른 방으로 옮기면 전에 있던 방에서는 나가요');
    assert.equal((await move(solo)).s, 409); assert.equal((await enter(solo)).room, six[0].room); ok('사람 있는 다른 방이 없으면 그대로 있어요'); } else console.log('-- 느려서 빈자리 채우기는 건너뜀');

  await wait(Math.max(0, t0 + IDLE + 300 - Date.now()) + 1500); const early = seats.indexOf(six[0]) + 1; await enter(early);
  for (let i = 10; i < 14; i++) await enter(i); const c = await connect(await enter(early)); const p = await c.until((m) => m.t === 'people');
  assert.ok(p.people.filter((x) => !x.gone).length <= 6); assert.equal((await enter(early)).room, six[0].room); ok('오래 안 온 자리부터 비워서 6명을 넘지 않아요');

  for (let i = 0; i < 25; i++) a.say(`msg ${i}`); await a.until((m) => m.error === 'slow'); ok('도배 막기');
  assert.equal(await a.closed, 4000); const next = await enter(1); assert.notEqual(next.room, seats[0].room); assert.equal(await (await connect(seats[0])).closed, 4000); ok('시간이 지나면 닫히고 새 방으로 가요');
  for (let i = 20; i < 140; i++) if (!(await enter(i))?.room) { ok('같은 주소에서 너무 많이 못 들어와요'); break; } else assert.ok(i < 139);
} catch (e) { console.error(e); process.exitCode = 1; } finally { await w.dispose(); setTimeout(() => process.exit(), 300); }
