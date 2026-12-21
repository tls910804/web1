import { useEffect, useRef, useState } from 'react';
import { tt, uiLang } from '../i18n';
import { Icon } from '../components/Icon';
import { Grab } from '../components/Layer';
import { aiFix, aiLimited, aiOn, aiSuggest, aiTranslate, type Fix, type Word } from '../lib/callAi';
import { load, put } from '../lib/chat';
import { needsEnglish } from '../lib/native';
import { leaveRoom, moveRoom, shrink, useRoom, type Me, type NoWhy, type Person } from '../lib/room';
import { useUi } from '../ui';
import { Dots, FixCard, FixWait, Foot, Hear, MicWarn, Rise, Send, useMic, Words } from './ChatParts';

// 그룹방: 모르는 사람들과 영어로 얘기하는 하루짜리 방. 들어가면 서버가 빈자리 있는 방을 무작위로 골라 줘요
const ME_KEY = 'room-me';
const SEEN_KEY = 'room-seen'; // 처음 안내를 닫았는지
const NAMES = ['Sunny', 'Mango', 'Cloud', 'Pebble', 'Coco', 'Maple', 'Pixel', 'Olive', 'Comet', 'Peach', 'Waffle', 'Breeze', 'Kiwi', 'Panda', 'Mocha', 'Star'];
const anyName = () => NAMES[Math.floor(Math.random() * NAMES.length)];
const WHY: Record<NoWhy, string> = {
  not_english: '방에는 영어만 보낼 수 있어요', length: '너무 길어요. 조금 줄여 주세요', slow: '너무 빨라요. 잠시 뒤에 다시 보내 주세요',
  full: '이 방에는 더 쓸 수 없어요', lost: '연결이 끊겨서 못 보냈어요. 다시 보내 주세요',
};
const left = (until: number) => { const m = Math.max(1, Math.round((until - Date.now()) / 6e4)); return m < 60 ? tt('{n}분 남음', { n: m }) : tt('{n}시간 남음', { n: Math.round(m / 60) }); };

/** 처음이면 별명을 무작위로 정해서 바로 들어가요 (예전 별명이 있으면 그대로) */
function loadMe(): Me {
  const v = load<Partial<Me> | null>(ME_KEY, null);
  if (v?.name) return { name: v.name, bio: v.bio ?? '', pic: v.pic ?? '' };
  const me = { name: load('room-name', '') || anyName(), bio: '', pic: '' };
  put(ME_KEY, me);
  return me;
}

export function Room({ onHome }: { onHome: () => void }) {
  const [me, setMe] = useState(loadMe);
  const [turn, setTurn] = useState(0); // 다른 방으로 가면 화면을 처음부터 다시 그려요
  const save = (m: Me) => { put(ME_KEY, m); setMe(m); };
  return <Talk key={turn} me={me} onMe={save} onBack={onHome} onMoved={() => setTurn((t) => t + 1)} />;
}

/** 얼굴: 사진이 있으면 사진, 없으면 별명 첫 글자 */
const Face = ({ name, pic, c, big }: { name: string; pic?: string; c: number; big?: boolean }) =>
  pic ? <img className={`rm-face${big ? ' big' : ''}`} src={pic} alt="" /> : <i className={`rm-face${big ? ' big' : ''}`} data-c={c % 6} aria-hidden="true">{name[0]}</i>;

/** 다른 사람 프로필 */
function Profile({ p, pic }: { p: Person; pic?: string }) {
  return (
    <div className="ct rm-pf">
      <Grab />
      <Face name={p.name} pic={pic} c={p.id} big />
      <b>{p.name}</b>
      <p>{p.bio || tt('아직 자기소개가 없어요')}</p>
    </div>
  );
}

