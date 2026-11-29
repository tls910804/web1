import { tt } from '../i18n';
import TIPS from '../data/tips.json';

type Tip = { short: string; origin: string; feel: string; warn: string; instead: string };
// shortcut: 지금은 영어·인니 카드의 한국어 팁만 있어요. 다른 모국어를 만들면 언어별 파일로 나눠요
const tipOf = (id: string, native: string): Tip | undefined => (native === 'ko' ? (TIPS as Record<string, Tip>)[id] : undefined);

/** "왜 이렇게 말해?" 표현 아래 팁. 늘 펼쳐 보여 주고, 조심할 표현은 경고 줄로 보여요 (시안 35) */
export function TipBox({ id, native }: { id: string; native: string }) {
  const t = tipOf(id, native);
  if (!t || !(t.short || t.warn)) return null;
  if (t.warn) {
    return (
      <div className="tip warn">
        <b>⚠ {tt('조심해서 쓰세요')}</b>
        <p>{t.warn}</p>
        {t.instead && <p className="alt">{tt('대신')} → <span>{t.instead}</span></p>}
      </div>
    );
  }
  return (
    <div className="tip">
      <b>💡 {t.short}</b>
      {t.origin && <p>{t.origin}</p>}
      {t.feel && <p>{t.feel}</p>}
    </div>
  );
}
