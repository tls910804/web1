// 글로벌 시가총액 순위 — 화면 코드. 글자·언어별 설정은 i18n.js (I18N, CFG)
const LANGS=['ko','en','ja','zh','es','id'];
const LANG=(()=>{const q=new URLSearchParams(location.search).get('lang');if(LANGS.includes(q)){localStorage.setItem('mc-lang',q);return q}
  const s=localStorage.getItem('mc-lang');if(LANGS.includes(s))return s;
  return (navigator.languages||[navigator.language||'en']).map(x=>x.slice(0,2)).find(x=>LANGS.includes(x))||'en'})();// 처음 오면 그 사람 기기 언어로
const C=CFG[LANG],D=I18N[LANG],L=C.loc;
const t=(k,...a)=>String(D[k]??I18N.en[k]??k).replace(/\{(\d)\}/g,(_,i)=>a[i]);
// 돈 단위: 언어마다 정해 두고, 스페인어는 사는 곳(시간대)으로 유로·페소·달러를 골라요
const TZ=Intl.DateTimeFormat().resolvedOptions().timeZone||'';
const CUR=LANG!=='es'?C.cur:TZ.startsWith('Europe/')||TZ.startsWith('Atlantic/Canary')?'EUR':/^America\/(Mexico_City|Monterrey|Merida|Cancun|Chihuahua|Tijuana|Hermosillo|Mazatlan|Matamoros|Bahia_Banderas|Ojinaga)/.test(TZ)?'MXN':'USD';
const FX=CUR==='USD'?null:CUR+'=X';

