// 로그인 시험: 가짜 구글로 진짜 서버를 끝까지 지나가 봐요. node test/login.mjs
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join as path } from 'node:path';
import { O, PIC, start, wait, ok } from './room-kit.mjs';

const KEY = 'test-only-key-0123456789';
const { w, base, raw, connect, login, back, fake, persist } = await start({ ADMIN_KEY: KEY });
const admin = async (body) => (await fetch(new URL('/admin', base), { method: 'POST', headers: { authorization: `Bearer ${KEY}` }, body: JSON.stringify(body) })).json();
const me = (key, more) => ({ key, name: 'Ana', bio: 'hello', pic: PIC, ...more });
const files = (d) => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(path(d, f.name)) : [path(d, f.name)]));
try {
  const first = await back('sub-ana-777');
  assert.match(first.to, /^http:\/\/test\.local\/app\/#login=[0-9a-f]{64}$/); assert.match(first.start.headers.get('set-cookie'), /HttpOnly; Secure; SameSite=Lax/); assert.match(fake.seen[0], /scope=openid&/); assert.doesNotMatch(fake.seen.join(), /email|profile/); ok('구글로 갔다가 앱으로 돌아와요. 이름과 이메일은 안 물어요');
  const ticket = first.to.split('=')[1];
  assert.equal((await raw('/session', { ticket, proof: 'f'.repeat(64) })).s, 401); assert.equal((await raw('/session', { ticket, proof: first.proof })).s, 401); ok('다른 앱이 표를 가져가면 못 쓰고, 표는 한 번만 써요');

  const get = (u, h) => fetch(u, { redirect: 'manual', headers: h });
  const c = 'a'.repeat(64);
  for (const b of ['https://evil.com/app/', 'javascript:alert(1)', `${O}.evil.com/`, '']) assert.equal((await get(new URL(`/auth/google?${new URLSearchParams({ back: b, c })}`, base))).status, 400);
  assert.equal((await get(new URL('/auth/other?back=x', base))).status, 404); ok('우리 사이트가 아닌 곳으로는 안 돌려보내요');
  const other = await back('x'), cookie = other.start.headers.get('set-cookie').split(';')[0];
  assert.equal((await get(other.callback)).status, 400); assert.equal((await get(other.callback.replace(/state=\w+/, `state=${c}`), { cookie })).status, 400); ok('로그인을 시작한 브라우저가 아니면 거절해요');
  assert.match((await get(other.callback.replace(/code=[\w-]+/, 'error=access_denied'), { cookie })).headers.get('location'), /#login=no$/); assert.match((await get(other.callback, { cookie })).headers.get('location'), /#login=fail$/); assert.match((await back('other-app')).to, /#login=fail$/); ok('취소·실패·남의 앱 표는 로그인되지 않아요');

  const a = await login('sub-ana-777'); assert.deepEqual([a.grown, a.me, a.dms, a.blocks], [false, null, [], []]); assert.ok(!('id' in a));
  for (const p of ['/join', '/move', '/leave', '/unblock', '/grown', '/logout', '/withdraw']) for (const key of [undefined, 'x', c]) assert.equal((await raw(p, { key, device: 'device-1234', name: 'x' })).s, 401);
  ok('로그인하지 않으면 아무것도 못 해요 (예전 기기 번호로도)');
  assert.deepEqual(await raw('/join', me(a.key)), { s: 403, b: { error: 'age' } }); await raw('/grown', { key: a.key }); const seat = (await raw('/join', me(a.key))).b; assert.ok(seat.room); ok('나이를 확인해야 들어가요');

  const k = await login('sub-kim'); assert.equal(k.grown, false); assert.equal(k.me, null); await raw('/grown', { key: k.key }); const kSeat = (await raw('/join', me(k.key, { name: 'Kim', bio: '', pic: '' }))).b; assert.equal(kSeat.room, seat.room); assert.notEqual(kSeat.pass, seat.pass); ok('다른 계정은 다른 사람으로 들어가요');
  const phone2 = await login('sub-ana-777'); assert.deepEqual([phone2.grown, phone2.me], [true, { name: 'Ana', bio: 'hello', pic: PIC }]); assert.deepEqual((await raw('/join', me(phone2.key))).b, seat); ok('다른 폰에서 로그인하면 별명과 방이 이어져요');

  // 1대1 방과 차단도 이어져요
  const [x, y] = [await connect(seat), await connect(kSeat)], xm = (await x.until((m) => m.t === 'hi')).me, ym = (await y.until((m) => m.t === 'hi')).me;
  x.send({ t: 'ask', to: ym }); await y.until((m) => m.t === 'ask'); y.send({ t: 'yes', to: xm }); const dm = await x.until((m) => m.t === 'dm'); await y.until((m) => m.t === 'dm'); await wait(200);
  const again = await login('sub-ana-777'); assert.equal(again.dms.length, 1); assert.deepEqual([again.dms[0].room, again.dms[0].pass, again.dms[0].name, again.dms[0].learn], [dm.room, dm.pass, 'Kim', 'en']); ok('1대1 대화가 다른 폰에서도 보여요');
  const z = await connect((await raw('/join', me((await login('sub-kim')).key, { name: 'Kim', bio: '', pic: '' }))).b); await z.until((m) => m.t === 'hi'); z.send({ t: 'block', to: xm }); const bl = await z.until((m) => m.t === 'blocked');
  assert.deepEqual((await login('sub-kim')).blocks, [{ id: bl.id, name: 'Ana' }]); assert.deepEqual(again.blocks, []); ok('차단한 사람도 이어지고, 차단당한 사람은 몰라요');

  await raw('/logout', { key: phone2.key }); assert.equal((await raw('/join', me(phone2.key))).s, 401); assert.equal((await raw('/join', me(a.key))).s, 200); ok('로그아웃하면 그 폰만 끊겨요');

  // 정지는 탈퇴해도 안 풀려요
  const w1 = await connect(seat); await w1.until((m) => m.t === 'hi'); const y2 = await connect(kSeat); await y2.until((m) => m.t === 'hi');
  y2.send({ t: 'report', to: xm, why: 'abuse' }); await y2.until((m) => m.t === 'reported'); const { reports } = await admin({ do: 'list' }); await admin({ do: 'ban', id: reports[0].id });
  assert.equal(await w1.closed, 4005); assert.deepEqual(await raw('/join', me(a.key)), { s: 403, b: { error: 'banned' } });
  assert.equal((await raw('/withdraw', { key: a.key })).s, 200); assert.equal((await raw('/join', me(again.key))).s, 401);
  const re = await login('sub-ana-777'); assert.deepEqual([re.grown, re.me, re.dms], [false, null, []]); await raw('/grown', { key: re.key }); assert.equal((await raw('/join', me(re.key))).b.error, 'banned'); ok('탈퇴하면 지워지고, 정지된 사람은 탈퇴했다 와도 막혀요');

  // 탈퇴하면 방에서도 사라져요
  const b = await login('bob'); await raw('/grown', { key: b.key }); const bs = await connect((await raw('/join', me(b.key, { name: 'Bobby' }))).b), bm = (await bs.until((m) => m.t === 'hi')).me; bs.say('bye now'); await y2.until((m) => m.t === 'msg'); y2.got.length = 0;
  await raw('/withdraw', { key: b.key }); assert.equal(await bs.closed, 4001); await wait(200); const gone = y2.got.filter((m) => m.t === 'people').pop().people.find((p) => p.id === bm); assert.deepEqual([gone.name, gone.gone, gone.bio], ['-', true, null]); ok('탈퇴하면 방에서 나가고 별명도 지워져요');

  const data = files(persist).map((f) => readFileSync(f, 'latin1')).join(''); assert.ok(!data.includes('sub-ana-777') && !data.includes(re.key)); ok('구글 회원 번호와 로그인 열쇠는 그대로 저장되지 않아요');
} finally { await w.dispose(); }

const off = await start({ GOOGLE_ID: '' });
try { const r = await fetch(new URL(`/auth/google?${new URLSearchParams({ back: `${O}/app/`, c: 'a'.repeat(64) })}`, off.base), { redirect: 'manual' }); assert.match(r.headers.get('location'), /#login=fail$/); ok('비밀값을 안 넣으면 로그인이 안 된다고 알려 줘요'); } finally { await off.w.dispose(); }
