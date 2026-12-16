import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { tt } from '../i18n';
import { Icon } from '../components/Icon';
import { playSrc, setAudioMode } from '../lib/audio';
import { aiFix, aiOn, aiReact, type Fix } from '../lib/callAi';
import { LANGS } from '../data';
import { uiLang } from '../i18n';
import { useActions } from '../lib/useActions';
import { useUi } from '../ui';
import { asCard, closeness, hush, ko, Marked, micMsg, PlayI, Recognition, type Scene, type SpeechRec } from './Call';
import { Grab } from '../components/Layer';
import PEOPLE_RAW from '../data/people.json';

// AI 채팅: AI 전화와 같은 대본·AI 서버를 쓰지만 채팅이 기본. 🎤를 길게 누르면(또는 눌러서 켜고 다시 누르면) 말이 글자로 바뀌어 보내져요
type Msg = { who: 'ai' | 'me'; en: string; ko?: string; tr?: string; audio?: string; how?: 'said' | 'typed' | 'picked'; good?: boolean; turn: number };

// 이어서 하기: 대화 중에 나가면 이 기기에 저장해 두고, 첫 화면에서 이어 해요 (음성은 빼고 글만)
type Saved = { id: string; msgs: Msg[]; k: number };
const LAST_KEY = 'chat-last';
// AI 채팅 대화 상대 20명: 성격·말투·상황·변수(twist)를 AI에게 같이 보내요. 대본(turns)은 AI가 안 될 때와 힌트용
type Person = Scene & { age: number; from: string; sex: 'm' | 'f'; traits: string[]; talk: string[]; where: string; goals: string[]; persona: string; twist: string; colors: string[] };
const PEOPLE = (PEOPLE_RAW as unknown as Omit<Person, 'voice' | 'missionKo' | 'mins'>[]).map((p): Person => ({ ...p, voice: '', missionKo: [], mins: 3 }));
const GROUPS = ['일상', '여행', '식당·쇼핑', '회사', '병원·생활'];
const FIRST = ['p-jake', 'p-samantha', 'p-rose', 'p-carlos', 'p-olivia'].map((id) => PEOPLE.find((p) => p.id === id)!); // 쉬운 사람부터
const MAX_SAVED = 10;
const HINT_KEY = 'chat-swipe-hint'; // 위로 밀어 본 적이 있으면 안내를 안 띄워요
// 사람마다 하나씩, 최근 것부터. 예전에는 마지막 대화 하나만 저장해서(배열이 아님) 그것도 읽어요
const loadSaved = (): Saved[] => { try { const v = JSON.parse(localStorage.getItem(LAST_KEY) || '[]'); return (Array.isArray(v) ? v : [v]).filter((x) => x && Array.isArray(x.msgs) && PEOPLE.some((p) => p.id === x.id)); } catch { return []; } };
const putSaved = (id: string, v: Saved | null) => { try { localStorage.setItem(LAST_KEY, JSON.stringify([...(v ? [v] : []), ...loadSaved().filter((x) => x.id !== id)].slice(0, MAX_SAVED))); } catch { /* 이어 하기만 못 함 */ } };
// 번역: AI가 준 내 모국어 번역(tr)이 먼저, 없으면 대본 한국어(한국어 화면일 때만)
const trOf = (m?: Msg) => (m ? m.tr || ko(m.ko) || '' : '');
// 바뀐 단어만 굵게 밑줄
const Changed = ({ text, words }: { text: string; words: string[] }) => {
  const ws = words.filter((w) => text.includes(w)).sort((a, b) => b.length - a.length);
  if (!ws.length) return <>{text}</>;
  // whole words only: "an" must not mark the "an" inside "want"
  const re = new RegExp(`(?<![\\w'])(${ws.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\w'])`);
  return <>{text.split(re).map((p, i) => (ws.includes(p) ? <u key={i}>{p}</u> : p))}</>;
};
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
  const [scene, setScene] = useState<Person | null>(null);
  const [resume, setResume] = useState<Saved | null>(null);
  const [run, setRun] = useState(0);
  const [list, setList] = useState(false); // 다른 사람 보기
  const [group, setGroup] = useState('');
  const [q, setQ] = useState<string | null>(null); // null = 검색 닫힘
  if (scene) return <Talk key={run} scene={scene} resume={resume} onBack={() => { setScene(null); setResume(null); }} onAgain={() => { setResume(null); setRun((r) => r + 1); }} />;
  const open = (s: Person, r: Saved | null = null) => { setResume(r); setScene(s); };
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
          <h1>{tt('AI 채팅')}</h1>
          <button className="going" onClick={() => setList(true)}>{tt('다른 사람')}</button>
        </header>
        {saved.length > 0 && (
          // 대화 중인 친구: 얼굴과 이름, 누르면 하던 대화로
          <nav className="friends" aria-label={tt('대화 중 {n}', { n: saved.length })}>
            {saved.map((s) => { const f = PEOPLE.find((y) => y.id === s.id)!; return (
              <button key={s.id} onClick={() => open(f, s)}><Face p={f} className="av" /><span>{f.who}</span></button>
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
              onOpen={() => open(x, saved.find((s) => s.id === x.id) ?? null)} onHear={() => speak(x.turns[0].ai, 'en')} />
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
            <button key={s.id} onClick={() => open(f, s)}><Mono p={f} /><span>{f.who}</span></button>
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
            <button key={p.id} className="cx-tile" style={tint(p)} onClick={() => (v ? open(p, v) : openSheet(<Profile p={p} onStart={() => { closeLayer(); open(p); }} />))}>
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

function Talk({ scene, resume, onBack, onAgain }: { scene: Person; resume: Saved | null; onBack: () => void; onAgain: () => void }) {
  const { speak } = useUi(); // AI 전화 숨김 중: go 다시 꺼내기
  const { logAct, findSaved, toggleSave } = useActions();
  const [msgs, setMsgs] = useState<Msg[]>(resume?.msgs ?? []);
  const [k, setK] = useState(resume?.k ?? 0);
  const [phase, setPhase] = useState<'ai' | 'me' | 'wait' | 'end'>(resume ? 'me' : 'ai');
  const [typed, setTyped] = useState('');
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const [note, setNote] = useState('');
  const [micErr, setMicErr] = useState(Recognition ? '' : 'no-recognition');
  const [help, setHelp] = useState(0); // 0 닫힘, 1~3 도움 단계
  const [open, setOpen] = useState<number[]>([]); // 펼친 번역·첨삭
  const [fixes, setFixes] = useState<Record<number, Fix | 'loading' | null>>({}); // 첨삭 결과 (null = AI 실패, 대본 예시로)
  const rec = useRef<SpeechRec | null>(null);
  const heardRef = useRef('');
  const held = useRef(0);
  const alive = useRef(true);
  const shown = useRef(resume ? resume.k : -1);
  const aiNext = useRef<{ en: string; ko: string; audio: string } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const msgsRef = useRef(msgs); msgsRef.current = msgs;
  const turn = scene.turns[k];
  const lastAi = [...msgs].reverse().find((m) => m.who === 'ai');

  useEffect(() => { logAct('c'); alive.current = true; return () => { alive.current = false; rec.current?.abort(); hush(); setAudioMode('playback'); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' }); }, [msgs, help, open, heard, phase]);

  useEffect(() => { if (phase === 'end') putSaved(scene.id, null); }, [phase, scene.id]); // 끝낸 대화는 이어 하기에서 빼요

  // AI 차례: 서버가 만든 대사가 있으면 그것, 없으면 대본
  useEffect(() => {
    if (phase !== 'ai' || !turn || shown.current === k) return; // 개발 모드에서 효과가 두 번 돌아도 한 번만
    shown.current = k;
    const o = aiNext.current; aiNext.current = null;
    setMsgs((m) => [...m, { who: 'ai', en: o?.en ?? turn.ai, ko: o ? undefined : turn.ko, tr: o?.ko, audio: o?.audio, turn: k }]);
    if (o) playSrc(o.audio); else speak(turn.ai, 'en', { quiet: true });
    setPhase('me'); setHelp(0);
  }, [phase, k]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = (said: string, how: 'said' | 'typed' | 'picked') => {
    rec.current?.abort(); setListening(false); setHeard(''); heardRef.current = ''; setNote('');
    const text = said.trim();
    if (!text || phase !== 'me') return;
    const good = how !== 'picked' && turn.replies.some((r) => closeness(text, r.en) >= 0.5);
    setMsgs((m) => [...m, { who: 'me', en: text, how, good, turn: k }]);
    setTyped(''); setHelp(0); setPhase('wait');
    const next = () => { if (!alive.current) return; if (k + 1 < scene.turns.length) { setK(k + 1); setPhase('ai'); } else setPhase('end'); };
    if (!aiOn) { setTimeout(next, 900); return; }
    const history = [...msgsRef.current, { who: 'me' as const, en: text }].map((l) => ({ who: l.who, en: l.en }));
    aiReact(scene, scene.turns[k + 1]?.ai ?? '', text, history).then((r) => {
      if (!alive.current) return;
      if (!r) { next(); return; }
      if (k + 1 < scene.turns.length) { aiNext.current = r; next(); return; }
      setMsgs((m) => [...m, { who: 'ai', en: r.en, tr: r.ko, audio: r.audio, turn: k }]); // 마지막 인사
      playSrc(r.audio);
      setTimeout(() => alive.current && setPhase('end'), 2500);
    });
  };

  const start = () => {
    if (!Recognition) { setMicErr('no-recognition'); return; }
    if (!window.isSecureContext) { setMicErr('insecure'); return; }
    hush(); setAudioMode('play-and-record');
    const r = new Recognition();
    r.lang = 'en-US'; r.interimResults = true; r.continuous = true;
    r.onresult = (e) => { const t = Array.from(e.results).map((x) => x[0].transcript).join(' '); heardRef.current = t; setHeard(t); };
    r.onend = () => setListening(false);
    r.onerror = (e) => {
      setListening(false);
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'audio-capture') setMicErr(e.error);
      else if (e.error === 'no-speech') setNote(tt('말을 알아듣지 못했어요'));
      else if (e.error !== 'aborted') setNote(tt('말을 알아듣지 못했어요 ({e})', { e: e.error }));
    };
    rec.current = r;
    heardRef.current = ''; setHeard(''); setNote(''); setMicErr('');
    try { r.start(); setListening(true); } catch { setListening(false); }
  };
  const stop = () => { rec.current?.stop(); setTimeout(() => (heardRef.current.trim() ? send(heardRef.current, 'said') : (setListening(false), setNote(tt('말을 알아듣지 못했어요')))), 250); };
  const cancel = () => { rec.current?.abort(); setListening(false); setHeard(''); heardRef.current = ''; };
  // 길게 누르면 떼는 순간 보내고, 짧게 누르면 켜 둔 채 한 번 더 누를 때 보내요
  const down = () => { if (phase !== 'me') return; if (listening) { held.current = 0; stop(); } else { held.current = Date.now(); start(); } };
  const up = () => { if (held.current && Date.now() - held.current > 450) { held.current = 0; stop(); } };

  const toggle = (i: number) => setOpen((o) => (o.includes(i) ? o.filter((x) => x !== i) : [...o, i]));
  // [첨삭하기]: 처음 누를 때만 AI에 물어보고, 그다음엔 열고 닫기만
  const askFix = (i: number) => {
    toggle(i);
    if (i in fixes) return;
    const m = msgs[i];
    if (!aiOn) { setFixes((f) => ({ ...f, [i]: null })); return; }
    setFixes((f) => ({ ...f, [i]: 'loading' }));
    const history = msgs.slice(0, i).map((l) => ({ who: l.who, en: l.en }));
    aiFix(scene, m.en, m.how === 'said' ? 'said' : 'typed', history).then((r) => alive.current && setFixes((f) => ({ ...f, [i]: r })));
  };
  const langLabel = LANGS.find((l) => l.code === uiLang())?.name ?? '';
  const mine = msgs.filter((m) => m.who === 'me');
  const fixList = mine.filter((m) => m.how !== 'picked' && (!m.good || ((f) => f && f !== 'loading' && f.changed.length > 0)(fixes[msgs.indexOf(m)])));
  const save = (en: string, k2: string) => { const card = asCard(en, k2); return { on: !!findSaved('s', card), go: () => toggleSave('s', card) }; };
  const better = (m: Msg, i?: number) => { const f = i === undefined ? undefined : fixes[i]; return f && f !== 'loading' && f.better !== m.en ? { en: f.better, ko: f.tr } : scene.turns[m.turn]?.replies[0]; };
  const fixCard = (m: Msg, i: number) => {
    const f = fixes[i];
    if (f === 'loading') return <div className="cx-card cx-fx"><small className="cx-lb">{tt('첨삭하는 중…')}</small></div>;
    const b = f ? { en: f.better, ko: f.tr } : m.good ? null : scene.turns[m.turn]?.replies[0];
    const same = !b || b.en.trim().toLowerCase().replace(/[.!?]$/, '') === m.en.trim().toLowerCase().replace(/[.!?]$/, '');
    const sv = b && save(b.en, b.ko);
    return (
      <div className="cx-card cx-fx">
        <b className="hd1"><Icon name="pencil" />{tt('첨삭')}</b>
        {f && f.heard && <div className="blk heard"><small><Icon name="ear" />{tt('이렇게 들렸어요')}</small><p lang="en">{m.en.split(f.heard).flatMap((p, j) => (j ? [<b key={j}>{f.heard}</b>, p] : [p]))}</p>{f.meant && <p className="why">{tt('"{a}"가 "{b}"처럼 들렸어요. 또렷하게 한 번 더 말해 봐요.', { a: f.meant, b: f.heard })}</p>}</div>}
        {(f ? f.good : m.good) && <div className="blk good"><small><Icon name="check" />{tt('좋았어요')}</small><p>{f ? f.good : tt('뜻이 잘 통했어요!')}</p></div>}
        {b && !same && <div className="blk tip"><small><Icon name="bulb" />{tt('이렇게 쓰면 더 자연스러워요')}</small><p className="bt" lang="en"><Changed text={b.en} words={f ? f.changed : []} /></p>{f?.why ? <p className="why">{f.why}</p> : ko(b.ko) && <p className="why">{ko(b.ko)}</p>}</div>}
        {f && same && f.why && <p className="why">{f.why}</p>}
        {f === null && aiOn && <small className="cx-lb">{tt('지금은 AI 첨삭을 못 불러와서 예시 답을 보여 드려요')}</small>}
        {b && !same && sv && <div className="cx-acts"><button className="cx-chip" onClick={() => speak(b.en, 'en')}><Icon name="speak" />{tt('듣기')}</button><button className={`cx-chip${sv.on ? ' on' : ''}`} onClick={sv.go}><Icon name="mark" />{sv.on ? tt('담았어요') : tt('표현 저장')}</button></div>}
      </div>
    );
  };
  const head = (title: string) => (
    <div className="cx-head">
      <button aria-label={tt('뒤로')} onClick={() => { rec.current?.abort(); hush(); if (phase === 'me' && msgs.some((m) => m.who === 'me')) putSaved(scene.id, { id: scene.id, msgs: msgs.map(({ audio: _a, ...m }) => m), k }); onBack(); }}>‹</button>
      <b>{title}</b>
      {/* AI 전화 숨김 중: <button aria-label={tt('전화로 바꾸기')} onClick={() => { rec.current?.abort(); hush(); go('call'); }}><Icon name="phone" /></button> */}
      {phase !== 'end' && <button className="end" onClick={() => { rec.current?.abort(); hush(); setPhase('end'); }}>{tt('끝내기')}</button>}
    </div>
  );

  if (phase === 'end') return (
    <section className="screen cx-live">
      {head(`${scene.who} · ${tt('대화 끝')}`)}
      <div className="cx-body">
        <h2 className="cx-h2">{tt('대화를 끝까지 해냈어요')}</h2>
        <p className="cx-desc">{tt('말로 {a}번, 글로 {b}번 보냈어요.', { a: mine.filter((m) => m.how === 'said').length, b: mine.filter((m) => m.how === 'typed').length })}</p>
        <div className="cx-stats">
          <div><b>{mine.length}</b><small>{tt('보낸 말')}</small></div>
          <div><b>{mine.filter((m) => m.how === 'said').length}</b><small>{tt('말로 보냄')}</small></div>
          <div><b>{fixList.length}</b><small>{tt('고친 표현')}</small></div>
        </div>
        {fixList.length > 0 && <small className="cx-lb">{tt('고친 표현')}</small>}
        {fixList.map((m, i) => { const b = better(m, msgs.indexOf(m)); if (!b || b.en === m.en) return null; const sv = save(b.en, b.ko); return (
          <div key={i} className="cx-card cx-fix">
            <s lang="en">{m.en}</s><b lang="en">{b.en}</b>{ko(b.ko) && <p>{ko(b.ko)}</p>}
            <div className="cx-acts"><button className="cx-ic" aria-label={tt('듣기')} onClick={() => speak(b.en, 'en')}><PlayI /></button><button className={`cx-chip${sv.on ? ' on' : ''}`} onClick={sv.go}>{sv.on ? tt('담았어요') : tt('저장')}</button></div>
          </div>
        ); })}
      </div>
      <div className="cx-foot two">
        <button className="cx-chip" onClick={onBack}>{tt('다른 상황')}</button>
        <button className="cx-go" onClick={onAgain}>{tt('한 번 더 하기')}</button>
      </div>
    </section>
  );

  const first = turn?.replies[0];
  return (
    <section className="screen cx-live">
      {head(`${scene.who} · ${tt(scene.title)}`)}
      <div className="cx-body" ref={box}>
        {msgs.map((m, i) => m.who === 'ai' ? (
          <div key={i} className="cx-ai">
            <Face p={scene} className="cx-av" />
            <div className="col">
              <small className="nm">{scene.who} · {tt(scene.role)}</small>
              <div className="bub">
                <span lang="en"><Marked text={m.en} /></span>
                {open.includes(i) && trOf(m) && <span className="cx-tr"><small><Icon name="globe" />{tt('{l} 번역', { l: langLabel })}</small>{trOf(m)}</span>}
              </div>
              <div className="cx-acts">
                <button className="cx-ic" aria-label={tt('다시 듣기')} onClick={() => (m.audio ? playSrc(m.audio) : speak(m.en, 'en'))}><PlayI /></button>
                {trOf(m) && <button className={`cx-chip${open.includes(i) ? ' on' : ''}`} aria-expanded={open.includes(i)} onClick={() => toggle(i)}><Icon name={open.includes(i) ? 'up' : 'globe'} />{open.includes(i) ? tt('번역 닫기') : tt('번역')}</button>}
              </div>
            </div>
          </div>
        ) : (
          <div key={i} className="cx-me">
            <small className="nm">{m.how === 'said' ? <><Icon name="mic" />{tt('내가 말한 그대로')}</> : m.how === 'typed' ? `⌨ ${tt('내가 쓴 것')}` : tt('골라서 보냄')}</small>
            <div className="bub" lang="en">{m.en}</div>
            {m.how !== 'picked' && <button className={`cx-chip${open.includes(i) ? ' on' : ' pri'}`} aria-expanded={open.includes(i)} onClick={() => askFix(i)}><Icon name={open.includes(i) ? 'up' : 'pencil'} />{open.includes(i) ? tt('첨삭 닫기') : tt('첨삭하기')}</button>}
            {m.how !== 'picked' && open.includes(i) && fixCard(m, i)}
          </div>
        ))}
        {phase === 'wait' && <div className="cx-ai"><Face p={scene} className="cx-av" /><div className="col"><div className="bub dots"><i /><i /><i /></div></div></div>}
        {phase === 'me' && help > 0 && first && (
          <div className="cx-card cx-help">
            <div className="hd"><small>💡 {tt('막혔어요? 하나씩 열어 봐요')}</small><button onClick={() => setHelp(0)}>{tt('닫기')}</button></div>
            <small className="cx-lb">1 · {tt('무슨 뜻이에요?')}</small><p className="tr">{trOf(lastAi) || tt('뜻을 아직 적지 않았어요')}</p>
            {help >= 2 && <><i className="dv" /><small className="cx-lb">2 · {tt('첫 단어 힌트')}</small><b lang="en">{first.en.split(' ')[0]} ____</b></>}
            {help >= 3 && <><i className="dv" /><small className="cx-lb">3 · {tt('답 예시')}</small><b lang="en">{first.en}</b>{ko(first.ko) && <p>{ko(first.ko)}</p>}</>}
            <div className="cx-acts">
              {help >= 3 && <button className="cx-ic" aria-label={tt('듣기')} onClick={() => speak(first.en, 'en')}><PlayI /></button>}
              {help < 3 ? <button className="cx-chip" onClick={() => setHelp(help + 1)}>{tt('다음 힌트')}</button> : <button className="cx-chip" onClick={() => send(first.en, 'picked')}>{tt('이걸로 보내기')}</button>}
              <button className="cx-chip on" onClick={() => setHelp(0)}>🎤 {tt('이제 말해 볼게요')}</button>
            </div>
          </div>
        )}
        {micErr && phase === 'me' && <div className="cx-card cx-warn"><b>{micMsg(micErr)[0]}</b><small>{micMsg(micErr)[1]}</small></div>}
      </div>
      <form className="cx-foot" onSubmit={(e) => { e.preventDefault(); send(typed, 'typed'); }}>
        {listening ? <small className="cx-hint">🎤 {tt('듣고 있어요 · 손을 떼면 보내져요')}</small> : note ? <small className="cx-hint">{note}</small> : msgs.length <= 1 && phase === 'me' ? <small className="cx-hint">{tt('써도 되고, 🎤를 길게 눌러 말해도 돼요')}</small> : null}
        <div className={`cx-pill${listening ? ' rec' : ''}`}>
          {listening
            ? <p className="live" lang="en">{heard || tt('듣고 있어요…')}</p>
            : <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={tt('영어로 써 보세요')} lang="en" autoComplete="off" disabled={phase !== 'me'} />}
          {listening
            ? <button type="button" className="cx-chip" onClick={cancel}>{tt('취소')}</button>
            : <button type="button" className={`cx-ic${help ? ' on' : ''}`} aria-label={tt('도움')} disabled={phase !== 'me'} onClick={() => setHelp(help ? 0 : 1)}><Icon name="bulb" /></button>}
          <button type="button" className={`cx-ic mic${listening ? ' on' : ''}`} aria-label={listening ? tt('보내기') : tt('말하기')} disabled={phase !== 'me' || !Recognition}
            onPointerDown={down} onPointerUp={up} onPointerCancel={cancel} onContextMenu={(e) => e.preventDefault()}><Icon name="mic" /></button>
          {!listening && <button type="submit" className="cx-ic send" aria-label={tt('보내기')} disabled={phase !== 'me' || !typed.trim()}><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" /></svg></button>}
        </div>
      </form>
    </section>
  );
}