const SITEN=LANG==='ko'?' | 랭쇼츠 마켓(Langshorts)':' | Langshorts MarketCap';
document.documentElement.lang=LANG;document.title=t('title')+SITEN;
document.querySelectorAll('[data-i]').forEach(e=>e.textContent=t(e.dataset.i));
document.querySelectorAll('[data-ip]').forEach(e=>{e.placeholder=t(e.dataset.ip);e.setAttribute('aria-label',t(e.dataset.ip))});
document.querySelectorAll('[data-ia]').forEach(e=>e.setAttribute('aria-label',t(e.dataset.ia)));
// 언어 고르기: 6개 언어를 국기와 함께 한 번에 보여 줘요
const LN={ko:['🇰🇷','한국어'],en:['🇺🇸','English'],ja:['🇯🇵','日本語'],zh:['🇨🇳','中文'],es:['🇪🇸','Español'],id:['🇮🇩','Bahasa Indonesia']};
const lbtn=document.getElementById('lang'),lbox=document.getElementById('langs');
lbtn.innerHTML=`<span class="fl" aria-hidden="true">${LN[LANG][0]}</span>${LN[LANG][1]}<svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
lbox.innerHTML=LANGS.map(k=>`<a href="?lang=${k}" hreflang="${k}" lang="${k}"${k===LANG?' aria-current="true"':''}><span class="fl" aria-hidden="true">${LN[k][0]}</span>${LN[k][1]}</a>`).join('');
lbox.onclick=e=>{const a=e.target.closest('a');if(a){e.preventDefault();localStorage.setItem('mc-lang',a.hreflang);const u=new URLSearchParams(location.search);u.set('lang',a.hreflang);location.href=location.pathname+'?'+u+location.hash}};
const lshow=on=>{lbox.hidden=!on;lbtn.setAttribute('aria-expanded',on)};
lbtn.onclick=e=>{e.stopPropagation();lshow(lbox.hidden)};
document.addEventListener('click',e=>{if(!e.target.closest('.lp'))lshow(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')lshow(false)});

let rows=[],page=0;const SIZE=100;
const fmt=v=>v>=1e12?'$'+(v/1e12).toFixed(2)+' T':'$'+(v/1e9).toFixed(1)+' B';
const num=(v,d=0)=>v.toLocaleString(L,{maximumFractionDigits:d});
// 국가: Yahoo의 영어 이름 → 두 글자 코드 → 국기 + 내 언어 이름
const en=new Intl.DisplayNames('en',{type:'region',fallback:'none'}),DN=new Intl.DisplayNames(LANG,{type:'region'});
const CODE={'Hong Kong':'HK','Macau':'MO','Turkey':'TR','Czech Republic':'CZ'};
const A='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
// 옛 코드(동독 DD, 북베트남 VD 등)가 지금 나라 이름으로 나와서 빼요
const OLD=new Set(['AN','BU','CS','DD','DY','FX','HV','NH','RH','SU','TP','UK','VD','YD','YU','ZR']);
for(const x of A)for(const y of A){const n=en.of(x+y);if(n&&!CODE[n]&&!OLD.has(x+y))CODE[n]=x+y}
const flag=c=>String.fromCodePoint(...[...c].map(x=>127397+x.charCodeAt(0)));
const nat=n=>{const c=CODE[n];return c?flag(c)+' '+DN.of(c):n||'-'};
const spark=v=>v?`<svg class="sp" width="100" height="30" viewBox="-1 -2 101 104" preserveAspectRatio="none" aria-label="${t('sp',t(v.at(-1)>=v[0]?'rise':'fall'))}" role="img"><polyline fill="none" stroke="${v.at(-1)>=v[0]?'#e0352b':'#0070d9'}" stroke-width="1.5" vector-effect="non-scaling-stroke" points="${v.map((y,i)=>(i*99/(v.length-1)).toFixed(1)+','+(99-y)).join(' ')}"/></svg>`:'-';
const STAR='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3.2l2.6 5.5 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.4l6-.7z"/></svg>',STARO='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M12 3.2l2.6 5.5 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.4l6-.7z"/></svg>';
let hot_={},cx=[],etf=[],etk=[];const XA=s=>cx.find(x=>x.symbol===s)||etf.find(x=>x.symbol===s)||etk.find(x=>x.symbol===s)||FXP(s);
let wbase=null,base=null,rk={},by={},onlyFav=false,theme='',krw=0,markets=[];
const stars=new Set(JSON.parse(localStorage.getItem('mc-stars')||'[]'));
// ★ 저장: 이 기기 + 로그인했으면 계정에도 (auth.js)
const saveStars=()=>{localStorage.setItem('mc-stars',JSON.stringify([...stars]));window.MCAuth?.save(stars)};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const short=n=>esc(n.replace(/,?\s+(Inc\.?|Incorporated|Corporation|Corp\.?|Company|Co\.,? Ltd\.?|Ltd\.?|Limited|PLC|plc|N\.V\.|S\.A\.|AG|SE|PBC|Holdings?)$/,'').replace(/,?\s+(Inc\.?|Corp\.?|Co\.?|Ltd\.?)$/,''));
const NAMES={...COMMON_NAMES,...C.names};
const nm=r=>NAMES[r.symbol]?esc(NAMES[r.symbol]):short(r.name);
const logo=r=>`<span class="logo" aria-hidden="true">${esc(r.name[0])}<img src="https://financialmodelingprep.com/image-stock/${encodeURIComponent(r.symbol)}.png" alt="" loading="lazy" onerror="this.remove()"></span>`;
const R=n=>t('r',num(n)),WR=n=>t('wr',num(n));
// 어제(미국장 마감 뒤) 순위 대비 ▲▼
const move=(s,blk)=>{const k=blk?'rk ':'';if(!base)return'';const o=base[s],n=rk[s];if(!o)return n<=1000?` <span class="${k}up" title="${t('newin')}">new</span>`:'';const d=o-n;return d?` <span class="${k}${d>0?'up':'dn'}" title="${t('yday',R(o))}">${d>0?'▲':'▼'}${Math.abs(d)}</span>`:''};
const pct=c=>c==null?'-':(c>0?'+':'')+c.toFixed(2)+'%';
const chg=c=>`<span class="chg ${c>=0?'up':'dn'}">${pct(c)}</span>`;
// 내 돈 단위로 보기 (환율만 곱함)
const rate=()=>!FX?1:FX==='KRW=X'&&krw?krw:markets.find(m=>m.symbol===FX)?.price||0;
const koM=v=>v>=1e12?num(v/1e12,v<1e13?1:0)+'조 원':v>=1e8?num(v/1e8,v<1e10?2:0)+'억 원':v>=1e4?num(Math.round(v/1e4))+'만 원':num(Math.round(v))+'원';
const money=v=>LANG==='ko'&&CUR==='KRW'?koM(v):new Intl.NumberFormat(L,v>=1e6?{style:'currency',currency:CUR,notation:'compact',maximumSignificantDigits:4}:{style:'currency',currency:CUR,maximumFractionDigits:0}).format(v);
const lp=usd=>{const r=rate();if(!FX||!r||usd==null)return'';const v=usd*r;
  if(v&&Math.abs(v)<.1){const o={maximumSignificantDigits:2};return LANG==='ko'&&CUR==='KRW'?new Intl.NumberFormat(L,o).format(v)+'원':new Intl.NumberFormat(L,{style:'currency',currency:CUR,...o}).format(v)}
  return LANG==='ko'&&CUR==='KRW'?num(v,v<10?2:0)+'원':new Intl.NumberFormat(L,{style:'currency',currency:CUR,maximumFractionDigits:v<10?2:0}).format(v)};
// 내 화폐를 크게, 달러를 작게
const sw=(usd,usdStr)=>{const s=lp(usd);return s?`${s} <small class="lc">${usdStr}</small>`:usdStr};
// 보는 사람 나라 돈으로 거래되면 코드(KRW) 대신 원·¥·€로
const own=r=>FX&&r.currency===CUR?(LANG==='ko'?num(r.price,2)+'원':new Intl.NumberFormat(L,{style:'currency',currency:CUR,minimumFractionDigits:0,maximumFractionDigits:2}).format(r.price)):`${r.price?.toLocaleString(L)} ${r.currency}`;
const capD=usd=>rate()&&FX?`${capTxt(usd)} <small class="lc">${fmt(usd)}</small>`:capTxt(usd);
const capTxt=usd=>{const r=rate();return r?money(usd*r):fmt(usd)};
const usdTxt=v=>LANG==='ko'?(v>=1e12?v/1e12+'조 달러':num(v/1e8)+'억 달러'):new Intl.NumberFormat(L,{style:'currency',currency:'USD',notation:'compact'}).format(v);
const plain=h=>{const x=document.createElement('textarea');x.innerHTML=h;return x.value};
const ARROW='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9m-3-3.5L12.5 8 9 11.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// 1. 오늘의 순위 전쟁
// 세계 순위 맨 위: 내 언어 현지 기사 3개 (자동 갱신이 골라 둬요). GDELT 출처 링크는 사용 조건이라 지우면 안 돼요
const hotList=(l,h,of,ic)=>`<h2>🔥 ${h} <a href="https://www.gdeltproject.org/" target="_blank" rel="noopener nofollow">GDELT</a></h2><ul>${l.map(n=>{const o=of(n.s);return `<li><a href="${esc(n.u)}" target="_blank" rel="noopener nofollow">${o?o.logo:`<span class="logo" aria-hidden="true">${ic}</span>`}<div><b>${esc(n.t)}</b><span>${o?`${o.name} <i class="${o.c>=0?'up':'dn'}">${pct(o.c)}</i> · `:''}${esc(n.p)} · ${since(n.at)}</span></div></a></li>`}).join('')}</ul>`;
function drawHot(){
  const el=document.getElementById('hot'),l=(hot_[LANG]||[]).filter(n=>/^https:\/\//.test(n.u));el.hidden=!l.length;
  el.innerHTML=hotList(l,t('hot.h'),s=>{const r=by[s];return r&&{logo:logo(r),name:nm(r),c:r.change_pct}},'📈');
}
function drawWar(){drawHot();
  const mv=[],race=[];
  const row=(r,from,to,pill,cls,note)=>`<li class="wm" data-d="${r.symbol}" tabindex="0">${logo(r)}<div class="wn"><b>${nm(r)}</b>${note?`<span>${note}</span>`:''}</div><div class="wr"><s>${from}</s>${ARROW}<b>${to}</b></div><span class="pill ${cls}">${pill}</span></li>`;
  if(base){
    rows.slice(0,50).map((r,i)=>({r,n:i+1,o:base[r.symbol]})).filter(x=>x.o>x.n).sort((x,y)=>(y.o-y.n)-(x.o-x.n)||x.n-y.n).slice(0,4).forEach(({r,n,o})=>{
      const passed=rows.slice(n,o).filter(x=>base[x.symbol]<o).map(x=>nm(x));
      mv.push(row(r,R(o),R(n),'▲'+(o-n),'up',passed.length?t('passed',passed.slice(0,2).join(', ')+(passed.length>2?t('andmore',passed.length-2):'')):''))});
    rows.slice(0,100).forEach((r,i)=>{const o=base[r.symbol];if(!o||o>100)mv.push(row(r,o?R(o):t('out'),R(i+1),t('in100'),'in',t('in100.n')))});
    Object.entries(base).filter(([s,o])=>o<=100&&(rk[s]||1e9)>100).forEach(([s,o])=>by[s]&&mv.push(row(by[s],R(o),R(rk[s]),t('out100'),'out',t('out100.n'))));
  }
  for(let i=0;i<29&&race.length<4;i++){const A=rows[i],B=rows[i+1],g=A.cap_usd/B.cap_usd-1;if(g>=.01)continue;
    const w=Math.round(g/.01*40);// 차이가 작을수록 두 막대가 가운데서 맞닿아요
    race.push(`<li class="wc"><div class="cs">${logo(A)}<div><small>${R(i+1)}</small><b>${nm(A)}</b></div></div><div class="cg"><span>${(g*100).toFixed(2)}%</span><i style="--w:${w}%"></i></div><div class="cs r"><div><small>${R(i+2)}</small><b>${nm(B)}</b></div>${logo(B)}</div></li>`)}
  war.innerHTML=`<h2>${t('war.h')} <button id="shw" class="shw">${t('share')}</button></h2>`
    +(mv.length?`<h3>${t('war.moved')} <span>${t('war.vs')}</span></h3><ul>${mv.join('')}</ul>`:`<p class="muted">${t(base?'war.same':'war.wait')}</p>`)
    +(race.length?`<h3>${t('war.race')} <span>${t('war.race.s')}</span></h3><ul>${race.join('')}</ul>`:'');
}

// 3. 관심 회사 + 지난번 본 뒤 바뀐 것 (이 브라우저에만 저장)
let seen=null;
function drawMine(){
  if(!seen){seen=JSON.parse(localStorage.getItem('mc-seen')||'null');
    // 3시간 넘게 지난 기록만 새로 바꿔요 (5분마다 새로고침해도 비교 기준이 그대로)
    if(!seen||Date.now()-seen.t>3*36e5)localStorage.setItem('mc-seen',JSON.stringify({t:Date.now(),r:Object.fromEntries(rows.slice(0,100).map((r,i)=>[r.symbol,i+1]).concat([...stars].filter(s=>rk[s]).map(s=>[s,rk[s]])))}));
    seen=seen||{t:0,r:{}}}
  const ch=Object.entries(seen.r).filter(([s,o])=>rk[s]&&rk[s]!==o&&(stars.has(s)||o<=20)).sort((x,y)=>stars.has(y[0])-stars.has(x[0])||x[1]-y[1]).slice(0,6)
    .map(([s,o])=>`${stars.has(s)?`<span class="tag pass">${t('tag.fav')}</span>`:''}<span><b>${nm(by[s])}</b> ${R(o)} → ${R(rk[s])}</span>`);
  const myS=[...stars].filter(s=>by[s]).sort((x,y)=>rk[x]-rk[y]);
  const my=myS.map(s=>{const r=by[s];return `${logo(r)} <b>${nm(r)}</b> ${R(rk[s])}${move(s)} · <span class="${r.change_pct>=0?'up':'dn'}">${pct(r.change_pct)}</span>`});
  mine.hidden=!my.length&&!ch.length;
  mine.innerHTML=(my.length?`<h2>${t('mine.h')}</h2><ul>${my.map((x,i)=>`<li class="co" data-d="${myS[i]}" tabindex="0">${x}</li>`).join('')}</ul>`:`<p class="muted" style="margin:0">${t('mine.empty')}</p>`)
    +(ch.length?`<h2 style="margin-top:18px">${t('mine.since',new Date(seen.t).toLocaleString(L,{month:'numeric',day:'numeric',hour:'numeric'}))}</h2><ul>${ch.map(x=>`<li>${x}</li>`).join('')}</ul>`:'');
}

// 4. 내 나라 탭 (언어마다 다른 나라·인기 종목·라이벌)
const MKT={KS:'KR',KQ:'KR',T:'JP',TW:'TW',TWO:'TW',SS:'CN',SZ:'CN',HK:'HK',L:'GB',PA:'FR',DE:'DE',F:'DE',NS:'IN',BO:'IN',SR:'SA',TO:'CA',V:'CA',AX:'AU',SW:'CH',AS:'NL',MI:'IT',MC:'ES',ST:'SE',CO:'DK',OL:'NO',HE:'FI',BR:'BE',SA:'BR',MX:'MX',JK:'ID',BK:'TH',KL:'MY',SI:'SG',TA:'IL',JO:'ZA',IS:'TR',QA:'QA',AE:'AE',SN:'CL',WA:'PL',VI:'AT',LS:'PT',IR:'IE',NZ:'NZ'};
const mkt=s=>{const m=s.match(/\.([A-Z]+)$/);return m?MKT[m[1]]||null:'US'};
const isHome=r=>C.home.includes(mkt(r.symbol));
// 우리나라 회사 순위: 30개부터 50개씩 끝까지. 시장·종류로 나누고, 순서를 바꾸고, 이름으로 찾아요
let hSeg='all',hN=30,hCat='',hSort='cap',hQ='';
const HIX={ko:['^KS11','^KQ11'],en:['^GSPC','^IXIC'],ja:['^N225'],zh:['000001.SS','^HSI'],es:['^IBEX','^MXX'],id:['^JKSE']}[LANG]||[];
// 배당은 실제로 준 돈을 확인한 회사(dp)만 줄 세워요. 확인 전 숫자는 크게 틀릴 수 있어요
const HSORT={cap:r=>r.cap_usd,up:r=>r.change_pct,dn:r=>r.change_pct==null?null:-r.change_pct,y1:r=>r.y1,div:r=>r.dp&&r.div||null};
const hCats=l=>LANG==='ko'?Object.keys(KR_CAT).map(k=>[k,k]):Object.entries(l.reduce((o,r)=>(r.sector&&(o[r.sector]=(o[r.sector]||0)+1),o),{})).filter(x=>x[1]>2).sort((x,y)=>y[1]-x[1]).map(([k])=>[k,SEC(k)]);
const hIn=(r,k)=>LANG==='ko'?KR_CAT[k].has(r.symbol.slice(0,6)):r.sector===k;
// 많이 오른·내린·배당 순은 큰 회사 500곳 안에서만. 회사가 수천 곳인 나라는 이름 모를 작은 회사가 맨 위를 채워서요
const HTOP=500;
function hRows(home){
  const v=HSORT[hSort],l=(hSort==='cap'?home:home.slice(0,HTOP)).filter(r=>(hSeg==='all'||r.symbol.endsWith('.'+hSeg))&&(!hCat||hIn(r,hCat))&&v(r)!=null);
  if(hSort!=='cap')l.sort((a,b)=>v(b)-v(a));
  const s=hQ.trim().toLowerCase();
  return l.map((r,i)=>[r,i+1]).filter(([r])=>!s||(r.name+' '+r.symbol+' '+(NAMES[r.symbol]||'')).toLowerCase().includes(s));
}
function drawHome(){
  const home=rows.filter(isHome),l=hRows(home);krt.hidden=hSort==='cap'||home.length<=HTOP;
  const sub=r=>hSort==='y1'?`<span class="${r.y1>=0?'up':'dn'}">${t('hm.y1',(r.y1>0?'+':'')+num(Math.round(r.y1))+'%')}</span>`:hSort==='div'?`<span>${t('hm.div',num(r.div,1)+'%')}</span>`:`<span>${r.price!=null?own(r):'-'} <em class="${r.change_pct>=0?'up':'dn'}">${pct(r.change_pct)}</em></span>`;
  krl.innerHTML=l.slice(0,hN).map(([r,n])=>`<li data-d="${r.symbol}" tabindex="0"><span class="n">${n}</span>${logo(r)}<div class="wn"><b>${nm(r)}</b><span>${WR(rk[r.symbol])}${move(r.symbol)}</span></div><span class="ks">${spark(r.spark)}</span><div class="hv"><b>${capTxt(r.cap_usd)}</b>${sub(r)}</div></li>`).join('')||`<li class="muted">${t('hm.none')}</li>`;
  krm.hidden=l.length<=30;krm.textContent=hN<l.length?`${t('more+50')} (${num(hN)}/${num(l.length)})`:t('fold');
  krm.onclick=()=>{const f=hN>=l.length;hN=f?30:hN+50;drawHome();if(f)krl.closest('.card').scrollIntoView({block:'start'})};
  kr_.querySelectorAll('[data-ks]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.ks===hSeg));
  kr_.querySelectorAll('[data-kc]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.kc===hCat));
}
// 요즘 뜨는 주식: 큰 회사 500곳 안에서 많이 오른 순 30개. up=[1주, 1달] 오른 정도
let kView='',hotIn='',hotBy='w';
const HOTV={w:r=>r.up?.[0],m:r=>r.up?.[1],d:r=>r.change_pct};
const kTabs=()=>rows.some(r=>r.up)?`<div class="seg cseg" role="group">${[['',t('hot.mk')],['hot',t('hot.t')]].map(([k,n])=>`<button data-kv="${k}" aria-pressed="${k===kView}">${n}</button>`).join('')}</div>`:'';
function drawHot(){
  const v=HOTV[hotBy],l=rows.filter(r=>hotIn?mkt(r.symbol)==='US':isHome(r)).slice(0,HTOP).filter(r=>v(r)>0).sort((a,b)=>v(b)-v(a)).slice(0,30);
  const seg=(at,on,o)=>`<div class="seg" role="group">${o.map(([k,n])=>`<button data-${at}="${k}" aria-pressed="${k===on}">${n}</button>`).join('')}</div>`;
  kr_.innerHTML=kTabs()+`<section class="card"><h2>${t('hot.t')} <small>${t('mov.s')}</small></h2><div class="hotf">${C.home[0]==='US'?'':seg('hi',hotIn,[['',C.home.map(c=>DN.of(c)).join('·')],['US',DN.of('US')]])}${seg('hb',hotBy,['w','m','d'].map(k=>[k,t('hot.'+k)]))}</div>
  <ul class="kl kk">${l.map((r,i)=>`<li data-d="${esc(r.symbol)}" tabindex="0"><span class="n">${i+1}</span>${logo(r)}<div class="wn"><b>${nm(r)}</b><span>${r.price!=null?own(r):'-'}</span></div><span class="ks">${spark(r.spark)}</span><div class="hv"><b class="up">+${num(v(r),1)}%</b><span>${capTxt(r.cap_usd)}</span></div></li>`).join('')||`<li class="muted">${t('hm.none')}</li>`}</ul></section>`;
  kr_.querySelectorAll('[data-hi]').forEach(b=>b.onclick=()=>{hotIn=b.dataset.hi;drawHot()});
  kr_.querySelectorAll('[data-hb]').forEach(b=>b.onclick=()=>{hotBy=b.dataset.hb;drawHot()});
  kvOn();
}
const kvOn=()=>kr_.querySelectorAll('[data-kv]').forEach(b=>b.onclick=()=>{kView=b.dataset.kv;drawKr()});
function drawKr(){
  if(!rows.length)return;
  if(kView&&rows.some(r=>r.up))return drawHot();
  const fav=C.fav.filter(s=>by[s]).map(s=>by[s]).sort((a,b)=>(b.change_pct||0)-(a.change_pct||0));
  const home=rows.filter(isHome);
  const up=home.filter(r=>r.change_pct>0).length,dn=home.filter(r=>r.change_pct<0).length,ix=HIX.map(s=>markets.find(m=>m.symbol===s)).filter(Boolean);
  const cats=hCats(home),foc=document.activeElement?.id==='krq',cl=kr_.querySelector('.chips')?.scrollLeft||0,rl=kr_.querySelector('.rv')?.scrollLeft||0;
  const item=r=>`<li data-d="${r.symbol}" tabindex="0">${logo(r)}<div class="wn"><b>${nm(r)}</b><span>${r.price!=null?`<b class="kp">${r.currency==='USD'?sw(r.price,r.price.toLocaleString(L)+' USD'):own(r)}</b> · `:''}${WR(rk[r.symbol])}${move(r.symbol)} · ${capD(r.cap_usd)}</span></div>${chg(r.change_pct)}</li>`;
  const top100=home.filter(r=>rk[r.symbol]<=100).length,sum=home.reduce((a,r)=>a+r.cap_usd,0);
  // 상장 시장으로 묶은 나라별 합계
  const tot={};rows.forEach(r=>{const c=mkt(r.symbol);if(c)tot[c]=(tot[c]||0)+r.cap_usd});
  const ctry=Object.entries(tot).sort((a,b)=>b[1]-a[1]),hr=ctry.findIndex(x=>x[0]===C.home[0])+1;
  const show=ctry.slice(0,10);if(hr>10)show.push(ctry[hr-1]);const max=ctry[0][1];
  const vs=(a,b,la,lb)=>{const w=a.cap_usd/(a.cap_usd+b.cap_usd)*100,na=la||nm(a),nb=lb||nm(b),big=a.cap_usd>=b.cap_usd;
    return `<li><div class="vn">${logo(a)}<b>${na}</b><b>${nb}</b>${logo(b)}</div><div class="vb" role="img" aria-label="${t('vs.big',big?na:nb,(Math.max(a.cap_usd,b.cap_usd)/Math.min(a.cap_usd,b.cap_usd)).toFixed(2))}"><i style="width:${w}%"></i><i style="flex:1"></i></div><div class="vt"><span>${capTxt(a.cap_usd)}</span><span>${capTxt(b.cap_usd)}</span></div></li>`};
  const rivals=C.rival.filter(([a,b])=>by[a]&&by[b]).map(([a,b])=>vs(by[a],by[b]));
  if(C.home[0]!=='US'&&by.AAPL)rivals.push(vs({symbol:'_H',name:DN.of(C.home[0]),cap_usd:sum},by.AAPL,t('vs.total',DN.of(C.home[0]),num(home.length)),t('vs.apple')));
  const r=rate();
  kr_.innerHTML=kTabs()+`<div class="kg">
  <section class="card wide thin" aria-label="${t('hm.mk',C.home.map(c=>DN.of(c)).join('·'))}">
    <div class="hx">${ix.map(m=>`<div data-d="${esc(m.symbol)}" tabindex="0" role="button">${esc(MN(m.symbol)[0])} <b>${num(m.price,2)}</b> <em class="${m.change_pct>=0?'up':'dn'}">${pct(m.change_pct)}</em></div>`).join('')}</div>
    <div class="ht"><span class="up">${t('hm.up',num(up))}</span><div class="hb" aria-hidden="true"><i style="flex:${up}"></i><i style="flex:${home.length-up-dn}"></i><i style="flex:${dn}"></i></div><span class="dn">${t('hm.dn',num(dn))}</span></div></section>
  <section class="card wide thin"><h2>${t('h.rival')}</h2><ul class="rv">${rivals.join('')}</ul></section>
  <section class="card wide"><h2>${t('h.list')} <small>${t('h.list.s',top100)}</small></h2>
    <div class="hf"><input id="krq" type="search" value="${esc(hQ)}" placeholder="${t('hm.q')}" aria-label="${t('hm.q')}"><select id="krs" aria-label="${t('hm.sort')}">${Object.keys(HSORT).filter(k=>k==='cap'||home.filter(r=>HSORT[k](r)!=null).length>9).map(k=>`<option value="${k}"${k===hSort?' selected':''}>${t('hm.s.'+k)}</option>`).join('')}</select></div>
    ${C.seg?`<div class="seg" role="group" aria-label="${t('h.list')}">${['all',...C.seg].map(k=>`<button data-ks="${k}">${t('seg.'+k)}</button>`).join('')}</div>`:''}
    ${cats.length?`<div class="chips" role="group" aria-label="${t('hm.cat')}">${[['',t('th.t.all')],...cats].map(([k,n])=>`<button data-kc="${esc(k)}">${esc(n)}</button>`).join('')}</div>`:''}
    <p class="fn" id="krt" hidden>${t('mov.s')}</p><ul class="kl kk" id="krl"></ul><button class="more" id="krm" hidden></button></section>
  <section class="card"><h2>${t('h.ctry')} <small>${t('h.ctry.s',DN.of(C.home[0]),hr)}</small></h2>
    <ul class="cb">${show.map(([c,v])=>`<li class="${C.home.includes(c)?'me':''}"><span class="n">${ctry.findIndex(x=>x[0]===c)+1}</span><span>${flag(c)} ${DN.of(c)}</span><span class="v">${capD(v)}</span><span class="bar" style="width:${Math.max(1,v/max*100)}%"></span></li>`).join('')}</ul></section>
  <section class="card"><h2>${t('h.fav')} <small>${t('h.fav.s')}</small></h2>
    ${FX&&r?`<p class="fxl">${t('fxl',num(r,r<10?3:1),CUR)}</p>`:''}
    <ul class="kl">${fav.map(item).join('')}</ul></section>
  </div>`;
  drawHome();pack();kvOn();
  kr_.querySelector('.rv').scrollLeft=rl;
  if(foc)krq.focus({preventScroll:true});if(kr_.querySelector('.chips'))kr_.querySelector('.chips').scrollLeft=cl;
  krq.oninput=()=>{hQ=krq.value;hN=30;drawHome()};
  krs.onchange=()=>{hSort=krs.value;hN=30;drawHome()};
  kr_.querySelectorAll('[data-ks]').forEach(b=>b.onclick=()=>{hSeg=b.dataset.ks;hN=30;drawHome()});
  kr_.querySelectorAll('[data-kc]').forEach(b=>b.onclick=()=>{hCat=b.dataset.kc===hCat?'':b.dataset.kc;hN=30;drawHome();const c=b.parentNode;c.scrollTo({left:b.offsetLeft-c.offsetLeft-(c.clientWidth-b.offsetWidth)/2,behavior:'smooth'})});
}
const kr_=document.getElementById('kr');
// 카드 판(.kg): 넓은 화면에선 카드를 높이에 맞춰 왼쪽·오른쪽 줄에 나눠 담고, 짧은 줄 마지막 카드를 늘려 빈 공간을 없애요
function pack(){
  document.querySelectorAll('.kg').forEach(g=>{
    if(!g.offsetParent)return;  // 숨은 탭은 높이를 못 재서, 탭을 열 때 다시 해요
    const cards=[...g.querySelectorAll(':scope>.card:not(.wide),:scope>.col>.card')];
    if(cards.some(c=>c.dataset.o==null))cards.forEach((c,i)=>c.dataset.o=i);else cards.sort((a,b)=>a.dataset.o-b.dataset.o);
    cards.forEach(c=>g.appendChild(c));g.querySelectorAll(':scope>.col').forEach(x=>x.remove());
    if(innerWidth<=820)return;
    // 카드 순서는 지키면서 두 줄 높이 차이가 가장 작은 나눔을 골라요 (카드가 몇 개뿐이라 다 해 봐요)
    const h=cards.map(c=>c.offsetHeight+16),cols=[0,1].map(()=>Object.assign(document.createElement('div'),{className:'col'}));
    let best=0,bd=1e9;
    for(let m=0;m<1<<cards.length;m++){if(m&1)continue;let d=0;h.forEach((x,i)=>d+=m>>i&1?-x:x);if(Math.abs(d)<bd){bd=Math.abs(d);best=m}}
    cards.forEach((c,i)=>cols[best>>i&1].appendChild(c));
    g.append(...cols);
  });
}
addEventListener('resize',()=>{clearTimeout(pack.t);pack.t=setTimeout(pack,200)});
// 고른 탭이 화면 밖에 있으면 가운데로
const tabView=()=>{const a=document.querySelector('.tabs [aria-selected=true]'),n=a.parentNode;n.scrollLeft=a.offsetLeft-(n.clientWidth-a.offsetWidth)/2};addEventListener('resize',tabView);
function tab(){const h=location.hash.slice(1),cur=h==='adm'&&!document.getElementById('vis').hidden?h:['today','kr','mk','coin','etf','cmd','fx','lab','my'].includes(h)?h:'world';for(const x of ['adm','world','today','kr','mk','coin','etf','cmd','fx','lab','my']){document.getElementById(x).hidden=x!==cur;document.getElementById('t-'+x).setAttribute('aria-selected',x===cur)}tabView();if(cur==='today'&&rows.length)drawMap();if(cur==='coin'&&cx.length)coinSeg();pack()}
// 탭이 더 있는 쪽 화살표만 보이고, 누르면 한 화면쯤 넘어가요
const tnav=document.querySelector('.navrow .tabs'),tgo=[...document.querySelectorAll('.tgo')];
const tArrow=()=>{const x=tnav.scrollLeft,m=tnav.scrollWidth-tnav.clientWidth;tgo[0].hidden=x<4;tgo[1].hidden=x>m-4};
tgo.forEach((b,i)=>b.onclick=()=>tnav.scrollBy({left:(i?1:-1)*tnav.clientWidth*.7,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'}));
tnav.addEventListener('scroll',tArrow,{passive:true});new ResizeObserver(tArrow).observe(tnav);
// 옆으로 넘기는 줄을 마우스로 끌기. 내 주식 카드 안(그림자 DOM)도 되게 composedPath로 찾아요
{let d=null,skip=false;
const row=e=>e.composedPath().find(n=>n.matches?.('.tabs,.chips,.rv,.cseg,.mso,.cst,.pks')&&n.scrollWidth>n.clientWidth+1);
addEventListener('pointerdown',e=>{skip=false;const n=e.pointerType==='mouse'&&e.button===0&&!e.composedPath()[0].matches?.('input,select,textarea')&&row(e);d=n?{n,x:e.clientX,s:n.scrollLeft}:null});
addEventListener('pointermove',e=>{if(!d)return;if(!(e.buttons&1)){d.n.classList.remove('drag');d=null;return}const x=e.clientX-d.x;if(!skip&&Math.abs(x)<6)return;skip=true;d.n.classList.add('drag');d.n.scrollLeft=d.s-x});
addEventListener('pointerup',()=>{if(d){d.n.classList.remove('drag');d=null}if(skip)setTimeout(()=>skip=false)});
addEventListener('dragstart',e=>{if(d)e.preventDefault()});
addEventListener('click',e=>{if(skip){skip=false;e.preventDefault();e.stopPropagation()}},true);}
addEventListener('hashchange',tab);tab();

// 5. 세계 시장 탭: 금·코인·지수·원자재·환율·금리
const MN=s=>(D.mn?.[s]||I18N.en.mn[s]||[s,'']);
const AB={'GC=F':['Au','#f5c542','#5c4300'],'SI=F':['Ag','#d9dde3','#3b4048'],'BTC-USD':['₿','#f7931a','#fff'],'ETH-USD':['Ξ','#627eea','#fff']};
const badge=s=>{const b=AB[s],f=FXP(s);return f?fxflag(f.a):b?`<span class="logo" aria-hidden="true" style="background:${b[1]};color:${b[2]};font-size:15px">${b[0]}</span>`:`<span class="logo" aria-hidden="true">${esc(MN(s)[0][0])}</span>`};
const mval=m=>{const p=m.price,s=m.symbol;if(p==null)return'-';if(m.a)return fxval(m);if(m.currency)return own(m);
  if(s===FX)return LANG==='ko'?num(p,1)+'원':new Intl.NumberFormat(L,{style:'currency',currency:CUR,maximumFractionDigits:p<10?3:1}).format(p);
  if(m.cur==='EUR'){const e='€'+num(p,2);return CUR==='EUR'||!fxd.EUR?e:sw(p/fxd.EUR.p,e)}
  if(s==='^TNX')return p.toFixed(2)+'%';
  if(s==='^VIX'||s==='DX-Y.NYB')return p.toFixed(1);
  if(s[0]==='^'||s==='000001.SS')return num(p);
  return s.endsWith('=X')?px(p):sw(p,px(p))};
const px=p=>'$'+(p>=100?num(p):p>=1?num(p,2):+p.toPrecision(3));  // 코인은 0.00001달러도 있어요
// 내 돈으로 본 값: 금은 한 돈(한국)·1그램(일·중·인니)·1온스, 코인은 환율만 곱한 값
const mkr=m=>{const r=rate(),s=m.symbol;if(!m.price||!r||!FX)return'';
  if(s==='GC=F')return C.gold==='don'?t('gold.don',money(m.price/31.1035*3.75*r)):C.gold==='g'?t('gold.g',money(m.price/31.1035*r)):t('gold.oz',money(m.price*r));
  if(s==='BTC-USD'||s==='ETH-USD'){const k=kp(s);return t('approx',money(m.price*r))+(k==null?'':` · ${t('kimchi.l',money(kimchi[s]),(k>0?'+':'')+k.toFixed(1))}`)}return''};
const mrow=m=>`<li data-d="${m.symbol}" tabindex="0">${badge(m.symbol)}<div class="wn"><b>${MN(m.symbol)[0]}</b><span>${mkr(m)||MN(m.symbol)[1]}</span></div><div class="kv"><b>${mval(m)}</b><span>${t('d30',m.chg30==null?'-':(m.chg30>0?'+':'')+m.chg30+'%')}</span></div>${spark(m.spark)}${chg(m.change_pct)}</li>`;
function drawMk(){
  const box=document.getElementById('mk');
  if(!markets.length){box.innerHTML=`<section class="card"><p class="muted" style="margin:0">${t('mk.empty')}</p></section>`;return}
  const M=Object.fromEntries(markets.map(m=>[m.symbol,m]));
  const all=rows.slice(0,40).map(r=>({s:r.symbol,cap:r.cap_usd,name:nm(r),r})).concat(markets.filter(m=>m.cap_usd).map(m=>({s:m.symbol,cap:m.cap_usd,name:MN(m.symbol)[0],a:1}))).sort((a,b)=>b.cap-a.cap);
  const pos=s=>all.findIndex(x=>x.s===s)+1,ins=[],g=M['GC=F'],b=M['BTC-USD'];
  if(g?.cap_usd)ins.push([t('tag.gold'),t('ins.gold',capD(g.cap_usd),pos('GC=F'),nm(rows[0]),(g.cap_usd/rows[0].cap_usd).toFixed(1))]);
  if(b?.cap_usd){const i=pos('BTC-USD');ins.push([t('tag.coin'),t('ins.btc',i,all[i-2]?.name||'-',all[i]?.name||'-')])}
  const idx=[...new Set(['^GSPC','^IXIC',...C.idx])].filter(s=>M[s]);
  if(idx.length)ins.push([t('tag.today'),idx.map(s=>`${MN(s)[0]} <b class="${M[s].change_pct>=0?'up':'dn'}">${pct(M[s].change_pct)}</b>`).join(', ')]);
  const c30=markets.filter(m=>m.chg30!=null&&!m.symbol.endsWith('=X')&&!['^VIX','^TNX','DX-Y.NYB'].includes(m.symbol)).sort((a,b)=>b.chg30-a.chg30);
  if(c30.length>1){const hi=c30[0],lo=c30.at(-1);ins.push([t('tag.30d'),t('ins.30d',MN(hi.symbol)[0],'+'+hi.chg30+'%',MN(lo.symbol)[0],lo.chg30+'%')])}
  const v=M['^VIX'];if(v?.price){const p=v.price;ins.push([t('tag.vix'),t('ins.vix',p.toFixed(1),t('vix.'+(p<15?0:p<=25?1:p<=35?2:3)))])}
  const k=FX&&M[FX];if(k?.price&&k.chg30!=null){const d=k.price-k.price/(1+k.chg30/100);ins.push([t('tag.fx'),t('ins.fx',mval(k),num(Math.abs(d),k.price<10?3:1),t(d>=0?'fx.up':'fx.dn'))])}
  const kb=kp('BTC-USD');if(kb!=null)ins.push([t('tag.kimchi'),t('ins.kimchi',(kb>0?'+':'')+kb.toFixed(1),t(kb>=0?'kimchi.hi':'kimchi.lo'))]);
  const tn=M['^TNX'];if(tn?.price)ins.push([t('tag.rate'),t('ins.rate',tn.price.toFixed(2))]);
  const list=ss=>[...new Set(ss)].filter(s=>s&&M[s]).map(s=>mrow(M[s])).join('');
  box.innerHTML=`<div class="kg">
  <section class="card wide"><h2>${t('mk.ins')}</h2><ul class="ins">${ins.map(([a,x])=>`<li><span class="tag">${a}</span><span>${x}</span></li>`).join('')}</ul></section>
  <section class="card"><h2>${t('mk.assets')} <small>${t('mk.assets.s')}</small></h2><ul class="kl">${all.slice(0,20).map((x,i)=>`<li data-d="${x.s}" tabindex="0"${x.a?' class="as"':''}><span class="wrk">${i+1}</span>${x.a?badge(x.s):logo(x.r)}<div class="wn"><b>${x.name}</b><span>${t(x.a?'asset':'company')}</span></div><div class="kv"><b>${capD(x.cap)}</b></div></li>`).join('')}</ul></section>
  <section class="card"><h2>${t('mk.idx')}</h2><ul class="kl ml">${list([...C.idx,'^GSPC','^IXIC','^DJI','^N225','^HSI','000001.SS','^KS11'])}</ul></section>
  <section class="card"><h2>${t('mk.gold')}</h2><ul class="kl ml">${list(['GC=F','SI=F','BTC-USD','ETH-USD'])}</ul></section>
  <section class="card"><h2>${t('mk.fx')}</h2><ul class="kl ml">${list(['CL=F',FX,'DX-Y.NYB','^TNX','^VIX'])}</ul></section>
  </div><p class="muted" style="margin:14px 4px 0">${t('mk.fn')}</p>`;
  pack();
}

// 6. 회사 상세 · 그때 샀다면 · 실적 발표 · 주간 정리 · 김치 프리미엄 · 업종 지도 · 아침 알림
const API='https://marketcap-proto.ai-call-worker.workers.dev';
const SEC=s=>D.sec?.[s]||esc(s);
const kday=x=>new Date(x*1000).toLocaleDateString(L,{month:'short',day:'numeric',weekday:'short'});
const dname=s=>by[s]?nm(by[s]):FXP(s)?esc(CN.of(FXP(s).a)):XA(s)?esc(cname(XA(s))):esc(MN(s)[0]);
// 맨 아래 링크: 검색용 페이지를 내 언어로 (글은 index.html에 한국어로 적혀 있어요)
{const P=PAGE[LANG],n=c=>new Intl.DisplayNames(L,{type:'region'}).of(c),l=[P.list,P.cH.replace('{0}',n('KR')),P.cH.replace('{0}',n('US')),P.xH,P.eH,t('lk.fx'),t('lk.vs')];[...links.children].forEach((a,i)=>{a.textContent=l[i];a.href=a.getAttribute('href').replace('ko/',LANG+'/')})}
// 회사별 주소(?c=NVDA): 열면 주소·제목·검색 설명을 그 회사로, 닫으면 원래대로
const SITE='https://langshorts.com/marketcap/';
const meta=(sel,make)=>document.head.querySelector(sel)||document.head.appendChild(Object.assign(document.createElement(make[0]),make[1]));
function seo(s){
  const u=new URLSearchParams(location.search),r=s&&by[s],tmp=document.createElement('i');
  s?u.set('c',s):u.delete('c');history.replaceState(null,'',location.pathname+(u.size?'?'+u:'')+location.hash);
  tmp.innerHTML=s?dname(s):'';const n=tmp.textContent;
  document.title=s?`${n} ${t(FXP(s)?'fx.r':CMX(s)?'c.price':'d.cap')}${r?' · '+WR(rk[s]):''} | ${t('title')}`:t('title')+SITEN;
  meta('meta[name=description]',['meta',{name:'description'}]).content=s?`${n} (${s}) ${t(FXP(s)?'fx.r':CMX(s)?'c.price':'d.cap')}${r?' '+capTxt(r.cap_usd)+' · '+WR(rk[s]):''}`:t('title');
  // 상위 회사는 검색용 정적 페이지(/marketcap/<언어>/<slug>/)가 원본이에요. 1000위 근처는 매일 바뀌어 900위까지만
  const c=s?'?'+new URLSearchParams({c:s,lang:LANG}):'',ci=cx.findIndex(x=>x.symbol===s);
  meta('link[rel=canonical]',['link',{rel:'canonical'}]).href=r&&rk[s]<=900||r&&KR_NAMES[s]&&/ko|en/.test(LANG)?`${SITE}${LANG}/${SLUG(s,r.name)}/`:ci>=0&&ci<150?`${SITE}${LANG}/crypto/${CSLUG(cx[ci])}/`:SITE+c;
}
sheet.addEventListener('close',()=>{dSym=null;seo(null)});
// 폰: 맨 위에서(또는 머리 부분을 잡고) 아래로 쓸어내리면 손가락을 따라 내려가며 닫혀요
const phone=matchMedia('(max-width:600px)'),slide=(y,ms)=>{sheet.style.transition=ms?`transform ${ms}ms cubic-bezier(.2,.8,.2,1)`:'none';sheet.style.transform=y};
const shut=()=>{if(!phone.matches||matchMedia('(prefers-reduced-motion:reduce)').matches)return sheet.close();if(sheet.classList.contains('bye'))return;sheet.classList.add('bye');slide('translateY(100%)',260);setTimeout(()=>{sheet.close();sheet.style.cssText='';sheet.classList.remove('bye')},250)};
let drag=null;
sheet.addEventListener('touchstart',e=>{const p=e.touches[0];drag=phone.matches&&e.touches.length===1&&e.target!==sheet&&!sheet.classList.contains('bye')&&(sheet.scrollTop<=0||e.target.closest('.sh-h'))?{x:p.clientX,y:p.clientY,t:e.timeStamp,d:0,on:false}:null},{passive:true});
sheet.addEventListener('touchmove',e=>{if(!drag)return;const p=e.touches[0],dy=p.clientY-drag.y;
  if(!drag.on){if(dy<=0||Math.abs(p.clientX-drag.x)>dy){drag=null;return}drag.on=true}
  if(e.cancelable)e.preventDefault();drag.d=Math.max(0,dy);slide(`translateY(${drag.d}px)`,0)},{passive:false});
const drop=e=>{if(!drag)return;const g=drag;drag=null;if(!g.on)return;
  if(e.type==='touchend'&&(g.d>120||g.d>30&&g.d/(e.timeStamp-g.t)>.5))shut();else slide('translateY(0)',240)};
sheet.addEventListener('touchend',drop);sheet.addEventListener('touchcancel',drop);
const RG=[['1mo','r.1mo'],['1y','r.1y'],['5y','r.5y']],CRG=[['1d','r.1d'],['7d','r.7d'],...RG];
let dSym=null,dRange='1y',dChart=null;
async function openDetail(s){
  const k=cx.find(x=>x.symbol===s);dSym=s;dRange=k?'7d':'1y';dChart=null;const r=by[s],m=k||CMX(s)||markets.find(x=>x.symbol===s)||XA(s),c=r?r.change_pct:m?.change_pct;
  sheet.innerHTML=`<div class="sh-h">${r?logo(r):k?clogo(k):etf.includes(m)||etk.includes(m)?elogo(m):badge(s)}<div class="wn"><b>${dname(s)}</b><span>${r?esc(r.name)+' · ':''}${esc(k?tick(k):m?.a?m.a+'/'+m.b:s)}</span></div>${k?star(s):''}
    ${r?`<button class="st${stars.has(s)?' on':''}" data-s="${s}" aria-pressed="${stars.has(s)}" aria-label="${t('tag.fav')}">${stars.has(s)?STAR:STARO}</button>`:''}<button class="x" aria-label="${t('close')}">✕</button></div>
  <div class="sh-n">${r?`<div><span>${t('d.rank')}</span><b>${R(rk[s])}${move(s)}</b></div><div><span>${t('d.cap')}</span><b>${capD(r.cap_usd)}</b></div>`:k?`<div><span>${t('c.rank.d')}</span><b>${R(cx.indexOf(k)+1)}</b></div><div><span>${t('d.cap')}</span><b>${capD(k.cap_usd)}</b></div>`:''}
    <div><span>${t(k||CMX(s)?'c.price':m?.a?'fx.r':'d.price')}</span><b>${r?(r.currency==='USD'&&r.price!=null?sw(r.price,r.price.toLocaleString(L)+' USD'):own(r)):m?mval(m):'-'}</b></div><div><span>${t('d.today')}</span><b class="${c>=0?'up':'dn'}">${pct(c)}</b></div></div>
  <div class="seg" role="group" aria-label="${t('period')}">${(k?CRG:RG).map(([k,l])=>`<button data-r="${k}" aria-pressed="${k===dRange}">${t(l)}</button>`).join('')}</div>
  <div id="dch" class="dch"><p class="muted">${t('loading')}</p></div>
  <div class="calc"><h3>${t('calc.h')}</h3><label>${t('calc.l',`<input id="amt" type="number" inputmode="numeric" min="1" value="${C.amt[1]}">`,'<span id="ago"></span>',C.amt[2]||CUR)}</label><p id="calc" class="muted">-</p></div>
  ${k?coinInfo(k):''}${CMX(s)?cmInfo(m):''}${r?.hd!=null?`<div class="dinfo"><dl><div><dt>${t('d.hd')}</dt><dd class="${r.hd>-.02?'up':'dn'}">${hdTxt(r.hd)}</dd></div></dl></div>`:''}
  <div id="dinfo" class="dinfo"></div><div id="dnews"></div>
  ${simList(r).length?`<div class="dsub"><h3>${t('sim.h')} <small>${t('sim.s')}</small></h3><ul class="kl">${simList(r).map(x=>krow(x,rk[x.symbol]-1,chg(x.change_pct))).join('')}</ul></div>`:''}`;
  if(!sheet.open)sheet.showModal();sheet.scrollTop=0;
  seo(s);
  sheet.querySelector('.x').onclick=()=>sheet.close();
  sheet.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{dRange=b.dataset.r;sheet.querySelectorAll('.seg button').forEach(x=>x.setAttribute('aria-pressed',x===b));chart()});
  amt.oninput=calc;chart();if(k)coinConv(sheet.querySelector('.cv'),s);
  if(r)fetch(`${API}/info?s=${encodeURIComponent(s)}`).then(x=>x.json()).then(i=>{if(dSym!==s||i.error)return;
    const nxt=(i.earnings||[]).find(x=>x*1000>Date.now())||(r.earn*1000>Date.now()?r.earn:null);
    dinfo.innerHTML=`<dl>${i.sector?`<div><dt>${t('i.sector')}</dt><dd>${SEC(i.sector)} · ${esc(i.industry||'')}</dd></div>`:''}${i.country?`<div><dt>${t('i.hq')}</dt><dd>${nat(i.country)}</dd></div>`:''}${i.employees?`<div><dt>${t('i.emp')}</dt><dd>${t('emp',num(i.employees))}</dd></div>`:''}${nxt?`<div><dt>${t('i.next')}</dt><dd>${kday(nxt)}</dd></div>`:''}</dl>${i.summary?`<details><summary>${t('i.about')}</summary><p>${esc(i.summary)}…</p></details>`:''}`;
    if(i.news?.length)dnews.innerHTML=`<div class="dsub"><h3>${t('news.h')} <small>${t('news.en')}</small></h3><ul class="nw">${i.news.filter(n=>/^https:\/\//.test(n.u)).map(n=>`<li><a href="${esc(n.u)}" target="_blank" rel="noopener nofollow">${esc(n.t)}</a><span>${esc(n.p||'')} · ${since(n.at)}</span></li>`).join('')}</ul></div>`}).catch(()=>{});
}
// 런던·요하네스버그·텔아비브는 차트가 펜스·센트로 와요. 목록과 같게 큰 단위로 바꿔요
const MINOR={GBp:'GBP',ZAc:'ZAR',ILA:'ILS'};
const getChart=async(s,rg)=>{const d=await(await fetch(`${API}/chart?s=${encodeURIComponent(s)}&r=${rg}`)).json();if(MINOR[d.cur]&&d.c){d.c=d.c.map(x=>x/100);d.cur=MINOR[d.cur]}return d};
// 그래프에 마우스를 올리면(폰은 손가락을 대면) 가장 가까운 날의 값. xs: 점마다 가로 0~1, at(i): [[세로 0~1, 색]…]과 말풍선 내용
function hover(box,xs,at){
  const s=box.querySelector('svg'),w=document.createElement('div');w.className='gph';s.replaceWith(w);w.append(s);
  w.insertAdjacentHTML('beforeend','<div class="hvo" hidden></div>');const o=w.lastChild;
  w.onpointermove=w.onpointerdown=e=>{
    const r=w.getBoundingClientRect(),f=(e.clientX-r.left)/r.width;let i=0;xs.forEach((x,k)=>{if(Math.abs(x-f)<Math.abs(xs[i]-f))i=k});
    const{dots,html}=at(i),x=xs[i];o.hidden=false;
    o.innerHTML=`<i style="left:${x*100}%"></i>${dots.map(([y,c])=>`<u style="left:${x*100}%;top:${y*100}%;background:${c}"></u>`).join('')}<p style="left:0;${dots[0][0]<.5?'bottom':'top'}:4px">${html}</p>`;
    const p=o.lastChild,m=r.width-p.offsetWidth;p.style.left=Math.max(0,Math.min(m,x<.5?x*r.width+10:x*r.width-10-p.offsetWidth))+'px'};
  w.onpointerleave=e=>{if(e.pointerType==='mouse')o.hidden=true};
}
// 그래프 구간 표시: ys는 가로줄과 값, xs는 세로줄과 날짜. 둘 다 [0~1, 글자]
function axes(box,ys,xs){
  const w=box.querySelector('.gph'),a=document.createElement('div');a.className='ax';a.setAttribute('aria-hidden','true');w.replaceWith(a);a.append(w);
  w.insertAdjacentHTML('afterbegin',ys.map(([y])=>`<s style="top:${y*100}%"></s>`).join('')+xs.map(([x])=>`<s class="v" style="left:${x*100}%"></s>`).join(''));
  a.insertAdjacentHTML('beforeend',`<div class="ay"><em>${ys.reduce((m,y)=>y[1].length>m.length?y[1]:m,'')}</em>${ys.map(([y,l])=>`<span style="top:${y*100}%">${l}</span>`).join('')}</div><div class="axx">${xs.map(([x,l])=>`<span style="left:${x*100}%">${l}</span>`).join('')}</div>`);
}
// 딱 떨어지는 간격 가운데 줄이 3개 이상 나오는 가장 넓은 것
const steps=(lo,hi)=>{if(!(hi>lo))return[lo];const p=10**Math.floor(Math.log10((hi-lo)/4)),o=s=>{const a=[];for(let i=Math.ceil(lo/s);i*s<=hi;i++)a.push(+(i*s).toPrecision(10));return a};return[10,5,2.5,2,1].map(k=>o(k*p)).find(a=>a.length>2)||[lo,hi]};
const axn=(v,cur,n=0)=>{const o=Math.abs(v)>=1e6?{notation:'compact',maximumFractionDigits:2}:{minimumFractionDigits:n,maximumFractionDigits:n};
  return cur==='KRW'&&LANG==='ko'?v.toLocaleString(L,o)+'원':/^[A-Z]{3}$/.test(cur||'')?v.toLocaleString(L,{style:'currency',currency:cur,currencyDisplay:'narrowSymbol',minimumFractionDigits:0,...o}):v.toLocaleString(L,o)};
// 날짜 구간: 3년 넘으면 해마다, 넉 달 넘으면 석 달마다, 짧으면 똑같은 간격 네 곳. at(i)는 i번째 점의 가로 자리
const xsteps=(ts,at)=>{
  const D=ts.map(x=>new Date(x*1000)),n=ts.length,days=(ts[n-1]-ts[0])/86400,f=(d,o)=>d.toLocaleString(L,o),ok=x=>x>.05&&x<.95;
  const cut=k=>D.map((d,i)=>i).filter(i=>i&&k(D[i])!==k(D[i-1]));
  if(days>1100)return cut(d=>d.getFullYear()).map(i=>[at(i),f(D[i],{year:'numeric'})]).filter(x=>ok(x[0]));
  if(days>120)return cut(d=>d.getFullYear()*4+Math.floor(d.getMonth()/3)).map(i=>[at(i),f(D[i],D[i].getMonth()<3?{year:'numeric'}:{month:'short'})]).filter(x=>ok(x[0]));
  return[.125,.375,.625,.875].map(p=>Math.round(p*(n-1))).filter((i,j,a)=>i!==a[j-1]).map(i=>[at(i),f(D[i],days<2?{hour:'numeric',minute:'2-digit'}:{month:'numeric',day:'numeric'})])};
const cprice=(x,cur)=>own({price:+(Math.abs(x)<1?x.toPrecision(4):x.toFixed(2)),currency:cur});
// 그래프 속 값 하나를 그 종목의 돈으로. 지수는 돈이 아니라 숫자만
const pstr=(s,x,cur)=>{const m=FXP(s);return m?fxmoney(x*fxunit(m),m.b):by[s]||etf.some(z=>z.symbol===s)||etk.some(z=>z.symbol===s)?cprice(x,cur):cx.some(z=>z.symbol===s)?lp(x)||px(x):CMX(s)?(cur==='EUR'?'€':'$')+num(cur==='USX'?x/100:x,2):num(x,2)};
// 같은 값을 내 돈(크게)과 달러(작게)로. 지난 가격도 지금 환율로 바꿔요. 둘 다 아닌 돈은 자리가 넉넉할 때(all)만 덧붙여요
const pair=(x,cur,all)=>{const n=cprice(x,cur),f=fxd[cur];if(!f?.p)return n;
  const u=x/f.p,a=[FX&&(cur===CUR?n:lp(u)),'$'+(u>=1?u.toLocaleString(L,{minimumFractionDigits:2,maximumFractionDigits:2}):+u.toPrecision(3)),cur!==CUR&&cur!=='USD'&&(all||!FX)&&n].filter(Boolean);
  return a[0]+a.slice(1).map(v=>` <small class="lc">${v}</small>`).join('')};
// 이 종목 값이 어느 나라 돈인지. 지수·환율은 바꿀 돈이 없어요
const pcur=(s,cur)=>FXP(s)?'':cx.some(z=>z.symbol===s)?'USD':by[s]||etf.some(z=>z.symbol===s)||etk.some(z=>z.symbol===s)?cur:CMX(s)?(cur==='EUR'?'EUR':'USD'):'';
const pstr2=(s,x,cur,all)=>{const c=pcur(s,cur);return c?pair(cur==='USX'?x/100:x,c,all):pstr(s,x,cur)};
// 목록의 작은 30일 그래프: 마우스를 올리면 그때 가격만. 줄에 잠깐 머물면 미리 받아 둬요
{const mem={},tip=document.createElement('div');tip.className='sptip';tip.hidden=true;document.body.append(tip);
const get=s=>mem[s]||=(FXP(s)?fxchart(s,'1mo'):getChart(s,'1mo')).then(d=>d.c?.length>1?d:null,()=>null).then(d=>{setTimeout(()=>delete mem[s],d?6e5:3e4);return d});
let row=null,wait=0,last=null;const hide=()=>{last=null;tip.hidden=true};
const show=async()=>{const p=last,d=await get(p.s);if(last!==p||!p.g.isConnected)return;if(!d){hide();return}
  const r=p.g.getBoundingClientRect(),n=d.c.length-1,i=Math.round(Math.max(0,Math.min(1,(p.x-r.left)/r.width))*n),lo=Math.min(...d.c),hi=Math.max(...d.c);
  tip.innerHTML=pstr2(p.s,d.c[i],d.cur);tip.hidden=false;const w=tip.offsetWidth,y=r.top+(1-(d.c[i]-lo)/(hi-lo||1))*r.height;
  tip.style.left=Math.max(6,Math.min(innerWidth-w-6,r.left+i/n*r.width-w/2))+'px';tip.style.top=y-tip.offsetHeight-8+'px'};
addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const l=e.target.closest?.('[data-d]'),g=e.target.closest?.('svg.sp');
  if(l!==row){row=l;clearTimeout(wait);if(l?.querySelector('svg.sp')?.getBoundingClientRect().width)wait=setTimeout(()=>get(l.dataset.d),120)}
  if(!g||!l||e.buttons){hide();return}last={s:l.dataset.d,g,x:e.clientX};show()});
