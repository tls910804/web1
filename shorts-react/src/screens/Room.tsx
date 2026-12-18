import { useEffect, useRef, useState } from 'react';
import { tt, uiLang } from '../i18n';
import { Icon } from '../components/Icon';
import { Grab } from '../components/Layer';
import { aiLimited, aiTranslate, type Word } from '../lib/callAi';
import { load, put } from '../lib/chat';
import { needsEnglish } from '../lib/native';
import { leaveRoom, roomNow, useRoom, type NoWhy, type Now } from '../lib/room';
import { useUi } from '../ui';
import { Dots, Foot, Hear, MicWarn, Send, useMic, Words } from './ChatParts';

// 그룹방: 모르는 사람들과 영어로 얘기하는 하루짜리 방. 방은 서버가 들어온 순서대로 정해 줘요
const NAME_KEY = 'room-name';
const NAMES = ['Sunny', 'Mango', 'Cloud', 'Pebble', 'Coco', 'Maple', 'Pixel', 'Olive', 'Comet', 'Peach', 'Waffle', 'Breeze', 'Kiwi', 'Panda', 'Mocha', 'Star'];
const WHY: Record<NoWhy, string> = {
  not_english: '방에는 영어만 보낼 수 있어요', length: '너무 길어요. 조금 줄여 주세요', slow: '너무 빨라요. 잠시 뒤에 다시 보내 주세요',
  full: '이 방에는 더 쓸 수 없어요', lost: '연결이 끊겨서 못 보냈어요. 다시 보내 주세요',
};
const left = (until: number) => { const m = Math.max(1, Math.round((until - Date.now()) / 6e4)); return m < 60 ? tt('{n}분 남음', { n: m }) : tt('{n}시간 남음', { n: Math.round(m / 60) }); };

export function Room({ onHome }: { onHome: () => void }) {
  const [name, setName] = useState(() => load(NAME_KEY, ''));
  const [inside, setInside] = useState(false);
  return inside ? <Talk name={name} onBack={() => setInside(false)} /> : <Door name={name} onHome={onHome} onEnter={(n) => { put(NAME_KEY, n); setName(n); setInside(true); }} />;
}

/** 들어가기 전: 오늘의 질문과 들어가기 버튼 하나 */
function Door({ name, onHome, onEnter }: { name: string; onHome: () => void; onEnter: (name: string) => void }) {
  const { openSheet, closeLayer } = useUi();
  const [now, setNow] = useState<Now | 'wait' | null>('wait');
  const ask = async () => { setNow('wait'); setNow(await roomNow()); };
  useEffect(() => { ask(); }, []);
  const enter = () => (name ? onEnter(name) : openSheet(<FirstTime onOk={(n) => { closeLayer(); onEnter(n); }} />));
  return (
    <section className="screen ct rm-door">
      <header className="top"><button aria-label={tt('뒤로')} onClick={onHome}><Icon name="back" /></button><h1>{tt('그룹방')}</h1></header>
      <div className="ct-card">
        {now === 'wait' ? <Dots /> : !now ? <>
          <p>{tt('지금은 그룹방에 못 들어가요. 인터넷을 확인하고 다시 해 주세요')}</p>
          <button className="ct-chip" onClick={ask}><Icon name="repeat" />{tt('다시 시도')}</button>
        </> : <>
          <div className="rm-faces" aria-hidden="true">{Array.from({ length: Math.min(4, Math.max(1, now.n)) }, (_, i) => <i key={i} className="rm-face" data-c={i}><Icon name="user" /></i>)}</div>
          <small>{tt('오늘의 질문')}</small>
          <h2 lang="en">{now.question}</h2>
          <p>{now.mine ? `${tt('{n}명이 있어요', { n: now.n })} · ${left(now.until)}` : now.n ? tt('{n}명이 있는 방에 들어가요', { n: now.n }) : tt('새 방을 열어요. 첫마디를 남겨 보세요')}</p>
          <button className="rm-go" onClick={enter}>{now.mine ? tt('이어서 얘기하기') : tt('바로 들어가기')}</button>
        </>}
      </div>
    </section>
  );
}

