import { useEffect, useMemo, useRef, useState } from 'react';
import { sfx } from '../lib/sfx';
import { Dim } from '../components/Dim';
import { tt } from '../i18n';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { NO_SPACE } from '../constants';
import { stopAudio } from '../lib/audio';
import { speechOk } from '../lib/speech';
import { useActions } from '../lib/useActions';
import { clean, langTag, sentence, trOf, langName } from '../lib/text';
import { streakOf } from '../lib/srs';
import { markQuiz } from '../lib/quiz';
import { useStore } from '../store';
import { SpeedSeg } from '../components/SpeedSeg';
import { useUi } from '../ui';
import { BlankNote, KoLine, alike, altOf, ding, findMiss, join, norm, visLen } from './Exercise';
import READINGS from '../data/readings.json';

// 일본어·중국어 빈칸 정답의 읽기 (tools/readings/gen_readings.py로 만들어요)
const READ = READINGS as Record<string, string>;
import type { Card } from '../types';

// shortcut: 음성이 끝나는 시점을 알 수 없어 글자 수로 어림잡는다. 오디오 종료 이벤트를 받게 되면 바꾼다
const talkMs = (c: Card) => Math.max(1600, sentence(c).length * 75);
const nextMs = (c: Card) => talkMs(c) + 2200;

const hush = () => { stopAudio(); if (speechOk()) speechSynthesis.cancel(); };

/** alt: 정답은 아니지만 같은 뜻의 다른 표현을 써서 맞은 걸로 친 경우, k: 목록에서 몇 번째 (틀린 문장을 다시 하면 같은 카드가 또 나와서) */
type Res = { card: Card; ok: boolean; alt?: boolean; k: number };

/** 둘러보기에서 시작한 공부는 10문장씩 한 묶음 */
export const BUNDLE = 10;

