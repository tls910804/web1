// 그룹방 서버(ai-call-worker/src/room.ts)와 이어 주는 곳. 대화는 이 기기에 저장하지 않아요
import { useEffect, useRef, useState } from 'react';
import { device } from './callAi';
import { load, put } from './chat';

const API = import.meta.env.VITE_ROOM_API as string | undefined;
/** 서버 주소가 없으면 그룹방을 안 보여 줘요 */
export const roomOn = !!API;

export type RoomMsg = { id: number; who: number; text: string; at: number };
/** 내 프로필: 별명, 자기소개(40자), 사진(작게 줄인 JPEG data: 주소) */
export type Me = { name: string; bio: string; pic: string };
export type Person = { id: number; name: string; bio: string | null; gone: boolean; on: boolean };
/** swear·contact: 별명이나 소개가 걸러져서 못 들어갔어요 */
type Room = { at: 'wait' | 'on' | 'closed' | 'limit' | 'banned' | 'swear' | 'contact'; id: string; me: number; question: string; until: number; msgs: RoomMsg[]; people: Person[]; pics: Record<number, string> };
/** lost: 보내는 사이 연결이 끊긴 말 */
export type NoWhy = 'not_english' | 'length' | 'slow' | 'full' | 'lost' | 'away' | 'expired' | 'swear' | 'contact' | 'reports';
export type Why = 'abuse' | 'sexual' | 'contact' | 'spam' | 'other';
/** 1대1 방 자리표. 이 기기에만 저장해요 */
export type Dm = { room: string; pass: string; until: number; name: string; pic: string; learn?: string }; // learn: 그 방의 언어. 없으면 영어
/** 방에서 오는 1대1 소식: ask 요청이 왔어요, nope 거절했어요, dm 방이 생겼어요(asked: 내가 요청한 쪽). reported·blocked: 내 신고와 차단이 됐어요 */
export type RoomEvent = { t: 'ask' | 'nope'; from: number } | { t: 'reported'; to: number } | { t: 'blocked'; id: string; name: string; who: number[] } | { t: 'dm'; room: string; pass: string; until: number; with: { name: string; pic: string }; asked: boolean };
const DM_KEY = 'room-dms';
export const loadDms = () => load<Dm[]>(DM_KEY, []).filter((d) => d.until > Date.now());
export const saveDm = (d: Dm) => put(DM_KEY, [d, ...loadDms().filter((x) => x.room !== d.room)]);
export const dropDm = (room: string) => put(DM_KEY, loadDms().filter((x) => x.room !== room));
// 차단한 사람: 막는 건 서버가 하고, 여기에는 풀 때 쓸 번호와 별명만 둬요
const BLOCK_KEY = 'room-blocks';
export const loadBlocks = () => load<{ id: string; name: string }[]>(BLOCK_KEY, []);
export const unblock = async (id: string) => {
  const ok = !!(await post('/unblock', { id })).d;
  if (ok) put(BLOCK_KEY, loadBlocks().filter((b) => b.id !== id));
  return ok;
};
const BEAT = 10 * 6e4; // 방을 보는 동안 이만큼마다 아직 있다고 알려요 (서버는 30분 소식이 없으면 자리를 내줄 수 있어요)

