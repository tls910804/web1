import { DurableObject } from 'cloudflare:workers';
import type { RoomEnv } from './room.ts';

// 안전 창구(모든 언어에 하나): 신고 보관, 차단, 운영자의 막기. 기기 번호는 여기와 방 안에만 있고 앱에는 안 보내요
// shortcut: 한 곳이라 방에 들어올 때마다 여기를 거쳐요. 1초에 수백 명씩 들어오면 기기 번호로 나눠요
export const SAFE = {
  reportDays: 30, // 신고 기록을 보관하는 날. 방이 닫혀도 남고, 지나면 자동으로 지워져요
  reportsPerDay: 10, // 한 기기가 하루에 신고할 수 있는 횟수
  around: 3, // 신고된 말 앞뒤로 같이 남기는 줄 수
  blockDays: 365, // 차단을 기억하는 날 (풀면 바로 지워져요)
};
const DAY = 864e5;
const TABLES = ['reports', 'tries', 'blocks', 'stops', 'live']; // 모두 until(지울 때)이 있어요
export const WHYS = ['abuse', 'sexual', 'contact', 'spam', 'other'];
export type Report = { room: string; learn: string; msg: number | null; who: number; device: string; why: string; name: string; bio: string; pic: string; text: string; near: string; closes: number };
/** ban: 못 들어와요, plain: 별명·소개·사진을 못 써요 */
type Kind = 'ban' | 'plain';

