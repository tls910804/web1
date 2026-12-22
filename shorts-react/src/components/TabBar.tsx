import { useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { tt, uiLang } from '../i18n';
import { useStore } from '../store';
import { sfx } from '../lib/sfx';
import { todayCount } from '../lib/srs';
import { useUi } from '../ui';
import type { Screen } from '../types';
import { Icon } from './Icon';

const TABS: { id: Screen; label: string; icon: 'compass' | 'play' | 'phone' | 'chat' | 'moon' | 'book' | 'mark' | 'chart' | 'user' }[] = [
  { id: 'feed', label: '둘러보기', icon: 'compass' },
  // AI 전화 탭은 잠시 숨겼어요(Call.tsx와 라우트는 그대로). 다시 넣으려면 아래 줄 주석과 App.tsx의 SurpriseCall, Chat·Vocab의 전화 버튼 주석을 풀면 돼요.
  // { id: 'call', label: 'AI 전화', icon: 'phone' },
  { id: 'chat', label: 'AI 채팅', icon: 'chat' },
  // 이야기 탭도 잠시 뺐어요(Story.tsx와 라우트는 그대로). 다시 넣으려면 아래 줄 주석만 풀면 돼요.
  // { id: 'story', label: '이야기', icon: 'book' },
  // 쉼 탭은 잠시 뺐어요(화면 코드 Rest.tsx와 라우트는 그대로). 다시 넣으려면 아래 줄 주석만 풀면 돼요.
  // { id: 'rest', label: '쉼', icon: 'moon' },
  { id: 'vocab', label: '단어장', icon: 'book' },
  { id: 'saved', label: '배울래요', icon: 'mark' },
  { id: 'settings', label: '마이', icon: 'user' },
];

export const TAB_SCREENS: Screen[] = ['feed', 'shorts', 'shorts2', 'call', 'rest', 'story', 'saved', 'stats', 'settings', 'vocab', 'chat', 'para'];

export function TabBar() {
  const { screen, go } = useUi();
  const { state } = useStore();
  const n = todayCount(state);
  const at = TABS.findIndex((t) => screen === t.id || (t.id === 'feed' && (screen === 'shorts' || screen === 'shorts2' || screen === 'para')) || (t.id === 'settings' && screen === 'stats'));
  const bar = useRef<HTMLElement>(null);
  const from = useRef<number | null>(null); // 손가락이 처음 닿은 x
  const dragged = useRef(false);
  const [press, setPress] = useState(false);
  const [over, setOver] = useState<number | null>(null); // 끄는 동안 손가락 아래의 탭
  const put = (i: number) => bar.current?.style.setProperty('--i', String(i));
  useLayoutEffect(() => put(Math.max(0, at)), [at]);

  // 아이폰 탭 바처럼: 누른 채 옆으로 밀면 알약이 따라오고, 놓은 자리의 탭이 열려요
  const down = (e: PointerEvent) => { if (!e.isPrimary || e.button) return; from.current = e.clientX; dragged.current = false; setPress(true); };
  const move = (e: PointerEvent) => {
    if (from.current === null || (!dragged.current && Math.abs(e.clientX - from.current) < 8)) return;
    if (!dragged.current) { dragged.current = true; bar.current!.setPointerCapture(e.pointerId); }
    const r = bar.current!.getBoundingClientRect();
    const x = Math.min(TABS.length - 1, Math.max(0, ((e.clientX - r.left) / r.width) * TABS.length - 0.5));
    put(x); setOver(Math.round(x));
  };
  const end = (open: boolean) => {
    if (dragged.current && from.current !== null) {
      const to = open && over !== null ? over : at;
      put(Math.max(0, to));
      if (to !== at && to >= 0) { sfx('tap'); go(TABS[to].id); }
    }
    from.current = null; setPress(false); setOver(null);
    setTimeout(() => { dragged.current = false; }); // 끈 뒤에 따라오는 click 한 번만 막아요
  };
  return (
    <nav ref={bar} className={`tabs${uiLang() === 'ko' ? '' : ' long'}${press ? ' press' : ''}${over !== null ? ' drag' : ''}`} style={{ '--n': TABS.length } as CSSProperties}
      onPointerDown={down} onPointerMove={move} onPointerUp={() => end(true)} onPointerCancel={() => end(false)} onPointerLeave={() => { if (!dragged.current) end(false); }}
      onClickCapture={(e) => { if (dragged.current) e.stopPropagation(); }}>
      {(at >= 0 || over !== null) && <span className="tab-ind" aria-hidden="true" />}
      {TABS.map((t, i) => (
        <button key={t.id} className={`tab${(over ?? at) === i ? ' on' : ''}`} aria-current={at === i ? 'page' : undefined} onClick={() => { if (at !== i) sfx('tap'); go(t.id); }}>
          <span className="ico">
            <Icon name={t.icon} />
            {t.id === 'saved' && n > 0 && <span className="badge" key={n}>{n}</span>}
          </span>
          <span className="tx">{tt(t.label)}</span>
        </button>
      ))}
    </nav>
  );
}
