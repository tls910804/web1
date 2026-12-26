/**
 * 영어 대화에 모국어를 섞어 썼는지. 그러면 바로 보내지 않고 영어 문장을 먼저 보여 줘요.
 * shortcut: 스페인어·인도네시아어를 강세 없이 쓰면 글자만으로는 몰라요. 그때는 그대로 AI에게 가요 (필요하면 서버에서 언어를 가려요)
 */
export const needsEnglish = (text: string, native: string) =>
  native !== 'en' && (/(?!\p{Script=Latin})\p{L}/u.test(text) || (['es', 'id', 'vi'].includes(native) && /[¿¡À-ɏḀ-ỿ]/.test(text)));

// 그 언어에만 있는 글자: 스페인어와 베트남어를 서로 가릴 때만 써요
const OWN: Record<string, RegExp> = { es: /[¿¡ñ]/i, vi: /[ăâđêôơưẠ-ỹ]/i };
/** 배우는 말(learn) 대화에 다른 말을 섞어 썼는지. 영어는 needsEnglish 그대로. 서버(room.ts의 wrongScript)보다 조금 더 엄격해요: 라틴 글자 한 낱말도 바꿔 줘요 (OK, BTS처럼 대문자만 쓴 말은 빼고) */
export function needsLearn(text: string, native: string, learn: string): boolean {
  if (native === learn) return false;
  if (learn === 'en') return needsEnglish(text, native);
  const hangul = /\p{Script=Hangul}/u.test(text), kana = /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text), han = /\p{Script=Han}/u.test(text);
  const latin = /\p{Script=Latin}{2}/u.test(text) && text !== text.toUpperCase();
  if (learn === 'ko') return kana || han || (latin && !hangul);
  if (learn === 'ja') return hangul || (!kana && /[你您她们們这這吗嗎么麼呢吧说說谢很]|今天/.test(text)) || (latin && !kana && !han);
  if (learn === 'zh') return hangul || kana || (latin && !han);
  return hangul || kana || han || (learn === 'id' ? needsEnglish(text, native) : !!OWN[native]?.test(text));
}
