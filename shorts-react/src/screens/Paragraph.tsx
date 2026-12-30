import { useEffect, useMemo, useState } from 'react';
import { chapterShort, tt } from '../i18n';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { ChapterSheet } from '../components/ChapterSheet';
import { useLevelAsk } from '../components/LevelAsk';
import { ParaCard } from '../components/ParaCard';
import { loadParas, PARAS, PARA_TEXT } from '../data/paragraph';
import { feedCards, videoCards } from '../lib/feed';
import { startOf } from '../lib/level';
import { chapters, paraKey, paraLangs, resume } from '../lib/paraOrder';
import { plain } from '../lib/paraText';
import { ROMAN } from '../lib/roman';
import { useStore } from '../store';
import { useUi } from '../ui';

export function Paragraph() {
  const ui = useUi();
  const { state, set } = useStore();
  const { learn, level, native } = state;
  const langs = useMemo(() => paraLangs(learn), [learn]);
  const [at, setAt] = useState(state.paraAt);
  // 보던 문단의 언어를 더는 안 배우면 첫 번째 언어로
  const now = langs.find((l) => at.startsWith(`${l}/`) || at === paraKey(l, 'saturday')) ?? langs[0];
  const chs = useMemo(() => (now ? chapters(PARAS, now) : []), [now]);
  const flat = useMemo(() => chs.flatMap((c) => c.list), [chs]);
  // 들어올 때 한 번: 다 들은 문단에서 나갔으면 그다음부터
  const [opened, setOpened] = useState(false);
  const cur = opened && flat.some((m) => paraKey(now, m.id) === at) ? at : now ? resume(chs, now, at, state.paraDone, level, startOf(chs, state.testAt[now])) : '';
  useEffect(() => { setOpened(true); if (cur) { setAt(cur); set({ paraAt: cur }); } }, [cur, set]);
  useLevelAsk(now);
  const i = flat.findIndex((m) => paraKey(now, m.id) === cur);
  const para = useMemo(() => (flat[i] ? { lang: now, m: flat[i] } : undefined), [flat, i, now]);
  const key = cur;
  const move = (d: number) => (flat[i + d] ? () => setAt(paraKey(now, flat[i + d].id)) : undefined);
  const chapter = chs.findIndex((c) => !!para && c.list.includes(para.m));

  const lang = para?.lang;
  const [failed, setFailed] = useState(false);
  const [, redraw] = useState(0);
  useEffect(() => {
    if (!lang) return;
    let on = true;
    setFailed(false);
    loadParas([lang, native, ...(lang === 'en' ? ['ipa_en'] : [])]).then(() => { if (on) redraw((n) => n + 1); }, () => { if (on) setFailed(true); });
    return () => { on = false; };
  }, [lang, native]);
  const src = para && PARA_TEXT[para.lang]?.[para.m.id], tr = para && PARA_TEXT[native]?.[para.m.id];

  const textN = useMemo(() => feedCards(state, [], '').length, [state]);
  const vidN = useMemo(() => videoCards(state).length, [state]);

  return (
    <section className="screen glow para">
      <div className="feed-top">
        <div className="ft-row">
          <div className="mode-tabs">
            <button onClick={() => ui.go('feed')}><Icon name="copy" />{tt('문장')}<small>{textN}</small></button>
            <button className="on" aria-current="page"><Icon name="book" />{tt('문단')}<small>{flat.length}</small></button>
            <button hidden onClick={() => ui.go('shorts')}><Icon name="play" />{tt('쇼츠')}<small>{vidN}</small></button>
          </div>
          {para && (
            <button className="ft-btn" aria-haspopup="dialog" onClick={() => ui.openSheet(<ChapterSheet langs={langs} now={key} onPick={setAt} />)}>
              {chapterShort(chapter + 1)}<small>{chs[chapter].list.indexOf(para.m) + 1}/{chs[chapter].list.length}</small><Icon name="chev" />
            </button>
          )}
        </div>
      </div>

      {para && src && tr ? (
        <ParaCard key={key} para={para} src={src} tr={tr} pron={PARA_TEXT[`ipa_${para.lang}`]?.[para.m.id] ?? (ROMAN[para.lang] && src.map((l) => ROMAN[para.lang](plain(l))))} done={state.paraDone.includes(key)}
          onDone={() => set((s) => ({ paraDone: [...s.paraDone, key] }))} onPrev={move(-1)} onNext={move(1)} />
      ) : (
        <div className="empty" role="status">
          {!para ? <>
            <b style={{ color: 'var(--ink)', fontSize: 16 }}>{tt('조건에 맞는 문단이 없어요')}</b>
            {tt('문장 탭의 필터에서 난이도를 바꿔 보세요.')}
            <Button kind="line" auto style={{ marginTop: 12, minHeight: 44, fontSize: 14 }} onClick={() => ui.go('feed')}>{tt('문장 탭으로 가기')}</Button>
          </> : !failed ? tt('문장을 불러오고 있어요') : <>
            <b style={{ color: 'var(--ink)', fontSize: 16 }}>{tt('문장을 불러오지 못했어요')}</b>
            {tt('인터넷 연결을 확인하고 다시 열어 주세요.')}
            <Button kind="line" auto style={{ marginTop: 12, minHeight: 44, fontSize: 14 }} onClick={() => location.reload()}>{tt('다시 열기')}</Button>
          </>}
        </div>
      )}
    </section>
  );
}
