import { DurableObject } from 'cloudflare:workers';
import { quit, type Me, type RoomEnv } from './room.ts';

// 구글 로그인. 이름과 이메일은 달라고 하지 않고, 구글이 주는 회원 번호도 되돌릴 수 없게 바꿔서만 남겨요.
// 순서: 앱 → /auth/google → 구글 → /auth/google/callback → 앱(#login=한 번짜리 표) → /session(표를 로그인 열쇠로 바꿔요)
const DAY = 864e5;
const KEEP = 365 * DAY; // 이만큼 안 쓰면 계정이 저절로 지워져요
const SESSION = 180 * DAY; // 이만큼 지나면 다시 로그인해요
export type Account = { id: string; grown: boolean };

const enc = new TextEncoder();
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
export const sha = async (v: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(v)));

const accounts = (env: RoomEnv) => env.ACCOUNTS.get(env.ACCOUNTS.idFromName('all'));
const COOKIE = '__Host-login'; // 로그인하는 10분 동안만: 시작한 브라우저와 돌아온 브라우저가 같은지 봐요
const setCookie = (v: string, age: number) => `${COOKIE}=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
const go = (to: string, cookie: string) => new Response(null, { status: 302, headers: { location: to, 'set-cookie': cookie, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });

/** 돌아갈 앱 주소. 우리 사이트가 아니면 null */
function home(back: string | null, env: RoomEnv) {
  try { const u = new URL(back ?? ''); return env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).includes(u.origin) ? u.origin + u.pathname : null; } catch { return null; }
}

/** 구글 회원 번호. 못 받으면 null */
async function member(code: string, redirect: string, env: RoomEnv): Promise<string | null> {
  const r = await fetch(env.LOGIN_TEST ? `${env.LOGIN_TEST}/token` : 'https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'authorization_code', client_id: env.GOOGLE_ID!, client_secret: env.GOOGLE_SECRET!, redirect_uri: redirect, code }), signal: AbortSignal.timeout(10000) });
  if (!r.ok) { console.error('login', r.status); return null; }
  const { id_token } = await r.json<{ id_token: string }>();
  // 구글에서 바로 받은 것이라 서명은 안 봐도 되고, 우리 앱 것인지와 기한만 봐요
  const c = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), (x) => x.charCodeAt(0)))) as { iss?: string; aud?: string; exp?: number; sub?: string };
  return /^(https:\/\/)?accounts\.google\.com$/.test(c.iss ?? '') && c.aud === env.GOOGLE_ID && (c.exp ?? 0) * 1000 > Date.now() && c.sub ? c.sub : null;
}

/** /auth/google?back=앱 주소&c=확인값, /auth/google/callback */
export async function auth(url: URL, req: Request, env: RoomEnv): Promise<Response> {
  if (req.method !== 'GET' || !['/auth/google', '/auth/google/callback'].includes(url.pathname)) return new Response('not found', { status: 404 });
  const redirect = `${url.origin}/auth/google/callback`;
  if (url.pathname !== '/auth/google/callback') {
    const to = home(url.searchParams.get('back'), env), c = url.searchParams.get('c') ?? '';
    if (!to || !/^[0-9a-f]{64}$/.test(c)) return new Response('bad request', { status: 400 });
    if (!env.GOOGLE_ID || !env.GOOGLE_SECRET) { console.error('login: GOOGLE_ID, GOOGLE_SECRET이 없어요'); return go(`${to}#login=fail`, setCookie('', 0)); }
    const state = random();
    return go(`${env.LOGIN_TEST ? `${env.LOGIN_TEST}/google` : 'https://accounts.google.com/o/oauth2/v2/auth'}?${new URLSearchParams({ client_id: env.GOOGLE_ID, redirect_uri: redirect, response_type: 'code', state, scope: 'openid' })}`, setCookie([state, c, encodeURIComponent(to)].join('.'), 600));
  }
  const [state, c, ...rest] = (req.headers.get('cookie') ?? '').split(/;\s*/).find((x) => x.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1).split('.') ?? [];
  let to: string | null = null;
  try { to = home(decodeURIComponent(rest.join('.')), env); } catch { /* 아래에서 거절 */ }
  if (!to || !state || url.searchParams.get('state') !== state) return new Response('로그인을 다시 시작해 주세요. Please start signing in again.', { status: 400, headers: { 'content-type': 'text/plain; charset=utf-8', 'set-cookie': setCookie('', 0) } });
  const code = url.searchParams.get('code'); // 취소하면 code 없이 돌아와요
  const sub = code ? await member(code, redirect, env).catch((e) => { console.error('login', String(e)); return null; }) : null;
  return go(`${to}#login=${sub ? await accounts(env).ticket(sub, c) : code ? 'fail' : 'no'}`, setCookie('', 0));
}

