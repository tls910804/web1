// 검색엔진용 정적 페이지: 시총 상위 회사마다 6개 언어 HTML + 언어별 TOP 100 순위 + 한국 회사(한·영) + 환율 + 회사 비교 + sitemap.xml
// 사이트 배포(pages.yml)가 하루 한 번 최신 data.json으로 돌려요. 커밋은 하지 않고 배포 결과물(_site)에만 넣어요.
//   node tools/marketcap/pages.mjs <data.json> <출력 폴더(…/marketcap)> [회사 수, 기본 1000]
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const [, , DATA, OUT, N = '1000'] = process.argv;
const SITE = 'https://langshorts.com/marketcap/';
const here = path.dirname(fileURLToPath(import.meta.url));
const { CFG, I18N, PAGE, SLUG, COMMON_NAMES, COIN_NAMES, CCAT, CSLUG, tick, isStable, THEMES } = vm.runInNewContext(
  fs.readFileSync(path.join(here, '../../marketcap/names.js'), 'utf8') + fs.readFileSync(path.join(here, '../../marketcap/i18n.js'), 'utf8') + ';({CFG,I18N,PAGE,SLUG,COMMON_NAMES,COIN_NAMES,CCAT,CSLUG,tick,isStable,THEMES})');
const LANGS = Object.keys(PAGE), LANGS_I = ['ko', 'en', 'ja', 'zh', 'es', 'id'];  // LANGS_I: 아래 글 묶음의 언어 순서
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
  h1p: ['{0} 주가와 시가총액', '{0} stock price and market cap', '{0}の株価と時価総額', '{0}股价与市值', 'Acciones y capitalización de {0}', 'Harga saham dan kapitalisasi pasar {0}'],
  pr: ['주가는 {0}.', 'Share price: {0}.', '株価は{0}。', '股价：{0}。', 'Precio de la acción: {0}.', 'Harga saham: {0}.'],
  mk: ['상장한 시장', 'Listed on', '', '', '', ''],
  ls: ['{0}부터', 'since {0}', '', '', '', ''],  // 코스닥에서 코스피로 옮긴 회사는 옮긴 날이에요
  wk: ['주요 사업', '', '', '', '', ''],
  wkS: ['한국거래소에 등록된 내용이에요.', '', '', '', '', ''],
  nearK: ['한국에서 크기가 비슷한 회사', 'Korean companies of similar size', '', '', '', ''],
  vsN: ['다른 회사와 비교', 'Compare', '他社と比較', '与其他公司对比', 'Comparar', 'Bandingkan'],
  vsHT: ['회사 비교: 누가 더 클까? 시가총액 비교 모음 – {0} 기준', 'Company Comparisons by Market Cap: Who Is Bigger? ({0})', '企業比較：どちらが大きい？時価総額で比較（{0}時点）', '公司对比：谁更大？市值对比合集（截至{0}）', 'Comparar empresas por capitalización: ¿cuál es más grande? ({0})', 'Perbandingan Perusahaan: Mana yang Lebih Besar? ({0})'],
  vsHD: ['많이 비교하는 회사 {0}쌍의 시가총액과 수익률을 나란히 놓았어요. {1} 기준.', 'Market cap and returns side by side for {0} popular pairs of companies. As of {1}.', 'よく比較される{0}組の企業の時価総額とリターンを並べて比較。{1}時点。', '{0}组热门公司的市值与回报并排对比。截至{1}。', 'Capitalización y rentabilidad de {0} parejas de empresas, lado a lado. Datos del {1}.', 'Kapitalisasi pasar dan imbal hasil {0} pasang perusahaan, berdampingan. Per {1}.'],
  vsT: ['{0} vs {1} 시가총액 비교 – 누가 더 클까?', '{0} vs {1}: Market Cap Comparison', '{0} vs {1} 時価総額を比較 – どちらが大きい？', '{0} vs {1} 市值对比 – 谁更大？', '{0} vs {1}: comparación de capitalización', '{0} vs {1}: Perbandingan Kapitalisasi Pasar'],
  vsL: ['{0} 시가총액은 {2}, {1} 시가총액은 {3}. {0} 크기는 {1}의 {4}배예요. {5} 기준.', '{0} has a market cap of {2}; {1} has {3}. {0} is {4}× the size of {1}. As of {5}.', '時価総額は{0}が{2}、{1}が{3}。{0}は{1}の{4}倍の規模です。{5}時点。', '{0}市值为{2}，{1}市值为{3}。{0}的规模是{1}的{4}倍。截至{5}。', '{0} vale {2} en bolsa y {1}, {3}. {0} equivale a {4} veces {1}. Datos del {5}.', 'Kapitalisasi pasar {0} {2}, sedangkan {1} {3}. {0} setara {4}× {1}. Per {5}.'],
  vsU: ['{0} 시가총액이 {1}% 늘면 {2} 크기를 따라잡아요.', '{0} would need to grow {1}% to match {2}.', '{0}の時価総額が{1}%増えると{2}に並びます。', '{0}市值需再增长{1}%才能追上{2}。', '{0} tendría que crecer un {1}% para igualar a {2}.', '{0} perlu naik {1}% untuk menyamai {2}.'],
  vsR: ['최근 1년 수익률은 {0} 쪽이 더 높아요.', '{0} has the higher 1-year return.', '直近1年のリターンは{0}のほうが高くなっています。', '近一年回报更高的是{0}。', '{0} tiene mayor rentabilidad a 1 año.', 'Imbal hasil 1 tahun {0} lebih tinggi.'],
  vsR5: ['최근 5년 수익률은 {0} 쪽이 더 높아요.', '{0} has the higher 5-year return.', '直近5年のリターンは{0}のほうが高くなっています。', '近五年回报更高的是{0}。', '{0} tiene mayor rentabilidad a 5 años.', 'Imbal hasil 5 tahun {0} lebih tinggi.'],
  vsM: ['다른 비교 보기', 'More comparisons', 'ほかの比較', '更多对比', 'Más comparaciones', 'Perbandingan lain'],
  fxHT: ['오늘의 환율 – 나라별 환율 {0}개 ({1} 기준)', "Today's Exchange Rates – {0} Currencies ({1})", '今日の為替レート – {0}通貨の一覧（{1}時点）', '今日汇率 – {0}种货币汇率表（{1}）', 'Tipos de cambio de hoy – {0} divisas ({1})', 'Kurs Hari Ini – {0} Mata Uang ({1})'],
  fxHD: ['{0} 기준으로 본 나라별 환율이에요. {1}. {2} 기준.', 'Exchange rates in {0}. {1}. As of {2}.', '{0}で見た各国の為替レート。{1}。{2}時点。', '以{0}计价的各国汇率。{1}。截至{2}。', 'Tipos de cambio en {0}. {1}. Datos del {2}.', 'Kurs dalam {0}. {1}. Per {2}.'],
  fxT: ['{0} 환율 ({1}/{2}) – {3}', '{0} to {4} ({1}/{2}) – {3}', '{0} 為替レート（{1}/{2}）– {3}', '{0}汇率（{1}/{2}）– {3}', '{0} a {4} ({1}/{2}) – {3}', 'Kurs {0} ke {4} ({1}/{2}) – {3}'],
  fxO: ['{0} 환율', '{0} exchange rate', '{0}の為替レート', '{0}汇率', '{0}: tipo de cambio', 'Kurs {0}'],
  fxD: ['오늘 {0} 환율: {1}. 금액별 환산표와 최근 한 달 차트까지. {2} 기준.', '{0} today: {1}. Conversion table and one-month chart. As of {2}.', '今日の{0}：{1}。金額別の換算表と直近1か月のチャート。{2}時点。', '今日{0}：{1}。附金额换算表和近一个月走势图。截至{2}。', '{0} hoy: {1}. Tabla de conversión y gráfico de un mes. Datos del {2}.', '{0} hari ini: {1}. Tabel konversi dan grafik satu bulan. Per {2}.'],
  fxTb: ['금액별 환산표', 'Conversion table', '金額別の換算表', '金额换算表', 'Tabla de conversión', 'Tabel konversi'],
  fxG: ['최근 한 달 환율', 'Last month', '直近1か月のレート', '近一个月走势', 'Último mes', 'Sebulan terakhir'],
  fxDay: ['하루 변화', '1-day change', '前日比', '日涨跌', 'Cambio en 1 día', 'Perubahan 1 hari'],
  fxMo: ['한 달 변화', '1-month change', '1か月の変化', '近一个月变化', 'Cambio en 1 mes', 'Perubahan 1 bulan'],
  fxHi: ['한 달 최고', '1-month high', '1か月の最高', '近一个月最高', 'Máximo del mes', 'Tertinggi sebulan'],
  fxLo: ['한 달 최저', '1-month low', '1か月の最低', '近一个月最低', 'Mínimo del mes', 'Terendah sebulan'],
  fxM: ['다른 나라 환율', 'Other currencies', 'ほかの通貨', '其他货币', 'Otras divisas', 'Mata uang lain'],
  fxGo: ['환율 계산기 열기', 'Open the converter', '為替計算を開く', '打开汇率换算', 'Abrir el conversor', 'Buka kalkulator kurs'],
  coT: ['{0} ({1}) 시가총액·시세 – 코인 {2}위', '{0} ({1}) Price & Market Cap – Crypto #{2}', '{0}（{1}）時価総額・価格 – 暗号資産{2}位', '{0}（{1}）市值与价格 – 加密货币第{2}名', '{0} ({1}): precio y capitalización – cripto n.º {2}', 'Harga & Kapitalisasi Pasar {0} ({1}) – Kripto #{2}'],
  coD: ['{0} 시가총액은 {1}, 가격은 {2}(으)로 코인 순위 {3}위예요. {4} 기준.', '{0} is priced at {2} with a market cap of {1}, ranked #{3} among cryptocurrencies. As of {4}.', '{0}の時価総額は{1}、価格は{2}で、暗号資産ランキング{3}位です。{4}時点。', '{0}市值为{1}，价格为{2}，在加密货币中排名第{3}。截至{4}。', '{0} cotiza a {2} con una capitalización de {1}, n.º {3} entre las criptomonedas. Datos del {4}.', 'Harga {0} {2} dengan kapitalisasi pasar {1}, peringkat #{3} di antara kripto. Per {4}.'],
  coS: ['한눈에 보기', 'At a glance', 'ひと目でわかる', '一览', 'De un vistazo', 'Sekilas'],
  coP: ['순위에 있는 코인 {1}개 시총을 모두 더한 값의 {0}%를 차지해요.', 'It makes up {0}% of the combined market cap of the {1} coins ranked here.', '掲載{1}銘柄の時価総額合計の{0}%を占めます。', '占本站收录的{1}种币总市值的{0}%。', 'Supone el {0}% de la capitalización conjunta de las {1} monedas del ranking.', 'Menyumbang {0}% dari total kapitalisasi {1} koin di peringkat ini.'],
  coR: ['최근 1년 최고가보다 {0}% 낮고, 최저가보다 {1}% 높아요.', 'The price is {0}% below its 1-year high and {1}% above its 1-year low.', '価格は1年高値より{0}%低く、1年安値より{1}%高い水準です。', '价格比一年高点低{0}%，比一年低点高{1}%。', 'El precio está un {0}% por debajo del máximo anual y un {1}% por encima del mínimo.', 'Harganya {0}% di bawah tertinggi 1 tahun dan {1}% di atas terendahnya.'],
  coM: ['최대 발행량의 {0}%가 이미 풀렸어요.', '{0}% of the maximum supply is already in circulation.', '最大供給量の{0}%がすでに流通しています。', '最大供应量的{0}%已在流通。', 'Ya circula el {0}% del suministro máximo.', '{0}% dari pasokan maksimum sudah beredar.'],
  coN: ['순위가 비슷한 코인', 'Coins with a similar rank', '順位が近いコイン', '排名相近的币种', 'Monedas con ranking similar', 'Koin dengan peringkat serupa'],
  thH: ['{0} 시가총액 순위', '{0} by market cap', '{0}の時価総額ランキング', '{0}市值排名', '{0}: ranking por capitalización', '{0}: peringkat kapitalisasi pasar'],
  thT: ['{0} 순위 – 시가총액 TOP {1} ({2} 기준)', '{0} by Market Cap – Top {1} ({2})', '{0} 時価総額ランキング TOP{1}（{2}時点）', '{0}市值排行榜 TOP {1}（截至{2}）', '{0}: ranking por capitalización – Top {1} ({2})', '{0}: Peringkat Kapitalisasi Pasar – Top {1} ({2})'],
  thD: ['{0} {1}곳을 시가총액이 큰 순서로 모았어요. 1위 {2}, 2위 {3}, 3위 {4}. {5} 기준.', '{0} ranked by market cap: {1} companies worldwide. #1 {2}, #2 {3}, #3 {4}. As of {5}.', '{0}{1}社を時価総額の大きい順にまとめました。1位 {2}、2位 {3}、3位 {4}。{5}時点。', '{0}{1}家，按市值从大到小排列。第1名 {2}，第2名 {3}，第3名 {4}。截至{5}。', '{0} ordenadas por capitalización: {1} empresas del mundo. N.º 1 {2}, n.º 2 {3}, n.º 3 {4}. Datos del {5}.', '{0} diurutkan menurut kapitalisasi pasar: {1} perusahaan dunia. #1 {2}, #2 {3}, #3 {4}. Per {5}.'],
  thB: ['테마별 순위', 'By theme', 'テーマ別ランキング', '按主题', 'Por tema', 'Per tema'],
  thG: ['지금 시세로 보기', 'See live prices', '最新の株価で見る', '查看最新行情', 'Ver precios actuales', 'Lihat harga terbaru'],
  thK: ['한눈에 보기', 'At a glance', 'ひと目でわかる', '一览', 'De un vistazo', 'Sekilas'],
  th1: ['시가총액을 모두 더하면 {0}이에요.', 'Combined market cap: {0}.', '時価総額の合計は{0}です。', '合计市值为{0}。', 'Capitalización conjunta: {0}.', 'Total kapitalisasi pasar: {0}.'],
  th2: ['1년 동안 가장 많이 오른 회사는 {0}({1}%)예요.', 'Biggest 1-year gain: {0} ({1}%).', '1年で最も上がったのは{0}（{1}%）です。', '1年涨幅最大的是{0}（{1}%）。', 'Mayor subida en 1 año: {0} ({1}%).', 'Kenaikan terbesar dalam 1 tahun: {0} ({1}%).'],
  th3: ['1년 동안 가장 많이 내린 회사는 {0}({1}%)예요.', 'Biggest 1-year drop: {0} ({1}%).', '1年で最も下がったのは{0}（{1}%）です。', '1年跌幅最大的是{0}（{1}%）。', 'Mayor caída en 1 año: {0} ({1}%).', 'Penurunan terbesar dalam 1 tahun: {0} ({1}%).'],
  th4: ['회사가 가장 많은 나라는 {0}({1}곳)이에요.', 'Most common home country: {0} ({1} companies).', '最も多い国は{0}（{1}社）です。', '公司最多的国家或地区是{0}（{1}家）。', 'País con más empresas: {0} ({1}).', 'Negara dengan perusahaan terbanyak: {0} ({1}).'],
  coK: ['같은 종류의 코인 · {0}', 'Same category · {0}', '同じカテゴリー · {0}', '同类币种 · {0}', 'Misma categoría · {0}', 'Kategori sama · {0}'],
};
// ETF·원자재 페이지의 글 [ko, en, ja, zh, es, id]
Object.assign(MORE, {
  etT: ['{0} ETF 보수·순자산·가격 – 미국 ETF {1}위', '{0} ETF: Fee, Net Assets & Price – #{1} in the US', '{0} ETF 経費率・純資産・価格 – 米国ETF{1}位', '{0} ETF 费率·净资产·价格 – 美国ETF第{1}名', 'ETF {0}: comisión, patrimonio y precio – n.º {1} en EE. UU.', 'ETF {0}: Biaya, Aset Bersih & Harga – #{1} di AS'],
  etO: ['{0} ETF', '{0} ETF', '{0} ETF', '{0} ETF', 'ETF {0}', 'ETF {0}'],
  etD: ['{0}({1})의 순자산은 {2}, 가격은 {3}이에요. 순자산이 큰 순서로 미국 ETF {4}위예요. {5} 기준.', '{0} ({1}) has net assets of {2} and trades at {3}. It is the #{4} US-listed ETF by net assets. As of {5}.', '{0}（{1}）の純資産は{2}、価格は{3}。純資産では米国ETF{4}位です。{5}時点。', '{0}（{1}）净资产为{2}，价格为{3}，按净资产在美国ETF中排名第{4}。截至{5}。', '{0} ({1}) tiene un patrimonio de {2} y cotiza a {3}. Es el n.º {4} por patrimonio entre los ETF de EE. UU. Datos del {5}.', '{0} ({1}) memiliki aset bersih {2} dan harganya {3}. Peringkat #{4} di antara ETF AS menurut aset bersih. Per {5}.'],
  etF: ['1년 보수는 {0}%예요. {1}을 1년 동안 넣어 두면 약 {2}이 보수로 빠져요.', 'The yearly fee is {0}%: about {2} a year on {1} invested.', '経費率は年{0}%。{1}を1年間保有すると約{2}かかります。', '年费率为{0}%，持有{1}一年约需{2}。', 'La comisión anual es del {0}%: unos {2} al año por cada {1} invertidos.', 'Biaya tahunannya {0}%: sekitar {2} per tahun untuk investasi {1}.'],
  etG: ['{0} 가운데 순자산이 {1}번째로 커요.', 'By net assets it is #{1} in this group: {0}.', '{0}の中で純資産は{1}位です。', '在“{0}”中，净资产排名第{1}。', 'Por patrimonio es el n.º {1} de este grupo: {0}.', 'Menurut aset bersih, peringkat #{1} di kelompok ini: {0}.'],
  etL: ['같은 종류의 큰 ETF {0}개 가운데 보수가 {1}번째로 낮아요.', 'Its fee is the #{1} lowest of the {0} ETFs in this group.', '同じ種類のETF{0}本の中で、経費率は{1}番目に低い水準です。', '在{0}只同类ETF中，费率第{1}低。', 'Su comisión es la n.º {1} más baja de los {0} ETF de este grupo.', 'Biayanya terendah ke-{1} dari {0} ETF di kelompok ini.'],
  etS: ['같은 종류의 ETF', 'Similar ETFs', '同じ種類のETF', '同类ETF', 'ETF similares', 'ETF sejenis'],
  etFee: ['1년 보수', 'Yearly fee', '経費率（年）', '年费率', 'Comisión anual', 'Biaya tahunan'],
  etK: ['종류', 'Type', '種類', '类型', 'Tipo', 'Jenis'],
  etB: ['종류별 ETF 순위', 'ETFs by type', '種類別ETFランキング', '按类型查看ETF', 'ETF por tipo', 'ETF menurut jenis'],
  etCT: ['{0} 순위 TOP {1} – 순자산·보수 비교 ({2})', '{0}: Top {1} by Net Assets, with Fees ({2})', '{0} 純資産ランキング TOP{1}・経費率比較（{2}）', '{0}排行榜 TOP {1} – 净资产与费率（{2}）', '{0}: top {1} por patrimonio y comisión ({2})', '{0}: Top {1} menurut Aset Bersih & Biaya ({2})'],
  etCD: ['{0}를 순자산이 큰 순서로 모았어요. 1위 {1}, 2위 {2}, 3위 {3}. 1년 보수도 함께 비교해 보세요. {4} 기준.', '{0} listed in the US, ranked by net assets: #1 {1}, #2 {2}, #3 {3}. Compare yearly fees too. As of {4}.', '米国上場の{0}を純資産の大きい順に掲載。1位 {1}、2位 {2}、3位 {3}。経費率も比較できます。{4}時点。', '在美国上市的{0}，按净资产排列：第1名 {1}，第2名 {2}，第3名 {3}，并附年费率。截至{4}。', '{0} cotizados en EE. UU., por patrimonio: n.º 1 {1}, n.º 2 {2}, n.º 3 {3}. Compara también la comisión anual. Datos del {4}.', '{0} yang tercatat di AS, diurutkan menurut aset bersih: #1 {1}, #2 {2}, #3 {3}. Bandingkan juga biaya tahunannya. Per {4}.'],
  etLow: ['보수가 가장 낮은 ETF', 'Lowest yearly fees', '経費率が低いETF', '费率最低的ETF', 'Las comisiones más bajas', 'Biaya terendah'],
  kwT: ['{0} 주가·거래대금 – 한국 ETF {1}위'], kwD: ['{0}({1})의 가격은 {2}이에요. 하루 평균 {3}어치가 거래돼서, 거래대금이 큰 순서로 한국 ETF {4}위예요. {5} 기준.'],
  kwH: ['한국 ETF 순위'], kwHT: ['한국 ETF 순위 TOP {0} – 하루 거래대금 큰 순 ({1} 기준)'], kwHD: ['한국에 상장된 ETF를 하루 거래대금이 큰 순서로 모았어요. 1위 {0}, 2위 {1}, 3위 {2}. {3} 기준.'], kwV: ['거래대금은 최근 석 달의 하루 평균이에요.'],
  cmH: ['원자재 시세', 'Commodity prices', '商品価格', '大宗商品价格', 'Precios de materias primas', 'Harga komoditas'],
  cmHT: ['원자재 시세 – 금·은·국제 유가·구리 등 {0}가지 ({1} 기준)', 'Commodity Prices – Gold, Silver, Oil, Copper and More: {0} Goods ({1})', '商品価格一覧 – 金・銀・原油・銅など{0}品目（{1}時点）', '大宗商品价格 – 黄金、白银、原油、铜等{0}种（{1}）', 'Precios de materias primas: oro, plata, petróleo, cobre y más – {0} productos ({1})', 'Harga Komoditas – Emas, Perak, Minyak, Tembaga, dan Lainnya: {0} Jenis ({1})'],
  cmHD: ['국제 거래소의 원자재 가격이에요. {0}. {1} 기준.', 'Prices on world exchanges. {0}. As of {1}.', '国際取引所の商品価格。{0}。{1}時点。', '国际交易所的大宗商品价格。{0}。截至{1}。', 'Precios en las bolsas internacionales. {0}. Datos del {1}.', 'Harga di bursa dunia. {0}. Per {1}.'],
  cmO: ['{0} 시세', '{0} price', '{0}の価格', '{0}价格', 'Precio: {0}', 'Harga {0}'],
  cmT: ['{0} – {1} ({2})', '{0} – {1} ({2})', '{0} – {1}（{2}）', '{0} – {1}（{2}）', '{0} – {1} ({2})', '{0} – {1} ({2})'],
  cmD: ['{0}는 {1}. 국제 거래소 가격은 {2}이에요. 단위별 가격표와 최근 30일 흐름까지. {3} 기준.', '{0}: {1}. The exchange price is {2}. With a price table by weight or volume and a 30-day chart. As of {3}.', '{0}は{1}。取引所の価格は{2}です。単位別の価格表と30日間のチャートも。{3}時点。', '{0}：{1}。交易所价格为{2}。附单位换算价格表和30天走势图。截至{3}。', '{0}: {1}. En la bolsa cotiza a {2}. Con tabla de precios por unidad y gráfico de 30 días. Datos del {3}.', '{0}: {1}. Harga bursanya {2}. Dengan tabel harga per satuan dan grafik 30 hari. Per {3}.'],
  cmTb: ['단위별 가격표', 'Price by amount', '単位別の価格', '按单位换算', 'Precio por cantidad', 'Harga per jumlah'],
  cmQ: ['양', 'Amount', '量', '数量', 'Cantidad', 'Jumlah'],
  cmG: ['최근 30일 가격 흐름', 'Price, last 30 days', '直近30日の価格', '近30天价格走势', 'Precio, últimos 30 días', 'Harga 30 hari terakhir'],
  cm30: ['30일 변화', '30-day change', '30日間の変化', '30天变化', 'Cambio en 30 días', 'Perubahan 30 hari'],
  cmM: ['다른 원자재 시세', 'Other commodities', 'ほかの商品', '其他大宗商品', 'Otras materias primas', 'Komoditas lain'],
  cmGo: ['1년·5년 차트 보기', 'See 1- and 5-year charts', '1年・5年チャートを見る', '查看1年和5年走势', 'Ver gráficos de 1 y 5 años', 'Lihat grafik 1 dan 5 tahun'],
});
const ET_NAME = {
  st: ['미국 주식 ETF', 'US stock ETFs', '米国株ETF', '美国股票ETF', 'ETF de bolsa de EE. UU.', 'ETF saham AS'],
  th: ['업종·테마 ETF', 'Sector and theme ETFs', '業種・テーマETF', '行业主题ETF', 'ETF sectoriales y temáticos', 'ETF sektor dan tema'],
  dv: ['배당 ETF', 'Dividend ETFs', '配当ETF', '股息ETF', 'ETF de dividendos', 'ETF dividen'],
  bd: ['채권 ETF', 'Bond ETFs', '債券ETF', '债券ETF', 'ETF de bonos', 'ETF obligasi'],
  gd: ['금·은·비트코인 ETF', 'Gold, silver and Bitcoin ETFs', '金・銀・ビットコインETF', '黄金·白银·比特币ETF', 'ETF de oro, plata y bitcoin', 'ETF emas, perak, dan Bitcoin'],
  wd: ['세계 주식 ETF', 'International stock ETFs', '世界株ETF', '全球股票ETF', 'ETF de bolsa internacional', 'ETF saham global'],
  lv: ['레버리지·인버스 ETF', 'Leveraged and inverse ETFs', 'レバレッジ・インバースETF', '杠杆·反向ETF', 'ETF apalancados e inversos', 'ETF leverage dan inverse'],
};
const ET_SLUG = { st: 'us-stocks', th: 'sectors', dv: 'dividend', bd: 'bonds', gd: 'gold-bitcoin', wd: 'international', lv: 'leveraged' };
for (const k in ET_NAME) if (ET_NAME[k].length !== 6) throw new Error('etf name: ' + k);
// 테마 페이지 이름: 사람들이 검색하는 말로. 문장 맨 앞에만 써요 [ko, en, ja, zh, es, id]
const TH_NAME = {
  ai: ['AI 관련주', 'AI stocks', 'AI関連株', 'AI概念股', 'Acciones de IA', 'Saham AI'],
  it: ['IT 관련주', 'Tech stocks', 'IT関連株', '科技股', 'Acciones tecnológicas', 'Saham teknologi'],
  chip: ['반도체 관련주', 'Semiconductor stocks', '半導体関連株', '半导体概念股', 'Acciones de semiconductores', 'Saham semikonduktor'],
  robot: ['로봇 관련주', 'Robotics stocks', 'ロボット関連株', '机器人概念股', 'Acciones de robótica', 'Saham robotika'],
  ev: ['전기차·배터리 관련주', 'EV and battery stocks', 'EV・電池関連株', '电动车·电池概念股', 'Acciones de coches eléctricos y baterías', 'Saham mobil listrik dan baterai'],
  defense: ['방산 관련주', 'Defense stocks', '防衛関連株', '军工概念股', 'Acciones de defensa', 'Saham pertahanan'],
  space: ['우주 관련주', 'Space stocks', '宇宙関連株', '航天概念股', 'Acciones del sector espacial', 'Saham antariksa'],
  nuke: ['원자력 관련주', 'Nuclear energy stocks', '原子力関連株', '核电概念股', 'Acciones de energía nuclear', 'Saham energi nuklir'],
  quantum: ['양자컴퓨터 관련주', 'Quantum computing stocks', '量子コンピューター関連株', '量子计算概念股', 'Acciones de computación cuántica', 'Saham komputasi kuantum'],
  ship: ['조선 관련주', 'Shipbuilding stocks', '造船関連株', '造船概念股', 'Acciones de construcción naval', 'Saham galangan kapal'],
  drug: ['비만약 관련주', 'Weight-loss drug stocks', '肥満症薬関連株', '减肥药概念股', 'Acciones de fármacos para adelgazar', 'Saham obat penurun berat badan'],
};
for (const k in THEMES) if (TH_NAME[k]?.length !== 6) throw new Error('theme name: ' + k);

