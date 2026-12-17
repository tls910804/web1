import { useEffect, useRef, useState } from 'react';
import { tt, uiLang } from '../i18n';
import { Icon } from '../components/Icon';
import { playSrc } from '../lib/audio';
import { aiFix, aiLimited, aiOn, aiReact, aiSuggest, aiTranslate, type Word } from '../lib/callAi';
import { loadSaved, putSaved, type Msg, type Person } from '../lib/chat';
import { needsEnglish } from '../lib/native';
import { useActions } from '../lib/useActions';
import { useUi } from '../ui';
import { closeness, hush, ko, Marked } from './Call';
import { DemoCap, DemoTalk, DEMO_SUG, useDemo } from './ChatDemo';
import { Dots, Foot, Hear, MicWarn, Rise, SaveSentence, Seg, Send, useMic, Words, type Mode } from './ChatParts';

// 대본이 끝나도 대화는 이어져요. 그때 AI에게 주는 안내
const FREE = 'React to what they said, then ask one new easy question that fits this chat. Do not say goodbye.';
const IDLE = 20000; // 이만큼 안 쓰면 할 말을 추천해요 (상대 말 한 번에 한 번만)

// 바뀐 단어만 굵게
const Changed = ({ text, words }: { text: string; words: string[] }) => {
  const ws = words.filter((w) => text.includes(w)).sort((a, b) => b.length - a.length);
  if (!ws.length) return <>{text}</>;
  // whole words only: "an" must not mark the "an" inside "want"
  const re = new RegExp(`(?<![\\w'])(${ws.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\w'])`);
  return <>{text.split(re).map((p, i) => (ws.includes(p) ? <u key={i}>{p}</u> : p))}</>;
};
const plain = (s: string) => s.trim().toLowerCase().replace(/[.!?]$/, '');
type Draft = { src: string; r: { text: string; words: Word[] } | 'wait' | null };

