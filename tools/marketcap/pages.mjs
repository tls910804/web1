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
const { CFG, I18N, PAGE, SLUG, COMMON_NAMES } = vm.runInNewContext(
  fs.readFileSync(path.join(here, '../../marketcap/names.js'), 'utf8') + fs.readFileSync(path.join(here, '../../marketcap/i18n.js'), 'utf8') + ';({CFG,I18N,PAGE,SLUG,COMMON_NAMES})');
const LANGS = Object.keys(PAGE);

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
const f = (s, ...a) => s.replace(/\{(\d)\}/g, (_, i) => a[i]);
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
  const C = CFG[L], T = { ...I18N.en, ...I18N[L] }, P = PAGE[L], loc = C.loc;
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
<script>/* 방문자 수: 이 기기는 하루 한 번만 (한국 날짜) */try{var hd=new Date(Date.now()+324e5).toISOString().slice(0,10);if(location.hostname==="langshorts.com"&&!localStorage.getItem("mc-nohit")&&localStorage.getItem("mc-hit")!==hd)fetch("https://marketcap-proto.ai-call-worker.workers.dev/hit",{method:"POST",keepalive:true}).then(function(r){if(r.ok)localStorage.setItem("mc-hit",hd)}).catch(function(){})}catch(e){}</script>
<meta name="google-adsense-account" content="ca-pub-1041361584673517"><script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1041361584673517" crossorigin="anonymous"></script>
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${url}">${alts}
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:site_name" content="Langshorts"><meta name="twitter:card" content="summary">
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

function company(x, r, i) {
  const { L, T, P, num, cap, nm, nat, sec, wr, date } = x;
  const n = nm(r), s = r.symbol, k = i + 1, url = `${SITE}${L}/${slug(r)}/`;
  const g1 = r.g1 ? 1 / r.g1 - 1 : null, asof = date(upd);
  const title = f(P.title, n, s, num(k)), desc = f(P.desc, n, s, cap(r.cap_usd), num(k), asof);
  const near = rows.slice(Math.max(0, i - 3), i + 4);
  const facts = [
    [T['d.rank'], wr(k)], [T['d.cap'], cap(r.cap_usd)],
    [T['d.price'], r.price != null ? `${r.price.toLocaleString(x.loc)} ${esc(r.currency || '')}` : null],
    [P.y1, g1 != null ? `<span class="${g1 >= 0 ? 'up' : 'dn'}">${g1 >= 0 ? '+' : ''}${num(g1 * 100, 1)}%</span>` : null],
    [T['i.sector'], r.sector ? esc(sec(r.sector)) : null], [T['i.hq'], r.country ? esc(nat(r.country)) : null],
    [T['i.next'], r.earn && r.earn * 1000 > upd ? date(new Date(r.earn * 1000)) : null],
    [P.div, r.div ? num(r.div, 2) + '%' : null],
  ].filter(v => v[1]);
  const body = `<nav class="bc"><a href="../">${esc(P.list)}</a> › ${esc(n)}</nav>
<article class="card"><div class="hd">${logo(r)}<div><h1>${esc(f(P.h1, n))}</h1><p>${esc(r.name)} · ${esc(s)}</p></div></div>
<p class="lead">${esc(desc)}</p></article>
<section class="card"><dl>${facts.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${b}</dd></div>`).join('')}</dl>
<a class="go" href="../../?c=${encodeURIComponent(s)}&amp;lang=${L}">${esc(P.live)}</a>
${[ctryOf.has(CODE[r.country]?.toLowerCase()) && `<a class="chip" href="../country/${CODE[r.country].toLowerCase()}/">${esc(f(P.cH, nat(r.country).replace(/^\S+ /, '')))}</a>`, r.sector && secOf.has(secSlug(r.sector)) && `<a class="chip" href="../sector/${secSlug(r.sector)}/">${esc(f(P.sH, sec(r.sector)))}</a>`].filter(Boolean).join('')}</section>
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

// 코인·ETF 순위: 회사 페이지가 없어서 항목은 앱 상세로 연결
const ASSETS = [['crypto', d.crypto || []], ['etf', d.etf || []]].filter(([, v]) => v.length >= MIN);
function assetPage(x, [kind, list]) {
  const { L, P, num, cap, date } = x, asof = date(upd), url = `${SITE}${L}/${kind}/`, k = kind === 'crypto' ? 'x' : 'e';
  const nm = a => a.name, h1 = P[k + 'H'], title = f(P[k + 'T'], Math.min(TOPN, list.length), asof), desc = f(P[k + 'D'], ...list.slice(0, 3).map(nm), asof);
  const price = p => p == null ? '-' : '$' + (p >= 100 ? num(p) : p >= 1 ? num(p, 2) : +p.toPrecision(3));
  const body = `<nav class="bc"><a href="../">${esc(P.list)}</a> › ${esc(h1)}</nav>
<article class="card"><h1 style="margin:0 0 6px;font-size:24px">${esc(h1)}</h1><p style="margin:0;color:var(--sub)">${esc(desc)}</p></article>
<section class="card"><ol>${list.slice(0, TOPN).map((a, i) => `<li><span class="n">${num(i + 1)}</span><span class="c"><a href="../../?c=${encodeURIComponent(a.symbol)}&amp;lang=${L}">${esc(nm(a))}</a><small>${esc(a.symbol.replace(/\d*-USD$/, ''))} · ${price(a.price)}${a.fee != null ? ' · ' + esc(f(x.T['etf.fee'], num(a.fee, 2))) : ''}</small></span><span class="v">${cap(a.cap_usd)}</span></li>`).join('')}</ol></section>
<footer>${esc(f(P.asof, asof))}</footer>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'ItemList', name: h1, itemListElement: list.slice(0, TOPN).map((a, i) => ({ '@type': 'ListItem', position: i + 1, name: nm(a) })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: P.list, item: `${SITE}${L}/` }, { '@type': 'ListItem', position: 2, name: h1, item: url }] }];
  return page({ L, title, desc, url, alt: l => `${SITE}${l}/${kind}/`, body, ld, home: '../../' });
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
}
const sm = (u, alt) => `<url><loc>${u}</loc>${LANGS.map(l => `<xhtml:link rel="alternate" hreflang="${l}" href="${alt(l)}"/>`).join('')}<lastmod>${upd.toISOString().slice(0, 10)}</lastmod></url>`;
for (const L of LANGS) {
  urls.push(sm(`${SITE}${L}/`, l => `${SITE}${l}/`));
  for (const r of rows) urls.push(sm(`${SITE}${L}/${slug(r)}/`, l => `${SITE}${l}/${slug(r)}/`));
  for (const rel of [...COUNTRIES.map(g => `country/${g[0]}`), ...SECTORS.map(g => `sector/${g[0]}`), ...ASSETS.map(g => g[0])]) urls.push(sm(`${SITE}${L}/${rel}/`, l => `${SITE}${l}/${rel}/`));
}
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`);
if (files !== LANGS.length * (rows.length + 1 + COUNTRIES.length + SECTORS.length + ASSETS.length)) throw new Error('missing pages');
console.log(`${files} pages, ${urls.length} sitemap urls → ${OUT}`);