const d = JSON.parse(fs.readFileSync(DATA, 'utf8'));
const rows = d.rows.slice(0, +N);
if (rows.length < 100) throw new Error('data too small: ' + rows.length);
// 한국 회사는 1000위 밖이어도 한국어·영어 페이지를 만들어요 (비슷한 페이지가 너무 많아지지 않게 두 언어만). KRD: 한국거래소에 등록된 이름·사업
const KRD = JSON.parse(fs.readFileSync(path.join(here, 'kr.json'), 'utf8'));
const KR = d.rows.filter(r => /\.K[SQ]$/.test(r.symbol));
for (const r of KR) if (!/^9/.test(r.symbol)) r.country ||= 'South Korea';  // 9로 시작하는 건 외국 회사예요
const inTop = new Set(rows), extra = KR.filter(r => !inTop.has(r) && KRD[r.symbol]), isExtra = new Set(extra), KOEN = ['ko', 'en'];
const langsOf = r => inTop.has(r) ? LANGS : isExtra.has(r) ? KOEN : [];
const has = (r, L) => langsOf(r).includes(L);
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
const THEME = Object.entries(THEMES).map(([k, s]) => [k, d.rows.filter(r => s.has(r.symbol))]).filter(([, v]) => v.length >= MIN);  // 앱의 테마 단추와 같은 회사
const ctryOf = new Set(COUNTRIES.map(c => c[0])), secOf = new Set(SECTORS.map(c => c[0]));

