import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { tt } from '../i18n';
import { Icon } from '../components/Icon';
import { setAudioMode } from '../lib/audio';
import type { Word } from '../lib/callAi';
import { sentCard, wordCard } from '../lib/chat';
import { lang as langOf } from '../lib/text';
import { useActions } from '../lib/useActions';
import { useUi } from '../ui';
import { hush, micMsg, Recognition, type SpeechRec } from './Call';

// AI 채팅의 대화·번역 화면이 같이 쓰는 부품
export type Mode = 'talk' | 'tr';

/** 맨 위 버튼: 대화 ↔ 번역 */
export function Seg({ mode, onMode }: { mode: Mode; onMode: (m: Mode) => void }) {
  return (
    <div className="ct-seg" role="group" aria-label={tt('대화와 번역 바꾸기')}>
      <button className={mode === 'talk' ? 'on' : ''} aria-pressed={mode === 'talk'} onClick={() => mode !== 'talk' && onMode('talk')}><Icon name="chat" />{tt('대화')}</button>
      <button className={mode === 'tr' ? 'on' : ''} aria-pressed={mode === 'tr'} onClick={() => mode !== 'tr' && onMode('tr')}><Icon name="globe" />{tt('번역')}</button>
    </div>
  );
}

export const Send = () => <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
export const Dots = () => <span className="ct-dots" aria-hidden="true"><i /><i /><i /></span>;
/** 펼쳐지며 나타나는 자리 (예시 움직임에서 켜고 꺼요) */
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
/** 핵심 단어: 뜻 · 듣기 · 저장 */
export function Words({ words, lang }: { words?: Word[]; lang: string }) {
  const { speak } = useUi();
  const { findSaved, toggleSave } = useActions();
  if (!words?.length) return null;
  return (
    <div className="ct-words">
      <small>{tt('핵심 단어')}</small>
      {words.map((w) => { const card = wordCard(w, lang), on = !!findSaved('w', card); return (
        <div key={w.w} className="ct-xw">
          <p><b lang={lang}>{w.w}</b> {w.m}</p>
          <button aria-label={`${w.w} ${tt('듣기')}`} onClick={() => speak(w.w, lang)}><Icon name="speak" /></button>
          <button className={on ? 'on' : ''} aria-pressed={on} aria-label={`${w.w} ${tt('저장')}`} onClick={() => toggleSave('w', card)}><Icon name="mark" /></button>
        </div>
      ); })}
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
    r.onresult = (e) => { const t = Array.from(e.results).map((x) => x[0].transcript).join(' '); heardRef.current = t; setHeard(t); };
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

/** 아래 입력칸. 글을 쓰면 마이크 자리가 보내기로 바뀌어요 */
export function Foot({ value, onChange, onSend, placeholder, mic, max, lang, busy, extra, inputRef, onFocus, onBlur, pressed }: {
  value: string; onChange: (v: string) => void; onSend: () => void; placeholder: string; mic: Mic; max: number; lang?: string; busy: boolean;
  extra?: ReactNode; inputRef?: Ref<HTMLInputElement>; onFocus?: () => void; onBlur?: () => void; pressed?: boolean;
}) {
  const has = !!value.trim();
  return (
    <form className="ct-foot" onSubmit={(e) => { e.preventDefault(); if (has && !busy) onSend(); }}>
      {(mic.listening || mic.note) && <small className="ct-hint" role="status">{mic.listening ? tt('듣고 있어요 · 손을 떼면 보내져요') : mic.note}</small>}
      <div className={`ct-pill${mic.listening ? ' rec' : ''}`}>
        {mic.listening ? <p className="ct-xlive" lang={lang}>{mic.heard || tt('듣고 있어요…')}</p>
          : <input ref={inputRef} value={value} maxLength={max} onChange={(e) => { mic.setNote(''); onChange(e.target.value); }} onFocus={onFocus} onBlur={onBlur} placeholder={placeholder} aria-label={placeholder} lang={lang} autoComplete="off" enterKeyHint="send" />}
        {mic.listening ? <button type="button" className="txt" onClick={mic.cancel}>{tt('취소')}</button> : extra}
        {has && !mic.listening
          ? <button type="submit" className={`ct-xsend${pressed ? ' ct-tap' : ''}`} aria-label={tt('보내기')} disabled={busy}><Send /></button>
          : <button type="button" className={`mic${mic.listening ? ' on' : ''}`} aria-label={mic.listening ? tt('보내기') : tt('말하기')} disabled={busy || !Recognition}
              onPointerDown={mic.down} onPointerUp={mic.up} onPointerCancel={mic.cancel} onContextMenu={(e) => e.preventDefault()}><Icon name="mic" /></button>}
      </div>
    </form>
  );
}
