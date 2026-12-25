import { useEffect, useMemo, useState } from 'react';
import { tt } from '../i18n';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { ParaCard } from '../components/ParaCard';
import { loadParas, PARAS, PARA_TEXT } from '../data/paragraph';
import { feedCards, videoCards } from '../lib/feed';
import { orderParas, paraKey } from '../lib/paraOrder';
import { useStore } from '../store';
import type { AppState } from '../types';
import { useUi } from '../ui';

// 앱을 켤 때 한 번 정해요: 듣거나 저장하는 사이에 순서가 바뀌지 않게. 다 들은 문단은 다음에 켤 때 뒤로 가요
let start: { done: string[]; likes: Record<string, number>; at: string } | undefined;
function begin(s: AppState) {
  const likes: Record<string, number> = {};
  s.saved.forEach((x) => { likes[x.card.cat] = (likes[x.card.cat] ?? 0) + 1; });
  return { done: s.paraDone, likes, at: s.paraDone.includes(s.paraAt) ? '' : s.paraAt }; // 다 들은 문단에서 껐으면 새 문단부터
}

export function Paragraph() {
  const ui = useUi();
  const { state, set } = useStore();
  const { learn, level, native } = state;
  const from = (start ??= begin(state));
  const list = useMemo(() => orderParas(PARAS, { learn, level, done: from.done, likes: from.likes }), [learn, level, from]);
  const [cur, setCur] = useState(from.at);
  const i = Math.max(0, list.findIndex((r) => paraKey(r.lang, r.m.id) === cur));
  const para = list[i];
  const key = para && paraKey(para.lang, para.m.id);
  useEffect(() => { if (key) { from.at = key; set({ paraAt: key }); } }, [key, from, set]);
  const move = (d: number) => (list[i + d] ? () => setCur(paraKey(list[i + d].lang, list[i + d].m.id)) : undefined);

  const lang = para?.lang;
  const [failed, setFailed] = useState(false);
  const [, redraw] = useState(0);
  useEffect(() => {
    if (!lang) return;
    let on = true;
    setFailed(false);
    loadParas([lang, native]).then(() => { if (on) redraw((n) => n + 1); }, () => { if (on) setFailed(true); });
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
            <button className="on" aria-current="page"><Icon name="book" />{tt('문단')}<small>{list.length}</small></button>
            <button hidden onClick={() => ui.go('shorts')}><Icon name="play" />{tt('쇼츠')}<small>{vidN}</small></button>
          </div>
        </div>
      </div>

      {para && src && tr ? (
        <ParaCard key={key} para={para} src={src} tr={tr} done={state.paraDone.includes(key)}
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