document.documentElement.addEventListener('pointerleave',hide);addEventListener('pointerdown',hide);addEventListener('scroll',hide,{capture:true,passive:true});}
async function chart(){
  const s=dSym,rg=dRange;dch.innerHTML=`<p class="muted">${t('loading')}</p>`;
  try{const d=await(FXP(s)?fxchart(s,rg):getChart(s,rg));if(dSym!==s||dRange!==rg)return;
    if(!d.c||d.c.length<2)throw 0;dChart=d;
    const v=d.c,lo=Math.min(...v),hi=Math.max(...v),up=v.at(-1)>=v[0],W=600,H=180;
    const pts=v.map((y,i)=>`${(i/(v.length-1)*W).toFixed(1)},${(H-(y-lo)/(hi-lo||1)*H).toFixed(1)}`).join(' ');
    const ch=(v.at(-1)/v[0]-1)*100,col=up?'var(--rise)':'var(--fall)',per=t('during',t('r.'+rg)),coin=cx.some(x=>x.symbol===s);
    const day=x=>rg==='1d'?new Date(x*1000).toLocaleTimeString(L,{hour:'numeric',minute:'2-digit'}):new Date(x*1000).toLocaleDateString(L),val=x=>FXP(s)?fxnum(x*fxunit(FXP(s))):coin||CMX(s)?pstr(s,x,d.cur):x.toLocaleString(L),m=FXP(s),
      full=x=>pstr2(s,x,d.cur,1)+(m?` <small>${num(fxunit(m))} ${m.a}</small>`:'');
    dch.innerHTML=`<div class="dch-t"><b class="${up?'up':'dn'}">${ch>0?'+':''}${ch.toFixed(1)}%</b> <span class="muted">${per}</span></div>
    <svg viewBox="0 -6 ${W} ${H+12}" preserveAspectRatio="none" role="img" aria-label="${per} ${ch.toFixed(1)}%"><polygon points="0,${H+6} ${pts} ${W},${H+6}" fill="${col}" opacity=".08"/><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>
    <div class="dch-x"><span>${t('hilo',val(hi),val(lo))}</span>${full(hi).includes('class="lc"')?`<span>${t('fxnow')}</span>`:''}</div>`;
    hover(dch,v.map((_,i)=>i/(v.length-1)),i=>({dots:[[(H-(v[i]-lo)/(hi-lo||1)*H+6)/(H+12),col]],html:`<b>${full(v[i])}</b><span>${day(d.t[i])}</span>`}));
    // 화면에 보이는 돈(코인은 내 돈, 환율은 100엔처럼)으로 딱 떨어지게 끊어요
    const kr=coin&&lp(1)?rate():m?fxunit(m):d.cur==='USX'?.01:1,cu=m?m.b:coin?(lp(1)?CUR:'USD'):d.cur==='USX'?'USD':CMX(s)||by[s]||etf.some(z=>z.symbol===s)||etk.some(z=>z.symbol===s)?d.cur:'';
    const ys=steps(lo*kr,hi*kr),dn=Math.max(...ys.map(y=>(String(y).split('.')[1]||'').length));// 소수 자리는 줄마다 같게
    axes(dch,ys.map(x=>[(H-(x/kr-lo)/(hi-lo||1)*H+6)/(H+12),axn(x,cu,dn)]),xsteps(d.t,i=>i/(v.length-1)));
    calc();
  }catch(e){if(dSym===s)dch.innerHTML=`<p class="muted">${t('chartfail')}</p>`}
}
function calc(){
  if(!dChart)return;const v=dChart.c,a=Math.max(0,+amt.value||0)*C.amt[0],now=a*v.at(-1)/v[0],g=now-a;
  ago.textContent=t('ago.'+dRange);
  document.getElementById('calc').innerHTML=a?`${t('now')} <b>${money(now)}</b> <span class="${g>=0?'up':'dn'}">(${g>=0?'+':'−'}${money(Math.abs(g))})</span>${dChart.cur&&dChart.cur!==CUR?`<br><span class="muted">${t('calc.fx')}</span>`:''}`:'-';
}
document.addEventListener('click',e=>{const el=e.target.closest('[data-d]');if(el&&!e.target.closest('button,a,input,select'))openDetail(el.dataset.d)});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches?.('[data-d]'))openDetail(e.target.dataset.d)});
sheet.addEventListener('click',e=>{if(e.target===sheet)return shut();const x0=e.target.closest('.st[data-s]');if(!x0)return;const x=x0.dataset.s;stars.has(x)?stars.delete(x):stars.add(x);saveStars();const on=stars.has(x);x0.classList.toggle('on',on);x0.innerHTML=on?STAR:STARO;x0.setAttribute('aria-pressed',on);draw();drawMine();drawMy()});

