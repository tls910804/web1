// ETF 탭: 미국 상장은 순자산 순, 한국 상장(한국어 화면만)은 거래대금 순. 목록과 갈래(g), 투자하는 나라(c)는 tools/marketcap/assets.py가 만들어요
const ETG=['st','th','dv','bd','gd','wd','lv'];
// 한국 ETF는 '다른 나라'(wd) 대신 투자하는 나라별로. 미국 배당·미국 채권은 양쪽에 다 나와요
const ETC={us:'미국',cn:'중국·홍콩',jp:'일본',in:'인도',eu:'유럽',ot:'그 밖의 나라',gl:'여러 나라'};
let etK=false,etG='',etQ='',etN=100;
// 한국 ETF는 로고 그림이 없어서 첫 글자만
const elogo=x=>x.currency?`<span class="logo" aria-hidden="true">${esc(x.name[0])}</span>`:logo(x);
function drawEtf(){
  const box=document.getElementById('etf');
  if(!etf.length){box.innerHTML=`<section class="card"><p class="muted" style="margin:0">${t('et.empty')}</p></section>`;return}
  if(!document.getElementById('etl')){
    box.innerHTML=`${LANG==='ko'&&etk.length?`<div class="seg ets" role="group" aria-label="ETF"><button data-k="">미국 ETF</button><button data-k="1">한국 ETF</button></div>`:''}
    <div class="bar"><input id="etq" type="search" placeholder="${t('et.q')}" aria-label="${t('et.q')}"></div><div id="etc" class="chips" role="group" aria-label="ETF"></div><p class="cmn" id="etn"></p>
    <div class="tw rkt ett"><table><thead><tr><th hidden></th><th>#</th><th>ETF</th><th id="eth"></th><th>${t('c.price')}</th><th>${t('th.today')}</th></tr></thead><tbody id="etl"></tbody></table></div><button class="more" id="etm"></button>`;
    box.onclick=e=>{const b=e.target.closest('button');if(!b)return;
      if(b===etm)etN+=100;else{if(b.dataset.k!=null){etK=!!b.dataset.k;etG=''}else etG=b.dataset.h;etN=100}
      etRows()};
    etq.oninput=()=>{etQ=etq.value;etN=100;etRows()};
  }
  etRows();
}
function etRows(){
  const all=etK?etk:etf,q=etQ.toLowerCase().replace(/ /g,''),l=all.filter(x=>(!etG||x.g===etG||x.c===etG)&&(x.symbol+x.name).toLowerCase().replace(/ /g,'').includes(q));
  document.querySelectorAll('.ets button').forEach(b=>b.setAttribute('aria-pressed',!!b.dataset.k===etK));
  etc.innerHTML=['',...(etK?['st',...Object.keys(ETC),...ETG.filter(g=>g!=='st'&&g!=='wd')]:ETG).filter(g=>all.some(x=>x.g===g||x.c===g))].map(g=>`<button data-h="${g}" aria-pressed="${g===etG}">${etK&&ETC[g]?ETC[g]:g==='st'&&etK?'한국 주식':t(g?'et.'+g:'th.t.all')}</button>`).join('');
  etn.textContent=t(etK?'et.kn':'et.fn',num(all.length));eth.textContent=t(etK?'et.vol':'et.cap');
  // 앞의 빈 칸은 세계 순위 표(별)와 칸 모양을 맞추려고 둔 거예요
  etl.innerHTML=l.slice(0,etN).map((x,i)=>`<tr data-d="${esc(x.symbol)}" tabindex="0"><td hidden></td><td>${i+1}</td><td><div class="co">${elogo(x)}<div>${etK?`<span class="ekn">${esc(x.name)}</span>`:`${esc(x.symbol)}${x.fee!=null?` <small class="fee">${t('etf.fee',num(x.fee,2))}</small>`:''}`}<br><span class="sym">${esc(etK?x.symbol.replace('.KS',''):x.name)}</span></div></div></td><td>${etK?capTxt(x.vol/krw):capD(x.cap_usd)}</td><td>${etK?own(x):`${lp(x.price)||px(x.price)}${lp(x.price)?` <small class="lc">${px(x.price)}</small>`:''}`}</td><td class="${x.change_pct>0?'up':x.change_pct<0?'dn':''}">${pct(x.change_pct)}</td></tr>`).join('')||`<tr><td colspan="6" class="ce">${t('et.none')}</td></tr>`;
  etm.hidden=l.length<=etN;etm.textContent=t('et.more',num(Math.min(100,l.length-etN)));
}
