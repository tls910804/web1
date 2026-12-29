import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { tt } from '../i18n';
import { Icon } from '../components/Icon';
import { setAudioMode } from '../lib/audio';
import { aiTranslate, type Fix, type Word } from '../lib/callAi';
import { sfx } from '../lib/sfx';
import { sentCard, wordCard } from '../lib/chat';
import { NO_SPACE } from '../constants';
import { cut } from '../lib/paraText';
import { lang as langOf, langTag } from '../lib/text';
import { useActions } from '../lib/useActions';
import { useUi } from '../ui';
import { hush, micMsg, Recognition, type SpeechRec } from './Call';

// AI 채팅의 대화·번역 화면이 같이 쓰는 부품
export const Send = () => <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
export const Dots = () => <span className="ct-dots" aria-hidden="true"><i /><i /><i /></span>;
/** 펼쳐지며 나타나는 자리 */
export const Rise = ({ on, className = '', children }: { on: boolean; className?: string; children: ReactNode }) => <div className={`ct-r ${className}${on ? ' on' : ''}`}><div>{children}</div></div>;

export function Hear({ text, lang }: { text: string; lang: string }) {
  const { speak } = useUi();
  return <button className="ct-chip" onClick={() => speak(text, lang)}><Icon name="speak" />{tt('듣기')}</button>;
}
export function SaveSentence({ text, mean, lang }: { text: string; mean: string; lang: string }) {
  const { findSaved, toggleSave } = useActions();
  const card = sentCard(text, mean, lang), on = !!findSaved('s', card);
  return <button className={`ct-chip${on ? ' on' : ''}`} aria-pressed={on} onClick={() => toggleSave('s', card)}><Icon name="mark" />{on ? tt('담았어요') : tt('문장 저장')}</button>;
}
/** 핵심 단어: 뜻 · 듣기 · 저장. sent면 단어 대신 문장 목록(다른 표현) */
export function Words({ words, lang, sent = false, title = true }: { words?: Word[]; lang: string; sent?: boolean; title?: boolean }) {
  const { speak } = useUi();
  const { findSaved, toggleSave } = useActions();
  if (!words?.length) return null;
  return (
    <div className={`ct-words${sent ? ' sent' : ''}`}>
      {title && <small>{sent ? tt('이렇게도 말할 수 있어요') : tt('핵심 단어')}</small>}
      {words.map((w) => { const kind = sent ? 's' : 'w', card = sent ? sentCard(w.w, w.m, lang) : wordCard(w, lang), on = !!findSaved(kind, card); return (
        <div key={w.w} className="ct-xw">
          <p><b lang={langTag(lang)}>{w.w}</b> {w.m}</p>
          <button aria-label={`${w.w} ${tt('듣기')}`} onClick={() => speak(w.w, lang)}><Icon name="speak" /></button>
          <button className={on ? 'on' : ''} aria-pressed={on} aria-label={`${w.w} ${tt('저장')}`} onClick={() => toggleSave(kind, card)}><Icon name="mark" /></button>
        </div>
      ); })}
    </div>
  );
}

// AI 말의 단어를 하나씩 누를 수 있게 나눠요 (낱말만 버튼, 띄어쓰기·문장부호는 그대로). 띄어 쓰지 않는 일본어·중국어는 브라우저가 낱말을 나눠요
const isWord = (p: string, lang: string) => (lang === 'en' ? /^[A-Za-z]/ : /^\p{L}/u).test(p);
const parts = (text: string, lang: string) => (NO_SPACE[lang] ? cut(text, lang) : text.split(lang === 'en' ? /([A-Za-z][A-Za-z'’-]*)/ : /(\p{L}[\p{L}\p{M}'’-]*)/u));
export function Tappable({ text, lang, on, onWord }: { text: string; lang: string; on?: string; onWord: (w: string) => void }) {
  return <>{parts(text, lang).map((p, j) => (isWord(p, lang) ? <button key={j} className={`tw${p === on ? ' on' : ''}`} onClick={(e) => { e.stopPropagation(); onWord(p); }}>{p}</button> : p))}</>;
}