function drawCal(){
  const now=Date.now()/1000,top=rows.slice(0,300);
  const next=top.filter(r=>r.earn&&r.earn>now-12*3600).sort((a,b)=>a.earn-b.earn).slice(0,8);
  const recent=top.filter(r=>r.earn_last&&now-r.earn_last<4*86400&&now>r.earn_last).slice(0,4);
  const g={};next.forEach(r=>(g[kday(r.earn)]=g[kday(r.earn)]||[]).push(r));
  cal.innerHTML=`<h2>${t('cal.h')} <small>${t('cal.s')}</small></h2>`
   +(recent.length?`<h3 class="h3">${t('cal.after')}</h3><ul>${recent.map(r=>`<li data-d="${r.symbol}" tabindex="0">${logo(r)}<div class="wn"><b>${nm(r)}</b><span>${t('cal.on',kday(r.earn_last))}</span></div><b>${R(rk[r.symbol])}${move(r.symbol)}</b>${chg(r.change_pct)}</li>`).join('')}</ul>`:'')
   +(next.length?Object.entries(g).map(([d,rs])=>`<h3 class="h3">${d}</h3><ul>${rs.map(r=>`<li data-d="${r.symbol}" tabindex="0">${logo(r)}<div class="wn"><b>${nm(r)}</b><span>${WR(rk[r.symbol])}</span></div></li>`).join('')}</ul>`).join(''):`<p class="muted">${t('cal.none')}</p>`);
}
function drawWeek(){
  if(!wbase){wk.innerHTML=`<h2>${t('wk.h')}</h2><p class="muted" style="margin:0">${t('wk.wait')}</p>`;return}
  const mv=rows.slice(0,100).map((r,i)=>({r,n:i+1,o:wbase[r.symbol]})).filter(x=>x.o&&x.o!==x.n).sort((a,b)=>Math.abs(b.o-b.n)-Math.abs(a.o-a.n)).slice(0,5);
  const we=[0,6].includes(new Date().getDay());
  wk.innerHTML=`<h2>${t('wk.h')} <small>${t('wk.s')}${we?' · '+t('wk.weekend'):''}</small></h2><ul>${mv.map(({r,n,o})=>`<li class="wm" data-d="${r.symbol}" tabindex="0">${logo(r)}<div class="wn"><b>${nm(r)}</b></div><div class="wr"><s>${R(o)}</s>${ARROW}<b>${R(n)}</b></div><span class="pill ${o>n?'up':'out'}">${o>n?'▲':'▼'}${Math.abs(o-n)}</span></li>`).join('')||`<li class="muted">${t('wk.none')}</li>`}</ul>`;
}

