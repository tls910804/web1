// 검색엔진용 정적 페이지: 시총 상위 회사마다 6개 언어 HTML + 언어별 TOP 100 순위 + sitemap.xml
// 사이트 배포(pages.yml)가 하루 한 번 최신 data.json으로 돌려요. 커밋은 하지 않고 배포 결과물(_site)에만 넣어요.
//   node tools/marketcap/pages.mjs <data.json> <출력 폴더(…/marketcap)> [회사 수, 기본 1000]
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const [, , DATA, OUT, N = '1000'] = process.argv;
const SITE = 'https://langshorts.com/marketcap/';
const here = path.dirname(fileURLToPath(import.meta.url));
const { CFG, I18N, PAGE, SLUG, COMMON_NAMES, COIN_NAMES, CCAT, CSLUG, tick, isStable } = vm.runInNewContext(
  fs.readFileSync(path.join(here, '../../marketcap/names.js'), 'utf8') + fs.readFileSync(path.join(here, '../../marketcap/i18n.js'), 'utf8') + ';({CFG,I18N,PAGE,SLUG,COMMON_NAMES,COIN_NAMES,CCAT,CSLUG,tick,isStable})');
const LANGS = Object.keys(PAGE);
// 회사·코인 페이지에만 쓰는 글 [ko, en, ja, zh, es, id]
const MORE = {
  y5: ['5년 수익률', '5-year return', '5年リターン', '5年回报', 'Rentabilidad a 5 años', 'Imbal hasil 5 tahun'],
  g30: ['최근 30일 주가', 'Share price, last 30 days', '直近30日の株価', '近30天股价', 'Cotización, últimos 30 días', 'Harga saham 30 hari terakhir'],
  g7: ['최근 7일 가격', 'Price, last 7 days', '直近7日の価格', '近7天价格', 'Precio, últimos 7 días', 'Harga 7 hari terakhir'],
  size: ['얼마나 큰 회사일까요?', 'How big is it?', 'どれくらい大きい企業？', '这家公司有多大？', '¿Qué tamaño tiene?', 'Seberapa besar?'],
  inC: ['{0} 회사 중 {1}위예요.', 'It ranks #{1} among companies based in {0}.', '{0}の企業の中で{1}位です。', '在{0}公司中排名第{1}。', 'Ocupa el puesto n.º {1} entre las empresas de {0}.', 'Peringkat #{1} di antara perusahaan di {0}.'],
  inS: ['세계 {0} 업종에서는 {1}위예요.', 'In the global {0} sector it ranks #{1}.', '世界の{0}セクターでは{1}位です。', '在全球{0}行业中排名第{1}。', 'En el sector {0} mundial es el n.º {1}.', 'Di sektor {0} dunia, peringkat #{1}.'],
  up: ['한 계단 위는 {1}({0}위)이고, 시총이 {2}% 늘면 따라잡아요.', 'Next above is {1} (#{0}). It would need to grow {2}% to catch up.', '一つ上は{1}（{0}位）で、時価総額が{2}%増えれば追いつきます。', '上一名是{1}（第{0}名），市值再增长{2}%即可追上。', 'Justo por encima está {1} (n.º {0}); la alcanzaría si su capitalización sube un {2}%.', 'Satu tingkat di atasnya {1} (#{0}); akan tersusul jika kapitalisasi naik {2}%.'],
  top: ['세계 1위 {0} 시총의 {1}% 크기예요.', 'That is {1}% of the size of the world #1, {0}.', '世界1位の{0}の{1}%の規模です。', '相当于全球第一名{0}市值的{1}%。', 'Equivale al {1}% de la número 1 mundial, {0}.', 'Setara {1}% dari peringkat 1 dunia, {0}.'],
  riv: ['{0} 업종에서 크기가 비슷한 회사', '{0} companies of similar size', '{0}セクターで規模が近い企業', '{0}行业中规模相近的公司', 'Empresas de tamaño similar en {0}', 'Perusahaan {0} dengan ukuran serupa'],
  x: ['이 회사의 {0}배', '{0}× this company', 'この企業の{0}倍', '是该公司的{0}倍', '{0}× esta empresa', '{0}× perusahaan ini'],
  coT: ['{0} ({1}) 시가총액·시세 – 코인 {2}위', '{0} ({1}) Price & Market Cap – Crypto #{2}', '{0}（{1}）時価総額・価格 – 暗号資産{2}位', '{0}（{1}）市值与价格 – 加密货币第{2}名', '{0} ({1}): precio y capitalización – cripto n.º {2}', 'Harga & Kapitalisasi Pasar {0} ({1}) – Kripto #{2}'],
  coD: ['{0} 시가총액은 {1}, 가격은 {2}(으)로 코인 순위 {3}위예요. {4} 기준.', '{0} is priced at {2} with a market cap of {1}, ranked #{3} among cryptocurrencies. As of {4}.', '{0}の時価総額は{1}、価格は{2}で、暗号資産ランキング{3}位です。{4}時点。', '{0}市值为{1}，价格为{2}，在加密货币中排名第{3}。截至{4}。', '{0} cotiza a {2} con una capitalización de {1}, n.º {3} entre las criptomonedas. Datos del {4}.', 'Harga {0} {2} dengan kapitalisasi pasar {1}, peringkat #{3} di antara kripto. Per {4}.'],
  coS: ['한눈에 보기', 'At a glance', 'ひと目でわかる', '一览', 'De un vistazo', 'Sekilas'],
  coP: ['순위에 있는 코인 {1}개 시총을 모두 더한 값의 {0}%를 차지해요.', 'It makes up {0}% of the combined market cap of the {1} coins ranked here.', '掲載{1}銘柄の時価総額合計の{0}%を占めます。', '占本站收录的{1}种币总市值的{0}%。', 'Supone el {0}% de la capitalización conjunta de las {1} monedas del ranking.', 'Menyumbang {0}% dari total kapitalisasi {1} koin di peringkat ini.'],
  coR: ['최근 1년 최고가보다 {0}% 낮고, 최저가보다 {1}% 높아요.', 'The price is {0}% below its 1-year high and {1}% above its 1-year low.', '価格は1年高値より{0}%低く、1年安値より{1}%高い水準です。', '价格比一年高点低{0}%，比一年低点高{1}%。', 'El precio está un {0}% por debajo del máximo anual y un {1}% por encima del mínimo.', 'Harganya {0}% di bawah tertinggi 1 tahun dan {1}% di atas terendahnya.'],
  coM: ['최대 발행량의 {0}%가 이미 풀렸어요.', '{0}% of the maximum supply is already in circulation.', '最大供給量の{0}%がすでに流通しています。', '最大供应量的{0}%已在流通。', 'Ya circula el {0}% del suministro máximo.', '{0}% dari pasokan maksimum sudah beredar.'],
  coN: ['순위가 비슷한 코인', 'Coins with a similar rank', '順位が近いコイン', '排名相近的币种', 'Monedas con ranking similar', 'Koin dengan peringkat serupa'],
  coK: ['같은 종류의 코인 · {0}', 'Same category · {0}', '同じカテゴリー · {0}', '同类币种 · {0}', 'Misma categoría · {0}', 'Kategori sama · {0}'],
};

