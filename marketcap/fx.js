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
  const u=fxunit(m),w=fxunit(r);fxone.innerHTML=`<span>${num(u)} ${fxA} = ${fxmoney(m.price*u,fxB)}</span> <span>${num(w)} ${fxB} = ${fxmoney(r.price*w,fxA)}</span>`;
}
// 통화 힘: 주요 통화 10개(자기는 빼고)로 잰 값의 평균이 한 달 전보다 몇 배인지. 한 달 전 = 100
const FXM='USD EUR JPY CNY GBP CAD AUD CHF KRW SGD'.split(' ');
let fxAll=false;
function fxpow(){
  if(FXM.some(c=>!(fxd[c]?.c?.length>5)))return[];
  // 거래가 적은 돈은 원본 값이 하루씩 3%쯤 튀어서, 시작과 끝을 값 3개의 가운데 값으로 재요
  const mid=a=>[...a].sort((x,y)=>x-y)[1],g=c=>{const{p,c:h}=fxd[c];return Math.log(mid([...h.slice(-2),p])/mid(h.slice(0,3)))};  // 달러가 이 돈보다 얼마나 세졌는지
  return Object.keys(fxd).filter(c=>fxd[c].c).map(c=>{const o=FXM.filter(b=>b!==c);return{c,v:100*Math.exp(o.reduce((a,b)=>a+g(b),0)/o.length-g(c))}}).sort((a,b)=>b.v-a.v);
}
function drawPow(){
  const l=fxpow(),i=l.findIndex(x=>x.c===CUR);fxp.hidden=!l.length;if(!l.length)return;
  const mx=Math.max(...l.map(x=>Math.abs(x.v-100))),u=10**Math.round(Math.log10(100*fxd[CUR].p)),sg=v=>(v>=100?'+':'')+(v-100).toFixed(1)+'%',row=(x,n)=>`<li${x.c===CUR?' class="me"':` data-d="${x.c+CUR}=X" tabindex="0"`}><span class="wrk">${n+1}</span>${fxflag(x.c)}<div class="wn"><b>${esc(CN.of(x.c))}</b><span>${x.c}</span></div><span class="fxb" aria-hidden="true"><i class="${x.v>=100?'up':'dn'}" style="width:${Math.max(3,Math.abs(x.v-100)/mx*100)}%"></i></span><span class="chg ${x.v>=100?'up':'dn'}">${sg(x.v)}</span></li>`;
  fxp.classList.toggle('open',fxAll);
  const top=x=>`<li${x.c===CUR?' class="me"':` data-d="${x.c+CUR}=X" tabindex="0"`}>${fxflag(x.c)}<div class="wn"><b>${esc(CN.of(x.c))}</b></div><span class="chg ${x.v>=100?'up':'dn'}">${sg(x.v)}</span></li>`;
  const N=l.length,ul=a=>`<ul class="kl">${a.join('')}</ul>`,r=l.map(row),h=Math.ceil(N/2);
  fxp.innerHTML=`<h2>${t('fx.p')}</h2><p class="fxps">${t('fx.ps')}${fxAll?' '+t('fx.ps2'):''}</p>${i<0?'':`<p class="fxme">${t('fx.me',esc(CN.of(CUR)),N,i+1,sg(l[i].v))}${fxAll?`<span>${t('fx.eg',fxmoney(u,CUR),fxmoney(+(u*100/l[i].v).toPrecision(4),CUR))}</span>`:''}</p>`}
  <div class="fx2">${fxAll?ul(r.slice(0,h))+ul(r.slice(h)):`<div><h3>${t('fx.hi')}</h3>${ul(l.slice(0,3).map(top))}</div><div><h3>${t('fx.lo')}</h3>${ul(l.slice(-3).reverse().map(top))}</div>`}</div>
  <button id="fxmore" class="fxmore" aria-expanded="${fxAll}">${t(fxAll?'fx.few':'fx.all')}</button>`;
  fxmore.onclick=()=>{fxAll=!fxAll;drawPow();fxmore.focus({preventScroll:true});if(!fxAll)fxp.scrollIntoView({block:'nearest'})};
}
// 화폐 고르기: 회사 상세와 같은 창(sheet)을 써서 닫는 방법도 같아요. 돈 이름·코드·나라 이름(내 언어와 영어)으로 찾아요
const FXEU='AT BE BG HR CY EE FI FR DE GR IE IT LV LT LU MT NL PT SK SI ES'.split(' ');
const fxkey=s=>s.toLowerCase().normalize('NFD').replace(/[\p{M}\s]/gu,'');
const fxhay=c=>{const k=c.slice(0,2),e=new Intl.DisplayNames('en',{type:'currency'});return[c,CN.of(c),e.of(c),...[k,...c==='EUR'?FXEU:[]].flatMap(x=>[DN.of(x),en.of(x)||''])].map(fxkey).join('|')};
function fxpick(btn,cur,done){
  const all=Object.keys(fxd).map(c=>({c,h:fxhay(c)}));
  sheet.innerHTML=`<div class="sh-h fxs"><div class="wn"><b id="fxst" tabindex="-1">${t(btn.id==='fxa'?'fx.a':'fx.b')}</b></div><button class="x" aria-label="${t('close')}">✕</button><input id="fxq" type="search" autocomplete="off" enterkeyhint="search" placeholder="${t('fx.find')}" aria-label="${t('fx.find')}"></div><div id="fxls" class="fxls"></div>`;
  sheet.setAttribute('aria-labelledby','fxst');
  const list=()=>{const q=fxkey(fxq.value),l=all.filter(x=>x.h.includes(q));sheet.scrollTop=0;
    fxls.innerHTML=l.map(({c})=>`<button data-c="${c}"${c===cur?' aria-current="true"':''}>${fxflag(c)}<span><b>${esc(CN.of(c))}</b><small>${c}</small></span>${c===cur?'<i aria-hidden="true">✓</i>':''}</button>`).join('')||`<p class="muted" role="status">${t('fx.nofind')}</p>`};
  const pick=c=>{done(c);shut()};
  list();fxq.oninput=list;
  fxq.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&fxq.value.trim())fxls.querySelector('button')?.click()};
  fxls.onclick=e=>{const b=e.target.closest('[data-c]');if(b)pick(b.dataset.c)};
  sheet.querySelector('.x').onclick=()=>sheet.close();
  sheet.showModal();
  // 폰에서는 자판이 목록을 가리지 않게, 검색 칸은 직접 누를 때만 열려요
  (matchMedia('(pointer:coarse)').matches?fxst:fxq).focus();
}
// ---- 지금 바꾸면 어때요 + 여행 가격표: 외국 돈 fnc가 내 돈(CUR)으로 1년 중 싼지 비싼지 ----
// 언어마다 자주 가는 나라 순서, 돈마다 여행 가서 자주 보는 금액
const FNL={ko:'JPY USD EUR CNY VND THB TWD PHP GBP HKD',en:'EUR JPY GBP KRW MXN CAD THB CNY AUD VND USD',ja:'USD KRW EUR TWD THB CNY VND GBP HKD PHP',zh:'JPY KRW USD THB EUR HKD SGD MYR VND GBP',es:'USD EUR GBP JPY CHF MXN THB KRW BRL COP',id:'USD SGD MYR JPY SAR THB KRW CNY EUR AUD'}[LANG].split(' ').filter(c=>c!==CUR);
const FNP={JPY:[100,500,1e3,3e3,5e3,1e4],KRW:[1e3,5e3,1e4,3e4,5e4,1e5],CNY:[1,10,20,50,100,500],VND:[1e4,5e4,1e5,2e5,5e5,1e6],THB:[20,50,100,300,500,1e3],TWD:[50,100,200,500,1e3,2e3],PHP:[20,50,100,200,500,1e3],MXN:[20,50,100,200,500,1e3],HKD:[10,20,50,100,500,1e3],COP:[2e3,5e3,1e4,2e4,5e4,1e5],SAR:[5,10,50,100,200,500],MYR:[5,10,20,50,100,200],BRL:[5,10,20,50,100,200]},fnp=c=>FNP[c]||[1,5,10,20,50,100];
const FNK=LANG==='ko'?{JPY:['엔화','엔'],USD:['달러','달러'],EUR:['유로','유로'],CNY:['위안','위안'],VND:['베트남 동','동'],THB:['태국 밧','밧'],TWD:['대만 달러','대만 달러'],PHP:['필리핀 페소','페소'],GBP:['영국 파운드','파운드'],HKD:['홍콩 달러','홍콩 달러']}:{};
const fnn=c=>FNK[c]?.[0]||CN.of(c),fnf=(v,c,d=0)=>num(v,d)+(FNK[c]?.[1]||' '+c);
// 내 돈 표시. 센트가 있는 돈은 둘째 자리까지, 1보다 작으면 네 자리 숫자로
const fnd=v=>v<10?2:v<100?1:0,FNC=!['KRW','JPY','IDR'].includes(CUR),fnm=v=>{const d=FNC||CUR==='JPY'&&v<1e3?2:fnd(v),s=FNC&&v<1?fxnum(v):v.toLocaleString(L,{minimumFractionDigits:FNC?2:0,maximumFractionDigits:d});return LANG==='ko'?s+'원':s+' '+CUR};
// 바꿀 금액 칸: [처음 숫자, 한 칸이 얼마인지]. 만 원·万円·juta rupiah처럼 익숙한 단위로 적어요
const FNA={KRW:[100,1e4],JPY:[10,1e4],IDR:[10,1e6],CNY:[1e4,1]}[CUR]||[1e3,1];
let fnc=FNL[0],fna=FNA[0],fnrun=0,fnon=false;const fnmem={};
try{const s=JSON.parse(localStorage.getItem('mc-fxnow'))||{};if(FNL.includes(s.c))fnc=s.c;if(s[CUR]>0)fna=s[CUR]}catch{}
const fnkeep=()=>{try{const s=JSON.parse(localStorage.getItem('mc-fxnow'))||{};localStorage.setItem('mc-fxnow',JSON.stringify({...s,c:fnc,[CUR]:fna}))}catch{}};
// 하루만 톡 튄 값(원본 자료 오류)은 빼요: 앞뒤 5일의 가운데 값보다 3% 넘게 벗어난 날
const fnclean=v=>v.filter((x,i)=>{const w=v.slice(Math.max(0,i-2),i+3).sort((a,b)=>a-b);return Math.abs(x/w[w.length>>1]-1)<.03});
// k: 0 거의 제일 쌈 … 4 거의 제일 비쌈. 평균보다 쌀 때만 싸다고, 비쌀 때만 비싸다고 말해요
const fnplace=(v,p)=>{const a=[...v,p],lo=Math.min(...a),hi=Math.max(...a),avg=a.reduce((x,y)=>x+y)/a.length,at=hi>lo?(p-lo)/(hi-lo):.5;
  return{lo,hi,avg,at,mid:hi>lo?(avg-lo)/(hi-lo):.5,low:Math.round(v.filter(x=>x<p).length/v.length*100),k:p<avg&&at<.12?0:p<avg&&at<.38?1:p>avg&&at>.88?4:p>avg&&at>.62?3:2}};