// 김치 프리미엄 (한국어만): 업비트 원화 가격 vs 해외 가격 × 환율
let kimchi={};
async function loadKimchi(){
  try{const d=await(await fetch('https://api.upbit.com/v1/ticker/all?quote_currencies=KRW')).json(),u=Object.fromEntries(d.map(x=>[x.market.slice(4),x.trade_price]));
    kimchi=Object.fromEntries(cx.filter(x=>u[tick(x)]).map(x=>[x.symbol,u[tick(x)]]));drawMk();drawCoin()}catch(e){}
}
const kp=s=>{const m=markets.find(x=>x.symbol===s);if(CUR!=='KRW'||!kimchi[s]||!m?.price||!krw)return null;return kimchi[s]/(m.price*krw)*100-100};

// 업종 지도 (상위 300곳, 네모 크기 = 시가총액, 색 = 오늘 등락)
function squarify(items,x,y,w,h,out){
  if(!items.length)return out;const side=Math.min(w,h),row=[],rest=items.slice();
  const worst=r=>{const s=r.reduce((a,b)=>a+b.v,0),mx=Math.max(...r.map(i=>i.v)),mn=Math.min(...r.map(i=>i.v));return Math.max(side*side*mx/(s*s),s*s/(side*side*mn))};
  while(rest.length&&(!row.length||worst([...row,rest[0]])<=worst(row)))row.push(rest.shift());
  const s=row.reduce((a,b)=>a+b.v,0);
  if(w>=h){const rw=s/h;let yy=y;row.forEach(i=>{out.push({...i,x,y:yy,w:rw,h:i.v/rw});yy+=i.v/rw});return squarify(rest,x+rw,y,w-rw,h,out)}
  const rh=s/w;let xx=x;row.forEach(i=>{out.push({...i,x:xx,y,w:i.v/rh,h:rh});xx+=i.v/rh});return squarify(rest,x,y+rh,w,h-rh,out);
}
const heat=c=>{if(c==null)return['#e3e5e8','var(--ink)'];const a=.18+.82*Math.min(Math.abs(c),3)/3;return[c>=0?`rgba(224,53,43,${a.toFixed(2)})`:`rgba(0,112,217,${a.toFixed(2)})`,a>.5?'#fff':'var(--ink)']};
function drawMap(){
  const box=document.getElementById('map');if(!box||!box.isConnected)return;
  const list=rows.slice(0,300).filter(r=>r.sector);
  if(list.length<30){box.innerHTML=`<p class="muted">${t('map.wait')}</p>`;return}
  const W=box.clientWidth||600,H=Math.round(W<600?W*1.5:W*.56);box.style.height=H+'px';
  const g={};list.forEach(r=>(g[r.sector]=g[r.sector]||[]).push(r));
  const k=W*H/list.reduce((a,r)=>a+r.cap_usd,0);
  const secs=squarify(Object.entries(g).map(([n,rs])=>({n,rs,v:rs.reduce((a,r)=>a+r.cap_usd,0)*k})).sort((a,b)=>b.v-a.v),0,0,W,H,[]);
  let html='';
  for(const s of secs){
    const inner=squarify(s.rs.map(r=>({r,v:r.cap_usd*k})).sort((a,b)=>b.v-a.v),s.x,s.y+16,s.w,Math.max(1,s.h-16),[]);
    html+=`<div class="ms" style="left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px"><span>${SEC(s.n)}</span></div>`;
    for(const x of inner){const[bg,fg]=heat(x.r.change_pct),big=x.w>54&&x.h>34;
      html+=`<div class="mt" data-d="${x.r.symbol}" tabindex="0" title="${nm(x.r)} ${pct(x.r.change_pct)}" style="left:${x.x}px;top:${x.y}px;width:${x.w}px;height:${x.h}px;background:${bg};color:${fg}">${big?`<b>${nm(x.r)}</b><span>${pct(x.r.change_pct)}</span>`:''}</div>`}
  }
  box.innerHTML=html;
}
addEventListener('resize',()=>{clearTimeout(drawMap.t);drawMap.t=setTimeout(drawMap,200)});

