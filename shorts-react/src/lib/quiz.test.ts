import assert from 'node:assert/strict';
import { answerOf, markQuiz, withQuizzes } from './quiz.ts';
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

// 틀린 문장은 3장 뒤에 한 번 더, 다른 자리는 그대로
const re = withQuizzes(cards, ['c0', 'c5']).map((x) => x.id);
assert.equal(re.length, 15); // c5 퀴즈 뒤에는 2장만 남아서 다시 안 나와요
assert.deepEqual(re.slice(4, 11), ['c4', 'q:c0', 'c5', 'c6', 'c7', 'r:c0', 'c8']);

const now = 10 * 864e5;
let q = markQuiz({}, 'a', false, now);
assert.deepEqual(q.a, { ok: 0, no: 1, t: now, last: 0 });
q = markQuiz(q, 'a', true, now + 1);
assert.deepEqual(q.a, { ok: 1, no: 1, t: now + 1, last: 1 });
console.log('ok quiz');