/** 처음 한 번만: 별명과 약속 */
function FirstTime({ onOk }: { onOk: (name: string) => void }) {
  const [i, setI] = useState(() => Math.floor(Math.random() * NAMES.length));
  return (
    <div className="ct rm-first">
      <Grab />
      <div className="who">
        <i className="rm-face" data-c={i % 6} aria-hidden="true">{NAMES[i][0]}</i>
        <p aria-live="polite"><small>{tt('방에서 쓸 별명')}</small><b>{NAMES[i]}</b></p>
        <button className="ct-chip" onClick={() => setI((i + 1) % NAMES.length)}><Icon name="repeat" />{tt('바꾸기')}</button>
      </div>
      <ul>
        <li><Icon name="globe" /><p><b>{tt('영어로만 보내요')}</b>{tt('내 언어로 쓰면 영어로 바꿔 드려요')}</p></li>
        <li><Icon name="shield" /><p><b>{tt('연락처는 쓰지 말아요')}</b>{tt('전화번호, 주소, 다른 앱 아이디를 남기지 마세요')}</p></li>
        <li><Icon name="clock" /><p><b>{tt('하루 뒤에 사라져요')}</b>{tt('방이 닫히면 대화도 함께 지워져요')}</p></li>
      </ul>
      <button className="rm-go" onClick={() => onOk(NAMES[i])}>{tt('약속하고 들어가기')}</button>
    </div>
  );
}