/** 자동 공부: 한 번 듣기 → 빈칸 채우기 → 결과(저절로 다음). 둘러보기에서 오면 10문장 묶음마다 결과를 보여 줘요 */
export function Study() {
  const { state, set } = useStore();
  const { study, go, setIndex, speak } = useUi();
  const { findSaved, toggleSave } = useActions();
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<'blank' | 'result' | 'done'>('blank');
  const [paused, setPaused] = useState(false);
  const [round, setRound] = useState(0); // 이어서 하기를 누르면 그 단계를 처음부터
  const [res, setRes] = useState<Res[]>([]);
  const endless = !study?.back; // 둘러보기에서 온 공부. 이야기에서 온 공부는 그 이야기 문장까지만
  const [queue, setQueue] = useState(() => study?.queue ?? []); // 틀린 문장 다시 하기를 누르면 그 문장들이 끼어들어요
  // 이어서 하기면 하던 묶음의 남은 칸만 (예: 4문장 했으면 6문장)
  const [pre] = useState(() => (endless && study?.queue[0]?.id === state.studyAt.id ? state.studyAt.n % BUNDLE : 0));
  const [from, setFrom] = useState(0);
  const [again, setAgain] = useState(false); // 틀린 문장 다시 하는 중 (이어서 하기 위치는 안 바꿔요)
  const [end, setEnd] = useState(() => (endless ? Math.min(BUNDLE - pre, queue.length) : queue.length));
  const c = queue[i];
  const answered = !!c && res.some((r) => r.k === i);
  const size = end - from + (from === 0 ? pre : 0); // 지금 묶음 칸 수 (앞에서 이미 한 칸 포함)
  const done0 = from === 0 ? pre : 0;

  const next = () => {
    hush();
    if (i + 1 < end) { setI(i + 1); setPhase('blank'); } else setPhase('done');
  };
  /** 다음 묶음 또는 틀린 문장 다시: 묶음을 새로 정하고 처음 칸부터 */
  const startAt = (at: number, n: number, re = false) => { hush(); setAgain(re); setFrom(at); setEnd(at + n); setI(at); setPhase('blank'); };

  // 빈칸을 만들 수 없는 카드는 바로 결과로
  useEffect(() => { if (c && phase === 'blank' && !c.key.length) setPhase('result'); }, [c?.id, phase]);
  // 결과 단계는 문장을 들려주고 시간이 되면 저절로 넘어간다
  useEffect(() => {
    if (!c || paused || phase !== 'result') return;
    speak(sentence(c), c.lang, { quiet: true });
    const t = setTimeout(next, nextMs(c));
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c?.id, phase, paused, round]);

  if (!study || !c) return <section className="screen glow" />;

  const exit = () => {
    hush();
    const at = study.feedIds.indexOf(c.id);
    if (at >= 0) setIndex(Math.min(answered ? at + 1 : at, study.feedIds.length - 1));
    go(study.back ?? 'feed');
  };
  // 그만할 때: 한 문장이라도 했으면 한 문장들을 보여 주고, 아니면 바로 나가요
  const stop = () => { if (!res.length) return exit(); hush(); setPaused(false); setPhase('done'); };

  if (phase === 'done') {
    const got = res.filter((r) => r.k >= from && r.k < end); // 이번 묶음에서 한 문장만
    const okN = got.filter((r) => r.ok).length, all = okN === got.length && got.length > 0;
    const wrong = got.filter((r) => !r.ok).map((r) => r.card);
    const at = answered ? i + 1 : i; // 다음 묶음은 여기부터
    const more = at < queue.length;
    const retry = () => { setQueue((q) => [...q.slice(0, at), ...wrong, ...q.slice(at)]); startAt(at, wrong.length, true); };
    return (
      <section className="screen st-done">
        <Confetti gold={all} />
        <div className="st-done-body">
          <div className={`st-big${all ? ' gold' : ''}`}><Icon name="check" /></div>
          <h2>{all ? tt('전부 맞혔어요!') : tt('{n}문장 끝!', { n: got.length })}</h2>
          <p className="st-sum">{tt('빈칸 맞힘 {a} / {b}', { a: okN, b: got.length })}{streakOf(state.log) > 0 ? ` · ${tt('연속 {n}일', { n: streakOf(state.log) })}` : ''}</p>
          <b className="st-lbl">{tt('담고 싶은 문장만 눌러요')}</b>
          <div className="st-list">
            {got.map(({ card: x, ok, k }) => {
              const on = !!findSaved('s', x);
              return (
                <div className={`st-row${ok ? '' : ' no'}`} key={k}>
                  <div><b lang={langTag(x.lang)}>{sentence(x)}</b><small>{trOf(x.tr, state.native)}</small></div>
                  <button className={`st-mark${on ? ' on' : ''}`} aria-label={tt('배울 문장으로 저장')} onClick={() => toggleSave('s', x)}><Icon name="mark" /></button>
                </div>
              );
            })}
          </div>
        </div>
        <div className="foot">
          {wrong.length > 0 && <Button kind="dark" style={{ minHeight: 52, background: 'var(--blue)', color: '#fff' }} onClick={retry}>{tt('틀린 {n}문장 다시 하기', { n: wrong.length })}</Button>}
          {more && <Button kind={wrong.length ? 'line' : 'dark'} style={wrong.length ? { minHeight: 52 } : { minHeight: 52, background: 'var(--blue)', color: '#fff' }}
            onClick={() => startAt(at, endless ? Math.min(BUNDLE, queue.length - at) : queue.length - at)}>{endless ? tt('다음 {n}문장', { n: Math.min(BUNDLE, queue.length - at) }) : tt('이어서 공부하기')}</Button>}
          <Button kind="link" onClick={exit}>{tt('그만하기')}</Button>
        </div>
      </section>
    );
  }

  const last = res[res.length - 1];
  const result = phase === 'result' ? (last?.card.id === c.id ? (last.ok ? 'ok' : 'no') : 'ok') : null;
  let run = 0;
  for (let k = res.length - 1; k >= 0 && res[k].ok; k--) run++;
  const saved = !!findSaved('s', c);

  return (
    <section className={`screen study${result ? ' ' + result : ''}`}>
      <div className="st-top">
        <button className="ib" aria-label={tt('자동 공부 그만두기')} onClick={stop}><Icon name="close" /></button>
        {/* 묶음의 문장마다 한 칸: 맞힘 · 틀림 · 지금 (앞에서 이미 한 칸은 맞힘 색) */}
        <div className="st-dots" role="progressbar" aria-valuenow={done0 + i - from + 1} aria-valuemax={size}>
          {Array.from({ length: done0 }, (_, k) => <i key={`p${k}`} className="ok" />)}
          {queue.slice(from, end).map((_, n) => {
            const k = from + n, r = res.find((y) => y.k === k);
            return <i key={k} className={r ? (r.ok ? 'ok' : 'no') : k === i ? 'now' : ''} />;
          })}
        </div>
        <span className="st-cnt"><b>{done0 + i - from + 1}</b> / {size}</span>
        <button className="ib" aria-label={tt('멈추기')} onClick={() => { hush(); setPaused(true); }}><Icon name="pause" /></button>
      </div>

      <div className="st-body">
        <div className={`st-card${result ? ' ' + result : ''}`}>
          {result && (
            <div className="st-res">
              <span key={c.id} className="ic">{result === 'ok' ? <Icon name="check" /> : '!'}</span>
              <b>{result === 'ok' ? (last?.alt ? tt('좋은 표현이에요!') : tt('정답이에요!')) : tt('괜찮아요, 다음에 또 나와요')}</b>
              {result === 'ok' && run >= 3 && <span className="st-run">{tt('{n}연속', { n: run })}</span>}
              <button className={`st-save${saved ? ' on' : ''}`} aria-label={tt('배울 문장으로 저장')} onClick={() => toggleSave('s', c)}><Icon name="mark" /></button>
            </div>
          )}
          <div className="st-ko">
            <small>{tt(c.cat)} · {langName(c.lang)}</small>
            <p><KoLine card={c} native={state.native} /></p>
          </div>
          {phase === 'blank'
            ? <Blank key={c.id} card={c} onEnd={(ok, alt) => { if (ok) ding(); set((s) => ({ quiz: markQuiz(s.quiz, c.id, ok), ...(endless && !again && { studyAt: { id: queue.slice(i + 1).find((x) => x.key.length)?.id ?? '', n: s.studyAt.id === c.id ? s.studyAt.n + 1 : 1 } }) })); setRes((r) => [...r, { card: c, ok, alt, k: i }]); setTimeout(() => setPhase((p) => (p === 'blank' ? 'result' : p)), ok ? 450 : 200); }} />
            : (
              <div className="st-en">
                <p className="st-s" lang={langTag(c.lang)}>{c.words.map((w, k) => <span key={k} className={c.key.includes(k) ? 'key' : ''}>{w}{NO_SPACE[c.lang] ? '' : ' '}</span>)}</p>
                {phase === 'result' && last?.alt && last.card.id === c.id && <p className="st-alt">{tt('그 말도 맞아요. 이 문장에서는 이 표현을 배워요')}</p>}
                {phase === 'result' && c.expr && <p className="st-expr"><b lang={langTag(c.lang)}>{c.expr}</b> = {trOf(c.mean, state.native)}</p>}
              </div>
            )}
        </div>
        {phase === 'result' && (
          <div className="st-acts">
                        <button onClick={() => speak(sentence(c), c.lang)}><Icon name="speak" />{tt('다시 듣기')}</button>
            <SpeedSeg play={(v) => speak(sentence(c), c.lang, { speed: v })} />
            <button className="go" onClick={next}>
              <i key={`${c.id}-${paused}-${round}`} style={{ animationDuration: `${nextMs(c)}ms`, animationPlayState: paused ? 'paused' : 'running' }} />
              <svg viewBox="0 0 10 10"><path d="M1 0l8.5 5L1 10z" /></svg>{tt('다음')}
            </button>
          </div>
        )}
        {phase === 'blank' && <p className="st-cap">{c?.trKey?.[state.native] ? tt('색이 다른 부분에 맞는 표현을 빈칸에 써 보세요') : tt('뜻을 보고 빈칸에 들어갈 표현을 써 보세요')}
          {c.lang === 'zh' && <small>{tt('간체자나 병음으로 써 주세요')}</small>}
          {c.lang === 'ja' && <small>{tt('한자나 히라가나 둘 다 괜찮아요')}</small>}</p>}
      </div>

      {paused && (
        <Dim className="st-pause" onClick={() => { setPaused(false); setRound((r) => r + 1); }}>
          <div className="sheet-in" onClick={(e) => e.stopPropagation()}>
            <b>{tt('멈췄어요')}</b>
            {res.length > 0 && <small>{tt('{a}문장 중 {n}개 맞혔어요', { a: res.length, n: res.filter((r) => r.ok).length })}</small>}
            <Button kind="dark" style={{ minHeight: 52, background: 'var(--blue)', color: '#fff' }} onClick={() => { setPaused(false); setRound((r) => r + 1); }}>{tt('이어서 하기')}</Button>
            <Button kind="link" onClick={stop}>{tt('그만하기')}</Button>
          </div>
        </Dim>
      )}
    </section>
  );
}