// 누른 단어의 문장 속 뜻: 번역 기능에 문장과 같이 한 번만 묻고 기억해요
const meant = new Map<string, Promise<Word | null>>();
const meanOf = (w: string, ctx: string, lang: string) => {
  const k = lang === 'en' ? w.toLowerCase().replace(/[’']s$/, '') : w.toLowerCase(), key = `${lang}\n${k}\n${ctx}`;
  if (!meant.has(key)) meant.set(key, aiTranslate(k, lang, undefined, ctx).then((r) => (r ? r.words.find((x) => x.w.toLowerCase() === k) ?? { w: k, m: r.text } : (meant.delete(key), null))));
  return meant.get(key)!;
};
export function WordPeek({ w, ctx, lang }: { w: string; ctx: string; lang: string }) {
  const [r, setR] = useState<Word | null | 'wait'>('wait');
  useEffect(() => { let on = true; setR('wait'); meanOf(w, ctx, lang).then((x) => on && setR(x)); return () => { on = false; }; }, [w, ctx, lang]);
  return (
    <div className="ct-peek" role="status">
      {r === 'wait' ? <Dots /> : r ? <Words words={[r]} lang={lang} title={false} /> : <p>{tt('지금은 번역을 못 불러왔어요. 잠시 뒤에 다시 해 주세요')}</p>}
    </div>
  );
}

// 바뀐 단어만 굵게
const Changed = ({ text, words, lang }: { text: string; words: string[]; lang: string }) => {
  const ws = words.filter((w) => text.includes(w)).sort((a, b) => b.length - a.length);
  if (!ws.length) return <>{text}</>;
  // whole words only: "an" must not mark the "an" inside "want"
  // (한국어·일본어·중국어는 조사가 붙거나 띄어 쓰지 않아서 안 따져요)
  const edge = lang === 'en' ? "[\\w']" : ['es', 'id', 'vi'].includes(lang) ? "[\\p{L}\\p{M}\\p{N}']" : '[^\\s\\S]';
  const re = new RegExp(`(?<!${edge})(${ws.map((w) => w.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|')})(?!${edge})`, 'u');
  return <>{text.split(re).map((p, i) => (ws.includes(p) ? <u key={i}>{p}</u> : p))}</>;
};
const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, ''); // 띄어쓰기·문장 부호만 다르면 같은 말로 봐요
export const FixWait = () => <div className="ct-card fix"><b className="ct-xhd"><Icon name="pencil" />{tt('첨삭하는 중…')}</b><Dots /></div>;
/** 첨삭 카드. f: AI 첨삭(없으면 못 불러온 것), b: 보여 줄 문장(첨삭 또는 예시 답), good: 대본 답과 비슷했는지 */
export function FixCard({ said, lang, f, b, good, onClose }: { said: string; lang: string; f?: Fix; b: { en: string; tr: string } | null; good?: boolean; onClose: () => void }) {
  const same = !!b && plain(b.en) === plain(said);
  return (

      <div className="ct-card fix hi">
        <b className="ct-xhd"><Icon name="pencil" />{tt('첨삭')}<button aria-label={tt('첨삭 닫기')} onClick={onClose}><Icon name="up" /></button></b>
        {f?.heard && f.meant && <p className="heard"><Icon name="ear" />{tt('"{a}"가 "{b}"처럼 들렸어요. 또렷하게 한 번 더 말해 봐요.', { a: f.meant, b: f.heard })}</p>}
        {b && !same
          ? <div className="ct-xtip"><small>{f ? tt('이렇게 쓰면 더 자연스러워요') : tt('답 예시')}</small><p lang={langTag(lang)}><Changed text={b.en} words={f?.changed ?? []} lang={lang} /></p><p className="why">{f?.why || b.tr}</p></div>
          : (f || good) ? <div className="ct-xtip"><small>{tt('좋았어요')}</small><p className="why">{f?.good || f?.why || tt('뜻이 잘 통했어요!')}</p></div> : null}
        {!f && <p className="why">{tt('지금은 첨삭을 못 불러왔어요. 잠시 뒤에 다시 눌러 주세요')}</p>}
        {b && <div className="ct-acts"><Hear text={b.en} lang={lang} /><SaveSentence text={b.en} mean={b.tr} lang={lang} /></div>}
        {same && <Words words={f?.alts} lang={lang} sent />}
        {f?.grammar && <div className="ct-words"><small>{tt('문법')}</small><p className="why">{f.grammar}</p></div>}
        <Words words={f?.words} lang={lang} />
      </div>
  );
}

/** 말로 쓰기: 길게 누르면 떼는 순간 보내고, 짧게 누르면 켜 둔 채 한 번 더 누를 때 보내요 */
export function useMic(code: string, onText: (t: string) => void) {
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const rec = useRef<SpeechRec | null>(null);
  const heardRef = useRef('');
  const held = useRef(0);
  const cb = useRef(onText); cb.current = onText;
  const cancel = () => { rec.current?.abort(); held.current = 0; setListening(false); setHeard(''); heardRef.current = ''; };
  useEffect(() => () => { rec.current?.abort(); hush(); setAudioMode('playback'); }, []);
  const start = () => {
    if (!Recognition) { setErr('no-recognition'); return; }
    if (!window.isSecureContext) { setErr('insecure'); return; }
    hush(); setAudioMode('play-and-record');
    const r = new Recognition();
    r.lang = code === 'en' ? 'en-US' : langOf(code).voice; r.interimResults = true; r.continuous = true;
    r.onresult = (e) => { const t = Array.from(e.results).map((x) => x[0].transcript).join(NO_SPACE[code] ? '' : ' '); heardRef.current = t; setHeard(t); };
    r.onend = () => setListening(false);
    r.onerror = (e) => {
      setListening(false);
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'audio-capture') setErr(e.error);
      else if (e.error === 'no-speech') setNote(tt('말을 알아듣지 못했어요'));
      else if (e.error !== 'aborted') setNote(tt('말을 알아듣지 못했어요 ({e})', { e: e.error }));
    };
    rec.current = r;
    heardRef.current = ''; setHeard(''); setNote(''); setErr('');
    try { r.start(); setListening(true); } catch { setListening(false); }
  };
  const stop = () => {
    rec.current?.stop();
    setTimeout(() => { const t = heardRef.current.trim(); cancel(); setAudioMode('playback'); if (t) cb.current(t); else setNote(tt('말을 알아듣지 못했어요')); }, 250);
  };
  const down = () => { if (listening) { held.current = 0; stop(); } else { held.current = Date.now(); start(); } };
  const up = () => { if (held.current && Date.now() - held.current > 450) { held.current = 0; stop(); } };
  return { listening, heard, note, setNote, err, down, up, cancel };
}
type Mic = ReturnType<typeof useMic>;

