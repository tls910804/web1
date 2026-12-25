import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSteps, cloze, exampleWords, hintShape, interleave, knownLog, placementIds, restoreRun, sameMeaning, why, dueAt, nextBox, pickSession, todayCount, dayStreak, weekOf, dayOf, freeLeft, vocabCounts, KNOWN, type VocabLog } from './vocab.ts';

const now = new Date(2026, 0, 10, 15).getTime();
assert.equal(nextBox(0, false), 1);
assert.equal(nextBox(4, true), 1);
assert.equal(nextBox(5, false), 5);
assert.equal(dueAt(1, now), new Date(2026, 0, 11).getTime());
// 복습할 것이 먼저, 아직 때가 안 된 것은 빠진다
assert.deepEqual(pickSession(['a', 'b', 'c', 'd'], { c: [1, now - 1], b: [2, now + 1e9] }, now, 3), [2, 0, 3]);
const steps = buildSteps([0, 1, 2], (i) => (i === 0 ? 3 : 0));
assert.deepEqual(steps.map((s) => s.kind), ['cloze', 'choose', 'choose']);
assert.deepEqual(cloze('He never complains about work.', 'complains', true), ['He never ', 'complains', ' about work.']);
// 모든 언어 쌍: 빈칸을 만들 수 있고, 해석의 [ ]는 하나, 내 언어가 달라도 단어·순서·예문은 같아야 해요
{
  const LANGS = ['en', 'ko', 'ja', 'zh', 'es', 'id', 'vi'];
  const read = (f: string) => JSON.parse(readFileSync(new URL(`../data/vocab/${f}.json`, import.meta.url), 'utf8'));
  const topics = read('topics') as Record<string, Record<string, string[]>>;
  for (const l of LANGS) {
    let first = '';
    for (const n of LANGS.filter((x) => x !== l)) {
      const books = read(`${l}-${n}`) as Record<string, string[][]>;
      const seen = new Set<string>();
      for (const [id, list] of Object.entries(books)) {
        assert.equal(id.split('-')[0], l, `${l}-${n} ${id}`);
        const inTopic = new Set(Object.values(topics[id]).flat());
        assert.equal(inTopic.size, list.length, `${id} 주제`);
        for (const w of list) {
          const at = `${l}-${n} ${id} ${w[0]}`;
          assert.ok(cloze(w[2], w[4] ?? w[0], l === 'en'), at);
          assert.equal(w[3].match(/\[[^[\]]+\]/g)?.length, 1, at);
          assert.ok(w[1] && inTopic.has(w[0]) && !seen.has(w[0]), at);
          seen.add(w[0]);
        }
      }
      const same = JSON.stringify(Object.entries(books).map(([id, list]) => [id, list.map((w) => [w[0], w[2], w[4]])]));
      first ||= same;
      assert.ok(same === first, `${l}-${n}: 단어나 순서가 다른 내 언어와 달라요`);
    }
  }
}
assert.equal(why('complain', 'complains', 'complain').kind, 'form');
assert.equal(why('appoint', 'appointment', 'appointment').kind, 'short');
assert.deepEqual(why('apointment', 'appointment', 'appointment'), { kind: 'close', ops: [{ k: 'miss', t: 1, a: 1 }] });
assert.deepEqual(why('availible', 'available', 'available').ops, [{ k: 'swap', t: 5, a: 5 }]);
assert.deepEqual(why('appointtment', 'appointment', 'appointment').ops, [{ k: 'extra', t: 6, a: 6 }]);
assert.equal(why('table', 'appointment', 'appointment').kind, 'other');
// 아는 단어는 빠지고, 주제 밖 단어도 빠진다
assert.deepEqual(pickSession(['a', 'b', 'c'], { a: knownLog() }, now), [1, 2]);
assert.deepEqual(pickSession(['a', 'b', 'c'], {}, now, 20, (i) => i !== 1), [0, 2]);
assert.deepEqual(placementIds(['a', 'b', 'c', 'd', 'e', 'f'], { b: [1, 0] }, 3), [0, 2, 4]);
assert.equal(hintShape('appointment'), 'ap········t');
assert.equal(hintShape('가요'), '··');
console.log('ok vocab');

// 오늘 본 단어만 세요 (아는 단어·수준 테스트 표시·지난 기록은 빼고)
{
  const now = new Date(2026, 10, 26, 15).getTime();
  const log = { 'en:a': [1, dueAt(1, now)], 'en:b': [2, dueAt(2, now)], 'en:c': [1, dueAt(1, now - 86400000)], 'en:d': knownLog(), 'en#start': [0, dueAt(0, now)] } as Record<string, [number, number]>;
  assert.equal(todayCount(log, now), 2);
}

