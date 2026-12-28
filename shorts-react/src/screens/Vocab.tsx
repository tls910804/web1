import { useEffect, useMemo, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { tt, uiLang } from '../i18n';
import { Button, Chip } from '../components/Button';
import { Icon } from '../components/Icon';
import { ON_LANGS } from '../data';
import { hasVocab, loadVocab, TOPICS, vocabOf, type Word } from '../data/vocab';
import { langName, langTag } from '../lib/text';
import { ding, norm, thud } from './Exercise';
import { buildSteps, cloze, exampleWords, interleave, restoreRun, sameMeaning, dueAt, hintShape, KNOWN, knownLog, nextBox, pickSession, placementIds, todayCount, freeLeft, SESSION, dayOf, weekOf, why, vocabCounts, type Op, type Step } from '../lib/vocab';
import { useStore } from '../store';
import { useUi } from '../ui';
import { useActions } from '../lib/useActions';
import { NO_SPACE, PREMIUM_ON } from '../constants';
import type { AppState, Card } from '../types';

/** 단어장 id의 언어 (듣기·글자 모양용) */
const langOf = (book: string) => book.split('-')[0];
const MIX = 'mix';
const isMix = (code: string) => code.endsWith(`-${MIX}`);
// 아래는 단어를 받은 뒤(Vocab이 확인)에만 불러요. 화면 언어(uiLang)가 곧 내 언어예요
const booksOf = (lang: string) => vocabOf(lang, uiLang())!;
/** 한 언어의 '모든 단어'를 뺀 진짜 단어장 id들 */
const realBooks = (lang: string) => Object.keys(booksOf(lang));
// 모든 단어: 단어장들을 한 단어씩 번갈아 이어 붙여요. 기록은 원래 단어장 것을 그대로 써요. from: 단어 → 원래 단어장 (겹치는 단어는 없어요)
const mixCache = new Map<string, { words: Word[]; from: Map<string, string> }>();
const mixOf = (lang: string) => {
  const ck = `${uiLang()}:${lang}`;
  if (!mixCache.has(ck)) {
    const books = Object.entries(booksOf(lang));
    mixCache.set(ck, { words: interleave(books.map(([, ws]) => ws)), from: new Map(books.flatMap(([k, ws]) => ws.map((w) => [w[0], k] as const))) });
  }
  return mixCache.get(ck)!;
};
const bookOf = (code: string) => (isMix(code) ? mixOf(langOf(code)).words : booksOf(langOf(code))[code]);
/** 언어마다 고를 수 있는 단어장. 단어가 있는 것만 보여요 */
const SHELF: { id: string; emoji: string; bg: string; title: string; n?: string; desc?: string }[] = [
  { id: '', emoji: '💬', bg: '#e8f3ff', title: '일상 회화', desc: '친구·가게·여행에서 매일 쓰는 말' },
  { id: 'toeic', emoji: '💼', bg: '#fff3e0', title: '토익', desc: '회사·이메일·회의에 나오는 말' },
  { id: 'toefl', emoji: '🎓', bg: '#e8f8ef', title: '토플', desc: '강의·캠퍼스·과학 글에 나오는 말' },
  { id: 'topik1', emoji: '🌱', bg: '#e8f8ef', title: 'TOPIK I' },
  { id: 'topik2', emoji: '🎓', bg: '#fff3e0', title: 'TOPIK II' },
  { id: 'n5', emoji: '🌱', bg: '#e8f8ef', title: 'JLPT N5' },
  { id: 'n4', emoji: '📘', bg: '#e8f3ff', title: 'JLPT N4' },
  { id: 'n3', emoji: '🎓', bg: '#fff3e0', title: 'JLPT N3' },
  { id: 'hsk12', emoji: '🌱', bg: '#e8f8ef', title: 'HSK {n}급', n: '1–2' },
  { id: 'hsk3', emoji: '📘', bg: '#e8f3ff', title: 'HSK {n}급', n: '3' },
  { id: 'hsk4', emoji: '🎓', bg: '#fff3e0', title: 'HSK {n}급', n: '4' },
  { id: 'delea', emoji: '🌱', bg: '#e8f8ef', title: 'DELE A1–A2' },
  { id: 'deleb', emoji: '🎓', bg: '#fff3e0', title: 'DELE B1–B2' },
  { id: 'bipa', emoji: '🎓', bg: '#fff3e0', title: 'BIPA', desc: '외국인을 위한 인도네시아어 시험 대비' },
  { id: 'nltv', emoji: '🎓', bg: '#fff3e0', title: 'NLTV', desc: '외국인을 위한 베트남어 능력시험 대비' },
  { id: MIX, emoji: '🔀', bg: '#fdeef4', title: '모든 단어' },
];
// '모든 단어' 설명에 넣을 시험 이름 (영어는 토익·토플 두 가지라 따로 써요)
const EXAM: Record<string, string> = { ko: 'TOPIK', ja: 'JLPT', zh: 'HSK', es: 'DELE', id: 'BIPA', vi: 'NLTV' };
const titleOf = (b: (typeof SHELF)[number]) => tt(b.title, b.n ? { n: b.n } : undefined);
const descOf = (b: (typeof SHELF)[number], lang: string) => (b.desc ? tt(b.desc)
  : b.id !== MIX ? tt('{e} 대비', { e: titleOf(b) })
  : lang === 'en' ? tt('일상·토익·토플 단어를 섞어서 배워요') : tt('일상·{e} 단어를 섞어서 배워요', { e: EXAM[lang] }));
const bookId = (code: string, id: string) => (id ? `${code}-${id}` : code);
const keyOf = (code: string, w: Word) => `${isMix(code) ? mixOf(langOf(code)).from.get(w[0]) ?? code : code}:${w[0]}`;
// 아는 단어 고르기를 한 번 지나갔다는 표시 (단어 키와 겹치지 않게 '#')
const startKey = (code: string) => `${code}#start`;
const EMOJI: Record<string, string> = {
  '일상·약속': '📅', '시간·약속': '⏰', '쇼핑·돈': '🛍️', '음식': '🍜', '여행·교통': '✈️', '회사·공부': '💼', '감정·생각': '💭',
  '건강': '💊', '자주 쓰는 표현': '💬', '장소': '📍', '사람': '👥', '날씨·건강': '🌦️', '취미·일': '🎨', '기본 동사·형용사': '🔤',
};

type Group = 'learned' | 'missed' | 'new' | 'off'; // 배운 단어(2칸부터) / 몰랐던 단어(1칸) / 안 배운 단어 / 뺀 단어
type Mode = 'learn' | 'review' | 'hard' | 'quick';
const ROWS = 6; // 내 단어에서 처음에 보여 주는 줄 수
const NO_RUN = { code: '', ids: [], done: [], miss: [], knew: [] };

/** 배우는 언어 × 내 언어의 단어를 받고 나서 단어장을 열어요 */
export function Vocab() {
  const { state } = useStore();
  const native = state.native;
  const codes = ON_LANGS.filter((c) => c !== native && hasVocab(c, native));
  const [picked, setPicked] = useState('');
  const code = [picked, ...state.learn].find((c) => codes.includes(c)) ?? codes[0];
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const ready = !!vocabOf(code, native);
  useEffect(() => {
    if (vocabOf(code, native)) return;
    let on = true;
    setFailed(false);
    loadVocab(code, native).then(() => { if (on) setTries((n) => n + 1); }, () => { if (on) setFailed(true); });
    return () => { on = false; };
  }, [code, native, tries]);

  // 언어를 바꿔서 다시 열 때는 수준 테스트가 아니라 고르던 첫 화면 그대로
  if (ready) return <Books key={`${code}-${native}`} code={code} codes={codes} onPick={setPicked} home={!!picked} />;
  return (
    <section className="screen">
      <div className="empty" role="status">
        {!failed ? tt('단어를 불러오고 있어요') : <>
          <b style={{ color: 'var(--ink)', fontSize: 16 }}>{tt('단어를 불러오지 못했어요')}</b>
          {tt('인터넷 연결을 확인하고 다시 시도해 주세요.')}
          <Button kind="line" auto style={{ marginTop: 12, minHeight: 44, fontSize: 14 }} onClick={() => setTries((n) => n + 1)}>{tt('다시 시도')}</Button>
        </>}
      </div>
    </section>
  );
}

function Books({ code, codes, onPick, home }: { code: string; codes: string[]; onPick: (c: string) => void; home: boolean }) {
  const { state, set } = useStore();
  const { speak, toast, openDialog, openSheet } = useUi();
  const shelf = SHELF.filter((b) => (b.id === MIX ? realBooks(code).length > 1 : booksOf(code)[bookId(code, b.id)]));
  const shelfId = shelf.some((b) => b.id === state.vocabBook[code]) ? state.vocabBook[code] : '';
  const book = bookId(code, shelfId);
  const words = bookOf(book);
  const keys = words.map((w) => keyOf(book, w));
  const topics = TOPICS[book] ?? {};
  const topic = topics[state.vocabTopic] ? state.vocabTopic : '';
  const inTopic = (i: number) => !topic || topics[topic].includes(words[i][0]);
  // 한 번에 10개씩. 새 단어는 무료 30개까지, 그다음은 프리미엄(PREMIUM_ON일 때만). 복습은 언제나 무료
  const left = PREMIUM_ON ? freeLeft(state.vocabFree.n) : Infinity;
  // 고른 주제 먼저, 모자라면 다른 단어로 채워서 늘 10개씩
  const pickFrom = (log: typeof state.vocab) => {
    const q = pickSession(keys, log, Date.now(), SESSION, inTopic, left);
    if (!topic || q.length >= SESSION) return q;
    const usedNew = q.filter((i) => !log[keys[i]]).length;
    return [...q, ...pickSession(keys, log, Date.now(), SESSION - q.length, (i) => !inTopic(i), left - usedNew)];
  };
  const pick = () => pickFrom(state.vocab);
  // 하다 만 판이 있으면 거기서 이어서 (그 단어가 없어졌으면 버려요)
  const run = (state.vocabRun.code === book && restoreRun(state.vocabRun, words.map((w) => w[0]), Object.values(booksOf(code)).map((ws) => ws.map((w) => w[0])))) || NO_RUN;
  const live = run.done.length < run.ids.length;
  // 모든 단어는 다른 단어장을 하나라도 시작했으면 수준 테스트 없이 바로
  const started = !!state.vocab[startKey(book)] || (isMix(book) && realBooks(code).some((k) => state.vocab[startKey(k)]));
  // 처음엔 수준 테스트, 그다음부터는 숫자 3개가 있는 첫 화면
  const [view, setView] = useState<'pick' | 'study' | 'home' | 'list'>(() => (!home && !started ? 'pick' : 'home'));
  const [mode, setMode] = useState<Mode>('learn');
  const [queue, setQueue] = useState<number[]>(() => (live ? run.ids : pick()));
  // 내 단어: 고른 탭, 전체 보기
  const [tab, setTab] = useState<Group>('learned');
  const [all, setAll] = useState(false);

  const now = Date.now();
  const ids = words.map((_, i) => i).filter(inTopic);
  const boxOf = (i: number) => state.vocab[keys[i]]?.[0] ?? 0;
  const seenIds = words.map((_, i) => i).filter((i) => boxOf(i) && boxOf(i) !== KNOWN);
  const next = pick();
  const open = (m: Mode, q: number[]) => { setMode(m); setQueue(q); setView('study'); };
  const start = () => { set({ vocabRun: NO_RUN }); open('learn', pick()); };
  const toggle = (k: string) => set((s) => {
    const vocab = { ...s.vocab };
    if (vocab[k]?.[0] === KNOWN) delete vocab[k]; else vocab[k] = knownLog();
    return { vocab };
  });
  // 새로고침: 이 언어의 단어 기록만 지우고 처음부터 다시 배워요 (수준 테스트 표시·연속 기록은 남겨요)
  const reset = () => openDialog(tt('단어장을 새로 시작할까요?'), tt('{l} 단어의 공부 기록이 모두 지워지고 처음부터 다시 배워요. 되돌릴 수 없어요.', { l: langName(code) }), [
    { label: tt('취소'), kind: 'light' },
    { label: tt('새로 시작'), kind: 'danger', fn: () => {
      set((s) => {
        const vocab = { ...s.vocab };
        for (const k of keys) delete vocab[k];
        return { vocab, vocabRun: NO_RUN, vocabFree: { n: 0 } };
      });
      toast(tt('단어장을 새로 시작했어요'));
    } },
  ]);
  // 테스트용 '다음날': 시계를 바꾸는 대신 기록을 하루 앞당겨서, 내일 열었을 때처럼 보여요
  // shortcut: 테스트용 버튼이라 정식 공개 전에 빼기
  const nextDay = () => {
    set((s) => {
      const vocab = { ...s.vocab };
      for (const k of keys) if (vocab[k] && vocab[k][0] !== KNOWN) vocab[k] = [vocab[k][0], vocab[k][1] - 86400000];
      const back = (d: string) => { if (!d) return d; const [y, m, dd] = d.split('-').map(Number); return dayOf(new Date(y, m - 1, dd - 1).getTime()); };
      return { vocab, vocabDays: s.vocabDays.map(back) };
    });
    toast(tt('하루가 지났어요'));
  };
  const topicChips = Object.keys(topics).length > 0 && (
    <div className="vb-topics">
      <Chip on={!topic} onClick={() => set({ vocabTopic: '' })}><span aria-hidden>📚 </span>{tt('전체')}</Chip>
      {Object.keys(topics).map((t) => <Chip key={t} on={t === topic} onClick={() => set({ vocabTopic: t })}>{EMOJI[t] && <span aria-hidden>{EMOJI[t]} </span>}{tt(t)}</Chip>)}
    </div>
  );

  const openPremium = () => openSheet(<PremiumSheet />);
  // 무료 30개를 다 쓰고 새 단어가 남아 있으면 '10개 더 배우기'는 프리미엄으로
  const locked = !live && left === 0 && !next.length && ids.some((i) => !boxOf(i));
  const more = () => (locked ? openPremium() : start());

  if (view === 'pick') return (
    <section className="screen">
      <Placement code={book} words={words} keys={keys} chips={topicChips}
        onDone={(sel) => {
          const vocab = { ...state.vocab, [startKey(book)]: [0, Date.now()] as [number, number] };
          for (const k of sel) vocab[k] = knownLog();
          // 둘러보기 첫 난이도: 20개 중 맞힌 수로 (필터에서 직접 고른 적 있으면 그대로)
          set({ vocab, ...(!state.levelPicked && { level: sel.length >= 14 ? '고급' : sel.length >= 7 ? '중급' : '초급' }) });
          // 고른 뒤 바로 학습으로
          const q = pickFrom(vocab);
          setMode('learn'); setQueue(q); setView(q.length ? 'study' : 'home');
        }} />
    </section>
  );

  if (view === 'study' && queue.length) return (
    <section className="screen">
      <Session key={mode + queue.join()} code={book} ids={queue} mode={mode} run={mode === 'learn' && live && run.ids.join() === queue.join() ? run : undefined}
        onList={() => setView('home')} onMore={more} more={next.length > 0 || left === 0} />
    </section>
  );

  // 오늘 다 한 날: 하던 판도 복습도 없고, 오늘 한 판을 했거나 배울 단어가 안 남았을 때
  const tomorrow = new Date(now).setHours(48, 0, 0, 0);
  const dueSoon = seenIds.filter((i) => state.vocab[keys[i]][1] < tomorrow).length;
  const dayDone = !live && !next.some(boxOf) && (!next.length || todayCount(state.vocab, now) >= SESSION);
  // 내 단어: 첫 화면 숫자와 같은 기준(vocabCounts)으로 나눠요
  const group = (i: number): Group => { const b = boxOf(i); return b === KNOWN ? 'off' : !b ? 'new' : b === 1 ? 'missed' : 'learned'; };
  const shownIds = ids.filter((i) => group(i) === tab);
  const visible = all ? shownIds : shownIds.slice(0, ROWS);
  // 다시 쓰기: 몰랐던 단어
  const redo = ids.filter((i) => group(i) === 'missed').slice(0, SESSION);
  const startToday = new Date(now).setHours(0, 0, 0, 0);
  const when = (i: number) => {
    const d = Math.round((state.vocab[keys[i]][1] - startToday) / 86400000);
    return d <= 0 ? tt('오늘 복습') : d === 1 ? tt('내일 복습') : tt('{n}일 뒤 복습', { n: d });
  };
  const openList = (g: Group) => { setTab(g); setAll(false); setView('list'); };
  const langPick = codes.length > 1 && (
    <label className="vb-lang">
      <select value={code} onChange={(e) => onPick(e.target.value)} aria-label={tt('배울 언어')}>
        {codes.map((c) => <option key={c} value={c}>{langName(c)}</option>)}
      </select>
      <span aria-hidden>{langName(code)} ▾</span>
    </label>
  );

  // 첫 화면 (Figma 1204:431): 단어장 카드 목록. 고른 카드가 펼쳐져 숫자 3개가 보이고, 숫자를 누르면 내 단어가 열려요
  if (view === 'home') {
    const c = vocabCounts(keys, state.vocab), noRec = c.seen === 0;
    const done = dayDone && !noRec;
    const unitC = tt('{n}장', { n: '' }).trim(), unitW = tt('{n}개', { n: '' }).trim();
    const num = (n: number, u: string) => <span className="n"><b>{n}</b><small>{u}</small></span>;
    const choose = (id: string) => { set({ vocabBook: { ...state.vocabBook, [code]: id } }); setAll(false); };
    const cur = shelf.find((b) => b.id === shelfId) ?? shelf[0];
    return (
      <section className="screen">
        <div className="vb-home">
          <div className="vb-top-row"><h1>{tt('단어장')}</h1>{langPick}</div>
          <p className="vb-ask">{tt('어떤 단어를 배울까요?')}</p>
          <div className="vb-books">
            {shelf.map((b) => {
              const on = b.id === shelfId;
              const head = (
                <span className="vb-bk-top">
                  <i className="vb-bk-ico" style={{ background: b.bg }} aria-hidden>{b.emoji}</i>
                  <span><b>{titleOf(b)}</b><small>{descOf(b, code)}</small></span>
                  <i className={`vb-radio${on ? ' on' : ''}`} aria-hidden>{on && <Icon name="check" />}</i>
                </span>
              );
              if (!on) return <button key={b.id} className="vb-book" onClick={() => choose(b.id)} aria-pressed={false}>{head}</button>;
              return (
                <div key={b.id} className="vb-book on" aria-current="true">
                  {head}
                  {!noRec && (<>
                    <span className="vb-stats">
                      <button className="b" onClick={() => openList('learned')}><small>{tt('배운 단어')}</small>{num(c.learned, unitW)}</button>
                      <button className="c" onClick={() => openList('missed')}><small>{tt('몰랐던 단어')}</small>{num(c.missed, unitW)}</button>
                      <button onClick={() => openList('learned')}><small>{tt('본 카드')}</small>{num(c.seen, unitC)}</button>
                    </span>
                    <span className="vb-prog"><i style={{ width: `${Math.max(2, (c.seen / words.length) * 100)}%` }} /></span>
                    <small className="vb-prog-t">{tt('{a}개 중 {b}개 봤어요', { a: words.length, b: c.seen })}</small>
                  </>)}
                </div>
              );
            })}
          </div>
          {done && <p className="vb-done">{tt('오늘 할 단어를 다 했어요')}{dueSoon > 0 && ` · ${tt('내일 복습 {n}개가 기다려요', { n: dueSoon })}`}</p>}
          {!started ? (
            <button className="vb-home-cta" onClick={() => setView('pick')}>{tt('{b} 시작하기', { b: titleOf(cur) })}</button>
          ) : done ? (<>
            <button className="vb-home-cta" onClick={() => open('quick', shuffle(seenIds).slice(0, SESSION))}>{tt('빠른 복습 하기 · 1분')}</button>
            {(next.length > 0 || locked) && <button className="vb-home-link" onClick={more}>{tt('새 단어 {n}개 더 배우기', { n: next.length || SESSION })}</button>}
          </>) : (<>
            {(live || next.length > 0) && <button className="vb-home-cta" onClick={() => (live ? open('learn', run.ids) : start())}>{tt('{b} 이어서 공부하기', { b: titleOf(cur) })}</button>}
            {noRec && <button className="vb-home-link" onClick={() => openList('new')}>{tt('내 단어')} ›</button>}
          </>)}
        </div>
      </section>
    );
  }

  return (
    <section className="screen">
      <div className="page vb-my">
        <div className="vb-top-row">
          <button className="vb-back" onClick={() => setView('home')} aria-label={tt('뒤로')}><Icon name="back" /></button>
          <h1>{tt('내 단어')}</h1>
          {Object.keys(topics).length > 0 && (
            <label className="vb-lang">
              <select value={topic} onChange={(e) => { set({ vocabTopic: e.target.value }); setAll(false); }} aria-label={tt('주제')}>
                <option value="">{tt('전체')}</option>
                {Object.keys(topics).map((t) => <option key={t} value={t}>{tt(t)}</option>)}
              </select>
              <span aria-hidden>{tt('주제')}: {topic ? tt(topic) : tt('전체')} ▾</span>
            </label>
          )}
        </div>
        <div className="vb-tabs" role="tablist">
          {([['learned', '배운 단어'], ['missed', '몰랐던 단어'], ['new', '안 배운 단어'], ['off', '뺀 단어']] as const).map(([k, l]) => {
            const n = ids.filter((i) => group(i) === k).length;
            return (k !== 'off' || n > 0 || tab === 'off') && (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setAll(false); }}>{tt(l)}{k !== 'new' && ` ${n}`}</button>
            );
          })}
        </div>
        <ul className="vb-list">
          {visible.map((i) => {
            const w = words[i];
            return (
              <li key={w[0]}>
                <button onClick={() => speak(w[0], code)} aria-label={`${w[0]} ${tt('듣기')}`}>
                  <span><b lang={langTag(code)}>{w[0]}</b><small>{w[1]}</small></span>
                  {(tab === 'learned' || tab === 'missed') && <em>{when(i)}</em>}
                </button>
                {tab === 'new' && <button className="vb-x" onClick={() => toggle(keys[i])}>{tt('알아요')}</button>}
                {tab === 'off' && <button className="vb-x" onClick={() => toggle(keys[i])}>{tt('되돌리기')}</button>}
              </li>
            );
          })}
          {!visible.length && <li className="vb-empty">{tt('여기에 맞는 단어가 없어요')}</li>}
        </ul>
        {shownIds.length > ROWS && <button className="vb-all" onClick={() => setAll(!all)}>{all ? tt('접기') : tt('단어 {n}개 더 보기', { n: shownIds.length - ROWS })} {all ? '▴' : '▾'}</button>}
        {(tab === 'learned' || tab === 'missed') && redo.length > 0 && <button className="vb-home-cta" onClick={() => open('hard', redo)}>{tt('{n}개 다시 쓰기', { n: redo.length })}</button>}
        <div className="vb-retest">
          <button onClick={() => setView('pick')}>{tt('수준 테스트 다시 하기')}</button>
          <button className="vb-reset" onClick={reset}>{tt('단어장 새로고침')}</button>
          {import.meta.env.DEV && <button className="vb-reset" onClick={nextDay}>☀ {tt('다음날로 넘기기 (테스트)')}</button>}
        </div>
      </div>
    </section>
  );
}