function ctx(L) {
  const C = CFG[L], T = { ...I18N.en, ...I18N[L] }, li = LANGS_I.indexOf(L), loc = C.loc;
  const P = { ...PAGE[L], ...Object.fromEntries(Object.entries(MORE).map(([k, v]) => [k, v[li]])), fxH: T['lk.fx'], vsH: T['lk.vs'] };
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
.langs{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13px}footer{color:var(--sub);font-size:12.5px;text-align:center;margin-top:8px}
.vs{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}.vs th,.vs td{padding:10px 6px;border-top:1px solid var(--line);text-align:right;font-weight:600}.vs thead th,.vs thead td{border-top:0}.vs th:first-child,.vs td:first-child{text-align:left;padding-left:0;font-weight:500;color:var(--sub)}.vs td:last-child,.vs th:last-child{padding-right:0}.two{display:grid;gap:8px 32px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}
.bars p{display:flex;justify-content:space-between;gap:12px;margin:0 0 6px}.bars i{display:block;height:20px;border-radius:6px;background:var(--blue)}.bars div+div{margin-top:16px}.bars div+div i{background:#ff9f43}`;

const logo = r => `<span class="logo" aria-hidden="true">${esc(r.name[0])}<img src="https://financialmodelingprep.com/image-stock/${encodeURIComponent(r.symbol)}.png" alt="" loading="lazy" onerror="this.remove()"></span>`;
const LN = { ko: '한국어', en: 'English', ja: '日本語', zh: '中文', es: 'Español', id: 'Bahasa Indonesia' };

function page({ L, title, desc, url, alt, body, ld, home, langs = LANGS }) {
  const alts = langs.map(l => `<link rel="alternate" hreflang="${l}" href="${alt(l)}">`).join('') + `<link rel="alternate" hreflang="x-default" href="${!langs.includes('en') ? alt(langs[0]) : alt('en') === SITE + 'en/' ? SITE : alt('en')}">`;  // 첫 화면은 기기 언어로 열리는 /marketcap/ 이 기본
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
<footer><nav class="langs" aria-label="Language">${langs.map(l => `<a href="${alt(l)}" hreflang="${l}" lang="${l}">${LN[l]}</a>`).join('')}</nav><p><a href="/">Langshorts${L === 'ko' ? '(랭쇼츠)' : ''}</a></p></footer>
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
  const asof = date(upd);
  const price = r.price == null ? null : L === 'ko' && r.currency === 'KRW' ? num(r.price) + '원' : `${r.price.toLocaleString(x.loc)} ${r.currency || ''}`.trim();
  const title = f(P.title, n, s, num(k)), desc = f(P.desc, n, s, cap(r.cap_usd), num(k), asof) + (price ? (L === 'ja' || L === 'zh' ? '' : ' ') + f(P.pr, price) : '');
  const ex = isExtra.has(r), pool = ex ? KR.filter(o => has(o, L)) : rows, at = pool.indexOf(r), near = pool.slice(Math.max(0, at - 3), at + 4), kd = KRD[s];
  const cc = CODE[r.country]?.toLowerCase(), ctry = byCtry.get(cc), sk = r.sector && secSlug(r.sector), peers = bySec.get(sk), si = peers?.indexOf(r) ?? -1;
  const g5 = r.g5 ? 1 / r.g5 - 1 : null, top = rows[0], share = r.cap_usd / top.cap_usd * 100;
  const list = [
    [T['d.rank'], wr(k)], [T['d.cap'], cap(r.cap_usd)],
    [T['d.price'], price && esc(price)],
    [P.y1, pc(x, r.y1, 0)], [P.y5, g5 != null ? pc(x, g5 * 100, 0) : null],
    [T['i.sector'], r.sector ? esc(sec(r.sector)) : null], [T['i.hq'], r.country ? esc(nat(r.country)) : null],
    [T['i.next'], r.earn && r.earn * 1000 > upd ? date(new Date(r.earn * 1000)) : null],
    [P.div, r.div ? num(r.div, 2) + '%' : null],
    [P.mk, P.mk && kd ? (kd.m === '유가' ? (L === 'ko' ? '코스피' : 'KOSPI') : kd.m.startsWith('코스닥') ? (L === 'ko' ? '코스닥' : 'KOSDAQ') : esc(kd.m)) + ` <small>${esc(f(P.ls, date(new Date(kd.d))))}</small>` : null],
  ];
  const work = L === 'ko' && kd?.w.length > 1 ? `<section class="card"><h2>${esc(P.wk)}</h2><p style="margin:0">${esc(kd.w)}</p><p style="margin:6px 0 0;font-size:12.5px;color:var(--sub)">${esc(P.wkS)}</p></section>` : '';
  const vs = VS.filter(v => v.langs.includes(L) && (v.a === r || v.b === r));
  const big = story(P.size, [
    ctry && f(P.inC, nat(r.country).replace(/^\S+ /, ''), num(ctry.indexOf(r) + 1)),
    si >= 0 && f(P.inS, sec(r.sector), num(si + 1)),
    i > 0 && gap(x, d.rows[i - 1], r, k, nm(d.rows[i - 1])),
    i > 0 && f(P.top, nm(top), num(share, share < 1 ? 2 : 1)),
  ]);
  // 같은 업종에서 바로 위아래 회사 (페이지가 있는 회사만)
  const rivals = si >= 0 ? peers.slice(Math.max(0, si - 3), si + 4).filter(o => o !== r && has(o, L)) : [];
  const riv = rivals.length ? `<section class="card"><h2>${esc(f(P.riv, sec(r.sector)))}</h2><ol>${rivals.map(o => `<li><span class="n">${num(rank[o.symbol])}</span><span class="c"><a href="../${slug(o)}/">${esc(nm(o))}</a><small>${esc(f(P.x, num(o.cap_usd / r.cap_usd, 2)))}</small></span><span class="v">${cap(o.cap_usd)}</span></li>`).join('')}</ol></section>` : '';
  const body = `<nav class="bc"><a href="../">${esc(P.list)}</a> › ${esc(n)}</nav>
<article class="card"><div class="hd">${logo(r)}<div><h1>${esc(f(P.h1p, n))}</h1><p>${esc(r.name)} · ${esc(s)}</p></div></div>
<p class="lead">${esc(desc)}</p></article>
<section class="card">${facts(list)}
<a class="go" href="../../?c=${encodeURIComponent(s)}&amp;lang=${L}">${esc(P.live)}</a>
${[ctryOf.has(CODE[r.country]?.toLowerCase()) && `<a class="chip" href="../country/${CODE[r.country].toLowerCase()}/">${esc(f(P.cH, nat(r.country).replace(/^\S+ /, '')))}</a>`, r.sector && secOf.has(secSlug(r.sector)) && `<a class="chip" href="../sector/${secSlug(r.sector)}/">${esc(f(P.sH, sec(r.sector)))}</a>`, ...THEME.filter(g => g[1].includes(r)).map(g => thChips(x, '../theme/', [g[0]]))].filter(Boolean).join('')}</section>
${work}${big}${graph(r.spark, P.g30)}${vs.length ? `<section class="card"><h2>${esc(P.vsN)}</h2><p class="chips">${vs.map(v => vsChip(x, v, '../')).join('')}</p></section>` : ''}${riv}
<section class="card"><h2>${esc(ex ? P.nearK : P.near)}</h2><ol>${near.map(o => { const j = rank[o.symbol]; return `<li${o === r ? ' class="me" aria-current="page"' : ''}><span class="n">${num(j)}</span><span class="c">${o === r ? `<b>${esc(nm(o))}</b>` : `<a href="../${slug(o)}/">${esc(nm(o))}</a>`}<small>${esc(o.symbol)}</small></span><span class="v">${cap(o.cap_usd)}</span></li>`; }).join('')}</ol></section>
<footer>${esc(f(P.asof, asof))}</footer>`;
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Corporation', name: n, legalName: r.name, tickerSymbol: s, url, ...(r.country && { address: { '@type': 'PostalAddress', addressCountry: CODE[r.country] || r.country } }) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: P.list, item: `${SITE}${L}/` }, { '@type': 'ListItem', position: 2, name: n, item: url }] },
  ];
  return page({ L, title, desc, url, alt: l => `${SITE}${l}/${slug(r)}/`, body, ld, home: '../../', langs: langsOf(r) });
}

// 나라·업종 순위: 페이지가 있는 회사는 회사 페이지로, 없으면 앱 상세로
function listPage(x, { rel, list, h1, title, desc, topn = TOPN, go = '', mid = '', sub = () => '', end = '' }) {
  const { L, P, num, cap, nm, nat, date } = x, url = `${SITE}${L}/${rel}/`, asof = date(upd), top = list.slice(0, topn);
  const href = r => has(r, L) ? `../../${slug(r)}/` : `../../../?c=${encodeURIComponent(r.symbol)}&amp;lang=${L}`;
  const body = `<nav class="bc"><a href="../../">${esc(P.list)}</a> › ${esc(h1)}</nav>
<article class="card"><h1 style="margin:0 0 6px;font-size:24px">${esc(h1)}</h1><p style="margin:0;color:var(--sub)">${esc(desc)}</p>${go}</article>
${mid}<section class="card"><ol>${top.map((r, i) => `<li><span class="n">${num(i + 1)}</span><span class="c"><a href="${href(r)}">${esc(nm(r))}</a><small>${esc(r.symbol)} · ${esc(x.wr(rank[r.symbol]))}${sub(r)}</small></span><span class="v">${cap(r.cap_usd)}</span></li>`).join('')}</ol></section>
${end}<footer>${esc(f(P.asof, asof))}</footer>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'ItemList', name: h1, itemListElement: top.map((r, i) => ({ '@type': 'ListItem', position: i + 1, name: nm(r), ...(has(r, L) && { url: `${SITE}${L}/${slug(r)}/` }) })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: P.list, item: `${SITE}${L}/` }, { '@type': 'ListItem', position: 2, name: h1, item: url }] }];
  return page({ L, title: f(title, Math.min(topn, list.length), asof), desc, url, alt: l => `${SITE}${l}/${rel}/`, body, ld, home: '../../../' });
}
const top3 = (x, list) => list.slice(0, 3).map(x.nm);
function countryPage(x, [code, list]) {
  const n = x.nat(list[0].country).replace(/^\S+ /, ''), asof = x.date(upd), P = x.P;
  return listPage(x, { rel: `country/${code}`, list, topn: code === 'kr' ? list.length : TOPN, h1: f(P.cH, n), title: f(P.cT, n, '{0}', '{1}'), desc: f(P.cD, n, ...top3(x, list), asof) });
}
function sectorPage(x, [code, list]) {
  const n = x.sec(list[0].sector), asof = x.date(upd), P = x.P;
  return listPage(x, { rel: `sector/${code}`, list, h1: f(P.sH, n), title: f(P.sT, n, '{0}', '{1}'), desc: f(P.sD, n, ...top3(x, list), asof) });
}
const thName = (x, k) => TH_NAME[k][LANGS_I.indexOf(x.L)];
const thChips = (x, to, ks = THEME.map(g => g[0])) => ks.map(k => `<a class="chip" href="${to}${k}/">${esc(thName(x, k))}</a>`).join('');
function themePage(x, [code, list]) {
  const { L, P, num, nm, nat } = x, n = thName(x, code), asof = x.date(upd), yr = list.filter(r => r.y1 != null).sort((a, b) => b.y1 - a.y1), hi = yr[0], lo = yr.at(-1);
  const by = {}; for (const r of list) if (r.country) by[r.country] = (by[r.country] || 0) + 1;
  const [c, k] = Object.entries(by).sort((a, b) => b[1] - a[1])[0] || [];
  return listPage(x, { rel: `theme/${code}`, list, h1: f(P.thH, n), title: f(P.thT, n, '{0}', '{1}'), desc: f(P.thD, n, num(list.length), ...top3(x, list), asof),
    go: `\n<a class="go" href="../../../?theme=${code}&amp;lang=${L}">${esc(P.thG)}</a>`,
    mid: story(P.thK, [f(P.th1, x.cap(list.reduce((s, r) => s + r.cap_usd, 0))), hi?.y1 > 0 && f(P.th2, nm(hi), '+' + num(hi.y1)), lo?.y1 < 0 && f(P.th3, nm(lo), num(lo.y1)), c && f(P.th4, nat(c).replace(/^\S+ /, ''), num(k))]) + '\n',
    sub: r => r.y1 != null ? ` · <span style="white-space:nowrap">${esc(P.y1)} ${pc(x, r.y1)}</span>` : '',
    end: `<section class="card"><h2>${esc(P.thB)}</h2><p class="chips">${thChips(x, '../', THEME.map(g => g[0]).filter(v => v !== code))}</p></section>\n<footer>${esc(f(x.T['th.t.note'], num(list.length)))}</footer>\n` });
}

// 코인·ETF 순위: 코인은 코인 페이지로, ETF는 앱 상세로 연결
const ASSETS = [['crypto', d.crypto || []], ['etf', d.etf || []]].filter(([, v]) => v.length >= MIN);
function assetPage(x, [kind, list]) {
  const { L, P, num, cap, date } = x, asof = date(upd), url = `${SITE}${L}/${kind}/`, k = kind === 'crypto' ? 'x' : 'e';
  const coin = kind === 'crypto', nm = coin ? x.cn : a => a.name, h1 = P[k + 'H'], title = f(P[k + 'T'], Math.min(TOPN, list.length), asof), desc = f(P[k + 'D'], ...list.slice(0, 3).map(nm), asof);
  const price = p => p == null ? '-' : '$' + (p >= 100 ? num(p) : p >= 1 ? num(p, 2) : +p.toPrecision(3));
  const body = `<nav class="bc"><a href="../">${esc(P.list)}</a> › ${esc(h1)}</nav>
<article class="card"><h1 style="margin:0 0 6px;font-size:24px">${esc(h1)}</h1><p style="margin:0;color:var(--sub)">${esc(desc)}</p></article>
${coin ? '' : etChips(x, '')}<section class="card"><ol>${(coin ? list : list.slice(0, TOPN)).map((a, i) => `<li><span class="n">${num(i + 1)}</span><span class="c"><a href="${coin && coinPage.has(a) ? coinPage.get(a) + '/' : etfPage.has(a) ? etfPage.get(a) + '/' : `../../?c=${encodeURIComponent(a.symbol)}&amp;lang=${L}`}">${esc(nm(a))}</a><small>${esc(coin ? tick(a) : a.symbol)} · ${price(a.price)}${a.fee != null ? ' · ' + esc(f(x.T['etf.fee'], num(a.fee, 2))) : ''}</small></span><span class="v">${cap(a.cap_usd)}</span></li>`).join('')}</ol></section>
<footer>${esc(f(P.asof, asof))}</footer>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'ItemList', name: h1, itemListElement: list.slice(0, TOPN).map((a, i) => ({ '@type': 'ListItem', position: i + 1, name: nm(a), ...((coinPage.get(a) || etfPage.get(a)) && { url: `${url}${coinPage.get(a) || etfPage.get(a)}/` }) })) },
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

// ETF: 미국 상장은 순자산이 큰 100개(6개 언어), 한국 상장은 거래대금이 큰 100개(한국어만). 종류(g)는 assets.py가 나눠요
// shortcut: 100위 안팎은 순위가 바뀌면 페이지가 생겼다 없어져요. 검색에서 들어오는 사람이 생기면 한 번 만든 페이지는 남기기
const ETF = d.etf || [], ETK = d.etk || [], ETN = 100, etfPage = new Map();
for (const a of ETF.slice(0, ETN)) etfPage.set(a, a.symbol.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
for (const a of ETK.slice(0, ETN)) etfPage.set(a, a.symbol.slice(0, 6).toLowerCase());
const ETG = Object.keys(ET_SLUG).map(g => [g, ETF.filter(a => a.g === g)]).filter(([, v]) => v.length >= MIN);
const egName = (x, g) => ET_NAME[g][LANGS_I.indexOf(x.L)];
const etChips = (x, up, not) => `<section class="card"><h2>${esc(x.P.etB)}</h2><p class="chips">${ETG.filter(([g]) => g !== not).map(([g]) => `<a class="chip" href="${up}${ET_SLUG[g]}/">${esc(egName(x, g))}</a>`).join('')}${x.L === 'ko' && ETK.length && not !== 'kr' ? `<a class="chip" href="${up}kr/">${esc(x.P.kwH)}</a>` : ''}</p></section>\n`;
// 내 화폐로 어림하기 좋은 금액과 그 보수
const INV = { KRW: 1e7, JPY: 1e6, CNY: 1e5, EUR: 1e4, IDR: 1e8, USD: 1e4 };
const cash = (x, v) => { const c = fx[x.C.cur] ? x.C.cur : 'USD'; return x.L === 'ko' && c === 'KRW' ? (v >= 1e4 && v % 1e4 === 0 ? x.num(v / 1e4) + '만 원' : x.num(v) + '원') : new Intl.NumberFormat(x.loc, { style: 'currency', currency: c, maximumFractionDigits: v < 10 ? 2 : 0, minimumFractionDigits: 0 }).format(v); };
const won = (x, v) => x.num(v) + '원';
const etRow = (x, up, a, i, me) => { const kr = a.currency, n = `<b>${esc(kr ? a.name : a.symbol)}</b>`, to = etfPage.get(a);
  return `<li${a === me ? ' class="me" aria-current="page"' : ''}><span class="n">${x.num(i)}</span><span class="c">${a === me ? n : `<a href="${to ? up + to + '/' : `${up}../../../?c=${encodeURIComponent(a.symbol)}&amp;lang=${x.L}`}">${n}</a>`}<small>${esc(kr ? a.symbol.slice(0, 6) + ' · ' + won(x, a.price) : a.name)}${a.fee != null ? `<br>${esc(f(x.T['etf.fee'], x.num(a.fee, 2)))}` : ''}</small></span><span class="v">${kr ? x.cap(a.vol / fx.KRW) : x.cap(a.cap_usd)}</span></li>`; };
function etfGroup(x, [g, list]) {
  const { L, P, num, date } = x, n = egName(x, g), rel = `etf/${ET_SLUG[g]}`, url = `${SITE}${L}/${rel}/`, asof = date(upd), top = list.slice(0, ETN);
  const title = f(P.etCT, n, num(top.length), asof), desc = f(P.etCD, n, ...list.slice(0, 3).map(a => a.symbol), asof), low = list.filter(a => a.fee > 0).sort((a, b) => a.fee - b.fee || b.cap_usd - a.cap_usd).slice(0, 5);
  const body = `<nav class="bc"><a href="../../">${esc(P.list)}</a> › <a href="../">${esc(P.eH)}</a> › ${esc(n)}</nav>
${head(n, desc)}
${low.length ? `<section class="card"><h2>${esc(P.etLow)}</h2><ol>${low.map((a, i) => etRow(x, '../', a, i + 1).replace(/<br>[^<]*/, '').replace(/<span class="v">.*?<\/span>/, `<span class="v">${num(a.fee, 2)}%</span>`)).join('')}</ol></section>` : ''}
<section class="card"><h2>${esc(x.T['et.cap'])}</h2><ol>${top.map((a, i) => etRow(x, '../', a, i + 1)).join('')}</ol></section>
${etChips(x, '../', g)}<footer>${esc(f(P.asof, asof))}</footer>`;
  return page({ L, title, desc, url, alt: l => `${SITE}${l}/${rel}/`, body, ld: crumb([P.list, `${SITE}${L}/`], [P.eH, `${SITE}${L}/etf/`], [n, url]), home: '../../../' });
}
function etfOne(x, a) {
  const { L, T, P, num, cap, date } = x, k = ETF.indexOf(a) + 1, s = a.symbol, to = etfPage.get(a), url = `${SITE}${L}/etf/${to}/`, asof = date(upd), px = [].concat(x.cpx(a.price));
  const g = ETG.find(v => v[0] === a.g), peers = g?.[1] || [], at = peers.indexOf(a), fees = peers.filter(o => o.fee != null), inv = INV[fx[x.C.cur] ? x.C.cur : 'USD'];
  const title = f(P.etT, s, num(k)), desc = f(P.etD, a.name, s, cap(a.cap_usd), px[0], num(k), asof);
  const from = Math.max(0, Math.min(at - 3, peers.length - 7));
  const body = `<nav class="bc"><a href="../../">${esc(P.list)}</a> › <a href="../">${esc(P.eH)}</a> › ${esc(s)}</nav>
<article class="card"><div class="hd"><span class="logo" aria-hidden="true">${esc(s[0])}</span><div><h1>${esc(f(P.etO, s))}</h1><p>${esc(a.name)}</p></div></div>
<p class="lead">${esc(desc)}</p></article>
<section class="card">${facts([[T['et.cap'], cap(a.cap_usd)], [P.etFee, a.fee != null ? num(a.fee, 2) + '%' : null], [T['c.price'], esc(px[0]) + (px[1] ? ` <small>${esc(px[1])}</small>` : '')], [P.fxDay, a.change_pct ? pc(x, a.change_pct, 2) : null], [P.etK, g ? esc(egName(x, a.g)) : null]])}
<a class="go" href="../../../?c=${encodeURIComponent(s)}&amp;lang=${L}#etf">${esc(P.cmGo)}</a></section>
${story(P.coS, [a.fee > 0 && f(P.etF, num(a.fee, 2), cash(x, inv), cash(x, inv * a.fee / 100)), at >= 0 && f(P.etG, egName(x, a.g), num(at + 1)), a.fee != null && fees.length > 4 && f(P.etL, num(fees.length), num(fees.filter(o => o.fee < a.fee).length + 1))])}
${peers.length > 1 ? `<section class="card"><h2>${esc(P.etS)}</h2><ol>${peers.slice(from, from + 7).map((o, i) => etRow(x, '../', o, from + i + 1, a)).join('')}</ol></section>\n` : ''}${etChips(x, '../')}<footer>${esc(f(P.asof, asof))}</footer>`;
  return page({ L, title, desc, url, alt: l => `${SITE}${l}/etf/${to}/`, body, ld: crumb([P.list, `${SITE}${L}/`], [P.eH, `${SITE}${L}/etf/`], [s, url]), home: '../../../' });
}
function etkHub(x) {
  const { P, num, date } = x, url = `${SITE}ko/etf/kr/`, asof = date(upd), top = ETK.slice(0, ETN), desc = f(P.kwHD, ...top.slice(0, 3).map(a => a.name), asof);
  const body = `<nav class="bc"><a href="../../">${esc(P.list)}</a> › <a href="../">${esc(P.eH)}</a> › ${esc(P.kwH)}</nav>
${head(P.kwH, desc)}
<section class="card"><ol>${top.map((a, i) => etRow(x, '../', a, i + 1)).join('')}</ol></section>
${etChips(x, '../', 'kr')}<footer>${esc(P.kwV)} ${esc(f(P.asof, asof))}</footer>`;
  return page({ L: 'ko', title: f(P.kwHT, num(top.length), asof), desc, url, alt: () => url, body, ld: crumb([P.list, `${SITE}ko/`], [P.eH, `${SITE}ko/etf/`], [P.kwH, url]), home: '../../../', langs: ['ko'] });
}
function etkOne(x, a) {
  const { T, P, num, cap, date } = x, k = ETK.indexOf(a) + 1, c = a.symbol.slice(0, 6), url = `${SITE}ko/etf/${etfPage.get(a)}/`, asof = date(upd);
  const desc = f(P.kwD, a.name, c, won(x, a.price), cap(a.vol / fx.KRW), num(k), asof), peers = ETK.filter(o => o.g === a.g && o.c === a.c), at = peers.indexOf(a), from = Math.max(0, Math.min(at - 3, peers.length - 7));
  const body = `<nav class="bc"><a href="../../">${esc(P.list)}</a> › <a href="../kr/">${esc(P.kwH)}</a> › ${esc(a.name)}</nav>
<article class="card"><div class="hd"><span class="logo" aria-hidden="true">${esc(a.name[0])}</span><div><h1>${esc(a.name)}</h1><p>${esc(c)} · 한국 ETF</p></div></div>
<p class="lead">${esc(desc)}</p></article>
<section class="card">${facts([[T['c.price'], won(x, a.price)], [P.fxDay, a.change_pct ? pc(x, a.change_pct, 2) : null], [T['et.vol'], cap(a.vol / fx.KRW)]])}
<a class="go" href="../../../?c=${encodeURIComponent(a.symbol)}&amp;lang=ko#etf">${esc(P.cmGo)}</a></section>
${peers.length > 1 ? `<section class="card"><h2>${esc(P.etS)}</h2><ol>${peers.slice(from, from + 7).map(o => etRow(x, '../', o, ETK.indexOf(o) + 1, a)).join('')}</ol></section>\n` : ''}${etChips(x, '../')}<footer>${esc(P.kwV)} ${esc(f(P.asof, asof))}</footer>`;
  return page({ L: 'ko', title: f(P.kwT, a.name, num(k)), desc, url, alt: () => url, body, ld: crumb([P.list, `${SITE}ko/`], [P.kwH, `${SITE}ko/etf/kr/`], [a.name, url]), home: '../../../', langs: ['ko'] });
}

// 원자재: 이름·단위는 앱의 cmd.js에서 그대로 가져와요. 사람들이 검색하는 말이 다른 것만 여기서 바꿔요
const { CMT, CMN, CMG } = vm.runInNewContext(fs.readFileSync(path.join(here, '../../marketcap/cmd.js'), 'utf8').split('\nlet cmd=')[0] + ';({CMT,CMN,CMG})');
const CM_FIX = { ko: { 'CL=F': '국제 유가 (WTI)', 'BZ=F': '국제 유가 (브렌트유)', 'GC=F': '국제 금', 'SI=F': '국제 은', 'TTF=F': '유럽 천연가스', 'NG=F': '미국 천연가스' } };
const CMD = CMG.flatMap(([h, l]) => l.split(' ').map(s => [h, (d.cmd || []).find(m => m.symbol === s)])).filter(([, m]) => m?.price > 0 && (m.cur !== 'EUR' || d.fx?.EUR?.p));
const cmSlug = m => CMN[m.symbol][1].split('|')[1].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
function cmOf(x, m) {
  const { L, T, P } = x, i = LANGS_I.indexOf(L), [ic, names, u] = CMN[m.symbol], [n, unit, per] = CMT[u], usd = m.cur === 'EUR' ? m.price / d.fx.EUR.p : m.price, gram = unit === 'g';
  const name = CM_FIX[L]?.[m.symbol] || names.split('|')[i], money = v => [].concat(x.cpx(v))[0], raw = (m.cur === 'EUR' ? '€' : '$') + m.price.toLocaleString('en', m.price >= 100 ? { maximumFractionDigits: 2 } : { maximumSignificantDigits: 5 });
  const ask = [per.split('|')[i], raw], b = unit === 'm³' && L === 'ko' ? '㎥' : unit;
  // 금·은은 한국에서 쓰는 '돈'(3.75g)으로
  const don = gram && L === 'ko', easy = don ? `1돈(3.75g)에 약 ${money(usd / n * 3.75)}` : f(T['cm.per'], b, money(usd / n));
  const k = v => x.num(v) + b, amt = don ? [[1, '1g'], [3.75, '1돈 (3.75g)'], [18.75, '5돈 (18.75g)'], [37.5, '10돈 (37.5g)'], [100, '100g'], [1000, '1kg']] : gram ? [[1, '1g'], [10, '10g'], [n, '1 oz (31.1g)'], [100, '100g'], [1000, '1kg']] : [1, 10, 100, 1000].map(v => [v, k(v)]);
  const [t, bg, c] = (ic || (m.symbol === 'GC=F' ? 'Au|#f3d27a|#5c4300' : 'Ag|#e3e7ec|#3b4048')).split('|');
  return { m, name, h1: f(P.cmO, name)[0].toUpperCase() + f(P.cmO, name).slice(1), usd, n, easy, raw: (/ko|ja|zh/.test(L) ? ask : ask.reverse()).join(' '), table: amt.map(([v, l]) => [l, money(usd / n * v)]), home: money(usd), icon: `<span class="logo" aria-hidden="true" style="background:${bg || '#f3f4f6'};color:${c || 'inherit'}${c ? '' : ';font-size:26px'}">${t}</span>` };
}
function cmPage(x, m) {
  const { L, T, P, date } = x, o = cmOf(x, m), to = cmSlug(m), url = `${SITE}${L}/commodity/${to}/`, asof = date(upd);
  const title = f(P.cmT, o.h1, o.easy, asof), desc = f(P.cmD, o.h1, o.easy, o.raw, asof);
  const body = `<nav class="bc"><a href="../../">${esc(P.list)}</a> › <a href="../">${esc(P.cmH)}</a> › ${esc(o.name)}</nav>
<article class="card"><div class="hd">${o.icon}<div><h1>${esc(o.h1)}</h1><p>${esc(asof)}</p></div></div><p class="lead" style="font-size:22px;font-weight:800">${esc(o.easy)}</p><p style="margin:4px 0 0;color:var(--sub)">${esc(desc)}</p></article>
<section class="card">${facts([[T['cm.base'], `${esc(o.raw)}${o.home[0] === '$' ? '' : ` <small>${esc(o.home)}</small>`}`], [P.fxDay, m.change_pct ? pc(x, m.change_pct, 2) : null], [P.cm30, m.chg30 != null ? pc(x, m.chg30, 2) : null]])}
<a class="go" href="../../../?c=${encodeURIComponent(m.symbol)}&amp;lang=${L}#cmd">${esc(P.cmGo)}</a></section>
<section class="card"><h2>${esc(P.cmTb)}</h2><table class="vs"><thead><tr><th scope="col">${esc(P.cmQ)}</th><th scope="col">${esc(T['c.price'])}</th></tr></thead><tbody>${o.table.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</tbody></table></section>
${graph(m.spark, P.cmG)}<section class="card"><h2>${esc(P.cmM)}</h2><p class="chips">${CMD.filter(([, v]) => v !== m).map(([, v]) => `<a class="chip" href="../${cmSlug(v)}/">${esc(cmOf(x, v).name)}</a>`).join('')}</p></section>
<footer>${esc(T['cm.fn'])} ${esc(f(P.asof, asof).split(' · ')[0])}</footer>`;
  return page({ L, title, desc, url, alt: l => `${SITE}${l}/commodity/${to}/`, body, ld: crumb([P.list, `${SITE}${L}/`], [P.cmH, `${SITE}${L}/commodity/`], [o.h1, url]), home: '../../../' });
}
function cmHub(x) {
  const { L, T, P, num, date } = x, asof = date(upd), url = `${SITE}${L}/commodity/`, pick = ['GC=F', 'CL=F', 'HG=F'].map(s => CMD.find(([, m]) => m.symbol === s)).filter(Boolean).map(([, m]) => cmOf(x, m));
  const desc = f(P.cmHD, pick.map(o => `${o.name} ${o.easy}`).join(', '), asof);
  const body = `<nav class="bc"><a href="../">${esc(P.list)}</a> › ${esc(P.cmH)}</nav>
${head(P.cmH, desc)}
${CMG.map(([h]) => [h, CMD.filter(v => v[0] === h)]).filter(([, v]) => v.length).map(([h, v]) => `<section class="card"><h2>${esc(T[h])}</h2><ol>${v.map(([, m]) => { const o = cmOf(x, m); return `<li>${o.icon.replace('style="', 'style="width:36px;height:36px;font-size:15px;')}<span class="c"><a href="${cmSlug(m)}/">${esc(o.name)}</a><small>${esc(o.easy)}</small></span><span class="v">${esc(o.raw)}<small style="display:block;font-weight:500">${m.chg30 == null ? '' : esc(P.cm30) + ' ' + pc(x, m.chg30, 1)}</small></span></li>`; }).join('')}</ol></section>`).join('\n')}
<footer>${esc(T['cm.fn'])} ${esc(f(P.asof, asof).split(' · ')[0])}</footer>`;
  return page({ L, title: f(P.cmHT, num(CMD.length), asof), desc, url, alt: l => `${SITE}${l}/commodity/`, body, ld: crumb([P.list, `${SITE}${L}/`], [P.cmH, url]), home: '../../' });
}

// 회사 둘 비교: 사람들이 자주 견주는 것만 손으로 골랐어요. 큰 회사가 앞에 와요
const bySym = new Map(d.rows.map(r => [r.symbol, r]));
const VS = `AAPL-MSFT AAPL-NVDA AAPL-GOOGL AAPL-005930.KS MSFT-GOOGL MSFT-NVDA NVDA-AMD NVDA-AVGO NVDA-TSM NVDA-005930.KS AMZN-WMT AMZN-GOOGL AMZN-BABA META-GOOGL META-0700.HK
TSLA-7203.T TSLA-002594.SZ TSLA-005380.KS TSLA-SPCX SPCX-ANT TSM-005930.KS TSM-INTC TSM-ASML 005930.KS-000660.KS 005930.KS-INTC 005930.KS-6758.T 000660.KS-MU 005380.KS-7203.T 005380.KS-000270.KS
035420.KS-035720.KS 373220.KS-300750.SZ 207940.KS-068270.KS 012450.KS-LMT 352820.KS-259960.KS 066570.KS-005930.KS 105560.KS-055550.KS KO-PEP MCD-SBUX NKE-ADS.DE V-MA JPM-BAC DIS-NFLX COST-WMT
LLY-NVO BABA-0700.HK INTC-AMD AIR.PA-BA XOM-2222.SR ORCL-CRM MC.PA-RMS.PA 6758.T-7974.T`.split(/\s+/).map(p => {
  const [a, b] = p.match(/^(.+?)-(.+)$/).slice(1).map(s => bySym.get(s)).sort((m, n) => (n?.cap_usd || 0) - (m?.cap_usd || 0));
  if (!a || !b) { console.warn('::warning::비교 페이지에서 빠진 회사:', p); return null; }
  // 주소는 큰 순서가 바뀌어도 그대로여야 해서 적어 둔 순서로 만들어요
  const [s1, s2] = p.match(/^(.+?)-(.+)$/).slice(1).map(s => slug(bySym.get(s)));
  return { a, b, k: `${s1}-vs-${s2}`, langs: LANGS.filter(l => has(a, l) && has(b, l)) };
}).filter(v => v?.langs.length);
const vsChip = (x, v, up) => `<a class="chip" href="${up}vs/${v.k}/">${esc(x.nm(v.a))} vs ${esc(x.nm(v.b))}</a>`;
const crumb = (...l) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: l.map(([name, item], j) => ({ '@type': 'ListItem', position: j + 1, name, item })) });
const head = (h1, desc) => `<article class="card"><h1 style="margin:0 0 6px;font-size:24px;line-height:1.3">${esc(h1)}</h1><p style="margin:0;color:var(--sub)">${esc(desc)}</p></article>`;
function vsPage(x, v) {
  const { L, T, P, num, cap, nm, nat, sec, wr, date } = x, { a, b } = v, A = nm(a), B = nm(b), asof = date(upd), url = `${SITE}${L}/vs/${v.k}/`;
  const q = a.cap_usd / b.cap_usd, title = f(P.vsT, A, B), desc = f(P.vsL, A, B, cap(a.cap_usd), cap(b.cap_usd), num(q, q < 1.01 ? 3 : q < 10 ? 2 : 0), asof);
  const g = (r, k) => k === 'y1' ? r.y1 ?? null : r[k] ? (1 / r[k] - 1) * 100 : null, best = k => { const [m, n] = [g(a, k), g(b, k)]; return m == null || n == null || m === n ? null : m > n ? A : B; };
  const px = r => r.price == null ? null : `${r.price.toLocaleString(x.loc)} ${esc(r.currency || '')}`;
  const line = (h, fn) => { const m = fn(a), n = fn(b); return m || n ? `<tr><th scope="row">${esc(h)}</th><td>${m || '-'}</td><td>${n || '-'}</td></tr>` : ''; };
  const body = `<nav class="bc"><a href="../../">${esc(P.list)}</a> › <a href="../">${esc(P.vsH)}</a> › ${esc(A)} vs ${esc(B)}</nav>
${head(`${A} vs ${B}`, desc)}
<section class="card"><div class="bars">${[[a, A], [b, B]].map(([r, n]) => `<div><p><b>${esc(n)}</b><span>${cap(r.cap_usd)}</span></p><i style="width:${Math.max(.6, r.cap_usd / a.cap_usd * 100).toFixed(1)}%"></i></div>`).join('')}</div></section>
<section class="card"><table class="vs"><thead><tr><td></td>${[[a, A], [b, B]].map(([r, n]) => `<th scope="col"><a href="../../${slug(r)}/">${esc(n)}</a></th>`).join('')}</tr></thead><tbody>${[
    line(T['d.rank'], r => esc(wr(rank[r.symbol]))), line(T['d.cap'], r => cap(r.cap_usd)), line(T['d.price'], px), line(P.y1, r => pc(x, g(r, 'y1'), 0)), line(P.y5, r => pc(x, g(r, 'g5'), 0)), line(P.div, r => r.div ? num(r.div, 2) + '%' : null),
    line(T['i.sector'], r => r.sector && esc(sec(r.sector))), line(T['i.hq'], r => r.country && esc(nat(r.country)))].join('')}</tbody></table>
<a class="go" href="../../../?lang=${L}">${esc(P.all)}</a></section>
${story(P.coS, [q > 1.0001 && f(P.vsU, B, num((q - 1) * 100, q < 1.1 ? 2 : 0), A), best('y1') && f(P.vsR, best('y1')), best('g5') && f(P.vsR5, best('g5'))])}
<section class="card"><h2>${esc(P.vsM)}</h2><p class="chips">${VS.filter(o => o !== v && o.langs.includes(L) && [o.a, o.b].some(r => r === a || r === b)).concat(VS.filter(o => o !== v && o.langs.includes(L) && ![o.a, o.b].some(r => r === a || r === b))).slice(0, 8).map(o => vsChip(x, o, '../../')).join('')}</p></section>
<footer>${esc(f(P.asof, asof))}</footer>`;
  return page({ L, title, desc, url, alt: l => `${SITE}${l}/vs/${v.k}/`, body, ld: crumb([P.list, `${SITE}${L}/`], [P.vsH, `${SITE}${L}/vs/`], [`${A} vs ${B}`, url]), home: '../../../', langs: v.langs });
}
function vsHub(x) {
  const { L, P, num, cap, nm, date } = x, asof = date(upd), l = VS.filter(v => v.langs.includes(L)), url = `${SITE}${L}/vs/`, desc = f(P.vsHD, num(l.length), asof);
  const body = `<nav class="bc"><a href="../">${esc(P.list)}</a> › ${esc(P.vsH)}</nav>
${head(P.vsH, desc)}
<section class="card"><ol>${l.map(v => `<li><span class="c"><a href="${v.k}/">${esc(nm(v.a))} vs ${esc(nm(v.b))}</a><small>${cap(v.a.cap_usd)} · ${cap(v.b.cap_usd)}</small></span></li>`).join('')}</ol></section>
<footer>${esc(f(P.asof, asof))}</footer>`;
  return page({ L, title: f(P.vsHT, asof), desc, url, alt: l => `${SITE}${l}/vs/`, body, ld: crumb([P.list, `${SITE}${L}/`], [P.vsH, url]), home: '../../' });
}

