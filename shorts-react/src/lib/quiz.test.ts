import assert from 'node:assert/strict';
import { answerOf, markQuiz, statusOf, withQuizzes } from './quiz.ts';
import type { Card } from '../types';

const mk = (id: string, words: string[], key: number[], lang = 'en') => ({ id, lang, cat: '일상', words, key, expr: '', tr: {}, mean: {} }) as unknown as Card;
const cards = Array.from({ length: 12 }, (_, i) => mk('c' + i, ['I', 'w' + i + '.'], [1]));
assert.equal(answerOf(cards[0]), 'w0');
assert.equal(answerOf(mk('j', ['私は', '学生', 'です。'], [1, 2], 'ja')), '学生です');

const items = withQuizzes(cards);
assert.equal(items.length, 14); // 12장 + 퀴즈 2장 (5장, 10장 뒤)
assert.equal(items[5].id, 'q:c0');
assert.equal(items[11].id, 'q:c5');
const o = items[5].opts!;
assert.equal(o.length, 4); assert.equal(new Set(o).size, 4); assert.ok(o.includes('w0'));
assert.deepEqual(withQuizzes(cards)[5].opts, o); // 늘 같은 보기
assert.equal(withQuizzes(cards.slice(0, 5).map((c, i) => ({ ...c, words: ['I', 'same.'] }))).length, 5); // 보기를 못 만들면 퀴즈 없음

const now = 10 * 864e5;
assert.deepEqual(statusOf([], {}, 'a', now), { kind: 'new', n: 0 });
assert.equal(statusOf(['a'], {}, 'a', now), null);
let q = markQuiz({}, 'a', false, now);
assert.deepEqual(statusOf(['a'], q, 'a', now), { kind: 'again', n: 1 });
q = markQuiz(q, 'a', true, now - 3 * 864e5);
assert.deepEqual(statusOf(['a'], q, 'a', now), { kind: 'done', n: 3 });
assert.deepEqual(q.a, { ok: 1, no: 1, t: now - 3 * 864e5, last: 1 });
console.log('ok quiz');