/** 계정과 로그인 (모든 언어에 하나). 계정 번호가 방과 안전 창구에서 '기기 번호' 자리에 들어가서, 정지와 차단이 계정을 따라가요 */
export class Accounts extends DurableObject<RoomEnv> {
  private sql = this.ctx.storage.sql;
  constructor(ctx: DurableObjectState, env: RoomEnv) {
    super(ctx, env);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS salt(v TEXT);
      CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, grown INTEGER DEFAULT 0, name TEXT DEFAULT '', bio TEXT DEFAULT '', pic TEXT DEFAULT '', until INTEGER);
      CREATE TABLE IF NOT EXISTS sessions(key TEXT PRIMARY KEY, user TEXT, until INTEGER);
      CREATE TABLE IF NOT EXISTS tickets(key TEXT PRIMARY KEY, user TEXT, c TEXT, until INTEGER);
      CREATE INDEX IF NOT EXISTS session_user ON sessions(user);`);
    if (!this.sql.exec('SELECT 1 FROM salt').toArray().length) this.sql.exec('INSERT INTO salt VALUES(?)', random());
  }
  private year = () => Number(this.env.YEAR_MS) || KEEP;
  private async tidy() {
    const now = Date.now(), T = ['sessions', 'tickets'];
    for (const t of T) this.sql.exec(`DELETE FROM ${t} WHERE until<=?`, now);
    const { next } = this.sql.exec<{ next: number | null }>(`SELECT MIN(u) next FROM (${['users', ...T].map((t) => `SELECT MIN(until) u FROM ${t}`).join(' UNION ALL ')})`).one();
    if (next) await this.ctx.storage.setAlarm(next);
  }
  /** 1년 동안 안 쓴 계정은 방에 남은 말까지 지워요 */
  async alarm() {
    for (const { id } of this.sql.exec<{ id: string }>('SELECT id FROM users WHERE until<=?', Date.now()).toArray()) { await quit(this.env, id); this.forget(id); }
    await this.tidy();
  }

  /** 로그인이 끝난 사람에게 2분짜리 한 번 쓰는 표. c: 로그인을 시작한 앱만 아는 값의 해시 */
  async ticket(sub: string, c: string) {
    const { v } = this.sql.exec<{ v: string }>('SELECT v FROM salt').one();
    const key = await crypto.subtle.importKey('raw', enc.encode(v), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const user = hex(await crypto.subtle.sign('HMAC', key, enc.encode(sub))).slice(0, 40); // 탈퇴했다 와도 같은 번호라 정지가 풀리지 않아요
    const t = random();
    this.sql.exec('INSERT INTO tickets VALUES(?,?,?,?)', await sha(t), user, c, Date.now() + 12e4);
    await this.tidy();
    return t;
  }
  /** 표를 로그인 열쇠로. 표는 맞든 틀리든 한 번에 없어져요 */
  async open(ticket: string, proof: string) {
    const t = this.sql.exec<{ user: string; c: string }>('DELETE FROM tickets WHERE key=? AND until>? RETURNING user,c', await sha(ticket), Date.now()).toArray()[0];
    if (!t || t.c !== await sha(proof)) return null;
    const key = random(), now = Date.now();
    this.sql.exec('INSERT INTO sessions VALUES(?,?,?)', await sha(key), t.user, now + SESSION);
    const u = this.sql.exec<Me & { grown: number }>('INSERT INTO users(id,until) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET until=excluded.until RETURNING grown,name,bio,pic', t.user, now + this.year()).one();
    await this.tidy();
    return { key, id: t.user, grown: !!u.grown, me: u.name ? { name: u.name, bio: u.bio, pic: u.pic } : null };
  }
  /** 로그인 열쇠의 주인. 없거나 기한이 지났으면 null */
  async who(key: string): Promise<Account | null> {
    const u = this.sql.exec<{ id: string; grown: number }>('SELECT u.id,u.grown FROM sessions s JOIN users u ON u.id=s.user WHERE s.key=? AND s.until>?', await sha(key), Date.now()).toArray()[0];
    return u ? { id: u.id, grown: !!u.grown } : null;
  }
  grow(id: string) { this.sql.exec('UPDATE users SET grown=1 WHERE id=?', id); }
  /** 프로필을 다른 폰에서도 쓰게 남겨요 */
  keep(id: string, me: Me) { this.sql.exec('UPDATE users SET name=?,bio=?,pic=?,until=? WHERE id=?', me.name, me.bio, me.pic, Date.now() + this.year(), id); }
  async out(key: string) { this.sql.exec('DELETE FROM sessions WHERE key=?', await sha(key)); }
  forget(id: string) { for (const q of ['DELETE FROM sessions WHERE user=?', 'DELETE FROM tickets WHERE user=?', 'DELETE FROM users WHERE id=?']) this.sql.exec(q, id); }
}