const d = JSON.parse(fs.readFileSync(DATA, 'utf8'));
const rows = d.rows.slice(0, +N);
if (rows.length < 100) throw new Error('data too small: ' + rows.length);
const rank = Object.fromEntries(d.rows.map((r, i) => [r.symbol, i + 1]));  // 전체 11,000곳 기준 세계 순위
// 나라별(본사)·업종별 묶음: 10곳 이상인 것만 페이지로. 국가·업종은 extra.py가 큰 회사부터 조금씩 채워요
const MIN = 10, TOPN = 100;
const group = key => Object.entries(d.rows.reduce((g, r) => { const k = key(r); if (k) (g[k] ||= []).push(r); return g; }, {})).filter(([, v]) => v.length >= MIN);
const fx = { USD: 1, KRW: d.krw || 0 };
for (const m of d.markets || []) if (/^[A-Z]{3}=X$/.test(m.symbol)) fx[m.symbol.slice(0, 3)] ||= m.price;
const upd = new Date(d.updated.replace(' UTC', 'Z').replace(' ', 'T'));

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// '원(으)로' → '원으로': 앞 글자 받침을 보고 골라요 (ㄹ 받침과 받침 없음은 '로')
const ro = s => s.replace(/(.)\(으\)로/g, (_, c) => { const j = /[가-힣]/.test(c) ? (c.charCodeAt(0) - 0xAC00) % 28 : 0; return c + (j && j !== 8 ? '으로' : '로'); });
const f = (s, ...a) => ro(s.replace(/\{(\d)\}/g, (_, i) => a[i]));
const short = n => n.replace(/,?\s+(Inc\.?|Incorporated|Corporation|Corp\.?|Company|Co\.,? Ltd\.?|Ltd\.?|Limited|PLC|plc|N\.V\.|S\.A\.|AG|SE|PBC|Holdings?)$/, '').replace(/,?\s+(Inc\.?|Corp\.?|Co\.?|Ltd\.?)$/, '');
const slug = r => SLUG(r.symbol, r.name);
const secSlug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const enDN = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' });
const CODE = { 'Hong Kong': 'HK', Macau: 'MO', Turkey: 'TR', 'Czech Republic': 'CZ' };
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const OLD = new Set(['AN','BU','CS','DD','DY','FX','HV','NH','RH','SU','TP','UK','VD','YD','YU','ZR']);  // 옛 코드(동독 DD 등)가 지금 나라 이름으로 나와서 빼요
for (const x of A) for (const y of A) { const n = enDN.of(x + y); if (n && !CODE[n] && !OLD.has(x + y)) CODE[n] = x + y; }
const COUNTRIES = group(r => CODE[r.country]?.toLowerCase());   // [['us', rows…], …] 큰 나라 먼저
const SECTORS = group(r => r.sector && secSlug(r.sector));
const ctryOf = new Set(COUNTRIES.map(c => c[0])), secOf = new Set(SECTORS.map(c => c[0]));

