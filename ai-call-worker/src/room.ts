import { DurableObject } from 'cloudflare:workers';

// 그룹방: 들어온 순서대로 한 방에 최대 6명, 하루 뒤 닫히고 대화는 지워져요.
// Lobby = 자리 배정(하나), Room = 방 하나하나(메시지 보관·전달)
export const ROOM = {
  seats: 6,
  hours: 24,
  idleMs: 3 * 36e5, // 이만큼 안 들어온 사람의 자리는 새 사람이 쓸 수 있어요 (돌아오면 그대로 다시 들어와요)
  perIpPerDay: 30, // 같은 인터넷 주소에서 하루에 새로 들어올 수 있는 횟수
  maxChars: 300,
  perMinute: 20, // 한 사람이 1분에 보낼 수 있는 메시지
  maxMsgs: 2000, // 방 하나의 메시지 최대
};
const QUESTIONS = ['What did you eat today?', "What's your weekend plan?", 'What made you smile today?', 'Coffee or tea? Why?', 'What are you watching these days?', 'Where do you want to travel next?', 'What song do you play on repeat?'];

export interface RoomEnv {
  LOBBY: DurableObjectNamespace<Lobby>;
  ROOM: DurableObjectNamespace<Room>;
  ALLOWED_ORIGINS: string;
  ROOM_MS?: string; // 시험할 때만: 방이 열려 있는 시간
  IDLE_MS?: string; // 시험할 때만: 자리를 비운 걸로 보는 시간
}
type Seat = { room: string; pass: string; until: number; question: string };
type Open = { id: string; until: number; question: string; n: number };
export type Msg = { id: number; who: number; text: string; at: number };

const json = (data: unknown, status: number, origin: string) =>
  Response.json(data, { status, headers: { 'access-control-allow-origin': origin, vary: 'origin' } });
