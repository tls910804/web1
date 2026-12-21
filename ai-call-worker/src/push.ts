// 알림 서버: 앱을 닫아 두어도 아침 8시·저녁 8시에 알림을 보내요 (웹 푸시).
// 내용 없는 푸시만 보내고, 글은 휴대폰의 서비스 워커(public/sw.js)가 저장해 둔 것으로 띄워요 → 암호화가 필요 없어요.

export interface PushEnv {
  SUBS: KVNamespace;
  ALLOWED_ORIGINS: string; // 쉼표로 구분
  VAPID_PUBLIC: string; // 앱의 VITE_PUSH_KEY와 같은 값 (base64url, 65바이트)
  VAPID_PRIVATE: string; // wrangler secret put VAPID_PRIVATE -c wrangler.push.toml (base64url, 32바이트)
}

/** KV 메타데이터에 넣어 list 한 번으로 다 읽어요 (값을 따로 읽지 않게). 1024바이트 안이어야 해요 */
export interface Sub { url: string; tz: string; m: boolean; e: boolean; due: number }

const b64u = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const keyOf = async (url: string) => b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(url)));

/** 푸시 서비스 주소만 받아요 (아무 주소로나 요청을 보내게 되지 않도록) */
export const PUSH_HOSTS = /^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)\//;

export function invalidSub(b: unknown): string | null {
  const o = b as Partial<Sub> | null;
  if (!o || typeof o !== 'object') return 'body';
  if (typeof o.url !== 'string' || o.url.length > 600 || !PUSH_HOSTS.test(o.url)) return 'url';
  if (typeof o.tz !== 'string' || o.tz.length > 64) return 'tz';
  try { new Intl.DateTimeFormat('en', { timeZone: o.tz }); } catch { return 'tz'; }
  if (typeof o.m !== 'boolean' || typeof o.e !== 'boolean') return 'flags';
  if (typeof o.due !== 'number' || !Number.isFinite(o.due)) return 'due';
  return null;
}

/** 그 사람이 사는 곳의 지금 시각(0~23) */
export const localHour = (tz: string, now: Date) => Number(new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hourCycle: 'h23' }).format(now));

/** 이번 정각에 알림을 보낼지: 아침은 늘, 저녁은 복습할 문장이 있을 때만 */
export const shouldSend = (s: Sub, now: Date) => {
  const h = localHour(s.tz, now);
  return (s.m && h === 8) || (s.e && h === 20 && s.due > 0 && s.due <= now.getTime());
};

/** VAPID 서명(ES256 JWT). 푸시 서비스가 우리 서버가 보낸 것인지 확인해요 */
export async function vapidAuth(endpoint: string, pub: string, priv: string, now = Date.now()) {
  const p = unb64u(pub);
  const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: b64u(p.slice(1, 33)), y: b64u(p.slice(33, 65)), d: priv, ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const enc = (o: object) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const body = `${enc({ typ: 'JWT', alg: 'ES256' })}.${enc({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: 'https://langshorts.com' })}`;
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(body));
  return `vapid t=${body}.${b64u(sig)}, k=${pub}`;
}

const json = (data: unknown, status: number, origin: string) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'access-control-allow-origin': origin, vary: 'origin' } });

export default {
  async fetch(req: Request, env: PushEnv): Promise<Response> {
    const origin = req.headers.get('origin') || '';
    if (!env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).includes(origin)) return new Response('forbidden', { status: 403 });
    if (req.method === 'OPTIONS') return new Response(null, { headers: { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' } });
    const path = new URL(req.url).pathname;
    const body = (await req.json().catch(() => null)) as Sub | null;
    if (req.method !== 'POST' || !body) return json({ error: 'not_found' }, 404, origin);
    if (path === '/unsub') {
      if (typeof body.url !== 'string' || !PUSH_HOSTS.test(body.url)) return json({ error: 'bad_request' }, 400, origin);
      await env.SUBS.delete(await keyOf(body.url));
      return json({ ok: true }, 200, origin);
    }
    if (path !== '/sub') return json({ error: 'not_found' }, 404, origin);
    const bad = invalidSub(body);
    if (bad) return json({ error: 'bad_request', field: bad }, 400, origin);
    const s: Sub = { url: body.url, tz: body.tz, m: body.m, e: body.e, due: body.due };
    const k = await keyOf(s.url);
    if (!s.m && !s.e) await env.SUBS.delete(k);
    // 두 달 동안 앱을 안 열면 지워져요 (앱을 열 때마다 다시 보내요)
    else await env.SUBS.put(k, '', { metadata: s, expirationTtl: 60 * 24 * 3600 });
    return json({ ok: true }, 200, origin);
  },

  // 매시 정각(wrangler.push.toml의 crons). 시간대가 사람마다 달라서 한 시간마다 돌아요
  async scheduled(_e: ScheduledController, env: PushEnv): Promise<void> {
    const now = new Date();
    let cursor: string | undefined;
    // shortcut: 한 번에 다 돌아요. 구독이 수만 명이 되면 Queues로 나눠 보내요
    do {
      const page: KVNamespaceListResult<Sub> = await env.SUBS.list<Sub>({ cursor });
      await Promise.all(page.keys.filter((k) => k.metadata && shouldSend(k.metadata, now)).map(async (k) => {
        const s = k.metadata!;
        const r = await fetch(s.url, { method: 'POST', headers: { authorization: await vapidAuth(s.url, env.VAPID_PUBLIC, env.VAPID_PRIVATE), ttl: '3600', urgency: 'normal', 'content-length': '0' } }).catch(() => null);
        if (r && (r.status === 404 || r.status === 410)) await env.SUBS.delete(k.name); // 알림을 끈 휴대폰
        else if (r && !r.ok) console.log('push', r.status, new URL(s.url).host);
      }));
      cursor = page.list_complete ? undefined : page.cursor;
    } while (cursor);
  },
};
