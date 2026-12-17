import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { tt } from '../i18n';
import { Icon } from '../components/Icon';
import { load, loadSaved, PEOPLE, put, type Person, type Saved } from '../lib/chat';
import { useUi } from '../ui';
import { ko, PlayI } from './Call';
import { Seg, type Mode } from './ChatParts';
import { ChatTalk } from './ChatTalk';
import { ChatTrans } from './ChatTrans';
import { Grab } from '../components/Layer';

// AI 채팅: 대화(말할 때마다 저장돼 계속 이어져요)와 번역, 두 가지예요. 여기는 둘을 바꾸는 곳과 대화 상대를 고르는 화면
const GROUPS = ['일상', '여행', '식당·쇼핑', '회사', '병원·생활'];
const FIRST = ['p-jake', 'p-samantha', 'p-rose', 'p-carlos', 'p-olivia'].map((id) => PEOPLE.find((p) => p.id === id)!); // 쉬운 사람부터
const HINT_KEY = 'chat-swipe-hint'; // 위로 밀어 본 적이 있으면 안내를 안 띄워요
const MODE_KEY = 'chat-mode';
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
// 사진이 생기기 전까지: 사람 색 동그라미 + 이름 첫 글자
const Mono = ({ p }: { p: Person }) => <span className="cx-mono" style={tint(p)} aria-hidden="true">{p.who[0]}</span>;
// 사진 자리: 사진이 생기기 전까지 사람 색 + 사람 모양
const Face = ({ p, className }: { p: Person; className: string }) => (
  <span className={`cx-face ${className}`} style={{ background: `linear-gradient(${p.colors[0]}, ${p.colors[1]})` }} aria-hidden="true">
    <svg viewBox="0 0 100 100"><circle cx="50" cy="42" r="18" /><circle cx="50" cy="105" r="40" /></svg>
  </span>
);

export function Chat() {
  const [mode, setMode] = useState<Mode>(() => (load<Mode>(MODE_KEY, 'talk') === 'tr' ? 'tr' : 'talk'));
  // 탭을 열면 하던 대화로 바로. 처음이면 Jake와 움직이는 예시. null = 사람 고르기
  const [who, setWho] = useState<{ p: Person; picked: boolean } | null>(() => ({ p: PEOPLE.find((x) => x.id === loadSaved()[0]?.id) ?? FIRST[0], picked: false }));
  const onMode = (m: Mode) => { put(MODE_KEY, m); setMode(m); };
  if (mode === 'tr') return <ChatTrans onMode={onMode} />;
  if (who) return <ChatTalk key={who.p.id} p={who.p} example={!who.picked && !loadSaved().length} greet={who.picked} onBack={() => setWho(null)} onMode={onMode} />;
  return <People onOpen={(p) => setWho({ p, picked: true })} onMode={onMode} />;
}

