import assert from 'node:assert/strict';
import { opensAt } from './age.ts';

const now = new Date(2026, 11, 26, 12).getTime(), old = (b: string) => { const t = opensAt(b, now); return t === null ? null : t <= now; };
for (const [birth, want] of [['2012-12-26', true], ['2012-12-27', false], ['1990-05-01', true], ['2015-01-01', false], ['2012-02-29', true],
  ['2026-12-26', null], ['2030-01-01', null], ['1890-01-01', null], ['2010-02-31', null], ['', null], ['12-1-1', null]] as const) assert.equal(old(birth), want, birth);
console.log('ok 만 14세 생일부터 들어가고, 이상한 날짜는 다시 물어요');