/** 내 프로필 고치기: 사진, 별명, 자기소개 */
function EditMe({ me, onSave, onLeave }: { me: Me; onSave: (m: Me) => void; onLeave: () => void }) {
  const { toast } = useUi();
  const [m, setM] = useState(me);
  const file = useRef<HTMLInputElement>(null);
  const pick = async (f?: File) => {
    if (!f) return;
    const pic = await shrink(f).catch(() => '');
    if (pic) setM((x) => ({ ...x, pic })); else toast(tt('이 사진은 쓸 수 없어요. 다른 사진을 골라 주세요'));
  };
  return (
    <div className="ct rm-pf rm-edit">
      <Grab />
      <button className="rm-pic" aria-label={tt('프로필 사진 고르기')} onClick={() => file.current?.click()}><Face name={m.name} pic={m.pic} c={0} big /><i><Icon name="plus" /></i></button>
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      {m.pic && <button className="ct-chip quiet" onClick={() => setM({ ...m, pic: '' })}>{tt('사진 빼기')}</button>}
      <label><small>{tt('별명')}</small>
        <span className="rm-in"><input value={m.name} maxLength={12} onChange={(e) => setM({ ...m, name: e.target.value })} /><button type="button" aria-label={tt('다른 별명')} onClick={() => setM({ ...m, name: anyName() })}><Icon name="repeat" /></button></span></label>
      <label><small>{tt('자기소개')} <span>{m.bio.length}/40</span></small>
        <span className="rm-in"><input value={m.bio} maxLength={40} placeholder={tt('예: 영화 좋아하는 대학생이에요')} onChange={(e) => setM({ ...m, bio: e.target.value })} /></span></label>
      <p className="why">{tt('같은 방 사람들에게 보여요. 연락처나 얼굴이 또렷한 남의 사진은 올리지 마세요')}</p>
      <button className="rm-go" disabled={!m.name.trim()} onClick={() => onSave({ name: m.name.trim(), bio: m.bio.trim(), pic: m.pic })}>{tt('저장')}</button>
      <button className="rm-leave" onClick={onLeave}>{tt('방에서 나가기')}</button>
    </div>
  );
}

