import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { NO_SPACE } from '../constants';
import { tt } from '../i18n';
import { AUDIO_BASE, playSrc, stopAudio } from '../lib/audio';
import { decode, joinPcm, wav } from '../lib/joinAudio';
import { paraKey, type ParaRef } from '../lib/paraOrder';
import { lineCard, mark, plain, segs } from '../lib/paraText';
import { speechOk } from '../lib/speech';
import { langTag } from '../lib/text';
import { useActions } from '../lib/useActions';
import { LANG_ABBR } from '../screens/Feed';
import { useStore } from '../store';
import { useUi } from '../ui';
import { Button } from './Button';
import { Icon } from './Icon';
import { SpeedSeg } from './SpeedSeg';

/** 표현([0 …]) 부분만 <b>로 감싸요 */
const Marked = ({ line }: { line: string }) => <>{segs(line).map((s, i) => (s.n === 0 ? <b key={i}>{s.t}</b> : s.t))}</>;

interface Props {
  para: ParaRef;
  /** 배우는 언어 글 [제목, 문장…] */
  src: string[];
  /** 내 언어 글. 줄과 번호가 src와 짝이 맞아요 */
  tr: string[];
  /** 발음 (영어는 발음기호, 한국어는 영문 표기). 줄이 src와 짝이 맞아요. 없으면 탭을 숨겨요 */
  pron?: string[];
  done: boolean;
  onDone: () => void;
  onPrev?: () => void;
  onNext?: () => void;
}

/**
 * 문단 하나 (글 카드 + 듣기 바). 모든 언어의 모든 문단이 이 부품과 styles.css '문단 탭' 하나로 그려져요.
 * 언어·문단마다 다른 모양을 만들지 않아요. 다른 문단으로 바꿀 땐 key를 바꿔서 처음부터 새로 그려요.
 */
/** 켜 둔 보기 버튼. 다음 문단으로 넘어가도 그대로예요 (앱을 새로 열면 번역만 켜져요) */
let lastShow = { tr: true, pron: false };