function ctx(L) {
  const C = CFG[L], T = { ...I18N.en, ...I18N[L] }, li = ['ko', 'en', 'ja', 'zh', 'es', 'id'].indexOf(L), loc = C.loc;
  const P = { ...PAGE[L], ...Object.fromEntries(Object.entries(MORE).map(([k, v]) => [k, v[li]])) };
  const names = { ...COMMON_NAMES, ...C.names };
  const cur = fx[C.cur] ? C.cur : 'USD', rate = fx[cur];
  const num = (v, k = 0) => v.toLocaleString(loc, { maximumFractionDigits: k });
  const koM = v => v >= 1e12 ? num(v / 1e12, v < 1e13 ? 1 : 0) + '조 원' : num(v / 1e8, v < 1e10 ? 2 : 0) + '억 원';
  const cap = usd => cur === 'KRW' && L === 'ko' ? koM(usd * rate)
    : new Intl.NumberFormat(loc, { style: 'currency', currency: cur, notation: 'compact', maximumSignificantDigits: 4 }).format(usd * rate);
  const DN = new Intl.DisplayNames(loc, { type: 'region' });
  const flag = c => String.fromCodePoint(...[...c].map(x => 127397 + x.charCodeAt(0)));
  return {
    L, C, T, P, loc, num, cap,
    // 코인 이름: '리플(XRP)'처럼 기호가 붙은 이름은 기호를 떼요
    cn: a => (COIN_NAMES[L]?.[tick(a)] || a.name).replace(`(${tick(a)})`, '').trim(),
    // 코인 가격: 내 화폐 (달러)
    cpx: p => {
      const m = (v, c, l) => { const o = v >= 100 ? { maximumFractionDigits: 0 } : v >= 1 ? { maximumFractionDigits: 2 } : { maximumSignificantDigits: 3 }; return c === 'KRW' && L === 'ko' ? v.toLocaleString(l, o) + '원' : new Intl.NumberFormat(l, { style: 'currency', currency: c, minimumFractionDigits: 0, ...o }).format(v); };
      return cur === 'USD' ? m(p, 'USD', loc) : [m(p * rate, cur, loc), m(p, 'USD', 'en')];
    },
    nm: r => names[r.symbol] || short(r.name),
    nat: n => CODE[n] ? flag(CODE[n]) + ' ' + DN.of(CODE[n]) : n || '-',
    sec: s => T.sec?.[s] || s,
    wr: n => f(T.wr, num(n)),
    date: dt => dt.toLocaleDateString(loc, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }),
  };
}

const CSS = `:root{--blue:#0084fe;--ground:#f4f5f7;--card:#fff;--ink:#191b1e;--sub:#55595f;--line:rgba(31,41,55,.09);--rise:#e0352b;--fall:#0070d9;--shadow:1px 1px 2px rgba(26,31,51,.05),5px 8px 24px -8px rgba(26,31,51,.11)}
*{box-sizing:border-box}body{margin:0;background:var(--ground);color:var(--ink);font:15px/1.6 "Pretendard Variable",Pretendard,-apple-system,BlinkMacSystemFont,system-ui,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
main{max-width:760px;margin:0 auto;padding:20px 16px 48px}a{color:var(--blue);text-decoration:none}a:hover{text-decoration:underline}
header.top{display:flex;align-items:center;gap:12px;margin:4px 0 18px}header.top span{font-weight:800;font-size:18px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.home{flex:none;display:inline-flex;align-items:center;gap:6px;height:40px;padding:0 16px 0 12px;border-radius:999px;background:var(--card);box-shadow:var(--shadow);color:var(--ink);font-weight:700;font-size:14px}.home svg,.home .bm{width:22px;height:22px;color:var(--blue);border-radius:6px}.home:hover{text-decoration:none;color:var(--blue)}
nav.bc{font-size:13px;color:var(--sub);margin-bottom:14px}nav.bc a{color:var(--sub)}
.card{background:var(--card);border-radius:20px;box-shadow:var(--shadow);padding:20px;margin-bottom:16px}
.hd{display:flex;align-items:center;gap:14px}.hd h1{margin:0;font-size:24px;line-height:1.3;letter-spacing:-.01em}.hd p{margin:2px 0 0;color:var(--sub);font-size:13.5px}
.logo{position:relative;flex:none;width:48px;height:48px;border-radius:12px;background:#eef0f3;display:grid;place-items:center;font-weight:800;color:var(--sub);overflow:hidden}.logo img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#fff}
.lead{font-size:16px;margin:16px 0 0}
dl{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:0}dl div{background:var(--ground);border-radius:14px;padding:12px 14px}dt{font-size:12.5px;color:var(--sub)}dd{margin:2px 0 0;font-weight:700;font-size:16px}
.up{color:var(--rise)}.dn{color:var(--fall)}
.go{display:inline-flex;align-items:center;height:46px;padding:0 20px;border-radius:999px;background:var(--blue);color:#fff;font-weight:700;margin-top:16px}.go:hover{text-decoration:none;background:#0070d9}
dd small{display:block;font-weight:400;font-size:12.5px;color:var(--sub)}.logo img[src*='XRP']{background:#23292f}.gr{display:block;width:100%;height:110px}.st{margin:0;padding:0 0 0 18px}.st li{margin:4px 0}.st li::marker{color:var(--blue)}
h2{font-size:17px;margin:0 0 10px}ol{list-style:none;margin:0;padding:0}ol li{display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--line)}ol li:first-child{border-top:0}
ol .n{width:34px;color:var(--sub);font-variant-numeric:tabular-nums;font-size:13.5px}ol .c{flex:1;min-width:0}ol .c a{color:var(--ink);font-weight:700}ol .c small{display:block;color:var(--sub);font-size:12.5px}ol .v{font-weight:700;font-variant-numeric:tabular-nums;text-align:right}ol li.me{background:#e6f3ff;border-radius:12px;padding-left:8px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:0}.chip{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 14px;border-radius:999px;background:var(--ground);color:var(--ink);font-weight:600;font-size:14px;margin:12px 8px 0 0}.chips .chip{margin:0}.chip small{color:var(--sub);font-weight:500}.chip:hover{text-decoration:none;background:#e6f3ff}
.langs{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13px}footer{color:var(--sub);font-size:12.5px;text-align:center;margin-top:8px}`;

