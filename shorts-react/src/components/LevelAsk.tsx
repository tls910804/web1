import { useEffect } from 'react';
import { tt } from '../i18n';
import { langName } from '../lib/text';
import { useStore } from '../store';
import { useUi } from '../ui';
import { Button } from './Button';
import { SheetHead } from './Layer';

/** 둘러보기를 그 언어로 처음 열 때 실력 테스트를 한 번만 권해요 (wait: 다른 안내가 떠 있으면 그다음에). 보여 준 순간 권한 것으로 적어 둬요 */
export function useLevelAsk(lang: string | undefined, wait = false) {
  const { state, set } = useStore();
  const { openSheet } = useUi();
  const ask = !!lang && !wait && state.testAt[lang] === undefined;
  useEffect(() => {
    if (!ask) return;
    set((s) => ({ testAt: { ...s.testAt, [lang]: -1 } }));
    openSheet(<LevelAsk lang={lang} />);
  }, [ask, lang, set, openSheet]);
}

function LevelAsk({ lang }: { lang: string }) {
  const { closeLayer, openLevel } = useUi();
  return (
    <>
      <SheetHead title={tt('어디서부터 시작할까요?')} />
      <span className="rc-chip" style={{ alignSelf: 'flex-start' }}>{tt('실력 테스트')} · {langName(lang)}</span>
      <p className="lt-ask">{tt('12문제를 풀면 문장과 문단을 어느 챕터부터 볼지 찾아 드려요. 2분쯤 걸려요.')}</p>
      <Button style={{ background: 'var(--blue)', color: '#fff' }} onClick={() => openLevel(lang)}>{tt('테스트 시작하기')}</Button>
      <Button kind="link" onClick={closeLayer}>{tt('건너뛰기')}</Button>
    </>
  );
}
