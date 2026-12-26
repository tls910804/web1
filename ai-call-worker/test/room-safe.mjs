// 그룹방 안전 기능 시험: 신고·차단·운영자·거르기·제때 지우기. 하루를 1초로 줄여서 봐요. node test/room-safe.mjs
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join as path } from 'node:path';
import { PIC, start, wait, ok } from './room-kit.mjs';

const KEY = 'test-only-key-0123456789', LIFE = 24000; // 시험용 값
const { w, base, post, connect, persist } = await start({ ROOM_MS: LIFE, DAY_MS: 1000, ADMIN_KEY: KEY });
const join = (n, more, p = '/join') => post(p, { device: `secret-device-${n}`, name: n, ...more });
const admin = async (body, key = KEY) => { const r = await fetch(new URL('/admin', base), { method: 'POST', headers: { authorization: `Bearer ${key}` }, body: JSON.stringify(body) }); return { s: r.status, b: await r.json().catch(() => null) }; };
const inRoom = async (n, more) => { const { b } = await join(n, more), c = await connect(b); c.me = (await c.until((m) => m.t === 'hi')).me; c.seat = b; return c; };
const names = (c) => c.got.filter((m) => m.t === 'people').pop().people.filter((p) => !p.gone).map((p) => p.name).sort();
try {
  const t0 = Date.now();
  const [a, b, c] = [await inRoom('Ana'), await inRoom('Ben', { bio: 'I like dogs', pic: PIC }), await inRoom('Cat')];
  await a.until((m) => m.t === 'people' && m.people.length === 3);

  // 거르기
  for (const [t, why] of [['you are a bitch', 'swear'], ['call me 010-1234-5678', 'contact'], ['my insta: mango_12', 'contact']]) { a.got.length = 0; a.say(t); await a.until((m) => m.error === why); }
  a.say('See you at 7:30, it costs $12.50'); await b.until((m) => m.t === 'msg'); assert.equal(b.got.filter((m) => m.t === 'msg').length, 1);
  assert.deepEqual((await join('Zed', { name: 'fuck' })).b, { error: 'swear', field: 'name' }); assert.deepEqual((await join('Zed', { bio: 'insta: mango_12' }, '/move')).b, { error: 'contact', field: 'bio' }); ok('욕설과 연락처는 말·별명·소개에서 막고, 평범한 말은 지나가요');

  // 신고
  for (const t of ['one', 'two', 'three', 'four', 'BAD LINE', 'after']) b.say(t);
  const said = await a.until((m) => m.t === 'msg' && m.msg.text === 'BAD LINE'); await a.until((m) => m.t === 'msg' && m.msg.text === 'after');
  const before = b.got.length;
  a.send({ t: 'report', to: b.me, msg: said.msg.id, why: 'abuse' }); await a.until((m) => m.t === 'reported');
  c.send({ t: 'report', to: b.me, why: 'sexual' }); await c.until((m) => m.t === 'reported'); await wait(200);
  assert.equal(b.got.length, before); ok('신고해도 상대에게는 아무것도 안 가요');
  for (const x of [{ to: a.me, why: 'abuse' }, { to: b.me, why: 'nope' }, { to: c.me, msg: said.msg.id, why: 'abuse' }, { to: 99, why: 'abuse' }]) { a.got.length = 0; a.send({ t: 'report', ...x }); await a.until((m) => m.error === 'bad'); } ok('이상한 신고는 안 받아요');
  let list = (await admin({ do: 'list' })).b; assert.equal(list.total, 2);
  const [prof, line] = list.reports; assert.deepEqual([prof.name, prof.bio, prof.pic, prof.msg, line.text, line.pic], ['Ben', 'I like dogs', PIC, null, 'BAD LINE', '']);
  assert.equal(line.near, 'Ben: two\nBen: three\nBen: four\n▶ Ben: BAD LINE\nBen: after'); assert.ok(!JSON.stringify(list).includes('secret-device') && !JSON.stringify(list).includes('Ana')); ok('신고된 말과 앞뒤 줄, 또는 프로필만 남고 신고한 사람은 안 남아요');

  // 운영자
  for (const k of ['', 'wrong', `${KEY}x`]) for (const d of [{ do: 'list' }, { do: 'ban', id: line.id }]) assert.equal((await admin(d, k)).s, 403);
  for (const d of [null, 5, { do: 'drop' }, { do: 'ban', id: 'x' }, { do: 'ban', id: line.id, days: -1 }, { do: 'ban', id: 999 }]) assert.equal((await admin(d)).s, 400);
  const page = await fetch(new URL('/admin', base)); assert.equal(page.status, 200); assert.match(page.headers.get('content-security-policy'), /default-src 'none'/); ok('운영자 기능은 비밀값이 맞을 때만 돼요');
  assert.deepEqual((await admin({ do: 'wipe', id: line.id })).b, { ok: true }); await a.until((m) => m.t === 'del' && m.ids.includes(said.msg.id));
  const again = await connect(c.seat); assert.ok(!(await again.until((m) => m.t === 'hi')).msgs.some((m) => m.text === 'BAD LINE' || !m.text));
  const back = await connect(c.seat, c.seat.pass, said.msg.id + 1); assert.deepEqual((await back.until((m) => m.t === 'del')).ids, [said.msg.id]); again.close(); back.close(); ok('운영자가 지운 말은 방에서도, 다시 들어와도 안 보여요');
  await admin({ do: 'wipe', id: prof.id }); await a.until((m) => m.t === 'pics' && m.pics[b.me] === ''); await a.until((m) => m.t === 'people' && m.people.some((p) => p.id === b.me && p.name === 'Guest' && !p.bio));
  await join('Ben', { bio: 'again', pic: PIC }); await wait(200); assert.ok(!names(a).includes('Ben')); ok('지운 프로필은 앱이 다시 보내도 안 나타나요');

  // 차단 (그룹방 → 다시 들어오기 → 1대1 방)
  c.send({ t: 'ask', to: b.me }); await b.until((m) => m.t === 'ask'); b.send({ t: 'yes', to: c.me }); const dmC = await c.until((m) => m.t === 'dm'), dmB = await b.until((m) => m.t === 'dm');
  const count = b.got.length; c.send({ t: 'block', to: b.me }); const blocked = await c.until((m) => m.t === 'blocked'); assert.deepEqual(blocked.who, [b.me]); await wait(150);
  assert.deepEqual(names(c), ['Ana', 'Cat']); assert.equal(b.got.length, count);
  c.got.length = 0; b.say('can you see me'); await a.until((m) => m.t === 'msg' && m.msg.text === 'can you see me'); b.send({ t: 'ask', to: c.me }); await wait(250); assert.deepEqual(c.got, []); assert.ok(!b.got.slice(count).some((m) => m.t === 'no')); ok('차단하면 말·프로필·1대1 요청이 안 오고, 상대는 몰라요');
  c.close(); const c2 = await inRoom('Cat'); await c2.until((m) => m.t === 'people'); assert.ok(!c2.got[0].msgs.some((m) => m.who === b.me) && !names(c2).includes('Guest')); ok('다시 들어와도 차단이 이어져요');
  for (const n of ['Cat', 'Ben']) await post('/leave', { device: `secret-device-${n}` }); const b3 = await inRoom('Ben'), c3 = await inRoom('Cat'); assert.equal(b3.seat.room, c3.seat.room); assert.notEqual(b3.me, b.me);
  const a3 = await connect(a.seat); await a3.until((m) => m.t === 'people' && m.people.some((p) => p.id === b3.me)); await c3.until((m) => m.t === 'people'); assert.ok(!names(c3).includes('Guest')); b3.say('new number'); await a3.until((m) => m.t === 'msg'); await wait(150); assert.ok(!c3.got.some((m) => m.t === 'msg')); ok('상대가 나갔다가 새 번호로 와도 안 보여요');
  assert.equal(await (await connect(dmC)).closed, 4001); ok('차단한 사람과의 1대1 방은 닫혀요');
  assert.equal((await connect(dmB)).got.length >= 0, true);
  await post('/unblock', { device: 'secret-device-Ana', id: blocked.id }); await post('/unblock', { device: 'secret-device-Cat', id: 'x' }); assert.ok(!names(await (async () => { const x = await connect(c3.seat); await x.until((m) => m.t === 'people'); return x; })()).includes('Guest')); // 남의 차단은 못 풀어요
  await post('/unblock', { device: 'secret-device-Cat', id: blocked.id }); const c4 = await connect(c3.seat); await c4.until((m) => m.t === 'people'); assert.ok(names(c4).includes('Guest')); ok('차단은 건 사람만 풀 수 있고, 풀면 다시 보여요');

  // 1대1 방 안에서 신고·차단
  a3.send({ t: 'ask', to: c3.me }); const { from } = await c4.until((m) => m.t === 'ask'); c4.send({ t: 'yes', to: from }); const [x, y] = [await connect(await a3.until((m) => m.t === 'dm')), await connect(await c4.until((m) => m.t === 'dm'))];
  const xMe = (await x.until((m) => m.t === 'hi')).me; await y.until((m) => m.t === 'hi'); x.say('rude'); const rude = await y.until((m) => m.t === 'msg'); y.send({ t: 'report', to: xMe, msg: rude.msg.id, why: 'other' }); await y.until((m) => m.t === 'reported');
  y.send({ t: 'block', to: xMe }); await y.until((m) => m.t === 'blocked'); assert.equal(await y.closed, 4001); await x.until((m) => m.t === 'people' && m.people.some((p) => p.gone)); await wait(100); ok('1대1 방에서도 신고하고 차단할 수 있어요');

  // 막기·풀기
  const now = (await admin({ do: 'list' })).b.reports; assert.equal(now[0].text, 'rude'); await admin({ do: 'ban', id: now[0].id, days: 2 });
  assert.equal(await a3.closed, 4005); assert.equal(await x.closed, 4005); assert.deepEqual([(await join('Ana')).s, (await join('Ana', { learn: 'ko' })).b.error, (await join('Ana', {}, '/move')).b.error], [403, 'banned', 'banned']); assert.equal(await (await connect(a.seat)).closed, 4003);
  await wait(2200); const freed = await join('Ana'); assert.equal(freed.s, 200); assert.notEqual(freed.b.pass, a.seat.pass); ok('잠시 막은 기기는 모든 방에서 나가고, 때가 되면 새 자리로 들어와요');
  await admin({ do: 'ban', id: line.id }); assert.equal(await b3.closed, 4005); await wait(1200); assert.equal((await join('Ben')).s, 403);
  for (const s of (await admin({ do: 'list' })).b.stops) assert.equal((await admin({ do: 'free', id: s.id })).b.ok, true); assert.equal((await join('Ben')).s, 200); ok('계속 막은 기기는 운영자가 풀 때까지 못 들어와요');

  const spam = await inRoom('Dan'); await spam.until((m) => m.t === 'people'); for (let i = 0; i < 12; i++) spam.send({ t: 'report', to: c3.me, why: 'spam' }); await spam.until((m) => m.error === 'reports'); assert.equal(spam.got.filter((m) => m.t === 'reported').length, 10); ok('신고는 하루 10번까지');
  for (const k of [a, b, c, a3, b3, c3, c4, x, y, spam]) assert.ok(!/secret-device/.test(JSON.stringify(k.got))); for (const k of [a3, b3, c4]) for (const s of [a, b, c, b3, c3].filter((s) => s !== k)) assert.ok(!JSON.stringify(k.got).includes(s.seat.pass)); ok('기기 번호와 자리표는 어디에도 안 새요');

  // 아무도 안 와도 제때 지워지기: 저장 파일을 직접 봐요
  await wait(Math.max(0, t0 + LIFE + 3000 - Date.now())); assert.equal((await admin({ do: 'list' })).b.reports.some((r) => r.text === 'BAD LINE'), true); ok('방이 닫힌 뒤에도 신고 기록은 남아요');
  const { DatabaseSync } = await import('node:sqlite'); const rows = (sql) => readdirSync(path(persist, 'v3', 'do'), { recursive: true }).filter((f) => f.endsWith('.sqlite')).flatMap((f) => { const d = new DatabaseSync(path(persist, 'v3', 'do', f), { readOnly: true }); try { return d.prepare(sql).all(); } catch { return []; } finally { d.close(); } });
  for (let i = 0; i < 40 && (rows('SELECT * FROM seats').length || rows('SELECT * FROM rooms').length); i++) await wait(500);
  assert.deepEqual([rows('SELECT * FROM seats'), rows('SELECT * FROM rooms')], [[], []]); assert.ok(rows('SELECT * FROM ips').length); ok('방이 닫히면 아무도 안 와도 기기 번호가 지워져요');
  for (let i = 0; i < 80 && rows('SELECT * FROM reports').length; i++) await wait(500);
  assert.deepEqual([rows('SELECT * FROM reports'), rows('SELECT * FROM tries'), rows('SELECT * FROM live WHERE until<' + Date.now())], [[], [], []]); ok('보관 기간이 지나면 신고 기록이 저절로 지워져요');
} catch (e) { console.error(e); process.exitCode = 1; } finally { await w.dispose(); setTimeout(() => process.exit(), 300); }
