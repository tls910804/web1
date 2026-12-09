// 카드 단어 조각의 로마자 발음: 한국어·러시아어는 규칙으로 바로, 일본어·중국어는 미리 만든 파일에서 (tools/roman/gen.mjs)
import ja from '../data/roman_ja.json';
import zh from '../data/roman_zh.json';
import type { Card } from '../types';
import { ROMAN } from './roman';

const DATA: Record<string, Record<string, string[]>> = { ja, zh };

/** 단어 번호들 → 발음. 이 카드에 발음이 없으면(라틴 글자 언어, 직접 만든 카드 등) undefined */
export function romanOf(card: Card): ((idx: number[]) => string) | undefined {
  const d = DATA[card.lang];
  if (d) { const r = d[card.id]; return r && r.length === card.words.length ? (g) => g.map((i) => r[i]).filter(Boolean).join(' ') : undefined; }
  const f = ROMAN[card.lang];
  return f && ((g) => f(g.map((i) => card.words[i]).join(' ')));
}
