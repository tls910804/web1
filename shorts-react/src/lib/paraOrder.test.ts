import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { countParas, orderParas, paraKey, type ParaMeta } from './paraOrder.ts';
import { lineCard, plain } from './paraText.ts';

const m = (id: string, level: string, cat: string, en: number, ja = en, place = 'all'): ParaMeta => ({ id, level, cat, place, d: [en, 0, ja, 0, 0, 0, 0] });
const ids = (l: ReturnType<typeof orderParas>) => l.map((r) => r.m.id).join('');

// 난이도 순서, 같은 난이도는 그 언어로 쉬운 것부터
const list = [m('c', '고급', '집', 1), m('b', '중급', '집', 1), m('y', '초급', '여행', 9, 1), m('x', '초급', '일상', 2, 8)];
assert.equal(ids(orderParas(list, { learn: ['en'], level: '전체' })), 'xybc');
assert.equal(ids(orderParas(list, { learn: ['ja'], level: '초급' })), 'yx');
// 언어 번갈아, 개수는 언어마다 세요
const two = orderParas(list, { learn: ['en', 'ja'], level: '전체' });
assert.deepEqual(two.map((r) => r.lang), ['en', 'ja', 'en', 'ja', 'en', 'ja', 'en', 'ja']);
assert.equal(countParas(list, ['en', 'ja'], '전체'), two.length);
assert.equal(countParas(list, ['en'], '초급'), 2);
// 다 들은 것은 뒤로 (그 언어 것만)
assert.equal(ids(orderParas(list, { learn: ['en'], level: '초급', done: [paraKey('en', 'x'), paraKey('ja', 'y')] })), 'yx');
// 그 나라 이야기 → 많이 저장한 분류. 다음 묶음(11번째부터)은 앞으로 못 와요
const many = Array.from({ length: 11 }, (_, i) => m(String.fromCharCode(97 + i), '초급', `분류${i}`, i, i, i === 5 || i === 10 ? 'en' : 'all'));
assert.equal(ids(orderParas(many, { learn: ['en'], level: '전체', likes: { 분류3: 2, 분류1: 1 } })), 'fdbaceghijk');
// 같은 분류가 연달아 안 나와요
const crowd = ['집', '집', '집', '여행', '일상'].map((c, i) => m(`${i}`, '초급', c, i));
const cats = orderParas(crowd, { learn: ['en'], level: '전체' }).map((r) => r.m.cat);
assert.ok(cats.every((c, i) => c !== cats[i - 1]), cats.join());
// 예전 토요일 문단은 음성·저장 이름이 그대로
assert.equal(paraKey('en', 'saturday'), 'saturday');
assert.equal(paraKey('ko', 'saturday'), 'ko/saturday');

// 실제 데이터: 빠지거나 겹치는 문단이 없고, 7개 언어 파일이 목차와 문장·번호까지 맞아요
const read = (n: string) => JSON.parse(readFileSync(new URL(`../data/para/${n}.json`, import.meta.url), 'utf8'));
const index = read('index') as ParaMeta[], langs = ['en', 'ko', 'ja', 'zh', 'es', 'id', 'vi'];
const all = orderParas(index, { learn: langs, level: '전체' });
assert.equal(new Set(all.map((r) => paraKey(r.lang, r.m.id))).size, index.length * 7);
// 두 언어를 같이 배우면 같은 이야기가 가까이에서 또 안 나와요
const pair = orderParas(index, { learn: ['en', 'ko'], level: '전체' }).map((r) => r.m.id);
assert.ok(pair.every((id, i) => !pair.slice(Math.max(0, i - 20), i).includes(id) || i > 100), '같은 이야기가 너무 가까워요');
const nums = (s: string) => [...s.matchAll(/\[(\d) /g)].map((x) => x[1]).sort().join();
const en = read('en') as Record<string, string[]>;
for (const l of langs) {
  const t = read(l) as Record<string, string[]>;
  for (const { id } of index) assert.deepEqual(t[id].slice(1).map(nums), en[id].slice(1).map(nums), `${l} ${id}`);
}
console.log('ok paraOrder');

// 문장 → 저장할 카드: 표현 자리, 문장부호는 옆 낱말에, 뜻은 내 언어로
{
  const ref = (lang: string) => ({ lang, m: index.find((x) => x.id === 'saturday')! });
  const en1 = lineCard(ref('en'), 'vi', 0, '[0 Every Saturday], I go to a [1 café].', '[0 Thứ Bảy nào] mình cũng đến [1 quán].');
  assert.equal(en1.id, 'para-saturday-0');
  assert.deepEqual([en1.words, en1.key], [['Every', 'Saturday,', 'I', 'go', 'to', 'a', 'café.'], [0, 1]]);
  assert.deepEqual([en1.tr, en1.mean], [{ vi: 'Thứ Bảy nào mình cũng đến quán.' }, { vi: 'Thứ Bảy nào' }]);
  // 조사는 표현에 붙은 채로
  assert.deepEqual(lineCard(ref('ko'), 'en', 0, '브레드 [0 한 조각]을 시켜요.', '[0 a piece]').key, [1, 2]);
  const ja = lineCard(ref('ja'), 'en', 0, '男の人は[1 優しく]「[0 どうぞ]」と言います。', '"[0 Please]"');
  assert.equal(ja.words.join(''), '男の人は優しく「どうぞ」と言います。');
  assert.deepEqual(ja.key.map((k) => ja.words[k]), ['「どうぞ」']);
  // 실제 글도 모두: 이어 붙이면 원문 그대로이고 표현 자리가 있어요
  for (const l of langs) {
    const t = read(l) as Record<string, string[]>;
    for (const x of index) t[x.id].slice(1).forEach((s, i) => {
      const c = lineCard({ lang: l, m: x }, 'en', i, s, s);
      assert.equal(c.words.join(l === 'ja' || l === 'zh' ? '' : ' '), plain(s));
      assert.ok(c.key.length && c.expr, `${l} ${x.id} ${i}`);
    });
  }
}
console.log('ok paraText');
