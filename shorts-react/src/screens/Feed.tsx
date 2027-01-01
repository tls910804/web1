import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Dim } from '../components/Dim';
import { chapterShort, tt } from '../i18n';
import { Button, Chip } from '../components/Button';
import { Icon } from '../components/Icon';
import { Expr } from '../components/Rows';
import { CardChapterSheet } from '../components/CardChapterSheet';
import { fitCard, TipBox } from '../components/TipBox';
import { CARDS } from '../data';
import { SpeedSeg } from '../components/SpeedSeg';
import { WordChips } from '../components/WordChips';
import { romanOf } from '../lib/romanCard';
import { cardsStatus } from '../lib/cards';
import { cardChapters, placeCats, rank, resumeCard, seenIds } from '../lib/course';
import { allCats, countFeed, feedCards, feedLang, allCards, tabList, videoCards } from '../lib/feed';
import { PARAS } from '../data/paragraph';
import { paraLangs } from '../lib/paraOrder';
import { cardStart } from '../lib/level';
import { useLevelAsk } from '../components/LevelAsk';
import { answerOf, markQuiz, withQuizzes, type Item } from '../lib/quiz';
import { ding, KoLine } from './Exercise';
import { LEVELS } from '../constants';
import { flick, preloadAudio } from '../lib/audio';
import { useActions } from '../lib/useActions';
import { langTag, levelOf, sentence, trOf, langName, wordInfo } from '../lib/text';
import { useStore } from '../store';
import { useUi } from '../ui';
import type { Card } from '../types';
import { AutoSheet, WordSheet } from './Sheets';
import { ShareSheet } from './Share';
import { BUNDLE } from './Study';

let ytApi: Promise<void> | null = null;
const loadYT = () => (ytApi ||= new Promise<void>((res) => {
  if ((window as unknown as { YT?: { Player?: unknown } }).YT?.Player) return res();
  (window as unknown as { onYouTubeIframeAPIReady: () => void }).onYouTubeIframeAPIReady = res;
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
}));

type YTPlayer = { getCurrentTime: () => number; getPlayerState: () => number; playVideo: () => void; pauseVideo: () => void; seekTo: (s: number) => void; mute: () => void; destroy: () => void };