// 환율: d.fx는 1달러에 얼마인지라서 두 값을 나누면 어떤 돈끼리도 나와요 (앱의 fx.js와 같은 계산)
const FXC = Object.keys(d.fx || {}).filter(c => d.fx[c].p > 0);
const FXFIX = { ko: { TWD: '대만 달러', ILS: '이스라엘 셰켈', JPY: '일본 엔화', CNY: '중국 위안화', VND: '베트남 동' } };
function fxOf(x, a) {
  const { L, C, num } = x, home = fx[C.cur] ? C.cur : 'USD', b = a === home ? (a === 'USD' ? 'EUR' : 'USD') : home, p = d.fx[a], q = d.fx[b];
  const dn = new Intl.DisplayNames(x.loc, { type: 'currency' }), name = c => FXFIX[L]?.[c] || dn.of(c), up = s => s[0].toUpperCase() + s.slice(1);
  const val = v => v < 1 ? v.toLocaleString(x.loc, { maximumSignificantDigits: 4 }) : num(v, v < 10 ? 4 : v < 1e4 ? 2 : 0);
  const money = (v, c) => L === 'ko' && c === 'KRW' ? val(v) + '원' : L === 'ja' && c === 'JPY' ? val(v) + '円' : L === 'zh' && c === 'CNY' ? val(v) + '元' : L === 'id' && c === 'IDR' ? 'Rp' + val(v) : `${val(v)} ${c}`;
  const rate = q.p / p.p, unit = (r, to) => to === 'KRW' ? (r < 10 ? 100 : 1) : [1, 100, 1000, 10000].find(u => r * u >= (to === 'JPY' ? .5 : .05)) || 10000;
  const h = p.c && q.c ? p.c.map((v, i) => q.c[i] / v) : null, u = unit(rate, b), lo = h && Math.min(...h), hi = h && Math.max(...h);
  return { a, b, rate, u, name, up, money, now: `${num(u)} ${a} = ${money(rate * u, b)}`, day: ((1 + (q.d || 0) / 100) / (1 + (p.d || 0) / 100) - 1) * 100, mo: h && (h.at(-1) / h[0] - 1) * 100, h, lo, hi, back: unit(1 / rate, a) };
}
const fxFlag = c => String.fromCodePoint(...[...c.slice(0, 2)].map(v => 127397 + v.charCodeAt(0)));
function fxPage(x, a) {
  const { L, T, P, num, date } = x, m = fxOf(x, a), { b, name, money, u } = m, asof = date(upd), url = `${SITE}${L}/fx/${a.toLowerCase()}/`, h1 = m.up(f(P.fxO, name(a)));
  const title = f(P.fxT, m.up(name(a)), a, b, m.now, name(b)), desc = f(P.fxD, L === 'ko' ? name(a) : h1, m.now, asof);
  const tb = (from, to, r, k) => `<table class="vs"><thead><tr><th scope="col">${from}</th><th scope="col">${to}</th></tr></thead><tbody>${[1, 5, 10, 50, 100, 500, 1000, 10000].map(v => `<tr><td>${num(v * k)} ${from}</td><td>${esc(money(v * k * r, to))}</td></tr>`).join('')}</tbody></table>`;
  const body = `<nav class="bc"><a href="../../">${esc(P.list)}</a> › <a href="../">${esc(P.fxH)}</a> › ${esc(name(a))}</nav>
<article class="card"><div class="hd"><span class="logo" aria-hidden="true" style="font-size:26px">${fxFlag(a)}</span><div><h1>${esc(h1)}</h1><p>${a} / ${b}</p></div></div><p class="lead" style="font-size:22px;font-weight:800">${esc(m.now)}</p><p style="margin:4px 0 0;color:var(--sub)">${esc(desc)}</p></article>
<section class="card">${facts([[P.fxDay, pc(x, m.day, 2)], [P.fxMo, m.mo == null ? null : pc(x, m.mo, 2)], [P.fxHi, m.hi && esc(money(m.hi * u, b))], [P.fxLo, m.lo && esc(money(m.lo * u, b))]])}
<a class="go" href="../../../?lang=${L}#fx">${esc(P.fxGo)}</a></section>
${m.h && m.hi > m.lo ? graph(m.h.map(v => (v - m.lo) / (m.hi - m.lo) * 99), P.fxG) : ''}
<section class="card"><h2>${esc(P.fxTb)}</h2><div class="two">${tb(a, b, m.rate, u)}${tb(b, a, 1 / m.rate, m.back)}</div></section>
<section class="card"><h2>${esc(P.fxM)}</h2><p class="chips">${FXC.filter(c => c !== a).map(c => `<a class="chip" href="../${c.toLowerCase()}/">${fxFlag(c)} ${esc(name(c))}</a>`).join('')}</p></section>
<footer>${esc(T['fx.n'])} ${esc(f(P.asof, asof).split(' · ')[0])}</footer>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'ExchangeRateSpecification', currency: a, currentExchangeRate: { '@type': 'UnitPriceSpecification', price: +m.rate.toPrecision(6), priceCurrency: b } }, crumb([P.list, `${SITE}${L}/`], [P.fxH, `${SITE}${L}/fx/`], [h1, url])];
  return page({ L, title, desc, url, alt: l => `${SITE}${l}/fx/${a.toLowerCase()}/`, body, ld, home: '../../../' });
}
function fxHub(x) {
  const { L, P, num, date } = x, asof = date(upd), url = `${SITE}${L}/fx/`, home = fx[x.C.cur] ? x.C.cur : 'USD', l = FXC.filter(c => c !== home).map(c => fxOf(x, c));
  const desc = f(P.fxHD, l[0].name(home), l.slice(0, 3).map(m => m.now).join(', '), asof);
  const body = `<nav class="bc"><a href="../">${esc(P.list)}</a> › ${esc(P.fxH)}</nav>
${head(P.fxH, desc)}
<section class="card"><ol>${l.map(m => `<li><span class="n" aria-hidden="true" style="font-size:20px">${fxFlag(m.a)}</span><span class="c"><a href="${m.a.toLowerCase()}/">${esc(m.name(m.a))}</a><small>${num(m.u)} ${m.a}</small></span><span class="v">${esc(m.money(m.rate * m.u, m.b))}<small style="display:block;font-weight:500">${pc(x, m.day, 2)}</small></span></li>`).join('')}</ol>
<p class="chips"><a class="chip" href="${home.toLowerCase()}/">${fxFlag(home)} ${esc(l[0].name(home))}</a></p></section>
<footer>${esc(x.T['fx.n'])} ${esc(f(P.asof, asof).split(' · ')[0])}</footer>`;
  return page({ L, title: f(P.fxHT, num(l.length), asof), desc, url, alt: l => `${SITE}${l}/fx/`, body, ld: crumb([P.list, `${SITE}${L}/`], [P.fxH, url]), home: '../../' });
}

function ranking(x) {
  const { L, P, num, cap, nm, nat, date } = x, url = `${SITE}${L}/`, asof = date(upd), top = rows.slice(0, 100);
  const title = f(P.listT, asof), desc = f(P.listD, nm(top[0]), nm(top[1]), nm(top[2]), asof);
  const body = `<article class="card"><h1 style="margin:0 0 6px;font-size:24px">${esc(P.list)}</h1><p style="margin:0;color:var(--sub)">${esc(desc)}</p>
<a class="go" href="../?lang=${L}">${esc(P.all)}</a></article>
<section class="card"><p class="chips">${ASSETS.map(([k]) => `<a class="chip" href="${k}/">${esc(P[(k === 'crypto' ? 'x' : 'e') + 'H'])}</a>`).join('')}${FXC.length ? `<a class="chip" href="fx/">${esc(P.fxH)}</a>` : ''}${CMD.length ? `<a class="chip" href="commodity/">${esc(P.cmH)}</a>` : ''}<a class="chip" href="vs/">${esc(P.vsH)}</a></p></section>
${THEME.length ? `<section class="card"><h2>${esc(P.thB)}</h2><p class="chips">${thChips(x, 'theme/')}</p></section>` : ''}
${COUNTRIES.length ? `<section class="card"><h2>${esc(P.byC)}</h2><p class="chips">${COUNTRIES.map(([c, v]) => `<a class="chip" href="country/${c}/">${esc(x.nat(v[0].country))} <small>${num(v.length)}</small></a>`).join('')}</p></section>` : ''}
${SECTORS.length ? `<section class="card"><h2>${esc(P.byS)}</h2><p class="chips">${SECTORS.map(([c, v]) => `<a class="chip" href="sector/${c}/">${esc(x.sec(v[0].sector))} <small>${num(v.length)}</small></a>`).join('')}</p></section>` : ''}
<section class="card"><ol>${top.map((r, i) => `<li><span class="n">${num(i + 1)}</span><span class="c"><a href="${slug(r)}/">${esc(nm(r))}</a><small>${esc(r.symbol)} · ${esc(nat(r.country))}</small></span><span class="v">${cap(r.cap_usd)}</span></li>`).join('')}</ol></section>
<footer>${esc(f(P.asof, asof))}</footer>`;
  const ld = { '@context': 'https://schema.org', '@type': 'ItemList', name: P.list, itemListElement: top.map((r, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}${L}/${slug(r)}/`, name: nm(r) })) };
  return page({ L, title, desc, url, alt: l => `${SITE}${l}/`, body, ld, home: '../' });
}

