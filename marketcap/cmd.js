// 원자재 탭: 에너지·금속·농산물. 값은 markets.py의 fetch_cmd가 data.json의 cmd에 넣어요 (센트로 거래하는 것도 달러로 바뀌어 와요)
// 거래 단위: [얼마만큼인지, 익숙한 단위, 이름(ko|en|ja|zh|es|id)]. 가스는 열량으로 거래해서 부피는 어림값이에요
const CMT={
 bbl:[158.987,'L','1배럴당|per barrel|1バレル|每桶|por barril|per barel'],
 gal:[3.785,'L','1갤런당|per gallon|1ガロン|每加仑|por galón|per galon'],
 mmbtu:[28.3,'m³','약 28㎥당|per MMBtu|約28㎥|每约28㎥|por ≈28 m³|per ≈28 m³'],
 mwh:[95,'m³','1,000kWh당|per MWh|1,000kWh|每1,000kWh|por 1.000 kWh|per 1.000 kWh'],
 oz:[31.1035,'g','1온스당|per oz|1オンス|每盎司|por onza|per ons'],
 lb:[.453592,'kg','1파운드당|per lb|1ポンド|每磅|por libra|per pon'],
 t:[1000,'kg','1톤당|per tonne|1トン|每吨|por tonelada|per ton'],
 st:[907.185,'kg','미국 1톤당|per short ton|米1トン|每短吨|por ton corta|per ton AS'],
 bu25:[25.4,'kg','1부셸당|per bushel|1ブッシェル|每蒲式耳|por bushel|per bushel'],
 bu27:[27.216,'kg','1부셸당|per bushel|1ブッシェル|每蒲式耳|por bushel|per bushel'],
 cwt:[45.359,'kg','100파운드당|per 100 lb|100ポンド|每100磅|por 100 lb|per 100 pon'],
};
const CHI='ZC=F ZW=F ZS=F ZR=F ZL=F CPO=F LE=F HE=F';  // 시카고 거래소. 나머지는 뉴욕
// [그림, 이름(ko|en|ja|zh|es|id), 단위]
const CMN={
 'CL=F':['🛢️','원유 (미국 WTI)|Crude oil (WTI)|原油（WTI）|原油（WTI）|Petróleo (WTI)|Minyak mentah (WTI)','bbl'],
 'BZ=F':['🛢️','원유 (유럽 브렌트)|Crude oil (Brent)|原油（ブレント）|原油（布伦特）|Petróleo (Brent)|Minyak mentah (Brent)','bbl'],
 'NG=F':['🔥','천연가스 (미국)|Natural gas (US)|天然ガス（米国）|天然气（美国）|Gas natural (EE. UU.)|Gas alam (AS)','mmbtu'],
 'TTF=F':['🔥','천연가스 (유럽)|Natural gas (Europe)|天然ガス（欧州）|天然气（欧洲）|Gas natural (Europa)|Gas alam (Eropa)','mwh'],
 'NBP=F':['🔥','천연가스 (영국)|Natural gas (UK)|天然ガス（英国）|天然气（英国）|Gas natural (Reino Unido)|Gas alam (Inggris)','mmbtu'],
 'JKM=F':['🚢','LNG 가스 (한국·일본)|LNG (Korea & Japan)|液化天然ガス（日本・韓国）|液化天然气（日韩）|GNL (Corea y Japón)|LNG (Korea & Jepang)','mmbtu'],
 'RB=F':['⛽','휘발유 (미국 도매)|Gasoline (US wholesale)|ガソリン（米国卸売）|汽油（美国批发）|Gasolina (mayorista, EE. UU.)|Bensin (grosir AS)','gal'],
 'HO=F':['🏠','난방유 (미국 도매)|Heating oil (US wholesale)|暖房用油（米国卸売）|取暖油（美国批发）|Gasóleo de calefacción (EE. UU.)|Minyak pemanas (grosir AS)','gal'],
 'GC=F':['','금|Gold|金|黄金|Oro|Emas','oz'],
 'SI=F':['','은|Silver|銀|白银|Plata|Perak','oz'],
 'HG=F':['Cu|#e2a37c|#5a2a0c','구리|Copper|銅|铜|Cobre|Tembaga','lb'],
 'PL=F':['Pt|#dfe3e8|#3b4048','백금|Platinum|プラチナ|铂金|Platino|Platina','oz'],
 'PA=F':['Pd|#cfd5dc|#3b4048','팔라듐|Palladium|パラジウム|钯金|Paladio|Paladium','oz'],
 'ALI=F':['Al|#dde6ee|#33475b','알루미늄|Aluminum|アルミニウム|铝|Aluminio|Aluminium','t'],
 'TIO=F':['Fe|#e3c1b4|#5f2415','철광석|Iron ore|鉄鉱石|铁矿石|Mineral de hierro|Bijih besi','t'],
 'HRC=F':['🏗️','철판 (미국)|Steel sheet (US)|鋼板（米国）|钢板（美国）|Chapa de acero (EE. UU.)|Pelat baja (AS)','st'],
 'ZC=F':['🌽','옥수수|Corn|トウモロコシ|玉米|Maíz|Jagung','bu25'],
 'ZW=F':['🌾','밀|Wheat|小麦|小麦|Trigo|Gandum','bu27'],
 'ZS=F':['🫘','콩|Soybeans|大豆|大豆|Soja|Kedelai','bu27'],
 'ZR=F':['🍚','쌀 (미국)|Rice (US)|米（米国）|稻米（美国）|Arroz (EE. UU.)|Beras (AS)','cwt'],
 'ZL=F':['🫗','콩기름|Soybean oil|大豆油|豆油|Aceite de soja|Minyak kedelai','lb'],
 'CPO=F':['🌴','팜유|Palm oil|パーム油|棕榈油|Aceite de palma|Minyak sawit','t'],
 'KC=F':['☕','커피 원두|Coffee|コーヒー豆|咖啡豆|Café|Kopi','lb'],
 'SB=F':['🍬','설탕|Sugar|砂糖|原糖|Azúcar|Gula','lb'],
 'CC=F':['🍫','코코아|Cocoa|カカオ|可可|Cacao|Kakao','t'],
 'OJ=F':['🍊','오렌지 주스|Orange juice|オレンジ果汁|橙汁|Zumo de naranja|Jus jeruk','lb'],
 'CT=F':['🧶','솜 (면화)|Cotton|綿花|棉花|Algodón|Kapas','lb'],
 'LE=F':['🐄','소 (미국)|Live cattle (US)|牛（米国）|活牛（美国）|Ganado vacuno (EE. UU.)|Sapi hidup (AS)','lb'],
 'HE=F':['🐖','돼지 (미국)|Hogs (US)|豚（米国）|生猪（美国）|Cerdo (EE. UU.)|Babi (AS)','lb'],
};
const CMG=[['cm.e','CL=F BZ=F NG=F TTF=F NBP=F JKM=F RB=F HO=F'],['cm.m','GC=F SI=F HG=F PL=F PA=F ALI=F TIO=F HRC=F'],['cm.f','ZC=F ZW=F ZS=F ZR=F ZL=F CPO=F KC=F SB=F CC=F OJ=F CT=F LE=F HE=F']];
let cmd=[];const CMX=s=>cmd.find(m=>m.symbol===s);
{const i=['ko','en','ja','zh','es','id'].indexOf(LANG),mn=D.mn||(D.mn={});for(const s in CMN){const[b,n,u]=CMN[s];mn[s]=[n.split('|')[i],CMT[u][2].split('|')[i]];if(b){const[x,bg,c]=b.split('|');AB[s]=[x,bg||'#f3f4f6',c||'inherit']}}}
const cmU=m=>m.cur==='EUR'&&fxd.EUR?m.price/fxd.EUR.p:m.price,cmR=m=>(m.cur==='EUR'?'€':'$')+px(m.price).slice(1);
// '1배럴당 $80.63' / '$80.63 per barrel'
const cmB=m=>{const a=[MN(m.symbol)[1],cmR(m)];return(/ko|ja|zh/.test(LANG)?a:a.reverse()).join(' ')};
// 1kg·1리터처럼 익숙한 단위로 얼마인지. 금은 한 돈(한국)이나 1g으로 이미 보여 줘요
const cmP=m=>{const[n,b]=CMT[CMN[m.symbol][2]],v=cmU(m)/n;return mkr(m)||t('cm.per',b==='m³'&&LANG==='ko'?'㎥':b,lp(v)||px(v))};
// 상세 창: 무엇을 기준으로 한 가격인지
const cmInfo=m=>{const[n,b]=CMT[CMN[m.symbol][2]];return`<div class="dinfo"><dl><div><dt>${t('cm.base')}</dt><dd>${cmB(m)} <small class="lc">(${b==='m³'?'≈ ':''}${num(n,n<10?3:n<100?1:0)} ${b})</small></dd></div><div><dt>${t('cm.easy')}</dt><dd>${cmP(m)}</dd></div><div><dt>${t('cm.where')}</dt><dd>${t(CHI.includes(m.symbol)?'cm.chi':'cm.ny')}</dd></div>${m.at?`<div><dt>${t('cm.when')}</dt><dd>${new Date(m.at*1000).toLocaleString(L,{month:'long',day:'numeric',hour:'numeric',minute:'2-digit'})}</dd></div>`:''}</dl></div>`};
let cmG='';
function drawCmd(){
  const box=document.getElementById('cmd');
  if(!cmd.length){box.innerHTML=`<section class="card"><p class="muted" style="margin:0">${t('cm.empty')}</p></section>`;return}
  // 앞의 빈 칸 둘은 세계 순위 표(별·순위)와 칸 모양을 맞추려고 숨겨 둔 거예요
  if(!document.getElementById('cml')){
    box.innerHTML=`<div id="cmc" class="chips" role="group" aria-label="${t('tab.cmd')}">${[['','th.t.all'],...CMG.map(([h])=>[h,h])].map(([k,l])=>`<button data-h="${k}">${t(l)}</button>`).join('')}</div><p class="cmn">${t('cm.fn')}</p>
    <div class="tw"><table class="cmt"><thead><tr><th hidden></th><th hidden></th><th>${t('cm.n')}</th><th>${t('c.price')}</th><th>${t('th.today')}</th><th colspan="2">${t('th.30d')}</th></tr></thead><tbody id="cml"></tbody></table></div>`;
    cmc.onclick=e=>{const b=e.target.closest('button');if(b){cmG=b.dataset.h;drawCmd()}};
  }
  cmc.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.h===cmG));
  const ud=v=>v>0?'up':v<0?'dn':'';
  cml.innerHTML=CMG.filter(([h])=>!cmG||h===cmG).flatMap(([,l])=>l.split(' ')).map(CMX).filter(Boolean).map(m=>`<tr data-d="${m.symbol}" tabindex="0"><td hidden></td><td hidden></td><td><div class="co">${badge(m.symbol)}<div>${MN(m.symbol)[0]}<br><span class="sym">${cmP(m)}</span></div></div></td><td>${lp(cmU(m))||cmR(m)} <small class="lc">${lp(cmU(m))?cmB(m):MN(m.symbol)[1]}</small></td><td class="${ud(m.change_pct)}">${pct(m.change_pct)}</td><td class="${ud(m.chg30)}">${m.chg30==null?'-':pct(m.chg30)}</td><td>${spark(m.spark)}</td></tr>`).join('');
}