function Talk({ me, onMe, onBack, onMoved }: { me: Me; onMe: (m: Me) => void; onBack: () => void; onMoved: () => void }) {
  const { speak, openDialog, openSheet, closeLayer, toast } = useUi();
  const native = uiLang();
  const [text, setText] = useState('');
  const [draft, setDraft] = useState<{ src: string; r: { text: string; words: Word[] } | 'wait' | null } | null>(null); // 모국어로 쓴 말: 나만 보여요
  const [tr, setTr] = useState<Record<number, string | 'wait'>>({}); // 번역해 본 말
  const [shut, setShut] = useState<number[]>([]); // 번역을 접은 말
  const [fix, setFix] = useState<Record<number, Fix | 'wait' | null>>({}); // 내 말 첨삭
  const [open, setOpen] = useState<number | null>(null);
  const [sug, setSug] = useState<{ en: string; tr: string }[] | 'wait' | null>(null);
  const [moving, setMoving] = useState(false);
  const [seen, setSeen] = useState(() => load(SEEN_KEY, false));
  const picked = useRef(new Set<string>()); // 추천·번역을 그대로 보낸 말 (첨삭 안 해요)
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const alive = useRef(true);
  const mic = useMic('en', (t) => write(t));
  const r = useRoom(me, (why, t) => { setText((x) => x || t); mic.setNote(tt(WHY[why])); });
  const person = (id: number) => r.people.find((p) => p.id === id);
  const here = r.people.filter((p) => !p.gone);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { setTr({}); setShut([]); setFix({}); setOpen(null); }, [r.id]); // 방이 바뀌면 번호가 겹쳐요
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' }); }, [r.msgs.length, draft]);

  // AI에게 줄 방 상황 (첨삭·추천). 남이 한 말은 'ai', 내 말은 'me'
  const scene = { title: `A group chat with strangers. Today's question: ${r.question}`.slice(0, 80), who: 'the others', role: 'group chat friends', level: 'beginner', mission: ['small talk'] };
  const history = (upto = r.msgs.length) => {
    const h = r.msgs.slice(0, upto).slice(-6).map((m) => ({ who: m.who === r.me ? 'me' as const : 'ai' as const, en: m.text }));
    return h.length ? h : [{ who: 'ai' as const, en: r.question }];
  };

  const send = (t: string, pick = false) => {
    if (r.say(t)) { if (pick) picked.current.add(t); setText(''); setDraft(null); setSug(null); mic.setNote(''); } else { setText(t); mic.setNote(tt(WHY.lost)); }
  };
  const toEnglish = async (src: string) => {
    setText(''); setSug(null); setDraft({ src, r: 'wait' });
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
  const askFix = async (i: number) => {
    const m = r.msgs[i];
    if (open === m.id) { setOpen(null); return; }
    setOpen(m.id);
    if (fix[m.id] || !aiOn) return;
    setFix((x) => ({ ...x, [m.id]: 'wait' }));
    const got = await aiFix(scene, m.text, 'typed', history(i));
    if (alive.current) setFix((x) => ({ ...x, [m.id]: got }));
  };
  const suggest = async () => {
    setSug('wait'); mic.setNote('');
    const got = await aiSuggest(scene, history());
    if (!alive.current) return;
    setSug((s) => (s === 'wait' ? got : s));
    if (!got) mic.setNote(aiLimited ? tt('오늘 쓸 수 있는 추천을 다 썼어요. 내일 다시 써 주세요') : tt('지금은 추천할 말을 못 불러왔어요'));
  };
  const move = async () => {
    setMoving(true);
    const got = await moveRoom(me);
    if (!alive.current) return;
    setMoving(false);
    if (got === 'ok') { toast(tt('다른 방에 들어왔어요')); onMoved(); }
    else toast(got === 'none' ? tt('지금은 갈 수 있는 다른 방이 없어요. 조금 뒤에 다시 해 주세요') : got === 'limit' ? tt('오늘은 방을 더 바꿀 수 없어요') : tt('지금은 방을 못 바꿨어요. 잠시 뒤에 다시 해 주세요'));
  };
  const leave = () => openDialog(tt('방에서 나갈까요?'), tt('다시 들어오면 다른 방일 수 있어요'), [
    { label: tt('취소') },
    { label: tt('나가기'), kind: 'dark', fn: async () => { if (await leaveRoom()) onBack(); else toast(tt('지금은 나가지 못했어요. 잠시 뒤에 다시 해 주세요')); } },
  ]);
  const editMe = () => openSheet(<EditMe me={me} onSave={(m) => { closeLayer(); onMe(m); }} onLeave={() => { closeLayer(); leave(); }} />);
  const showPerson = (p: Person) => (p.id === r.me ? editMe() : openSheet(<Profile p={p} pic={r.pics[p.id]} />));

  return (
    <section className="screen ct ct-talk rm">
      <header className="ct-head">
        <button aria-label={tt('뒤로')} onClick={onBack}><Icon name="back" /></button>
        <p><b lang="en">{r.question || tt('그룹방')}</b><small role="status">{r.at === 'on' ? `${tt('{n}명', { n: here.length })} · ${left(r.until)}` : r.at === 'wait' ? tt('연결하는 중…') : ''}</small></p>
        <button className="out" disabled={moving || r.at !== 'on'} onClick={move}><Icon name="swap" />{tt('다른 방')}</button>
      </header>
      {r.at === 'on' && <div className="rm-who" role="list" aria-label={tt('방에 있는 사람')}>
        {[...here].sort((a, b) => Number(b.id === r.me) - Number(a.id === r.me)).map((p) => (
          <button key={p.id} role="listitem" className={p.on ? 'on' : ''} onClick={() => showPerson(p)}>
            <Face name={p.name} pic={r.pics[p.id]} c={p.id} />
            <small>{p.id === r.me ? tt('나') : p.name}</small>
          </button>
        ))}
      </div>}
      <div className="ct-body" ref={box} aria-live="polite">
        {!seen && r.at === 'on' && (
          <div className="ct-card rm-hi">
            <b className="ct-xhd">{tt('{n}(으)로 들어왔어요', { n: me.name })}<button aria-label={tt('닫기')} onClick={() => { put(SEEN_KEY, true); setSeen(true); }}><Icon name="close" /></button></b>
            <ul>
              <li><Icon name="globe" />{tt('영어로만 보내요. 내 언어로 쓰면 영어로 바꿔 드려요')}</li>
              <li><Icon name="shield" />{tt('전화번호, 주소, 다른 앱 아이디는 남기지 마세요')}</li>
              <li><Icon name="clock" />{tt('하루 뒤에 방이 닫히고 대화도 지워져요')}</li>
            </ul>
            <div className="ct-acts"><button className="ct-chip" onClick={editMe}><Icon name="user" />{tt('프로필 꾸미기')}</button></div>
          </div>
        )}
        {r.at === 'on' && !r.msgs.length && <p className="rm-none">{here.length < 2 ? tt('지금은 혼자 있어요. 오늘의 질문에 먼저 답을 남기면 들어온 사람이 볼 수 있어요') : tt('아직 아무 말도 없어요. 오늘의 질문에 먼저 답해 보세요')}</p>}
        {r.msgs.map((m, i) => {
          const same = r.msgs[i - 1]?.who === m.who;
          if (m.who === r.me) {
            const f = fix[m.id];
            return (
              <div key={m.id} className={`me${same ? ' same' : ''}`}>
                <div className="bub" lang="en">{m.text}</div>
                {aiOn && !picked.current.has(m.text) && (open === m.id
                  ? (f === 'wait' ? <FixWait /> : <FixCard said={m.text} f={f ?? undefined} b={f ? { en: f.better, tr: f.tr } : null} onClose={() => setOpen(null)} />)
                  : <button className={`ct-chip${f ? '' : ' quiet'}`} onClick={() => askFix(i)}><Icon name="pencil" />{f ? tt('첨삭 보기') : tt('첨삭하기')}</button>)}
              </div>
            );
          }
          const t = tr[m.id], on = !!t && !shut.includes(m.id), p = person(m.who);
          return (
            <div key={m.id} className={`ai${same ? ' same' : ''}`}>
              {same || !p ? <i className="rm-gap" /> : <button className="rm-at" aria-label={tt('{n}의 프로필', { n: p.name })} onClick={() => showPerson(p)}><Face name={p.name} pic={r.pics[p.id]} c={p.id} /></button>}
              <div>
                {!same && <small className="nm">{p?.name ?? ''}</small>}
                <button className="bub" aria-label={`${m.text} ${tt('듣기')}`} onClick={() => speak(m.text, 'en')}><span lang="en">{m.text}</span>{on && <small>{t === 'wait' ? <Dots /> : t}</small>}</button>
                {native !== 'en' && <button className="rm-tr" aria-expanded={on} disabled={t === 'wait'} onClick={() => translate(m.id, m.text)}><Icon name="globe" />{on && t !== 'wait' ? tt('번역 닫기') : tt('번역')}</button>}
              </div>
            </div>
          );
        })}
        {draft && <>
          <div className="me"><div className="bub native" lang={native}>{draft.src}</div></div>
          <div className="ct-card">
            <small className="dir">{tt('영어로 이렇게 보내시겠어요?')} · {tt('나만 보여요')}</small>
            {draft.r === 'wait' ? <Dots /> : draft.r ? <>
              <p className="ct-xbig" lang="en">{draft.r.text}</p>
              <div className="ct-acts"><button className="ct-chip pri" onClick={() => draft.r && draft.r !== 'wait' && send(draft.r.text.slice(0, 300), true)}><Send />{tt('이대로 보내기')}</button><Hear text={draft.r.text} lang="en" /><button className="ct-chip quiet" onClick={() => setDraft(null)}>{tt('취소')}</button></div>
              <Words words={draft.r.words} lang="en" />
            </> : <><p className="why">{aiLimited ? tt('오늘 쓸 수 있는 번역을 다 썼어요. 내일 다시 써 주세요') : tt('지금은 번역을 못 불러왔어요. 잠시 뒤에 다시 해 주세요')}</p><div className="ct-acts"><button className="ct-chip" onClick={() => toEnglish(draft.src)}><Icon name="repeat" />{tt('다시 시도')}</button></div></>}
          </div>
        </>}
        {(r.at === 'closed' || r.at === 'limit') && (
          <div className="ct-card rm-end"><b>{r.at === 'closed' ? tt('하루가 지나서 방이 닫혔어요') : tt('오늘은 새 방에 더 들어갈 수 없어요')}</b>
            <button className="ct-chip pri" onClick={r.at === 'closed' ? onMoved : onBack}>{r.at === 'closed' ? tt('새 방 보기') : tt('돌아가기')}</button></div>
        )}
        <MicWarn err={mic.err} />
      </div>
      <Rise on={!!sug} className="ct-xsg">
        <div className="ct-card">
          <small className="ct-xhd">{tt('이렇게 말해 보는 건 어때요?')}<button aria-label={tt('닫기')} onClick={() => setSug(null)}><Icon name="close" /></button></small>
          {sug === 'wait' ? <Dots /> : sug?.map((s) => (
            <div key={s.en} className="ct-xop">
              <button onClick={() => { setSug(null); setText(s.en); input.current?.focus(); }}><b lang="en">{s.en}</b>{s.tr && <span>{s.tr}</span>}</button>
              <button aria-label={`${s.en} ${tt('듣기')}`} onClick={() => speak(s.en, 'en')}><Icon name="speak" /></button>
            </div>
          ))}
        </div>
      </Rise>
      {(r.at === 'on' || r.at === 'wait') && <Foot value={text} onChange={setText} onSend={() => write(text)} placeholder={tt('영어로 써 보세요')} lang="en" mic={mic} max={200} busy={r.at !== 'on'} inputRef={input}
        extra={aiOn ? <button type="button" className={`ct-xhelp${sug ? ' on' : ''}`} aria-label={tt('할 말 추천')} aria-expanded={!!sug} disabled={r.at !== 'on'} onClick={() => (sug ? setSug(null) : suggest())}><Icon name="spark" /></button> : undefined} />}
    </section>
  );
}
