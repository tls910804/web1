import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { tt } from '../i18n';

type Tip = { short: string; origin: string; feel: string; warn: string; instead: string };
type Tips = Record<string, Tip>;
// 내 언어별 팁 파일(tips_ko.json 등)은 그 언어를 쓰는 사람에게만 따로 받아요 (앱 첫 로딩을 무겁게 하지 않게)
const LOAD = import.meta.glob<{ default: Tips }>('../data/tips_*.json');
const cache: Record<string, Tips> = {};
function useTips(native: string): Tips | undefined {
  const [tips, setTips] = useState<Tips | undefined>(cache[native]);
  useEffect(() => {
    const load = LOAD[`../data/tips_${native}.json`];
    if (cache[native] || !load) { setTips(cache[native]); return; }
    let on = true;
    load().then((m) => { cache[native] = m.default; if (on) setTips(m.default); }).catch(() => {});
    return () => { on = false; };
  }, [native]);
  return tips;
}

/** 카드 내용이 넘치면 그 카드만 글자·간격을 줄여요 (가운데 맞춤이면 문장이 위로 붙어서) */
export function fitCard(card: Element | null | undefined) {
  if (!card) return;
  card.classList.remove('tight');
  if (card.scrollHeight > card.clientHeight) card.classList.add('tight');
}

/** "왜 이렇게 말해?" 표현 아래 팁. 늘 펼쳐 보여 주고, 조심할 표현은 경고 줄로 보여요 (시안 35) */
export function TipBox({ id, native }: { id: string; native: string }) {
  const t = useTips(native)?.[id];
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => fitCard(ref.current?.closest('.card-body')), [t]); // 팁은 늦게 받아서 받은 뒤 다시 재요
  if (!t || !(t.short || t.warn)) return null;
  if (t.warn) {
    return (
      <div className="tip warn" ref={ref}>
        <b>⚠ {tt('조심해서 쓰세요')}</b>
        <p>{t.warn}</p>
        {t.instead && <p className="alt">{tt('대신')} → <span>{t.instead}</span></p>}
      </div>
    );
  }
  return (
    <div className="tip" ref={ref}>
      <b>💡 {t.short}</b>
      {t.origin && <p>{t.origin}</p>}
      {t.feel && <p>{t.feel}</p>}
    </div>
  );
}
