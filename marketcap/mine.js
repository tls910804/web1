// 내 주식 성적표 (세계 순위 탭 맨 위). 자료는 app.js가 받은 것을 mineSet으로 넘겨받아요. 글자는 i18n.js의 MS_TEXT
// 사이트 코드와 이름이 겹쳐도 덮어쓰지 않게 통째로 감싸요
(()=>{
const{split,since,onDay,merge}=MINE_CALC;
const H=document.getElementById('ms');if(!H.shadowRoot){const e=H.querySelector('template');H.attachShadow({mode:'open'}).append(e.content);e.remove()}// 오래된 브라우저
const tr=(k,...a)=>t('ms.'+k,...a),KO=LANG==='ko',ME=CUR,SP=/^(ja|zh)$/.test(LANG)?'':' ';
const Q=H.shadowRoot,$=s=>Q.querySelector(s),KEY='mc-mine',MAXQ=1e7;
// 아이콘: Lucide (shadcn/ui 기본)
const IC={plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',down:'<path d="m6 9 6 6 6-6"/>',x:'<path d="M18 6 6 18M6 6l12 12"/>',search:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',up:'<path d="M22 7 13.5 15.5l-5-5L2 17"/><path d="M16 7h6v6"/>',fx:'<path d="M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4"/>',share:'<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13"/>'};
const ic=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;Q.querySelectorAll('[data-x]').forEach(b=>{b.innerHTML=ic('x');b.setAttribute('aria-label',t('close'))});Q.querySelectorAll('[data-t]').forEach(e=>e.textContent=tr(e.dataset.t));$('.card').setAttribute('aria-label',tr('h'));$('#pic').alt=tr('h');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=(v,d=0)=>v.toLocaleString(L,{maximumFractionDigits:d});
const CENT=!['KRW','JPY','IDR'].includes(ME),Z=CENT?.005:.5,z=v=>Math.abs(v)<Z;// 이보다 작으면 0으로 보여요
const won=v=>{v=Math.abs(v);if(!KO){const o={style:'currency',currency:ME};return new Intl.NumberFormat(L,v>=1e6?{...o,notation:'compact',maximumSignificantDigits:4}:CENT&&v<1000?{...o,minimumFractionDigits:v%1?2:0,maximumFractionDigits:2}:{...o,maximumFractionDigits:0}).format(v)}
  if(v<9999.5)return num(Math.round(v))+'원';if(v>=99999500)return num(v/1e8,2)+'억 원';if(v>=999500)return num(v/1e4)+'만 원';
  const k=Math.round(v/1e3),m=Math.floor(k/10);return m+'만'+(k%10?` ${k%10}천`:'')+' 원'};
const sg=v=>z(v)?won(0):(v>0?'+':'−')+won(v),cls=v=>z(v)?'':v>0?'up':'dn',pc=v=>(Math.abs(v)<.005?'':v>0?'+':'−')+Math.abs(v).toLocaleString(L,{minimumFractionDigits:2,maximumFractionDigits:2})+'%';
const LOC={ko:['005930.KS','000660.KS'],ja:['7203.T','6758.T'],zh:['0700.HK','600519.SS'],es:['ITX.MC','SAN.MC'],id:['BBCA.JK','BBRI.JK']}[LANG]||['MSFT','GOOGL'],POP=[...LOC,'NVDA','TSLA','AAPL','BTC-USD'];
let D,err,by={},mine=[],lost=[],more=false,every=false,pane='earn',mode='day',sel=null,when='';
const sane=l=>l.filter(x=>typeof x?.s==='string'&&x.q>=0&&x.q<=MAXQ);
try{mine=sane(JSON.parse(localStorage.getItem(KEY))||[])}catch{}// lost = 저장돼 있지만 지금 자료에 값이 없는 주식. 지우지 않아요
const name=r=>r.coin?cname(r):NAMES[r.symbol]||r.name.replace(/,?\s+(Inc\.?|Corporation|Corp\.?|Company|Co\.,? ?Ltd\.?|Ltd\.?|Limited|plc|PLC|N\.V\.|S\.A\.|AG|SE)$/,'');
const code=r=>r.coin?tick(r):r.symbol.replace(/\.K[SQ]$/,''),qty=(r,q)=>r.coin?(KO?num(q,8)+'개':num(q,8)+' '+tick(r)):tr(q===1?'sh1':'sh',num(q,8));
const jo=(w,a,b)=>KO?josa(w,a,b):w;// 은/는, 이/가는 한국어만
const josa=(w,a,b)=>{const c=w.charCodeAt(w.length-1)-44032;return w+(c>=0&&c<11172?(c%28?a:b):b)};
const logo=r=>`<span class="logo" aria-hidden="true">${esc(name(r)[0])}<img src="https://financialmodelingprep.com/image-stock/${encodeURIComponent(r.coin?r.symbol.replace(/\d*-USD$/,'USD'):r.symbol)}.png" alt="" onload="this.style.background='#fff'" onerror="this.remove()"></span>`;
const calc=(m=mode)=>{const l=mine.map((x,i)=>{if(!x.q)return;const r=by[x.s],g=m==='day'?split(r,x.q,D.fx,ME):since(r,x,D.fx,ME);return g&&{x,i,r,...g}}).filter(Boolean),S=k=>l.reduce((a,o)=>a+o[k],0);return{l,value:S('value'),before:S('before'),stock:S('stock'),rate:S('rate'),day:S('day')}};
const rate=o=>o.before?o.day/o.before*100:0;
function say(c){if(!c.l.length)return'';const best=[...c.l].sort((a,b)=>b.day-a.day),b=best[0],w=best.at(-1),min=1e3/D.fx.KRW.p*D.fx[ME].p,big=Math.min(Math.abs(c.stock),Math.abs(c.rate))>=Math.max(min,Math.abs(c.stock)*.1),who=r=>esc(jo(name(r),'이','가'));
  if(big&&c.stock*c.rate<0)return c.stock>0?tr(c.day>=0?'s1':'s2',won(c.rate)):tr(c.day<0?'s3':'s4',won(c.rate));
  if(c.l.length>1&&b.day>=Z&&c.day>=0)return tr('best',who(b.r));if(c.l.length>1&&w.day<=-Z&&c.day<0)return tr('worst',who(w.r));return''}

// ---- 화면 ----
// cur = 펼친 주식(mine 안의 그것). 고치면 바로 저장돼요. gone = 방금 뺀 주식(되돌리기)
let cur=null,note='',ask=0,gone=null,gt;
const GAIN=(x,m)=>x.q?m==='day'?split(by[x.s],x.q,D.fx,ME):since(by[x.s],x,D.fx,ME):null,gn=g=>`${sg(g.day)} (${pc(rate(g))})`;
const rowIn=x=>{const r=by[x.s],g=GAIN(x,mode),p=r.change_pct||0;return`${logo(r)}<span class="wn"><b>${esc(name(r))}</b><span>${x.q?qty(r,x.q):esc(code(r))}${x.d?' · '+new Date(x.d+'T00:00').toLocaleDateString(L,{year:'2-digit',month:'numeric',day:'numeric'}):''}</span></span><span class="num">${x.q?`<b>${won(split(r,x.q,D.fx,ME).value)}</b>`:`<b class="${cls(p)}">${pc(p)}</b>`}${!x.q?'':g?`<span class="${cls(g.day)}">${gn(g)}</span>`:`<span class="go">${tr('setd')}</span>`}</span>`};
const QS=r=>r.coin?[.1,1,10]:[1,10,100],AGO=[[30,'a1'],[365,'a2'],[1095,'a3']];
const res=x=>['day','all'].map(m=>[m,GAIN(x,m)]).filter(y=>y[1]).map(([m,g])=>`<div class="res"><span>${tr(m==='day'?'day':'far')}</span><b class="${cls(g.day)}">${gn(g)}</b></div>`).join('');
const editor=x=>{const r=by[x.s];return`<div class="ed"><label for="n">${tr(r.coin?'lc':'ls')}</label><div class="qty"><button class="btn out" data-d="-1" aria-label="${tr('dec')}">${ic('minus')}</button><div class="nq"><input id="n" type="number" inputmode="decimal" min="0" max="${MAXQ}" step="any" placeholder="0" value="${x.q||''}"><div class="qk">${QS(r).map(v=>`<button data-n="${v}" aria-pressed="${x.q===v}" aria-label="${qty(r,v)}">${num(v,1)}${KO?r.coin?'개':'주':''}</button>`).join('')}</div></div><button class="btn out" data-d="1" aria-label="${tr('inc')}">${ic('plus')}</button></div>
   <div id="nx" class="nx" ${x.q||x.d?'':'hidden'}><label for="d">${tr('bd')} <span class="m">${tr('opt')}</span></label><div class="qk">${AGO.map(([n,k])=>`<button data-g="${n}" aria-pressed="${x.d===iso(-n)}">${tr(k)}</button>`).join('')}</div><div class="date"><input id="d" type="date" min="${iso(-5*365+7)}" max="${iso(0)}" value="${x.d||''}"><button class="btn gh" data-a="clear" ${x.d?'':'hidden'}>${tr('clr')}</button></div>
   <div id="buy" class="nx" ${x.d?'':'hidden'}><label for="p">${tr(r.coin?'pc':'ps',esc(CN(r.currency)))}</label><input id="p" type="number" inputmode="decimal" min="0" step="any" value="${x.p||''}"></div><p class="fn" id="bn" aria-live="polite">${note||(x.d?'':tr('b0'))}</p></div><div id="gain">${res(x)}</div>
   <div class="foot"><button class="btn out red" data-r="${esc(x.s)}">${tr('del')}</button><button class="btn pri" data-a="done">${tr('done')}</button></div></div>`};
const item=x=>`<li${x===cur?' class="on"':''}><div class="rw"><button class="row" data-e="${esc(x.s)}" aria-expanded="${x===cur}">${rowIn(x)}</button><button class="btn gh icon rm" data-r="${esc(x.s)}" aria-label="${esc(tr('rm',name(by[x.s])))}">${ic('x')}</button></div>${x===cur?editor(x):''}</li>`;
const undo=()=>gone?`<div class="un" role="status"><span>${esc(tr('gone',jo(name(by[gone.x.s]),'을','를')))}</span><button class="btn gh" data-a="undo">${tr('undo')}</button></div>`:'';
const has=()=>mine.some(x=>x.q);
// 두 개 이상이면 목록 위에 합친 금액을 보여요. 하루 동안이면 하루 변화, 산 뒤로면 산 날을 넣은 것들의 수익도 같이
const tot=()=>{const n=mine.filter(x=>x.q).length,many=mine.length>1;if(!n)return many?`<p class="fn">${tr('tot0')}</p>`:'';
  const a=calc('day'),c=mode==='day'?a:calc(),sum=many?`<div class="ta"><span>${tr('tot')}</span><b>${won(a.value)}</b></div>`:'',part=many&&n<mine.length?`<p class="fn">${tr('totn',n)}</p>`:'';
  if(mode==='day')return sum+(many?`<div class="res"><span>${tr('day')}</span><b class="${cls(a.day)}">${gn(a)}</b></div>`:'')+part;
  return sum+(!c.l.length?`<p class="fn">${tr('nodate')}</p>`:n>1?`<div class="res"><span>${tr('allp')}</span><b class="${cls(c.day)}">${gn(c)}</b></div>${n>c.l.length?`<p class="fn">${tr('only',c.l.length)}</p>`:''}`:'')+part};
const list=()=>{const l=[...mine].reverse(),v=every||l.length<=4?l:l.filter((x,i)=>i<3||x===cur);return`<div class="my"><div class="mh"><h2>${tr('own')}</h2><div class="tabs mode" role="group" aria-label="${tr('period')}" ${has()?'':'hidden'}><button data-w="day" aria-pressed="${mode==='day'}">${tr('day')}</button><button data-w="all" aria-pressed="${mode==='all'}">${tr('all')}</button></div><button class="btn out icon" data-a="share" aria-label="${tr('shr')}" ${calc().before?'':'hidden'}>${ic('share')}</button></div><div id="tot">${tot()}</div>${undo()}<ul>${v.map(item).join('')}</ul>${v.length<l.length?`<button class="btn out wide" data-a="every">${tr('see',l.length)}</button>`:''}<button class="btn out wide" data-a="add">${ic('plus')}${tr('addb')}</button><p class="fn">${tr('tap')}</p><div id="acc">${ACC()}</div></div>`};
const det=()=>{const c=calc(),f=c.l.some(o=>o.r.currency!==ME),t=say(c),dk=cls(c.day);
  return`${c.l.length?`<div class="sum ${f?'two':''}"><div><p class="total">${won(c.value)}</p><p class="chg"><span class="${dk}">${sg(c.day)}</span><span class="badge ${dk}">${pc(rate(c))}</span></p>${t?`<p class="m" style="margin-top:6px">${t}</p>`:''}</div>
   ${f?`<div class="split"><div><span>${ic('up')}${tr('stock')}</span><b class="${cls(c.stock)}">${sg(c.stock)}</b></div><div><span>${ic('fx')}${tr('fx')}</span><b class="${cls(c.rate)}">${sg(c.rate)}</b></div></div>`:''}</div>`:''}<div class="body"><div class="tabs" role="tablist" aria-label="${tr('det')}">${PANES.map(([k,n])=>`<button role="tab" id="tb-${k}" data-p="${k}" aria-selected="${k===pane}" aria-controls="pane" tabindex="${k===pane?0:-1}">${n}</button>`).join('')}</div><div class="pane" id="pane" role="tabpanel" aria-labelledby="tb-${pane}">${pane==='earn'?earn():divs()}</div><p class="fn">${tr('at',when)}${SP}${tr(mode==='day'?'n1':'n2')}</p></div>`};
function earn(){const now=Date.now()/1000,day=t=>{const d=new Date(t*1000);return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5},l=mine.map(x=>by[x.s]).filter(r=>r.earn&&day(r.earn)>=day(now)).sort((a,b)=>a.earn-b.earn);
  return l.length?`<ul>${l.map(r=>{const n=day(r.earn)-day(now),d=new Date(r.earn*1000);return`<li class="ev">${logo(r)}<span class="wn"><b>${esc(name(r))}</b><span>${d.toLocaleDateString(L,{month:'long',day:'numeric'})}</span></span><span class="badge">${n?n===1?tr('tmr'):tr('ind',n):tr('today')}</span></li>`}).join('')}</ul><p class="fn">${tr('en')}</p>`:`<p class="fn">${tr('e0')}</p>`}
const MON=(i,k)=>new Date(2026,i,1).toLocaleDateString(L,{month:LANG==='zh'?'short':k}),pays=r=>r.dp?.[2];
function divs(){if(!mine.some(x=>x.q))return`<p class="fn">${tr('dq0')}</p>`;const m=Array.from({length:12},()=>[]);for(const x of mine){const r=by[x.s],t={};for(const[k,v]of pays(r)||[])t[k]=(t[k]||0)+v/D.fx[r.currency].p*D.fx[ME].p*x.q;for(const k in t)if(t[k])m[k-1].push([r,t[k]])}
  const s=m.map(l=>l.reduce((a,x)=>a+x[1],0)),T=s.reduce((a,b)=>a+b,0),no=mine.filter(x=>x.q).map(x=>by[x.s]).filter(r=>!pays(r)&&(r.div||r.etf)).map(r=>esc(name(r))),nn=no.length?`<p class="fn">${tr('dq',no.join(', '))}</p>`:'';if(!T)return nn||`<p class="fn">${tr('d0')}</p>`;const mx=Math.max(...s);if(sel==null||!s[sel])sel=s.indexOf(mx);
  const one=mine.filter(x=>{if(!x.q)return;const v=(pays(by[x.s])||[]).map(y=>y[1]).sort((a,b)=>a-b);return v.length>2&&v.at(-1)>3*v[v.length>>1]}).map(x=>esc(name(by[x.s])));
  return`<p class="av">${tr('av',won(T/12))}</p><p class="m">${tr('yr',won(T))}</p><div class="bars" role="group" aria-label="${tr('dg')}">${s.map((v,i)=>`<button data-m="${i}" aria-pressed="${i===sel}" aria-label="${MON(i,'long')} ${won(v)}"><i class="${v?'':'z'}" ${v?`style="height:${Math.max(6,v/mx*84)}px"`:''}></i>${MON(i,'short').slice(0,3)}</button>`).join('')}</div>
   <div class="mon"><b>${MON(sel,'long')} ${won(s[sel])}</b><ul>${m[sel].sort((a,b)=>b[1]-a[1]).map(([r,v])=>`<li><span>${esc(name(r))}</span><span>${won(v)}</span></li>`).join('')}</ul></div>${one.length?`<p class="fn">${tr('one',one.join(', '))}</p>`:''}${nn}<p class="fn">${tr('dn')}</p>`}
const dd=d=>new Date(d+'T00:00').toLocaleDateString(L,{year:'numeric',month:KO?'long':'short',day:'numeric'});
const PANES=['earn','div'].map(k=>[k,tr(k)]);
const lostn=()=>lost.length&&D?`<span style="display:block">${tr('lost',lost.length)}</span>`:'';
const chip=r=>`<button class="pk" data-q="${esc(r.symbol)}">${logo(r)}${esc(name(r))}</button>`;
function draw(){const v=$('#view');
  if(!mine.length){v.innerHTML=`<div class="first">${D?undo():''}<h2>${tr('fh')}</h2><p class="m">${err?tr('err'):tr('fs')}${lostn()}</p><div class="pks">${D?POP.filter(s=>by[s]).map(s=>chip(by[s])).join(''):POP.map(()=>'<span class="pk sk"></span>').join('')}</div><button class="btn out wide" data-a="add" ${D?'':'disabled'}>${ic('search')}${tr('fb')}</button>${acc==='out'?`<p class="fn">${tr('kq')} <button class="lk" data-a="login">${tr('kg')}</button></p>`:''}</div>`;return}
  if(!D){v.innerHTML=`<div class="head"><div><h2>${tr('own')}</h2>${err?`<p class="m">${tr('err')}</p>`:''}</div></div><div class="sum" ${err?'hidden':''} aria-hidden="true"><div class="sk" style="width:44%;height:34px"></div><div class="sk" style="width:60%"></div><div class="sk" style="height:62px"></div></div>`;return}
  const left=POP.filter(s=>by[s]&&!mine.some(x=>x.s===s));
  v.innerHTML=`${lost.length?`<p class="m s lo">${lostn()}</p>`:''}${list()}${mine.length<3&&left.length?`<div class="mo"><span class="m">${tr('lmo')}</span><div class="pks">${left.map(s=>chip(by[s])).join('')}</div></div>`:''}
   ${more?`<div class="det" tabindex="-1">${det()}</div>`:''}
   <button class="more" data-a="more" aria-expanded="${more}">${more?tr('less'):tr('lopen')}${ic('down')}</button>`}
// 개수를 적으면 산 날이, 산 날을 고르면 산 값이 나와요. 한번 나온 칸은 지우고 다시 쓰는 동안 숨기지 않아요
const next=()=>{const n=$('#nx');if(cur.q&&n.hidden){n.hidden=false;n.scrollIntoView({block:'nearest'})}};
// 쓰는 중에는 입력칸을 그대로 두고 숫자만 바꿔요 (다시 그리면 자판이 닫혀요)
function live(){next();$('li.on .row').innerHTML=rowIn(cur);$('#gain').innerHTML=res(cur);$('#tot').innerHTML=tot();$('.my .mode').hidden=!has();face();$('[data-a=share]').hidden=!calc().before;Q.querySelectorAll('[data-n]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.n===cur.q));Q.querySelectorAll('[data-g]').forEach(b=>b.setAttribute('aria-pressed',$('#d').value===iso(-b.dataset.g)));Q.querySelectorAll('.my [data-w]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.w===mode));if($('.det'))$('.det').innerHTML=det()}
const put0=(k,v)=>{try{localStorage.setItem(k,v)}catch{}},got=k=>{try{return localStorage.getItem(k)}catch{return null}};
// auto: 사람이 고친 게 아니라 환율만 다시 받은 것. 고친 때를 바꾸지 않아요
const save=auto=>{put0(KEY,JSON.stringify([...mine,...lost]));if(!auto){put0(KEY+'-at',Date.now());push()}};
// ---- 계정에 저장 ---- acc: ''(아직 모름) out(로그인 안 함) ok fail. uid: 목록을 맞춘 계정
let acc='',uid=null,pt;
const ACC=()=>!window.MCAuth?'':acc==='out'?has()?`<div class="keep"><b>${tr('kh')}</b><p>${tr('ks')}</p><button class="btn pri" data-a="login">${t('login')}</button></div>`:'':acc?`<p class="fn" role="status">${tr(acc==='ok'?'kok':'kno')}</p>`:'';
const face=()=>{const e=$('#acc');if(e)e.innerHTML=ACC()};
const send=async()=>{clearTimeout(pt);pt=0;const u=uid,ok=await MCAuth.saveMine(u,[...mine,...lost].slice(0,300),+got(KEY+'-at')||0);if(uid===u){acc=ok?'ok':'fail';face()}};
const push=()=>{if(!uid){face();return}clearTimeout(pt);pt=setTimeout(send,800)};
addEventListener('pagehide',()=>{if(pt)send()});
addEventListener('mc-auth',e=>{if(e.detail.user)return;uid=null;acc='out';draw()});
addEventListener('mc-mine',e=>{const{uid:u,cloud,fail}=e.detail;if(fail){acc='fail';face();return}
  const l=[...mine,...lost],by0=got(KEY+'-by'),c=cloud&&{list:sane(cloud.list),at:cloud.at},n=merge(l,+got(KEY+'-at')||0,by0,c,u),same=c&&JSON.stringify(n)===JSON.stringify(c.list);
  if(by0&&by0!==u&&l.length)put0(KEY+'-old',JSON.stringify(l));// 다른 계정의 목록은 지우지 않고 옆에 남겨 둬요
  const s=cur?.s;mine=D?n.filter(x=>by[x.s]):n;lost=D?n.filter(x=>!by[x.s]):[];cur=mine.find(x=>x.s===s)||null;gone=null;if(!mine.some(x=>x.d))mode='day';
  uid=u;acc='ok';put0(KEY,JSON.stringify(n));put0(KEY+'-by',u);if(same)put0(KEY+'-at',c.at);else{put0(KEY+'-at',Date.now());if(n.length||c)send()}
  if(D)reRate();draw()});

const open=x=>{cur=x;note='';ask++;draw();const e=$('li.on');if(e)e.scrollIntoView({block:'nearest'})};
const put=s=>{gone=null;let x=mine.find(x=>x.s===s);if(!x){x={s,q:0};mine.push(x);save()}if($('#add').open)$('#add').close();open(x)};
const setQ=v=>{cur.q=v>0?+Math.min(MAXQ,v).toFixed(8):0;save();live()};
const drop=s=>{const i=mine.findIndex(x=>x.s===s);gone={x:mine[i],i};mine.splice(i,1);if(gone.x===cur)cur=null;if(!mine.some(x=>x.d))mode='day';sel=null;if(!mine.length)more=every=false;save();draw();$('[data-a=undo]').focus({preventScroll:true});clearTimeout(gt);gt=setTimeout(()=>{gone=null;$('.un')?.remove()},1e4)};
// ---- 이름 찾는 창 ----
const opt=r=>`<button class="opt" data-s="${esc(r.symbol)}">${logo(r)}<span class="wn"><b>${esc(name(r))}</b><span>${esc(code(r))}${r.coin?' · '+tr('coin'):''}</span></span></button>`;
function find(){const q=$('#q').value.trim().toLowerCase(),z=q.replace(/\s/g,''),o=$('#opts');if(!z){$('#lab').textContent=tr('pop');o.innerHTML=POP.filter(s=>by[s]).map(s=>opt(by[s])).join('');return}
  const hit=r=>{const n=[name(r),r.name].map(x=>x.toLowerCase()),c=code(r).toLowerCase();return c===z||n.includes(q)?4:n.some(x=>x.replace(/ /g,'').startsWith(z))?3:c.startsWith(z)?2:r.key.includes(z)?1:0};
  const f=Object.values(by).map(r=>[hit(r),r]).filter(x=>x[0]).sort((a,b)=>b[0]-a[0]||b[1].cap_usd-a[1].cap_usd).slice(0,6);$('#lab').textContent=tr('hit');o.innerHTML=f.map(x=>opt(x[1])).join('')||`<p>${tr('none')}</p>`}
function openFind(){$('#addh').textContent=tr('addb');$('#addb').innerHTML=`<div class="in">${ic('search')}<input id="q" type="search" autocomplete="off" placeholder="${tr('ph')}" aria-label="${tr('ph')}"></div><p class="lab" id="lab"></p><div class="opts" id="opts"></div>`;$('#q').oninput=find;$('#q').onkeydown=e=>{if(e.key==='Enter')$('#opts .opt')?.click()};find();if(!$('#add').open)$('#add').showModal();$('#q').focus()}
const iso=n=>new Date(Date.now()+n*864e5-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10),CN=c=>!KO?c:({KRW:'원',USD:'달러',JPY:'엔',EUR:'유로',CNY:'위안',HKD:'홍콩달러',GBP:'파운드'}[c]||c);
const chs={},ch=(s,rg)=>chs[s+rg]??=fetch(`${API}/chart?s=${encodeURIComponent(s)}&r=${rg}`).then(r=>{if(!r.ok)throw 0;return r.json()}).then(d=>{if(!d.c?.length)throw 0;return d}).catch(e=>{delete chs[s+rg];throw e});
// 산 날의 값과 환율. 1년 안쪽은 그날 값, 그 전은 그 주 값(서버가 주마다 하나씩만 줘요)
const near=d=>d>iso(-355),rng=d=>near(d)?'1y':'5y';
// 그날 돈 c 1단위가 내 돈으로 얼마였나. 기록이 없으면 0
async function rateOn(c,d){if(c===ME)return 1;const one=async k=>k==='USD'?1:onDay(await ch(k+'=X',rng(d)),d)?.c||0,[a,b]=await Promise.all([one(ME),one(c)]);return a&&b?a/b:0}
// 언어를 바꿔 돈이 달라졌으면 산 날 환율을 새로 받아요
async function reRate(){const l=mine.filter(x=>x.d&&x.c!==ME);if(!l.length)return;await Promise.all(l.map(async x=>{try{const w=await rateOn(by[x.s].currency,x.d);if(w)Object.assign(x,{w,c:ME})}catch{}}));save(1);draw()}
async function pickDay(d){const x=cur,r=by[x.s],k=++ask,say=s=>{note=s;if($('#bn'))$('#bn').textContent=s},off=()=>{for(const k of['d','p','w','c'])delete x[k];save()},show=()=>{if(cur!==x)return;$('#p').value=x.p||'';const b=$('#buy'),n=b.hidden&&x.d;b.hidden=$('[data-a=clear]').hidden=!x.d;live();if(n)b.scrollIntoView({block:'nearest'})};
  off();if(!d||d<$('#d').min||d>$('#d').max){say(d?tr('b5'):tr('b0'));return show()}
  say(tr('bw'));show();
  try{const[a,w]=await Promise.all([ch(r.symbol,rng(d)),rateOn(r.currency,d)]);if(k!==ask||cur!==x)return;const v=onDay(a,d);if(!v||!w)return say(tr('bn'));
    Object.assign(x,{d,p:+(v.c*(/^(GBp|ZAc|ILA)$/.test(a.cur)?.01:1)).toPrecision(6),w,c:ME});mode='all';save();const vd=new Date(v.t*1000).toISOString().slice(0,10);
    say((near(d)?vd===d?tr('f1'):tr('f2',dd(vd)):tr('f3'))+SP+tr('fx2'));show()
  }catch{if(k===ask&&cur===x)say(tr('bf'))}}
const ACT={add:openFind,login:()=>window.MCAuth?.login(),more(){more=!more;draw();$('.more').focus({preventScroll:true})},every(){every=true;draw()},done(){const s=cur.s;open(null);$(`[data-e="${s}"]`)?.focus({preventScroll:true})},
  undo(){clearTimeout(gt);const{x,i}=gone;gone=null;if(!mine.some(y=>y.s===x.s))mine.splice(i,0,x);save();draw();$(`[data-e="${x.s}"]`)?.focus({preventScroll:true})},
  clear(){$('#d').value='';pickDay('')},async share(){await pic();$('#shr').showModal()}};
Q.addEventListener('input',e=>{const v=+e.target.value;if(e.target.id==='n')setQ(v);if(e.target.id==='p'){cur.p=v>0?v:0;save();live()}});
Q.addEventListener('change',e=>{if(e.target.id==='d')pickDay(e.target.value)});
Q.addEventListener('click',e=>{const T=k=>e.target.closest(k);let b;if((b=T('[data-a]')))return ACT[b.dataset.a]();if((b=T('[data-s]')))return put(b.dataset.s);if((b=T('[data-q]')))return put(b.dataset.q);if((b=T('[data-r]')))return drop(b.dataset.r);
  if((b=T('[data-e]'))){const s=b.dataset.e;open(cur?.s===s?null:mine.find(x=>x.s===s));$(`[data-e="${s}"]`).focus({preventScroll:true});return}
  if((b=T('[data-w]'))){mode=b.dataset.w;draw();$(`[data-w=${mode}]`).focus({preventScroll:true});return}if((b=T('[data-p]'))){pane=b.dataset.p;draw();$('#tb-'+pane).focus({preventScroll:true});return}if((b=T('[data-m]'))){sel=+b.dataset.m;draw();$(`[data-m="${sel}"]`).focus({preventScroll:true});return}
  if((b=T('[data-n]'))){$('#n').value=b.dataset.n;return setQ(+b.dataset.n)}if((b=T('[data-d]'))){setQ(cur.q+b.dataset.d*(by[cur.s].coin?.1:1));$('#n').value=cur.q||'';return}if((b=T('[data-g]'))){const d=iso(-b.dataset.g);$('#d').value=d;return pickDay(d)}
  if(T('[data-x]')||e.target.tagName==='DIALOG')e.target.closest('dialog').close()});
Q.addEventListener('keydown',e=>{if(!e.target.closest('[role=tab]')||!/^Arrow(Left|Right)$/.test(e.key))return;const i=PANES.findIndex(p=>p[0]===pane);pane=PANES[(i+1)%2][0];draw();$('#tb-'+pane).focus()});

// ---- 공유 그림 ----
async function pict(show){await document.fonts.load('700 60px "Pretendard Variable"',tr('h')).catch(()=>{});const c=calc(),p=rate(c),W=1080,v=document.createElement('canvas');v.width=W;const l=[...c.l].filter(o=>o.before).sort((a,b)=>rate(b)-rate(a)).slice(0,3),H=v.height=800+l.length*132;const x=v.getContext('2d'),F=(w,s)=>x.font=`${w} ${s}px "Pretendard Variable",Pretendard,sans-serif`;
  const T=(s,X,y,w,z,col,al='left',max=W-280)=>{F(w,z);while(x.measureText(s).width>max)F(w,--z);x.fillStyle=col;x.textAlign=al;x.fillText(s,X,y)},col=v=>Math.round(v*100)===0?'#52525b':v>0?'#d3291f':'#0070d9';
  x.fillStyle='#f4f4f5';x.fillRect(0,0,W,H);x.beginPath();x.roundRect(60,60,W-120,H-200,32);x.fillStyle='#fff';x.fill();x.strokeStyle='#e4e4e7';x.lineWidth=2;x.stroke();
  T(tr('h'),130,170,600,46,'#09090b');T(tr(mode==='day'?'day':'allp'),130,232,500,36,'#71717a');T(pc(p),126,385,700,120,col(p));if(show)T(`${sg(c.day)} · ${tr('nowv',won(c.value))}`,130,462,600,40,'#3f3f46');
  l.forEach((o,i)=>{const y=600+i*132;x.fillStyle='#e4e4e7';x.fillRect(130,y-80,W-260,2);T(i+1,130,y+8,600,40,'#a1a1aa');T(name(o.r),190,y+8,600,46,'#09090b','left',470);T(pc(rate(o)),W-130,y+8,600,46,col(rate(o)),'right')});
  T('langshorts.com/marketcap',W/2,H-62,600,36,'#52525b','center');return new Promise(r=>v.toBlob(r,'image/png'))}
let blob;const pic=async()=>{blob=await pict($('#amt').checked);URL.revokeObjectURL($('#pic').src);$('#pic').src=URL.createObjectURL(blob)};$('#amt').onchange=pic;
$('#send').onclick=async()=>{const f=new File([blob],KO?'내주식성적표.png':'my-stocks.png',{type:'image/png'});if(navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]})}catch{}return}const a=document.createElement('a');a.href=$('#pic').src;a.download=f.name;a.click()};

// app.js가 자료를 받을 때마다 불러요. 환율이 없는 작은 예비 자료면 계산할 수 없어요
window.mineSet=d=>{if($('#add').open)return;
  if(!d?.fx?.[ME]||!d.fx.KRW){if(!D){err=true;draw()}return}
  const b={};for(const r of [...(d.crypto||[]).map(r=>({...r,coin:1,currency:'USD'})),...(d.etf||[]).map(r=>({...r,etf:1,currency:'USD'})),...d.rows])if(d.fx[r.currency]&&r.price){r.key=(name(r)+r.name+code(r)).toLowerCase().replace(/ /g,'');b[r.symbol]=r}
  by=b;D=d;err=false;const n=mine.length,all=[...mine,...lost];mine=all.filter(x=>by[x.s]);lost=all.filter(x=>!by[x.s]);if(!mine.includes(cur))cur=null;if(gone&&!by[gone.x.s])gone=null;reRate()
  when=new Date(d.updated.replace(' UTC','Z').replace(' ','T')).toLocaleString(L,{month:'long',day:'numeric',hour:'numeric',minute:'2-digit'});if(mine.length!==n||!$('#view').contains(Q.activeElement))draw()};
draw();
})();