// 아침 알림은 없앴어요. 예전에 켠 기기는 다시 들어왔을 때 저절로 꺼 줘요 (서버에서도 빼고, sw.js도 지워요)
if(localStorage.getItem('mc-push')==='1')(async()=>{
  const reg=await navigator.serviceWorker.getRegistration('./'),sub=await reg?.pushManager.getSubscription();
  if(sub){const r=await fetch('https://langshort-push.ai-call-worker.workers.dev/unsub',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url:sub.endpoint})});if(!r.ok)return;await sub.unsubscribe()}
  await reg?.unregister();localStorage.removeItem('mc-push');
})().catch(()=>{});

// 7. 큰 고비: 시총 큰 숫자를 넘거나, 1·3·10위 안으로 들어온 순간
const STEPS=[1e11,2e11,5e11,...Array.from({length:10},(_,i)=>(i+1)*1e12)];
function drawMile(){
  const out=[];
  rows.slice(0,300).forEach((r,i)=>{
    const c=r.change_pct;if(c==null)return;const prev=r.cap_usd/(1+c/100);
    const up=STEPS.filter(x=>prev<x&&r.cap_usd>=x).at(-1),dn=STEPS.filter(x=>prev>=x&&r.cap_usd<x)[0];
    if(up)out.push({r,w:r.cap_usd,t:t('mile.up',lp(up)?`${capTxt(up)} (${usdTxt(up)})`:usdTxt(up)),p:t('p.up'),cls:'up'});
    if(dn)out.push({r,w:r.cap_usd,t:t('mile.dn',lp(dn)?`${capTxt(dn)} (${usdTxt(dn)})`:usdTxt(dn)),p:t('p.dn'),cls:'out'});
    const o=base?.[r.symbol],n=i+1;
    if(o)for(const k of [1,3,10])if(n<=k&&o>k){out.push({r,w:r.cap_usd*2,t:k===1?t('mile.1'):t('mile.k',k,R(o),R(n)),p:k===1?R(1):'TOP '+k,cls:'up'});break}
    if(o&&C.home[0]!=='US'&&isHome(r)&&n<o&&n<=100)out.push({r,w:r.cap_usd*1.5,t:t('mile.home',DN.of(mkt(r.symbol)),R(o),R(n)),p:'▲'+(o-n),cls:'up'});
  });
  out.sort((a,b)=>b.w-a.w);
  mile.hidden=!out.length;
  mile.innerHTML=`<h2>${t('mile.h')}</h2><ul>${out.slice(0,5).map(x=>`<li class="wm" data-d="${x.r.symbol}" tabindex="0">${logo(x.r)}<div class="wn"><b>${nm(x.r)}</b><span>${x.t}</span></div><span class="pill ${x.cls}">${x.p}</span></li>`).join('')}</ul>`;
}

// 공유 이미지: 오늘의 순위 전쟁을 세로 사진 한 장으로
async function shareWar(){
  const W=1080,H=1350,cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
  await document.fonts.ready;
  const F=(w,s)=>`${w} ${s}px Pretendard Variable, Pretendard, sans-serif`,cut=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s;
  g.fillStyle='#f4f5f7';g.fillRect(0,0,W,H);
  g.fillStyle='#191b1e';g.font=F(800,64);g.fillText(t('sh.title'),72,140);
  g.fillStyle='#6b7077';g.font=F(500,34);g.fillText(new Date().toLocaleDateString(L,{month:'long',day:'numeric',weekday:'short'})+' · '+t('title'),72,196);
  const card=(y,h)=>{g.fillStyle='#fff';g.beginPath();g.roundRect(48,y,W-96,h,36);g.fill()};
  const mv=base?rows.slice(0,100).map((r,i)=>({r,n:i+1,o:base[r.symbol]})).filter(x=>x.o&&x.o!==x.n&&x.o<=150).sort((a,b)=>Math.abs(b.o-b.n)-Math.abs(a.o-a.n)).slice(0,5):[];
  const race=[];for(let i=0;i<29&&race.length<3;i++){const A=rows[i],B=rows[i+1],d=A.cap_usd/B.cap_usd-1;if(d<.01)race.push([i+1,A,B,d])}
  let y=250;
  card(y,120+Math.max(1,mv.length)*84);g.fillStyle='#191b1e';g.font=F(800,40);g.fillText(t('war.moved'),96,y+72);y+=110;
  if(!mv.length){g.fillStyle='#6b7077';g.font=F(500,34);g.fillText(t('war.same'),96,y+40);y+=84}
  for(const{r,n,o}of mv){
    g.fillStyle='#191b1e';g.font=F(700,40);g.fillText(cut(plain(nm(r)),16),96,y+42);
    g.textAlign='right';g.font=F(800,40);g.fillText(R(n),W-230,y+42);const nw=g.measureText(R(n)).width;
    g.fillStyle='#6b7077';g.font=F(600,34);g.fillText(R(o)+' → ',W-230-nw-6,y+42);
    g.fillStyle=o>n?'#e0352b':'#0070d9';g.font=F(800,36);g.fillText((o>n?'▲':'▼')+Math.abs(o-n),W-96,y+42);g.textAlign='left';y+=84}
  y+=32;
  if(race.length){card(y,120+race.length*84);g.fillStyle='#191b1e';g.font=F(800,40);g.fillText(t('war.race'),96,y+72);y+=110;
    for(const[i,A,B,d]of race){g.font=F(700,34);g.fillStyle='#191b1e';g.fillText(`${R(i)} ${cut(plain(nm(A)),10)}  vs  ${R(i+1)} ${cut(plain(nm(B)),10)}`,96,y+40);
      g.textAlign='right';g.fillStyle='#0084fe';g.font=F(800,36);g.fillText((d*100).toFixed(2)+'%',W-96,y+40);g.textAlign='left';y+=84}}
  g.fillStyle='#0084fe';g.font=F(800,36);g.fillText('langshorts.com/marketcap',72,H-72);
  const blob=await new Promise(r=>cv.toBlob(r,'image/png')),file=new File([blob],'marketcap.png',{type:'image/png'});
  if(navigator.canShare?.({files:[file]}))return navigator.share({files:[file],title:t('sh.title')}).catch(()=>{});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e4);
}
document.addEventListener('click',e=>{if(e.target.closest('#shw'))shareWar()});