const logo = r => `<span class="logo" aria-hidden="true">${esc(r.name[0])}<img src="https://financialmodelingprep.com/image-stock/${encodeURIComponent(r.symbol)}.png" alt="" loading="lazy" onerror="this.remove()"></span>`;
const LN = { ko: '한국어', en: 'English', ja: '日本語', zh: '中文', es: 'Español', id: 'Bahasa Indonesia' };

function page({ L, title, desc, url, alt, body, ld, home }) {
  const alts = LANGS.map(l => `<link rel="alternate" hreflang="${l}" href="${alt(l)}">`).join('') + `<link rel="alternate" hreflang="x-default" href="${alt('en') === SITE + 'en/' ? SITE : alt('en')}">`;  // 첫 화면은 기기 언어로 열리는 /marketcap/ 이 기본
  return `<!DOCTYPE html>
<html lang="${L}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<script async src="https://www.googletagmanager.com/gtag/js?id=G-WYN0FDSYCH"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("js",new Date());gtag("config","G-WYN0FDSYCH")</script>
<script>/* 방문자 수: 이 기기는 하루 한 번만 (한국 날짜). 들어온 곳은 사이트 이름만 보내요 */try{var hd=new Date(Date.now()+324e5).toISOString().slice(0,10);if(location.hostname==="langshorts.com"&&!localStorage.getItem("mc-nohit")&&localStorage.getItem("mc-hit")!==hd)fetch("https://marketcap-proto.ai-call-worker.workers.dev/hit?u="+encodeURIComponent(new URLSearchParams(location.search).get("utm_source")||"")+"&r="+encodeURIComponent(document.referrer.split("/")[2]||""),{method:"POST",keepalive:true}).then(function(r){if(r.ok)localStorage.setItem("mc-hit",hd)}).catch(function(){})}catch(e){}</script>
<meta name="google-adsense-account" content="ca-pub-1041361584673517"><script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1041361584673517" crossorigin="anonymous"></script>
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${url}">${alts}
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:site_name" content="Langshorts"><meta property="og:image" content="${SITE}og-${L}.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" href="/marketcap/logo-96.png"><link rel="apple-touch-icon" href="/marketcap/apple-touch-icon.png"><meta name="theme-color" content="#f4f5f7">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<style>${CSS}</style>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head><body><main><header class="top"><a class="home" href="${home}?lang=${L}"><img class="bm" src="/marketcap/logo-96.png" srcset="/marketcap/logo-192.png 2x" width="28" height="28" alt="">${esc(PAGE[L].home)}</a><span>${esc(I18N[L].title)}</span></header>
${body}
<footer><nav class="langs" aria-label="Language">${LANGS.map(l => `<a href="${alt(l)}" hreflang="${l}" lang="${l}">${LN[l]}</a>`).join('')}</nav></footer>
</main></body></html>
`;
}

