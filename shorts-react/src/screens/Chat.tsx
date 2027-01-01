import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { tt } from '../i18n';
import { Icon } from '../components/Icon';
import { loadSaved, PEOPLE, type Person } from '../lib/chat';
import { useStore } from '../store';
import { useUi } from '../ui';
import { Tabs, type Place } from './ChatHome';
import { ChatTalk } from './ChatTalk';
import { ChatTrans } from './ChatTrans';
import { cameTo } from '../lib/login';
import type { Dm } from '../lib/room';
import { Grab } from '../components/Layer';
import { Avatar, personPic } from '../components/Avatar';

// 그룹방 화면(shadcn/ui 부품 포함)은 그룹방을 열 때만 받아요
type RoomKit = typeof import('./Room');
let kit: RoomKit | undefined;
function WithRoom({ tabs, children }: { tabs: ReactNode; children: (k: RoomKit) => ReactNode }) {
  const [, draw] = useState(0);
  const [fail, setFail] = useState(false);
  useEffect(() => { let on = true; if (!kit) import('./Room').then((k) => { kit = k; if (on) draw(1); }, () => on && setFail(true)); return () => { on = false; }; }, []);
  if (kit) return <>{children(kit)}</>;
  return (
    <section className="screen ct ct-tab">
      {tabs}
      <div className="ct-body">{fail && <div className="ct-card"><p>{tt('지금은 채팅에 못 들어가요. 인터넷을 확인하고 다시 해 주세요')}</p><div className="ct-acts"><button className="ct-chip pri" onClick={() => location.reload()}>{tt('다시 시도')}</button></div></div>}</div>
    </section>
  );
}

// AI 채팅 탭: 위쪽 탭으로 대화(말할 때마다 저장돼 계속 이어져요)·번역·그룹방을 오가요. 여기는 그 사이를 오가는 곳과 대화 상대를 고르는 화면
// 고르기 화면에 보이는 8명(남 4, 여 4). 다른 12명은 대본만 남겨 둬서 하던 대화는 그대로 이어져요
const SHOWN = ['p-samantha', 'p-jake', 'p-olivia', 'p-ethan', 'p-mia', 'p-liam', 'p-priya', 'p-noah'];
const GROUPS = ['일상', '여행', '식당·쇼핑', '회사', '병원·생활'];
// 사람 색 (사진 자리 바탕)
const tint = (p: Person) => ({ '--c0': p.colors[0], '--c1': p.colors[1], '--deep': deep(p.colors[1]) }) as CSSProperties;
// 카드 아래 글씨 바탕: 같은 색을 진하고 선명하게. 노랑은 검게 섞으면 국방색이 돼서 주황 쪽으로 살짝 옮겨요
function deep(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
  let h = !d ? 220 : mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = d ? (h * 60 + 360) % 360 : h;
  if (h > 15 && h < 75) h = h < 40 ? 22 : 34; // 주황·노랑은 어둡게 하면 갈색이 돼서 붉은 쪽으로
  return `hsl(${Math.round(h)} 68% 46%)`;
}

/** 배우는 언어를 바꾸면 처음부터 다시 그려요 (대화와 방이 언어마다 달라요) */
export function Chat() {
  const learn = useStore().state.learn[0];
  return <Tab key={learn} learn={learn} />;
}

let next: Place | undefined; // 전체 화면에서 골라 들어온 자리 (번역)
export const openAt = (p: Place) => { next = p; };
let shown = false; // 돌아온 뒤 그룹방을 한 번 보여 줬는지
function Tab({ learn }: { learn: string }) {
  const [at, setAt] = useState<Place | 'list'>(() => next ?? (cameTo === 'chat' && !shown ? 'room' : 'talk')); // 로그인하고 막 돌아왔으면 그룹방부터
  useEffect(() => { shown = true; next = undefined; }, []);
  const [dm, setDm] = useState<Dm | undefined>(); // 열어 둔 1대1 방
  // 대화를 열면 하던 대화로 바로. 처음이면 사람 고르기(null)부터
  const last = () => { const p = PEOPLE.find((x) => x.id === loadSaved(learn)[0]?.id); return p ? { p, picked: false } : null; };
  const [who, setWho] = useState<{ p: Person; picked: boolean } | null>(last);
  const open = (p: Place | 'list') => { setDm(undefined); setAt(p); };
  const openDm = (d: Dm) => { setDm(d); setAt('room'); };
  const tabs = <Tabs tab={at === 'list' ? 'room' : at} onTab={(p) => { setWho((w) => (w ? { ...w, picked: false } : last())); open(p); }} />;
  if (at === 'list') return <WithRoom tabs={tabs}>{({ RoomList }) => <RoomList tabs={tabs} onRoom={() => open('room')} onDm={openDm} />}</WithRoom>;
  if (at === 'room') return <WithRoom tabs={tabs}>{({ Room }) => <Room key={dm?.room ?? 'group'} tabs={tabs} learn={dm ? dm.learn ?? 'en' : learn} dm={dm} onList={() => open('list')} onDm={openDm} />}</WithRoom>;
  if (at === 'tr') return <ChatTrans tabs={tabs} />;
  if (who) return <ChatTalk key={who.p.id} tabs={tabs} p={who.p} learn={learn} greet={who.picked} onBack={() => setWho(null)} />;
  return <People tabs={tabs} learn={learn} onOpen={(p) => setWho({ p, picked: true })} />;
}