export function ParaCard({ para, src, tr, pron, done: wasDone, onDone, onPrev, onNext }: Props) {
  const { speak } = useUi();
  const { state } = useStore();
  const { findSaved, toggleSave } = useActions();
  const { lang, m } = para, native = state.native;
  const isKey = (i: number) => !!m.k?.includes(i); // 숙어·문형이 있는 문장만 파랗게
  const [title, ...lines] = src, [titleTr, ...linesTr] = tr;
  const n = lines.length;
  const srcTag = langTag(lang), trTag = langTag(native);
  const cards = useMemo(() => src.slice(1).map((l, i) => lineCard(para, native, i, l, tr[i + 1])), [para, native, src, tr]);
  const [at, setAt] = useState(-1); // 고른 문장 (-1: 아직 안 고름)
  const [playing, setPlaying] = useState(false);
  const [show, setShow] = useState(lastShow);
  const flip = (k: 'tr' | 'pron') => setShow(lastShow = { ...show, [k]: !show[k] });
  const showPron = show.pron && !!pron;
  const rows = show.tr || showPron; // 문장마다 줄을 나눠서 보기
  const [heard, setHeard] = useState<Set<number>>(() => new Set(wasDone ? lines.keys() : []));
  const run = useRef(0); // 이어 듣기를 멈추면 다음 문장으로 안 넘어가게
  const speed = useRef(state.speed);
  speed.current = state.speed;
  const done = heard.size === n;

  // 음성 파일: public/audio/para/<언어>/<id>-<문장 번호>.m4a (배포 때 R2에도 올려야 해요). 없으면 기기 음성으로 읽어요
  // v=2: 문장 끝 빈 소리를 자른 파일. 1년 캐시라 파일을 바꿔 올리면 숫자를 올려야 기기가 새로 받아요
  const file = (i: number) => `${AUDIO_BASE}para/${paraKey(lang, m.id)}-${i}.m4a?v=2`;
  const noFile = useRef(false);
  const blobs = useRef(new Map<number, string>()); // 미리 받아 둔 문장 파일
  const pcms = useRef(new Map<number, Float32Array>()); // 이어 듣기용으로 풀어 둔 소리
  const joined = useRef(''); // 이어 붙인 소리 주소
  const timer = useRef(0);
  const gone = useRef(false);
  const load = async (i: number) => {
    const r = await fetch(file(i));
    if (!r.ok || r.headers.get('content-type')?.includes('html')) { if (i === 0) noFile.current = true; return; }
    const b = await r.blob();
    if (gone.current) return;
    blobs.current.set(i, URL.createObjectURL(b));
    pcms.current.set(i, await decode(await b.arrayBuffer()));
  };
  useEffect(() => {
    // 누르기 전에 미리 알아 둬요: 아이폰은 누른 순간에 바로 읽어야 기기 음성이 나와요
    gone.current = false;
    const m = blobs.current, p = pcms.current;
    load(0).catch(() => {}).then(() => {
      if (!gone.current && !noFile.current) for (let i = 1; i < n; i++) load(i).catch(() => {}); // 못 받은 문장이 있으면 문장마다 따로 틀어요
    });
    return () => { gone.current = true; m.forEach((u) => URL.revokeObjectURL(u)); m.clear(); p.clear(); URL.revokeObjectURL(joined.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stop = () => { run.current++; clearInterval(timer.current); setPlaying(false); stopAudio(); if (speechOk()) speechSynthesis.cancel(); };
  useEffect(() => stop, []); // eslint-disable-line react-hooks/exhaustive-deps
  const hear = (i: number) => setHeard((h) => (h.has(i) ? h : new Set(h).add(i)));
  useEffect(() => { if (done && !wasDone) onDone(); }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  // 고른 문장이 아래 듣기 바에 가리면 보이는 곳까지 올려요
  useEffect(() => {
    if (at < 0) return;
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    requestAnimationFrame(() => document.querySelector('.para-text .cur')?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }));
  }, [at]);

  /** 문장 하나를 읽고, 끝까지 읽었으면 then */
  const say = (i: number, then: () => void) => {
    const my = run.current;
    const end = (ok = true) => { if (run.current !== my) return; if (ok) then(); else setPlaying(false); };
    const device = () => {
      noFile.current = true;
      speak(plain(lines[i]), lang, { speed: speed.current, onEnd: end });
      if (!speechOk()) end(false);
    };
    if (noFile.current) { stopAudio(); device(); } else playSrc(blobs.current.get(i) ?? file(i), speed.current, end, device);
  };
  /** 문장 하나만 읽어요 */
  const pick = (i: number) => {
    stop(); setAt(i); hear(i);
    setPlaying(true); // 문장 하나를 읽는 동안에도 재생 버튼이 '멈추기'로 보이게
    say(i, () => setPlaying(false));
  };
  /** 지금 문장부터 끝까지 이어서 읽어요 */
  const playFrom = (from: number) => {
    const my = ++run.current;
    setPlaying(true);
    const step = (i: number) => {
      if (run.current !== my) return;
      if (i >= n) { setPlaying(false); return; }
      setAt(i); hear(i);
      const parts = lines.slice(i).map((_, k) => pcms.current.get(i + k));
      if (parts.every((p) => !!p)) flow(i, parts);
      else say(i, () => step(i + 1)); // 아직 다 못 받았으면 이 문장만 틀고, 다음 문장에서 다시 봐요
    };
    /** i부터 끝까지 한 덩어리로 이어서 틀어요 */
    const flow = (i: number, parts: Float32Array[]) => {
      const { pcm, starts } = joinPcm(parts), rate = speed.current;
      let k = 0;
      const reach = (to: number) => { while (k < to) hear(i + ++k); setAt(i + k); };
      const off = () => clearInterval(timer.current);
      URL.revokeObjectURL(joined.current);
      joined.current = URL.createObjectURL(wav(pcm));
      const a = playSrc(joined.current, rate, () => { off(); if (run.current !== my) return; reach(parts.length - 1); setPlaying(false); },
        () => { off(); if (run.current === my) say(i + k, () => step(i + k + 1)); });
      off();
      timer.current = window.setInterval(() => {
        if (run.current !== my || a.src !== joined.current) return off();
        const to = starts.filter((t) => t <= a.currentTime).length - 1;
        if (to <= k) return;
        if (speed.current !== rate) { off(); step(i + k + 1); } // 속도를 바꾸면 다음 문장부터 그 속도로
        else reach(to);
      }, 40);
    };
    step(from);
  };
  const toggle = () => (playing ? stop() : playFrom(at < 0 || at === n - 1 ? 0 : at));
  const saved = at >= 0 && !!findSaved('s', cards[at]);

  return (
    <div className="para-main">
      <article className="para-card">
        <header className="para-head">
          <span className="para-meta"><b>{LANG_ABBR[lang] || lang.toUpperCase()}</b>{tt(m.cat)} · {tt(m.level)}</span>
          <h1 lang={srcTag}>{title}</h1>
          <p><small>{tt('제목')}</small> · <span lang={trTag}>{titleTr}</span></p>
          <div className="para-prog" role="progressbar" aria-valuemin={0} aria-valuemax={n} aria-valuenow={heard.size} aria-label={tt('들은 문장')}>
            <i><i style={{ transform: `scaleX(${heard.size / n})` }} /></i>
            <span className={done ? 'fin' : ''}>{done ? <><Icon name="check" />{tt('다 들었어요')}</> : tt('들은 문장 {a}/{b}', { a: heard.size, b: n })}</span>
          </div>
        </header>

        <div className="para-view" role="group" aria-label={tt('보기 방식')}>
          {([['tr', '번역'], ['pron', '발음기호']] as const).map(([k, name]) => (k !== 'pron' || pron) && (
            <button key={k} aria-pressed={show[k]} className={show[k] ? 'on' : ''} onClick={() => flip(k)}>{tt(name)}</button>
          ))}
        </div>

        <div className={`para-text${at >= 0 ? ' focus' : ''}${playing ? ' live' : ''}${rows ? ' both' : ''}`}>
          {lines.map((l, i) => {
            const ko = (show.tr || i === at) && <span className="ko" lang={trTag}>{isKey(i) ? <Marked line={linesTr[i]} /> : plain(linesTr[i])}</span>;
            return <Fragment key={i}>
              {i > 0 && !rows && !NO_SPACE[lang] && ' '}
              <span role="button" tabIndex={0} className={`s${i === at ? ' cur' : ''}`}
                onClick={() => pick(i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(i); } }}>
                <span className="en" lang={srcTag}>{isKey(i) && (i === at || rows) ? <Marked line={l} /> : plain(l)}</span>
                {findSaved('s', cards[i]) && <svg className="sv" viewBox="0 0 24 24" aria-label={tt('저장함')}><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z" /></svg>}
                {showPron && <span className="pron" lang={lang === 'en' ? 'en-fonipa' : `${lang}-Latn`}>{pron![i + 1]}</span>}
                {rows && ko}
              </span>
              {!rows && ko}
            </Fragment>;
          })}
        </div>

        {!!m.k?.length && <section className="para-words">
          <h2>{tt('이 문단의 표현')}</h2>
          <ul>
            {lines.map((l, i) => isKey(i) && (
              <li key={i}><button className={i === at ? 'on' : ''} onClick={() => pick(i)}><span lang={srcTag}>{mark(l, 0)}</span><small lang={trTag}>{mark(linesTr[i], 0)}</small></button></li>
            ))}
          </ul>
        </section>}
      </article>

      {/* 듣기 바: 글 카드 아래 늘 같은 자리에 있어요. 문장 뜻은 글 카드의 그 문장 바로 아래, 여기엔 낱말 뜻만 나와요 */}
      <div className="para-bar">
        {at >= 0 && <div className="pb-top">
          <span className="pb-n"><b>{at + 1}</b> / {n}</span>
          <button key={`${at}${saved ? 'on' : ''}`} className={`pb-save${saved ? ' on' : ''}`}
            aria-label={tt('배울 문장으로 저장')} aria-pressed={saved} onClick={() => toggleSave('s', cards[at])}><Icon name="mark" /></button>
        </div>}
        <div className="pb-text" aria-live="polite">
          {at < 0 ? <p className="pb-ko pb-dim">{tt('문장을 누르면 뜻이 나와요')}</p>
            : <ul key={at} className="pb-words" aria-label={tt('이 문장의 단어')}>
                {(isKey(at) ? [0, 1, 2] : [1, 2]).filter((k) => mark(lines[at], k)).map((k) => <li key={k} lang={trTag}><b lang={srcTag}>{mark(lines[at], k)}</b>{mark(linesTr[at], k)}</li>)}
              </ul>}
        </div>
        <div className="pb-row">
          <div className="pb-nav">
            <button aria-label={tt('이전 문장')} disabled={at <= 0} onClick={() => pick(at - 1)}><Icon name="back" /></button>
            <button className={`pb-play${playing ? ' on' : ''}`} aria-label={playing ? tt('멈추기') : tt('이어 듣기')} onClick={toggle}>
              <Icon name={playing ? 'pauseFill' : 'playFill'} />
            </button>
            <button aria-label={tt('다음 문장')} disabled={at >= n - 1} onClick={() => pick(at + 1)}><Icon name="back" /></button>
          </div>
          <SpeedSeg play={(v) => { speed.current = v; }} /> {/* 속도만 바꾸고 바로 읽지는 않아요 */}
        </div>
        <nav className="para-nav">
          <Button kind="light" disabled={!onPrev} onClick={onPrev}>{tt('이전 문단')}</Button>
          <Button kind="dark" disabled={!onNext} onClick={onNext}>{tt('다음 문단')}</Button>
        </nav>
      </div>
    </div>
  );
}