/** 결과 화면: 맞힌 수, 이번 주 7칸 */
function Report({ right }: { right: number }) {
  const { state } = useStore();
  const now = Date.now(), week = weekOf(state.vocabDays, now), today = (new Date(now).getDay() + 6) % 7;
  return (<>
    <p className="vb-right"><b>{right}</b>{tt('맞힌 단어')}</p>
    <div className="vb-week" aria-label={tt('이번 주')}>
      {['월', '화', '수', '목', '금', '토', '일'].map((d, k) => <span key={d} className={(week[k] ? 'on' : '') + (k === today ? ' now' : '')}><i>{week[k] && <Icon name="check" />}</i><small>{tt(d)}</small></span>)}
    </div>
  </>);
}

/** 끝 화면의 몰랐던 단어: 하나씩 배울래요에 담을 수 있어요 */
function Missed({ code, list }: { code: string; list: Word[] }) {
  const L = langOf(code);
  const { state } = useStore();
  const { findSaved, toggleSave } = useActions();
  // 예문이 있는 문장 카드로 만들어서 배울래요의 복습·듣기를 그대로 써요
  const cardOf = (w: Word): Card => {
    const n = state.native, bare = w[3].replace(/[[\]]/g, '');
    return {
      id: `vocab-${code}-${w[0]}`, lang: L, cat: '일상', expr: w[0], ...exampleWords(cloze(w[2], w[4] ?? w[0], L === 'en') ?? ['', w[0], ''], !NO_SPACE[L]),
      tr: { [n]: bare }, mean: { [n]: w[1] }, trKey: { [n]: w[3].match(/\[(.+?)\]/)?.[1] ?? '' },
    };
  };
  return (
    <div className="vb-again">
      <p><b>{tt('몰랐던 단어 {n}개', { n: list.length })}</b><span>{tt('내일 또 나와요')}</span></p>
      <ul>
        {list.map((w) => {
          const card = cardOf(w), on = !!findSaved('w', card);
          return (
            <li key={w[0]}>
              <span><b lang={langTag(L)}>{w[0]}</b><small>{w[1]}</small></span>
              <button className={on ? 'on' : ''} aria-pressed={on} aria-label={`${w[0]} ${tt('배울래요에 저장')}`} onClick={() => toggleSave('w', card)}><Icon name="mark" /></button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** 프리미엄 표시: 알록달록한 네 갈래 반짝이 */
const Sparkle = () => (
  <svg className="vb-sparkle" viewBox="0 0 24 24" aria-hidden>
    <defs><linearGradient id="vb-sp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#00b8ff" /><stop offset=".38" stopColor="#7b3dff" /><stop offset=".68" stopColor="#ff2bd6" /><stop offset="1" stopColor="#ffc400" /></linearGradient></defs>
    <path fill="url(#vb-sp)" d="M12 0c.6 6.3 5.7 11.4 12 12-6.3.6-11.4 5.7-12 12-.6-6.3-5.7-11.4-12-12C6.3 11.4 11.4 6.3 12 0z" />
  </svg>
);

/** 프리미엄 안내 시트: 어디서 눌러도 같은 시트 (Figma 679:1141 C) */
function PremiumSheet() {
  const { toast, closeLayer } = useUi();
  return (
    <div className="pm">
      <div className="pm-head"><Sparkle /><h2>{tt('AI 채팅은 더 많이,')}<br />{tt('새 단어는 끝까지')}</h2></div>
      <div className="pm-card">
        <div className="pm-top"><b>{tt('프리미엄')}</b><em className="vb-pill">{tt('연 이용권 7일 무료')}</em></div>
        <ul>{['새 단어 제한 없이', 'AI 채팅 답 하루 40번', '번역·할 말 추천 하루 150번'].map((x) => <li key={x}>✓ {tt(x)}</li>)}</ul>
        <div className="pm-price"><span><b>9,900</b><small>{tt('원 / 월')}</small></span><small>{tt('1년 59,000원 · 한 달 약 4,900원')}</small></div>
      </div>
      {/* shortcut: 결제가 아직 없어서 안내만. 결제 붙일 때 여기서 시작 */}
      <button className="vb-hero-btn" onClick={() => { closeLayer(); toast(tt('프리미엄은 준비 중이에요')); }}>{tt('프리미엄 시작하기')}</button>
      <button className="pm-later" onClick={closeLayer}>{tt('언제든 해지할 수 있어요 · 나중에 할게요')}</button>
    </div>
  );
}

const shuffle = <T,>(a: T[]) => a.map((x) => [Math.random(), x] as const).sort((p, q) => p[0] - q[0]).map((p) => p[1]);

/** 수준 테스트 (말해보카처럼): 단어 20개의 뜻을 빠르게 고르고, 맞힌 단어는 아는 단어로 빼요 */
function Placement({ code, words, keys, chips, onDone }: { code: string; words: Word[]; keys: string[]; chips: ReactNode; onDone: (sel: string[]) => void }) {
  const L = langOf(code);
  const { state } = useStore();
  const { speak } = useUi();
  const [ids] = useState(() => placementIds(keys, state.vocab));
  const [at, setAt] = useState(0);
  const [right, setRight] = useState<string[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const i = ids[at];
  const w = i === undefined ? undefined : words[i];
  // 보기 4개: 정답 + 다른 단어 뜻 3개
  const [opts, setOpts] = useState<number[]>([]);
  useEffect(() => {
    if (i === undefined) return;
    setOpts(shuffle([i, ...shuffle(words.map((_, k) => k).filter((k) => k !== i && !sameMeaning(words[k][1], words[i][1]))).slice(0, 3)]));
    speak(words[i][0], L, { quiet: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);

  const choose = (k: number | null) => {
    if (picked !== null || i === undefined) return;
    setPicked(k ?? -1);
    if (k !== null && !state.vocabMute) (k === i ? ding : thud)();
    if (k === i) setRight((r) => [...r, keys[i]]);
    // 누르면 잠깐 정답만 보여 주고 저절로 다음
    setTimeout(() => { setPicked(null); setAt((a) => a + 1); }, k === i ? 450 : 900);
  };

  const story = (
    <div className="vb-head">
      <div className="vb-story">{ids.map((x, k) => <i key={x} className={k < at ? 'on' : k === at ? 'now' : ''} />)}</div>
      {w && <button onClick={() => onDone(right)}>{tt('건너뛰기')}</button>}
    </div>
  );

  if (!w) return (
    <div className="vb-session vb-pick">
      {story}
      <div className="vb-body vb-end">
        <span className="vb-trophy"><Icon name="check" /></span>
        <h2>{tt('{n}개를 이미 알고 있어요', { n: right.length })}</h2>
        <p>{tt('아는 단어는 빼고, 모르는 단어부터 배워요. 배우고 싶은 주제도 골라 보세요.')}</p>
        {chips}
        <div className="vb-foot"><Button kind="dark" style={{ minHeight: 49, padding: '14px 16px' }} onClick={() => onDone(right)}>{tt('학습 시작')}</Button></div>
      </div>
    </div>
  );

  return (
    <div className="vb-session vb-pick">
      {story}
      <div className="vb-body vb-test">
        <div className="vb-paper">
        <span className="rc-chip">{tt('수준 테스트')} · {langName(L)}</span>
        <button className="vb-word" onClick={() => speak(w[0], L)}><b lang={langTag(L)}>{w[0]}</b><Icon name="speak" /></button>
        {picked === null ? <p className="vb-q">{tt('알맞은 뜻을 골라 보세요')}</p> : <Verdict ok={picked === i} text={picked === i ? tt('정답이에요!') : tt('괜찮아요, 지금 배워요')} />}
        <div className="vb-opts">
          {opts.map((k) => (
            <Opt key={k} label={words[k][1]} disabled={picked !== null} onClick={() => choose(k)}
              state={picked === null ? '' : k === i ? 'ok' : k === picked ? 'no' : 'dim'} tag={picked !== null && picked !== i && k === i} />
          ))}
        </div>
        </div>
        <div className="vb-foot"><Button kind="link" onClick={() => choose(null)}>{tt('몰라요')}</Button></div>
      </div>
    </div>
  );
}

const SPEEDS = [1, 0.8, 0.6];

/** 정답은 초록 ✓, 틀린 답은 주황 ✕. 색만으로 구분하지 않게 아이콘도 같이 써요 */
const Mark = ({ no }: { no?: boolean }) => (
  <i className={`vb-mk${no ? ' no' : ''}`} aria-hidden><svg viewBox="0 0 24 24"><path d={no ? 'M8.3 8.3l7.4 7.4M15.7 8.3l-7.4 7.4' : 'M7 12.5l3.2 3.2L17 8.8'} /></svg></i>
);
const Verdict = ({ ok, text }: { ok: boolean; text: string }) => <p className={`vb-res2${ok ? ' ok' : ''}`} role="status"><Mark no={!ok} />{text}</p>;
/** 보기 하나: 고른 뒤에는 정답(초록)·내 답(주황)·나머지(흐리게)로 보여 줘요 */
function Opt({ label, state, tag, ...rest }: { label: string; state: '' | 'ok' | 'no' | 'dim'; tag?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...rest} className={state}>
      {state === 'ok' && <Mark />}{state === 'no' && <Mark no />}
      <span>{label}</span>
      {tag && <em className="vb-tag">{tt('정답')}</em>}
    </button>
  );
}

/** 내 답: 틀린 글자는 빨강, 빠진 자리는 ‸ */
function Mine({ text, ops }: { text: string; ops: Op[] }) {
  const c = [...text], out: ReactNode[] = [];
  for (let i = 0; i <= c.length; i++) {
    if (ops.some((o) => o.k === 'miss' && o.t === i)) out.push(<i key={`m${i}`} className="gap">‸</i>);
    if (i < c.length) out.push(ops.some((o) => o.k !== 'miss' && o.t === i) ? <i key={i} className="bad">{c[i]}</i> : c[i]);
  }
  return <>{out}</>;
}
/** 정답: 고쳐야 하는 글자에 초록 밑줄 */
const Right = ({ text, ops }: { text: string; ops: Op[] }) => <>{[...text].map((ch, j) => (ops.some((o) => o.k !== 'extra' && o.a === j) ? <i key={j} className="fix">{ch}</i> : ch))}</>;

/** 틀린 이유 한 줄 */
function reason(kind: string, ops: Op[], typed: string, ans: string, w: Word) {
  if (kind === 'form') return [tt('단어는 맞지만 모양이 달라요'), tt('이 문장에서는 ‘{a}’로 써요. 기본형은 ‘{b}’예요.', { a: ans, b: w[0] })];
  if (kind === 'short') return [tt('글자가 모자라요'), tt('‘{t}’까지는 맞아요. 뒤에 {n}글자가 더 있어요.', { t: typed, n: [...ans].length - [...typed].length })];
  if (kind === 'long') return [tt('글자가 더 많아요'), tt('‘{a}’까지만 쓰면 돼요.', { a: ans })];
  if (kind === 'other') return [tt('다른 단어예요'), tt('이 자리에는 ‘{m}’라는 뜻의 단어가 들어가요.', { m: w[1] })];
  const o = ops[0], t = [...typed], a = [...ans];
  const one = ops.length !== 1 ? ''
    : o.k === 'miss' ? tt('‘{c}’ 글자를 하나 빠뜨렸어요.', { c: a[o.a] })
    : o.k === 'extra' ? tt('‘{c}’ 글자가 하나 더 들어갔어요.', { c: t[o.t] })
    : tt('‘{a}’ 자리에 ‘{b}’ 글자를 썼어요.', { a: a[o.a], b: t[o.t] });
  return [tt('철자가 {n}글자 달라요', { n: ops.length }), one];
}

type Run = AppState['vocabRun'];
const TITLE: Record<Mode, string> = { learn: '단어 빈칸', review: '복습', hard: '몰랐던 단어', quick: '빠른 복습' };

/** 뜻 고르기 보기 4개: 같은 주제 단어에서 골라 헷갈리게 */
function optionsFor(code: string, i: number) {
  const words = bookOf(code), same = Object.values(TOPICS[code] ?? {}).find((t) => t.includes(words[i][0])) ?? [];
  const ok = (k: number) => k !== i && !sameMeaning(words[k][1], words[i][1]);
  const near = shuffle(words.map((_, k) => k).filter((k) => ok(k) && same.includes(words[k][0])));
  const rest = shuffle(words.map((_, k) => k).filter((k) => ok(k) && !near.includes(k)));
  return shuffle([i, ...[...near, ...rest].slice(0, 3)]);
}

// 한 판에 하루 양만큼, 단어마다 빈칸 한 번. 틀린 단어는 다 맞힐 때까지 다음 판으로 이어서
function Session({ code, ids, run, mode, onList, onMore, more }: { code: string; ids: number[]; run?: Run; mode: Mode; onList: () => void; onMore: () => void; more: boolean }) {
  const L = langOf(code);
  const { state, set } = useStore();
  const { speak } = useUi();
  const words = bookOf(code);
  const quick = mode === 'quick';
  // 정답·오답 효과음 ('소리 없이'면 안 나요)
  const fx = (ok: boolean) => { if (!state.vocabMute) (ok ? ding : thud)(); };
  const say = (t: string) => { if (!state.vocabMute) speak(t, L, { quiet: true }); };
  const [round, setRound] = useState(1);
  const [pop, setPop] = useState(false); // 바퀴가 바뀔 때만 칩이 한 번 나타나요
  const [list, setList] = useState(ids);
  const [steps, setSteps] = useState<Step[]>(() => (quick ? ids.map((w): Step => ({ w, kind: 'choose' }))
    : buildSteps(ids.filter((i) => !run?.done.includes(i)), (i) => state.vocab[keyOf(code, words[i])]?.[0] ?? 0)));
  const [at, setAt] = useState(0);
  const [done, setDone] = useState<number[]>(run?.done ?? []);
  const [miss, setMiss] = useState<number[]>(run?.miss ?? []);
  const [knew, setKnew] = useState<number[]>(run?.knew ?? []); // '이미 알아요'로 뺀 단어 (맞힌 수에 안 셈)
  // ok: 맞힘, wrong: 틀림, shown: 정답 봄. 셋 다 그 단어는 끝
  const [result, setResult] = useState<'ok' | 'wrong' | 'shown'>();
  const [hint, setHint] = useState(false);
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState<number | null>(null);
  const [knewIt, setKnewIt] = useState<number[]>(run?.knewIt ?? []); // 문제로 바로 맞힌 새 단어 (이미 알던 단어)
  const [newly, setNewly] = useState<number[]>(run?.newly ?? []); // 틀리거나 몰라서 카드로 배운 새 단어
  const step = steps[at] as Step | undefined;
  const w = step ? words[step.w] : undefined;
  const k = w ? keyOf(code, w) : '';
  const en = L === 'en';

  // 보기는 지금 문제에서 바로 만들어요 (state로 두면 문제가 바뀌어도 빈 채로 남을 때가 있었어요)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const opts = useMemo(() => (step?.kind === 'choose' ? optionsFor(code, step.w) : []), [round, at, step?.w, step?.kind]);

  const gap = w ? cloze(w[2], w[4] ?? w[0], en) ?? ['', w[0], ''] : null;
  const ans = gap?.[1] ?? '';

  useEffect(() => {
    if (!w) return;
    // 단어 카드와 고르기 문제에서 단어를 한 번 읽어 줘요
    if (step!.kind !== 'cloze') say(w[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, round]);

  // 첫 판은 단어마다 저장해서, 나갔다 와도 이어서 해요. 다 풀면 지워요
  useEffect(() => {
    if (round !== 1 || mode !== 'learn') return;
    set({ vocabRun: done.length < list.length ? { code, ids: list, done, miss, knew, knewIt, newly, words: list.map((i) => words[i][0]) } : NO_RUN });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done.length, round]);

  const advance = (n: number) => {
    // 한 바퀴 다 돌면, 카드로 배운 단어만 고르기 → 쓰기로 한 번 더
    if (mode === 'learn' && round === 1 && n >= steps.length && newly.length && !steps.some((x) => x.again))
      setSteps((st) => [...st, ...newly.map((w): Step => ({ w, kind: 'choose', again: true })), ...newly.map((w): Step => ({ w, kind: 'cloze', again: true }))]);
    setAt(n); setPop(false); setResult(undefined); setHint(false); setText(''); setChosen(null);
  };
  const go = () => advance(at + 1);
  // 맞히면 버튼 없이 저절로 다음으로. 빈칸은 예문을 읽어 주니 조금 더 기다려요
  const passed = result === 'ok' || (!!step && chosen === step.w);
  useEffect(() => {
    if (!passed) return;
    const t = setTimeout(go, result ? 1800 : 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passed, at, round]);
  const cardNext = (wi: number) => setSteps((st) => [...st.slice(0, at + 1), { w: wi, kind: 'intro' }, ...st.slice(at + 1)]);
  const markDay = () => set((s) => (s.vocabDays.includes(dayOf(Date.now())) ? {} : { vocabDays: [...s.vocabDays.slice(-400), dayOf(Date.now())] }));

  const end = (r: 'ok' | 'wrong' | 'shown' | 'skip' | 'known') => {
    if (!step || !w || result) return;
    if (r === 'known') {
      // '이미 알아요'도 새 단어 하나를 본 거라 무료 30개에서 세요
      set((s) => ({ vocab: { ...s.vocab, [k]: knownLog() }, vocabFree: s.vocab[k] ? s.vocabFree : { n: s.vocabFree.n + 1 } }));
      setDone((d) => [...d, step.w]); setKnew((x) => [...x, step.w]);
      // 보기·고르기 화면이면 뒤의 문제도 건너뛰어요
      let n = at + 1;
      while (steps[n]?.w === step.w) n++;
      advance(n);
      return;
    }
    const missed = r !== 'ok' || hint;
    if (!step.again) setDone((d) => [...d, step.w]);
    if (missed) setMiss((m) => [...m, step.w]);
    markDay();
    // 첫 판은 맞힘·틀림 모두 기록, 다시 하는 판은 이미 1칸이라 그대로
    set((s) => {
      const box = nextBox(s.vocab[k]?.[0] ?? 0, missed);
      // 처음 배우는 단어면 무료 한도에서 하나 써요
      const vocabFree = s.vocab[k] ? s.vocabFree : { n: s.vocabFree.n + 1 };
      const vocab = (round === 1 && !step.again) || missed ? { ...s.vocab, [k]: [box, dueAt(box, Date.now())] as [number, number] } : s.vocab;
      return { vocab, vocabFree };
    });
    if (r === 'skip') return go();
    setResult(r);
    if (r !== 'shown') fx(r === 'ok');
    say(w[2]);
  };

  const choose = (c: number) => {
    if (!step || chosen !== null) return;
    setChosen(c);
    const right = c === step.w;
    if (c >= 0) fx(right); // '몰라요'(-1)는 틀린 게 아니라 조용히
    if (!quick && step.again && !right) cardNext(step.w);
    // 새 단어 첫 문제: 맞히면 '이미 알던 단어'(2칸), 틀리거나 몰라요면 카드로 배우고(1칸) 뒤에서 다시
    if (!quick && !step.again) {
      setDone((d) => [...d, step.w]);
      markDay();
      set((s) => {
        const box = right ? 2 : 1;
        return {
          vocab: { ...s.vocab, [k]: [box, dueAt(box, Date.now())] as [number, number] },
          vocabFree: s.vocab[k] ? s.vocabFree : { n: s.vocabFree.n + 1 },
        };
      });
      if (right) setKnewIt((x) => [...x, step.w]);
      else { setNewly((x) => [...x, step.w]); cardNext(step.w); }
    }
    // 빠른 복습은 고르기가 곧 문제예요 (기록은 바꾸지 않아요)
    if (quick) { setDone((d) => [...d, step.w]); if (c !== step.w) setMiss((m) => [...m, step.w]); markDay(); }
  };

  // 베트남어는 빈칸 연습과 같은 규칙 (성조 자리 표기, 끝 문장부호)
  const same = (a: string) => L === 'vi' ? norm(a, L) : a.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');
  const check = () => { if (text.trim() && !result) end(same(text) === same(ans) ? 'ok' : 'wrong'); };
  const again = () => { setRound((r) => r + 1); setPop(true); setList(miss); setSteps(miss.map((w): Step => ({ w, kind: quick ? 'choose' : 'cloze' }))); setAt(0); setDone([]); setMiss([]); setKnew([]); };
  // 오늘 단어 전체를 한 줄로: g 통과, o 연습 중, r 3번째 도전부터(보라), '' 아직 안 푼 단어
  const left = new Set(list);
  // 이번 바퀴에서 아직 안 푼 단어는 회색, 틀린 단어만 색칠해요
  const st = (x: number) => round > 1 && !left.has(x) ? 'g'
    : miss.includes(x) || (newly.includes(x) && steps.slice(at).some((y) => y.w === x && y.again)) ? (round > 2 ? 'r' : 'o')
    : done.includes(x) ? 'g' : '';
  const sts = ids.map(st);
  const pass = sts.filter((x) => x === 'g').length, prac = round > 1 ? [...left].filter((x) => st(x) !== 'g').length : sts.filter((x) => x === 'o').length;
  const rest = ids.length - pass - prac;
  // 다시 나온 단어는 매 바퀴 틀린 단어라, 바퀴 번호가 곧 그 단어의 도전 횟수예요
  const [tryA, tryB = ''] = tt('이 단어 {n}번째 도전', { n: '\u0000' }).split('\u0000');
  const unit = tryB.match(/^번째/)?.[0] ?? '';
  const roundChip = (
    <span className={`vb-try${round > 2 ? ' hot' : ''}${pop ? ' pop' : ''}`}>
      <i aria-hidden>{round > 2 ? '✨' : '💪'}</i>
      <span>{tryA}<b>{round}{unit}</b>{tryB.slice(unit.length)}{round > 2 ? ` · ${tt('이번엔 꼭!')}` : '!'}</span>
    </span>
  );
  const big = { minHeight: 49, padding: '14px 16px' };

  // 인스타그램 스토리처럼 단어마다 한 칸
  const prog = (<>
    <div className="vb-head">
      <div className="vb-story" role="progressbar" aria-valuenow={pass} aria-valuemax={ids.length}>
        {ids.map((x, i) => <i key={x} className={step?.w === x ? 'now' : sts[i]} />)}
      </div>
      <button className={`vb-mute${state.vocabMute ? ' on' : ''}`} aria-pressed={state.vocabMute} onClick={() => set({ vocabMute: !state.vocabMute })}
        aria-label={tt('소리 없이')}><Icon name="speak" />{state.vocabMute && <i aria-hidden />}</button>
      <button onClick={onList}>{tt('목록')}</button>
    </div>
    <div className="vb-sum">
      <b>{tt('단어 {n}개', { n: ids.length })}</b>
      <span className="g">{tt('{n} 통과', { n: pass })}</span>
      {prac > 0 && <span className={round > 2 ? 'r' : 'o'}>{tt('{n} 연습 중', { n: prac })}</span>}
      {rest > 0 && <span>{tt('{n} 남음', { n: rest })}</span>}
    </div>
  </>);

  if (!step || !w) {
    const right = Math.max(0, list.length - new Set(miss).size - knew.length);
    const all = round === 1 ? right : list.length - knew.length;
    // 이번 판에서 몰랐던 단어: 1칸에 있어서 내일 또 나와요 (빠른 복습은 날짜를 안 바꿔서 빼요)
    const again1 = quick ? [] : ids.filter((x) => state.vocab[keyOf(code, words[x])]?.[0] === 1);
    return (
      <div className="vb-session">
        {prog}
        <div className="vb-body vb-end">
          {miss.length ? (
            <>
              <h2>{pass ? tt('{a}개 중 {b}개 통과!', { a: ids.length, b: pass }) : tt('한 번 더 해 봐요')}</h2>
              <p>{tt('남은 {n}개만 이어서 연습해요', { n: new Set(miss).size })}</p>
              <ul className="vb-next">
                {[...new Set(miss)].map((x) => (
                  <li key={x}><button onClick={() => speak(words[x][0], L)} aria-label={`${words[x][0]} ${tt('듣기')}`}><b lang={langTag(L)}>{words[x][0]}<Icon name="speak" /></b><small>{words[x][1]}</small></button>
                    <em className={round + 1 > 2 ? 'hot' : ''}>{tt('다음이 {n}번째 도전', { n: round + 1 })}</em></li>
                ))}
              </ul>
              <div className="vb-foot"><Button style={big} onClick={again}>{tt('이어서 공부하기')}</Button></div>
            </>
          ) : (
            <>
              <div className="vb-paper">
                <h2>{mode === 'learn' && (knewIt.length || newly.length) ? tt('{n}개 끝!', { n: ids.length }) : all > 0 ? tt('{n}개 모두 맞혔어요!', { n: all }) : tt('다 끝났어요!')}</h2>
                {mode === 'learn' && (knewIt.length > 0 || newly.length > 0) && <p>{tt('이미 알던 단어 {a}개 · 새로 배운 단어 {b}개', { a: knewIt.length, b: newly.length })}</p>}
                <Report right={mode === 'learn' && newly.length ? knewIt.length : all} />
                {again1.length > 0 && <Missed code={code} list={again1.map((x) => words[x])} />}
              </div>
              <div className="vb-foot">
                {mode === 'learn' && more && <Button style={big} onClick={onMore}>{tt('이어서 {n}개 더 배우기', { n: SESSION })}</Button>}
                <Button kind={mode === 'learn' && more ? 'link' : 'dark'} style={mode === 'learn' && more ? undefined : big} onClick={onList}>{tt('단어장으로')}</Button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // 틀리거나 몰라요를 누른 뒤에만 나오는 단어 카드
  if (step.kind === 'intro') return (
    <div className="vb-session">
      {prog}
      <div className="vb-body">
        <div className="vb-paper">
          <small className="vb-q">{tt('새로 배워요')}</small>
          <button className="vb-word" onClick={() => speak(w[0], L)}><b lang={langTag(L)}>{w[0]}</b><Icon name="speak" /></button>
          <p className="vb-mean">{w[1]}</p>
          <button className="vb-ex" onClick={() => speak(w[2], L)}><span><b lang={langTag(L)}>{gap![0]}<mark>{gap![1]}</mark>{gap![2]}</b><small>{w[3].split(/\[|\]/).map((t, i) => (i % 2 ? <mark key={i}>{t}</mark> : t))}</small></span><Icon name="speak" /></button>
          <p className="vb-later">{step.again ? tt('조금 뒤에 써 보면서 한 번 더 익혀요') : tt('이 단어는 조금 뒤에 한 번 더 나와요')}</p>
        </div>
        <div className="vb-foot"><Button kind="dark" style={big} onClick={go}>{tt('외웠어요')}</Button></div>
      </div>
    </div>
  );

  if (step.kind === 'choose') return (
    <div className="vb-session">
      {prog}
      <div className="vb-body vb-test">
        <div className="vb-paper">
        {round > 1 ? roundChip : <span className="rc-chip">{quick ? tt('빠른 복습') : step.again ? tt('다시 한 번') : tt('단어')} · {langName(L)}</span>}
        <button className="vb-word" onClick={() => speak(w[0], L)}><b lang={langTag(L)}>{w[0]}</b><Icon name="speak" /></button>
        {!quick && gap && <p className="vb-in" lang={langTag(L)}>{gap[0]}<mark>{gap[1]}</mark>{gap[2]}</p>}
        {chosen === null ? <p className="vb-q">{tt('알맞은 뜻은?')}</p>
          : <Verdict ok={chosen === step.w} text={chosen === step.w ? (step.again || quick ? tt('정답이에요!') : tt('알고 있었네요!')) : step.again || quick ? tt('괜찮아요, 다시 기억해 봐요') : tt('괜찮아요, 지금 배워요')} />}
        <div className="vb-opts">
          {opts.map((o) => (
            <Opt key={o} label={words[o][1]} disabled={chosen !== null} onClick={() => choose(o)}
              state={chosen === null ? '' : o === step.w ? 'ok' : o === chosen ? 'no' : 'dim'} tag={chosen !== null && chosen !== step.w && o === step.w} />
          ))}
        </div>
        </div>
        <div className="vb-foot" style={passed ? { visibility: 'hidden' } : undefined}>
          {chosen !== null && !passed
            ? <Button kind="dark" style={big} onClick={go}>{quick ? tt('다음') : tt('배우기')}</Button>
            : <Button kind="link" onClick={() => choose(-1)}>{tt('몰라요')}</Button>}
        </div>
      </div>
    </div>
  );

  const typed = text.normalize('NFC').trim(); // 베트남어 성조 글자는 키보드에 따라 여러 글자로 나뉘어 들어와요
  const fault = result === 'wrong' ? why(typed, ans, w[0]) : null;
  const [title, detail] = fault ? reason(fault.kind, fault.ops, typed, ans, w) : ['', ''];
  const marks = fault && fault.kind !== 'other' ? fault.ops : [];

  return (
    <div className="vb-session">
      {prog}
      <div className="vb-body">
        <div className={`rcard ex vb-card${result ? ' ' + result : ''}`}>
          {result ? (
            <div className="vb-res">
              <span className="ic">{result === 'ok' ? <Icon name="check" /> : '!'}</span>
              <b>{result === 'ok' ? tt('정답이에요!') : tt('괜찮아요, 다음에 또 나와요')}</b>
            </div>
          ) : round > 1 ? roundChip : <span className="rc-chip">{step.again ? tt('써 보기 · 틀렸던 단어만') : `${tt(TITLE[mode])} · ${langName(L)}`}</span>}
          <form onSubmit={(e) => { e.preventDefault(); check(); }}>
            <p className="rc-s" lang={langTag(L)}>
              {gap![0]}
              <span className="vb-slot">
                <span className={`ex-blank${result === 'ok' ? ' ok' : result === 'wrong' ? ' no shake' : result === 'shown' ? ' show' : hint ? ' hinted' : ''}`}>
                  {result === 'ok' || result === 'shown' ? ans : result === 'wrong' ? typed : (
                    <input key={at} autoFocus value={text} onChange={(e) => { setText(e.target.value); if (same(e.target.value) === same(ans)) end('ok'); }}
                      style={{ width: `${(Math.max([...ans].length, [...text].length) + 1) * (en ? 0.8 : 1.4)}ch` }}
                      placeholder={hint ? hintShape(ans) : '·'.repeat([...ans].length)}
                      aria-label={tt('빈칸을 채워 보세요')} enterKeyHint="done"
                      autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} />
                  )}
                </span>
                {/* 기본형은 답을 거의 알려 줘서 풀기 전에는 숨기고, 답을 본 뒤에만 보여 줘요 */}
                {hint && !result && <small>{tt('{n}글자', { n: [...ans].length })}</small>}
              </span>
              {gap![2]}
            </p>
          </form>
          <p className="rc-tr">{w[3].split(/\[|\]/).map((t, i) => (i % 2 ? <mark key={i} className="vb-gap">{t}</mark> : t))}</p>
          {result === 'ok' && <p className="vb-meanline" lang={langTag(L)}>{ans} = {w[1]}{ans !== w[0] ? ` · ${tt('기본형')} ${w[0]}` : ''}</p>}

          {fault && (
            <div className="vb-why" role="alert">
              <b>{title}</b>
              <div className="vb-row"><small>✕ {tt('내 답')}</small><span lang={langTag(L)}><Mine text={typed} ops={marks} /></span></div>
              <div className="vb-row right"><small>✓ {tt('정답')}</small><span lang={langTag(L)}><Right text={ans} ops={marks} /></span></div>
              {detail && <p>{detail}</p>}
              <p className="mean">{ans} = {w[1]}{ans !== w[0] && fault.kind !== 'form' ? ` · ${tt('기본형')} ${w[0]}` : ''}</p>
            </div>
          )}
          {result === 'shown' && (
            <div className="vb-ans">
              <b>{tt('정답은')} <span lang={langTag(L)}>{ans}</span></b>
              <small>{w[1]}{ans !== w[0] ? ` · ${tt('기본형')} ${w[0]}` : ''}</small>
            </div>
          )}

          <div className="vb-audio">
            <button className="play" aria-label={tt('예문 듣기')} onClick={() => speak(w[2], L)}><Icon name="speak" /></button>
            <span>{tt('예문 듣기')}</span>
            <div className="spd" role="radiogroup" aria-label={tt('듣기 속도')}>
              {SPEEDS.map((v) => (
                <button key={v} role="radio" aria-checked={state.speed === v} className={state.speed === v ? 'on' : ''}
                  onClick={() => { set({ speed: v }); speak(w[2], L, { speed: v }); }}>{v}×</button>
              ))}
            </div>
          </div>

          {!result && (hint
            ? <button className="vb-act vb-ans-btn" onClick={() => end('shown')}><Icon name="eye" />{tt('정답 보기')}</button>
            : <button className="vb-act vb-hint-btn" onClick={() => setHint(true)}><Icon name="bulb" />{tt('힌트 보기')}</button>)}
        </div>

        <div className="vb-foot" style={passed ? { visibility: 'hidden' } : undefined}>
          {result && !passed
            ? <Button kind="dark" style={big} onClick={go}>{tt('다음')}</Button>
            : <>
                <Button kind="dark" style={big} disabled={!text.trim()} onPointerDown={(e) => e.preventDefault()} onClick={check}>{tt('확인')}</Button>
                <div className="vb-links">
                  <Button kind="link" auto onClick={() => end('skip')}>{tt('건너뛰기')}</Button>
                  <i aria-hidden>·</i>
                  <Button kind="link" auto onClick={() => end('known')}>{tt('이미 알아요')}</Button>
                </div>
              </>}
        </div>
      </div>
    </div>
  );
}
