import { useRef, useState, type CSSProperties } from 'react';
import { tt } from '../i18n';
import { Icon } from '../components/Icon';
import { loadSaved, PEOPLE, type Person } from '../lib/chat';
import { useUi } from '../ui';
import { ko, PlayI } from './Call';
import { Seg, type Mode } from './ChatParts';
import { ChatHome, type Place } from './ChatHome';
import { ChatTalk } from './ChatTalk';
import { ChatTrans } from './ChatTrans';
import { Room } from './Room';
import { Grab } from '../components/Layer';
import { Avatar } from '../components/Avatar';

// AI 채팅 탭: 첫 화면에서 대화(말할 때마다 저장돼 계속 이어져요)·번역·그룹방으로 가요. 여기는 그 사이를 오가는 곳과 대화 상대를 고르는 화면
const GROUPS = ['일상', '여행', '식당·쇼핑', '회사', '병원·생활'];
const FIRST = ['p-jake', 'p-samantha', 'p-rose', 'p-carlos', 'p-olivia'].map((id) => PEOPLE.find((p) => p.id === id)!); // 쉬운 사람부터
// 얼굴 자리 [가로 %, 세로 %, 크기 배율]: 가운데가 지금 사람, 나머지는 다음 사람들. 누르면 가운데로 와요
const SLOTS = [[50, 50, 1], [78, 26, .56], [22, 24, .44], [92, 60, .5], [8, 62, .56], [73, 80, .46], [28, 82, .5]];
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

export function Chat() {
  const [at, setAt] = useState<Place | 'home'>('home');
  const [tab, setTab] = useState<Place>('talk'); // 첫 화면에서 보던 탭
  // 대화를 열면 하던 대화로 바로. 처음이면 Jake와 짧은 예시. null = 사람 고르기
  const last = () => ({ p: PEOPLE.find((x) => x.id === loadSaved()[0]?.id) ?? FIRST[0], picked: false });
  const [who, setWho] = useState<{ p: Person; picked: boolean } | null>(last);
  const home = () => setAt('home');
  if (at === 'home') return <ChatHome tab={tab} onTab={setTab} onOpen={setAt} />;
  if (at === 'room') return <Room onHome={home} />;
  if (at === 'tr') return <ChatTrans onHome={home} onMode={setAt} />;
  if (who) return <ChatTalk key={who.p.id} p={who.p} example={!who.picked && !loadSaved().length} greet={who.picked} onBack={() => setWho(null)} onMode={setAt} />;
  return <People onHome={() => { setWho(last()); home(); }} onOpen={(p) => setWho({ p, picked: true })} onMode={setAt} />;
}

function People({ onHome, onOpen: open, onMode }: { onHome: () => void; onOpen: (p: Person) => void; onMode: (m: Mode) => void }) {
  const { openSheet, closeLayer, speak } = useUi();
  const [at, setAt] = useState(0); // 첫 화면에서 몇 번째 사람
  const from = useRef<[number, number] | null>(null); // 손가락을 댄 곳 (옆이나 위아래로 밀면 다음 사람)
  const [list, setList] = useState(false); // 다른 사람 보기
  const [group, setGroup] = useState('');
  const [q, setQ] = useState<string | null>(null); // null = 검색 닫힘
  const saved = loadSaved();
  if (!list) {
    // 첫 화면: 가운데 얼굴이 지금 사람. 하던 대화가 먼저, 다음은 쉬운 5명(하루에 한 명씩 돌려 시작), 그다음 나머지
    const day = Math.floor(Date.now() / 864e5) % FIRST.length;
    const order = [...new Set([...saved.map((s) => PEOPLE.find((x) => x.id === s.id)!), ...FIRST.slice(day), ...FIRST.slice(0, day), ...PEOPLE])];
    const pick = (i: number) => order[((i % order.length) + order.length) % order.length];
    const p = pick(at), hi = p.turns[0].ai, mean = ko(p.turns[0].ko), v = saved.some((s) => s.id === p.id);
    const around = SLOTS.map((slot, i) => ({ x: pick(at + i), slot, i })).sort((a, b) => (a.x.id < b.x.id ? -1 : 1)); // 순서를 고정해야 얼굴이 미끄러지듯 움직여요
    return (
      <section className="screen cx-hero" style={tint(p)}
        onPointerDown={(e) => { from.current = [e.clientX, e.clientY]; }}
        onPointerCancel={() => { from.current = null; }}
        onPointerUp={(e) => {
          if (!from.current) return;
          const dx = e.clientX - from.current[0], dy = e.clientY - from.current[1], d = Math.abs(dx) > Math.abs(dy) ? dx : dy;
          from.current = null;
          if (Math.abs(d) > 40) setAt(at + (d < 0 ? 1 : -1));
        }}>
        <header><button aria-label={tt('뒤로')} onClick={onHome}><Icon name="back" /></button><Seg mode="talk" onMode={onMode} /></header>
        <div className="stage">
          <div className="phone" aria-hidden="true"><i /><b>9:41</b></div>
          <article className="note" key={p.id}>
            <Avatar id={p.id} />
            <div><b>{p.who}</b><p lang="en">{hi}</p>{mean && <small>{mean}</small>}</div>
            <button onClick={() => speak(hi, 'en')} aria-label={tt('듣기')}><PlayI /></button>
          </article>
          <div className="note goal" key={`${p.id}g`}><i /><span>{tt(p.goals[0])}</span><em data-l={p.level}>{tt(p.level)}</em></div>
        </div>
        <nav className="faces" aria-label={tt('누구랑 얘기할까요?')}>
          {around.map(({ x, slot: [l, t, k], i }) => (
            <button key={x.id} className={saved.some((s) => s.id === x.id) ? 'on' : ''} aria-label={x.who} aria-current={i === 0} onClick={() => setAt(at + i)}
              style={{ left: `${l}%`, top: `${t}%`, transform: `translate(-50%,-50%) scale(${k})`, zIndex: i ? 1 : 2 }}><Avatar id={x.id} /></button>
          ))}
        </nav>
        <h2>{tt(p.title)}</h2>
        <p className="line">{p.who} · {p.age} · {tt(p.role)}</p>
        <button className="cx-main" onClick={() => open(p)}>{v ? tt('이어서 대화하기') : tt('바로 대화하기')}</button>
        <button className="going" onClick={() => setList(true)}>{tt('다른 사람')}</button>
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
            <button key={s.id} onClick={() => open(f)}><Avatar id={f.id} /><span>{f.who}</span></button>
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

// 사람을 누르면 올라오는 창: 성격·말투·오늘의 상황·내 목표·첫마디. 변수(twist)는 미리 말하지 않아요
function Profile({ p, onStart }: { p: Person; onStart: () => void }) {
  return (
    <div className="cx-pf">
      <Grab />
      <div className="who"><Avatar id={p.id} className="av" /><span><b>{p.who} · {p.age}</b><small>{tt(p.role)} · {p.from}</small></span></div>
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