function Talk({ name, onBack }: { name: string; onBack: () => void }) {
  const { speak, openDialog, toast } = useUi();
  const native = uiLang();
  const [text, setText] = useState('');
  const [draft, setDraft] = useState<{ src: string; r: { text: string; words: Word[] } | 'wait' | null } | null>(null); // 모국어로 쓴 말: 나만 보여요
  const [tr, setTr] = useState<Record<number, string | 'wait'>>({}); // 번역해 본 말
  const [shut, setShut] = useState<number[]>([]); // 번역을 접은 말
  const box = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  const mic = useMic('en', (t) => write(t));
  const r = useRoom(name, (why, t) => { setText((x) => x || t); mic.setNote(tt(WHY[why])); });
  const who = (id: number) => r.people.find((p) => p.id === id)?.name ?? '';
  const here = r.people.filter((p) => !p.gone);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' }); }, [r.msgs.length, draft]);

  const send = (t: string) => {
    if (r.say(t)) { setText(''); setDraft(null); mic.setNote(''); } else { setText(t); mic.setNote(tt(WHY.lost)); }
  };
  const toEnglish = async (src: string) => {
    setText(''); setDraft({ src, r: 'wait' });
    const got = await aiTranslate(src, 'en', [...r.msgs].reverse().find((m) => m.who !== r.me)?.text);
    if (alive.current) setDraft((d) => (d?.src === src ? { src, r: got } : d));
  };
  function write(raw: string) {
    const t = raw.trim();
    if (!t) return;
    if (needsEnglish(t, native)) toEnglish(t); else send(t);
  }
  const translate = async (id: number, en: string) => {
    if (tr[id]) { setShut((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])); return; }
    setTr((x) => ({ ...x, [id]: 'wait' }));
    const got = await aiTranslate(en, 'en');
    if (!alive.current) return;
    setTr(({ [id]: _, ...x }) => (got ? { ...x, [id]: got.text } : x));
    if (!got) toast(aiLimited ? tt('오늘 쓸 수 있는 번역을 다 썼어요. 내일 다시 써 주세요') : tt('지금은 번역을 못 불러왔어요. 잠시 뒤에 다시 해 주세요'));
  };
  const leave = () => openDialog(tt('방에서 나갈까요?'), tt('다시 들어오면 다른 방일 수 있어요'), [
    { label: tt('취소') },
    { label: tt('나가기'), kind: 'dark', fn: async () => { if (await leaveRoom()) onBack(); else toast(tt('지금은 나가지 못했어요. 잠시 뒤에 다시 해 주세요')); } },
  ]);

  return (
    <section className="screen ct ct-talk rm">
      <header className="ct-head">
        <button aria-label={tt('뒤로')} onClick={onBack}><Icon name="back" /></button>
        <p><b lang="en">{r.question || tt('그룹방')}</b><small role="status">{r.at === 'on' ? `${tt('{n}명', { n: here.length })} · ${left(r.until)}` : r.at === 'wait' ? tt('연결하는 중…') : ''}</small></p>
        <button className="out" onClick={leave}>{tt('나가기')}</button>
      </header>
      <div className="ct-body" ref={box} aria-live="polite">
        {r.at === 'on' && !r.msgs.length && <p className="rm-none">{tt('아직 아무 말도 없어요. 오늘의 질문에 먼저 답해 보세요')}</p>}
        {r.msgs.map((m, i) => {
          const same = r.msgs[i - 1]?.who === m.who;
          if (m.who === r.me) return <div key={m.id} className={`me${same ? ' same' : ''}`}><div className="bub" lang="en">{m.text}</div></div>;
          const t = tr[m.id], on = !!t && !shut.includes(m.id);
          return (
            <div key={m.id} className={`ai${same ? ' same' : ''}`}>
              {same ? <i className="rm-gap" /> : <i className="rm-face" data-c={m.who % 6} aria-hidden="true">{who(m.who)[0]}</i>}
              <div>
                {!same && <small className="nm">{who(m.who)}</small>}
                <button className="bub" aria-label={`${m.text} ${tt('듣기')}`} onClick={() => speak(m.text, 'en')}><span lang="en">{m.text}</span>{on && <small>{t === 'wait' ? <Dots /> : t}</small>}</button>
                {native !== 'en' && <button className="rm-tr" aria-expanded={on} disabled={t === 'wait'} onClick={() => translate(m.id, m.text)}><Icon name="globe" />{on && t !== 'wait' ? tt('번역 닫기') : tt('번역')}</button>}
              </div>
            </div>
          );
        })}
        {draft && <>
          <div className="me"><div className="bub native" lang={native}>{draft.src}</div></div>
          <div className="ct-card">
            <small className="dir">{tt('이렇게 말해 보세요')} · {tt('나만 보여요')}</small>
            {draft.r === 'wait' ? <Dots /> : draft.r ? <>
              <p className="ct-xbig" lang="en">{draft.r.text}</p>
              <div className="ct-acts"><button className="ct-chip pri" onClick={() => draft.r && draft.r !== 'wait' && send(draft.r.text.slice(0, 300))}><Send />{tt('방에 보내기')}</button><Hear text={draft.r.text} lang="en" /></div>
              <Words words={draft.r.words} lang="en" />
            </> : <><p className="why">{aiLimited ? tt('오늘 쓸 수 있는 번역을 다 썼어요. 내일 다시 써 주세요') : tt('지금은 번역을 못 불러왔어요. 잠시 뒤에 다시 해 주세요')}</p><div className="ct-acts"><button className="ct-chip" onClick={() => toEnglish(draft.src)}><Icon name="repeat" />{tt('다시 시도')}</button></div></>}
          </div>
        </>}
        {(r.at === 'closed' || r.at === 'limit') && (
          <div className="ct-card rm-end"><b>{r.at === 'closed' ? tt('하루가 지나서 방이 닫혔어요') : tt('오늘은 새 방에 더 들어갈 수 없어요')}</b>
            <button className="ct-chip pri" onClick={onBack}>{r.at === 'closed' ? tt('새 방 보기') : tt('돌아가기')}</button></div>
        )}
        <MicWarn err={mic.err} />
      </div>
      {(r.at === 'on' || r.at === 'wait') && <Foot value={text} onChange={setText} onSend={() => write(text)} placeholder={tt('영어로 써 보세요')} lang="en" mic={mic} max={200} busy={r.at !== 'on'} />}
    </section>
  );
}