const pc = (x, v, k = 1) => v == null ? null : `<span class="${v > 0 ? 'up' : v < 0 ? 'dn' : ''}">${v > 0 ? '+' : ''}${x.num(v, k)}%</span>`;
const graph = (v, label) => v?.length > 1 ? `<section class="card"><h2>${esc(label)}</h2><svg class="gr" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="${esc(label)}"><polyline fill="none" stroke="${v.at(-1) >= v[0] ? '#e0352b' : '#0070d9'}" stroke-width="2" vector-effect="non-scaling-stroke" points="${v.map((y, i) => (i * 100 / (v.length - 1)).toFixed(1) + ',' + (98 - y * .96).toFixed(1)).join(' ')}"/></svg></section>` : '';
const facts = l => `<dl>${l.filter(v => v[1]).map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
const story = (h, l) => l.some(Boolean) ? `<section class="card"><h2>${esc(h)}</h2><ul class="st">${l.filter(Boolean).map(v => `<li>${esc(v)}</li>`).join('')}</ul></section>` : '';
// 한 계단 위와의 차이
const gap = (x, up, me, k, name) => { const g = (up.cap_usd / me.cap_usd - 1) * 100; return g >= .01 ? f(x.P.up, x.num(k - 1), name, x.num(g, g < 1 ? 2 : 1)) : null; };
const bySec = new Map(SECTORS.map(([k, v]) => [k, v])), byCtry = new Map(COUNTRIES.map(([k, v]) => [k, v]));

function company(x, r, i) {
  const { L, T, P, num, cap, nm, nat, sec, wr, date } = x;
  const n = nm(r), s = r.symbol, k = i + 1, url = `${SITE}${L}/${slug(r)}/`;
  const g1 = r.g1 ? 1 / r.g1 - 1 : null, asof = date(upd);
  const title = f(P.title, n, s, num(k)), desc = f(P.desc, n, s, cap(r.cap_usd), num(k), asof);
  const near = rows.slice(Math.max(0, i - 3), i + 4);
  const cc = CODE[r.country]?.toLowerCase(), ctry = byCtry.get(cc), sk = r.sector && secSlug(r.sector), peers = bySec.get(sk), si = peers?.indexOf(r) ?? -1;
  const g5 = r.g5 ? 1 / r.g5 - 1 : null, top = rows[0], share = r.cap_usd / top.cap_usd * 100;
  const list = [
    [T['d.rank'], wr(k)], [T['d.cap'], cap(r.cap_usd)],
    [T['d.price'], r.price != null ? `${r.price.toLocaleString(x.loc)} ${esc(r.currency || '')}` : null],
    [P.y1, g1 != null ? pc(x, g1 * 100) : null], [P.y5, g5 != null ? pc(x, g5 * 100) : null],
    [T['i.sector'], r.sector ? esc(sec(r.sector)) : null], [T['i.hq'], r.country ? esc(nat(r.country)) : null],
    [T['i.next'], r.earn && r.earn * 1000 > upd ? date(new Date(r.earn * 1000)) : null],
    [P.div, r.div ? num(r.div, 2) + '%' : null],
  ];
  const big = story(P.size, [
    ctry && f(P.inC, nat(r.country).replace(/^\S+ /, ''), num(ctry.indexOf(r) + 1)),
    si >= 0 && f(P.inS, sec(r.sector), num(si + 1)),
    i > 0 && gap(x, rows[i - 1], r, k, nm(rows[i - 1])),
    i > 0 && f(P.top, nm(top), num(share, share < 1 ? 2 : 1)),
  ]);
  // 같은 업종에서 바로 위아래 회사 (1000위 안만 링크가 있어요)
  const rivals = si >= 0 ? peers.slice(Math.max(0, si - 3), si + 4).filter(o => o !== r && rank[o.symbol] <= rows.length) : [];
  const riv = rivals.length ? `<section class="card"><h2>${esc(f(P.riv, sec(r.sector)))}</h2><ol>${rivals.map(o => `<li><span class="n">${num(rank[o.symbol])}</span><span class="c"><a href="../${slug(o)}/">${esc(nm(o))}</a><small>${esc(f(P.x, num(o.cap_usd / r.cap_usd, 2)))}</small></span><span class="v">${cap(o.cap_usd)}</span></li>`).join('')}</ol></section>` : '';
  const body = `<nav class="bc"><a href="../">${esc(P.list)}</a> › ${esc(n)}</nav>
<article class="card"><div class="hd">${logo(r)}<div><h1>${esc(f(P.h1, n))}</h1><p>${esc(r.name)} · ${esc(s)}</p></div></div>
<p class="lead">${esc(desc)}</p></article>
<section class="card">${facts(list)}
<a class="go" href="../../?c=${encodeURIComponent(s)}&amp;lang=${L}">${esc(P.live)}</a>
${[ctryOf.has(CODE[r.country]?.toLowerCase()) && `<a class="chip" href="../country/${CODE[r.country].toLowerCase()}/">${esc(f(P.cH, nat(r.country).replace(/^\S+ /, '')))}</a>`, r.sector && secOf.has(secSlug(r.sector)) && `<a class="chip" href="../sector/${secSlug(r.sector)}/">${esc(f(P.sH, sec(r.sector)))}</a>`].filter(Boolean).join('')}</section>
${big}${graph(r.spark, P.g30)}${riv}
<section class="card"><h2>${esc(P.near)}</h2><ol>${near.map(o => { const j = rank[o.symbol]; return `<li${o === r ? ' class="me" aria-current="page"' : ''}><span class="n">${num(j)}</span><span class="c">${o === r ? `<b>${esc(nm(o))}</b>` : `<a href="../${slug(o)}/">${esc(nm(o))}</a>`}<small>${esc(o.symbol)}</small></span><span class="v">${cap(o.cap_usd)}</span></li>`; }).join('')}</ol></section>
<footer>${esc(f(P.asof, asof))}</footer>`;
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Corporation', name: n, legalName: r.name, tickerSymbol: s, url, ...(r.country && { address: { '@type': 'PostalAddress', addressCountry: CODE[r.country] || r.country } }) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: P.list, item: `${SITE}${L}/` }, { '@type': 'ListItem', position: 2, name: n, item: url }] },
  ];
  return page({ L, title, desc, url, alt: l => `${SITE}${l}/${slug(r)}/`, body, ld, home: '../../' });
}

// 나라·업종 순위: 1000위 안 회사는 회사 페이지로, 밖이면 앱 상세로
function listPage(x, { rel, list, h1, title, desc }) {
  const { L, P, num, cap, nm, nat, date } = x, url = `${SITE}${L}/${rel}/`, asof = date(upd), top = list.slice(0, TOPN);
  const href = r => rank[r.symbol] <= rows.length ? `../../${slug(r)}/` : `../../../?c=${encodeURIComponent(r.symbol)}&amp;lang=${L}`;
  const body = `<nav class="bc"><a href="../../">${esc(P.list)}</a> › ${esc(h1)}</nav>
