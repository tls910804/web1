// 코인 탭: 한눈 숫자 · 순위표 · 급등락 · 지도 · 지표 · 뉴스 · 김프 · 환산. 글자는 i18n.js의 COIN_TEXT, 공통 도구(t, money, spark…)는 app.js
const TICK={'USD136148-USD':'USD1','USD0-USD':'USD0','38590-USD':'币安人生'};
const tick=x=>TICK[x.symbol]||x.symbol.replace(/\d*-USD$/,'');
const cname=x=>(COIN_NAMES[LANG]||{})[tick(x)]||x.name;
const SET=s=>new Set(s.split(' '));
// 갈래는 직접 골랐어요. shortcut: 새로 뜬 코인은 갈래가 없을 수 있어요, 반년에 한 번쯤 순위표를 보고 더하기
const CCAT={
  l1:SET('BTC ETH BNB XRP SOL TRX HYPE ADA XLM BCH LTC CC NEAR AVAX SUI GRAM HBAR ALGO DOT ICP ETC KAS XDC ATOM INJ DASH VET FLR APT BSV SEI TIA MON XTZ KAIA CFX RUNE IOTA S THETA XMR ZEC DCR QNT PI NIGHT'),
  l2:SET('ARB MNT POL STRK OP STX BLAST IMX'),
  defi:SET('LINK UNI AAVE ENA MORPHO SKY ONDO JUP CAKE ETHFI RAY PYTH AERO DRV CRV LDO PENDLE JST SUN ASTER LIT KMNO ZRO'),
  meme:SET('DOGE SHIB PEPE M TRUMP SPX BONK FLOKI PENGU WIF USELESS PUMP APEPE MOW TIBBIR 币安人生'),
  ai:SET('TAO RENDER NEAR WLD FET VIRTUAL VVV ICP AKT GRT SENT KITE Q TRAC UB DGAI'),
  exch:SET('BNB LEO OKB CRO BGB GT KCS HTX MX CET BTSE'),
  priv:SET('XMR ZEC DASH DCR BDX NIGHT'),
};
const isStable=x=>/USD|^DAI$|^GHO$|^EUR|^U$/.test(tick(x))&&x.price>.9&&x.price<1.3;
const inCat=(x,c)=>c==='all'||(c==='fav'?stars.has(x.symbol):c==='stable'?isStable(x):CCAT[c].has(tick(x)));
const clogo=x=>logo({name:tick(x),symbol:x.symbol.replace(/\d*-USD$/,'USD')});
const cpx=x=>sw(x.price,px(x.price));
const cp=c=>`<span class="${c>0?'up':c<0?'dn':'muted'}">${pct(c)}</span>`;
const big=n=>new Intl.NumberFormat(L,{notation:'compact',maximumFractionDigits:2}).format(n);
const star=s=>`<button class="st${stars.has(s)?' on':''}" data-cs="${esc(s)}" aria-pressed="${stars.has(s)}" aria-label="${t('tag.fav')}">${stars.has(s)?STAR:STARO}</button>`;
const sum=(a,f)=>a.reduce((s,x)=>s+(f(x)||0),0);
// 김프: 업비트 원화 가격 ÷ (해외 가격 × 환율). 30% 넘게 벌어지면 이름만 같은 다른 코인이라 빼요
const ckp=x=>{const u=kimchi[x.symbol];if(CUR!=='KRW'||!u||!krw)return null;const k=u/(x.price*krw)*100-100;return Math.abs(k)<30?k:null};

let fng=null,chot={},cSeg='rank',cCat='all',cSort='cap_usd',cDir=-1,cN=50,cQ='',cMapK='change_pct',cvS='BTC-USD';
const CSEG=['rank','mov','map','ind','news',...(CUR==='KRW'?['kim']:[]),'conv'];

