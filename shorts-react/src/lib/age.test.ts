import assert from 'node:assert/strict';
import { daysIn, opensAt } from './age.ts';

const now = new Date(2026, 11, 26, 12).getTime(), old = (b: string) => { const t = opensAt(b, now); return t === null ? null : t <= now; };
for (const [birth, want] of [['2012-12-26', true], ['2012-12-27', false], ['1990-05-01', true], ['2015-01-01', false], ['2012-02-29', true],
  ['2026-12-26', null], ['2030-01-01', null], ['1890-01-01', null], ['2010-02-31', null], ['', null], ['12-1-1', null]] as const) assert.equal(old(birth), want, birth);
for (const [y, m, want] of [[2012, 2, 29], [2011, 2, 28], [1900, 2, 28], [2000, 2, 29], [0, 2, 29], [2012, 1, 31], [2012, 4, 30], [2012, 0, 31], [2012, 12, 31]] as const) assert.equal(daysIn(y, m), want, `${y}-${m}`);
console.log('ok 만 14세 생일부터 들어가고, 이상한 날짜는 다시 묻고, 달마다 있는 날만 나와요');