// 더 보기 탭: 두 회사 비교 · 순위 되감기 · 나라별(본사) · 배당
let cmp=C.cmp.slice(),cmpR='1y',past='g5';
const pick=v=>{v=v.trim();const m=v.match(/\(([^)]+)\)$/);if(m&&by[m[1]])return m[1];const l=v.toLowerCase();
  const r=rows.find(r=>r.symbol.toLowerCase()===l||plain(nm(r)).toLowerCase()===l||r.name.toLowerCase().startsWith(l));return r?.symbol};
async function drawCmp(){
  const box=document.getElementById('cmpch');if(!box)return;const[a,b]=cmp,rg=cmpR;box.innerHTML=`<p class="muted">${t('loading')}</p>`;
  try{const[da,db]=await Promise.all(cmp.map(s=>getChart(s,rg)));
    if(cmp[0]!==a||cmp[1]!==b||cmpR!==rg)return;if(!da.c?.length||!db.c?.length)throw 0;
    const t0=Math.max(da.t[0],db.t[0]),t1=Math.min(da.t.at(-1),db.t.at(-1));
    const ser=d=>{const ps=d.t.map((x,i)=>[x,d.c[i]]).filter(([x])=>x>=t0&&x<=t1);return ps.map(([x,c])=>[x,(c/ps[0][1]-1)*100,c])};
    const A=ser(da),B=ser(db),all=[...A,...B].map(p=>p[1]),lo=Math.min(0,...all),hi=Math.max(0,...all),W=600,H=200;
    const X=x=>((x-t0)/(t1-t0||1)*W).toFixed(1),Y=v=>(H-(v-lo)/(hi-lo||1)*H).toFixed(1),line=s=>s.map(([x,v])=>`${X(x)},${Y(v)}`).join(' ');
    const ra=A.at(-1)[1],rb=B.at(-1)[1],ca=by[a].cap_usd,cb=by[b].cap_usd;
    box.innerHTML=`<svg viewBox="0 -6 ${W} ${H+12}" preserveAspectRatio="none" role="img" aria-label="${plain(nm(by[a]))} ${ra.toFixed(1)}%, ${plain(nm(by[b]))} ${rb.toFixed(1)}%"><line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="#d9dce1" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/><polyline points="${line(B)}" fill="none" stroke="#f08c3a" stroke-width="2" vector-effect="non-scaling-stroke"/><polyline points="${line(A)}" fill="none" stroke="#0084fe" stroke-width="2.2" vector-effect="non-scaling-stroke"/></svg>
    <div class="leg"><span><i style="background:#0084fe"></i>${nm(by[a])} <b class="${ra>=0?'up':'dn'}">${ra>0?'+':''}${ra.toFixed(1)}%</b></span><span><i style="background:#f08c3a"></i>${nm(by[b])} <b class="${rb>=0?'up':'dn'}">${rb>0?'+':''}${rb.toFixed(1)}%</b></span></div>
    <p class="cmpx">${t('cmp.x',ca>=cb?nm(by[a]):nm(by[b]),(Math.max(ca,cb)/Math.min(ca,cb)).toFixed(2))} · ${capTxt(ca)} vs ${capTxt(cb)}</p>`;
    // 두 회사는 거래일이 달라서, 둘째 회사는 그날까지의 마지막 값
    const li=(r,p,c,d)=>`<span><i style="background:${c}"></i>${nm(r)} <b>${pair(p[2],d.cur)}</b> ${p[1]>0?'+':''}${p[1].toFixed(1)}%</span>`,yf=p=>(+Y(p[1])+6)/(H+12);
    hover(box,A.map(p=>X(p[0])/W),i=>{const p=A[i],q=B.findLast(z=>z[0]<=p[0])||B[0];
      return{dots:[[yf(p),'#0084fe'],[yf(q),'#f08c3a']],html:`<span>${rg==='1d'?new Date(p[0]*1000).toLocaleTimeString(L,{hour:'numeric',minute:'2-digit'}):new Date(p[0]*1000).toLocaleDateString(L)}</span>${li(by[a],p,'#0084fe',da)}${li(by[b],q,'#f08c3a',db)}`}});
    axes(box,steps(lo,hi).map(x=>[yf([0,x]),(x>0?'+':'')+num(x,1)+'%']),xsteps(A.map(p=>p[0]),i=>X(A[i][0])/W));
  }catch(e){box.innerHTML=`<p class="muted">${t('chartfail')}</p>`}
}
function drawLab(){
  if(!rows.length)return;
  // 순위 되감기: 지금 상위 200곳의 1년·5년 전 가격으로 그때 시총을 어림해요
  const then=rows.slice(0,200).map(r=>({r,v:r.cap_usd*(past==='y1'?r.y1!=null&&1/(1+r.y1/100):r[past])})).filter(x=>x.v>0).sort((a,b)=>b.v-a.v).slice(0,10);
  const nt={};rows.forEach(r=>{if(!r.country)return;const x=nt[r.country]||(nt[r.country]={v:0,n:0,top:r});x.v+=r.cap_usd;x.n++});
  const na=Object.entries(nt).sort((a,b)=>b[1].v-a[1].v),nmax=na[0]?.[1].v||1,hc=n=>C.home.includes(CODE[n]),hi=na.findIndex(x=>hc(x[0]));
  const nshow=na.slice(0,15);if(hi>=15)nshow.push(na[hi]);
  const dv=rows.slice(0,300).filter(r=>r.div>0).sort((a,b)=>b.div-a.div).slice(0,15);
  const opts=rows.slice(0,1000).map(r=>`<option value="${plain(nm(r)).replace(/"/g,'')} (${r.symbol})">`).join('');
  const val=s=>by[s]?`${plain(nm(by[s])).replace(/"/g,'')} (${s})`:s;
  lab.innerHTML=`<div class="kg">
  <section class="card wide"><h2>${t('cmp.h')}</h2>
    <div class="cmpf"><input id="ca" list="cl" aria-label="${t('cmp.a')}" value="${val(cmp[0])}"><span>vs</span><input id="cb" list="cl" aria-label="${t('cmp.b')}" value="${val(cmp[1])}"><datalist id="cl">${opts}</datalist>
    <div class="seg" role="group" aria-label="${t('period')}">${RG.map(([k,l])=>`<button data-cr="${k}" aria-pressed="${k===cmpR}">${t(l)}</button>`).join('')}</div></div>
    <div id="cmpch" class="dch"></div></section>
  <section class="card"><h2>${t('rw.h')} <small>${t('rw.s')}</small></h2>
    <div class="seg" role="group" aria-label="${t('rw.h')}">${[['g5','rw.5'],['y1','rw.1']].map(([k,l])=>`<button data-pa="${k}" aria-pressed="${k===past}">${t(l)}</button>`).join('')}</div>
    <ul class="kl rw">${then.map((x,i)=>`<li data-d="${x.r.symbol}" tabindex="0"><span class="n">${i+1}</span>${logo(x.r)}<div class="wn"><b>${nm(x.r)}</b><span>${t('rw.then',capTxt(x.v))}</span></div><span class="now">${t('rw.now',R(rk[x.r.symbol]))}</span></li>`).join('')}</ul>
    <p class="muted fn">${t('rw.fn')}</p></section>
  <section class="card"><h2>${t('nt.h')} <small>${t('nt.s')}</small></h2>
    <ul class="cb">${nshow.map(([c,x])=>`<li class="${hc(c)?'me':''}"><span class="n">${na.findIndex(y=>y[0]===c)+1}</span><span>${nat(c)} <small class="muted">${t('nt.n',num(x.n),nm(x.top))}</small></span><span class="v">${capD(x.v)}</span><span class="bar" style="width:${Math.max(1,x.v/nmax*100)}%"></span></li>`).join('')||`<li class="muted">${t('nt.wait')}</li>`}</ul></section>
  <section class="card"><h2>${t('dv.h')} <small>${t('dv.s')}</small></h2>
    <ul class="kl">${dv.map(r=>`<li data-d="${r.symbol}" tabindex="0">${logo(r)}<div class="wn"><b>${nm(r)}</b><span>${t('dv.ex',money(C.div),money(C.div*r.div/100))}</span></div><b class="dy">${r.div.toFixed(2)}%</b></li>`).join('')||`<li class="muted">${t('dv.wait')}</li>`}</ul>
    <p class="muted fn">${t('dv.fn')}</p></section>
  </div>`;
  const setC=(i,el)=>{const s=pick(el.value);if(!s){el.value=el.dataset.v||val(cmp[i]);return}if(s!==cmp[i]){cmp[i]=s;drawCmp()}};
  ca.onchange=()=>setC(0,ca);cb.onchange=()=>setC(1,cb);
  // 칸을 누르면 비우고 회사 목록을 바로 띄워요. 아무것도 안 고르면 원래 회사로 돌려놔요
  [ca,cb].forEach(el=>{el.onfocus=()=>{el.dataset.v=el.value;el.placeholder=el.value;el.value='';try{el.showPicker()}catch(e){}};el.onblur=()=>{if(!el.value)el.value=el.dataset.v}});
  lab.querySelectorAll('[data-cr]').forEach(b=>b.onclick=()=>{cmpR=b.dataset.cr;lab.querySelectorAll('[data-cr]').forEach(x=>x.setAttribute('aria-pressed',x===b));drawCmp()});
  lab.querySelectorAll('[data-pa]').forEach(b=>b.onclick=()=>{past=b.dataset.pa;drawLab()});
  drawCmp();pack();
}
const lab=document.getElementById('lab');

// 8. 내 회사: ★ 저장한 회사만 모아 보기 + 구글 로그인(auth.js)으로 폰·PC 같이 쓰기
let me=null;
function drawMy(){
  const my=document.getElementById('my');if(!rows.length)return;
  const list=[...stars].filter(s=>by[s]).sort((x,y)=>rk[x]-rk[y]),cl=cx.filter(x=>stars.has(x.symbol));
  const log=window.MCAuth?`<section class="card mylog"><p>${me?t('my.on',esc(me.name)):t('my.off')}</p>${me?'':`<div id="mygbtn"><button id="mylogin">${t('login')}</button></div>`}</section>`:'';
  my.innerHTML=`${log}<section class="card"><h2>${t('my.h')} <small>${t('my.s',num(list.length))}</small></h2>
    ${list.length?`<ul class="kl">${list.map(s=>{const r=by[s];return `<li data-d="${s}" tabindex="0"><button class="st on" data-s="${s}" aria-pressed="true" aria-label="${t('tag.fav')}">${STAR}</button>${logo(r)}<div class="wn"><b>${nm(r)}</b><span>${WR(rk[s])}${move(s)} · ${capD(r.cap_usd)}</span></div>${spark(r.spark)}<span class="hdv">${r.hd!=null?t('d.hd')+' '+hdTxt(r.hd):''}</span>${chg(r.change_pct)}</li>`}).join('')}</ul>`:`<p class="muted">${t('my.empty')}</p>`}
    <p class="muted fn"><a href="privacy.html">${t('pp')}</a></p></section>${cl.length?`<section class="card"><h2>${t('c.my')} <small>${num(cl.length)}</small></h2><ul class="kl">${cl.map(x=>`<li data-d="${esc(x.symbol)}" tabindex="0">${star(x.symbol)}${clogo(x)}<div class="wn"><b>${esc(cname(x))}</b><span>${cpx(x)}</span></div>${spark(x.sp)}${chg(x.change_pct)}</li>`).join('')}</ul></section>`:''}`;
  if(window.mylogin){mylogin.onclick=()=>MCAuth.login();MCAuth.button(mygbtn,L,1)}
  my.querySelectorAll('.st[data-s]').forEach(b0=>b0.onclick=()=>{stars.delete(b0.dataset.s);saveStars();draw();drawMine();drawMy()});
}
const loginBtn=document.getElementById('login');
loginBtn.onclick=()=>{if(window.MCAuth)me?confirm(t('logout.q'))&&MCAuth.logout():MCAuth.login()};
// 오늘 방문자 수: 관리자로 로그인했을 때만 서버가 숫자를 줘요 (다른 사람은 403이라 안 보여요)
let visTimer;
// 지난번에 본 이름·방문자 수를 이 기기에 기억해 두고 먼저 보여 줘요. 로그아웃하면 지워요
const keep=(k,v)=>{try{v?localStorage.setItem(k,JSON.stringify(v)):localStorage.removeItem(k)}catch(e){}},kept=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const kstDay=()=>new Date(Date.now()+324e5).toISOString().slice(0,10);
const VFROM={naver:'네이버',naverblog:'네이버 블로그·카페',google:'구글',daum:'다음',search:'다른 검색',instagram:'인스타그램',threads:'스레드',facebook:'페이스북',x:'X(트위터)',kakao:'카카오톡',youtube:'유튜브',ai:'AI 챗봇',community:'커뮤니티',home:'랭쇼츠 홈',direct:'주소 직접·알 수 없음',other:'그 밖의 사이트'};
function showVis(v){const el=document.getElementById('vis');
  el.querySelector('summary').innerHTML=`👀&nbsp;<i>오늘&nbsp;</i>${num(v.today)}<i>명</i>`;
  el.querySelector('div').innerHTML=`오늘 <b>${num(v.today)}명</b><br>어제 <b>${num(v.yesterday)}명</b><br>최근 7일 <b>${num(v.week)}명</b>`+(v.from?.length?`<table><tr><th>들어온 곳</th><th>오늘</th><th>어제</th><th>7일</th></tr>${v.from.map(([k,...n])=>`<tr><td>${VFROM[k]||VFROM.other}</td>${n.map(x=>`<td>${num(x)}</td>`).join('')}</tr>`).join('')}</table>`:'');el.hidden=false}
