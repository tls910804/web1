// 실력 테스트 점검: 문제 고르기 · 오르내리기 · 시작 챕터. 실행: npm run test
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cardChapters } from './course.ts';
import { chapters, type ParaMeta } from './paraOrder.ts';
import { askedBefore, chapterAt, KINDS, levelAt, question, resultOf, rungs, type Src } from './level.ts';
import type { AppState, Card } from '../types.ts';

const json = (f: string) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const N = KINDS.length, all = (ok: boolean) => Array.from({ length: N }, () => ok);

// 오르내리기
assert.equal(N, 12);
assert.deepEqual(rungs([true, true, false, true, false, false, false]), [3, 5, 7, 5, 6, 4, 2, 0]);
assert.equal(resultOf(all(true)), 11);
assert.equal(resultOf(all(false)), 0);
assert.deepEqual([0, 3, 8, 11].map(levelAt), ['입문', '초급', '중급', '고급']);
// 더 맞히면 결과가 내려가지 않아요
for (let m = 0; m < 1 << N; m++) {
  const oks = Array.from({ length: N }, (_, i) => !!(m >> i & 1)), r = resultOf(oks);
  for (let i = 0; i < N; i++) if (!oks[i]) assert.ok(resultOf(oks.map((v, k) => v || k === i)) >= r, `${m} ${i}`);
}

// 예전부터 쓰던 사람: 배우던 언어와 기록이 있는 언어에는 권하지 않아요
const old = { learn: ['en'], seen: ['ja1'], known: [], quiz: { ko2: {} }, saved: [{ card: { lang: 'zh' } }], paraDone: ['es/trip-b1', 'saturday'] } as unknown as AppState;
assert.deepEqual(askedBefore(old), { en: -1, ja: -1, ko: -1, zh: -1, es: -1 });

// 실제 문장·문단으로 7개 언어
const cards = json('cards.json') as Card[], paras = json('para/index.json') as ParaMeta[];
const LANGS = ['en', 'ko', 'ja', 'zh', 'es', 'id', 'vi'];
const text = Object.fromEntries(LANGS.map((l) => [l, json(`para/${l}.json`)]));
let seed = 7;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const lang of LANGS) {
  const cc = cardChapters(cards, lang), pc = chapters(paras, lang);
  for (const chs of [cc, pc]) {
    const at = Array.from({ length: 12 }, (_, r) => chapterAt(chs, r));
    assert.equal(at[0], 0);
    assert.ok(at.every((c, r) => chs[c].level === levelAt(r) && (!r || c > at[r - 1] || (chs === pc && c === at[r - 1]))), `${lang}: 시작 챕터는 칸마다 뒤로 가야 해요 (문단은 난이도에 챕터가 둘뿐이면 같아도 돼요)`);
  }
  const native = lang === 'ko' ? 'en' : 'ko';
  const byTr = new Map(cc.flatMap((c) => c.list).map((c) => [c.tr[native], c.tr.en ?? c.words.join(' ')]));
  const s: Src = { cards: cc, paras: pc, src: text[lang], tr: text[native], native };
  for (let r = 0; r < 12; r++) {
    const used: string[] = [];
    for (let n = 0; n < N; n++) {
      const q = question(s, n, r, used, rand)!;
      const why = `${lang} 칸 ${r} 문제 ${n}`;
      assert.ok(q, why);
      assert.equal(q.kind, KINDS[n], why);
      assert.equal(new Set(q.opts.map((o) => o.toLowerCase())).size, 4, why);
      assert.equal(q.opts.filter((o) => o === q.answer).length, 1, why);
      assert.ok(!used.includes(q.id), why);
      used.push(q.id);
      // 서로 바꿔 쓸 수 있는 인사말은 같이 안 나와요 ('괜찮아요'와 '걱정 마')
      if (q.kind === 'mean') assert.ok(q.opts.filter((o) => /worry|no problem|you're welcome|(it's|that's) okay/i.test(byTr.get(o)!) && byTr.get(o)!.length < 40).length < 2, `${why}: ${q.opts}`);
      if (q.card) assert.equal(q.card.level, levelAt(r), why);
      else assert.ok(q.lines!.length === 2 || q.lines!.length === 3, why);
    }
  }
}
console.log('ok level');
