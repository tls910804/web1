// 그룹방 서버(ai-call-worker/src/room.ts)와 이어 주는 곳. 대화는 이 기기에 저장하지 않아요
import { useEffect, useRef, useState } from 'react';
import { device } from './callAi';

const API = import.meta.env.VITE_ROOM_API as string | undefined;
/** 서버 주소가 없으면 그룹방을 안 보여 줘요 */
export const roomOn = !!API;

export type RoomMsg = { id: number; who: number; text: string; at: number };
export type Now = { mine: boolean; question: string; n: number; until: number };
type Person = { id: number; name: string; gone: boolean; on: boolean };
type Room = { at: 'wait' | 'on' | 'closed' | 'limit'; me: number; question: string; until: number; msgs: RoomMsg[]; people: Person[] };
/** lost: 보내는 사이 연결이 끊긴 말 */
export type NoWhy = 'not_english' | 'length' | 'slow' | 'full' | 'lost';

async function post<T>(path: string, body: object = {}): Promise<{ status: number; d: T | null }> {
  try {
    const r = await fetch(`${API}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: device(), ...body }), signal: AbortSignal.timeout(10000) });
    return { status: r.status, d: r.ok ? ((await r.json()) as T) : null };
  } catch { return { status: 0, d: null }; }
}
export const roomNow = async () => (await post<Now>('/now')).d;
export const leaveRoom = async () => !!(await post('/leave')).d;

/** 방에 들어가서 계속 이어 둬요. 끊기면 스스로 다시 잇고, 못 받은 말만 받아요 */
export function useRoom(name: string, onNo: (why: NoWhy, text: string) => void) {
  const [room, setRoom] = useState<Room>({ at: 'wait', me: 0, question: '', until: 0, msgs: [], people: [] });
  const ws = useRef<WebSocket | null>(null);
  const sending = useRef(''); // 보냈지만 아직 방에 안 뜬 말
  const no = useRef(onNo); no.current = onNo;
  useEffect(() => {
    let dead = false, timer = 0, beat = 0, tries = 0, id = '', last = 0;
    const back = (why: NoWhy) => { const t = sending.current; sending.current = ''; if (t) no.current(why, t); };
    const again = () => { setRoom((r) => ({ ...r, at: 'wait' })); timer = window.setTimeout(open, Math.min(15000, 1000 * 2 ** tries++)); };
    const open = async () => {
      const { status, d } = await post<{ room: string; pass: string }>('/join', { name });
      if (dead) return;
      if (status === 429) { setRoom((r) => ({ ...r, at: 'limit' })); return; }
      if (!d) { again(); return; }
      if (id !== d.room) { id = d.room; last = 0; setRoom((r) => ({ ...r, msgs: [], people: [] })); } // 쉬는 사이 방이 바뀌었으면 처음부터
      const w = new WebSocket(`${API!.replace(/^http/, 'ws')}/ws?room=${d.room}`);
      let heard = Date.now();
      ws.current = w;
      w.onopen = () => w.send(JSON.stringify({ t: 'hi', pass: d.pass, after: last }));
      beat = window.setInterval(() => { if (Date.now() - heard > 60000) w.close(); else if (w.readyState === 1) w.send('ping'); }, 25000);
      w.onmessage = (e) => {
        heard = Date.now();
        if (e.data === 'pong') return;
        const m = JSON.parse(e.data);
        if (m.t === 'people') setRoom((r) => ({ ...r, people: m.people }));
        else if (m.t === 'no') back(m.error);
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
        if (e.code === 4000) { back('lost'); setRoom((r) => ({ ...r, at: 'closed' })); } else again();
      };
    };
    open();
    return () => { dead = true; clearTimeout(timer); clearInterval(beat); ws.current?.close(); };
  }, [name]);
  /** 못 보냈으면 false */
  const say = (text: string) => {
    if (ws.current?.readyState !== 1 || room.at !== 'on') return false;
    sending.current = text.replace(/\s+/g, ' ').trim();
    ws.current.send(JSON.stringify({ t: 'say', text }));
    return true;
  };
  return { ...room, say };
}