function drawCoin(){
  const box=document.getElementById('coin');if(!cx.length)return;
  if(!box.firstChild){
    box.innerHTML=`<div id="cst" class="cst"></div><div class="seg cseg" role="group" aria-label="${t('tab.coin')}">${CSEG.map(k=>`<button data-k="${k}">${t('c.'+k)}</button>`).join('')}</div><div id="cbody"></div>`;
    box.querySelector('.cseg').onclick=e=>{const b=e.target.closest('button');if(b){cSeg=b.dataset.k;coinSeg(1)}};
  }
  coinStats();coinSeg();
}
// 맨 위 숫자 4개
const fngName=v=>t('c.f'+(v<25?0:v<45?1:v<56?2:v<76?3:4));
const fngCol=v=>v<25?'#d9480f':v<45?'#e8893a':v<56?'#8a8f98':v<76?'#5bab6a':'#1f9d63';
const FNG_SRC='<a href="https://alternative.me/crypto/fear-and-greed-index/" target="_blank" rel="noopener nofollow">alternative.me</a>';// 출처 표시는 사용 조건이라 지우면 안 돼요
// 반원 게이지: 값만큼 색이 차요
const gauge=f=>{const p=`d="M7 40A33 33 0 0 1 73 40" fill="none" stroke-width="7" stroke-linecap="round" pathLength="100"`;return `<svg viewBox="0 0 80 46" role="img" aria-label="${f} / 100"><path ${p} stroke="#e9ebef"/><path ${p} stroke="${fngCol(f)}" stroke-dasharray="${Math.max(f,.1)} 200"/><text x="40" y="41" text-anchor="middle">${f}</text></svg>`};
function coinStats(){
  const cap=sum(cx,x=>x.cap_usd),was=sum(cx,x=>x.cap_usd/(1+(x.change_pct||0)/100)),btc=cx.find(x=>x.symbol==='BTC-USD'),eth=cx.find(x=>x.symbol==='ETH-USD');
  const f=fng?.v?.at(-1),d=x=>x?x.cap_usd/cap*100:0;
  cst.innerHTML=`<div><span>${t('c.cap')}</span><b>${capD(cap)}</b>${cp((cap/was-1)*100)}</div>
  <div><span>${t('c.vol')}</span><b>${capD(sum(cx,x=>x.vol))}</b><em>${t('c.vols',num(sum(cx.filter(isStable),x=>x.vol)/sum(cx,x=>x.vol)*100))}</em></div>
  <div><span>${t('c.dom')}</span><b>${num(d(btc),1)}%</b><i class="dom" role="img" aria-label="BTC ${num(d(btc),1)}%, ETH ${num(d(eth),1)}%"><i style="flex:${d(btc)}"></i><i style="flex:${d(eth)}"></i><i style="flex:${100-d(btc)-d(eth)}"></i></i><em class="dl"><span>ETH ${num(d(eth),1)}%</span><span>${t('c.oth')} ${num(100-d(btc).toFixed(1)-d(eth).toFixed(1),1)}%</span></em></div>
  ${f!=null?`<div><span>${t('c.fng')}</span><div class="gg">${gauge(f)}<strong style="color:${fngCol(f)}">${fngName(f)}</strong></div><em>${FNG_SRC}</em></div>`:''}`;
}
function coinSeg(user){
  document.querySelectorAll('.cseg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===cSeg));
  // 5분마다 새 데이터가 와도 검색 글자나 입력한 금액은 그대로 둬요
  if(!user&&cbody.dataset.k===cSeg&&(cSeg==='rank'||cSeg==='conv'))return cSeg==='rank'?coinRows():coinConv(cbody.querySelector('.cv'));
  cbody.dataset.k=cSeg;({rank:coinRank,mov:coinMov,map:coinMap,ind:coinInd,news:coinNews,kim:coinKim,conv:()=>{cbody.innerHTML=`<section class="card"><h2>${t('c.conv.h')}</h2><div class="cv"></div></section>`;coinConv(cbody.querySelector('.cv'))}})[cSeg]();
}
// 순위표: 갈래·검색·열 눌러 정렬
// 순위표 등락은 부호 대신 ▲▼
const ar=c=>c==null?'-':(c=+c.toFixed(2),`<span class="ar ${c>0?'up':c<0?'dn':'muted'}">${c>0?'<i>▲</i>':c<0?'<i>▼</i>':''}<span class="vh">${c<0?'-':''}</span>${Math.abs(c).toFixed(2)}%</span>`);
const COLS=[['price','c.price'],['h1','c.1h'],['change_pct','c.24h'],['d7','c.7d'],['cap_usd','c.mcap'],['vol','c.vol'],['sup','c.sup']];
// 폰에서는 제목 줄 대신 정렬 버튼. 등락 기간을 고르면 오른쪽 숫자도 그 기간으로 바뀌어요
const MSORT=[['cap_usd','c.mcap'],['vol','c.sv'],['h1','c.1h'],['change_pct','c.24h'],['d7','c.7d']];
function coinRank(){
  cbody.innerHTML=`<div class="ctp"><div class="ctb"><div class="chips" role="group">${['all','fav',...Object.keys(CCAT),'stable'].map(k=>`<button data-c="${k}" aria-pressed="${k===cCat}">${k==='fav'?'★ ':''}${t('c.c.'+k)}</button>`).join('')}</div><input id="cq" type="search" value="${esc(cQ)}" placeholder="${t('c.q')}" aria-label="${t('c.q')}"></div>
  <div class="mso" role="group">${MSORT.map(([k,l])=>`<button data-o="${k}">${t(l)}<i></i></button>`).join('')}</div>
  <div class="tw ct"><table><thead><tr><th></th><th>#</th><th>${t('c.coin')}</th>${COLS.map(([k,l])=>`<th><button data-o="${k}">${t(l)}<i></i></button></th>`).join('')}<th>${t('c.7g')}</th></tr></thead><tbody id="ctb"></tbody></table></div></div><button class="more" id="cmore"></button><p class="muted fn">${t('c.fn')}</p>`;
  cq.oninput=()=>{cQ=cq.value;cN=50;coinRows()};
  cbody.querySelector('.chips').onclick=e=>{const b=e.target.closest('button');if(!b)return;cCat=b.dataset.c;cN=50;cbody.querySelectorAll('.chips button').forEach(x=>x.setAttribute('aria-pressed',x===b));coinRows()};
  cbody.querySelector('.ctp').onclick=e=>{const b=e.target.closest('[data-o]');if(!b)return;if(cSort===b.dataset.o)cDir=-cDir;else{cSort=b.dataset.o;cDir=-1}coinRows()};
  cmore.onclick=()=>{cN+=50;coinRows()};
  coinRows();
}
function coinRows(){
  const w=cQ.trim().toLowerCase(),l=cx.map((x,i)=>({x,i})).filter(({x})=>inCat(x,cCat)&&(!w||(x.name+' '+tick(x)+' '+cname(x)).toLowerCase().includes(w)));
  l.sort((a,b)=>{const p=a.x[cSort],q=b.x[cSort];return p==null?1:q==null?-1:(p-q)*cDir});
  cbody.querySelectorAll('thead button').forEach(b=>{const on=b.dataset.o===cSort;b.parentNode.setAttribute('aria-sort',on?(cDir<0?'descending':'ascending'):'none')});
  cbody.querySelectorAll('.mso button').forEach(b=>{const on=b.dataset.o===cSort;b.setAttribute('aria-pressed',on);b.lastChild.textContent=on?(cDir<0?'▼':'▲'):''});
  const per=cSort==='h1'||cSort==='d7'?cSort:'change_pct',sub=cSort==='vol'?'vol':'cap_usd';
  ctb.innerHTML=l.slice(0,cN).map(({x,i})=>`<tr data-d="${esc(x.symbol)}" tabindex="0"><td>${star(x.symbol)}</td><td>${i+1}</td><td><div class="co">${clogo(x)}<div class="cnm"><b>${esc(cname(x))}</b> <span class="sym">${esc(tick(x))}</span><span class="msb"><span>${x[sub]?capTxt(x[sub]):'-'}</span><span>${esc(tick(x))}</span></span></div></div></td><td>${cpx(x)}<small class="m24">${ar(x[per])}</small></td><td>${ar(x.h1)}</td><td>${ar(x.change_pct)}</td><td>${ar(x.d7)}</td><td>${capD(x.cap_usd)}</td><td>${x.vol?capTxt(x.vol):'-'}</td><td>${x.sup?`${big(x.sup)} <span class="tk">${esc(tick(x))}</span>${x.max>=x.sup?`<i class="sbar"><i style="width:${(x.sup/x.max*100).toFixed(1)}%"></i></i>`:''}`:'-'}</td><td>${spark(x.sp)}</td></tr>`).join('')||`<tr><td colspan="11" class="muted ce">${t(cCat==='fav'&&!w?'c.nofav':'c.none')}</td></tr>`;
  cmore.hidden=l.length<=cN;cmore.textContent=t('c.more',num(l.length-cN));
}
// 급등락: 상위 100개에서 (스테이블 빼고)
const cli=(x,i,sub,c)=>`<li data-d="${esc(x.symbol)}" tabindex="0"><span class="wrk">${i+1}</span>${clogo(x)}<div class="wn"><b>${esc(cname(x))}</b><span>${sub}</span></div>${chg(c)}</li>`;
let cMovK='change_pct';
const segs=(id,l,cur)=>`<div class="seg" id="${id}" role="group">${l.map(([k,n])=>`<button data-k="${k}" aria-pressed="${k===cur}">${t(n)}</button>`).join('')}</div>`;
function coinMov(){
  const l=cx.filter(x=>!isStable(x)).slice(0,100).filter(x=>x[cMovK]!=null).sort((a,b)=>b[cMovK]-a[cMovK]),row=(x,i)=>cli(x,i,cpx(x),x[cMovK]);
  const v=cx.filter(x=>!isStable(x)&&x.vol).sort((a,b)=>b.vol-a.vol),hot=v.filter(x=>x.cap_usd>1e8).sort((a,b)=>b.vol/b.cap_usd-a.vol/a.cap_usd);
  cbody.innerHTML=`${segs('cmk',[['h1','c.1h'],['change_pct','c.24h'],['d7','c.7d'],['d30','c.30d']],cMovK)}<div class="kg">
  <section class="card"><h2>${t('c.up')} <small>${t('c.top100')}</small></h2><ul class="kl">${l.filter(x=>x[cMovK]>0).slice(0,10).map(row).join('')||`<li class="muted">${t('c.none')}</li>`}</ul></section>
  <section class="card"><h2>${t('c.dn')} <small>${t('c.top100')}</small></h2><ul class="kl">${l.filter(x=>x[cMovK]<0).reverse().slice(0,10).map(row).join('')||`<li class="muted">${t('c.none')}</li>`}</ul></section>
  <section class="card"><h2>${t('c.volh')} <small>${t('c.24h')}</small></h2><ul class="kl">${v.slice(0,10).map((x,i)=>cli(x,i,capD(x.vol),x.change_pct)).join('')}</ul></section>
  <section class="card"><h2>${t('c.turn')} <small>${t('c.turn.s')}</small></h2><ul class="kl">${hot.slice(0,10).map((x,i)=>cli(x,i,t('c.turn.n',num(x.vol/x.cap_usd*100)),x.change_pct)).join('')}</ul></section></div>`;
  cmk.onclick=e=>{const b=e.target.closest('button');if(b){cMovK=b.dataset.k;coinMov()}};pack();
}
// 지도: 네모 크기 = 시총, 색 = 변동 (24시간은 ±3%, 7일은 ±10%, 30일은 ±30%에서 가장 진해요)
function coinMap(){
  cbody.innerHTML=`<section class="card"><h2>${t('c.map.h')} <small>${t('c.map.s')}</small></h2>${segs('cmpk',[['change_pct','c.24h'],['d7','c.7d'],['d30','c.30d']],cMapK)}<div id="cmap" class="map"></div></section>`;
  cmpk.onclick=e=>{const b=e.target.closest('button');if(b){cMapK=b.dataset.k;coinMap()}};
  if(!cmap.offsetParent)return;// 숨은 탭은 너비를 못 재요. 탭을 열 때 다시 그려요
  const l=cx.filter(x=>!isStable(x)).slice(0,60),W=cmap.clientWidth,H=Math.round(W<600?W*1.4:W*.56),k=W*H/sum(l,x=>x.cap_usd),div={change_pct:1,d7:10/3,d30:10}[cMapK];cmap.style.height=H+'px';
  cmap.innerHTML=squarify(l.map(x=>({x0:x,v:x.cap_usd*k})),0,0,W,H,[]).map(b=>{const c=b.x0[cMapK],[bg,fg]=heat(c==null?null:c/div);
    return `<div class="mt" data-d="${esc(b.x0.symbol)}" tabindex="0" title="${esc(cname(b.x0))} ${pct(c)}" style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;background:${bg};color:${fg}">${b.w>44&&b.h>32?`<b>${esc(b.w>90?cname(b.x0):tick(b.x0))}</b><span>${pct(c)}</span>`:''}</div>`}).join('');
}
addEventListener('resize',()=>{clearTimeout(coinMap.t);coinMap.t=setTimeout(()=>{if(cSeg==='map'&&cx.length&&location.hash==='#coin')coinMap()},200)});
// 지표: 공포·탐욕 한 달 흐름, 알트 강세, 갈래별 흐름, 1년 최고가 대비
function coinInd(){
  const btc=cx.find(x=>x.symbol==='BTC-USD'),alt=cx.filter(x=>x!==btc&&!isStable(x)&&!['XAUT','PAXG'].includes(tick(x))&&x.d30!=null).slice(0,50),win=btc?.d30==null?[]:alt.filter(x=>x.d30>btc.d30);
  const v=fng?.v||[],f=v.at(-1),W=600,H=120,avg=(l,k)=>{const o=l.filter(x=>x[k]!=null);return o.length?sum(o,x=>x.cap_usd)/sum(o,x=>x.cap_usd/(1+x[k]/100))*100-100:null};
  const cats=Object.keys(CCAT).map(c=>{const l=cx.filter(x=>inCat(x,c));return{c,n:l.length,cap:sum(l,x=>x.cap_usd),d1:avg(l,'change_pct'),d7:avg(l,'d7')}}).sort((a,b)=>b.d7-a.d7);
  const far=cx.filter(x=>!isStable(x)&&x.hi).slice(0,20);
  cbody.innerHTML=`<div class="kg">${f!=null?`<section class="card"><h2>${t('c.fng')} <small>${FNG_SRC}</small></h2><p class="fxl"><b style="color:${fngCol(f)}">${f}</b> ${fngName(f)} · ${t('c.fng.s')}</p>
  <svg class="fgl" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${t('c.fng')} ${v[0]} → ${f}"><path d="M0 ${H*.25}H${W}M0 ${H*.5}H${W}M0 ${H*.75}H${W}" stroke="var(--line)" vector-effect="non-scaling-stroke"/><polyline points="${v.map((y,i)=>`${(i/(v.length-1)*W).toFixed(1)},${(H-y/100*H).toFixed(1)}`).join(' ')}" fill="none" stroke="${fngCol(f)}" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>
  <div class="vt"><span>${t('c.fng.d30',v[0])}</span><span>${t('c.fng.d7',v.at(-8)??'-')}</span><span>${t('d.today')} <b>${f}</b></span></div></section>`:''}
  ${alt.length&&win?`<section class="card"><h2>${t('c.alt')} <small>${t('c.30d')}</small></h2><p class="fxl"><b>${t('c.alt.n',alt.length,win.length)}</b></p><div class="vb"><i style="width:${win.length/alt.length*100}%"></i><i style="flex:1"></i></div><p class="muted fn">${t(win.length/alt.length>=.75?'c.alt.hi':win.length/alt.length<=.25?'c.alt.lo':'c.alt.mid')} · BTC ${pct(btc?.d30)}</p></section>`:''}
  <section class="card"><h2>${t('c.cat')} <small>${t('c.cat.s')}</small></h2><ul class="kl ccl">${cats.map(x=>`<li data-cc="${x.c}" tabindex="0" role="button"><div class="wn"><b>${t('c.c.'+x.c)}</b><span>${t('c.n',x.n)} · ${capTxt(x.cap)}</span></div><div class="kv"><span>${t('c.24h')} ${cp(x.d1)}</span></div>${chg(x.d7)}</li>`).join('')}</ul></section>
  <section class="card"><h2>${t('c.far')} <small>${t('c.far.s')}</small></h2><ul class="kl">${far.map((x,i)=>cli(x,i,cpx(x),(x.price/x.hi-1)*100)).join('')}</ul></section></div>`;
  const go=e=>{const l=e.target.closest('[data-cc]');if(l&&(e.type==='click'||e.key==='Enter')){cCat=l.dataset.cc;cSeg='rank';cN=50;coinSeg(1);scrollTo(0,0)}};
  cbody.querySelector('.ccl').onclick=go;cbody.querySelector('.ccl').onkeydown=go;pack();
}
function coinNews(){
  const l=(chot[LANG]||[]).filter(n=>/^https:\/\//.test(n.u));
  cbody.innerHTML=l.length?`<section class="hot">${hotList(l,t('c.news.h'),s=>{const x=cx.find(c=>c.symbol===s);return x&&{logo:clogo(x),name:esc(cname(x)),c:x.change_pct}},'🪙')}</section>`:`<section class="card"><p class="muted">${t('c.news.no')}</p></section>`;
}
function coinKim(){
  const l=cx.map(x=>({x,k:ckp(x)})).filter(o=>o.k!=null&&!isStable(o.x)),st=cx.find(x=>x.symbol==='USDT-USD'),sk=st&&ckp(st),b=l.find(o=>o.x.symbol==='BTC-USD');
  cbody.innerHTML=`<section class="card"><h2>${t('c.kim.h')} <small>${t('c.kim.s')}</small></h2>${l.length?`<p class="fxl">${b?`${t('c.kim.b')} <b>${b.k>0?'+':''}${b.k.toFixed(1)}%</b>`:''}${sk!=null?` · ${t('c.kim.u',num(kimchi['USDT-USD']),(sk>0?'+':'')+sk.toFixed(1))}`:''}</p><ul class="kl">${l.slice(0,50).map(({x,k},i)=>cli(x,i,t('c.kim.n',lpk(kimchi[x.symbol]),lp(x.price)),k)).join('')}</ul><p class="muted fn">${t('c.kim.fn')}</p>`:`<p class="muted">${t('c.kim.no')}</p>`}</section>`;
}
const lpk=v=>num(v,v<10?3:v<100?1:0)+'원';
// 환산: 코인 ↔ 내 화폐 (달러는 아래 작게)
function coinConv(el,fix){
  if(!el)return;const x=()=>cx.find(c=>c.symbol===(fix||cvS))||cx[0],r=rate()||1,cur=rate()?CUR:'USD';
  if(!el.firstChild){
    el.innerHTML=`<div class="cvr">${fix?'':`<select aria-label="${t('c.coin')}">${cx.slice(0,100).map(c=>`<option value="${esc(c.symbol)}">${esc(cname(c))} (${esc(tick(c))})</option>`).join('')}</select>`}<label><input class="qa1" type="number" inputmode="decimal" min="0" step="any" value="1"><span class="tk"></span></label><b aria-hidden="true">=</b><label><input class="qa2" type="number" inputmode="decimal" min="0" step="any"><span>${cur}</span></label></div><p class="muted fn"></p>`;
    const [a,b]=el.querySelectorAll('input'),s=el.querySelector('select');
    if(s){s.value=cvS;s.onchange=()=>{cvS=s.value;coinConv(el)}}
    a.oninput=()=>coinConv(el,fix);b.oninput=()=>{a.value=+((+b.value||0)/(x().price*r)).toPrecision(8);coinConv.note(el,x(),a.value)};
  }
  const [a,b]=el.querySelectorAll('input'),v=(+a.value||0)*x().price*r;
  el.querySelector('.tk').textContent=tick(x());if(document.activeElement!==b)b.value=+v.toFixed(v<10?4:v<1000?2:0);
  coinConv.note(el,x(),a.value);
}
coinConv.note=(el,x,n)=>el.lastElementChild.innerHTML=`${num(+n||0,8)} ${esc(tick(x))} ≈ ${px((+n||0)*x.price)} · ${t('c.conv.s')}`;
// 상세 화면에 붙는 코인 정보
function coinInfo(x){
  const pos=x.hi>x.lo?Math.max(0,Math.min(100,(x.price-x.lo)/(x.hi-x.lo)*100)):null,k=ckp(x),cats=Object.keys(CCAT).filter(c=>inCat(x,c)).concat(isStable(x)?['stable']:[]);
  return `<div class="cchg">${[['h1','c.1h'],['change_pct','c.24h'],['d7','c.7d'],['d30','c.30d']].map(([f,l])=>`<div><span>${t(l)}</span>${cp(x[f])}</div>`).join('')}</div>
  <div class="dinfo">${pos!=null?`<div class="rng"><span>${t('c.52')}</span><i><i style="left:${pos}%"></i></i><div class="vt"><span>${t('c.lo')} ${lp(x.lo)||px(x.lo)}</span><span>${t('c.hi')} ${lp(x.hi)||px(x.hi)}</span></div></div>`:''}<dl>
  ${x.vol?`<div><dt>${t('c.vol')}</dt><dd>${capD(x.vol)}</dd></div><div><dt>${t('c.vm')}</dt><dd>${num(x.vol/x.cap_usd*100,1)}%</dd></div>`:''}
  ${x.sup?`<div><dt>${t('c.sup')}</dt><dd>${big(x.sup)} ${esc(tick(x))}</dd></div>`:''}
  <div><dt>${t('c.max')}</dt><dd>${x.max?`${big(x.max)} ${esc(tick(x))} <small class="muted">${t('c.maxp',num(Math.min(100,x.sup/x.max*100),1))}</small>`:t('c.nomax')}</dd></div>
  ${x.max?`<div><dt>${t('c.fdv')}</dt><dd>${capD(x.max*x.price)}</dd></div>`:''}
  ${k!=null?`<div><dt>${t('c.kim')}</dt><dd class="${k>=0?'up':'dn'}">${k>0?'+':''}${k.toFixed(1)}%</dd></div>`:''}
  ${cats.length?`<div><dt>${t('c.kind')}</dt><dd>${cats.map(c=>t('c.c.'+c)).join(' · ')}</dd></div>`:''}</dl></div>
  <div class="calc"><h3>${t('c.conv.h')}</h3><div class="cv"></div></div>`;
}
// ★ 누르기 (순위표·상세·내 목록)
document.addEventListener("click",e=>{const b=e.target.closest("[data-cs]");if(!b)return;const s=b.dataset.cs;stars.has(s)?stars.delete(s):stars.add(s);saveStars();
  if(sheet.contains(b))b.outerHTML=star(s);if(cbody.dataset.k==='rank')coinRows();drawMy()});
