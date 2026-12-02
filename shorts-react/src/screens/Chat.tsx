import { useEffect, useRef, useState } from 'react';
import { tt } from '../i18n';
import { Icon } from '../components/Icon';
import { playSrc, setAudioMode } from '../lib/audio';
import { aiOn, aiReact } from '../lib/callAi';
import { useActions } from '../lib/useActions';
import { useUi } from '../ui';
import { asCard, closeness, hush, ko, Marked, micMsg, PlayI, Recognition, SCENES, type Scene, type SpeechRec } from './Call';

// AI 채팅: AI 전화와 같은 대본·AI 서버를 쓰지만 채팅이 기본. 🎤를 길게 누르면(또는 눌러서 켜고 다시 누르면) 말이 글자로 바뀌어 보내져요
type Msg = { who: 'ai' | 'me'; en: string; ko?: string; audio?: string; how?: 'said' | 'typed' | 'picked'; good?: boolean; turn: number };

// 이어서 하기: 대화 중에 나가면 이 기기에 저장해 두고, 첫 화면에서 이어 해요 (음성은 빼고 글만)
type Saved = { id: string; msgs: Msg[]; k: number; hit: number[] };
const LAST_KEY = 'chat-last';
const loadLast = (): Saved | null => { try { const v = JSON.parse(localStorage.getItem(LAST_KEY) || 'null'); return v && SCENES.some((s) => s.id === v.id) ? v : null; } catch { return null; } };
const saveLast = (v: Saved | null) => { try { if (v) localStorage.setItem(LAST_KEY, JSON.stringify(v)); else localStorage.removeItem(LAST_KEY); } catch { /* 이어 하기만 못 함 */ } };
const ART = [['#f0b27a', '#c56b45'], ['#7fb3e6', '#3a6fb0'], ['#9aa6b8', '#4c566a'], ['#a7d3a6', '#4f8f5c']];
const art = (s: Scene) => { const c = ART[Math.max(0, SCENES.indexOf(s)) % ART.length]; return `linear-gradient(160deg, ${c[0]}, ${c[1]})`; };

export function Chat() {
  const [scene, setScene] = useState<Scene | null>(null);
  const [resume, setResume] = useState<Saved | null>(null);
  const [run, setRun] = useState(0);
  const [grp, setGrp] = useState('');
  const last = loadLast();
  if (scene) return <Talk key={run} scene={scene} resume={resume} onBack={() => { setScene(null); setResume(null); }} onAgain={() => { setResume(null); setRun((r) => r + 1); }} />;
  const groups = [...new Set(SCENES.map((s) => s.group))];
  const shown = SCENES.filter((s) => !grp || s.group === grp);
  const open = (s: Scene, r: Saved | null = null) => { setResume(r); setScene(s); };
  const row = (title: string, list: Scene[]) => list.length > 0 && (
    <div className="cx-sec">
      <h2>{title} <i>{list.length}</i></h2>
      <div className="cx-row">
        {list.map((s) => (
          <button key={s.id} className="cx-char" onClick={() => open(s)}>
            <span className="art" style={{ background: art(s) }}>
              <em>💬 {tt('채팅')} · 📞</em><b className="big">{s.who[0]}</b>
              <span className="nm"><b>{s.who}</b><small>{tt(s.role)}</small></span>
            </span>
            <span className="ds">{tt(s.sub)}</span>
            <span className="tags"><i className="lv">{tt(s.level)}</i><i>{tt(s.group)}</i></span>
          </button>
        ))}
      </div>
    </div>
  );
  const lastScene = last && SCENES.find((s) => s.id === last.id);
  const lastAi = last && [...last.msgs].reverse().find((m) => m.who === 'ai');
  return (
    <section className="screen cx-home">
      <h1>{tt('누구랑 이야기할까요?')}</h1>
      <p className="cx-desc">{tt('캐릭터마다 상황과 말투가 달라요. 채팅으로 하고, 원하면 전화로 바꿀 수 있어요.')}</p>
      <div className="cx-filter">
        <button className={grp ? '' : 'on'} onClick={() => setGrp('')}>{tt('전체')}</button>
        {groups.map((g) => <button key={g} className={grp === g ? 'on' : ''} onClick={() => setGrp(g)}>{tt(g)}<i>{SCENES.filter((s) => s.group === g).length}</i></button>)}
      </div>
      {row(tt('처음이라면 여기부터'), shown.filter((s) => s.level === '쉬움'))}
      {row(tt('오늘 해 볼 만한 대화'), shown.filter((s) => s.level !== '쉬움'))}
      {lastScene && last && (
        <div className="cx-sec">
          <h2>{tt('이어서 하기')} <i>1</i></h2>
          <div className="cx-resume">
            <span className="av" style={{ background: art(lastScene) }}>{lastScene.who[0]}</span>
            <span className="tx"><b>{lastScene.who} · {tt(lastScene.title)}</b>{lastAi && <small>{tt('"{t}" 에서 멈췄어요', { t: lastAi.en })}</small>}</span>
            <button onClick={() => open(lastScene, last)}>{tt('이어 하기')}</button>
          </div>
        </div>
      )}
    </section>
  );
}