export const MicWarn = ({ err }: { err: string }) => (err ? <div className="ct-card ct-xwarn" role="alert"><b>{micMsg(err)[0]}</b><p>{micMsg(err)[1]}</p></div> : null);

/** 글을 쓰다가 버튼을 누르면 키보드가 먼저 닫히며 화면이 밀려서 첫 탭이 빗나가요 → 키보드를 그대로 둬요 (화면 전체에 걸어요) */
export const keepKeyboard = (e: { target: EventTarget; preventDefault: () => void }) => { if (document.activeElement?.tagName === 'INPUT' && (e.target as Element).closest('button')) e.preventDefault(); };

/** 아래 입력칸. 글을 쓰면 마이크 자리가 보내기로 바뀌어요 */
export function Foot({ value, onChange, onSend, placeholder, mic, max, lang, busy, extra, inputRef }: {
  value: string; onChange: (v: string) => void; onSend: () => void; placeholder: string; mic: Mic; max: number; lang?: string; busy: boolean;
  extra?: ReactNode; inputRef?: Ref<HTMLInputElement>;
}) {
  const has = !!value.trim();
  return (
    <form className="ct-foot" onSubmit={(e) => { e.preventDefault(); if (has && !busy) { sfx('send'); onSend(); } }}>
      {(mic.listening || mic.note) && <small className="ct-hint" role="status">{mic.listening ? tt('듣고 있어요 · 손을 떼면 보내져요') : mic.note}</small>}
      <div className={`ct-pill${mic.listening ? ' rec' : ''}`}>
        {mic.listening ? <p className="ct-xlive" lang={lang}>{mic.heard || tt('듣고 있어요…')}</p>
          : <input ref={inputRef} value={value} maxLength={max} onChange={(e) => { mic.setNote(''); onChange(e.target.value); }} placeholder={placeholder} aria-label={placeholder} lang={lang} autoComplete="off" enterKeyHint="send" />}
        {mic.listening ? <button type="button" className="txt" onClick={mic.cancel}>{tt('취소')}</button> : extra}
        {has && !mic.listening
          ? <button type="submit" className="ct-xsend" aria-label={tt('보내기')} disabled={busy}><Send /></button>
          : <button type="button" className={`mic${mic.listening ? ' on' : ''}`} aria-label={mic.listening ? tt('보내기') : tt('말하기')} disabled={busy || !Recognition}
              onMouseDown={(e) => e.preventDefault()} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); mic.down(); }} onPointerUp={mic.up} onPointerCancel={mic.cancel} onContextMenu={(e) => e.preventDefault()}><Icon name="mic" /></button>}
      </div>
    </form>
  );
}

/** 입력창 바로 위 "이렇게 말해 보면 어때요?" 버튼. 누르면 추천 문장 카드가 떠요 (카드가 떠 있는 동안은 숨어요) */
export function AskTip({ on, disabled, onAsk }: { on: boolean; disabled?: boolean; onAsk: () => void }) {
  if (on) return null;
  return <div className="ct-ask"><button type="button" disabled={disabled} onClick={onAsk}><Icon name="spark" />{tt('이렇게 말해 보면 어때요?')}</button></div>;
}