const fnget=c=>fnmem[c]||=fxchart(c+CUR+'=X','1y').then(d=>{const v=fnclean(d.c.filter(x=>x>0&&isFinite(x)));if(v.length<60)throw 0;return v}).catch(e=>{delete fnmem[c];throw e});
const fnprice=()=>FXP(fnc+CUR+'=X').price,fnrows=()=>fnp(fnc).map(n=>[fnf(n,fnc),fnm(n*fnprice())]);
function fngain(v){
  if(!(fna>0)){fno.textContent=t('fn.need');return}
  const p=fnprice(),w=fna*FNA[1],g=w/p,d=v&&g-w/fnplace(v,p).avg,a=Math.abs(d);
  fno.innerHTML=t('fn.get',`<b>${fnf(g,fnc,fnd(g))}</b>`)+(v?`<span>${t(d>=0?'fn.more':'fn.less',fnf(+a.toPrecision(3),fnc,fnd(a)))}</span>`:'');
}
async function fxNow(){
  if(!fxd[fnc]){fnc=FNL.find(c=>fxd[c]);if(!fnc){fxn.hidden=fntb.hidden=true;return}}
  const my=++fnrun,c=fnc,m=FXP(c+CUR+'=X'),u=fxunit(m),head=k=>`<p class="fnr">${fnf(u,c)} = ${fnm(m.price*u)}</p><p class="fns">${t(k)}</p>`;
  fnchips.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.c===c));
  if(!fnmem[c])fnv.innerHTML=head('fn.wait');
  fnh.textContent=t('fn.t',fnn(c));fnt.innerHTML=fnrows().map(([a,b])=>`<li><span>${a}</span><b>${b}</b></li>`).join('');fngain();
  if(!fnon)return;  // 1년치는 이 칸이 화면에 보일 때 처음 받아요
  let v;try{v=await fnget(c)}catch{if(my===fnrun)fnv.innerHTML=head('fn.err');return}
  if(my!==fnrun)return;
  const s=fnplace(v,m.price),pc=x=>(x*100).toFixed(1)+'%',lab=[['fn.lo',s.lo],['fn.avg',s.avg],['fn.hi',s.hi]].map(([k,x])=>[t(k),fnm(x*u)]);
  fnv.innerHTML=head('fn.k'+s.k)+`<div class="fnb" role="img" aria-label="${lab.map(x=>x.join(' ')).join(', ')}"><em style="left:${pc(Math.min(.75,Math.max(.25,s.mid)))}">${lab[1].join(' ')}</em><u style="left:${pc(s.mid)}"></u><i style="left:${pc(s.at)}"></i></div><div class="fnl"><span>${lab[0][0]}<b>${lab[0][1]}</b></span><span>${lab[2][0]}<b>${lab[2][1]}</b></span></div><p class="fnn">${t('fn.days',s.low)}</p>`;
  fngain(v);
}
const fnhtml=()=>{const[a,b]=t('fn.amt','|',CUR).split('|');return`<section class="card" id="fxn"><h2>${t('fn.h')}</h2><div class="chips" id="fnchips" role="group" aria-label="${t('fx.a')}">${[fnc,...FNL.filter(c=>c!==fnc)].filter(c=>fxd[c]).map(c=>`<button data-c="${c}">${flag(c.slice(0,2))} ${esc(fnn(c))}</button>`).join('')}</div><div id="fnv" aria-live="polite"></div>
    <div class="fng"><label>${a}<input id="fnamt" type="number" inputmode="decimal" min="0" value="${fna}">${b}</label><output id="fno" for="fnamt"></output></div><p class="fnn">${t('fn.n')}</p></section>
    <section class="card" id="fntb"><h2 id="fnh"></h2><ul class="fnt" id="fnt"></ul><button class="fxmore" id="fnpic">${t('fn.pic')}</button></section>`};
