// node tools/marketcap/test_fx.mjs — 환율이 1년 중 싼지 비싼지
import fs from 'node:fs';import assert from 'node:assert';
const src=fs.readFileSync(new URL('../../marketcap/fx.js',import.meta.url),'utf8'),cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b));
const {fnclean,fnplace}=new Function(cut('const fnclean','const fnget')+';return{fnclean,fnplace}')();
assert.deepEqual(fnclean([100,101,150,101,102,103]),[100,101,101,102,103]);// 하루만 튄 값은 빠져요
const v=[90,100,110];
assert.equal(fnplace(v,90).k,0);assert.equal(fnplace(v,95).k,1);assert.equal(fnplace(v,100).k,2);assert.equal(fnplace(v,105).k,3);assert.equal(fnplace(v,110).k,4);
assert.equal(fnplace([5,5],5).at,.5);assert.equal(fnplace(v,95).low,33);
assert.equal(fnplace([100,100,100,200],110).k,0);assert.equal(fnplace([1,1,1,1,10],3).k,2);// 평균보다 비싸면 싸다고 하지 않아요
console.log('환율 ok');
