// 환율 탭: 계산기 + 나라별 환율. 데이터(fxd)는 1달러에 얼마인지라서, 두 값을 나누면 어떤 돈끼리도 환율이 나와요
let fxd={},fxA='USD',fxB=CUR==='USD'?'EUR':CUR;
// 기기가 아는 이름을 쓰고, 어색한 것만 고쳐요
const CN={dn:new Intl.DisplayNames(L,{type:'currency'}),fix:LANG==='ko'?{TWD:'대만 달러',ILS:'이스라엘 셰켈'}:{},of(c){return this.fix[c]||this.dn.of(c)}};
const fxflag=c=>`<span class="logo fl" aria-hidden="true">${flag(c.slice(0,2))}</span>`;
const fxset=d=>{fxd=d||Object.fromEntries([['USD',{p:1,d:0}],...markets.filter(m=>/^[A-Z]{3}=X$/.test(m.symbol)&&m.price).map(m=>[m.symbol.slice(0,3),{p:m.price,d:m.change_pct||0}])])};
// 'JPYKRW=X' → 엔 하나가 원으로 얼마인지
function FXP(s){
  const k=/^([A-Z]{3})([A-Z]{3})=X$/.exec(s||''),a=k&&fxd[k[1]],b=k&&fxd[k[2]];if(!a||!b)return null;
  const c=a.c&&b.c?b.c.map((v,i)=>v/a.c[i]):null,lo=c&&Math.min(...c),hi=c&&Math.max(...c);
  return{symbol:s,a:k[1],b:k[2],price:b.p/a.p,change_pct:((1+b.d/100)/(1+a.d/100)-1)*100,chg30:c?+((c.at(-1)/c[0]-1)*100).toFixed(2):null,spark:c&&c.map(v=>hi>lo?(v-lo)/(hi-lo)*99:50)};
}
// 100엔·100동처럼 읽기 쉬운 묶음 (한국은 10원보다 싸면 100단위로 보는 게 익숙해요)
const fxunit=m=>{if(m.b==='KRW')return m.price<10?100:1;const min=m.b==='JPY'?.5:.05;return[1,100,1000,10000].find(u=>m.price*u>=min)||10000};
const fxnum=v=>v&&Math.abs(v)<1?v.toLocaleString(L,{maximumSignificantDigits:4}):num(v,Math.abs(v)<10?4:2);
const fxmoney=(v,c)=>LANG==='ko'&&c==='KRW'?fxnum(v)+'원':`${fxnum(v)} ${c}`;
const fxval=m=>{const u=fxunit(m);return`${fxmoney(m.price*u,m.b)} <small class="lc">${num(u)} ${m.a}</small>`};
// 두 나라 돈의 차트: 각각 달러 차트를 받아 나눠요. 날짜가 비면 앞의 값을 써요
async function fxchart(s,rg){
  const{a,b}=FXP(s),one=c=>c==='USD'?null:getChart(c+'=X',rg),[x,y]=await Promise.all([one(a),one(b)]);
  if(x&&!x.c||y&&!y.c)throw 0;
  const base=y||x,at=d=>{let i=0;return t=>{if(!d)return 1;while(i+1<d.t.length&&d.t[i+1]<=t)i++;return d.c[i]}},fa=at(x),fb=at(y);
  return base&&{t:base.t,c:base.t.map(t=>fb(t)/fa(t)),cur:b};
}
function fxcalc(){
  const v=Math.max(0,+fxamt.value||0),m=FXP(fxA+fxB+'=X'),r=FXP(fxB+fxA+'=X');
  fxout.textContent=fxmoney(v*m.price,fxB);
  const u=fxunit(m),w=fxunit(r);fxone.textContent=`${num(u)} ${fxA} = ${fxmoney(m.price*u,fxB)} · ${num(w)} ${fxB} = ${fxmoney(r.price*w,fxA)}`;
}
function drawFx(){
  const box=document.getElementById('fx'),ks=Object.keys(fxd);
  if(ks.length<2||!fxd[CUR]){box.innerHTML=`<section class="card"><p class="muted" style="margin:0">${t('mk.empty')}</p></section>`;return}
  if(!document.getElementById('fxamt')){
    const sel=(id,l)=>`<select id="${id}" aria-label="${t(l)}">${ks.map(c=>`<option value="${c}">${flag(c.slice(0,2))} ${esc(CN.of(c))} (${c})</option>`).join('')}</select>`;
    box.innerHTML=`<section class="card"><h2>${t('fx.h')}</h2><div class="fxc"><div>${sel('fxa','fx.a')}<input id="fxamt" type="number" inputmode="decimal" min="0" value="${fxunit(FXP(fxA+fxB+'=X'))}" aria-label="${t('fx.amt')}"></div>
    <button id="fxsw" aria-label="${t('fx.sw')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h15l-4-4M20 15H5l4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <div>${sel('fxb','fx.b')}<output id="fxout" for="fxamt fxa fxb"></output></div></div><p id="fxone" class="fxone"></p><p class="muted" style="margin:4px 0 0">${t('fx.n')}</p></section>
    <section class="card"><h2>${t('fx.t')} <small>${t('fx.s',esc(CN.of(CUR)))}</small></h2><ul id="fxl" class="kl fxl"></ul></section>`;
    const put=()=>{fxa.value=fxA;fxb.value=fxB;fxcalc()};
    fxamt.oninput=fxcalc;
    // 같은 돈을 고르면 두 칸을 서로 바꿔요
    fxa.onchange=()=>{if(fxa.value===fxB)fxB=fxA;fxA=fxa.value;put()};
    fxb.onchange=()=>{if(fxb.value===fxA)fxA=fxB;fxB=fxb.value;put()};
    fxsw.onclick=()=>{const v=(+fxamt.value||0)*FXP(fxA+fxB+'=X').price;fxamt.value=+(v<1?v.toPrecision(4):v.toFixed(2));[fxA,fxB]=[fxB,fxA];put()};
    put();
  }else fxcalc();
  fxl.innerHTML=ks.filter(c=>c!==CUR).map(c=>{const m=FXP(c+CUR+'=X'),u=fxunit(m);
    return`<li data-d="${m.symbol}" tabindex="0">${fxflag(c)}<div class="wn"><b>${esc(CN.of(c))}</b><span>${num(u)} ${c}</span></div><div class="kv"><b>${fxmoney(m.price*u,CUR)}</b><span>${m.chg30==null?'':t('d30',(m.chg30>0?'+':'')+m.chg30+'%')}</span></div>${spark(m.spark)}${chg(m.change_pct)}</li>`}).join('');
}
