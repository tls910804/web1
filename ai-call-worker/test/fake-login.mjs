// 가짜 구글 (시험용). 진짜 구글에는 아무것도 안 보내요. 5176에서 눌러 볼 때: node test/fake-login.mjs → 8791
import http from 'node:http';
import { createHash, randomBytes, randomUUID } from 'node:crypto';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
/** 앱이 하는 그대로 로그인하고 돌아온 데까지. to: 앱으로 돌아온 주소 */
export async function goThrough(base, origin, as) {
  const proof = randomBytes(32).toString('hex'), get = (u, h) => fetch(u, { redirect: 'manual', headers: h });
  const start = await get(new URL(`/auth/google?${new URLSearchParams({ back: `${origin}/app/`, c: createHash('sha256').update(proof).digest('hex') })}`, base));
  const callback = (await get(`${start.headers.get('location')}&as=${encodeURIComponent(as)}`)).headers.get('location');
  const end = await get(callback, { cookie: start.headers.get('set-cookie').split(';')[0] });
  return { proof, callback, start, end, to: end.headers.get('location') };
}
export async function fakeLogin(port = 0) {
  const codes = new Map(), seen = [];
  const s = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x'), send = (o, c = 200) => { res.writeHead(c, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (u.pathname === '/google') { // 로그인 화면: ?as=가 있으면 바로, 없으면 고르는 화면
      seen.push(u.search);
      const to = (as) => { const c = randomUUID(); codes.set(c, { as, aud: u.searchParams.get('client_id'), redirect: u.searchParams.get('redirect_uri') }); return `${u.searchParams.get('redirect_uri')}?${new URLSearchParams({ code: c, state: u.searchParams.get('state') })}`; };
      if (u.searchParams.has('as')) { res.writeHead(302, { location: to(u.searchParams.get('as')) }); return res.end(); }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      return res.end(`<meta name="viewport" content="width=device-width"><body style="font:18px system-ui;padding:24px"><h1>가짜 구글 (시험용)</h1><p><a id="a" href="${to('1001')}">시험 계정 A로 계속</a></p><p><a id="b" href="${to('1002')}">시험 계정 B로 계속</a></p><p><a id="no" href="${u.searchParams.get('redirect_uri')}?${new URLSearchParams({ error: 'access_denied', state: u.searchParams.get('state') })}">취소</a></p>`);
    }
    if (u.pathname === '/token') {
      let raw = ''; for await (const x of req) raw += x;
      const b = new URLSearchParams(raw), c = codes.get(b.get('code')); codes.delete(b.get('code'));
      if (!c || b.get('redirect_uri') !== c.redirect || b.get('client_id') !== c.aud || b.get('client_secret') !== 'test-secret') return send({ error: 'invalid_grant' }, 400);
      return send({ id_token: `${b64({ alg: 'none' })}.${b64({ iss: 'https://accounts.google.com', aud: c.as === 'other-app' ? 'x' : c.aud, exp: Date.now() / 1000 + 60, sub: c.as })}.x` });
    }
    if (u.pathname === '/key') { // test/room.html에서 쓰는 지름길: 로그인하고 나이까지 확인한 열쇠
      const base = u.searchParams.get('room'), origin = req.headers.origin, ask = (p, b) => fetch(new URL(p, base), { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(b) }).then((r) => r.json());
      res.setHeader('access-control-allow-origin', '*');
      const { to, proof } = await goThrough(base, origin, u.searchParams.get('as')), { key } = await ask('/session', { ticket: to.split('=')[1], proof });
      await ask('/grown', { key });
      return send({ key });
    }
    send({}, 404);
  });
  await new Promise((r) => s.listen(port, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${s.address().port}`, seen, close: () => { s.closeAllConnections(); s.close(); } };
}
if (process.argv[1]?.endsWith('fake-login.mjs')) console.log('가짜 로그인', (await fakeLogin(8791)).url);
