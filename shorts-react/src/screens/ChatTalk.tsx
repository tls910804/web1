import { useEffect, useRef, useState, type ReactNode } from 'react';
import { tt, uiLang } from '../i18n';
import { Avatar } from '../components/Avatar';
import { Icon } from '../components/Icon';
import { aiFix, aiLimited, aiOn, aiReact, aiSuggest, aiTranslate, type Word } from '../lib/callAi';
import { loadSaved, putSaved, turnsOf, type Msg, type Person } from '../lib/chat';
import { needsLearn } from '../lib/native';
import { cut } from '../lib/paraText';
import { langIn, langTag } from '../lib/text';
import { useActions } from '../lib/useActions';
import { sfx } from '../lib/sfx';
import { useUi } from '../ui';
import { closeness, hush, ko } from './Call';
import { AskTip, Dots, FixCard, FixWait, Foot, Hear, keepKeyboard, MicWarn, Rise, Send, Tappable, useMic, WordPeek, Words } from './ChatParts';

// 대본이 끝나도 대화는 이어져요. 그때 AI에게 주는 안내
const FREE = 'React to what they said, then ask one new easy question that fits this chat. Do not say goodbye.';
const IDLE = 20000; // 이만큼 안 쓰면 할 말을 추천해요 (상대 말 한 번에 한 번만)

/** 대본 답과 얼마나 비슷한지 (0~1) */
const near = (said: string, ref: string, learn: string) => {
  if (learn === 'en') return closeness(said, ref);
  const words = (s: string) => cut(s.toLowerCase(), learn).filter((w) => /[\p{L}\p{N}]/u.test(w));
  const a = new Set(words(said)), b = words(ref);
  return b.length ? b.filter((w) => a.has(w)).length / b.length : 0;
};

type Draft = { src: string; r: { text: string; words: Word[] } | 'wait' | null };