/** 사람 고르기: 하던 대화가 없거나 대화에서 뒤로 가면 나와요 */
function People({ tabs, learn, onOpen: open }: { tabs: ReactNode; learn: string; onOpen: (p: Person) => void }) {
  const { openSheet, closeLayer } = useUi();
  const [group, setGroup] = useState('');
  const [q, setQ] = useState<string | null>(null); // null = 검색 닫힘
  const saved = loadSaved(learn);
  const word = (q ?? '').trim().toLowerCase();
  const going = (p: Person) => saved.find((x) => x.id === p.id);
  const found = PEOPLE.filter((p) => (SHOWN.includes(p.id) || going(p)) && (!group || p.group === group) && (!word || [p.who, p.role, p.title, p.sub, ...p.traits].some((t) => `${t} ${tt(t)}`.toLowerCase().includes(word))))
    .sort((a, b) => Number(!!going(b)) - Number(!!going(a)) || SHOWN.indexOf(a.id) - SHOWN.indexOf(b.id)); // 하던 대화가 맨 위, 나머지는 SHOWN 순서
  return (
    <section className="screen cx-home cx-list">
      <div className="cx-top">
        {tabs}
        <button className="rb" aria-label={tt('검색')} aria-expanded={q !== null} onClick={() => setQ(q === null ? '' : null)}><Icon name={q === null ? 'search' : 'close'} /></button>
      </div>
      {saved.length > 0 && (
        // 대화 중인 친구: 누르면 하던 대화로
        <nav className="cx-going" aria-label={tt('대화 중 {n}', { n: saved.length })}>
          {saved.map((s) => { const f = PEOPLE.find((y) => y.id === s.id)!; return (
            <button key={s.id} onClick={() => open(f)}><Avatar id={f.id} /><span>{f.who}</span></button>
          ); })}
        </nav>
      )}
      {q !== null && <input className="cx-find" type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={tt('이름이나 상황으로 찾기')} aria-label={tt('검색')} />}
      <div className="cx-chips">
        {['', ...GROUPS].map((g) => <button key={g} className={`cx-chip${group === g ? ' on' : ''}`} aria-pressed={group === g} onClick={() => setGroup(g)}>{g ? tt(g) : tt('전체')}</button>)}
      </div>
      {found.length ? (
        <div className="cx-grid">
          {found.map((p) => { const v = going(p), pic = personPic(p.id); return (
            <button key={p.id} className="cx-tile" style={tint(p)} onClick={() => (v ? open(p) : openSheet(<Profile p={p} onStart={() => { closeLayer(); open(p); }} />))}>
              <span className="ph">{pic && <img src={pic} alt="" loading="lazy" />}{v && <i>{tt('이어 하기')}</i>}</span>
              <b>{p.who} <small>{p.age}</small></b>
              <small>{tt(p.role)} · {tt(p.title)}</small>
            </button>
          ); })}
        </div>
      ) : <p className="cx-none">{tt('찾는 사람이 없어요')}</p>}
    </section>
  );
}

// 사람을 누르면 올라오는 창: 누구인지 → 오늘의 상황 → 내 목표 → 시작. 첫마디는 채팅을 열면 바로 나와서 여기선 안 보여 줘요
function Profile({ p, onStart }: { p: Person; onStart: () => void }) {
  return (
    <div className="cx-pf">
      <Grab />
      <div className="who"><Avatar id={p.id} className="av" /><span><b>{p.who} <small>{p.age}</small></b><span>{[p.role, ...p.traits].map((t) => tt(t)).join(' · ')}</span></span></div>
      <p>{tt(p.where)}</p>
      <div className="goal">
        <b>{tt('내 목표')}</b>
        <ul>{p.goals.map((g) => <li key={g}>{tt(g)}</li>)}</ul>
      </div>
      <button className="cx-go" onClick={onStart}>{tt('채팅으로 시작')}</button>
    </div>
  );
}