<article class="card"><h1 style="margin:0 0 6px;font-size:24px">${esc(h1)}</h1><p style="margin:0;color:var(--sub)">${esc(desc)}</p></article>
<section class="card"><ol>${top.map((r, i) => `<li><span class="n">${num(i + 1)}</span><span class="c"><a href="${href(r)}">${esc(nm(r))}</a><small>${esc(r.symbol)} · ${esc(x.wr(rank[r.symbol]))}</small></span><span class="v">${cap(r.cap_usd)}</span></li>`).join('')}</ol></section>
<footer>${esc(f(P.asof, asof))}</footer>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'ItemList', name: h1, itemListElement: top.map((r, i) => ({ '@type': 'ListItem', position: i + 1, name: nm(r), ...(rank[r.symbol] <= rows.length && { url: `${SITE}${L}/${slug(r)}/` }) })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: P.list, item: `${SITE}${L}/` }, { '@type': 'ListItem', position: 2, name: h1, item: url }] }];
  return page({ L, title: f(title, Math.min(TOPN, list.length), asof), desc, url, alt: l => `${SITE}${l}/${rel}/`, body, ld, home: '../../../' });
}
const top3 = (x, list) => list.slice(0, 3).map(x.nm);
function countryPage(x, [code, list]) {
  const n = x.nat(list[0].country).replace(/^\S+ /, ''), asof = x.date(upd), P = x.P;
  return listPage(x, { rel: `country/${code}`, list, h1: f(P.cH, n), title: f(P.cT, n, '{0}', '{1}'), desc: f(P.cD, n, ...top3(x, list), asof) });
}
function sectorPage(x, [code, list]) {
  const n = x.sec(list[0].sector), asof = x.date(upd), P = x.P;
  return listPage(x, { rel: `sector/${code}`, list, h1: f(P.sH, n), title: f(P.sT, n, '{0}', '{1}'), desc: f(P.sD, n, ...top3(x, list), asof) });
}

