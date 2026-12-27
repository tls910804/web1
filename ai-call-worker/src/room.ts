import { DurableObject } from 'cloudflare:workers';
import { adminPage } from './admin.ts';
import { Desk, SAFE, WHYS } from './desk.ts';
import { bad } from './filter.ts';
import { Accounts, auth } from './login.ts';
export { Accounts, Desk };

// 그룹방: 빈자리가 있는 방에 무작위로 들어가요. 한 방에 최대 6명이고, 닫히지 않아서 대화가 계속 남아요 (1대1 방만 dmDays 뒤에 닫혀요).
// Lobby = 자리 배정(배우는 언어마다 하나), Room = 방 하나하나(메시지 보관·전달)
export const ROOM = {
  seats: 6,
  idleMs: 30 * 6e4, // 이 안에 소식이 있었으면 지금 있는 사람으로 봐요 (앱은 방을 보는 동안 10분마다 알려요)
  keepMs: 7 * 864e5, // 이만큼 소식이 없는 사람의 자리는 방이 찼을 때 새 사람이 써요
  freeMoves: 1, // 하루에 무료로 다른 방으로 옮길 수 있는 횟수
  perIpPerDay: 100, // 같은 인터넷 주소에서 하루에 새 방에 들어가거나 방을 바꿀 수 있는 횟수
  maxBio: 40, // 자기소개 글자 수
  maxPic: 30000, // 프로필 사진(data: 주소) 글자 수. 앱이 192px로 줄여서 보내요
  maxChars: 300,
  perMinute: 20, // 한 사람이 1분에 보낼 수 있는 메시지
  dmDays: 7, // 1대1 방이 열려 있는 날
};
const FOREVER = Date.UTC(2200, 0); // 그룹방의 닫히는 때: 사실상 안 닫혀요. 더 크면 알람 시각이 넘쳐요
// 배우는 언어(허용 목록)와 그 언어로 쓴 오늘의 질문
const QUESTIONS: Record<string, string[]> = {
  en: ['What did you eat today?', "What's your weekend plan?", 'What made you smile today?', 'Coffee or tea? Why?', 'What are you watching these days?', 'Where do you want to travel next?', 'What song do you play on repeat?'],
  ko: ['오늘 뭐 먹었어요?', '주말에 뭐 할 거예요?', '오늘 웃은 일 있었어요?', '커피파예요, 차파예요? 왜요?', '요즘 뭐 봐요?', '다음엔 어디로 여행 가고 싶어요?', '요즘 계속 듣는 노래 있어요?'],
  ja: ['今日、何食べました？', '週末は何する予定ですか？', '今日、思わず笑ったことは？', 'コーヒー派？それともお茶派？', '最近、何見てますか？', '次はどこに旅行したいですか？', '最近ずっと聴いてる曲は？'],
  zh: ['今天吃了什么？', '周末打算干什么？', '今天有什么开心的事？', '你爱喝咖啡还是茶？为什么？', '最近在追什么剧？', '下次想去哪儿旅行？', '最近单曲循环的是哪首歌？'],
  es: ['¿Qué comiste hoy?', '¿Qué planes tienes para el finde?', '¿Qué te hizo sonreír hoy?', '¿Café o té? ¿Por qué?', '¿Qué estás viendo últimamente?', '¿A dónde te gustaría viajar ahora?', '¿Qué canción no dejas de escuchar?'],
  id: ['Hari ini makan apa?', 'Akhir pekan ini mau ngapain?', 'Apa yang bikin kamu senyum hari ini?', 'Tim kopi atau tim teh? Kenapa?', 'Lagi nonton apa akhir-akhir ini?', 'Habis ini pengin liburan ke mana?', 'Lagu apa yang lagi sering kamu putar?'],
  vi: ['Hôm nay bạn ăn gì?', 'Cuối tuần này bạn định làm gì?', 'Hôm nay có gì làm bạn cười không?', 'Bạn thích cà phê hay trà? Vì sao?', 'Dạo này bạn đang xem gì?', 'Bạn muốn đi du lịch ở đâu tiếp theo?', 'Dạo này bạn hay nghe bài nào?'],
};

export interface RoomEnv {
  LOBBY: DurableObjectNamespace<Lobby>;
  ROOM: DurableObjectNamespace<Room>;
  DESK: DurableObjectNamespace<Desk>;
  ACCOUNTS: DurableObjectNamespace<Accounts>;
  GOOGLE_ID?: string; GOOGLE_SECRET?: string; // 구글 로그인 앱의 번호와 비밀값(wrangler secret). 없으면 로그인이 안 돼요
  LOGIN_TEST?: string; // 시험할 때만: 구글 대신 쓸 가짜 서버 주소
  ADMIN_KEY?: string; // 운영자 비밀값(wrangler secret). 없으면 운영자 기능은 전부 거절해요
  ALLOWED_ORIGINS: string;
  IDLE_MS?: string; KEEP_MS?: string; YEAR_MS?: string; // 시험할 때만: 지금 있는 걸로 보는 시간, 자리를 맡아 두는 시간, 안 쓴 계정을 지우는 시간
  DAY_MS?: string; // 시험할 때만: 신고·차단·막기의 하루
}
type Seat = { room: string; pass: string; until: number; question: string };
type Open = { id: string; until: number; question: string; n: number };
export type Me = { name: string; bio: string; pic: string };
export type Msg = { id: number; who: number; text: string; at: number };

