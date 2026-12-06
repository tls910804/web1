// 둘러보기 카드 사이 퀴즈와 카드 상태 칩 (처음 보는 문장 / 공부한 문장 / 다시 볼 문장)
import type { Card } from '../types';

/** 카드별 퀴즈 기록: 맞힌 수 · 틀린 수 · 마지막 시각 · 마지막에 맞혔는지 */
export type QuizRec = { ok: number; no: number; t: number; last: 0 | 1 };
/** 둘러보기 목록 한 칸. quiz가 있으면 그 문장으로 만든 빈칸 퀴즈 카드 */
export type Item = Card & { quiz?: Card; opts?: string[] };
export type Status = { kind: 'new' | 'done' | 'again'; n: number } | null;

export const QUIZ_EVERY = 5;
const DAY = 864e5;

const hash = (s: string) => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return h >>> 0; };
const trim = (w: string) => w.replace(/^[¡¿\s]+|[.,!?。、！？\s]+$/g, '');
/** 빈칸 정답: 핵심 표현 조각들 (일본어·중국어는 띄어 쓰지 않아요) */
export const answerOf = (c: Card) => trim(c.key.map((i) => c.words[i]).join(c.lang === 'ja' || c.lang === 'zh' ? '' : ' '));

/** 카드 5장마다 방금 본 5장 중 하나로 퀴즈 카드를 끼워요. 보기는 같은 언어 다른 카드의 정답 3개 (늘 같은 순서) */
export function withQuizzes(cards: Card[]): Item[] {
  const pools: Record<string, string[]> = {};
  for (const c of cards) if (!c.video && c.key.length) { const a = answerOf(c); if (a) (pools[c.lang] ??= []).includes(a) || pools[c.lang].push(a); }
  const out: Item[] = [];
  cards.forEach((c, i) => {
    out.push(c);
    if ((i + 1) % QUIZ_EVERY) return;
    const q = cards.slice(i + 1 - QUIZ_EVERY, i + 1).find((x) => !x.video && x.key.length && answerOf(x));
    if (!q) return;
    const a = answerOf(q);
    const pool = (pools[q.lang] ?? []).filter((x) => x.toLowerCase() !== a.toLowerCase());
    if (pool.length < 3) return; // 보기를 못 만들면 퀴즈 없이
    const wrong: string[] = [];
    for (let k = hash(q.id); wrong.length < 3; k++) { const w = pool[k % pool.length]; if (!wrong.includes(w)) wrong.push(w); }
    const opts = [a, ...wrong].sort((x, y) => hash(q.id + x) - hash(q.id + y));
    out.push({ ...q, id: 'q:' + q.id, quiz: q, opts });
  });
  return out;
}

/** 카드 상태 칩. 퀴즈 기록이 먼저, 없으면 처음 보는지. 본 적 있고 퀴즈 기록이 없으면 칩 없음 */
export function statusOf(seen: string[], quiz: Record<string, QuizRec>, id: string, now = Date.now()): Status {
  const r = quiz[id];
  if (r) return r.last ? { kind: 'done', n: Math.max(0, Math.floor((now - r.t) / DAY)) } : { kind: 'again', n: r.no };
  return seen.includes(id) ? null : { kind: 'new', n: 0 };
}

export function markQuiz(quiz: Record<string, QuizRec>, id: string, ok: boolean, now = Date.now()): Record<string, QuizRec> {
  const r = quiz[id] ?? { ok: 0, no: 0, t: 0, last: 0 };
  return { ...quiz, [id]: { ok: r.ok + (ok ? 1 : 0), no: r.no + (ok ? 0 : 1), t: now, last: ok ? 1 : 0 } };
}