/** AI와 대화. 말할 때마다 이 기기에 저장해서 다음에 그대로 이어져요. example: 처음 온 사람이면 움직이는 예시를 먼저 보여 줘요 */
export function ChatTalk({ p, example, greet, onBack, onMode }: { p: Person; example: boolean; greet: boolean; onBack: () => void; onMode: (m: Mode) => void }) {
  const { speak } = useUi();
  const { logAct } = useActions();
  const [old] = useState(() => loadSaved().find((s) => s.id === p.id));
  const [msgs, setMsgs] = useState<Msg[]>(() => old?.msgs ?? [{ who: 'ai', en: p.turns[0].ai, ko: p.turns[0].ko, turn: 0 }]);
  const [k, setK] = useState(old?.k ?? 0); // 대본의 어디쯤인지. 대본 길이를 넘으면 AI가 혼자 이어가요
  const [wait, setWait] = useState(false);
  const [text, setText] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null); // 모국어로 쓴 말: 아직 안 보냈어요
  const [sug, setSug] = useState<{ en: string; tr: string }[] | 'wait' | null>(null);
  const [open, setOpen] = useState<number | null>(null); // 펼친 첨삭 (한 번에 하나)
  const [fixing, setFixing] = useState<number | null>(null);
  const [focus, setFocus] = useState(false);
  const [used, setUsed] = useState(false); // 버튼을 눌렀으면 예시는 더 안 보여 줘요
  const alive = useRef(true);
  const idled = useRef(-1);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const native = uiLang();
  const demo = example && !old && msgs.length === 1 && !focus && !used && !text && !draft && native !== 'en';
  const d = useDemo(demo);
  const mic = useMic('en', (t) => write(t, 'said'));
  const last = [...msgs].reverse().find((m) => m.who === 'ai')!;
  const history = (n = msgs.length) => msgs.slice(0, n).map((l) => ({ who: l.who, en: l.en }));

  useEffect(() => {
    alive.current = true;
    if (greet && !old) speak(p.turns[0].ai, 'en', { quiet: true });
    return () => { alive.current = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (msgs.some((m) => m.who === 'me')) putSaved({ id: p.id, msgs, k }); }, [msgs, k, p.id]);
  // 새 말이 오면 맨 아래로. 예시는 높이가 서서히 자라서 매 화면마다 따라가요
  useEffect(() => {
    const down = () => box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' });
    down();
    const t = setTimeout(down, 480); // 추천 칸이 다 펼쳐진 뒤 한 번 더
    return () => clearTimeout(t);
  }, [msgs.length, draft, sug, wait]);
  useEffect(() => { if (open !== null) box.current?.querySelector('.me:not(.ct-r)>.ct-card.fix')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [open, fixing]);
  useEffect(() => {
    if (!demo) return;
    let id = 0, t0 = performance.now();
    const f = (t: number) => { const el = box.current; if (el) { const g = el.scrollHeight - el.clientHeight - el.scrollTop; if (g > 0.5) el.scrollTop += Math.max(1, g * (1 - Math.exp((t0 - t) / 110))); } t0 = t; id = requestAnimationFrame(f); };
    id = requestAnimationFrame(f);
    return () => { cancelAnimationFrame(id); box.current?.scrollTo({ top: 0 }); };
  }, [demo]);
  // 한동안 안 쓰면 할 말을 추천
  useEffect(() => {
    if (demo || wait || text || draft || sug || mic.listening || idled.current === msgs.length) return;
    const t = setTimeout(() => { if (document.visibilityState === 'visible') { idled.current = msgs.length; suggest(); } }, IDLE);
    return () => clearTimeout(t);
  }, [demo, wait, text, draft, sug, mic.listening, msgs.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const scripted = () => (p.turns[k]?.ai === last.en ? p.turns[k].replies : []).map((r) => ({ en: r.en, tr: ko(r.ko) || '' }));
  const suggest = async () => {
    setUsed(true); setSug('wait'); mic.setNote('');
    const r = (await aiSuggest(p, history())) ?? scripted();
    if (!alive.current) return;
    setSug((s) => (s === 'wait' ? (r.length ? r : null) : s)); // 기다리는 동안 닫았으면 그대로
    if (!r.length) mic.setNote(tt('지금은 추천할 말을 못 불러왔어요'));
  };
  const translate = async (src: string) => {
    setDraft({ src, r: 'wait' });
    const r = await aiTranslate(src, 'en', last.en);
    if (alive.current) setDraft((x) => (x?.src === src ? { src, r } : x));
  };
  /** 입력칸이나 마이크에서 온 말: 모국어가 섞였으면 영어 문장부터 보여 줘요 */
  const write = (raw: string, how: 'said' | 'typed') => {
    const t = raw.trim();
    if (!t || wait) return;
    setText(''); setSug(null); mic.setNote('');
    if (needsEnglish(t, native)) translate(t); else send(t, how);
  };
  const send = async (en: string, how: Msg['how'], src?: string) => {
    if (wait) return;
    const t = p.turns[k], me: Msg = { who: 'me', en, how, src, turn: k, good: how !== 'picked' && !!t?.replies.some((r) => closeness(en, r.en) >= 0.5) };
    const first = !msgs.some((m) => m.who === 'me');
    const before = msgs, next = p.turns[k + 1];
    setDraft(null); setSug(null); setOpen(null); setWait(true); setMsgs([...before, me]);
    const r = aiOn ? await aiReact(p, next?.ai ?? FREE, en, [...history(), { who: 'me', en }]) : await new Promise<null>((ok) => setTimeout(() => ok(null), 900));
    if (!alive.current) { // 답을 기다리다 나갔으면 저장만
      if (r || next) putSaved({ id: p.id, msgs: [...before, me, r ? { who: 'ai', en: r.en, tr: r.ko, turn: k + 1 } : { who: 'ai', en: next.ai, ko: next.ko, turn: k + 1 }], k: k + 1 });
      return;
    }
    setWait(false);
    if (!r && !next) { // 대본도 끝났고 AI도 안 되면: 보낸 말을 입력칸에 돌려줘요
      setMsgs(before); setText(en);
      mic.setNote(aiLimited ? tt('오늘 쓸 수 있는 AI 대화를 다 썼어요. 내일 이어서 해요') : tt('지금은 답을 못 받았어요. 잠시 뒤에 다시 보내 주세요'));
      return;
    }
    if (first) logAct('c');
    setMsgs((m) => [...m, r ? { who: 'ai', en: r.en, tr: r.ko, audio: r.audio, turn: k + 1 } : { who: 'ai', en: next.ai, ko: next.ko, turn: k + 1 }]);
    setK(k + 1);
    if (r) playSrc(r.audio); else speak(next.ai, 'en', { quiet: true });
  };
  // [첨삭하기]: 처음 누를 때만 AI에 물어보고 대화와 같이 저장해요
  const askFix = async (i: number) => {
    if (open === i) { setOpen(null); return; }
    setOpen(i);
    const m = msgs[i];
    if (m.fix || !aiOn || fixing !== null) return;
    setFixing(i);
    const r = await aiFix(p, m.en, m.how === 'said' ? 'said' : 'typed', history(i));
    if (!alive.current) return;
    setFixing(null);
    if (r) setMsgs((l) => l.map((x, j) => (j === i ? { ...x, fix: r } : x)));
  };
  const fixCard = (m: Msg, i: number) => {
    if (fixing === i) return <div className="ct-card fix"><b className="ct-xhd"><Icon name="pencil" />{tt('첨삭하는 중…')}</b><Dots /></div>;
    const f = m.fix, r0 = p.turns[m.turn]?.replies[0];
    const b = f ? { en: f.better, tr: f.tr } : m.good || !r0 ? null : { en: r0.en, tr: ko(r0.ko) || '' }; // AI가 안 되면 대본의 예시 답
    const same = !!b && plain(b.en) === plain(m.en);
    return (
      <div className="ct-card fix hi">
        <b className="ct-xhd"><Icon name="pencil" />{tt('첨삭')}<button aria-label={tt('첨삭 닫기')} onClick={() => setOpen(null)}><Icon name="up" /></button></b>
        {f?.heard && f.meant && <p className="heard"><Icon name="ear" />{tt('"{a}"가 "{b}"처럼 들렸어요. 또렷하게 한 번 더 말해 봐요.', { a: f.meant, b: f.heard })}</p>}
        {b && !same
          ? <div className="ct-xtip"><small>{f ? tt('이렇게 쓰면 더 자연스러워요') : tt('답 예시')}</small><p lang="en"><Changed text={b.en} words={f?.changed ?? []} /></p><p className="why">{f?.why || b.tr}</p></div>
          : (f || m.good) ? <div className="ct-xtip"><small>{tt('좋았어요')}</small><p className="why">{f?.good || f?.why || tt('뜻이 잘 통했어요!')}</p></div> : null}
        {!f && <p className="why">{tt('지금은 첨삭을 못 불러왔어요. 잠시 뒤에 다시 눌러 주세요')}</p>}
        {b && <div className="ct-acts"><Hear text={b.en} lang="en" /><SaveSentence text={b.en} mean={b.tr} lang="en" /></div>}
        <Words words={f?.words} lang="en" />
      </div>
    );
  };

  const face = <span className="ct-face" style={{ background: `linear-gradient(${p.colors[0]}, ${p.colors[1]})` }} aria-hidden="true">{p.who[0]}</span>;
  const list = demo ? (d.sg ? DEMO_SUG() : null) : sug;
  return (
    <section className="screen ct ct-talk">
      <header className="ct-head">
        <button aria-label={tt('뒤로')} onClick={() => { hush(); onBack(); }}><Icon name="back" /></button>
        <Seg mode="talk" onMode={(m) => { hush(); onMode(m); }} /><span />
      </header>
      {demo ? <DemoCap at={d.cap} /> : <p className="ct-who">{p.who} · {tt(p.title)}</p>}
      <div className={`ct-body${demo && d.fade ? ' fade' : ''}`} ref={box} aria-live={demo ? 'off' : 'polite'}>
        {msgs.map((m, i) => m.who === 'ai' ? (
          <div key={i} className="ai">
            {face}
            <button className="bub" aria-label={`${m.en} ${tt('다시 듣기')}`} onClick={() => (m.audio ? playSrc(m.audio) : speak(m.en, 'en'))}><span lang="en"><Marked text={m.en} /></span>{(m.tr || ko(m.ko)) && <small>{m.tr || ko(m.ko)}</small>}</button>
          </div>
        ) : (
          <div key={i} className="me">
            <div className="bub"><span lang="en">{m.en}</span>{m.src && <small>{m.src}</small>}</div>
            {m.how !== 'picked' && (open === i ? fixCard(m, i) : <button className={`ct-chip${i === msgs.length - 2 || m.fix ? '' : ' quiet'}`} onClick={() => askFix(i)}><Icon name="pencil" />{m.fix ? tt('첨삭 보기') : tt('첨삭하기')}</button>)}
          </div>
        ))}
        {demo && <DemoTalk d={d} face={face} />}
        {wait && <div className="ai">{face}<div className="bub" role="status" aria-label={tt('답을 쓰는 중')}><Dots /></div></div>}
        {draft && <>
          <div className="me"><div className="bub native" lang={native}>{draft.src}</div></div>
          <div className="ct-card">
            <small className="dir">{tt('이렇게 말해 보세요')}</small>
            {draft.r === 'wait' ? <Dots /> : draft.r ? <>
              <p className="ct-xbig" lang="en">{draft.r.text}</p>
              <div className="ct-acts"><button className="ct-chip pri" onClick={() => draft.r && draft.r !== 'wait' && send(draft.r.text.slice(0, 200), 'picked', draft.src)}><Send />{tt('이대로 보내기')}</button><Hear text={draft.r.text} lang="en" /></div>
              <Words words={draft.r.words} lang="en" />
            </> : <><p className="why">{aiLimited ? tt('오늘 쓸 수 있는 번역을 다 썼어요. 내일 다시 써 주세요') : tt('지금은 번역을 못 불러왔어요. 잠시 뒤에 다시 해 주세요')}</p><div className="ct-acts"><button className="ct-chip" onClick={() => translate(draft.src)}><Icon name="repeat" />{tt('다시 시도')}</button></div></>}
          </div>
        </>}
        <MicWarn err={mic.err} />
      </div>
      <Rise on={!!list} className="ct-xsg">
        <div className="ct-card">
          <small className="ct-xhd">{tt('이렇게 말해 보는 건 어때요?')}<button aria-label={tt('닫기')} onClick={() => setSug(null)}><Icon name="close" /></button></small>
          {list === 'wait' ? <Dots /> : list?.map((s, i) => (
            <div key={s.en} className={`ct-xop${demo && d.hit && i === 1 ? ' hit' : ''}`}>
              <button onClick={() => { setUsed(true); setSug(null); setText(s.en); input.current?.focus(); }}><b lang="en">{s.en}</b>{s.tr && <span>{s.tr}</span>}</button>
              <button aria-label={`${s.en} ${tt('듣기')}`} onClick={() => speak(s.en, 'en')}><Icon name="speak" /></button>
            </div>
          ))}
        </div>
      </Rise>
      <Foot value={demo ? d.typed : text} onChange={setText} onSend={() => write(text, 'typed')} placeholder={tt('영어로 써 보세요')} lang="en" mic={mic} max={200} busy={wait} inputRef={input} pressed={demo && d.tap === 'send'}
        onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        extra={<button type="button" className={`ct-xhelp${(demo ? d.bulb : sug) ? ' on' : ''}${demo && d.tap === 'bulb' ? ' ct-tap' : ''}`} aria-label={tt('할 말 추천')} aria-expanded={!!sug} disabled={wait} onClick={() => (sug ? setSug(null) : suggest())}><Icon name="bulb" /></button>} />
    </section>
  );
}