const PLAIN: Me = { name: 'Guest', bio: '', pic: '' }; // 운영자가 프로필을 지운 사람

const json = (data: unknown, status: number, origin: string) =>
  Response.json(data, { status, headers: { 'access-control-allow-origin': origin, vary: 'origin' } });
const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\p{C}\s]+/gu, ' ').trim() : '').slice(0, max);
const today = (learn: string) => QUESTIONS[learn][Math.floor(Date.now() / 864e5) % QUESTIONS[learn].length];
/** 사진은 앱이 줄여 만든 JPEG만 받아요. 아니면 사진 없이 */
const picture = (v: unknown) => (typeof v === 'string' && v.length <= ROOM.maxPic && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(v) ? v : '');
/**
 * 그 방의 언어가 아닌 글자인지. 그러면 앱이 그 언어로 바꿔서 다시 보내요.
 * 라틴 문자 언어(en·es·id·vi)끼리는 가리지 않아요. 한국어·일본어·중국어 방에서는 라틴 낱말만 두 개 넘게 쓴 말도 막아요 (OK, BTS 같은 한 낱말은 괜찮아요)
 */
const wrongScript = (t: string, learn: string) => {
  const hangul = /\p{Script=Hangul}/u.test(t), kana = /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(t), han = /\p{Script=Han}/u.test(t);
  const latin = (t.match(/[\p{Script=Latin}'’]+/gu) ?? []).length > 1;
  if (learn === 'ko') return kana || han || (latin && !hangul);
  if (learn === 'ja') return hangul || (!kana && /[你您她们們这這吗嗎么麼呢吧说說谢很]|今天/.test(t)) || (latin && !kana && !han); // 가나 없이 중국어에만 흔한 글자가 있으면 중국어예요
  if (learn === 'zh') return hangul || kana || (latin && !han);
  return hangul || kana || han;
};

const desk = (env: RoomEnv) => env.DESK.get(env.DESK.idFromName('all'));
/** 이 계정을 모든 방에서 내보내고 쓴 말도 지워요 (탈퇴했거나 1년 동안 안 썼을 때) */
export async function quit(env: RoomEnv, id: string) {
  for (const l of Object.keys(QUESTIONS)) await env.LOBBY.get(env.LOBBY.idFromName(l)).leave(id);
  await desk(env).forget(id);
}

/** 운영자: GET은 화면, POST는 일. 비밀값이 없거나 너무 짧으면 아무것도 안 열려요 */
async function admin(req: Request, env: RoomEnv): Promise<Response> {
  const no = (status: number) => Response.json({ error: status === 403 ? 'forbidden' : 'bad_request' }, { status });
  if (!env.ADMIN_KEY || env.ADMIN_KEY.length < 16) return no(403);
  if (req.method === 'GET') {
    const nonce = crypto.randomUUID();
    return new Response(adminPage(nonce), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'content-security-policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; img-src data:; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'` } });
  }
  const hash = (v: string) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)); // 길이가 같아야 견줄 수 있어요
  const [a, b] = await Promise.all([hash(req.headers.get('authorization') ?? ''), hash(`Bearer ${env.ADMIN_KEY}`)]);
  if (req.method !== 'POST' || !(crypto.subtle as unknown as { timingSafeEqual(a: ArrayBuffer, b: ArrayBuffer): boolean }).timingSafeEqual(a, b)) return no(403);
  const body = await req.json<Record<string, unknown> | null>().catch(() => null);
  const got = body && typeof body === 'object' ? await desk(env).admin(body) : null;
  return got ? Response.json(got, { headers: { 'cache-control': 'no-store' } }) : no(400);
}

export default {
  async fetch(req: Request, env: RoomEnv): Promise<Response> {
    if (new URL(req.url).pathname === '/admin') return admin(req, env);
    if (new URL(req.url).pathname.startsWith('/auth/')) return auth(new URL(req.url), req, env);
    const origin = req.headers.get('origin') || '';
    if (!env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).includes(origin)) return new Response('forbidden', { status: 403 });
    if (req.method === 'OPTIONS') return new Response(null, { headers: { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' } });
    const url = new URL(req.url);

    if (url.pathname === '/ws' && req.headers.get('upgrade') === 'websocket') {
      const id = url.searchParams.get('room') || '';
      if (!/^[0-9a-f]{64}$/.test(id)) return new Response('bad room', { status: 400 });
      let stub;
      try { stub = env.ROOM.get(env.ROOM.idFromString(id)); } catch { return new Response('bad room', { status: 400 }); }
      return stub.fetch(req);
    }
    if (req.method !== 'POST' || !['/join', '/move', '/leave', '/unblock', '/session', '/grown', '/logout', '/withdraw'].includes(url.pathname)) return json({ error: 'not_found' }, 404, origin);
    const raw = await req.text();
    if (raw.length > ROOM.maxPic + 2000) return json({ error: 'bad_request', field: 'size' }, 413, origin);
    let b: { key?: unknown; ticket?: unknown; proof?: unknown; name?: unknown; bio?: unknown; pic?: unknown; learn?: unknown; id?: unknown } | null = null;
    try { b = JSON.parse(raw); } catch { /* 아래에서 거절 */ }
    const str = (v: unknown) => (typeof v === 'string' && /^[0-9a-f]{64}$/.test(v) ? v : '');
    const people = env.ACCOUNTS.get(env.ACCOUNTS.idFromName('all'));
    if (url.pathname === '/session') { // 로그인 표를 열쇠로. 다른 폰에서 하던 1대1 대화와 차단한 사람도 같이 줘요
      const got = await people.open(str(b?.ticket), str(b?.proof));
      if (!got) return json({ error: 'login' }, 401, origin);
      const { id, ...mine } = got;
      return json({ ...mine, ...(await desk(env).mine(id)) }, 200, origin);
    }
    const user = str(b?.key) && (await people.who(str(b?.key)));
    if (!user) return json({ error: 'login' }, 401, origin);
    const device = user.id; // 계정 번호. 방과 안전 창구는 이걸 기기 번호처럼 써요
    if (url.pathname === '/logout') { await people.out(str(b?.key)); return json({ ok: true }, 200, origin); }
    if (url.pathname === '/grown') { await people.grow(device); return json({ ok: true }, 200, origin); }
    if (url.pathname === '/withdraw') {
      await quit(env, device);
      await people.forget(device); // 맨 나중에: 앞에서 실패하면 다시 할 수 있게
      return json({ ok: true }, 200, origin);
    }
    let me: Me = { name: clean(b?.name, 12), bio: clean(b?.bio, ROOM.maxBio), pic: picture(b?.pic) };
    if (url.pathname === '/unblock') { if (typeof b?.id === 'string') await desk(env).unblock(device, b.id); return json({ ok: true }, 200, origin); }
    const learn = b?.learn ?? 'en'; // 언어를 안 보내는 예전 앱은 영어 방
    if (typeof learn !== 'string' || !Object.hasOwn(QUESTIONS, learn)) return json({ error: 'bad_request', field: 'learn' }, 400, origin);
    const lobby = env.LOBBY.get(env.LOBBY.idFromName(learn)); // 자리와 하루 횟수도 언어마다 따로 세요
    if (url.pathname === '/leave') { await lobby.leave(device); return json({ ok: true }, 200, origin); }
    if (!me.name) return json({ error: 'bad_request', field: 'name' }, 400, origin);
    if (!user.grown) return json({ error: 'age' }, 403, origin);
    const { ban, plain } = await desk(env).state(device);
    if (ban) return json({ error: 'banned' }, 403, origin);
    if (plain) me = PLAIN;
    for (const field of ['name', 'bio'] as const) { const why = bad(me[field]); if (why) return json({ error: why, field }, 422, origin); }
    await people.keep(device, me);
    const ip = req.headers.get('cf-connecting-ip') || 'none';
    const seat = url.pathname === '/move' ? await lobby.move(device, me, ip, learn) : await lobby.join(device, me, ip, learn);
    return typeof seat === 'string' ? json({ error: seat }, { limit: 429, pay: 402, none: 409 }[seat], origin) : json(seat, 200, origin);
  },
};

export class Lobby extends DurableObject<RoomEnv> {
  private sql = this.ctx.storage.sql;
  constructor(ctx: DurableObjectState, env: RoomEnv) {
    super(ctx, env);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS rooms(id TEXT PRIMARY KEY, until INTEGER, question TEXT);
      CREATE TABLE IF NOT EXISTS seats(device TEXT PRIMARY KEY, room TEXT, pass TEXT, at INTEGER);
      CREATE INDEX IF NOT EXISTS seat_room ON seats(room);
      CREATE TABLE IF NOT EXISTS ips(ip TEXT PRIMARY KEY, day INTEGER, n INTEGER);`);
  }

  private mine = (device: string) => this.sql.exec<Seat>('SELECT s.room, s.pass, r.until, r.question FROM seats s JOIN rooms r ON r.id=s.room WHERE s.device=? AND r.until>?', device, Date.now()).toArray()[0];
  private idle = () => Date.now() - (Number(this.env.IDLE_MS) || ROOM.idleMs);
  private kept = () => Date.now() - (Number(this.env.KEEP_MS) || ROOM.keepMs);
  /** 들어갈 방을 무작위로 골라요. 지금 사람이 있는 방 먼저. but: 이 방 말고, 사람이 있는 방만 */
  private pick = (but = '') => this.sql.exec<Open>('SELECT * FROM (SELECT r.*, (SELECT COUNT(*) FROM seats WHERE room=r.id AND at>?) n, (SELECT COUNT(*) FROM seats WHERE room=r.id AND at>?) here FROM rooms r WHERE until>? AND id<>?) WHERE n<? AND here>=? ORDER BY here>0 DESC, RANDOM() LIMIT 1',
    this.kept(), this.idle(), Date.now(), but, ROOM.seats, but ? 1 : 0).toArray()[0] as Open | undefined;
  /** 하루 횟수를 세요 (같은 인터넷 주소에서 새 자리를 잡은 수, 한 사람이 방을 옮긴 수). 넘었으면 false */
  private allow(ip: string, max = ROOM.perIpPerDay) {
    const n = this.sql.exec<{ n: number }>('SELECT n FROM ips WHERE ip=?', ip).toArray()[0]?.n ?? 0;
    if (n >= max) return false;
    this.sql.exec('INSERT INTO ips VALUES(?,?,1) ON CONFLICT(ip) DO UPDATE SET n=n+1', ip, Math.floor(Date.now() / 864e5));
    return true;
  }
  private room = (id: string) => this.env.ROOM.get(this.env.ROOM.idFromString(id));
  /** 자리를 잡아요. 여섯 자리가 찼으면 가장 오래 소식이 없는 사람 자리를 비워서 늘 6명까지만 있어요. 돌려주는 건 비운 자리표 */
  private sit(device: string, r: Omit<Open, 'n'>): { seat: Seat; out: string[] } {
    const out = this.sql.exec<{ pass: string }>('DELETE FROM seats WHERE device IN (SELECT device FROM seats WHERE room=? AND at<=? ORDER BY at LIMIT MAX(0,(SELECT COUNT(*) FROM seats WHERE room=?)-?)) RETURNING pass', r.id, this.kept(), r.id, ROOM.seats - 1).toArray().map((x) => x.pass);
    const seat = { room: r.id, pass: crypto.randomUUID(), until: r.until, question: r.question };
    this.sql.exec('INSERT INTO seats VALUES(?,?,?,?)', device, seat.room, seat.pass, Date.now());
    return { seat, out };
  }

  /** 닫힌 방(예전에 하루짜리로 만든 방)의 자리와 어제 횟수를 지우고, 다음에 지울 때를 맞춰 둬요 (아무도 안 와도 지워지게) */
  private async tidy() {
    const now = Date.now(), day = Math.floor(now / 864e5);
    this.sql.exec('DELETE FROM seats WHERE room IN (SELECT id FROM rooms WHERE until<=?)', now);
    this.sql.exec('DELETE FROM rooms WHERE until<=?', now);
    this.sql.exec('DELETE FROM ips WHERE day<?', day);
    const { next } = this.sql.exec<{ next: number | null }>('SELECT MIN(t) next FROM (SELECT MIN(until) t FROM rooms UNION ALL SELECT (MIN(day)+1)*86400000 FROM ips)').one();
    if (next) await this.ctx.storage.setAlarm(next);
  }
  alarm() { return this.tidy(); }

  /** 내 자리가 있으면 그 방, 없으면 무작위 방. 갈 방이 없으면 새 방을 열어요 */
  async join(device: string, me: Me, ip: string, learn: string): Promise<Seat | 'limit'> {
    const now = Date.now();
    let seat = this.mine(device), out: string[] = [];
    if (seat) this.sql.exec('UPDATE seats SET at=? WHERE device=?', now, device);
    else {
      if (!this.allow(ip)) return 'limit';
      let room: Omit<Open, 'n'> | undefined = this.pick();
      if (!room) {
        room = { id: this.env.ROOM.newUniqueId().toString(), until: FOREVER, question: today(learn) };
        this.sql.exec('INSERT INTO rooms VALUES(?,?,?)', room.id, room.until, room.question);
      }
      ({ seat, out } = this.sit(device, room));
    }
    await this.tidy();
    // 이미 있던 자리도 다시 알려요: 전에 이 단계가 실패했어도 여기서 이어지고, 바뀐 프로필도 전해져요
    await this.room(seat.room).add(seat.pass, device, me, seat.until, seat.question, out, learn);
    return seat;
  }

  /** 다른 방으로. 사람이 있는 다른 방이 없거나(none) 오늘 무료 횟수를 다 썼으면(pay) 지금 방에 그대로 있어요 */
  async move(device: string, me: Me, ip: string, learn: string): Promise<Seat | 'limit' | 'none' | 'pay'> {
    const old = this.mine(device);
    if (!old) return this.join(device, me, ip, learn);
    const room = this.pick(old.room);
    if (!room) return 'none';
    if (!this.allow(`move:${device}`, ROOM.freeMoves)) return 'pay'; // shortcut: 결제가 아직 없어서 모두 무료 횟수만 써요, 결제를 붙이면 프리미엄은 건너뛰어요
    if (!this.allow(ip)) return 'limit';
    this.sql.exec('DELETE FROM seats WHERE device=?', device);
    const { seat, out } = this.sit(device, room);
    await this.tidy();
    await this.room(seat.room).add(seat.pass, device, me, seat.until, seat.question, out, learn);
    await this.room(old.room).remove(old.pass);
    return seat;
  }

  async leave(device: string) {
    const seat = this.sql.exec<{ room: string; pass: string }>('DELETE FROM seats WHERE device=? RETURNING room, pass', device).toArray()[0];
    if (seat) await this.room(seat.room).remove(seat.pass);
  }
}

export class Room extends DurableObject<RoomEnv> {
  private sql = this.ctx.storage.sql;
  private asks = new Set<string>(); // '요청한 사람>받은 사람'. shortcut: 방이 잠들면 잊어요. 그러면 수락이 'expired'로 돌아가서 다시 요청하면 돼요
  private sent = new Map<number, number[]>(); // shortcut: 방이 잠들면 잊어요. 잠들 만큼 조용하면 도배가 아니라서 괜찮아요

  constructor(ctx: DurableObjectState, env: RoomEnv) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); // 연결 확인은 방을 깨우지 않아요(요금 0)
  }
  private learn = () => this.sql.exec<{ learn?: string }>('SELECT * FROM info').one().learn ?? 'en'; // 언어 칸이 없던 때 만든 방은 영어
  private open = () => this.sql.exec("SELECT 1 FROM sqlite_master WHERE name='people'").toArray().length > 0;

  /** 자리 추가 (Lobby만 불러요). 같은 표로 다시 부르면 바뀐 프로필만 고쳐요. out: 자리를 비울 사람들 */
  async add(pass: string, device: string, me: Me, until: number, question: string, out: string[], learn: string) {
    if (!this.open()) {
      if (until <= Date.now()) return;
      this.sql.exec(`CREATE TABLE people(id INTEGER PRIMARY KEY, pass TEXT UNIQUE, name TEXT, gone INTEGER DEFAULT 0, bio TEXT, pic TEXT, device TEXT);
        CREATE TABLE hides(by TEXT, target TEXT, PRIMARY KEY(by,target));
        CREATE TABLE msgs(id INTEGER PRIMARY KEY, who INTEGER, text TEXT, at INTEGER);
        CREATE TABLE info(question TEXT, until INTEGER, learn TEXT);`);
      this.sql.exec('INSERT INTO info VALUES(?,?,?)', question, until, learn);
      await this.ctx.storage.setAlarm(until);
    }
    for (const p of out) await this.remove(p);
    const was = this.sql.exec<Me & { id: number }>('SELECT id,name,bio,pic FROM people WHERE pass=?', pass).toArray()[0];
    if (was && was.name === me.name && was.bio === me.bio && was.pic === me.pic) return;
    if (!was) await this.look(device); // 넣기 전에: 이 사람을 차단한 사람에게는 처음부터 안 보여요
    const { id } = this.sql.exec<{ id: number }>('INSERT INTO people(pass,name,bio,pic,device) VALUES(?,?,?,?,?) ON CONFLICT(pass) DO UPDATE SET name=excluded.name,bio=excluded.bio,pic=excluded.pic RETURNING id', pass, me.name, me.bio, me.pic, device).one();
    if (me.pic !== (was?.pic ?? '')) this.all({ t: 'pics', pics: { [id]: me.pic } }, id); // 사진은 무거워서 바뀔 때만 따로 보내요
    this.people();
  }

  async remove(pass: string) {
    if (!this.open()) return;
    const p = this.sql.exec<{ id: number }>('SELECT id FROM people WHERE pass=?', pass).toArray()[0];
    if (p) this.gone(p.id);
  }
  /** 자리를 비워요 (Lobby가 내보내거나, 1대1 방에서 스스로 나가거나) */
  private gone(id: number, code = 4001) {
    this.sql.exec('UPDATE people SET gone=1,bio=NULL,pic=NULL WHERE id=?', id);
    for (const w of this.ctx.getWebSockets()) if (w.deserializeAttachment() === id) { w.serializeAttachment(null); w.close(code, 'left'); }
    this.people();
  }

  /** 차단과 막기를 안전 창구에서 새로 가져와요. 막힌 기기면 true */
  private async look(device: string) {
    const devices = [device, ...this.sql.exec<{ device: string }>('SELECT DISTINCT device FROM people').toArray().map((p) => p.device)];
    const { ban, blocks } = await desk(this.env).look(device, this.ctx.id.toString(), this.sql.exec<{ until: number }>('SELECT until FROM info').one().until, devices);
    this.sql.exec('DELETE FROM hides WHERE by=?', device);
    for (const b of blocks) this.sql.exec('INSERT OR IGNORE INTO hides VALUES(?,?)', b.by, b.target);
    return ban;
  }
  /** 이 사람이 차단한 사람들 (방을 나갔다 다시 와서 번호가 바뀌었어도) */
  private hidden = (id: number) => new Set(this.sql.exec<{ id: number }>('SELECT t.id FROM people v JOIN hides h ON h.by=v.device JOIN people t ON t.device=h.target WHERE v.id=?', id).toArray().map((x) => x.id));
  private isDm = () => !this.sql.exec<{ question: string }>('SELECT question FROM info').one().question;

  /** 운영자(Desk만 불러요): 말 지우기. 번호는 남겨요: 다시 이은 앱이 못 받은 말을 번호로 찾아요 */
  wipe(msg: number) {
    if (!this.open()) return false;
    const hit = this.sql.exec("UPDATE msgs SET text='' WHERE id=? RETURNING id", msg).toArray().length > 0;
    if (hit) this.all({ t: 'del', ids: [msg] });
    return hit;
  }
  /** 운영자: 별명·소개·사진 지우기 */
  plain(device: string) {
    if (!this.open()) return;
    for (const { id } of this.sql.exec<{ id: number }>("UPDATE people SET name=?,bio='',pic='' WHERE device=? RETURNING id", PLAIN.name, device).toArray()) this.all({ t: 'pics', pics: { [id]: '' } });
    this.people();
  }
  /** 탈퇴한 사람 내보내기. 별명과 쓴 말도 지워요 */
  forget(device: string) {
    if (!this.open()) return;
    for (const { id } of this.sql.exec<{ id: number }>("UPDATE people SET name='-' WHERE device=? RETURNING id", device).toArray()) {
      this.all({ t: 'del', ids: this.sql.exec<{ id: number }>("UPDATE msgs SET text='' WHERE who=? AND text<>'' RETURNING id", id).toArray().map((m) => m.id) });
      this.gone(id);
    }
  }
  /** 1대1 방이면 이 사람의 자리표 (다른 폰에서 로그인했을 때) */
  seat(device: string) {
    if (!this.open() || !this.isDm()) return null;
    const me = this.sql.exec<{ id: number; pass: string }>('SELECT id,pass FROM people WHERE device=? AND gone=0', device).toArray()[0];
    const them = me && this.sql.exec<{ name: string; pic: string | null }>('SELECT name,pic FROM people WHERE id<>?', me.id).toArray()[0];
    return them ? { room: this.ctx.id.toString(), pass: me.pass, until: this.sql.exec<{ until: number }>('SELECT until FROM info').one().until, name: them.name, pic: them.pic ?? '', learn: this.learn() } : null;
  }
  /** 운영자: 막힌 기기 내보내기 */
  async kick(device: string) {
    if (!this.open()) return;
    for (const { id } of this.sql.exec<{ id: number }>('SELECT id FROM people WHERE device=? AND gone=0', device).toArray()) this.gone(id, 4005);
    if (!this.isDm()) await this.env.LOBBY.get(this.env.LOBBY.idFromName(this.learn())).leave(device); // 풀린 뒤 새 자리를 받게
  }

  /** 신고: 그 말과 앞뒤 몇 줄, 또는 프로필을 안전 창구에 남겨요. 상대에게는 아무것도 안 알려요 */
  private async report(ws: WebSocket, who: number, m: { to?: unknown; msg?: unknown; why?: unknown }) {
    const no = (error: string) => ws.send(JSON.stringify({ t: 'no', error }));
    const them = typeof m.to === 'number' && m.to !== who ? this.sql.exec<Me & { id: number; device: string }>('SELECT * FROM people WHERE id=?', m.to).toArray()[0] : undefined;
    const said = typeof m.msg === 'number' ? this.sql.exec<Msg>("SELECT * FROM msgs WHERE id=? AND who=? AND text<>''", m.msg, them?.id ?? 0).toArray()[0] : undefined;
    if (!them || typeof m.why !== 'string' || !WHYS.includes(m.why) || (m.msg !== undefined && !said)) return no('bad');
    // 다른 사람은 번호로만 남겨요
    const near = said ? this.sql.exec<Msg>("SELECT * FROM (SELECT * FROM (SELECT * FROM msgs WHERE id<? AND text<>'' ORDER BY id DESC LIMIT ?) UNION SELECT * FROM (SELECT * FROM msgs WHERE id>=? AND text<>'' ORDER BY id LIMIT ?)) ORDER BY id", said.id, SAFE.around, said.id, SAFE.around + 1).toArray().map((x) => `${x.id === said.id ? '▶ ' : ''}${x.who === them.id ? them.name : `#${x.who}`}: ${x.text}`).join('\n') : '';
    const { until } = this.sql.exec<{ until: number }>('SELECT until FROM info').one();
    const saved = await desk(this.env).report(this.device(who), { room: this.ctx.id.toString(), learn: this.learn(), msg: said?.id ?? null, who: them.id, device: them.device, why: m.why, name: them.name, bio: said ? '' : them.bio ?? '', pic: said ? '' : them.pic ?? '', text: said?.text ?? '', near, closes: until });
    if (!saved) return no('reports');
    ws.send(JSON.stringify({ t: 'reported', to: them.id }));
  }
  private device = (id: number) => this.sql.exec<{ device: string }>('SELECT device FROM people WHERE id=?', id).one().device;

  /** 차단: 이 방에서 바로 안 보이게 하고, 다른 방에서도 이어지게 안전 창구에 남겨요. 1대1 방이면 차단한 사람이 나가요 */
  private async block(ws: WebSocket, who: number, to: unknown) {
    const them = typeof to === 'number' ? this.sql.exec<{ name: string; device: string }>('SELECT name,device FROM people WHERE id=?', to).toArray()[0] : undefined, mine = this.device(who);
    if (!them || them.device === mine) return ws.send(JSON.stringify({ t: 'no', error: 'bad' }));
    const id = await desk(this.env).block(mine, them.device, them.name);
    this.sql.exec('INSERT OR IGNORE INTO hides VALUES(?,?)', mine, them.device);
    for (const a of this.asks) if (a === `${who}>${to}` || a === `${to}>${who}`) this.asks.delete(a);
    ws.send(JSON.stringify({ t: 'blocked', id, name: them.name, who: [...this.hidden(who)] })); // id는 차단을 풀 때만 쓰는 번호예요. 기기 번호가 아니에요
    if (this.isDm()) this.gone(who); else this.people(who); // 차단한 사람 화면만 고쳐요. 다른 사람에게 신호가 가면 눈치챌 수 있어요
  }

  /** 1대1 대화: 그룹방에서 지금 접속한 사람에게 요청(ask) → 상대가 수락(yes)하면 두 사람만의 방을 새로 열어 둘에게 자리표를 줘요. 거절은 nope */
  private async dm(ws: WebSocket, who: number, t: 'ask' | 'yes' | 'nope', to: unknown) {
    const no = (error: string) => ws.send(JSON.stringify({ t: 'no', error }));
    const info = this.sql.exec<{ question: string }>('SELECT question FROM info').one();
    const them = typeof to === 'number' && to !== who ? this.sql.exec<Me & { id: number; device: string }>('SELECT * FROM people WHERE id=? AND gone=0', to).toArray()[0] : undefined;
    if (!info.question || !them) return no('bad'); // 1대1 방 안에서는 또 요청할 수 없어요
    const to1 = (id: number, data: unknown) => { const s = JSON.stringify(data); for (const w of this.ctx.getWebSockets()) if (w.deserializeAttachment() === id) try { w.send(s); } catch { /* 막 끊긴 연결 */ } };
    if (t === 'ask') {
      const now = Date.now(), last = (this.sent.get(who) ?? []).filter((x) => x > now - 6e4);
      if (last.length >= ROOM.perMinute) return no('slow');
      if (!this.ctx.getWebSockets().some((w) => w.deserializeAttachment() === them.id)) return no('away');
      this.sent.set(who, [...last, now]);
      if (this.hidden(them.id).has(who) || this.hidden(who).has(them.id)) return; // 차단한 사이면 전하지 않아요. 차단됐다는 것도 알리지 않아요
      this.asks.add(`${who}>${them.id}`);
      return to1(them.id, { t: 'ask', from: who });
    }
    if (!this.asks.delete(`${them.id}>${who}`)) return no('expired');
    if (t === 'nope') return to1(them.id, { t: 'nope', from: who });
    const me = this.sql.exec<Me & { device: string }>('SELECT * FROM people WHERE id=?', who).one();
    const id = this.env.ROOM.newUniqueId(), room = this.env.ROOM.get(id), until = Date.now() + ROOM.dmDays * 864e5;
    const [pa, pb] = [crypto.randomUUID(), crypto.randomUUID()];
    await room.add(pa, them.device, { name: them.name, bio: them.bio ?? '', pic: them.pic ?? '' }, until, '', [], this.learn());
    await room.add(pb, me.device, { name: me.name, bio: me.bio ?? '', pic: me.pic ?? '' }, until, '', [], this.learn());
    to1(them.id, { t: 'dm', room: id.toString(), pass: pa, until, with: { name: me.name, pic: me.pic ?? '' }, asked: true });
    to1(who, { t: 'dm', room: id.toString(), pass: pb, until, with: { name: them.name, pic: them.pic ?? '' }, asked: false });
  }

  async fetch(): Promise<Response> {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server); // 조용할 때는 방이 잠들고 연결만 남아요
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const no = (error: string) => ws.send(JSON.stringify({ t: 'no', error }));
    if (!this.open()) return ws.close(4000, 'closed');
    let m: { t?: string; pass?: unknown; text?: unknown; after?: unknown; to?: unknown; msg?: unknown; why?: unknown } | null = null;
    try { if (typeof raw === 'string' && raw.length < 4000) m = JSON.parse(raw); } catch { /* 아래에서 거절 */ }
    if (!m || typeof m !== 'object') return no('bad');
    if (m.t === 'hi') {
      const me = typeof m.pass === 'string' && this.sql.exec<{ id: number }>('SELECT id FROM people WHERE pass=? AND gone=0', m.pass).toArray()[0];
      if (!me) return ws.close(4003, 'no seat');
      if (await this.look(this.device(me.id))) return this.kick(this.device(me.id)).then(() => ws.close(4005, 'banned'));
      const hide = this.hidden(me.id);
      if (this.isDm() && hide.size) return this.gone(me.id), ws.close(4001, 'left'); // 그룹방에서 차단한 사람과의 1대1 방
      if (!this.sql.exec('SELECT 1 FROM people WHERE id=? AND gone=0', me.id).toArray().length) return ws.close(4003, 'no seat'); // 알아보는 사이 나간 자리
      ws.serializeAttachment(me.id);
      const info = this.sql.exec<{ question: string; until: number }>('SELECT * FROM info').one();
      const after = Number.isSafeInteger(m.after) ? (m.after as number) : 0; // 다시 이어졌을 때는 못 받은 것만
      ws.send(JSON.stringify({ t: 'hi', me: me.id, ...info, question: info.question && today(this.learn()), msgs: this.sql.exec<Msg>("SELECT * FROM (SELECT * FROM msgs WHERE id>? AND text<>'' ORDER BY id DESC LIMIT 200) ORDER BY id", after).toArray().filter((x) => !hide.has(x.who)) }));
      if (after) ws.send(JSON.stringify({ t: 'del', ids: this.sql.exec<{ id: number }>("SELECT id FROM msgs WHERE id<=? AND id>? AND text=''", after, after - 2000).toArray().map((x) => x.id) })); // 끊긴 사이 운영자가 지운 말
      ws.send(JSON.stringify({ t: 'pics', pics: Object.fromEntries(this.sql.exec<{ id: number; pic: string }>("SELECT id,pic FROM people WHERE pic<>''").toArray().filter((p) => !hide.has(p.id)).map((p) => [p.id, p.pic])) }));
      return this.people();
    }
    const who = ws.deserializeAttachment() as number | null;
    if (!who) return ws.close(4003, 'no seat'); // 자리표를 안 보인 사람은 아무것도 못 해요
    if (m.t === 'bye') return this.sql.exec<{ question: string }>('SELECT question FROM info').one().question ? no('bad') : this.gone(who); // 1대1 방에서만. 그룹방 자리는 Lobby가 정리해요
    if (m.t === 'ask' || m.t === 'yes' || m.t === 'nope') return this.dm(ws, who, m.t, m.to);
    if (m.t === 'report') return this.report(ws, who, m);
    if (m.t === 'block') return this.block(ws, who, m.to);
    if (m.t !== 'say') return no('bad');
    const text = typeof m.text === 'string' && m.text.length <= ROOM.maxChars ? clean(m.text, ROOM.maxChars) : '';
    if (!text) return no('length');
    if (wrongScript(text, this.learn())) return no('not_english'); // 이름은 예전 앱 때문에 그대로: '이 방의 언어가 아니에요'
    const why = bad(text);
    if (why) return no(why);
    const now = Date.now(), last = (this.sent.get(who) ?? []).filter((t) => t > now - 6e4);
    if (last.length >= ROOM.perMinute) return no('slow');
    this.sent.set(who, [...last, now]);
    const msg = this.sql.exec<Msg>('INSERT INTO msgs(who,text,at) VALUES(?,?,?) RETURNING *', who, text, now).one();
    this.all({ t: 'msg', msg }, who);
  }

  async webSocketClose(ws: WebSocket) { ws.serializeAttachment(null); if (this.open()) this.people(); }

  /** 1대1 방은 때가 되면 닫고 대화를 지워요 */
  async alarm() {
    for (const w of this.ctx.getWebSockets()) w.close(4000, 'closed');
    await this.ctx.storage.deleteAll();
  }

  /** from: 이 사람이 보낸 것. 이 사람을 차단한 사람에게는 안 보내요 */
  private all(data: unknown, from = 0) {
    const s = JSON.stringify(data);
    for (const w of this.ctx.getWebSockets()) if (w.deserializeAttachment() && !(from && this.hidden(w.deserializeAttachment()).has(from))) try { w.send(s); } catch { /* 막 끊긴 연결 */ }
  }
  /** only: 이 사람에게만. shortcut: 나간 사람도 모두 보내요, 한 방을 거쳐 간 사람이 수천 명이 되면 최근에 말한 사람만 보내요 */
  private people(only = 0) {
    const on = new Set(this.ctx.getWebSockets().map((w) => w.deserializeAttachment()));
    const people = this.sql.exec<{ id: number; name: string; bio: string; gone: number }>('SELECT id,name,bio,gone FROM people').toArray().map((p) => ({ id: p.id, name: p.name, bio: p.bio, gone: !!p.gone, on: on.has(p.id) }));
    for (const w of this.ctx.getWebSockets()) {
      const id = w.deserializeAttachment() as number | null;
      if (!id || (only && id !== only)) continue;
      const hide = this.hidden(id); // 차단한 사람은 목록에서도 빠져요
      try { w.send(JSON.stringify({ t: 'people', people: people.filter((p) => !hide.has(p.id)) })); } catch { /* 막 끊긴 연결 */ }
    }
  }
}
