import { useEffect, useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { tt, uiLang } from '../i18n';
import { load } from '../lib/chat';
import { cameBack, finishLogin, goLogin, logout, useGate, withdraw, type From } from '../lib/login';
import type { Me } from '../lib/room';
import { useUi } from '../ui';

// 로그인과 내 계정: 그룹방(Room.tsx)과 마이 탭이 같이 써요. 마이 탭은 처음부터 받는 화면이라 shadcn 부품은 안 써요

// 구글이 정한 로고라 앱 색으로 바꾸지 않아요
export const GOOGLE = <svg viewBox="0 0 48 48" width="20" height="20" className="tw:size-5" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg>;
/** 이용약관과 개인정보처리방침 열기 */
export const openDoc = (page: 'terms' | 'privacy') => open(`https://langshorts.com/${page}.html?lang=${uiLang()}`, '_blank', 'noopener');

const NO_LOGIN = { no: '로그인을 취소했어요', fail: '로그인하지 못했어요. 잠시 뒤에 다시 해 주세요' };
/** 로그인 버튼 하나의 일. from: 끝나고 돌아올 곳. err는 막 돌아왔는데 로그인이 안 됐을 때의 이유 */
export function useLogin(from: From) {
  const [busy, setBusy] = useState(!!cameBack);
  const [err, setErr] = useState('');
  useEffect(() => {
    let off = false;
    if (cameBack) finishLogin().then((no) => { if (!off) { setBusy(false); if (no) setErr(tt(NO_LOGIN[no])); } });
    const back = (e: PageTransitionEvent) => { if (e.persisted) setBusy(false); }; // 구글 화면에서 뒤로 왔어요
    addEventListener('pageshow', back);
    return () => { off = true; removeEventListener('pageshow', back); };
  }, []);
  const start = () => { setBusy(true); setErr(''); goLogin(from).catch(() => { setBusy(false); setErr(tt(NO_LOGIN.fail)); }); };
  return { busy, err, start };
}

const QUIT = { ok: '탈퇴했어요', login: '로그인 기한이 끝났어요. 다시 로그인한 뒤 탈퇴해 주세요', fail: '지금은 탈퇴하지 못했어요. 잠시 뒤에 다시 해 주세요' };
/** 로그아웃과 탈퇴를 물어보는 창 */
export function useAccount() {
  const { toast, openDialog } = useUi();
  return {
    askOut: () => openDialog(tt('로그아웃할까요?'), `${tt('이 기기에서 대화 목록과 프로필이 사라져요. 다시 로그인하면 돌아와요')}\n${tt('공부 기록은 그대로 남아요')}`, [{ label: tt('취소'), kind: 'light' }, { label: tt('로그아웃'), kind: 'dark', fn: () => { logout(); toast(tt('로그아웃했어요')); } }]),
    askQuit: () => openDialog(tt('탈퇴할까요?'), `${tt('프로필, 대화 목록, 차단한 사람을 지우고 모든 방에서 나가요. 되돌릴 수 없어요')}\n${tt('공부 기록은 그대로 남아요')}`, [{ label: tt('취소'), kind: 'light' }, { label: tt('탈퇴하기'), kind: 'dark', fn: async () => toast(tt(QUIT[await withdraw()])) }]),
  };
}

const Line = ({ icon, title, sub, children }: { icon: 'user' | 'shield'; title: string; sub: string; children?: ReactNode }) => (
  <div className="my-item">
    <span className="my-ic" style={{ color: 'var(--sub)', background: 'color-mix(in srgb, var(--sub) 13%, transparent)' }}><Icon name={icon} /></span>
    <span className="my-tx"><b>{title}</b><small>{sub}</small></span>
    {children}
  </div>
);

/** 마이 탭 맨 위의 내 계정. 탈퇴하기는 자주 안 쓰니 아래 '기타'에 있어요 (Quit) */
export function Account() {
  const gate = useGate();
  const { askOut } = useAccount();
  if (gate === 'login') return <SignIn />;
  if (gate === 'young') return <Card><Young /></Card>;
  // 나이를 아직 안 물은 사람의 별명은 앱이 임시로 지은 것일 수 있어서 안 보여 줘요
  const name = gate === 'ok' && load<Partial<Me> | null>('room-me', null)?.name;
  return (
    <Card>
      <Line icon="user" title={name || tt('로그인했어요')} sub={name ? tt('로그인했어요') : gate === 'age' ? tt('그룹방에 처음 들어갈 때 별명과 생년월일을 물어요') : tt('그룹방에 들어갈 수 있어요')}>
        <button className="my-out" onClick={askOut}>{tt('로그아웃')}</button>
      </Line>
    </Card>
  );
}
/** 마이 탭 '기타'의 탈퇴하기. 로그인했을 때만 보여요 */
export function Quit() {
  const gate = useGate();
  const { askQuit } = useAccount();
  if (gate !== 'ok' && gate !== 'age') return null;
  return (
    <button className="my-item" onClick={askQuit}>
      <span className="my-ic" style={{ color: 'var(--sub)', background: 'color-mix(in srgb, var(--sub) 13%, transparent)' }}><Icon name="user" /></span>
      <span className="my-tx"><b>{tt('탈퇴하기')}</b><small>{tt('그룹방 계정만 지워요. 공부 기록은 그대로 남아요')}</small></span>
      <span className="my-chev"><Icon name="chev" /></span>
    </button>
  );
}
const Card = ({ children }: { children: ReactNode }) => <div className="my-card list my-acct">{children}</div>;

/** 버튼 하나만 둬요 (사용자 결정). 약관은 마이 탭 맨 아래와 그룹방 로그인 화면에 있어요 */
function SignIn() {
  const { busy, err, start } = useLogin('settings');
  return (
    <div className="my-login">
      <button className="my-google" disabled={busy} onClick={start}>{GOOGLE}{tt('Google로 계속하기')}</button>
      <p role="status">{err}</p>
    </div>
  );
}
/** 만 14세가 안 된 사람. 인터넷이 끊겨 못 지운 계정이 있으면 여기서도 지워요 */
function Young() {
  useEffect(() => { withdraw(); }, []);
  return <Line icon="shield" title={tt('아직 그룹방에 들어갈 수 없어요')} sub={tt('그룹방은 만 14세부터 쓸 수 있어요. AI 채팅과 번역은 그대로 쓸 수 있어요')} />;
}