/** AI와 대화. 말할 때마다 이 기기에 저장해서 다음에 그대로 이어져요. 처음이면 입력칸 위에 추천 답을 띄워 둬요 */
export function ChatTalk({ tabs, p, learn, greet, onBack }: { tabs: ReactNode; p: Person; learn: string; greet: boolean; onBack: () => void }) {
  const { speak } = useUi();
  const { logAct } = useActions();
  const [turns] = useState(() => turnsOf(p, learn)); // 배우는 말로 된 대본
  const scene = learn === 'en' ? p : { ...p, learn, mission: p.goals }; // 연습할 표현은 영어뿐이라 다른 말은 목표를 보내요
  const [old] = useState(() => loadSaved(learn).find((s) => s.id === p.id));
  const [msgs, setMsgs] = useState<Msg[]>(() => old?.msgs ?? [{ who: 'ai', en: turns[0].en, ko: turns[0].ko, tr: turns[0].tr, turn: 0 }]);
  const [k, setK] = useState(old?.k ?? 0); // 대본의 어디쯤인지. 대본 길이를 넘으면 AI가 혼자 이어가요
  const [wait, setWait] = useState(false);
  const [text, setText] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null); // 모국어로 쓴 말: 아직 안 보냈어요
  const [sug, setSug] = useState<{ en: string; tr: string }[] | 'wait' | null>(() => (old ? null : turns[0].replies.slice(0, 3).map((r) => ({ en: r.en, tr: r.tr || ko(r.ko) || '' })))); // 첫 추천은 대본에서 (AI를 안 써요)
  const [open, setOpen] = useState<number | null>(null); // 펼친 첨삭 (한 번에 하나)
  const [fixing, setFixing] = useState<number | null>(null);
  const alive = useRef(true);
  const idled = useRef(old ? -1 : 1); // 첫 추천을 닫았으면 바로 또 띄우지 않아요
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const native = uiLang();
  const mic = useMic(learn, (t) => write(t, 'said'));
  const last = [...msgs].reverse().find((m) => m.who === 'ai')!;
  const history = (n = msgs.length) => msgs.slice(0, n).map((l) => ({ who: l.who, en: l.en }));

  useEffect(() => {
    alive.current = true;
    if (greet && !old) speak(turns[0].en, learn, { quiet: true });
    return () => { alive.current = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (msgs.some((m) => m.who === 'me')) putSaved({ id: p.id, msgs, k, lang: learn }); }, [msgs, k, p.id]);
  // 새 말이 오면 맨 아래로
  useEffect(() => {
    const down = () => box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' });
    down();
    const t = setTimeout(down, 480); // 추천 칸이 다 펼쳐진 뒤 한 번 더
    return () => clearTimeout(t);
  }, [msgs.length, draft, sug, wait]);
  useEffect(() => { if (open !== null) box.current?.querySelector('.me:not(.ct-r)>.ct-card.fix')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [open, fixing]);
  // 한동안 안 쓰면 할 말을 추천
  useEffect(() => {
    if (wait || text || draft || sug || mic.listening || idled.current === msgs.length) return;
    const t = setTimeout(() => { if (document.visibilityState === 'visible') { idled.current = msgs.length; suggest(); } }, IDLE);
    return () => clearTimeout(t);
  }, [wait, text, draft, sug, mic.listening, msgs.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const scripted = () => (turns[k]?.en === last.en ? turns[k].replies : []).map((r) => ({ en: r.en, tr: r.tr || ko(r.ko) || '' }));
  const suggest = async () => {
    setSug('wait'); mic.setNote('');
    const r = (await aiSuggest(scene, history())) ?? scripted();
    if (!alive.current) return;
    setSug((s) => (s === 'wait' ? (r.length ? r : null) : s)); // 기다리는 동안 닫았으면 그대로
    if (!r.length) mic.setNote(tt('지금은 추천할 말을 못 불러왔어요'));
  };
  const translate = async (src: string) => {
    setDraft({ src, r: 'wait' });
    const r = await aiTranslate(src, learn, last.en);
    if (alive.current) setDraft((x) => (x?.src === src ? { src, r } : x));
  };
  /** 입력칸이나 마이크에서 온 말: 모국어가 섞였으면 배우는 말로 바꾼 문장부터 보여 줘요 */
  const write = (raw: string, how: 'said' | 'typed') => {
    const t = raw.trim();
    if (!t || wait) return;
    setText(''); setSug(null); mic.setNote('');
    if (needsLearn(t, native, learn)) translate(t); else send(t, how);
  };
  const send = async (en: string, how: Msg['how'], src?: string) => {
    if (wait) return;
    const t = turns[k], me: Msg = { who: 'me', en, how, src, turn: k, good: how !== 'picked' && !!t?.replies.some((r) => near(en, r.en, learn) >= 0.5) };
    const first = !msgs.some((m) => m.who === 'me');
    const before = msgs, next = turns[k + 1];
    setDraft(null); setSug(null); setOpen(null); setWait(true); setMsgs([...before, me]);
    const r = aiOn ? await aiReact(scene, next?.en ?? FREE, en, [...history(), { who: 'me', en }], true) : await new Promise<null>((ok) => setTimeout(() => ok(null), 900));
    if (!alive.current) { // 답을 기다리다 나갔으면 저장만
      if (r || next) putSaved({ id: p.id, msgs: [...before, me, r ? { who: 'ai', en: r.en, tr: r.ko, turn: k + 1 } : { who: 'ai', en: next.en, ko: next.ko, tr: next.tr, turn: k + 1 }], k: k + 1, lang: learn });
      return;
    }
    setWait(false);
    if (!r && !next) { // 대본도 끝났고 AI도 안 되면: 보낸 말을 입력칸에 돌려줘요
      setMsgs(before); setText(en);
      mic.setNote(aiLimited ? tt('오늘 쓸 수 있는 AI 대화를 다 썼어요. 내일 이어서 해요') : tt('지금은 답을 못 받았어요. 잠시 뒤에 다시 보내 주세요'));
      return;
    }
    if (first) logAct('c');
    sfx('get');
    setMsgs((m) => [...m, r ? { who: 'ai', en: r.en, tr: r.ko, turn: k + 1 } : { who: 'ai', en: next.en, ko: next.ko, tr: next.tr, turn: k + 1 }]);
    setK(k + 1);
  };
  // [첨삭하기]: 처음 누를 때만 AI에 물어보고 대화와 같이 저장해요
  const askFix = async (i: number) => {
    if (open === i) { setOpen(null); return; }
    setOpen(i);
    const m = msgs[i];
    if (m.fix?.grammar !== undefined || !aiOn || fixing !== null) return; // 문법 설명이 없던 때 받은 첨삭은 한 번 새로 받아요
    setFixing(i);
    const r = await aiFix(scene, m.en, m.how === 'said' ? 'said' : 'typed', history(i));
    if (!alive.current) return;
    setFixing(null);
    if (r) setMsgs((l) => l.map((x, j) => (j === i ? { ...x, fix: r } : x)));
  };
  const fixCard = (m: Msg, i: number) => {
    if (fixing === i) return <FixWait />;
    const f = m.fix, r0 = turns[m.turn]?.replies[0];
    const b = f ? { en: f.better, tr: f.tr } : m.good || !r0 ? null : { en: r0.en, tr: r0.tr || ko(r0.ko) || '' }; // AI가 안 되면 대본의 예시 답
    return <FixCard said={m.en} lang={learn} f={m.fix} b={b} good={m.good} onClose={() => setOpen(null)} />;
  };

  // 목소리는 첫인사(turn 0)만 있어요. 이어지는 답은 글만
  const [peek, setPeek] = useState<{ i: number; w: string } | null>(null);
  const says = (m: Msg, i: number) => <><span lang={tag}><Tappable text={m.en} lang={learn} on={peek?.i === i ? peek.w : undefined} onWord={(w) => setPeek((x) => (x?.i === i && x.w === w ? null : { i, w }))} /></span>{(m.tr || ko(m.ko)) && <small>{m.tr || ko(m.ko)}</small>}</>;
  const tag = langTag(learn);
  const face = <Avatar id={p.id} className="ct-face" />;
  return (
    <section className="screen ct ct-talk ct-tab" onMouseDown={keepKeyboard}>
      {tabs}
      <header className="ct-head">
        <button aria-label={tt('뒤로')} onClick={() => { hush(); onBack(); }}><Icon name="back" /></button>
        <h1>{p.who} · {tt(p.title)}</h1><span />
      </header>
      <div className="ct-body" ref={box} aria-live="polite">
        {msgs.map((m, i) => m.who === 'ai' ? (
          <div key={i} className="ai">
            {face}
            <div>
              {/* 첫인사는 말풍선을 누르면 다시 들어요. 단어 버튼은 뜻만 보여 줘요 */}
              {m.turn === 0 ? <div className="bub hear" onClick={() => speak(m.en, learn)}>{says(m, i)}</div> : <div className="bub">{says(m, i)}</div>}
              {peek?.i === i && <WordPeek w={peek.w} ctx={m.en} lang={learn} />}
            </div>
          </div>
        ) : (
          <div key={i} className="me">
            <div className="bub"><span lang={tag}>{m.en}</span>{m.src && <small>{m.src}</small>}</div>
            {m.how !== 'picked' && (open === i ? fixCard(m, i) : <button className={`ct-chip${i === msgs.length - 2 || m.fix ? '' : ' quiet'}`} onClick={() => askFix(i)}><Icon name="pencil" />{m.fix ? tt('첨삭 보기') : tt('첨삭하기')}</button>)}
          </div>
        ))}
        {wait && <div className="ai">{face}<div className="bub" role="status" aria-label={tt('답을 쓰는 중')}><Dots /></div></div>}
        {draft && <>
          <div className="me"><div className="bub native" lang={native}>{draft.src}</div></div>
          <div className="ct-card">
            <small className="dir">{tt('이렇게 말해 보세요')}</small>
            {draft.r === 'wait' ? <Dots /> : draft.r ? <>
              <p className="ct-xbig" lang={tag}>{draft.r.text}</p>
              <div className="ct-acts"><button className="ct-chip pri" onClick={() => draft.r && draft.r !== 'wait' && send(draft.r.text.slice(0, 200), 'picked', draft.src)}><Send />{tt('이대로 보내기')}</button><Hear text={draft.r.text} lang={learn} /></div>
              <Words words={draft.r.words} lang={learn} />
            </> : <><p className="why">{aiLimited ? tt('오늘 쓸 수 있는 번역을 다 썼어요. 내일 다시 써 주세요') : tt('지금은 번역을 못 불러왔어요. 잠시 뒤에 다시 해 주세요')}</p><div className="ct-acts"><button className="ct-chip" onClick={() => translate(draft.src)}><Icon name="repeat" />{tt('다시 시도')}</button></div></>}
          </div>
        </>}
        <MicWarn err={mic.err} />
      </div>
      <Rise on={!!sug} className="ct-xsg">
        <div className="ct-card">
          <small className="ct-xhd">{tt('이렇게 말해 보는 건 어때요?')}<button aria-label={tt('닫기')} onClick={() => setSug(null)}><Icon name="close" /></button></small>
          {sug === 'wait' ? <Dots /> : sug?.map((s) => (
            <div key={s.en} className="ct-xop">
              <button onClick={() => { setSug(null); setText(s.en); input.current?.focus(); }}><b lang={tag}>{s.en}</b>{s.tr && <span>{s.tr}</span>}</button>
              <button aria-label={`${s.en} ${tt('듣기')}`} onClick={() => speak(s.en, learn)}><Icon name="speak" /></button>
            </div>
          ))}
        </div>
      </Rise>
      <AskTip on={!!sug} disabled={wait} onAsk={suggest} />
      <Foot value={text} onChange={setText} onSend={() => write(text, 'typed')} placeholder={tt('{l}로 써 보세요', { l: langIn(learn) })} lang={tag} mic={mic} max={200} busy={wait} inputRef={input} />
    </section>
  );
}