async function drawVis(){
  const el=document.getElementById('vis');clearTimeout(visTimer);
  try{
    const k=await MCAuth.token?.();if(!k){el.hidden=true;keep('mc-vis');return}
    const r=await fetch(API+'/visits',{headers:{authorization:'Bearer '+k}});
    if(r.status===403){el.hidden=true;keep('mc-vis');return}
    if(r.ok){localStorage.setItem('mc-nohit','1');// 관리자 기기는 방문자로 안 세요
      const v=await r.json();showVis(v);keep('mc-vis',{day:kstDay(),v})}
  }catch(e){}
  visTimer=setTimeout(drawVis,6e4);
}
function face(){
  loginBtn.hidden=!me;gbtn.innerHTML='';gbtn.hidden=!!me;
  loginBtn.innerHTML=me?`${me.photo?`<img src="${esc(me.photo)}" alt="" referrerpolicy="no-referrer">`:''}<span>${t('my.tab.on')}</span>`:`<span>${t('login')}</span>`;
  loginBtn.setAttribute('aria-label',me?t('logout.q'):t('login'));
}
me=kept('mc-me');if(me){face();const v=kept('mc-vis');if(v?.day===kstDay())showVis(v.v)}
addEventListener('mc-auth',e=>{
  me=e.detail.user;keep('mc-me',me);drawVis();face();
  // 로그아웃 상태: 구글 공식 버튼(바로 뜸). 안 되면 예전 버튼
  if(!me)MCAuth.button(gbtn,L).then(ok=>{if(!ok&&!me){loginBtn.hidden=false;gbtn.hidden=true}});
  if(rows.length)drawMy();
});
// 로그인하면 이 기기 ★과 계정 ★을 합쳐서 양쪽에 저장해요
addEventListener('mc-stars',e=>{
  const c=e.detail;c.forEach(s=>stars.add(s));if(stars.size!==c.length)saveStars();else localStorage.setItem('mc-stars',JSON.stringify([...stars]));
  if(rows.length){draw();drawMine();drawMy()}
});

// 7. 오늘 많이 오른·내린 큰 회사 · 1년 최고가보다 많이 빠진 큰 회사
let movDir='up';
const krow=(r,i,right)=>`<li data-d="${r.symbol}" tabindex="0"><span class="n">${i+1}</span>${logo(r)}<div class="wn"><b>${nm(r)}</b><span>${WR(rk[r.symbol])} · ${capD(r.cap_usd)}</span></div>${right}</li>`;
const hdTxt=h=>h>-.02?t('hd.near'):Math.round(h*100)+'%';
function drawMov(){
  const up=movDir==='up',list=rows.slice(0,500).filter(r=>r.change_pct!=null&&(up?r.change_pct>0:r.change_pct<0)).sort((a,b)=>up?b.change_pct-a.change_pct:a.change_pct-b.change_pct).slice(0,10);
  mov.innerHTML=`<h2>${t('mov.h')} <small>${t('mov.s')}</small><span class="seg" role="group" aria-label="${t('mov.h')}">${['up','dn'].map(k=>`<button data-mv="${k}" aria-pressed="${k===movDir}">${t('mov.'+k)}</button>`).join('')}</span></h2>
  <ul class="kl">${list.map((r,i)=>krow(r,i,chg(r.change_pct))).join('')||`<li class="muted">-</li>`}</ul>`;
  mov.querySelectorAll('[data-mv]').forEach(b=>b.onclick=()=>{movDir=b.dataset.mv;drawMov()});
  const dp=rows.slice(0,300).filter(r=>r.hd!=null&&r.hd<=-.1).sort((a,b)=>a.hd-b.hd).slice(0,10);
  dip.hidden=!dp.length;
  dip.innerHTML=`<h2>${t('dip.h')} <small>${t('dip.s')}</small></h2><ul class="kl">${dp.map((r,i)=>krow(r,i,`<span class="pill out">${hdTxt(r.hd)}</span>`)).join('')}</ul><p class="muted fn">${t('dip.fn')}</p>`;
}
// 상세 화면 아래: 같은 업종에서 바로 위·아래 순위 회사
const simList=r=>{if(!r?.sector)return[];const g=rows.filter(x=>x.sector===r.sector),i=g.indexOf(r);return g.slice(Math.max(0,i-3),i).concat(g.slice(i+1,i+4))};
const since=s=>{const m=Math.round((s*1000-Date.now())/6e4),f=new Intl.RelativeTimeFormat(L,{numeric:'auto'});return Math.abs(m)<60?f.format(m,'minute'):Math.abs(m)<1440?f.format(Math.round(m/60),'hour'):f.format(Math.round(m/1440),'day')};

function draw(){
  const q=document.getElementById('q').value.toLowerCase();
  const T=THEMES[theme],hit=(T?rows.filter(r=>T.has(r.symbol)):rows).map((r,i)=>({r,i})).filter(({r})=>(r.name+r.symbol+(NAMES[r.symbol]||'')).toLowerCase().includes(q)&&(!onlyFav||stars.has(r.symbol)));
  if(rows.length)tw.classList.remove('w0');
  const pages=Math.max(1,Math.ceil(hit.length/SIZE));page=Math.min(page,pages-1);
  thn.hidden=!T;if(T)thn.textContent=t('th.t.note',num(hit.length));
  info.textContent=t('pageinfo',page+1,pages,num(hit.length));prev.disabled=page==0;next.disabled=page>=pages-1;
  b.innerHTML=hit.slice(page*SIZE,(page+1)*SIZE).map(({r,i})=>{
    const c=r.change_pct,on=stars.has(r.symbol);
    return `<tr data-d="${r.symbol}" tabindex="0"><td><button class="st${on?' on':''}" data-s="${r.symbol}" aria-pressed="${on}" aria-label="${esc(r.name)} ${t('tag.fav')}">${on?STAR:STARO}</button></td><td>${i+1}${T?'':move(r.symbol,1)}</td><td><div class="co">${logo(r)}<div>${nm(r)}<br><span class="sym">${NAMES[r.symbol]?`<i>${esc(r.name)} · </i>`:''}${r.symbol}</span></div></div></td><td>${FX&&rate()?`${capTxt(r.cap_usd)}<br><small class="lc">${fmt(r.cap_usd)}</small>`:fmt(r.cap_usd)}</td><td>${r.currency==='USD'&&lp(r.price)?`${lp(r.price)}<br><small class="lc">${r.price.toLocaleString(L)} USD</small>`:own(r)}</td><td class="${c>=0?'up':'dn'}">${pct(c)}</td><td>${spark(r.spark)}</td><td class="nat">${nat(r.country)}</td></tr>`}).join('');
}
// 데이터 주소: 자동 갱신이 올리는 GitHub 파일 → 예전 Worker(110개) → 같은 폴더 파일. 미리보기는 MC_SRC로 바꿔요
const SRC=window.MC_SRC||['https://raw.githubusercontent.com/tls910804/web1/marketcap-data/data.json','https://marketcap-proto.ai-call-worker.workers.dev/','data_all.json'];
// 큰 데이터(SRC[0])는 1초 뒤 한 번 더 받아 봐요. 이미 화면에 있으면 작은 예비 데이터로 바꾸지 않아요
// 업데이트 시간은 보는 사람의 시간으로
const subT=(d,n)=>{sub.textContent=t('sub',num(n),new Date(d.updated.replace(' UTC','Z').replace(' ','T')).toLocaleString(L,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}))};
// 큰 데이터를 받는 동안 상위 100곳(top.json)으로 순위표만 먼저 그려요. 못 받으면 그냥 넘어가요
async function quick(){
  try{const d=await(await fetch(SRC[0].replace(/[^/]*$/,'top.json'),{signal:AbortSignal.timeout(5000)})).json();if(rows.length||!d.rows.length)return;
    rows=d.rows;base=d.base||null;rk=Object.fromEntries(rows.map((r,i)=>[r.symbol,i+1]));by=Object.fromEntries(rows.map(r=>[r.symbol,r]));krw=d.krw||0;markets=d.markets||[];fxset(d.fx);
    subT(d,d.n);draw();pg.hidden=true}catch(e){console.warn(e)}
}
async function load(){
  if(!load.done)await quick();
  for(const[i,u]of[SRC[0],...SRC].entries()){
    if(i>1&&load.full)return;
    if(i===1)await new Promise(r=>setTimeout(r,1000));
    try{const d=await(await fetch(u)).json();if(!d.rows.length)continue;
      rows=d.rows;base=d.base||null;rk=Object.fromEntries(rows.map((r,i)=>[r.symbol,i+1]));by=Object.fromEntries(rows.map(r=>[r.symbol,r]));pg.hidden=false;
      subT(d,rows.length);krw=d.krw||0;markets=d.markets||[];cx=d.crypto||[];etf=d.etf||[];etk=d.etk||[];wbase=d.week||null;hot_=d.hot||{};fng=d.fng||null;chot=d.chot||{};fxset(d.fx);
      draw();drawCal();drawWeek();drawMap();drawMile();drawLab();if(CUR==='KRW')loadKimchi();drawWar();drawMov();drawMine();drawMy();drawKr();drawMk();drawCoin();drawEtf();cmd=d.cmd||[];drawCmd();drawFx();mineSet(d);ms.classList.remove('w0');const c0=!load.done&&new URLSearchParams(location.search).get('c');load.done=1;load.full=i<2;if(c0&&(by[c0]||XA(c0)||CMX(c0)||markets.some(x=>x.symbol===c0)))openDetail(c0);return}catch(e){console.error(e)}
  }
  sub.textContent=t('loadfail');mineSet();ms.classList.remove('w0');tw.classList.remove('w0');
}
b.onclick=e=>{const x0=e.target.closest('.st');if(!x0)return;const x=x0.dataset.s;stars.has(x)?stars.delete(x):stars.add(x);saveStars();draw();drawMine()};
// 테마·관심·검색은 한 번에 하나만. 겹치면 빈 화면이 되기 쉬워요
ths.setAttribute('aria-label',t('th.t.h'));ths.innerHTML=['all',...Object.keys(THEMES)].map(k=>`<button data-h="${k}" aria-pressed="${k==='all'}">${t('th.t.'+k)}</button>`).join('');
const setTheme=k=>{theme=k;ths.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.h===(k||'all')))};
{const h=new URLSearchParams(location.search).get('theme');if(Object.hasOwn(THEMES,h))setTheme(h)}  // 테마 검색 페이지에서 넘어온 사람은 그 테마부터
const setFav=v=>{onlyFav=v;fav.classList.toggle('on',v);fav.setAttribute('aria-pressed',v)};
ths.onclick=e=>{const k=e.target.closest('button')?.dataset.h;if(!k)return;setTheme(k==='all'||k===theme?'':k);setFav(false);q.value='';page=0;draw()};
fav.onclick=()=>{setFav(!onlyFav);setTheme('');page=0;draw()};
q.oninput=()=>{setTheme('');page=0;draw()};
prev.onclick=()=>{page--;draw();scrollTo(0,0)};next.onclick=()=>{page++;draw();scrollTo(0,0)};
