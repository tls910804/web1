// 문장을 배우는 차례와 챕터. 화면과 상관없는 순수 함수만 둬요 (검사: course.test.ts). 차례(o)와 난이도는 tools/sentences/order.py가 매겨요
import type { AppState, Card } from '../types';

const LEVELS = ['입문', '초급', '중급', '고급'];
const SIZE = 10; // 한 챕터의 문장 수 (문단과 같아요)

export interface CardChapter { level: string; list: Card[] }

/** 차례대로. 직접 추가한 문장은 차례가 없어서 맨 뒤에 추가한 순서로 */
export const byOrder = (cards: Card[]) => [...cards].sort((a, b) => (a.o ?? 1e9) - (b.o ?? 1e9));

/** 한 언어의 모든 문장을 난이도마다 10개씩. 끝에 몇 개만 남으면 앞 챕터에 붙여요 */
export function cardChapters(all: Card[], lang: string): CardChapter[] {
  const mine = byOrder(all.filter((c) => c.lang === lang && c.o !== undefined));
  return LEVELS.flatMap((level) => {
    const l = mine.filter((c) => c.level === level);
    const n = l.length && Math.max(1, Math.round(l.length / SIZE));
    return Array.from({ length: n }, (_, i) => ({ level, list: l.slice(i * SIZE, i === n - 1 ? undefined : (i + 1) * SIZE) }));
  });
}

/** 본 문장: 카드를 봤거나, 저장했거나, 퀴즈·공부를 했거나, '이미 알아요'로 숨긴 것 */
export const seenIds = (s: Pick<AppState, 'seen' | 'known' | 'quiz' | 'saved'>) =>
  new Set([...s.seen, ...s.known, ...Object.keys(s.quiz), ...s.saved.filter((x) => x.kind === 's').map((x) => x.card.id)]);

/** 이어서 볼 문장: 마지막에 본 것. 목록에 없거나 끝까지 다 봤으면 아직 안 본 첫 문장, 그것도 없으면 처음. from: 실력 테스트로 정한 시작 차례(o), 거기서부터 먼저 찾아요 */
export function resumeCard(list: Card[], last: string, seen: Set<string>, from = 0): string {
  const at = list.findIndex((c) => c.id === last);
  if (at >= 0 && !(at === list.length - 1 && seen.has(last))) return last;
  return (list.find((c) => (c.o ?? 0) >= from && !seen.has(c.id)) ?? list.find((c) => !seen.has(c.id)) ?? list[0])?.id ?? '';
}