// 코인·ETF 순위: 코인은 코인 페이지로, ETF는 앱 상세로 연결
const ASSETS = [['crypto', d.crypto || []], ['etf', d.etf || []]].filter(([, v]) => v.length >= MIN);
function assetPage(x, [kind, list]) {
  const { L, P, num, cap, date } = x, asof = date(upd), url = `${SITE}${L}/${kind}/`, k = kind === 'crypto' ? 'x' : 'e';
  const coin = kind === 'crypto', nm = coin ? x.cn : a => a.name, h1 = P[k + 'H'], title = f(P[k + 'T'], Math.min(TOPN, list.length), asof), desc = f(P[k + 'D'], ...list.slice(0, 3).map(nm), asof);
  const price = p => p == null ? '-' : '$' + (p >= 100 ? num(p) : p >= 1 ? num(p, 2) : +p.toPrecision(3));
  const body = `<nav class="bc"><a href="../">${esc(P.list)}</a> › ${esc(h1)}</nav>
<article class="card"><h1 style="margin:0 0 6px;font-size:24px">${esc(h1)}</h1><p style="margin:0;color:var(--sub)">${esc(desc)}</p></article>
<section class="card"><ol>${(coin ? list : list.slice(0, TOPN)).map((a, i) => `<li><span class="n">${num(i + 1)}</span><span class="c"><a href="${coin && coinPage.has(a) ? coinPage.get(a) + '/' : `../../?c=${encodeURIComponent(a.symbol)}&amp;lang=${L}`}">${esc(nm(a))}</a><small>${esc(coin ? tick(a) : a.symbol)} · ${price(a.price)}${a.fee != null ? ' · ' + esc(f(x.T['etf.fee'], num(a.fee, 2))) : ''}</small></span><span class="v">${cap(a.cap_usd)}</span></li>`).join('')}</ol></section>
<footer>${esc(f(P.asof, asof))}</footer>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'ItemList', name: h1, itemListElement: list.slice(0, TOPN).map((a, i) => ({ '@type': 'ListItem', position: i + 1, name: nm(a), ...(coin && coinPage.has(a) && { url: `${url}${coinPage.get(a)}/` }) })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: P.list, item: `${SITE}${L}/` }, { '@type': 'ListItem', position: 2, name: h1, item: url }] }];
  return page({ L, title, desc, url, alt: l => `${SITE}${l}/${kind}/`, body, ld, home: '../../' });
}

// 코인 하나씩: 주소가 겹치면 큰 코인만 페이지를 가져요
const COINS = d.crypto || [], coinPage = new Map(), taken = new Set();
for (const a of COINS) { const k = CSLUG(a); if (!taken.has(k)) { taken.add(k); coinPage.set(a, k); } }
const coinCap = COINS.reduce((s, a) => s + a.cap_usd, 0);
function coinOne(x, a) {
  const { L, T, P, num, cap, cn, date } = x, i = COINS.indexOf(a), k = i + 1, n = cn(a), s = tick(a), asof = date(upd), url = `${SITE}${L}/crypto/${coinPage.get(a)}/`;
  const px = [].concat(x.cpx(a.price)), full = n === s ? n : L === 'ja' || L === 'zh' ? `${n}（${s}）` : L === 'ko' ? `${n}(${s})` : `${n} (${s})`;
  const title = f(P.coT, n, s, num(k)).replace(n === s ? /\s?[(（][^)）]*[)）]/ : '', ''), desc = f(P.coD, full, cap(a.cap_usd), px[0], num(k), asof);
  const big = v => new Intl.NumberFormat(x.loc, { notation: 'compact', maximumFractionDigits: 2 }).format(v) + ' ' + s;
  const share = a.cap_usd / coinCap * 100, st = isStable(a), cats = Object.keys(CCAT).filter(c => CCAT[c].has(s)).concat(st ? ['stable'] : []);
  const row = o => { const j = COINS.indexOf(o) + 1; return `<li${o === a ? ' class="me" aria-current="page"' : ''}><span class="n">${num(j)}</span><span class="c">${o === a ? `<b>${esc(cn(o))}</b>` : coinPage.has(o) ? `<a href="../${coinPage.get(o)}/">${esc(cn(o))}</a>` : esc(cn(o))}<small>${esc(tick(o))}${o.change_pct != null ? ' · ' + pc(x, o.change_pct, 2) : ''}</small></span><span class="v">${cap(o.cap_usd)}</span></li>`; };
  const peers = cats.length ? COINS.filter(o => o !== a && (cats[0] === 'stable' ? isStable(o) : CCAT[cats[0]].has(tick(o)))).slice(0, 6) : [];
  const body = `<nav class="bc"><a href="../../">${esc(P.list)}</a> › <a href="../">${esc(P.xH)}</a> › ${esc(n)}</nav>
<article class="card"><div class="hd">${logo({ name: s, symbol: a.symbol.replace(/\d*-USD$/, 'USD') })}<div><h1>${esc(f(P.h1, n))}</h1><p>${esc(a.name)} · ${esc(s)}</p></div></div>
<p class="lead">${esc(desc)}</p></article>
<section class="card">${facts([
    [T['c.rank.d'], esc(f(T.r, num(k)))], [T['c.mcap'], cap(a.cap_usd)], [T['c.price'], esc(px[0]) + (px[1] ? ` <small>${esc(px[1])}</small>` : '')],
    [T['c.24h'], pc(x, a.change_pct, 2)], [T['c.7d'], pc(x, a.d7, 2)], [T['c.30d'], pc(x, a.d30, 2)],
    [T['c.vol'], a.vol ? cap(a.vol) : null], [T['c.sup'], a.sup ? esc(big(a.sup)) : null], [T['c.max'], a.max ? esc(big(a.max)) : null],
    [T['c.kind'], cats.length ? esc(cats.map(c => T['c.c.' + c]).join(', ')) : null],
  ])}
<a class="go" href="../../../?c=${encodeURIComponent(a.symbol)}&amp;lang=${L}#coin">${esc(P.live)}</a></section>
${story(P.coS, [
    share >= .01 && f(P.coP, num(share, share < 1 ? 2 : 1), num(COINS.length)),
    !st && a.hi > a.price && a.price > a.lo && a.lo > 0 && f(P.coR, num((1 - a.price / a.hi) * 100, 1), num((a.price / a.lo - 1) * 100, 1)),
    a.max >= a.sup && a.sup > 0 && f(P.coM, num(a.sup / a.max * 100, 1)),
    i > 0 && gap(x, COINS[i - 1], a, k, cn(COINS[i - 1])),
  ])}${graph(a.sp, P.g7)}
${peers.length ? `<section class="card"><h2>${esc(f(P.coK, T['c.c.' + cats[0]]))}</h2><ol>${peers.map(row).join('')}</ol></section>` : ''}
<section class="card"><h2>${esc(P.coN)}</h2><ol>${COINS.slice(Math.max(0, i - 3), i + 4).map(row).join('')}</ol></section>
<footer>${esc(f(P.asof, asof))}</footer>`;
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [[P.list, `${SITE}${L}/`], [P.xH, `${SITE}${L}/crypto/`], [n, url]].map(([name, item], j) => ({ '@type': 'ListItem', position: j + 1, name, item })) };
  return page({ L, title, desc, url, alt: l => `${SITE}${l}/crypto/${coinPage.get(a)}/`, body, ld, home: '../../../' });
}

function ranking(x) {
  const { L, P, num, cap, nm, nat, date } = x, url = `${SITE}${L}/`, asof = date(upd), top = rows.slice(0, 100);
  const title = f(P.listT, asof), desc = f(P.listD, nm(top[0]), nm(top[1]), nm(top[2]), asof);
  const body = `<article class="card"><h1 style="margin:0 0 6px;font-size:24px">${esc(P.list)}</h1><p style="margin:0;color:var(--sub)">${esc(desc)}</p>
<a class="go" href="../?lang=${L}">${esc(P.all)}</a></article>
${ASSETS.length ? `<section class="card"><p class="chips">${ASSETS.map(([k]) => `<a class="chip" href="${k}/">${esc(P[(k === 'crypto' ? 'x' : 'e') + 'H'])}</a>`).join('')}</p></section>` : ''}
${COUNTRIES.length ? `<section class="card"><h2>${esc(P.byC)}</h2><p class="chips">${COUNTRIES.map(([c, v]) => `<a class="chip" href="country/${c}/">${esc(x.nat(v[0].country))} <small>${num(v.length)}</small></a>`).join('')}</p></section>` : ''}
${SECTORS.length ? `<section class="card"><h2>${esc(P.byS)}</h2><p class="chips">${SECTORS.map(([c, v]) => `<a class="chip" href="sector/${c}/">${esc(x.sec(v[0].sector))} <small>${num(v.length)}</small></a>`).join('')}</p></section>` : ''}
<section class="card"><ol>${top.map((r, i) => `<li><span class="n">${num(i + 1)}</span><span class="c"><a href="${slug(r)}/">${esc(nm(r))}</a><small>${esc(r.symbol)} · ${esc(nat(r.country))}</small></span><span class="v">${cap(r.cap_usd)}</span></li>`).join('')}</ol></section>
<footer>${esc(f(P.asof, asof))}</footer>`;
  const ld = { '@context': 'https://schema.org', '@type': 'ItemList', name: P.list, itemListElement: top.map((r, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}${L}/${slug(r)}/`, name: nm(r) })) };
  return page({ L, title, desc, url, alt: l => `${SITE}${l}/`, body, ld, home: '../' });
}