function Talk({ scene, resume, onBack, onAgain }: { scene: Scene; resume: Saved | null; onBack: () => void; onAgain: () => void }) {
  const { speak, go } = useUi();
  const { logAct, findSaved, toggleSave } = useActions();
  const [msgs, setMsgs] = useState<Msg[]>(resume?.msgs ?? []);
  const [k, setK] = useState(resume?.k ?? 0);
  const [phase, setPhase] = useState<'ai' | 'me' | 'wait' | 'end'>(resume ? 'me' : 'ai');
  const [hit, setHit] = useState<number[]>(resume?.hit ?? []);
  const [typed, setTyped] = useState('');
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const [note, setNote] = useState('');
  const [micErr, setMicErr] = useState(Recognition ? '' : 'no-recognition');
  const [help, setHelp] = useState(0); // 0 닫힘, 1~3 도움 단계
  const [open, setOpen] = useState<number[]>([]); // 펼친 설명·첨삭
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

  // AI 차례: 서버가 만든 대사가 있으면 그것, 없으면 대본
  useEffect(() => {
    if (phase !== 'ai' || !turn || shown.current === k) return; // 개발 모드에서 효과가 두 번 돌아도 한 번만
    shown.current = k;
    const o = aiNext.current; aiNext.current = null;
    setMsgs((m) => [...m, { who: 'ai', en: o?.en ?? turn.ai, ko: o?.ko ?? turn.ko, audio: o?.audio, turn: k }]);
    if (o) playSrc(o.audio); else speak(turn.ai, 'en', { quiet: true });
    setPhase('me'); setHelp(0);
  }, [phase, k]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = (said: string, how: 'said' | 'typed' | 'picked') => {
    rec.current?.abort(); setListening(false); setHeard(''); heardRef.current = ''; setNote('');
    const text = said.trim();
    if (!text || phase !== 'me') return;
    const good = how !== 'picked' && turn.replies.some((r) => closeness(text, r.en) >= 0.5);
    if (how !== 'picked') setHit((h) => [...h, ...scene.mission.map((m, i) => (closeness(text, m) >= 0.8 && !h.includes(i) ? i : -1)).filter((i) => i >= 0)]);
    setMsgs((m) => [...m, { who: 'me', en: text, how, good, turn: k }]);
    setTyped(''); setHelp(0); setPhase('wait');
    const next = () => { if (!alive.current) return; if (k + 1 < scene.turns.length) { setK(k + 1); setPhase('ai'); } else setPhase('end'); };
    if (!aiOn) { setTimeout(next, 900); return; }
    const history = [...msgsRef.current, { who: 'me' as const, en: text }].map((l) => ({ who: l.who, en: l.en }));
    aiReact(scene, scene.turns[k + 1]?.ai ?? '', text, history).then((r) => {
      if (!alive.current) return;
      if (!r) { next(); return; }
      if (k + 1 < scene.turns.length) { aiNext.current = r; next(); return; }
      setMsgs((m) => [...m, { who: 'ai', en: r.en, ko: r.ko, audio: r.audio, turn: k }]); // 마지막 인사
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
  const mine = msgs.filter((m) => m.who === 'me');
  const fixes = mine.filter((m) => !m.good && m.how !== 'picked');
  const missionChips = (
    <div className="cx-card cx-mission">
      <div className="hd"><small>🎯 {tt('오늘의 미션')}</small><b>{hit.length} / {scene.mission.length}</b></div>
      <div className="chips">{scene.mission.map((m, i) => <span key={m} className={hit.includes(i) ? 'on' : ''} lang="en">{hit.includes(i) ? '✓ ' : ''}{m}</span>)}</div>
    </div>
  );
  const save = (en: string, k2: string) => { const card = asCard(en, k2); return { on: !!findSaved('s', card), go: () => toggleSave('s', card) }; };
  const better = (m: Msg) => scene.turns[m.turn]?.replies[0];
  const head = (title: string) => (
    <div className="cx-head">
      <button aria-label={tt('뒤로')} onClick={() => { rec.current?.abort(); hush(); saveLast(phase === 'me' && msgs.length ? { id: scene.id, msgs: msgs.map(({ audio: _a, ...m }) => m), k, hit } : null); onBack(); }}>‹</button>
      <b>{title}</b>
      <button aria-label={tt('전화로 바꾸기')} onClick={() => { rec.current?.abort(); hush(); go('call'); }}><Icon name="phone" /></button>
      {phase !== 'end' && <button className="end" onClick={() => { rec.current?.abort(); hush(); setPhase('end'); }}>{tt('끝내기')}</button>}
    </div>
  );

  if (phase === 'end') return (
    <section className="screen cx-live">
      {head(`${scene.who} · ${tt('대화 끝')}`)}
      <div className="cx-body">
        <h2 className="cx-h2">{tt('대화를 끝까지 해냈어요')}</h2>
        <p className="cx-desc">{tt('말로 {a}번, 글로 {b}번 보냈어요.', { a: mine.filter((m) => m.how === 'said').length, b: mine.filter((m) => m.how === 'typed').length })}</p>
        {scene.mission.length > 0 && missionChips}
        <div className="cx-stats">
          <div><b>{mine.length}</b><small>{tt('보낸 말')}</small></div>
          <div><b>{mine.filter((m) => m.how === 'said').length}</b><small>{tt('말로 보냄')}</small></div>
          <div><b>{fixes.length}</b><small>{tt('고친 표현')}</small></div>
        </div>
        {fixes.length > 0 && <small className="cx-lb">{tt('고친 표현')}</small>}
        {fixes.map((m, i) => { const b = better(m); if (!b) return null; const sv = save(b.en, b.ko); return (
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
        {scene.mission.length > 0 && missionChips}
        {msgs.map((m, i) => m.who === 'ai' ? (
          <div key={i} className="cx-ai">
            <i className="cx-av">{scene.who[0]}</i>
            <div className="col">
              <small className="nm">{scene.who} · {tt(scene.role)}</small>
              <div className="bub" lang="en"><Marked text={m.en} /></div>
              <div className="cx-acts">
                <button className="cx-ic" aria-label={tt('다시 듣기')} onClick={() => (m.audio ? playSrc(m.audio) : speak(m.en, 'en'))}><PlayI /></button>
                {ko(m.ko) && <button className={`cx-chip${open.includes(i) ? ' on' : ''}`} onClick={() => toggle(i)}>{open.includes(i) ? tt('설명 닫기') : tt('설명 보기')}</button>}
              </div>
              {open.includes(i) && (
                <div className="cx-card">
                  <small className="cx-lb">{tt('번역')}</small><p className="tr">{ko(m.ko)}</p>
                  <button className="cx-chip" onClick={() => (m.audio ? playSrc(m.audio, 0.7) : speak(m.en, 'en', { rate: 0.7 }))}>{tt('천천히 듣기')}</button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div key={i} className="cx-me">
            <small className="nm">{m.how === 'said' ? `🎤 ${tt('내가 말한 것')}` : m.how === 'typed' ? `⌨ ${tt('내가 쓴 것')}` : tt('골라서 보냄')}</small>
            <div className="bub" lang="en">{m.en}</div>
            {m.how !== 'picked' && (m.good ? <small className="ok">✓ {tt('잘 통했어요')}</small>
              : better(m) && <button className={`cx-chip${open.includes(i) ? ' on' : ''}`} onClick={() => toggle(i)}>{open.includes(i) ? tt('첨삭 닫기') : tt('첨삭 보기')}</button>)}
            {!m.good && m.how !== 'picked' && open.includes(i) && better(m) && (() => { const b = better(m)!; const sv = save(b.en, b.ko); return (
              <div className="cx-card cx-fix">
                <small className="cx-lb">{tt('이렇게 말하면 더 자연스러워요')}</small>
                <s lang="en">{m.en}</s><b lang="en">{b.en}</b>{ko(b.ko) && <p>{ko(b.ko)}</p>}
                <div className="cx-acts"><button className="cx-ic" aria-label={tt('듣기')} onClick={() => speak(b.en, 'en')}><PlayI /></button><button className={`cx-chip${sv.on ? ' on' : ''}`} onClick={sv.go}>{sv.on ? tt('담았어요') : tt('저장')}</button></div>
              </div>
            ); })()}
          </div>
        ))}
        {phase === 'wait' && <div className="cx-ai"><i className="cx-av">{scene.who[0]}</i><div className="col"><div className="bub dots"><i /><i /><i /></div></div></div>}
        {phase === 'me' && help > 0 && first && (
          <div className="cx-card cx-help">
            <div className="hd"><small>💡 {tt('막혔어요? 하나씩 열어 봐요')}</small><button onClick={() => setHelp(0)}>{tt('닫기')}</button></div>
            <small className="cx-lb">1 · {tt('무슨 뜻이에요?')}</small><p className="tr">{ko(lastAi?.ko) || tt('뜻을 아직 적지 않았어요')}</p>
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