// 연속: 하루 쉬어도 이어지고 이틀 쉬면 끊겨요. 이번 주 칸은 월요일부터
{
  const now = new Date(2026, 10, 26, 15).getTime(); // 목요일
  const d = (n: number) => dayOf(now - n * 86400000);
  assert.equal(dayStreak([d(0), d(1), d(3), d(4)], now), 4);
  assert.equal(dayStreak([d(1), d(2)], now), 2);
  assert.equal(dayStreak([d(0), d(3)], now), 1);
  assert.equal(dayStreak([], now), 0);
  assert.deepEqual(weekOf([d(0), d(3)], now), [true, false, false, true, false, false, false]);
}

// 무료: 모두 30개, 하루 제한 없음
{
  assert.equal(freeLeft(0), 30);
  assert.equal(freeLeft(25), 5);
  assert.equal(freeLeft(31), 0);
// 새 단어는 한도까지만, 복습은 그대로
  assert.deepEqual(pickSession(['a', 'b', 'c', 'd'], { a: [1, 0] }, 1, 20, undefined, 2), [0, 1, 2]);
}

// 복습이 한 판보다 많아도 새 단어 5개 자리는 남아요
{
  const keys = [...Array(30)].map((_, i) => 'k' + i);
  const log = Object.fromEntries(keys.slice(0, 25).map((k) => [k, [1, 0] as [number, number]]));
  const q = pickSession(keys, log, 1, 20);
  assert.equal(q.length, 20);
  assert.equal(q.filter((i) => i >= 25).length, 5);
}

// 첫 화면 숫자: 배운 + 몰랐던 = 본 카드, 안다고 뺀 단어와 기록 없는 단어는 세지 않아요
{
  const ks = ['a', 'b', 'c', 'd', 'e', 'f'];
  const log: VocabLog = { a: [1, 0], b: [2, 0], c: [5, 0], d: [KNOWN, 0], e: [1, 0] };
  assert.deepEqual(vocabCounts(ks, log), { seen: 4, missed: 2, learned: 2 });
  assert.deepEqual(vocabCounts(ks, {}), { seen: 0, missed: 0, learned: 0 });
}

// 저장할 카드 조각: 문장부호·조사는 단어에 붙은 채로, 띄어 쓰지 않는 언어는 앞·단어·뒤
assert.deepEqual(exampleWords(['Are you ', 'available', '?'], true), { words: ['Are', 'you', 'available?'], key: [2] });
assert.deepEqual(exampleWords(['', 'take off', ' now'], true), { words: ['take', 'off', 'now'], key: [0, 1] });
assert.deepEqual(exampleWords(['', '학교', '까지 걸어가요.'], true), { words: ['학교까지', '걸어가요.'], key: [0] });
assert.deepEqual(exampleWords(['', '約束', 'があります。'], false), { words: ['約束', 'があります。'], key: [0] });

// 하다 만 판: 단어가 늘어 번호가 밀려도 같은 단어로 이어서
{
  const seq = (p: string, n: number) => [...Array(n)].map((_, i) => p + i);
  const run = { code: 'en-mix', ids: [3, 150, 299], done: [150], miss: [150], knew: [] };
  // 예전 '모든 단어'(200·50·50개)의 3번 = a1, 150번 = a50, 299번 = a199
  const books = [seq('a', 210), seq('b', 80), seq('c', 90)], words = interleave(books);
  const r = restoreRun(run, words, books)!;
  assert.deepEqual(r.ids.map((i) => words[i]), ['a1', 'a50', 'a199']);
  assert.deepEqual(r.done.map((i) => words[i]), ['a50']);
  assert.deepEqual(r.miss, r.done);
  // 한 단어장의 예전 판은 번호 그대로, words가 있으면 단어로 찾고, 없어진 단어가 있으면 버려요
  assert.equal(restoreRun({ ...run, code: 'en' }, books[0], books), null);
  assert.deepEqual(restoreRun({ ...run, code: 'en', ids: [3, 5], done: [5], miss: [] }, books[0], books)!.done, [5]);
  assert.deepEqual(restoreRun({ ...run, ids: [0, 1], done: [1], miss: [], words: ['x', 'y'] }, ['y', 'z', 'x'], [])!.ids, [2, 0]);
  assert.equal(restoreRun({ ...run, ids: [0], done: [], miss: [], words: ['x'] }, ['y'], []), null);
}

assert.ok(sameMeaning('전화, 통화', '통화 (전화로)'));
assert.ok(sameMeaning('约会，约定', '约定'));
assert.ok(!sameMeaning('빌리다', '빌려주다'));