async function post<T>(path: string, body: object = {}): Promise<{ status: number; d: T | null; error?: string }> {
  try {
    const r = await fetch(`${API}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: device(), ...body }), signal: AbortSignal.timeout(10000) });
    const d = await r.json();
    return r.ok ? { status: r.status, d: d as T } : { status: r.status, d: null, error: d.error };
  } catch { return { status: 0, d: null }; }
}
export const leaveRoom = async (learn: string) => !!(await post('/leave', { learn })).d;
/** 사람이 있는 다른 방으로. 'none': 갈 방이 없어요 */
export const moveRoom = async (me: Me, learn: string) => {
  const { status, d } = await post('/move', { ...me, learn });
  return d ? 'ok' : status === 409 ? 'none' : status === 429 ? 'limit' : 'fail';
};

/** 고른 사진을 가운데만 192px 정사각형 JPEG로 줄여요. 위치 같은 사진 정보는 다시 그리면서 빠져요 */
export async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const s = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas');
    c.width = c.height = 192;
    c.getContext('2d')!.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 192, 192);
    for (const q of [0.85, 0.7, 0.55, 0.4]) { const d = c.toDataURL('image/jpeg', q); if (d.length <= 29000) return d; }
    return '';
  } finally { URL.revokeObjectURL(url); }
}

/** 방에 들어가서 계속 이어 둬요. 끊기면 스스로 다시 잇고, 못 받은 말만 받아요. me가 바뀌면 방에도 알려요. learn: 배우는 말(언어마다 방이 달라요). dm: 1대1 방 자리표가 있으면 그 방으로 */
export function useRoom(me: Me, learn: string, onNo: (why: NoWhy, text: string, was?: Me) => void, dm?: Dm, onEvent?: (e: RoomEvent) => void) {
  const [room, setRoom] = useState<Room>({ at: 'wait', id: '', me: 0, question: '', until: 0, msgs: [], people: [], pics: {} });
  const ws = useRef<WebSocket | null>(null);
  const sending = useRef(''); // 보냈지만 아직 방에 안 뜬 말
  const no = useRef(onNo); no.current = onNo;
  const ev = useRef(onEvent); ev.current = onEvent;
  const prof = useRef(me); prof.current = me;
  useEffect(() => {
    let dead = false, timer = 0, beat = 0, tries = 0, id = '', last = 0;
    const back = (why: NoWhy) => { const t = sending.current; sending.current = ''; if (t) no.current(why, t); };
    const again = () => { setRoom((r) => ({ ...r, at: 'wait' })); timer = window.setTimeout(open, Math.min(15000, 1000 * 2 ** tries++)); };
    const open = async () => {
      const { status, d, error } = dm ? { status: 200, d: dm, error: '' } : await post<{ room: string; pass: string }>('/join', { ...prof.current, learn });
      if (dead) return;
      if (status === 429) { setRoom((r) => ({ ...r, at: 'limit' })); return; }
      if (error === 'banned' || error === 'swear' || error === 'contact') { setRoom((r) => ({ ...r, at: error })); return; }
      if (!d) { again(); return; }
      if (id !== d.room) { id = d.room; last = 0; setRoom((r) => ({ ...r, id: d.room, msgs: [], people: [], pics: {} })); } // 쉬는 사이 방이 바뀌었으면 처음부터
      const w = new WebSocket(`${API!.replace(/^http/, 'ws')}/ws?room=${d.room}`);
      let heard = Date.now(), told = Date.now();
      ws.current = w;
      w.onopen = () => w.send(JSON.stringify({ t: 'hi', pass: d.pass, after: last }));
      beat = window.setInterval(() => {
        if (Date.now() - heard > 60000) w.close(); else if (w.readyState === 1) w.send('ping');
        if (!dm && Date.now() - told > BEAT) { told = Date.now(); post('/join', { ...prof.current, learn }); }
      }, 25000);
      w.onmessage = (e) => {
        heard = Date.now();
        if (e.data === 'pong') return;
        const m = JSON.parse(e.data);
        if (m.t === 'people') setRoom((r) => ({ ...r, people: m.people }));
        else if (m.t === 'pics') setRoom((r) => ({ ...r, pics: { ...r.pics, ...m.pics } }));
        else if (m.t === 'no') { if (m.error === 'away' || m.error === 'expired' || m.error === 'reports') no.current(m.error, ''); else back(m.error); }
        else if (m.t === 'del') setRoom((r) => ({ ...r, msgs: r.msgs.filter((x) => !m.ids.includes(x.id)) })); // 운영자가 지운 말
        else if (m.t === 'blocked') {
          put(BLOCK_KEY, [{ id: m.id, name: m.name }, ...loadBlocks().filter((b) => b.id !== m.id)]);
          setRoom((r) => ({ ...r, msgs: r.msgs.filter((x) => !m.who.includes(x.who)) }));
          ev.current?.(m);
        } else if (m.t === 'ask' || m.t === 'nope' || m.t === 'dm' || m.t === 'reported') ev.current?.(m);
        else if (m.t === 'hi' || m.t === 'msg') {
          const got: RoomMsg[] = m.t === 'hi' ? m.msgs : [m.msg];
          if (got.length) last = got[got.length - 1].id;
          if (m.t === 'hi') tries = 0;
          setRoom((r) => ({ ...r, ...(m.t === 'hi' ? { at: 'on' as const, me: m.me, question: m.question, until: m.until } : {}), msgs: [...r.msgs, ...got] }));
          if (got.some((x) => x.text === sending.current)) sending.current = '';
          if (m.t === 'hi') back('lost');
        }
      };
      w.onclose = (e) => {
        clearInterval(beat);
        if (dead) return;
        if (e.code === 4005) setRoom((r) => ({ ...r, at: 'banned' })); else if (e.code === 4000 || (dm && (e.code === 4001 || e.code === 4003))) { back('lost'); setRoom((r) => ({ ...r, at: 'closed' })); } else again();
      };
    };
    open();
    return () => { dead = true; clearTimeout(timer); clearInterval(beat); ws.current?.close(); };
  }, []);
  // 프로필을 바꾸면 방에 다시 알려요 (처음 들어갈 때 이미 보냈으면 그대로)
  const sent = useRef(me);
  useEffect(() => { if (!dm && sent.current !== me && room.at === 'on') {
    const was = sent.current;
    sent.current = me;
    post('/join', { ...me, learn }).then(({ error }) => { if (error === 'swear' || error === 'contact') no.current(error, '', was); }); // 걸러진 프로필은 전 것으로 되돌려요
  } }, [me, room.at]);
  /** 못 보냈으면 false */
  const say = (text: string) => {
    if (ws.current?.readyState !== 1 || room.at !== 'on') return false;
    sending.current = text.replace(/\s+/g, ' ').trim();
    ws.current.send(JSON.stringify({ t: 'say', text }));
    return true;
  };
  const tell = (o: object) => { if (ws.current?.readyState !== 1) return false; ws.current.send(JSON.stringify(o)); return true; };
  /** 1대1 요청, 받은 요청에 답하기, 1대1 방에서 나가기 */
  const ask = (to: number) => tell({ t: 'ask', to });
  const answer = (to: number, yes: boolean) => tell({ t: yes ? 'yes' : 'nope', to });
  const bye = () => tell({ t: 'bye' });
  /** msg가 없으면 프로필 신고 */
  const report = (to: number, why: Why, msg?: number) => tell({ t: 'report', to, why, msg });
  const block = (to: number) => tell({ t: 'block', to });
  return { ...room, say, ask, answer, bye, report, block };
}