function fnbind(){
  const see=new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting)){see.disconnect();fnon=true;fxNow()}},{rootMargin:'300px'});see.observe(fxn);
  fnchips.onclick=e=>{const b=e.target.closest('[data-c]');if(b){fnc=b.dataset.c;fnkeep();fxNow()}};
  fnamt.oninput=()=>{fna=+fnamt.value||0;if(fna>0)fnkeep();const c=fnc;fngain();fnget(c).then(v=>{if(c===fnc)fngain(v)},()=>{})};
  fnpic.onclick=async()=>{fnpic.disabled=true;try{await fnsave()}finally{fnpic.disabled=false}};
}
// 여행 가격표를 사진 한 장으로
async function fnsave(){
  await document.fonts.load('700 60px "Pretendard Variable"',fnh.textContent).catch(()=>{});
  const r=fnrows(),W=1080,cv=document.createElement('canvas');cv.width=W;cv.height=430+r.length*130;const x=cv.getContext('2d');
  const put=(s,X,Y,w,z,col,al='left')=>{do x.font=`${w} ${z}px "Pretendard Variable",Pretendard,sans-serif`;while(x.measureText(s).width>W-160&&(z-=2)>20);x.fillStyle=col;x.textAlign=al;x.fillText(s,X,Y)};
  x.fillStyle='#fff';x.fillRect(0,0,W,cv.height);put(fnh.textContent,80,140,700,64,'#191b1e');put(t('fn.date',new Date().toLocaleDateString(L,{year:'numeric',month:'long',day:'numeric'})),80,205,500,36,'#6b7077');
  r.forEach(([a,b],i)=>{const y=350+i*130;put(a,80,y,500,48,'#55595f');put(b,W-80,y,700,52,'#191b1e','right');x.fillStyle='#e5e7eb';x.fillRect(80,y+42,W-160,2)});
  put('langshorts.com/marketcap',W/2,cv.height-50,600,32,'#6b7077','center');
  const f=new File([await new Promise(o=>cv.toBlob(o,'image/png'))],`${fnc}-${CUR}.png`,{type:'image/png'});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]}))return navigator.share({files:[f]}).catch(()=>{});
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
function drawFx(){
  const box=document.getElementById('fx'),ks=Object.keys(fxd);
  if(ks.length<2||!fxd[CUR]){box.innerHTML=`<section class="card"><p class="muted" style="margin:0">${t('mk.empty')}</p></section>`;return}
  if(!document.getElementById('fxamt')){
    const sel=id=>`<button id="${id}" class="fxpk" aria-haspopup="dialog"></button>`;
    box.innerHTML=`<section class="card"><h2>${t('fx.h')}</h2><div class="fxc"><div>${sel('fxa')}<input id="fxamt" type="number" inputmode="decimal" min="0" value="${fxunit(FXP(fxA+fxB+'=X'))}" aria-label="${t('fx.amt')}"></div>
    <button id="fxsw" aria-label="${t('fx.sw')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h15l-4-4M20 15H5l4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <div>${sel('fxb')}<output id="fxout" for="fxamt fxa fxb"></output></div></div><p id="fxone" class="fxone"></p><p class="muted" style="margin:4px 0 0">${t('fx.n')}</p></section>
    ${fnhtml()}
    <section class="card" id="fxp"></section>
    <section class="card"><h2>${t('fx.t')} <small>${t('fx.s',esc(CN.of(CUR)))}</small></h2><ul id="fxl" class="kl fxl"></ul></section>`;
    const face=(b,c,l)=>{b.innerHTML=`<span aria-hidden="true">${flag(c.slice(0,2))}</span><span class="fxn"><b>${c}</b> <small>${esc(CN.of(c))}</small></span><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;b.setAttribute('aria-label',`${t(l)}: ${c} ${CN.of(c)}`)};
    const put=()=>{face(fxa,fxA,'fx.a');face(fxb,fxB,'fx.b');fxcalc()};
    fxamt.oninput=fxcalc;
    // 같은 돈을 고르면 두 칸을 서로 바꿔요
    fxa.onclick=()=>fxpick(fxa,fxA,c=>{if(c===fxB)fxB=fxA;fxA=c;put()});
    fxb.onclick=()=>fxpick(fxb,fxB,c=>{if(c===fxA)fxA=fxB;fxB=c;put()});
    fxsw.onclick=()=>{const v=(+fxamt.value||0)*FXP(fxA+fxB+'=X').price;fxamt.value=+(v<1?v.toPrecision(4):v.toFixed(2));[fxA,fxB]=[fxB,fxA];put()};
    put();fnbind();
  }else fxcalc();
  fxNow();drawPow();
  fxl.innerHTML=ks.filter(c=>c!==CUR).map(c=>{const m=FXP(c+CUR+'=X'),u=fxunit(m);
    return`<li data-d="${m.symbol}" tabindex="0">${fxflag(c)}<div class="wn"><b>${esc(CN.of(c))}</b><span>${num(u)} ${c}</span></div><div class="kv"><b>${fxmoney(m.price*u,CUR)}</b><span>${m.chg30==null?'':t('d30',(m.chg30>0?'+':'')+m.chg30+'%')}</span></div>${spark(m.spark)}${chg(m.change_pct)}</li>`}).join('');
}
