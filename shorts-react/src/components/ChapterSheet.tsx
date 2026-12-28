import { useEffect, useMemo, useRef, useState } from 'react';
import { tt } from '../i18n';
import { PARA_TEXT, PARAS } from '../data/paragraph';
import { chapters, paraKey, resume } from '../lib/paraOrder';
import { startOf } from '../lib/level';
import { langName, langTag } from '../lib/text';
import { useStore } from '../store';
import { useUi } from '../ui';
import { Icon } from './Icon';
import { SheetHead } from './Layer';

/** 챕터 목록 시트. 고르면 그 챕터에서 아직 안 들은 첫 문단으로 가요 */
export function ChapterSheet({ langs, now, onPick }: { langs: string[]; /** 지금 보는 문단 */ now: string; onPick: (key: string) => void }) {
  const { state } = useStore();
  const { closeLayer } = useUi();
  const [lang, setLang] = useState(() => langs.find((l) => PARAS.some((m) => paraKey(l, m.id) === now)) ?? langs[0]);
  const chs = useMemo(() => chapters(PARAS, lang), [lang]);
  const done = new Set(state.paraDone);
  // 지금 보는 언어가 아니면 실력 테스트로 정한 챕터가 보이게
  const start = chs.some((c) => c.list.some((x) => paraKey(lang, x.id) === now)) ? -1 : startOf(chs, state.testAt[lang]);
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
      {langs.length > 1 && (
        <div className="pch-langs" role="radiogroup" aria-label={tt('언어')}>
          {langs.map((l) => <button key={l} role="radio" aria-checked={l === lang} className={l === lang ? 'on' : ''} onClick={() => setLang(l)}>{langName(l)}</button>)}
        </div>
      )}
      <ol className="pch-list" key={lang}>
        {chs.map(({ level, list }, i) => {
          const keys = list.map((m) => paraKey(lang, m.id)), n = keys.filter((k) => done.has(k)).length;
          const on = keys.includes(now), all = n === list.length;
          return (
            <li key={i}>
              {level !== chs[i - 1]?.level && <h4>{tt(level)}</h4>}
              <button ref={on || i === start ? cur : undefined} className={on ? 'on' : ''} aria-current={on || undefined}
                onClick={() => { onPick(on ? now : resume([{ level, list }], lang, '', state.paraDone)); closeLayer(); }}>
                <i className={all ? 'fin' : ''}>{all ? <Icon name="check" /> : i + 1}</i>
                <span><b>{tt('챕터 {n}', { n: i + 1 })}</b><small lang={langTag(state.native)}>{list.slice(0, 3).map((m) => PARA_TEXT[state.native]?.[m.id]?.[0]).filter(Boolean).join(' · ')}</small></span>
                <em>{n}/{list.length}</em>
              </button>
            </li>
          );
        })}
      </ol>
    </>
  );
}
