import { useEffect, useMemo, useRef, useState } from 'react';
import { CARDS } from '../data';
import { tt } from '../i18n';
import { cardChapters, placeCats, resumeCard, seenIds } from '../lib/course';
import { cardStart } from '../lib/level';
import { langName, langTag, trOf } from '../lib/text';
import { useStore } from '../store';
import { useUi } from '../ui';
import { Icon } from './Icon';
import { SheetHead } from './Layer';
import './chapters.css';

/** 문장 챕터 목록 시트 (문단의 ChapterSheet와 같은 모양). 고르면 그 챕터에서 아직 안 본 첫 문장으로 가요 */
export function CardChapterSheet({ lang: at, now, onPick }: { lang: string; /** 지금 보는 문장 id */ now: string; onPick: (id: string) => void }) {
  const { state } = useStore();
  const { closeLayer } = useUi();
  const [lang, setLang] = useState(at);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- CARDS는 언어를 받을 때마다 길이가 늘어요
  const chs = useMemo(() => cardChapters(CARDS, lang, placeCats(state.places)), [lang, state.places, CARDS.length]);
  const seen = seenIds(state);
  // 지금 보는 언어가 아니면 실력 테스트로 정한 챕터가 보이게
  const start = chs.some((c) => c.list.some((x) => x.id === now)) ? -1 : cardStart(chs, state.testAt[lang], state.places);
  const cur = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // scrollIntoView는 뒤 화면까지 밀어 올려서, 목록만 움직여요
    const b = cur.current, box = b?.closest('ol');
    if (b && box) box.scrollTop = b.offsetTop - (box.clientHeight - b.offsetHeight) / 2;
  }, [lang]);
  return (
    <>
      <SheetHead title={tt('챕터')} />
      <p className="pch-note">{tt('쉬운 것부터 차례대로예요. 챕터 1부터 하나씩 들어 보세요.')}</p>
      {state.learn.length > 1 && (
        <div className="pch-langs" role="radiogroup" aria-label={tt('언어')}>
          {state.learn.map((l) => <button key={l} role="radio" aria-checked={l === lang} className={l === lang ? 'on' : ''} onClick={() => setLang(l)}>{langName(l)}</button>)}
        </div>
      )}
      <ol className="pch-list" key={lang}>
        {chs.map(({ level, list }, i) => {
          const n = list.filter((c) => seen.has(c.id)).length;
          const on = list.some((c) => c.id === now), all = n === list.length;
          return (
            <li key={i}>
              {level !== chs[i - 1]?.level && <h4>{tt(level)}</h4>}
              <button ref={on || i === start ? cur : undefined} className={on ? 'on' : ''} aria-current={on || undefined}
                onClick={() => { if (!on) onPick(resumeCard(list, '', seen)); closeLayer(); }}>
                <i className={all ? 'fin' : ''}>{all ? <Icon name="check" /> : i + 1}</i>
                <span><b>{tt('챕터 {n}', { n: i + 1 })}</b><small lang={langTag(state.native)}>{list.slice(0, 3).map((c) => trOf(c.tr, state.native)).join(' · ')}</small></span>
                <em>{n}/{list.length}</em>
              </button>
            </li>
          );
        })}
      </ol>
    </>
  );
}
