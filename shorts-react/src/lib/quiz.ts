// 둘러보기 카드 사이 퀴즈와 카드별 퀴즈 기록
import type { Card } from '../types';

/** 카드별 퀴즈 기록: 맞힌 수 · 틀린 수 · 마지막 시각 · 마지막에 맞혔는지 */
export type QuizRec = { ok: number; no: number; t: number; last: 0 | 1 };
/** 둘러보기 목록 한 칸. quiz가 있으면 그 문장으로 만든 빈칸 퀴즈 카드 */
export type Item = Card & { quiz?: Card; opts?: string[] };

export const QUIZ_EVERY = 5;
/** 틀린 퀴즈를 몇 장 뒤에 다시 낼지 (QUIZ_EVERY보다 작아야 다음 퀴즈와 안 겹쳐요) */
const AGAIN_AFTER = 3;

const hash = (s: string) => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return h >>> 0; };
const trim = (w: string) => w.replace(/^[¡¿\s]+|[.,;:!?。、，；：！？\s]+$/g, '');
/** 빈칸 정답: 핵심 표현 조각들 (일본어·중국어는 띄어 쓰지 않아요) */
export const answerOf = (c: Card) => trim(c.key.map((i) => c.words[i]).join(c.lang === 'ja' || c.lang === 'zh' ? '' : ' '));

/** 카드 5장마다 방금 본 5장 중 하나로 퀴즈 카드를 끼워요. 보기는 같은 언어 다른 카드의 정답 3개 (늘 같은 순서).
 * missed: 틀린 문장 id. 3장 뒤에 보기 순서를 바꿔 한 번 더 내요 (남은 카드가 3장이 안 되면 안 내요) */
export function withQuizzes(cards: Card[], missed: string[] = []): Item[] {
  const pools: Record<string, string[]> = {};
  for (const c of cards) if (!c.video && c.key.length) { const a = answerOf(c); if (a) (pools[c.lang] ??= []).includes(a) || pools[c.lang].push(a); }
  const out: Item[] = [];
  const again: Record<number, Item> = {}; // 몇 번째 카드 뒤에 다시 낼지
  cards.forEach((c, i) => {
    out.push(c);
    if (again[i]) out.push(again[i]);
    if ((i + 1) % QUIZ_EVERY) return;
    const q = cards.slice(i + 1 - QUIZ_EVERY, i + 1).find((x) => !x.video && x.key.length && answerOf(x));
    if (!q) return;
    const a = answerOf(q);
    const pool = (pools[q.lang] ?? []).filter((x) => x.toLowerCase() !== a.toLowerCase());
    if (pool.length < 3) return; // 보기를 못 만들면 퀴즈 없이
    const wrong: string[] = [];
    for (let k = hash(q.id); wrong.length < 3; k++) { const w = pool[k % pool.length]; if (!wrong.includes(w)) wrong.push(w); }
    const make = (id: string, seed: string): Item => ({ ...q, id, quiz: q, opts: [a, ...wrong].sort((x, y) => hash(seed + x) - hash(seed + y)) });
    out.push(make('q:' + q.id, q.id));
    if (missed.includes(q.id)) again[i + AGAIN_AFTER] = make('r:' + q.id, 'r:' + q.id);
  });
  return out;
}

export function markQuiz(quiz: Record<string, QuizRec>, id: string, ok: boolean, now = Date.now()): Record<string, QuizRec> {
  const r = quiz[id] ?? { ok: 0, no: 0, t: 0, last: 0 };
  return { ...quiz, [id]: { ok: r.ok + (ok ? 1 : 0), no: r.no + (ok ? 0 : 1), t: now, last: ok ? 1 : 0 } };
}
