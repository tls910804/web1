import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chapters, paraKey, paraLangs, resume, type ParaMeta } from './paraOrder.ts';
import { lineCard, plain } from './paraText.ts';

const m = (id: string, level: string, en: number, ja = en): ParaMeta => ({ id, level, cat: '집', place: 'all', o: [en, 0, ja, 0, 0, 0, 0] });
const ids = (l: ReturnType<typeof chapters>) => l.map((c) => c.list.map((x) => x.id).join('')).join('|');

// 초급→고급, 그 언어의 차례대로
const list = [m('c', '고급', 3), m('b', '중급', 2), m('y', '초급', 1, 0), m('x', '초급', 0, 1)];
assert.equal(ids(chapters(list, 'en')), 'xy|b|c');
assert.equal(ids(chapters(list, 'ja')), 'yx|b|c');
// 10개씩, 끝에 조금 남으면 앞 챕터에
assert.deepEqual(chapters(Array.from({ length: 21 }, (_, i) => m(`${i}`, '초급', i)), 'en').map((c) => c.list.length), [10, 11]);
// 이어 보기: 보던 것 → 다 들었으면 그다음 → 뒤에 없으면 앞에서 안 들은 것. 처음이면 고른 난이도부터
const chs = chapters(list, 'en'), go = (last: string, done: string[] = [], lv = '') => resume(chs, 'en', last, done, lv);
assert.equal(resume(chs, 'en', '', [], '입문', chs.length - 1), paraKey('en', chs[chs.length - 1].list[0].id)); // 실력 테스트로 정한 챕터가 먼저
assert.equal(go(''), 'en/x');
assert.equal(go('', [], '중급'), 'en/b');
{
  const c = chapters([...list, m('s', '입문', -1)], 'en');
  assert.equal(ids(c), 's|xy|b|c');
  assert.equal(resume(c, 'en', '', [], '초급'), 'en/s'); // 초급을 골랐어도 첫걸음부터
}
assert.equal(go('en/y'), 'en/y');
assert.equal(go('en/y', ['en/y']), 'en/b');
assert.equal(go('en/c', ['en/c', 'en/x']), 'en/y');
assert.equal(go('en/c', ['en/x', 'en/y', 'en/b', 'en/c']), 'en/x');
assert.deepEqual(paraLangs(['fr', 'ko']), ['ko']);
// 예전 토요일 문단은 음성·저장 이름이 그대로
assert.equal(paraKey('en', 'saturday'), 'saturday');
assert.equal(paraKey('ko', 'saturday'), 'ko/saturday');

// 실제 데이터: 빠지거나 겹치는 문단이 없고, 7개 언어 파일이 목차와 문장·번호까지 맞아요
const read = (n: string) => JSON.parse(readFileSync(new URL(`../data/para/${n}.json`, import.meta.url), 'utf8'));
const index = read('index') as ParaMeta[], langs = ['en', 'ko', 'ja', 'zh', 'es', 'id', 'vi'];
for (const l of langs) {
  const c = chapters(index, l);
  assert.equal(new Set(c.flatMap((x) => x.list.map((p) => p.id))).size, index.length, l);
  assert.ok(c.every((x) => x.list.length >= 5), l);
  assert.equal(c[0].list[0].id, 'start-01', l);
}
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
