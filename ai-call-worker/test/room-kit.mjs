// 그룹방 시험 도구: 진짜 서버를 빈 저장소로 켜고, 사람처럼 이어 봐요
import { unstable_startWorker } from 'wrangler';
import { WebSocket } from 'undici';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as path } from 'node:path';
import { fakeLogin, goThrough } from './fake-login.mjs';

export const O = 'http://test.local', wait = (ms) => new Promise((r) => setTimeout(r, ms)), ok = (t) => console.log('ok', t);
export const PIC = `data:image/jpeg;base64,/9j/${'A'.repeat(400)}`;
export async function start(vars) {
  const fake = await fakeLogin();
  const persist = mkdtempSync(path(tmpdir(), 'room-'));
  const w = await unstable_startWorker({ config: 'wrangler.room.toml', bindings: Object.fromEntries(Object.entries({ ALLOWED_ORIGINS: O, LOGIN_TEST: fake.url, GOOGLE_ID: 'g-app', GOOGLE_SECRET: 'test-secret', ...vars }).map(([k, v]) => [k, { type: 'plain_text', value: String(v) }])), dev: { server: { port: 0 }, inspector: false, logLevel: 'error', persist } });
  const base = String(await w.url);
  const back = (as) => goThrough(base, O, as);
  const login = async (as) => { const { proof, to } = await back(as); return (await raw('/session', { ticket: to.split('#login=')[1], proof })).b; };
  // 시험에서 device라고 쓰면 그 이름의 사람으로 로그인해서 열쇠를 대신 보내요
  const keys = new Map(), keyOf = (d) => { if (!keys.has(d)) keys.set(d, login(d).then(async ({ key }) => { await raw('/grown', { key }); return key; })); return keys.get(d); };
  const post = async (p, { device, ...body }, origin = O) => raw(p, device ? { ...body, key: await keyOf(device) } : body, origin);
  const raw = async (p, body, origin = O) => { const r = await fetch(new URL(p, base), { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body) }); return { s: r.status, b: await r.json().catch(() => null) }; };
  const connect = async (seat, pass = seat.pass, after) => {
    const c = new WebSocket(`${base.replace('http', 'ws')}ws?room=${seat.room}`, { headers: { origin: O } }), got = [];
    c.addEventListener('message', (e) => got.push(JSON.parse(e.data)));
    const closed = new Promise((r) => c.addEventListener('close', (e) => r(e.code)));
    await new Promise((r, j) => { c.addEventListener('open', r); c.addEventListener('error', j); });
    if (pass) c.send(JSON.stringify({ t: 'hi', pass, after }));
    const until = async (f) => { for (let i = 0; i < 100; i++) { const x = got.find(f); if (x) return x; await wait(30); } throw new Error('안 왔어요: ' + JSON.stringify(got)); };
    return { got, closed, until, say: (text) => c.send(JSON.stringify({ t: 'say', text })), send: (o) => c.send(JSON.stringify(o)), close: () => c.close() };
  };
  return { w: { dispose: async () => { await w.dispose(); fake.close(); } }, base, post, raw, connect, persist, login, back, keyOf, fake };
}
