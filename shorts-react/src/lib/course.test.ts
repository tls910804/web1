// 문장 차례·챕터·이어 보기 점검. 실행: npm run test
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { byOrder, cardChapters, resumeCard, seenIds } from './course.ts';
import type { AppState, Card } from '../types.ts';

const LEVELS = ['입문', '초급', '중급', '고급'];
const cards = JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url), 'utf8')) as Card[];

// 실제 문장: 언어마다 차례가 0부터 빠짐·겹침 없이 이어지고, 난이도는 입문 → 고급으로만 올라가요
const langs = [...new Set(cards.map((c) => c.lang))];
assert.equal(langs.length, 11);
for (const l of langs) {
  const mine = byOrder(cards.filter((c) => c.lang === l));
  assert.deepEqual(mine.map((c) => c.o), mine.map((_, i) => i), `${l}: 차례가 비거나 겹쳐요`);
  const lv = mine.map((c) => LEVELS.indexOf(c.level!));
  assert.ok(lv.every((v, i) => v >= 0 && (!i || v >= lv[i - 1])), `${l}: 난이도가 섞였어요`);
  assert.equal(new Set(lv).size, 4, `${l}: 네 난이도가 다 있어야 해요`);
  assert.ok(mine.every((c) => c.id.startsWith(l)), `${l}: id는 언어 코드로 시작해야 해요 (feedLang)`);
  const chs = cardChapters(cards, l);
  assert.deepEqual(chs.flatMap((c) => c.list.map((x) => x.id)), mine.map((c) => c.id), `${l}: 챕터를 이으면 전체와 같아야 해요`);
  assert.ok(chs.every((c) => c.list.length >= 5 && c.list.length < 15 && c.list.every((x) => x.level === c.level)));
}

// 작은 목록: 직접 추가한 문장은 맨 뒤, 챕터에는 안 들어가요
const c = (id: string, o?: number, level = '입문') => ({ id, lang: 'en', o, level }) as Card;
const list = [c('b', 1), c('mine'), c('a', 0), c('z', 2, '고급')];
assert.equal(byOrder(list).map((x) => x.id).join(), 'a,b,z,mine');
assert.deepEqual(cardChapters(list, 'en').map((x) => x.list.map((y) => y.id).join()), ['a,b', 'z']);
assert.deepEqual(cardChapters(list, 'ko'), []);

// 이어 보기
const l3 = [c('a', 0), c('b', 1), c('z', 2)], seen = (...x: string[]) => new Set(x);
assert.equal(resumeCard(l3, '', seen()), 'a'); // 처음 온 사람
assert.equal(resumeCard(l3, 'b', seen('a', 'b')), 'b'); // 보던 문장
assert.equal(resumeCard(l3, 'gone', seen('a')), 'b'); // 필터로 빠졌으면 아직 안 본 첫 문장
assert.equal(resumeCard(l3, 'z', seen()), 'z'); // 챕터에서 고른 마지막 문장
assert.equal(resumeCard(l3, 'z', seen('a', 'b', 'z')), 'a'); // 다 봤으면 처음부터
assert.equal(resumeCard([], 'z', seen()), '');
assert.equal(resumeCard(l3, '', seen(), 1), 'b'); // 실력 테스트로 정한 자리부터
assert.equal(resumeCard(l3, '', seen('b', 'z'), 1), 'a'); // 거기부터 다 봤으면 앞에서
const st = { seen: ['a'], known: ['b'], quiz: { q: {} }, saved: [{ kind: 's', card: { id: 's1' } }, { kind: 'w', card: { id: 'w1' } }] } as unknown as AppState;
assert.deepEqual([...seenIds(st)], ['a', 'b', 'q', 's1']); // 저장한 단어만으로는 본 게 아니에요

console.log('ok course');
