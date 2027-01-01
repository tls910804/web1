// node tools/marketcap/test_mine.mjs — 내 주식 성적표 계산
import fs from 'node:fs';import assert from 'node:assert';
const {split,since,onDay,merge}=new Function(fs.readFileSync(new URL('../../marketcap/mine_calc.js',import.meta.url),'utf8')+';return MINE_CALC')();
const KR='KRW';
const near=(a,b)=>assert(Math.abs(a-b)<1e-6*Math.max(1,Math.abs(b)),`${a} != ${b}`);
const fx={USD:{p:1,d:0},KRW:{p:1100,d:10},JPY:{p:100,d:0}};
let x=split({price:110,change_pct:10,currency:'USD'},10,fx,KR);// 100달러→110달러, 1000원→1100원
near(x.value,1210000);near(x.before,1000000);near(x.stock,100000);near(x.rate,110000);near(x.stock+x.rate,x.day);
x=split({price:110,change_pct:10,currency:'KRW'},10,fx,KR);near(x.rate,0);near(x.day,100);
x=split({price:100,change_pct:null,currency:'USD'},1,{...fx,KRW:{p:900,d:-10}},KR);near(x.stock,0);near(x.rate,-10000);// 주가 그대로, 환율만 내림
x=split({price:1000,change_pct:0,currency:'JPY'},1,{...fx,KRW:{p:1000,d:0},JPY:{p:125,d:25}},KR);near(x.value,8000);near(x.rate,-2000);// 엔이 약해지면 손해
x=since({price:200,currency:'USD'},{q:2,p:100,w:1000,c:KR},fx,KR);near(x.before,200000);near(x.value,440000);near(x.stock,200000);near(x.rate,40000);// 산 뒤 주가 2배, 환율 1000→1100
assert.equal(since({price:200,currency:'USD'},{q:2,c:KR},fx,KR),null);
assert.equal(since({price:200,currency:'USD'},{q:2,p:100,w:1000,c:KR},fx,'USD'),null);// 언어를 바꿔 돈이 달라지면 그날 환율을 다시 받을 때까지 안 써요
x=split({price:1100,change_pct:0,currency:'KRW'},1,fx,'USD');near(x.value,1);near(x.rate,-.1);// 달러로 보는 사람: 원화가 약해지면 손해
const T=d=>Date.parse(d)/1000,ch={t:[T('2026-03-05T14:30Z'),T('2026-03-06T14:30Z'),T('2026-03-09T14:30Z')],c:[1,2,3]};
assert.equal(onDay(ch,'2026-03-06').c,2);assert.equal(onDay(ch,'2026-03-08').c,2);assert.equal(onDay(ch,'2026-03-01'),null);// 주말은 금요일 값
// 계정과 맞추기
const A={s:'A',q:1},B={s:'B',q:2},A0={s:'A',q:0},A9={s:'A',q:9};
assert.deepEqual(merge([A],5,null,null,'u'),[A]);// 계정이 비었으면 이 기기 것
assert.deepEqual(merge([A],5,null,{list:[A9,B],at:9},'u'),[A,B]);// 처음 로그인: 합치고, 겹치면 이 기기
assert.deepEqual(merge([A0],5,null,{list:[A9],at:1},'u'),[A9]);// 개수를 안 적은 것이 적어 둔 것을 덮지 않아요
assert.deepEqual(merge([],0,null,{list:[B],at:1},'u'),[B]);// 새 기기
assert.deepEqual(merge([A],9,'u',{list:[A,B],at:5},'u'),[A]);assert.deepEqual(merge([A,B],5,'u',{list:[A],at:9},'u'),[A]);// 나중에 고친 쪽 (뺀 주식이 되살아나지 않게)
assert.deepEqual(merge([A],9,'x',{list:[B],at:1},'u'),[B]);assert.deepEqual(merge([A],9,'x',null,'u'),[]);// 다른 사람 계정에는 안 섞어요
console.log('계산 ok');