const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\p{C}\s]+/gu, ' ').trim() : '').slice(0, max);
const today = () => QUESTIONS[Math.floor(Date.now() / 864e5) % QUESTIONS.length];
/** 방에는 영어만: 한글·가나·한자가 있으면 앱이 영어로 바꿔서 다시 보내요 */
const notEnglish = (t: string) => /[\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u.test(t);

export default {
  async fetch(req: Request, env: RoomEnv): Promise<Response> {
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
    if (req.method !== 'POST' || !['/now', '/join', '/leave'].includes(url.pathname)) return json({ error: 'not_found' }, 404, origin);
    const b = (await req.json().catch(() => null)) as { device?: unknown; name?: unknown } | null;
    const device = b?.device, name = clean(b?.name, 12);
    if (typeof device !== 'string' || !/^[\w-]{8,64}$/.test(device)) return json({ error: 'bad_request', field: 'device' }, 400, origin);
    const lobby = env.LOBBY.get(env.LOBBY.idFromName('en'));
    if (url.pathname === '/now') return json(await lobby.now(device), 200, origin);
    if (url.pathname === '/leave') { await lobby.leave(device); return json({ ok: true }, 200, origin); }
    if (!name) return json({ error: 'bad_request', field: 'name' }, 400, origin);
    const seat = await lobby.join(device, name, req.headers.get('cf-connecting-ip') || 'none');
    return seat ? json(seat, 200, origin) : json({ error: 'limit' }, 429, origin);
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

  private life = () => Number(this.env.ROOM_MS) || ROOM.hours * 36e5;
  private mine = (device: string) => this.sql.exec<Seat>('SELECT s.room, s.pass, r.until, r.question FROM seats s JOIN rooms r ON r.id=s.room WHERE s.device=? AND r.until>?', device, Date.now()).toArray()[0];
  /** 최근에 들어온 사람 수로 자리를 세요 */
  private count = (room: string) => this.sql.exec<{ n: number }>('SELECT COUNT(*) n FROM seats WHERE room=? AND at>?', room, Date.now() - (Number(this.env.IDLE_MS) || ROOM.idleMs)).one().n;
  /** 새 사람이 들어갈 방: 먼저 열린 방부터. 곧 닫힐 방(남은 시간 1/4 아래)에는 새로 넣지 않아요 */
  private next(): Open | undefined {
    const now = Date.now();
    return this.sql.exec<Open>('SELECT * FROM (SELECT r.*, (SELECT COUNT(*) FROM seats WHERE room=r.id AND at>?) n FROM rooms r WHERE until>?) WHERE n<? ORDER BY until LIMIT 1',
      now - (Number(this.env.IDLE_MS) || ROOM.idleMs), now + this.life() / 4, ROOM.seats).toArray()[0];
  }

  /** 들어가기 전 화면: 오늘의 질문과 그 방에 있는 사람 수 */
  now(device: string) {
    const me = this.mine(device), room = me ? undefined : this.next();
    return { mine: !!me, question: (me ?? room)?.question ?? today(), n: me ? this.count(me.room) : room?.n ?? 0, until: me?.until ?? 0 };
  }

  async join(device: string, name: string, ip: string): Promise<Seat | null> {
    const now = Date.now(), day = Math.floor(now / 864e5);
    // 닫힌 방과 어제 기록 치우기
    this.sql.exec('DELETE FROM seats WHERE room IN (SELECT id FROM rooms WHERE until<=?)', now);
    this.sql.exec('DELETE FROM rooms WHERE until<=?', now);
    this.sql.exec('DELETE FROM ips WHERE day<?', day);
    let seat = this.mine(device);
    if (seat) this.sql.exec('UPDATE seats SET at=? WHERE device=?', now, device);
    else {
      const n = this.sql.exec<{ n: number }>('SELECT n FROM ips WHERE ip=?', ip).toArray()[0]?.n ?? 0;
      if (n >= ROOM.perIpPerDay) return null;
      this.sql.exec('INSERT INTO ips VALUES(?,?,1) ON CONFLICT(ip) DO UPDATE SET n=n+1', ip, day);
      let room: Omit<Open, 'n'> | undefined = this.next();
      if (!room) {
        room = { id: this.env.ROOM.newUniqueId().toString(), until: now + this.life(), question: today() };
        this.sql.exec('INSERT INTO rooms VALUES(?,?,?)', room.id, room.until, room.question);
      }
      seat = { room: room.id, pass: crypto.randomUUID(), until: room.until, question: room.question };
      this.sql.exec('INSERT INTO seats VALUES(?,?,?,?)', device, seat.room, seat.pass, now);
    }
    // 이미 있던 자리도 다시 알려요: 전에 이 단계가 실패했어도 여기서 이어져요
    await this.env.ROOM.get(this.env.ROOM.idFromString(seat.room)).add(seat.pass, name, seat.until, seat.question);
    return seat;
  }

  async leave(device: string) {
    const seat = this.sql.exec<{ room: string; pass: string }>('DELETE FROM seats WHERE device=? RETURNING room, pass', device).toArray()[0];
    if (seat) await this.env.ROOM.get(this.env.ROOM.idFromString(seat.room)).remove(seat.pass);
  }
}

export class Room extends DurableObject<RoomEnv> {
  private sql = this.ctx.storage.sql;
  private sent = new Map<number, number[]>(); // shortcut: 방이 잠들면 잊어요. 잠들 만큼 조용하면 도배가 아니라서 괜찮아요

  constructor(ctx: DurableObjectState, env: RoomEnv) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); // 연결 확인은 방을 깨우지 않아요(요금 0)
  }
  private open = () => this.sql.exec("SELECT 1 FROM sqlite_master WHERE name='people'").toArray().length > 0;

  /** 자리 추가 (Lobby만 불러요). 같은 표로 다시 부르면 아무 일도 없어요 */
  async add(pass: string, name: string, until: number, question: string) {
    if (!this.open()) {
      if (until <= Date.now()) return;
      this.sql.exec(`CREATE TABLE people(id INTEGER PRIMARY KEY, pass TEXT UNIQUE, name TEXT, gone INTEGER DEFAULT 0);
        CREATE TABLE msgs(id INTEGER PRIMARY KEY, who INTEGER, text TEXT, at INTEGER);
        CREATE TABLE info(question TEXT, until INTEGER);`);
      this.sql.exec('INSERT INTO info VALUES(?,?)', question, until);
      await this.ctx.storage.setAlarm(until);
    }
    if (this.sql.exec('INSERT OR IGNORE INTO people(pass,name) VALUES(?,?)', pass, name).rowsWritten) this.people();
  }

  async remove(pass: string) {
    if (!this.open()) return;
    const p = this.sql.exec<{ id: number }>('UPDATE people SET gone=1 WHERE pass=? RETURNING id', pass).toArray()[0];
    if (!p) return;
    for (const w of this.ctx.getWebSockets()) if (w.deserializeAttachment() === p.id) { w.serializeAttachment(null); w.close(4001, 'left'); }
    this.people();
  }

  async fetch(): Promise<Response> {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server); // 조용할 때는 방이 잠들고 연결만 남아요
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const no = (error: string) => ws.send(JSON.stringify({ t: 'no', error }));
    if (!this.open()) return ws.close(4000, 'closed');
    let m: { t?: string; pass?: unknown; text?: unknown; after?: unknown } | null = null;
    try { if (typeof raw === 'string' && raw.length < 4000) m = JSON.parse(raw); } catch { /* 아래에서 거절 */ }
    if (!m || typeof m !== 'object') return no('bad');
    if (m.t === 'hi') {
      const me = typeof m.pass === 'string' && this.sql.exec<{ id: number }>('SELECT id FROM people WHERE pass=? AND gone=0', m.pass).toArray()[0];
      if (!me) return ws.close(4003, 'no seat');
      ws.serializeAttachment(me.id);
      const info = this.sql.exec<{ question: string; until: number }>('SELECT * FROM info').one();
      const after = Number.isSafeInteger(m.after) ? (m.after as number) : 0; // 다시 이어졌을 때는 못 받은 것만
      ws.send(JSON.stringify({ t: 'hi', me: me.id, ...info, msgs: this.sql.exec('SELECT * FROM (SELECT * FROM msgs WHERE id>? ORDER BY id DESC LIMIT 200) ORDER BY id', after).toArray() }));
      return this.people();
    }
    const who = ws.deserializeAttachment() as number | null;
    if (!who) return ws.close(4003, 'no seat'); // 자리표를 안 보인 사람은 아무것도 못 해요
    if (m.t !== 'say') return no('bad');
    const text = typeof m.text === 'string' && m.text.length <= ROOM.maxChars ? clean(m.text, ROOM.maxChars) : '';
    if (!text) return no('length');
    if (notEnglish(text)) return no('not_english');
    const now = Date.now(), last = (this.sent.get(who) ?? []).filter((t) => t > now - 6e4);
    if (last.length >= ROOM.perMinute) return no('slow');
    if (this.sql.exec<{ n: number }>('SELECT COALESCE(MAX(id),0) n FROM msgs').one().n >= ROOM.maxMsgs) return no('full');
    this.sent.set(who, [...last, now]);
    const msg = this.sql.exec<Msg>('INSERT INTO msgs(who,text,at) VALUES(?,?,?) RETURNING *', who, text, now).one();
    this.all({ t: 'msg', msg });
  }

  async webSocketClose(ws: WebSocket) { ws.serializeAttachment(null); if (this.open()) this.people(); }

  /** 하루가 지나면 방을 닫고 대화를 지워요 */
  async alarm() {
    for (const w of this.ctx.getWebSockets()) w.close(4000, 'closed');
    await this.ctx.storage.deleteAll();
  }

  private all(data: unknown) {
    const s = JSON.stringify(data);
    for (const w of this.ctx.getWebSockets()) if (w.deserializeAttachment()) try { w.send(s); } catch { /* 막 끊긴 연결 */ }
  }
  private people() {
    const on = new Set(this.ctx.getWebSockets().map((w) => w.deserializeAttachment()));
    this.all({ t: 'people', people: this.sql.exec<{ id: number; name: string; gone: number }>('SELECT id,name,gone FROM people').toArray().map((p) => ({ id: p.id, name: p.name, gone: !!p.gone, on: on.has(p.id) })) });
  }
}