// 같은 slug가 둘이면 뒤 회사가 앞 회사 페이지를 덮어써요 → 미리 막기
const seen = new Map();
for (const r of [...rows, ...extra]) { const k = slug(r); if (seen.has(k)) throw new Error(`slug clash ${k}: ${seen.get(k)} / ${r.symbol}`); seen.set(k, r.symbol); }

let files = 0;
const urls = [`<url><loc>${SITE}</loc></url>`]; // 앱 첫 화면도 검색에 알리기
for (const L of LANGS) {
  const x = ctx(L);
  const write = (rel, html) => { const p = path.join(OUT, L, rel, 'index.html'); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, html); files++; };
  write('', ranking(x));
  rows.forEach((r, i) => write(slug(r), company(x, r, i)));
  if (KOEN.includes(L)) for (const r of extra) write(slug(r), company(x, r, rank[r.symbol] - 1));
  write('vs', vsHub(x)); for (const v of VS) if (v.langs.includes(L)) write(`vs/${v.k}`, vsPage(x, v));
  if (FXC.length) { write('fx', fxHub(x)); for (const c of FXC) write(`fx/${c.toLowerCase()}`, fxPage(x, c)); }
  for (const g of COUNTRIES) write(`country/${g[0]}`, countryPage(x, g));
  for (const g of SECTORS) write(`sector/${g[0]}`, sectorPage(x, g));
  for (const g of THEME) write(`theme/${g[0]}`, themePage(x, g));
  for (const g of ASSETS) write(g[0], assetPage(x, g));
  for (const [a, k] of coinPage) write(`crypto/${k}`, coinOne(x, a));
  for (const g of ETG) write(`etf/${ET_SLUG[g[0]]}`, etfGroup(x, g));
  for (const [a, k] of etfPage) if (!a.currency) write(`etf/${k}`, etfOne(x, a)); else if (L === 'ko') write(`etf/${k}`, etkOne(x, a));
  if (L === 'ko' && ETK.length) write('etf/kr', etkHub(x));
  if (CMD.length) { write('commodity', cmHub(x)); for (const [, m] of CMD) write(`commodity/${cmSlug(m)}`, cmPage(x, m)); }
}
const sm = (u, alt, langs = LANGS) => `<url><loc>${u}</loc>${langs.map(l => `<xhtml:link rel="alternate" hreflang="${l}" href="${alt(l)}"/>`).join('')}<lastmod>${upd.toISOString().slice(0, 10)}</lastmod></url>`;
for (const L of LANGS) {
  urls.push(sm(`${SITE}${L}/`, l => `${SITE}${l}/`));
  for (const r of rows) urls.push(sm(`${SITE}${L}/${slug(r)}/`, l => `${SITE}${l}/${slug(r)}/`));
  if (KOEN.includes(L)) for (const r of extra) urls.push(sm(`${SITE}${L}/${slug(r)}/`, l => `${SITE}${l}/${slug(r)}/`, KOEN));
  for (const v of VS) if (v.langs.includes(L)) urls.push(sm(`${SITE}${L}/vs/${v.k}/`, l => `${SITE}${l}/vs/${v.k}/`, v.langs));
  for (const rel of ['vs', ...(FXC.length ? ['fx', ...FXC.map(c => `fx/${c.toLowerCase()}`)] : []), ...COUNTRIES.map(g => `country/${g[0]}`), ...SECTORS.map(g => `sector/${g[0]}`), ...THEME.map(g => `theme/${g[0]}`), ...ASSETS.map(g => g[0]), ...[...coinPage.values()].map(k => `crypto/${k}`), ...ETG.map(g => `etf/${ET_SLUG[g[0]]}`), ...[...etfPage].filter(([a]) => !a.currency).map(([, k]) => `etf/${k}`), ...(CMD.length ? ['commodity', ...CMD.map(([, m]) => `commodity/${cmSlug(m)}`)] : [])]) urls.push(sm(`${SITE}${L}/${rel}/`, l => `${SITE}${l}/${rel}/`));
}
if (ETK.length) for (const k of ['kr', ...[...etfPage].filter(([a]) => a.currency).map(([, k]) => k)]) urls.push(sm(`${SITE}ko/etf/${k}/`, () => `${SITE}ko/etf/${k}/`, ['ko']));
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`);
if (files !== urls.length - 1) throw new Error('missing pages');
console.log(`${files} pages, ${urls.length} sitemap urls → ${OUT}`);
