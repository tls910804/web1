// 사이트 코드와 이름이 겹치지 않게 MINE_CALC 하나만 밖으로 내요
const MINE_CALC=(()=>{
// 번 돈을 주가 몫과 환율 몫으로 나눠요. fx[c].p = 1달러에 몇 c, fx[c].d = 그 값이 하루에 몇 % 바뀌었나
function part(price,rate,p0,r0,q){const value=price*q*rate,before=p0*q*r0,stock=(price-p0)*q*r0;return{value,before,stock,rate:value-before-stock,day:value-before}}
// 하루 동안. me = 보는 사람의 돈 (KRW, USD …)
function split(r,q,fx,me){const a=fx[me],b=fx[r.currency];return part(r.price,a.p/b.p,r.price/(1+(r.change_pct||0)/100),(a.p/(1+a.d/100))/(b.p/(1+b.d/100)),q)}
// 산 뒤로: x.p = 한 주 산 값, x.w = 산 날 그 돈 1단위가 내 돈(x.c)으로 얼마였나
function since(r,x,fx,me){return x.p>0&&x.w>0&&x.c===me?part(r.price,fx[me].p/fx[r.currency].p,x.p,x.w,x.q):null}
// 그날(없으면 그 전 마지막 날) 값. 기록이 시작되기 전이면 null
function onDay(ch,day){const end=Date.parse(day+'T23:59:59Z')/1000;let i=-1;while(i+1<ch.t.length&&ch.t[i+1]<=end)i++;return i<0?null:{c:ch.c[i],t:ch.t[i]}}
// 이 기기 목록(l)과 계정 목록(c)을 맞춰요. by = 이 기기 목록을 마지막으로 맞춘 계정, at = 마지막으로 고친 때
// 처음 로그인하면 둘을 합치고(같은 주식은 개수를 적은 쪽, 둘 다 적었으면 이 기기), 그 뒤로는 나중에 고친 쪽을 써요. 다른 사람 계정이면 섞지 않아요
function merge(l,at,by,c,uid){
  if(!c)return by&&by!==uid?[]:l;
  if(by===uid)return at>c.at?l:c.list;
  if(by)return c.list;
  const m=new Map(c.list.map(x=>[x.s,x]));for(const x of l)if(x.q||!m.get(x.s)?.q)m.set(x.s,x);return[...m.values()];
}
return{split,since,onDay,merge}})();
