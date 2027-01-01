import { useEffect, useMemo, useRef, useState } from 'react';
import { tt } from '../i18n';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { CARDS } from '../data';
import { loadParas, PARAS, PARA_TEXT } from '../data/paragraph';
import { cardsStatus, loadCards } from '../lib/cards';
import { cardChapters, placeCats, resumeCard, seenIds } from '../lib/course';
import { feedCards } from '../lib/feed';
import { cardStart, chapterAt, KINDS, levelAt, question, resultOf, rungs, type Q } from '../lib/level';
import { chapters, resume } from '../lib/paraOrder';
import { langName, langTag, sentence, trOf } from '../lib/text';
import { useStore } from '../store';
import { useUi } from '../ui';
import { ding, thud } from './Exercise';
import { forgetPlace } from './Feed';
import '../components/level.css';

const ASK = { gap: '빈칸에 들어갈 말은?', mean: '알맞은 뜻은?', para: '이 글에 나오는 말은?' };

/** 실력 테스트 12문제. 끝까지 풀면 그 언어의 문장·문단 시작 챕터로 옮겨요. 중간에 나가면 아무것도 안 바뀌어요. 여는 법: useUi().openLevel(언어) */
export function LevelTest() {
  const { state, set } = useStore();
  const { level: { lang, back }, go, openDialog, cats, setCats, tab, setTab } = useUi();
  const { native } = state;
  const [load, setLoad] = useState<'load' | 'ok' | 'fail'>('load');
  useEffect(() => {
    let on = true;
    Promise.all([loadCards([lang]), loadParas([lang, native])])
      .then(() => cardsStatus([lang]) === 'ok', () => false)
      .then((ok) => { if (on) setLoad(ok ? 'ok' : 'fail'); });
    return () => { on = false; };
  }, [lang, native]);

  const src = useMemo(() => (load === 'ok'
    ? { cards: cardChapters(CARDS, lang), paras: chapters(PARAS, lang), src: PARA_TEXT[lang], tr: PARA_TEXT[native], native } : undefined), [load, lang, native]);
  const [oks, setOks] = useState<boolean[]>([]);
  const used = useRef<string[]>([]);
  const [q, setQ] = useState<Q>();
  const [picked, setPicked] = useState<string | null>(null);
  const [end, setEnd] = useState<{ level: string; card: number; para: number }>();
  const n = oks.length;
  useEffect(() => {
    if (!src || n >= KINDS.length) return;
    const next = question(src, n, rungs(oks)[n], used.current);
    if (next) used.current.push(next.id);
    setQ(next); setPicked(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, n]);

  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const finish = (all: boolean[]) => {
    const mine = cardChapters(CARDS, lang, placeCats(state.places)); // 문제는 난이도 순서로 내고, 시작은 둘러보기에 보이는 순서로
    const r = resultOf(all), card = cardStart(mine, r, state.places), para = chapterAt(src!.paras, r);
    const feedAt = resumeCard(mine[card].list, '', seenIds(state));
    // 켜 둔 필터 때문에 그 문장이 안 보이면 필터를 풀어요
    if (!feedCards({ ...state, feedAt }, cats, tab).some((c) => c.id === feedAt)) { set({ level: '전체' }); setTab(''); setCats([]); }
    set((s) => ({ testAt: { ...s.testAt, [lang]: r }, feedAt, paraAt: resume([src!.paras[para]], lang, '', s.paraDone) }));
    forgetPlace();
    setEnd({ level: levelAt(r), card: card + 1, para: para + 1 });
  };
  const choose = (o: string) => {
    if (picked !== null || !q) return;
    const ok = o === q.answer, all = [...oks, ok];
    setPicked(o);
    (ok ? ding : thud)();
    // 누르면 잠깐 정답만 보여 주고 저절로 다음
    timer.current = window.setTimeout(() => { setOks(all); if (all.length === KINDS.length) finish(all); }, ok ? 450 : 1100);
  };
  const quit = () => openDialog(tt('테스트를 그만할까요?'), tt('지금까지 푼 문제는 저장되지 않아요.'), [
    { label: tt('그만하기'), kind: 'light', fn: () => go(back) },
    { label: tt('계속하기'), kind: 'dark' },
  ]);

  const chip = <span className="rc-chip">{tt('실력 테스트')} · {langName(lang)}</span>;
  if (end) return (
    <section className="screen lt"><div className="vb-session vb-pick"><div className="vb-body vb-end">
      <span className="vb-trophy"><Icon name="check" /></span>
      {chip}
      <h2>{tt('{lv}부터 시작하면 좋아요', { lv: tt(end.level) })}</h2>
      <p>{tt('{a}문제 중 {n}개 맞혔어요. 다른 챕터도 언제든 고를 수 있어요.', { a: KINDS.length, n: oks.filter(Boolean).length })}</p>
      <div className="lt-go">
        {([['feed', 'copy', '문장', end.card], ['para', 'book', '문단', end.para]] as const).map(([to, icon, name, ch]) => (
          <button key={to} onClick={() => go(to)}>
            <i><Icon name={icon} /></i><span><small>{tt(name)}</small><b>{tt('챕터 {n}', { n: ch })}</b></span><em>{tt('시작')}</em>
          </button>
        ))}
      </div>
    </div></div></section>
  );

  return (
    <section className="screen lt"><div className="vb-session vb-pick">
      <div className="vb-head">
        <div className="vb-story" role="progressbar" aria-label={tt('실력 테스트')} aria-valuemin={0} aria-valuemax={KINDS.length} aria-valuenow={n}>
          {KINDS.map((_, k) => <i key={k} className={k < n ? 'on' : k === n ? 'now' : ''} />)}
        </div>
        <button onClick={n || picked !== null ? quit : () => go(back)}>{tt('나가기')}</button>
      </div>
      {!q ? (
        <div className="empty" role="status">
          {load !== 'fail' ? tt('문장을 불러오고 있어요') : <>
            <b style={{ color: 'var(--ink)', fontSize: 16 }}>{tt('문장을 불러오지 못했어요')}</b>
            {tt('인터넷 연결을 확인하고 다시 열어 주세요.')}
          </>}
        </div>
      ) : (
        <div className="vb-body vb-test" key={n}>
          <div className="vb-paper">
            {chip}
            {q.lines ? <div className="lt-p" lang={langTag(lang)}>{q.lines.map((l) => <p key={l}>{l}</p>)}</div>
              : <p className="lt-s" lang={langTag(lang)}>{q.kind === 'mean' ? sentence(q.card!) : <Gap q={q} shown={picked !== null} />}</p>}
            {q.kind === 'gap' && <p className="lt-tr">{trOf(q.card!.tr, native)}</p>}
            <p className="vb-q" role="status">{picked === null ? tt(ASK[q.kind]) : picked === q.answer ? tt('정답이에요!') : tt('괜찮아요, 다음 문제로 가요')}</p>
            <div className="vb-opts" lang={langTag(q.kind === 'gap' ? lang : native)}>
              {q.opts.map((o) => {
                const s = picked === null ? '' : o === q.answer ? 'ok' : o === picked ? 'no' : 'dim';
                return (
                  <button key={o} className={s} disabled={picked !== null} onClick={() => choose(o)}>
                    {(s === 'ok' || s === 'no') && <i className={`vb-mk${s === 'no' ? ' no' : ''}`} aria-hidden><svg viewBox="0 0 24 24"><path d={s === 'no' ? 'M8.3 8.3l7.4 7.4M15.7 8.3l-7.4 7.4' : 'M7 12.5l3.2 3.2L17 8.8'} /></svg></i>}
                    <span>{o}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="vb-foot"><Button kind="link" disabled={picked !== null} onClick={() => choose('')}>{tt('몰라요')}</Button></div>
        </div>
      )}
    </div></section>
  );
}

/** 문장에서 핵심 표현 자리를 빈칸으로. 답을 고르면 그 자리에 정답이 나와요 */
function Gap({ q: { card: c, answer }, shown }: { q: Q; shown: boolean }) {
  const sp = c!.lang === 'ja' || c!.lang === 'zh' ? '' : ' ', [a, z] = [c!.key[0], c!.key[c!.key.length - 1]];
  const tail = c!.words[z].match(/[.,;:!?。、，；：！？]+$/)?.[0] ?? '', head = c!.words[a].match(/^[¡¿]+/)?.[0] ?? '';
  return <>{c!.words.slice(0, a).join(sp)}{a > 0 && sp}{head}<mark className={shown ? 'on' : ''}>{shown ? answer : '\u00a0'}</mark>{tail}{sp}{c!.words.slice(z + 1).join(sp)}</>;
}