/** 빈칸: 힌트 → 정답 보기(흐리게 깔고 다시 쓰기), 다 쓰고 틀리면 몇 글자 다른지 */
function Blank({ card: c, onEnd }: { card: Card; onEnd: (ok: boolean, alt?: boolean) => void }) {
  const { state } = useStore();
  const { speak } = useUi();
  const { logAct } = useActions();
  const idx = c.key;
  const answer = clean(join(c, idx.map((i) => c.words[i])));
  const [text, setText] = useState('');
  const [hint, setHint] = useState(false);
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState<null | boolean>(null);
  const [sent, setSent] = useState(false); // 엔터로 냈을 때는 짧게 써도 틀린 이유를 보여준다
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus({ preventScroll: true }); }, []);
  const nHint = answer.length > 3 ? 2 : 1;
  const a = norm(answer, c.lang), t = norm(text, c.lang);
  const tried = !!t && t !== a && (t.length >= a.length || sent);
  const miss = !shown && text ? findMiss(text, answer, c.lang, state.native) : null;

  const finish = (ok: boolean, alt?: boolean) => {
    if (done !== null) return;
    setDone(ok);
    logAct('s');
    navigator.vibrate?.(ok ? 12 : [20, 40, 20]);
    onEnd(ok && !shown, alt);
  };
  // 띄어쓰기·강조 말(really=very)·줄임말이 달라도 같은 답이면 바로 정답
  const onType = (v: string) => { setText(v); setSent(false); if (norm(v, c.lang) === a || alike(v, answer, c.lang, READ[c.id])) finish(true); };
  // 엔터: 같은 뜻의 다른 표현이면 '좋은 표현'으로 맞은 걸로, 아니면 틀린 이유를 보여 줘요
  const submit = () => { if (!shown && altOf(text, c, state.native)) finish(true, true); else setSent(true); };

  const first = idx[0], lastI = idx[idx.length - 1];
  const tail = c.words[lastI].match(/[.,!?。、！？]+$/)?.[0] ?? '';
  const ghost = shown ? answer : '';
  const parts: React.ReactNode[] = [];
  c.words.forEach((w, i) => {
    if (i === first) {
      parts.push(
        <span key={i} className={`st-blank${done ? ' ok' : tried ? ' no' : ''}`}>
          {ghost && !done && <span className="ghost" aria-hidden>{ghost}</span>}
          {done ? answer : (
            <input ref={input} value={text} lang={langTag(c.lang)} aria-label={tt('빈칸 입력')} enterKeyHint="done"
              autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false}
              style={{ width: `${(Math.max(visLen(answer), visLen(text)) + 1) * 0.7}ch` }}
              onChange={(e) => onType(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} />
          )}
        </span>, tail, ' ',
      );
    } else if (!idx.includes(i)) parts.push(w, ' ');
  });

  return (
    <>
      <div className="st-en"><p className="st-s" lang={langTag(c.lang)}>{parts}</p></div>
      {/* 맞았는지 알려주는 글은 원문 문장 바로 아래에 */}
      <BlankNote code={c.lang} text={text} answer={answer} mean={trOf(c.mean, state.native)} shown={shown && !done} tried={tried} miss={miss} />
      {done === null && (
        <div className="st-tools">
          {hint
            ? <button className={`tb main${shown ? ' soft' : ''}`} onClick={() => { setShown(true); setText(''); input.current?.focus(); }}><Icon name="eye" />{tt('정답 보기')}</button>
            : <button className="tb main" onClick={() => { setHint(true); if (!a.startsWith(t) || text.length < nHint) setText(answer.slice(0, nHint)); input.current?.focus(); }}><Icon name="bulb" />{tt('힌트 보기')}</button>}
          <button className="tb" onClick={() => { speak(sentence(c), c.lang); input.current?.focus(); }}><Icon name="speak" />{tt('듣기')}</button>
          <button className="tb skip" onClick={() => finish(false)}>{tt('넘어가기')}<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg></button>
        </div>
      )}
    </>
  );
}

function Confetti({ gold }: { gold: boolean }) {
  useEffect(() => sfx('done'), []);
  const cols = gold ? ['#0084fe', '#8cc8ff', '#22262b'] : ['#0084fe', '#8cc8ff', '#22262b', '#c9ccd1']; // 흑백 + 파랑 하나
  const bits = useMemo(() => Array.from({ length: gold ? 90 : 60 }, (_, k) => ({
    left: Math.random() * 100, delay: Math.random() * 0.35, dur: 1 + Math.random() * 0.8, rot: Math.random() * 360, c: cols[k % cols.length], round: k % 3 === 0,
  })), [gold]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="confetti" aria-hidden>
      {bits.map((b, k) => <i key={k} className={b.round ? 'r' : ''} style={{ left: `${b.left}%`, background: b.c, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`, transform: `rotate(${b.rot}deg)` }} />)}
    </div>
  );
}