/** 유튜브 구간을 재생하고, 재생 중이면 지금 말하는 단어 번호를 알려준다 (멈추면 undefined). active면 처음부터 자동재생 */
export function VideoBlock({ video, active, onSpoken }: { video: NonNullable<Card['video']>; active: boolean; onSpoken: (i: number | undefined) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer>();
  const on = useRef(active);
  const play = () => {
    const p = player.current; if (!p) return;
    p.seekTo(video.start); p.playVideo();
    // 소리 있는 자동재생이 막히면 음소거로 다시 재생한다 (소리는 플레이어의 음소거 버튼으로 켠다)
    setTimeout(() => { if (on.current && p.getPlayerState() !== 1) { p.mute(); p.playVideo(); } }, 800);
  };
  useEffect(() => {
    on.current = active;
    if (active) play(); else player.current?.pauseVideo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
  useEffect(() => {
    let t = 0, alive = true, last: number | undefined, made: YTPlayer | undefined;
    const emit = (i: number | undefined) => { if (i !== last) { last = i; onSpoken(i); } };
    loadYT().then(() => {
      if (!alive || !ref.current) return;
      const YT = (window as unknown as { YT: { Player: new (el: HTMLElement, o: object) => YTPlayer } }).YT;
      const p = made = new YT.Player(ref.current, {
        videoId: video.id, host: 'https://www.youtube-nocookie.com',
        playerVars: { start: video.start, end: video.end, playsinline: 1, rel: 0 },
        events: {
          onReady: () => { player.current = p; if (on.current) play(); },
          onStateChange: (e: { data: number }) => {
            clearInterval(t);
            if (e.data !== 1) return emit(undefined);
            t = window.setInterval(() => {
              const now = p.getCurrentTime();
              // 다시 재생하면 유튜브가 end를 무시해서 구간 끝에서 직접 멈춘다
              if (now >= video.end) { p.pauseVideo(); return; }
              emit((video.times || []).filter((s) => s <= now).length - 1);
            }, 100);
          },
        },
      });
    });
    return () => { alive = false; clearInterval(t); made?.destroy(); player.current = undefined; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video.id]);
  return <div className={video.full ? 'vfull' : 'vid'} style={video.ratio ? { '--ar': video.ratio } as React.CSSProperties : undefined}><div ref={ref} /></div>;
}

// 지금 펼쳐 둔 목록 (언어·난이도·탭·주제). 바뀌면 이어서 볼 문장으로 가고, 그대로면 다른 탭에 다녀와도 자리를 지켜요
let listAt = '';
/** 다음에 열 때 state.feedAt의 문장으로 가요 (실력 테스트가 시작 챕터를 정한 뒤) */
export const forgetPlace = () => { listAt = ''; };
// 이번에 틀린 퀴즈의 문장 id. 다른 탭에 다녀와도 카드 순서가 그대로이게 화면 밖에 둬요
let missedIds: string[] = [];

/** onlyVideo: 쇼츠 탭 — 같은 카드 화면에서 영상 카드만 보여준다 */
// overlay: 임시 시안 — 영상을 화면 가득, 자막을 영상 아래쪽에 겹쳐 보여 준다
export function Feed({ onlyVideo, overlay }: { onlyVideo?: boolean; overlay?: boolean } = {}) {
  const { state, set } = useStore();
  const ui = useUi();
  const { findSaved, saveItem, toggleSave } = useActions();
  const { cats, setCats, tab, setTab, toast, speak, openSheet, selection } = ui;

  const [vIndex, setVIndex] = useState(0); // 쇼츠 탭은 둘러보기와 위치를 따로 둔다
  const index = onlyVideo ? vIndex : ui.index, setIndex = onlyVideo ? setVIndex : ui.setIndex;

  const listRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { listRef.current?.querySelectorAll('.card-body:not(.vcard)').forEach(fitCard); }); // 긴 문장 카드도 넘치면 줄여요
  const lastTap = useRef(0);
  const [spoken, setSpoken] = useState<{ id: string; i: number }>();
  const spokenOf = (c: Card) => (spoken?.id === c.id ? spoken.i : undefined);
  const onSpoken = (c: Card) => (i: number | undefined) => setSpoken(i === undefined ? undefined : { id: c.id, i });

  const lang = feedLang(state);
  // 카드를 넘길 때마다 state가 바뀌어서(본 문장 기록), 목록은 이 값들이 바뀔 때만 다시 만들어요
  const listDeps = [lang, state.learn, state.custom, state.known, state.level, state.places, CARDS.length];
  /* eslint-disable react-hooks/exhaustive-deps */
  const catList = useMemo(() => allCats(state), listDeps);
  const activeCats = useMemo(() => cats.filter((c) => catList.includes(c)), [cats, catList]);
  const tabs = useMemo(() => tabList(state), listDeps);
  const activeTab = tabs.includes(tab) ? tab : '';
  const textCards = useMemo(() => feedCards(state, activeCats, activeTab), [...listDeps, activeCats, activeTab]);
  const chs = useMemo(() => cardChapters(CARDS, lang, placeCats(state.places)), [lang, state.places, CARDS.length]);
  /* eslint-enable react-hooks/exhaustive-deps */
  const [missed, setMissed] = useState(missedIds);
  const items = useMemo(() => withQuizzes(textCards, missed), [textCards, missed]); // 5장마다 퀴즈 카드, 틀리면 3장 뒤에 한 번 더
  const vidCards = useMemo(() => videoCards(state), [state]);
  const cards: Item[] = onlyVideo ? vidCards : items;
  const cur: Item | undefined = cards[Math.min(index, Math.max(cards.length - 1, 0))];
  const curId = cur?.id;

  // 퀴즈 카드에서 고른 답 (카드 id → 고른 말)
  const [picked, setPicked] = useState<Record<string, string>>({});
  const runOk = useRef(0); // 퀴즈 연속 정답 수
  const pick = (it: Item, a: string) => {
    if (!it.quiz || picked[it.id]) return;
    const ok = a === answerOf(it.quiz);
    setPicked((p) => ({ ...p, [it.id]: a }));
    set((s) => ({ quiz: markQuiz(s.quiz, it.quiz!.id, ok) }));
    if (!ok && !missed.includes(it.quiz.id)) setMissed(missedIds = [...missed, it.quiz.id]);
    if (ok) { ding(); speak(sentence(it.quiz), it.lang, { quiet: true }); }
    navigator.vibrate?.(ok ? 8 : [10, 40, 10]);
    // 퀴즈를 3개 연속 맞히면 한 단계 어려운 문장을 딱 한 번 권해요 (안 누르면 다시 안 물어요)
    runOk.current = ok ? runOk.current + 1 : 0;
    const up = LEVELS[LEVELS.indexOf(state.level) + 1] ?? '';
    if (runOk.current >= 3 && up && state.level !== '전체' && !state.levelAsked) {
      set({ levelAsked: true });
      setTimeout(() => toast(tt('{n}개 연속 정답이에요! {lv} 문장도 볼까요?', { n: runOk.current, lv: tt(up) }), tt('{lv} 보기', { lv: tt(up) }),
        () => set({ level: up, levelPicked: true })), 600);
    }
  };

  // 목록이 바뀌면 현재 위치로 다시 스크롤한다
  const listKey = useMemo(() => cards.map((c) => c.id).join(), [cards]);
  // 카드를 만들어 두는 가운데 자리. 멈추지 않고 계속 넘기면 index보다 먼저 따라가요
  const [mid, setMid] = useState(index);
  useLayoutEffect(() => setMid(index), [index]);
  const lo = Math.max(0, mid - 3), hi = Math.min(cards.length, mid + 4);
  const loading = cardsStatus([lang]) === 'load';
  const filterKey = [lang, state.level, activeTab, ...activeCats].join('|');
  const [jump, setJump] = useState(0); // 챕터를 고를 때마다 1씩
  const goId = useRef(''); // 옮겨 가는 중인 문장. 도착하기 전에 잠깐 그려진 카드는 본 것으로 치지 않아요
  useLayoutEffect(() => {
    const el = listRef.current;
    let at = Math.min(index, Math.max(cards.length - 1, 0));
    if (!onlyVideo && !loading && cards.length && listAt !== filterKey) {
      listAt = filterKey;
      const first = placeCats(state.places), from = chs[cardStart(chs, state.testAt[lang], state.places)]?.list[0];
      goId.current = resumeCard(textCards, state.feedAt, seenIds(state), from && rank(from, first), first);
      setIndex(at = Math.max(0, cards.findIndex((c) => c.id === goId.current)));
      setMid(at); // 같이 옮겨야 그 자리 카드가 바로 그려져요
    }
    if (el) el.scrollTop = at * el.clientHeight;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listKey, filterKey, loading, jump]);
  // 멀리 옮길 때는 그 자리 카드가 그려진 뒤에 한 번 더 맞춰요: 멈출 카드가 없으면 스크롤이 몇 장 어긋난 곳에 멈춰요
  useLayoutEffect(() => {
    const el = listRef.current;
    if (el && goId.current && goId.current === curId) el.scrollTop = index * el.clientHeight;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, jump]);

  // 보던 문장과 본 문장을 기억해요 (퀴즈 카드는 빼고)
  useEffect(() => {
    if (onlyVideo || loading || !cur || cur.quiz || (goId.current && goId.current !== cur.id)) return;
    goId.current = '';
    set((s) => ({ feedAt: cur.id, seen: s.seen.includes(cur.id) ? s.seen : [...s.seen, cur.id] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [curId, loading, jump]);

  // 챕터에서 고른 문장으로. 필터 때문에 목록에 없으면 필터를 풀어요
  const openCard = (id: string) => {
    if (!feedCards({ ...state, feedAt: id }, activeCats, activeTab).some((c) => c.id === id)) { set({ level: '전체' }); setTab(''); setCats([]); }
    listAt = '';
    set({ feedAt: id });
    setJump((n) => n + 1);
  };
  const nowId = cur?.quiz?.id ?? curId ?? '';
  const chAt = chs.findIndex((c) => c.list.some((x) => x.id === nowId));

  // 자동재생: 카드가 바뀌거나 자동재생을 켜면 발음을 들려준다
  useEffect(() => {
    if (!state.auto || !cur || cur.video || cur.quiz) return; // 퀴즈 카드는 읽으면 답이 들려서 안 읽어요
    const t = setTimeout(() => speak(sentence(cur), cur.lang, { repeat: state.autoRepeat, quiet: true }), 50); // 빠르게 여러 장 넘길 때 중간 카드는 안 읽게 짧게만 기다려요
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [curId, state.auto, state.autoRepeat]);

  useEffect(() => {
    const next = cards[index + 1];
    if (next) preloadAudio(sentence(next), next.lang);
  }, [cards, index]);

  const actsRef = useRef<HTMLDivElement>(null);
  // 넘기는 동안엔 다시 그리지 않아요: 효과음·진동만 반쯤 넘어갈 때 바로, 카드 번호는 멈춘 뒤에 바꿔요 (아이폰에서 끊김 방지)
  const atRef = useRef(index); atRef.current = index;
  const passed = useRef(index);
  const settle = useRef(0);
  const commit = () => {
    clearTimeout(settle.current);
    const el = listRef.current;
    if (!el || !el.clientHeight) return;
    const i = Math.round(el.scrollTop / el.clientHeight);
    if (i !== atRef.current) { goId.current = ''; setIndex(i); }
  };
  const onScroll = () => {
    const el = listRef.current;
    if (!el || !el.clientHeight) return;
    const i = Math.round(el.scrollTop / el.clientHeight);
    if (!onlyVideo && actsRef.current) {
      // 카드 모양 효과는 CSS(scroll-driven animation)가 맡아요. 여기선 오른쪽 버튼만 살짝 흐리게
      const off = Math.abs(el.scrollTop / el.clientHeight - i); // 0(멈춤) ~ 0.5(딱 중간)
      actsRef.current.style.opacity = off && !matchMedia('(prefers-reduced-motion:reduce)').matches ? `${1 - off * 2}` : '';
    }
    if (i !== passed.current) { passed.current = i; navigator.vibrate?.(6); if (!onlyVideo) flick(); }
    if (Math.abs(i - mid) >= 2) setMid(i);
    // scrollend가 없는 브라우저를 위해: 120ms 동안 움직임이 없으면 멈춘 걸로
    clearTimeout(settle.current);
    settle.current = window.setTimeout(commit, 120);
  };
  useEffect(() => { passed.current = index; }, [index]);
  useEffect(() => {
    const el = listRef.current;
    el?.addEventListener('scrollend', commit);
    return () => { el?.removeEventListener('scrollend', commit); clearTimeout(settle.current); };
  });

  // 카드 빈 곳을 두 번 탭하면 문장 저장
  const onListClick = (e: React.MouseEvent) => {
    setPop(null);
    if ((e.target as HTMLElement).closest('button,[data-action]')) return;
    const now = Date.now();
    if (now - lastTap.current < 320) {
      if (cur?.quiz) return; // 퀴즈 카드는 저장하지 않아요
      if (cur && !findSaved('s', cur)) saveItem('s', cur);
      else if (cur) toast(tt('이미 저장한 문장이에요'));
      lastTap.current = 0;
    } else lastTap.current = now;
  };

  const onWord = (card: Card, wi: number) => {
    if (!state.tapped) set({ tapped: true });
    const isExpr = wi < 0 || card.key.includes(wi);
    ui.setSelection({ cardId: card.id, set: isExpr ? card.key : [wi] });
    openSheet(<WordSheet card={card} wi={wi} />);
    if (!card.video) speak(wordInfo(card, wi, state.native).speak, card.lang, { quiet: true }); // 영상 카드는 영상 소리와 겹쳐서 안 읽어요
  };

  const copy = () => {
    if (!cur) return;
    if (navigator.clipboard) navigator.clipboard.writeText(sentence(cur)).then(() => toast(tt('문장을 복사했어요')), () => toast(tt('복사하지 못했어요')));
    else toast(tt('복사하지 못했어요'));
  };

  const [menu, setMenu] = useState(false);
  const [pop, setPop] = useState<'spd' | 'more' | null>(null); // 오른쪽 버튼의 작은 메뉴 (속도 / ⋯)
  useEffect(() => setPop(null), [curId]);
  // 쇼츠: 듣기 버튼을 길게 누르면 속도 메뉴 (문장 카드는 오른쪽 위 SpeedSeg로)
  const hold = useRef(0), held = useRef(false);
  const holdStart = () => { held.current = false; hold.current = window.setTimeout(() => { held.current = true; setPop('spd'); navigator.vibrate?.(10); }, 450); };
  const holdEnd = () => clearTimeout(hold.current);
  // 해석 가리기를 켰을 때 "눌러서 보기"로 펼친 카드
  const [shown, setShown] = useState<string[]>([]);
  useEffect(() => setShown([]), [state.hideTr]);
  const reveal = (id: string) => setShown((l) => [...l, id]);
  const hid = (c: Card) => state.hideTr && !shown.includes(c.id);
  const pickSpeed = (v: number, name: string) => {
    set({ speed: v }); setPop(null);
    if (cur) speak(sentence(cur), cur.lang, { speed: v });
    toast(v === 1 ? tt('보통 속도로 들려줘요') : tt('{name}({v}×) 들려줘요', { name, v }));
  };
  const openFilter = () => setMenu(true);
  const filtered = !!activeTab || state.level !== '전체' || activeCats.length > 0;

  const hasCards = allCards(state).length > 0;
  const startStudy = (from: number) => {
    ui.setStudy({ queue: cards.slice(from).filter((c) => !c.video && !c.quiz), feedIds: cards.map((c) => c.id) });
    ui.go('study');
  };
  // 하던 공부가 있으면 멈춘 문장부터, 없으면 지금 보는 문장부터
  const resumeAt = useMemo(() => (onlyVideo || !state.studyAt.id ? -1 : cards.findIndex((c) => c.id === state.studyAt.id)), [cards, state.studyAt.id, onlyVideo]);
  const pre = resumeAt >= 0 ? state.studyAt.n % BUNDLE : 0; // 하던 묶음에서 이미 한 문장 수
  const canStudy = !onlyVideo && (resumeAt >= 0 || cards.slice(index).some((c) => !c.video && !c.quiz));
  const saved = !!(cur && findSaved('s', cur));

  // 위 탭: 문장 / 쇼츠 (개수를 같이 보여 줘서 무엇이 들어 있는지 알게)
  const modeSw = (
    <div className="mode-tabs">
      <button className={onlyVideo ? '' : 'on'} onClick={() => ui.go('feed')}><Icon name="copy" />{tt('문장')}<small>{textCards.length}</small></button>
      <button onClick={() => ui.go('para')}><Icon name="book" />{tt('문단')}<small>{paraLangs(state.learn).length && PARAS.length}</small></button>
      <button hidden className={onlyVideo ? 'on sh' : ''} onClick={() => ui.go('shorts')}> {/* 쇼츠 탭은 당분간 숨김 */}<Icon name="play" />{tt('쇼츠')}<small>{vidCards.length}</small></button>
    </div>
  );
  // 처음 한 번만: 문장 / 쇼츠가 무엇인지 알려 준다
  const [guide, setGuide] = useState(() => { try { return !onlyVideo && !localStorage.getItem('feed-guide'); } catch { return false; } });
  useLevelAsk(lang, onlyVideo || loading || guide);
  const closeGuide = () => { setGuide(false); try { localStorage.setItem('feed-guide', '1'); } catch { /* 다음에 또 보여도 괜찮음 */ } };

  return (
    <section className={`screen glow${cur?.video?.full || overlay ? ' on-video' : ''}${onlyVideo ? ' shorts' : ''}${overlay ? ' shorts2' : ''}`}>
      <div className="feed" ref={listRef} onScroll={onScroll} onClick={onListClick}>
        {!cards.length && !onlyVideo && cardsStatus(state.learn) !== 'ok' ? (
          <div className="empty" role="status">
            {cardsStatus(state.learn) === 'load' ? tt('문장을 불러오고 있어요') : <>
              <b style={{ color: 'var(--ink)', fontSize: 16 }}>{tt('문장을 불러오지 못했어요')}</b>
              {tt('인터넷 연결을 확인하고 다시 열어 주세요.')}
              <Button kind="line" auto style={{ marginTop: 12, minHeight: 44, fontSize: 14 }} onClick={() => location.reload()}>{tt('다시 열기')}</Button>
            </>}
          </div>
        ) : !cards.length ? (
          <div className="empty">
            <b style={{ color: 'var(--ink)', fontSize: 16 }}>{hasCards ? tt('조건에 맞는 문장이 없어요') : tt('아직 이 언어의 문장이 없어요')}</b>
            {hasCards ? tt("필터를 바꾸거나, '이미 알아요'로 숨긴 문장을 다시 볼 수 있어요.") : tt('다른 언어를 고르거나 배울래요 탭에서 직접 문장을 추가해 보세요.')}
            {hasCards && <Button kind="line" auto style={{ marginTop: 12, minHeight: 44, fontSize: 14 }} onClick={openFilter}>{tt('필터 열기')}</Button>}
          </div>
        ) : <>
          {/* 카드가 2,000장이 넘어서 앞뒤 3장만 내용을 그려요. 나머지 빈 카드도 빼면 안 돼요: 사파리에서 멈출 자리의 순번이 밀려 카드가 끝까지 저절로 넘어가요 */}
          {cards.map((c, i) => i < lo || i >= hi ? <article className="card" key={c.id} aria-hidden /> : (
          c.video?.full || (overlay && c.video) ? (
          <article className={`card full${c.id === curId ? ' cur' : ''}`} key={c.id}>
            <div className="card-body vcard">
              <VideoBlock video={overlay ? { ...c.video!, full: true } : c.video!} active={c.id === curId} onSpoken={onSpoken(c)} />
              <div className="vsub">
                <WordChips card={c} small selected={selection?.cardId === c.id ? selection.set : undefined} onWord={(wi) => onWord(c, wi)} spoken={spokenOf(c)} paged={!!c.video} />
                <p className={`tr${state.hideTr ? ' hide' : ''}`}>{trOf(c.tr, state.native)}</p>
              </div>
            </div>
          </article>
          ) : c.quiz ? (
          <article className={`card${c.id === curId ? ' cur' : ''}`} key={c.id}>
            <QuizCard item={c} picked={picked[c.id]} native={state.native} onPick={(a) => pick(c, a)} />
          </article>
          ) : (
          <article className={`card${c.id === curId ? ' cur' : ''}`} key={c.id}>
            <div className={`card-body${c.video ? ' has-vid' : ''}${hid(c) ? ' tr-off' : ''}`} onClick={(e) => { if (hid(c) && (e.target as Element).closest('.tr-cover,.expr,.tip')) reveal(c.id); }}>
              {!onlyVideo && <div className="band">
                <span className="band-l"><b className="band-lang">{LANG_ABBR[c.lang] || c.lang.toUpperCase()}</b><em>{EMOJI[c.cat] || '💬'} {tt(c.cat)}</em>{(state.level === '전체' || state.level === '초급') && <small className="band-lv">· {tt(levelOf(c))}</small>}</span>
              </div>}
              {c.video && <VideoBlock video={c.video} active={c.id === curId} onSpoken={onSpoken(c)} />}
              {onlyVideo && <div className="sh-meta"><span>{tt(c.cat)} · {langName(c.lang)}</span><span>{i + 1} / {cards.length}</span></div>}
              <WordChips card={c} selected={selection?.cardId === c.id ? selection.set : undefined} onWord={(wi) => onWord(c, wi)} spoken={spokenOf(c)} paged={!!c.video} roman={state.roman && !c.video} tip={i === 0 && !state.tapped && !guide && !onlyVideo && !c.video ? tt('여기를 눌러 보세요') : undefined} />
              {hid(c) ? <button className="tr-cover">{tt('눌러서 해석 보기')}</button>
                : <p className={`tr${state.hideTr ? ' open' : ''}`}><KoLine card={c} native={state.native} /></p>}
              {c.expr && <><div className="divider" /><Expr lang={langTag(c.lang)} text={c.expr} mean={trOf(c.mean, state.native)} /><TipBox id={c.id} native={state.native} /></>}
              {!onlyVideo && <QuizRecord rec={state.quiz[c.id]} />}
            </div>
          </article>
          )))}
        </>}
      </div>

      {/* 카드와 같이 움직이지 않게 목록 밖에 둬요 */}
      {canStudy && <button className="study-btn" onClick={() => startStudy(resumeAt >= 0 ? resumeAt : index)}>
        <i><Icon name="playFill" /></i>
        <span><b>{pre > 0 ? tt('이어서 공부하기') : tt('문장 묶음 공부하기')}</b>
          <small><span className="sb-dots" aria-hidden>{Array.from({ length: BUNDLE }, (_, k) => <span key={k} className={k < pre ? 'on' : ''} />)}</span>
            {pre > 0 ? tt('{a}/{b} 했어요', { a: pre, b: BUNDLE }) : tt('{n}문장 · 약 3분', { n: BUNDLE })}</small></span>
        <em>{pre > 0 ? tt('계속하기') : tt('시작')}</em>
      </button>}

      {onlyVideo && <div className="feed-top sh">{modeSw}</div>}
      {!onlyVideo && <div className="feed-top">
        <div className="ft-row">
          {modeSw}
          {chs.length > 0 && (
            <button className="ft-btn ft-ch" aria-haspopup="dialog" onClick={() => { setMenu(false); openSheet(<CardChapterSheet lang={lang} now={nowId} onPick={openCard} />); }}>
              {chAt < 0 ? tt('챕터') : <>{chapterShort(chAt + 1)}<small>{chs[chAt].list.findIndex((x) => x.id === nowId) + 1}/{chs[chAt].list.length}</small></>}<Icon name="chev" />
            </button>
          )}
          <button className={`ft-set ft-fil${filtered ? ' on' : ''}`} aria-expanded={menu} onClick={() => setMenu(!menu)}
            aria-label={[tt('필터'), tt(activeTab || '전체'), ...(state.level !== '전체' ? [tt(state.level)] : []), ...activeCats.map((c) => tt(c))].join(' · ')}><Icon name="filter" /></button>
          <button className="ft-set" aria-label={tt('카드 설정')} onClick={() => openSheet(<AutoSheet />)}><Icon name="gear" /></button>
        </div>
      </div>}
      {menu && <FilterMenu tabs={tabs} tab={activeTab} cats={activeCats} onClose={() => setMenu(false)}
        onApply={(level, t, picked) => { set({ level, levelPicked: true }); setTab(t); setCats(picked); setMenu(false); }} />}

      {guide && (
        <Dim className="feed-guide" onClick={closeGuide}>
          <div className="tip" onClick={(e) => e.stopPropagation()}>
            <b>{tt('둘러보기는 두 가지예요')}</b>
            <p><i className="t"><Icon name="copy" /></i><span><b>{tt('문장')}</b><small>{tt('한 문장씩 카드로 · 모든 언어')}</small></span></p>
            <p><i className="v"><Icon name="book" /></i><span><b>{tt('문단')}</b><small>{tt('짧은 이야기로 · 모든 언어')}</small></span></p>
            <p className="g-word"><i className="w"><Icon name="info" /></i><span><b>{tt('단어를 눌러 보세요')}</b><small>{tt('뜻과 발음이 나와요')}</small></span></p>
            <button onClick={closeGuide}>{tt('알겠어요')}</button>
          </div>
        </Dim>
      )}

      {/* 듣기와 속도: 카드를 넘겨도 오른쪽 위 같은 자리에 */}
      {!onlyVideo && cur && !cur.quiz && (
        <div className="listen">
          <SpeedSeg play={() => {}} /> {/* 속도만 바꾸고 바로 읽지는 않아요 */}
          <button className="say" aria-label={tt('발음 듣기')} onClick={() => speak(sentence(cur), cur.lang)}><Icon name="speak" /></button>
        </div>
      )}

      {cards.length > 0 && !cur?.quiz && (
        <div className="acts" ref={actsRef}>
          <button key={saved ? 'on' : 'off'} className={`act${saved ? ' on pop' : ''}`} aria-label={tt('배울 문장으로 저장')} onClick={() => cur && toggleSave('s', cur)}><Icon name="mark" /></button>
          {onlyVideo && (
            <div className="spd-wrap">
              <button className="act" aria-label={tt('발음 듣기')} onPointerDown={holdStart} onPointerUp={holdEnd} onPointerLeave={holdEnd} onPointerCancel={holdEnd} onContextMenu={(e) => e.preventDefault()}
                onClick={() => { if (held.current) { held.current = false; return; } if (cur) speak(sentence(cur), cur.lang); }}><Icon name="speak" /></button>
              <button className={`spd-tag${state.speed < 1 ? ' on' : ''}`} aria-label={tt('듣기 속도')} aria-expanded={pop === 'spd'} onClick={() => setPop(pop === 'spd' ? null : 'spd')}>{state.speed}×</button>
              {pop === 'spd' && (
                <div className="spd-pop" role="menu">
                  <b>{tt('듣기 속도')}</b>
                  {([[1, '보통'], [0.8, '조금 느리게'], [0.6, '느리게']] as const).map(([v, n]) => (
                    <button key={v} role="menuitemradio" aria-checked={state.speed === v} className={state.speed === v ? 'on' : ''} onClick={() => pickSpeed(v, tt(n))}><i>{v}×</i>{tt(n)}</button>
                  ))}
                </div>
              )}
            </div>
          )}
          <button className={`act${state.hideTr ? ' off' : ''}`} aria-label={tt('해석 가리기')} onClick={() => set({ hideTr: !state.hideTr })}><Icon name={state.hideTr ? 'eyeOff' : 'eye'} /></button>
          {cur && !cur.video && romanOf(cur) && <button className={`act ro-btn${state.roman ? ' on' : ''}`} aria-label={tt('발음 보기')} aria-pressed={state.roman} onClick={() => set({ roman: !state.roman })}><i>가a</i></button>}
          <div className="spd-wrap">
            <button className="act" aria-label={tt('더 보기')} aria-expanded={pop === 'more'} onClick={() => setPop(pop === 'more' ? null : 'more')}><Icon name="more" /></button>
            {pop === 'more' && (
              <div className="spd-pop more-pop" role="menu">
                <button role="menuitem" onClick={() => { setPop(null); copy(); }}><Icon name="copy" />{tt('문장 복사')}</button>
                <button role="menuitem" onClick={() => { setPop(null); if (cur) openSheet(<ShareSheet card={cur} />); }}><Icon name="share" />{tt('공유 카드 만들기')}</button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}


/** 공부한 카드 아래 퀴즈 기록 */
function QuizRecord({ rec }: { rec?: { ok: number; no: number; last: 0 | 1 } }) {
  if (!rec?.last) return null;
  return <p className="qz-rec">{tt('퀴즈 기록')}<span aria-hidden>{Array.from({ length: Math.min(rec.ok, 5) }, (_, k) => <i key={k} />)}</span><b>{tt('{n}번 맞힘', { n: rec.ok })}</b></p>;
}

/** 카드 사이 퀴즈: 방금 본 문장의 핵심 표현을 빈칸으로, 보기 4개 중 고르기. 모르면 그냥 넘겨도 돼요 */
function QuizCard({ item, picked, native, onPick }: { item: Item; picked?: string; native: string; onPick: (a: string) => void }) {
  const q = item.quiz!, a = answerOf(q), ok = picked === a;
  const first = q.key[0];
  return (
    <div className="card-body qz">
      <div className="band qz">
        <span className="band-l"><b className="band-lang">{LANG_ABBR[q.lang] || q.lang.toUpperCase()}</b><em>{EMOJI[q.cat] || '💬'} {tt(q.cat)}</em></span>
      </div>
      {picked
        ? <p className={`qz-res ${ok ? 'ok' : 'no'}`}><i aria-hidden>{ok ? '✓' : '✕'}</i>{ok ? tt('정답이에요') : tt('아깝게 틀렸어요')}</p>
        : <p className="qz-ask">{item.id.startsWith('r:') ? tt('한 번 더 해 봐요') : tt('빈칸에 들어갈 말은?')}</p>}
      <div className="words" lang={langTag(q.lang)}>
        {q.words.map((w, i) => (q.key.includes(i)
          ? i === first && <span key={i} className={`w${picked ? ' qz-ans' : ' qz-blank'}`}>{picked ? q.key.map((k) => q.words[k]).join(' ') : '\u00a0'}</span>
          : <span key={i} className="w">{w}</span>))}
      </div>
      <p className="tr">{trOf(q.tr, native)}</p>
      <div className="qz-opts">
        {item.opts!.map((o) => {
          // 고른 뒤: 정답은 초록 ✓, 내가 고른 오답은 주황 ✕ + 취소선, 나머지는 흐리게. 꼬리표로 '내 선택' / '정답'
          const kind = !picked ? '' : o === a ? 'ok' : o === picked ? 'no' : 'dim';
          const label = !picked ? '' : o === a && o === picked ? tt('내 선택 · 정답') : o === a ? tt('정답') : o === picked ? tt('내 선택') : '';
          return (
            <span key={o} className="qz-opt">
              <button lang={langTag(q.lang)} disabled={!!picked} onClick={() => onPick(o)} className={kind}>
                {kind === 'ok' && <i aria-hidden>✓</i>}{kind === 'no' && <i aria-hidden>✕</i>}{o}
              </button>
              {label && <em className={kind}>{label}</em>}
            </span>
          );
        })}
      </div>
      {picked && <p className="qz-done">{ok ? tt("이 문장은 '공부한 문장'이 됐어요") : tt("이 문장은 '다시 볼 문장'으로 표시돼요")}</p>}
      <p className="qz-hint">{picked ? tt('위로 넘겨서 계속 ↑') : tt('모르겠으면 그냥 위로 넘겨도 돼요 ↑')}</p>
    </div>
  );
}

// 카드 헤더 언어 표시 (국기는 작게 그리면 알아보기 어려워서 글자로)
export const LANG_ABBR: Record<string, string> = { en: 'EN', ko: 'KO', ja: 'JP', zh: 'CN', es: 'ES', id: 'ID' };
const EMOJI: Record<string, string> = { 전체: '🌐', 일상: '🏠', 슬랭: '😎', '일·업무': '💼', 여행: '✈️', 연애: '💕', '드라마·영화': '🎬', 감정: '💛', '카페·식당': '☕', 회사: '🏢', 병원: '🏥', 쇼핑: '🛍️', 약속: '📅', 연락: '📞', 집: '🛋️', 학교: '🎒', '내 문장': '✏️' };
const LV_HINT: Record<string, string> = { 전체: '모든 난이도', 입문: '인사와 아주 짧은 말', 초급: '짧고 자주 쓰는 말', 중급: '관용 표현', 고급: '긴 문장과 뉘앙스' };

/** 둘러보기 필터: 위 버튼 바로 아래로 펼친다. 난이도 한 개 · 상황 한 개 · 세부 주제 여러 개 */
function FilterMenu({ tabs, tab, cats, onApply, onClose }: { tabs: string[]; tab: string; cats: string[]; onApply: (level: string, tab: string, cats: string[]) => void; onClose: () => void }) {
  const { state, set } = useStore();
  const { toast } = useUi();
  const [lv, setLv] = useState(state.level);
  const [t, setT] = useState(tab);
  const [picked, setPicked] = useState(cats);
  const catList = allCats(state);
  const n = countFeed(state, lv, picked, t);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [onClose]);
  const toggle = (c: string) => setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));
  return (
    <>
      <Dim className="fmenu-bg" onClick={onClose} />
      <div className="fmenu" role="dialog" aria-label={tt('필터')}>
        <p className="fm-lb">{tt('난이도')}</p>
        <div className="fm-seg">
          {LEVELS.map((l, i) => (
            <button key={l} className={lv === l ? 'on' : ''} aria-pressed={lv === l} onClick={() => setLv(l)}>
              {tt(l)}<span className="fm-bars" aria-hidden>{[1, 2, 3, 4].map((k) => <i key={k} className={k <= i ? 'f' : ''} />)}</span>
            </button>
          ))}
        </div>
        <p className="fm-hint">{tt(LV_HINT[lv] ?? '')}</p>
        <div className="fm-hr" />
        <p className="fm-lb">{tt('상황')}</p>
        <div className="fm-chips">
          {['', ...tabs].map((x) => <Chip key={x} on={t === x} onClick={() => setT(x)}>{EMOJI[x || '전체']} {tt(x || '전체')}</Chip>)}
        </div>
        {catList.length > 0 && <>
          <p className="fm-lb">{tt('세부 주제')}<small>{tt('여러 개 고를 수 있어요')}</small></p>
          <div className="fm-chips">
            {catList.map((c) => <Chip key={c} on={picked.includes(c)} onClick={() => toggle(c)}>{EMOJI[c] ? `${EMOJI[c]} ` : ''}{tt(c)}</Chip>)}
          </div>
        </>}
        {state.known.length > 0 && (
          <button className="fm-known" onClick={() => { const k = state.known.length; set({ known: [] }); toast(tt('숨긴 문장 {n}개를 다시 보여줘요', { n: k })); onClose(); }}>
            {tt('\'이미 알아요\'로 숨긴 문장 {n}개', { n: state.known.length })}<b>{tt('다시 보기')}</b>
          </button>
        )}
        <div className="fm-go"><Button kind="dark" disabled={!n} onClick={() => onApply(lv, t, picked)}>{n ? tt('{n}개 문장 보기', { n }) : tt('맞는 문장이 없어요')}</Button></div>
      </div>
    </>
  );
}