function People({ onOpen: open, onMode }: { onOpen: (p: Person) => void; onMode: (m: Mode) => void }) {
  const { openSheet, closeLayer, speak } = useUi();
  const [at, setAt] = useState(0); // 첫 화면에서 몇 번째 사람
  const [dy, setDy] = useState<number | null>(null); // 끌고 있는 거리 (null = 손 뗌)
  const [fly, setFly] = useState<number | null>(null); // 카드가 날아가는 중: 목표 거리
  const [hint, setHint] = useState(() => { try { return !localStorage.getItem(HINT_KEY); } catch { return false; } });
  const deck = useRef<HTMLDivElement>(null);
  const last = useRef({ y: 0, t: 0, v: 0, y0: 0 }); // 손가락 위치·속도 (빠르게 튕기면 짧게 밀어도 넘어가요)
  const moved = useRef(false); // 끌었으면 손 뗄 때 버튼이 눌리지 않게
  const wheelAt = useRef(0);
  const step = useRef<(d: number) => void>(() => {});
  step.current = () => {}; // 첫 화면일 때만 아래에서 채워요
  useEffect(() => {
    // 컴퓨터: 키보드 위아래 화살표
    const k = (e: KeyboardEvent) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') step.current(e.key === 'ArrowDown' ? 1 : -1); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  const [list, setList] = useState(false); // 다른 사람 보기
  const [group, setGroup] = useState('');
  const [q, setQ] = useState<string | null>(null); // null = 검색 닫힘
  const saved = loadSaved();
  if (!list) {
    // 첫 화면: 사람 한 명 = 카드 한 장. 하던 대화가 먼저, 다음은 쉬운 5명(하루에 한 명씩 돌려 시작), 그다음 나머지.
    // 위로 밀면 카드가 날아가고 뒤 카드가 앞으로, 아래로 내리면 이전 카드가 위에서 내려와요
    const day = Math.floor(Date.now() / 864e5) % FIRST.length;
    const order = [...new Set([...saved.map((s) => PEOPLE.find((x) => x.id === s.id)!), ...FIRST.slice(day), ...FIRST.slice(0, day), ...PEOPLE])];
    const pick = (i: number) => order[((i % order.length) + order.length) % order.length];
    const H = deck.current?.clientHeight || 600;
    const go = (d: number) => {
      if (fly !== null) return;
      setFly(d > 0 ? -(H + 40) : H + 16);
      setTimeout(() => { setAt((i) => i + d); setFly(null); }, 320);
      if (hint) { setHint(false); try { localStorage.setItem(HINT_KEY, '1'); } catch { /* 안내만 또 보여요 */ } }
    };
    step.current = go;
    const off = fly ?? dy ?? 0, k = Math.min(1, Math.abs(off) / H);
    // 자리마다 모양: 지금 카드, 뒤에 깔린 다음 카드, 위에 숨은 이전 카드
    const pose = (role: 'cur' | 'next' | 'prev') =>
      role === 'cur' ? (off < 0 ? `translateY(${off}px)` : `translateY(${12 * k}px) scale(${1 - 0.06 * k})`)
      : role === 'next' ? (off < 0 ? `translateY(${12 * (1 - k)}px) scale(${0.94 + 0.06 * k})` : 'translateY(12px) scale(.94)')
      : `translateY(calc(${off > 0 ? off : 0}px - 100% - 16px))`; // 카드 높이 기준이라 화면 크기가 바뀌어도 위로 완전히 숨어요
    const cards = ([['prev', pick(at - 1)], ['cur', pick(at)], ['next', pick(at + 1)]] as const).filter(([r, x], _, a) => r === 'cur' || x.id !== a[1][1].id);
    return (
      <section className="screen cx-hero" onWheel={(e) => { if (Math.abs(e.deltaY) < 20 || Date.now() - wheelAt.current < 600) return; wheelAt.current = Date.now(); go(e.deltaY > 0 ? 1 : -1); }}>
        <header>
          <Seg mode="talk" onMode={onMode} />
          <button className="going" onClick={() => setList(true)}>{tt('다른 사람')}</button>
        </header>
        {saved.length > 0 && (
          // 대화 중인 친구: 얼굴과 이름, 누르면 하던 대화로
          <nav className="friends" aria-label={tt('대화 중 {n}', { n: saved.length })}>
            {saved.map((s) => { const f = PEOPLE.find((y) => y.id === s.id)!; return (
              <button key={s.id} onClick={() => open(f)}><Face p={f} className="av" /><span>{f.who}</span></button>
            ); })}
          </nav>
        )}
        <div className="deck" ref={deck}
          onPointerDown={(e) => { if (fly !== null) return; last.current = { y: e.clientY, t: e.timeStamp, v: 0, y0: e.clientY }; moved.current = false; setDy(0); }}
          onPointerMove={(e) => {
            if (dy === null) return;
            const d = e.clientY - last.current.y0, L = last.current;
            L.v = (e.clientY - L.y) / Math.max(1, e.timeStamp - L.t); L.y = e.clientY; L.t = e.timeStamp;
            if (Math.abs(d) > 8 && !moved.current) { moved.current = true; e.currentTarget.setPointerCapture(e.pointerId); }
            setDy(d);
          }}
          onPointerUp={() => { const v = last.current.v; if (dy !== null && (Math.abs(dy) > H * 0.25 || (Math.abs(v) > 0.5 && Math.abs(dy) > 30))) go(dy < 0 ? 1 : -1); setDy(null); }}
          onPointerCancel={() => setDy(null)}
          onClickCapture={(e) => { if (moved.current) { e.stopPropagation(); moved.current = false; } }}>
          {[...cards].sort((a, b) => (a[1].id < b[1].id ? -1 : 1)).map(([role, x]) => (
            <Card key={x.id} p={x} v={saved.find((s) => s.id === x.id)} hint={hint && role === 'cur'} front={role === 'cur'}
              style={{ transform: pose(role), zIndex: role === 'prev' ? 3 : role === 'cur' ? 2 : 1, transition: dy !== null ? 'none' : undefined }}
              onOpen={() => open(x)} onHear={() => speak(x.turns[0].ai, 'en')} />
          ))}
        </div>
      </section>
    );
  }
  const word = (q ?? '').trim().toLowerCase();
  const going = (p: Person) => saved.find((x) => x.id === p.id);
  const found = PEOPLE.filter((p) => (!group || p.group === group) && (!word || [p.who, p.role, p.title, p.sub, ...p.traits].some((t) => `${t} ${tt(t)}`.toLowerCase().includes(word))))
    .sort((a, b) => Number(!!going(b)) - Number(!!going(a))); // 하던 대화가 맨 위
  return (
    <section className="screen cx-home cx-list">
      <div className="cx-bar">
        <button className="rd" aria-label={tt('뒤로')} onClick={() => { setList(false); setQ(null); }}><Icon name="back" /></button>
        <h1>{tt('다른 사람')}</h1>
        <button className="rd" aria-label={tt('검색')} aria-expanded={q !== null} onClick={() => setQ(q === null ? '' : null)}><Icon name="search" /></button>
      </div>
      {q !== null && <input className="cx-find" type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={tt('이름이나 상황으로 찾기')} aria-label={tt('검색')} />}
      {saved.length > 0 && (
        // 대화 중인 친구: 누르면 하던 대화로
        <nav className="cx-going" aria-label={tt('대화 중 {n}', { n: saved.length })}>
          {saved.map((s) => { const f = PEOPLE.find((y) => y.id === s.id)!; return (
            <button key={s.id} onClick={() => open(f)}><Mono p={f} /><span>{f.who}</span></button>
          ); })}
        </nav>
      )}
      <h2 className="cx-ask">{tt('누구랑 얘기할까요?')}</h2>
      <div className="cx-chips">
        {['', ...GROUPS].map((g) => <button key={g} className={`cx-chip${group === g ? ' on' : ''}`} aria-pressed={group === g} onClick={() => setGroup(g)}>{g ? tt(g) : tt('전체')}</button>)}
      </div>
      {found.length ? (
        <div className="cx-grid">
          {found.map((p) => { const v = going(p); return (
            <button key={p.id} className="cx-tile" style={tint(p)} onClick={() => (v ? open(p) : openSheet(<Profile p={p} onStart={() => { closeLayer(); open(p); }} />))}>
              <i className={v ? 'go' : ''} data-l={p.level}>{v ? tt('이어 하기') : tt(p.level)}</i>
              <b>{p.who} <small>{p.age}</small></b>
              <span>{tt(p.role)} · {tt(p.title)}</span>
            </button>
          ); })}
        </div>
      ) : <p className="cx-none">{tt('찾는 사람이 없어요')}</p>}
    </section>
  );
}

// 첫 화면 카드 한 장: 사진 자리(지금은 남색) + 이름·성격·첫마디·버튼. 앞에 있는 카드만 누를 수 있어요
function Card({ p, v, hint, front, style, onOpen, onHear }: { p: Person; v?: Saved; hint: boolean; front: boolean; style: CSSProperties; onOpen: () => void; onHear: () => void }) {
  const en = p.turns[0].ai, mean = ko(p.turns[0].ko);
  return (
    <article className="cx-pc" style={style} aria-hidden={!front} {...(front ? {} : { inert: '' })}>
      <h2><b>{p.who}</b> {p.age}</h2>
      <p className="line">{tt(p.role)} · {tt(p.title)}</p>
      <div className="chips">{p.traits.map((t) => <i key={t}>{tt(t)}</i>)}</div>
      <div className="greet">
        <div className="hd"><small>{tt('{who}의 첫마디', { who: p.who })}</small><button onClick={onHear}><PlayI />{tt('듣기')}</button></div>
        <p lang="en">{en}</p>
        {mean && <p className="mean">{mean}</p>}
      </div>
      <button className="cx-main" onClick={onOpen}>{v ? tt('이어서 대화하기') : tt('바로 대화하기')}</button>
      {hint && <p className="hint"><Icon name="up" />{tt('위로 밀면 다음 사람')}</p>}
    </article>
  );
}

// 사람을 누르면 올라오는 창: 성격·말투·오늘의 상황·내 목표·첫마디. 변수(twist)는 미리 말하지 않아요
function Profile({ p, onStart }: { p: Person; onStart: () => void }) {
  return (
    <div className="cx-pf">
      <Grab />
      <div className="who"><Face p={p} className="av" /><span><b>{p.who} · {p.age}</b><small>{tt(p.role)} · {p.from}</small></span></div>
      <div className="tags">{p.traits.map((t) => <i key={t}>{tt(t)}</i>)}</div>
      <small className="lb">{tt('이렇게 말해요')}</small>
      <div className="tags talk" lang="en">{p.talk.map((t) => <i key={t}>{t}</i>)}</div>
      <div className="sit">
        <small className="lb">{tt('오늘의 상황')}</small>
        <p>{tt(p.where)}</p>
        <small className="lb goal">{tt('내 목표')}</small>
        <ul>{p.goals.map((g) => <li key={g}>{tt(g)}</li>)}</ul>
        <p className="tw">{tt('대화 중에 예상 못 한 일이 하나 생겨요. 당황하지 말고 대답해 보세요!')}</p>
      </div>
      <small className="lb">{tt('{who}의 첫마디', { who: p.who })}</small>
      <p className="first" lang="en">{p.turns[0].ai}</p>
      <button className="cx-go" onClick={onStart}>{tt('채팅으로 시작')}</button>
    </div>
  );
}
