// 그룹방 시험 도구: 진짜 서버를 빈 저장소로 켜고, 사람처럼 이어 봐요
import { unstable_startWorker } from 'wrangler';
import { WebSocket } from 'undici';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as path } from 'node:path';

export const O = 'http://test.local', wait = (ms) => new Promise((r) => setTimeout(r, ms)), ok = (t) => console.log('ok', t);
export const PIC = `data:image/jpeg;base64,/9j/${'A'.repeat(400)}`;
export async function start(vars) {
  const persist = mkdtempSync(path(tmpdir(), 'room-'));
  const w = await unstable_startWorker({ config: 'wrangler.room.toml', bindings: Object.fromEntries(Object.entries({ ALLOWED_ORIGINS: O, ...vars }).map(([k, v]) => [k, { type: 'plain_text', value: String(v) }])), dev: { server: { port: 0 }, inspector: false, logLevel: 'error', persist } });
  const base = String(await w.url);
  const post = async (p, body, origin = O) => { const r = await fetch(new URL(p, base), { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body) }); return { s: r.status, b: await r.json().catch(() => null) }; };
  const connect = async (seat, pass = seat.pass, after) => {
    const c = new WebSocket(`${base.replace('http', 'ws')}ws?room=${seat.room}`, { headers: { origin: O } }), got = [];
    c.addEventListener('message', (e) => got.push(JSON.parse(e.data)));
    const closed = new Promise((r) => c.addEventListener('close', (e) => r(e.code)));
    await new Promise((r, j) => { c.addEventListener('open', r); c.addEventListener('error', j); });
    if (pass) c.send(JSON.stringify({ t: 'hi', pass, after }));
    const until = async (f) => { for (let i = 0; i < 100; i++) { const x = got.find(f); if (x) return x; await wait(30); } throw new Error('안 왔어요: ' + JSON.stringify(got)); };
    return { got, closed, until, say: (text) => c.send(JSON.stringify({ t: 'say', text })), send: (o) => c.send(JSON.stringify(o)), close: () => c.close() };
  };
  return { w, base, post, connect, persist };
}
