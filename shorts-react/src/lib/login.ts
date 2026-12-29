// 그룹방 로그인(구글). 서버는 ai-call-worker/src/login.ts. 앱에는 로그인 열쇠만 남아요
import { useSyncExternalStore } from 'react';
import { IN_APP } from '../constants';
import { load, put } from './chat';

// 아이폰 앱에서는 구글 로그인이 앱으로 못 돌아와서 아직 그룹방을 안 보여 줘요
export const API = IN_APP ? undefined : (import.meta.env.VITE_ROOM_API as string | undefined);
const KEY = 'room-login', PROOF = 'room-proof'; // PROOF: 로그인을 시작한 이 앱만 아는 값. 남이 만든 로그인 주소로는 못 들어오게 해요
const FROM = 'room-from'; // 로그인을 시작한 화면
const AGE = 'room-age'; // 만 14세가 넘었으면 true, 아니면 들어올 수 있는 때
const MINE = ['room-me', 'room-name', 'room-dms', 'room-blocks']; // 계정을 따라가는 것. 로그아웃하면 이 기기에서 지워요
const key = () => { const k = load(KEY, ''); return /^[0-9a-f]{64}$/.test(k) ? k : ''; };

const heard = new Set<() => void>();
const tell = () => heard.forEach((f) => f());
const forget = (...keys: string[]) => { try { keys.forEach((k) => localStorage.removeItem(k)); } catch { /* 저장이 안 되는 브라우저 */ } tell(); };
const at = () => { const a = load<true | number>(AGE, 0); return typeof a === 'number' && a > Date.now() ? 'young' : !key() ? 'login' : a !== true ? 'age' : 'ok'; };
/** 그룹방 문 앞: login 로그인부터, age 나이와 별명부터, young 아직 만 14세가 안 됨, ok 들어가요 */
export const useGate = () => useSyncExternalStore((f) => { heard.add(f); return () => { heard.delete(f); }; }, at);

export async function post<T>(path: string, body: object = {}): Promise<{ status: number; d: T | null; error?: string }> {
  const mine = key();
  try {
    const r = await fetch(`${API}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: mine, ...body }), signal: AbortSignal.timeout(10000) });
    const d = await r.json();
    if (r.ok) return { status: r.status, d: d as T };
    if (mine === key()) { if (d.error === 'login') forget(KEY); if (d.error === 'age') forget(AGE); } // 기한이 지났거나 다른 곳에서 탈퇴했으면 다시 로그인
    return { status: r.status, d: null, error: d.error };
  } catch { return { status: 0, d: null }; }
}

const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
export type From = 'chat' | 'settings';
/** 구글 화면으로 가요. 끝나면 앱 주소 뒤에 #login=을 달고 from 화면(그룹방이나 마이 탭)으로 돌아와요 */
export async function goLogin(from: From) {
  const proof = hex(crypto.getRandomValues(new Uint8Array(32)));
  put(PROOF, proof); put(FROM, from);
  const c = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(proof)));
  location.assign(`${API}/auth/google?${new URLSearchParams({ back: location.origin + location.pathname, c })}`);
}

/** 로그인하고 막 돌아왔으면 표나 이유(no 취소, fail 실패). 주소에서는 바로 지워요 */
export const cameBack = API ? /^#login=(\w+)$/.exec(location.hash)?.[1] ?? '' : '';
/** 막 돌아왔으면 보여 줄 화면 */
export const cameTo: From | '' = cameBack && (load<string>(FROM, '') === 'settings' ? 'settings' : 'chat');
if (cameBack) history.replaceState(history.state, '', location.pathname + location.search);

type Got = { key: string; grown: boolean; me: object | null; dms: object[]; blocks: object[] };
async function trade(): Promise<'' | 'no' | 'fail'> {
  if (cameBack === 'no' || cameBack === 'fail') return cameBack;
  const { d } = await post<Got>('/session', { ticket: cameBack, proof: load(PROOF, '') });
  if (!d) return 'fail';
  put(KEY, d.key); put(AGE, d.grown || 0); put('room-dms', d.dms); put('room-blocks', d.blocks);
  if (d.me) put('room-me', d.me);
  forget(PROOF);
  return '';
}
let trading: ReturnType<typeof trade> | null = null;
/** 돌아온 표를 로그인 열쇠로 바꿔요. 표는 한 번만 쓸 수 있어서 여러 번 불러도 한 번만 해요 */
export const finishLogin = () => {
  const t = (trading ??= trade());
  t.then(() => { trading = Promise.resolve(''); }); // 이유는 한 번만 알려요
  return t;
};

/** 만 14세가 넘었다고 알려요. 생년월일은 안 보내요 */
export async function grow() {
  const ok = !!(await post('/grown')).d;
  if (ok) { put(AGE, true); tell(); }
  return ok;
}
/** 아직 만 14세가 안 됐어요: 들어올 수 있는 때만 이 기기에 남기고 계정은 지워요 */
export const tooYoung = (opens: number) => { put(AGE, opens); tell(); };
export const logout = () => { post('/logout'); forget(KEY, AGE, ...MINE); };
/** login: 로그인 기한이 끝나서 서버의 계정을 못 지웠어요 */
export async function withdraw(): Promise<'ok' | 'login' | 'fail'> {
  if (!key()) return 'ok';
  const { d, error } = await post('/withdraw');
  if (d) forget(KEY, ...MINE, ...(at() === 'young' ? [] : [AGE]));
  return d ? 'ok' : error === 'login' ? 'login' : 'fail';
}