export class Desk extends DurableObject<RoomEnv> {
  private sql = this.ctx.storage.sql;
  constructor(ctx: DurableObjectState, env: RoomEnv) {
    super(ctx, env);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT, learn TEXT, msg INTEGER, who INTEGER, device TEXT, why TEXT, name TEXT, bio TEXT, pic TEXT, text TEXT, near TEXT, closes INTEGER, until INTEGER);
      CREATE TABLE IF NOT EXISTS tries(device TEXT, until INTEGER);
      CREATE TABLE IF NOT EXISTS blocks(id TEXT PRIMARY KEY, by TEXT, target TEXT, until INTEGER, UNIQUE(by,target));
      CREATE TABLE IF NOT EXISTS stops(id INTEGER PRIMARY KEY AUTOINCREMENT, device TEXT, kind TEXT, name TEXT, until INTEGER, UNIQUE(device,kind));
      CREATE TABLE IF NOT EXISTS live(device TEXT, room TEXT, until INTEGER, PRIMARY KEY(device,room));
      ${TABLES.map((t) => `CREATE INDEX IF NOT EXISTS ${t}_until ON ${t}(until);`).join('')} CREATE INDEX IF NOT EXISTS tries_device ON tries(device);`);
    if (!this.sql.exec("SELECT 1 FROM pragma_table_info('blocks') WHERE name='name'").toArray().length) this.sql.exec("ALTER TABLE blocks ADD COLUMN name TEXT DEFAULT ''"); // 예전에 만든 표에는 별명 칸이 없어요
  }
  /** 때가 지난 기록을 지우고, 다음에 지울 때를 맞춰 둬요. stops의 until이 비어 있으면 풀 때까지 */
  private async tidy() {
    const now = Date.now();
    for (const t of TABLES) this.sql.exec(`DELETE FROM ${t} WHERE until<=?`, now);
    const { next } = this.sql.exec<{ next: number | null }>(`SELECT MIN(until) next FROM (${TABLES.map((t) => `SELECT MIN(until) until FROM ${t}`).join(' UNION ALL ')})`).one();
    if (next) await this.ctx.storage.setAlarm(next); else await this.ctx.storage.deleteAlarm();
  }
  alarm() { return this.tidy(); }
  private days = (n: number) => Date.now() + (Number(this.env.DAY_MS) || DAY) * n;
  private stopped = (device: string, kind: Kind) => this.sql.exec('SELECT 1 FROM stops WHERE device=? AND kind=? AND (until IS NULL OR until>?)', device, kind, Date.now()).toArray().length > 0;

  state(device: string) { return { ban: this.stopped(device, 'ban'), plain: this.stopped(device, 'plain') }; }

  /** 이 기기가 이 방에 있다고 적고(막을 때 내보내려고), 막혔는지와 방 사람들 사이의 차단을 알려 줘요 */
  async look(device: string, room: string, until: number, devices: string[]) {
    const ban = this.stopped(device, 'ban');
    if (!ban) this.sql.exec('INSERT INTO live VALUES(?,?,?) ON CONFLICT DO NOTHING', device, room, until);
    await this.tidy();
    const all = JSON.stringify(devices);
    return { ban, blocks: this.sql.exec<{ by: string; target: string }>('SELECT by,target FROM blocks WHERE by IN (SELECT value FROM json_each(?)) AND target IN (SELECT value FROM json_each(?))', all, all).toArray() };
  }

  /** 돌려주는 번호는 차단한 사람만 받고, 풀 때 써요 */
  async block(by: string, target: string, name: string) {
    const { id } = this.sql.exec<{ id: string }>('INSERT INTO blocks(id,by,target,until,name) VALUES(?,?,?,?,?) ON CONFLICT(by,target) DO UPDATE SET until=excluded.until,name=excluded.name RETURNING id', crypto.randomUUID(), by, target, this.days(SAFE.blockDays), name).one();
    await this.tidy();
    return id;
  }
  unblock(by: string, id: string) { this.sql.exec('DELETE FROM blocks WHERE by=? AND id=?', by, id); }

  /** 다른 폰에서 로그인했을 때 이어 줄 1대1 방과 차단 목록 */
  async mine(device: string) {
    const dms = [];
    for (const l of this.live(device)) { const s = await this.env.ROOM.get(this.env.ROOM.idFromString(l)).seat(device); if (s) dms.push(s); }
    return { dms, blocks: this.sql.exec<{ id: string; name: string }>('SELECT id,name FROM blocks WHERE by=? AND until>? ORDER BY until DESC', device, Date.now()).toArray() };
  }
  /** 탈퇴: 방에서 내보내고 이 사람이 한 차단을 지워요. 정지, 신고 기록, 남이 이 사람을 차단한 것은 기한까지 남아요 (탈퇴로 피하지 못하게) */
  async forget(device: string) {
    for (const l of this.live(device)) await this.env.ROOM.get(this.env.ROOM.idFromString(l)).forget(device);
    this.sql.exec('DELETE FROM live WHERE device=?', device);
    this.sql.exec('DELETE FROM blocks WHERE by=?', device);
  }

  /** 신고한 사람은 신고 기록에 남기지 않아요 (하루 횟수만 따로 세요). 너무 많으면 false */
  async report(from: string, r: Report) {
    if (this.sql.exec<{ n: number }>('SELECT COUNT(*) n FROM tries WHERE device=? AND until>?', from, Date.now()).one().n >= SAFE.reportsPerDay) return false;
    this.sql.exec('INSERT INTO tries VALUES(?,?)', from, this.days(1));
    this.sql.exec('INSERT INTO reports(room,learn,msg,who,device,why,name,bio,pic,text,near,closes,until) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)', r.room, r.learn, r.msg, r.who, r.device, r.why, r.name, r.bio, r.pic, r.text, r.near, r.closes, this.days(SAFE.reportDays));
    await this.tidy();
    return true;
  }

  /** 운영자 (비밀값은 room.ts가 먼저 확인해요). list 목록 · wipe 말 또는 프로필 지우기 · ban 막기(days가 없으면 계속) · free 풀기 */
  async admin(b: { do?: unknown; id?: unknown; days?: unknown }) {
    if (b.do === 'list') return {
      total: this.sql.exec<{ n: number }>('SELECT COUNT(*) n FROM reports').one().n,
      reports: this.sql.exec('SELECT r.id,r.learn,r.msg,r.why,r.name,r.bio,r.pic,r.text,r.near,r.until,r.closes>? live,EXISTS(SELECT 1 FROM stops s WHERE s.device=r.device AND s.kind=\'ban\') banned FROM reports r ORDER BY r.id DESC LIMIT 100', Date.now()).toArray(),
      stops: this.sql.exec('SELECT id,kind,name,until FROM stops ORDER BY id DESC').toArray(),
    };
    if (!Number.isSafeInteger(b.id)) return null;
    if (b.do === 'free') return { ok: this.sql.exec('DELETE FROM stops WHERE id=? RETURNING id', b.id as number).toArray().length > 0 };
    const r = this.sql.exec<Report>('SELECT * FROM reports WHERE id=?', b.id as number).toArray()[0];
    if (!r) return null;
    const stop = (kind: Kind, until: number | null) => this.sql.exec('INSERT INTO stops(device,kind,name,until) VALUES(?,?,?,?) ON CONFLICT(device,kind) DO UPDATE SET until=excluded.until', r.device, kind, r.name, until);
    const room = (id: string) => this.env.ROOM.get(this.env.ROOM.idFromString(id));
    if (b.do === 'wipe') {
      if (r.msg) return { ok: await room(r.room).wipe(r.msg) };
      stop('plain', this.days(SAFE.reportDays)); // 지운 프로필을 앱이 다시 올리지 못하게
      await this.tidy();
      for (const l of this.live(r.device)) await room(l).plain(r.device);
      return { ok: true };
    }
    if (b.do === 'ban' && (b.days === undefined || (Number.isSafeInteger(b.days) && (b.days as number) > 0 && (b.days as number) <= 3650))) {
      stop('ban', b.days === undefined ? null : this.days(b.days as number));
      await this.tidy();
      for (const l of this.live(r.device)) await room(l).kick(r.device);
      this.sql.exec('DELETE FROM live WHERE device=?', r.device);
      return { ok: true };
    }
    return null;
  }
  private live = (device: string) => this.sql.exec<{ room: string }>('SELECT room FROM live WHERE device=? AND until>?', device, Date.now()).toArray().map((x) => x.room);
}
