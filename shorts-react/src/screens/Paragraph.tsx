import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { tt } from '../i18n';
import { Icon } from '../components/Icon';
import { SpeedSeg } from '../components/SpeedSeg';
import { lineCard, PARAGRAPH } from '../data/paragraph';
import { useActions } from '../lib/useActions';
import { feedCards, videoCards } from '../lib/feed';
import { AUDIO_BASE, playSrc, stopAudio } from '../lib/audio';
import { useStore } from '../store';
import { useUi } from '../ui';

/** 글 안에서 표현(key) 부분만 <b>로 감싸요 */
function Marked({ text, mark }: { text: string; mark: string }) {
  const i = text.indexOf(mark);
  if (i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<b>{mark}</b>{text.slice(i + mark.length)}</>;
}

// 문단 음성: Edge 무료 목소리로 만든 public/audio/para/<id>-<문장 번호>.m4a (배포 때 R2에도 올려야 해요)
function say(id: string, i: number, rate: number, onEnd?: () => void) {
  playSrc(`${AUDIO_BASE}para/${id}-${i}.m4a`, rate, onEnd);
}

export function Paragraph() {
  const ui = useUi();
  const { state } = useStore();
  const { findSaved, toggleSave } = useActions();
  const cards = useMemo(() => PARAGRAPH.lines.map((_, i) => lineCard(i)), []);
  const p = PARAGRAPH;
  const n = p.lines.length;
  const [at, setAt] = useState(-1); // 고른 문장 (-1: 아직 안 고름)
  const [playing, setPlaying] = useState(false);
  const [both, setBoth] = useState(false); // 해석 같이 보기
  const [heard, setHeard] = useState<Set<number>>(() => new Set());
  const run = useRef(0); // 이어 듣기를 멈추면 다음 문장으로 안 넘어가게
  const speed = useRef(state.speed);
  speed.current = state.speed;
  const textN = useMemo(() => feedCards(state, [], '').length, [state]);
  const vidN = useMemo(() => videoCards(state).length, [state]);

  const stop = () => { run.current++; setPlaying(false); stopAudio(); };
  useEffect(() => stop, []);
  const hear = (i: number) => setHeard((h) => (h.has(i) ? h : new Set(h).add(i)));

  // 고른 문장이 아래 듣기 바에 가리면 보이는 곳까지 올려요
  useEffect(() => {
    if (at < 0) return;
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    requestAnimationFrame(() => document.querySelector('.para-text .cur')?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }));
  }, [at]);

  /** 문장 하나만 읽어요 */
  const pick = (i: number) => {
    stop(); setAt(i); hear(i);
    const my = ++run.current;
    setPlaying(true); // 문장 하나를 읽는 동안에도 재생 버튼이 '멈추기'로 보이게
    say(p.id, i, speed.current, () => { if (run.current === my) setPlaying(false); });
  };
  /** 지금 문장부터 끝까지 이어서 읽어요 */
  const playFrom = (from: number) => {
    const my = ++run.current;
    setPlaying(true);
    const step = (i: number) => {
      if (run.current !== my) return;
      if (i >= n) { setPlaying(false); return; }
      setAt(i); hear(i);
      say(p.id, i, speed.current, () => setTimeout(() => step(i + 1), 280));
    };
    step(from);
  };
  const toggle = () => (playing ? stop() : playFrom(at < 0 || at === n - 1 ? 0 : at));
  const line = at >= 0 ? p.lines[at] : null;
  const done = heard.size === n;

  return (
    <section className="screen glow para">
      <div className="feed-top">
        <div className="ft-row">
          <div className="mode-tabs">
            <button onClick={() => ui.go('feed')}><Icon name="copy" />{tt('문장')}<small>{textN}</small></button>
            <button className="on" aria-current="page"><Icon name="book" />{tt('문단')}<small>1</small></button>
            <button hidden onClick={() => ui.go('shorts')}><Icon name="play" />{tt('쇼츠')}<small>{vidN}</small></button>
          </div>
        </div>
      </div>

      <div className="para-scroll">
        <article className="para-card">
          <header className="para-head">
            <span className="para-meta"><b>EN</b>{tt(p.cat)} · {tt(p.level)}</span>
            <h1 lang="en">{p.title}</h1>
            <p>{p.titleKo}</p>
            <div className="para-prog" role="progressbar" aria-valuemin={0} aria-valuemax={n} aria-valuenow={heard.size} aria-label={tt('들은 문장')}>
              <i><i style={{ transform: `scaleX(${heard.size / n})` }} /></i>
              <span className={done ? "fin" : ""}>{done ? <><Icon name="check" />{tt('다 들었어요')}</> : tt('들은 문장 {a}/{b}', { a: heard.size, b: n })}</span>
            </div>
          </header>

          <div className="para-view" role="radiogroup" aria-label={tt('보기 방식')}>
            <button role="radio" aria-checked={!both} className={both ? '' : 'on'} onClick={() => setBoth(false)}>{tt('영어만')}</button>
            <button role="radio" aria-checked={both} className={both ? 'on' : ''} onClick={() => setBoth(true)}>{tt('해석 같이')}</button>
          </div>

          <div className={`para-text${at >= 0 ? ' focus' : ''}${both ? ' both' : ''}`}>
            {p.lines.map((l, i) => (
              <Fragment key={i}>
                {i > 0 && !both && ' '}
                <span role="button" tabIndex={0} className={`s${i === at ? ' cur' : ''}`}
                  onClick={() => pick(i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(i); } }}>
                  <span className="en" lang="en">{i === at || both ? <Marked text={l.t} mark={l.key} /> : l.t}</span>
                  {findSaved('s', cards[i]) && <svg className="sv" viewBox="0 0 24 24" aria-label={tt('저장함')}><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z" /></svg>}
                  {both && <span className="ko" lang="ko"><Marked text={l.ko} mark={l.keyKo} /></span>}
                </span>
              </Fragment>
            ))}
          </div>

          <section className="para-words">
            <h2>{tt('이 문단의 표현')}</h2>
            <ul>
              {p.lines.map((l, i) => (
                <li key={i}><button className={i === at ? 'on' : ''} onClick={() => pick(i)}><span lang="en">{l.key}</span><small>{l.keyKo}</small></button></li>
              ))}
            </ul>
          </section>
        </article>
      </div>

      {/* 듣기 바: 어디까지 내려가도 같은 자리에 있어요. 문장을 고르면 그 문장 뜻이 나와요 */}
      <div className="para-bar">
        <div className="pb-top">
          <span className="pb-n">{line ? <><b>{at + 1}</b> / {n}</> : tt('{n}문장', { n })}</span>
          {line && <button key={`${at}${findSaved('s', cards[at]) ? 'on' : ''}`} className={`pb-save${findSaved('s', cards[at]) ? ' on' : ''}`}
            aria-label={tt('배울 문장으로 저장')} aria-pressed={!!findSaved('s', cards[at])} onClick={() => toggleSave('s', cards[at])}><Icon name="mark" /></button>}
        </div>
        <div className="pb-text" aria-live="polite">
          {!line ? <p className="pb-ko pb-dim">{tt('문장을 누르면 뜻이 나와요')}</p>
            : both ? <p key={at} className="pb-ko pb-key"><b lang="en">{line.key}</b><span>{line.keyKo}</span></p>
            : <p key={at} className="pb-ko"><Marked text={line.ko} mark={line.keyKo} /></p>}
        </div>
        {line && (
          <ul key={at} className="pb-words" aria-label={tt('이 문장의 단어')}>
            {line.w.map(([en, ko]) => <li key={en}><b lang="en">{en}</b>{ko}</li>)}
          </ul>
        )}
        <div className="pb-row">
          <div className="pb-nav">
            <button aria-label={tt('이전 문장')} disabled={at <= 0} onClick={() => pick(at - 1)}><Icon name="back" /></button>
            <button className={`pb-play${playing ? " on" : ""}`} aria-label={playing ? tt('멈추기') : tt('이어 듣기')} onClick={toggle}>
              <Icon name={playing ? 'pauseFill' : 'playFill'} />
            </button>
            <button aria-label={tt('다음 문장')} disabled={at >= n - 1} onClick={() => pick(at + 1)}><Icon name="back" /></button>
          </div>
          <SpeedSeg play={(v) => { speed.current = v; }} /> {/* 속도만 바꾸고 바로 읽지는 않아요 */}
        </div>
      </div>
    </section>
  );
}