// 같은 slug가 둘이면 뒤 회사가 앞 회사 페이지를 덮어써요 → 미리 막기
const seen = new Map();
for (const r of rows) { const k = slug(r); if (seen.has(k)) throw new Error(`slug clash ${k}: ${seen.get(k)} / ${r.symbol}`); seen.set(k, r.symbol); }

let files = 0;
const urls = [`<url><loc>${SITE}</loc></url>`]; // 앱 첫 화면도 검색에 알리기
for (const L of LANGS) {
  const x = ctx(L);
  const write = (rel, html) => { const p = path.join(OUT, L, rel, 'index.html'); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, html); files++; };
  write('', ranking(x));
  rows.forEach((r, i) => write(slug(r), company(x, r, i)));
  for (const g of COUNTRIES) write(`country/${g[0]}`, countryPage(x, g));
  for (const g of SECTORS) write(`sector/${g[0]}`, sectorPage(x, g));
  for (const g of ASSETS) write(g[0], assetPage(x, g));
  for (const [a, k] of coinPage) write(`crypto/${k}`, coinOne(x, a));
}
const sm = (u, alt) => `<url><loc>${u}</loc>${LANGS.map(l => `<xhtml:link rel="alternate" hreflang="${l}" href="${alt(l)}"/>`).join('')}<lastmod>${upd.toISOString().slice(0, 10)}</lastmod></url>`;
for (const L of LANGS) {
  urls.push(sm(`${SITE}${L}/`, l => `${SITE}${l}/`));
  for (const r of rows) urls.push(sm(`${SITE}${L}/${slug(r)}/`, l => `${SITE}${l}/${slug(r)}/`));
  for (const rel of [...COUNTRIES.map(g => `country/${g[0]}`), ...SECTORS.map(g => `sector/${g[0]}`), ...ASSETS.map(g => g[0]), ...[...coinPage.values()].map(k => `crypto/${k}`)]) urls.push(sm(`${SITE}${L}/${rel}/`, l => `${SITE}${l}/${rel}/`));
}
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`);
if (files !== LANGS.length * (rows.length + 1 + COUNTRIES.length + SECTORS.length + ASSETS.length + coinPage.size)) throw new Error('missing pages');
console.log(`${files} pages, ${urls.length} sitemap urls → ${OUT}`);
