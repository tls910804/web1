// 아침 알림은 없앴어요(2026-12-24). 예전에 켠 기기가 다시 들어와 꺼질 때까지만 남겨 둬요
// 아침 알림: 랭쇼츠 알림 서버(ai-call-worker/src/push.ts)가 아침 8시에 내용 없는 푸시를 보내면,
// 여기서 최신 순위를 받아 '어제 대비 순위 변동'을 알림으로 띄워요. 글자 언어는 페이지가 caches('mc')의 'lang'에 적어 둬요.
const DATA = 'https://raw.githubusercontent.com/tls910804/web1/marketcap-data/data.json';
const T = {
  ko: { title: '오늘의 시가총액 순위', body: '밤사이 바뀐 순위를 확인해 보세요', moved: '밤사이 순위 변동', r: (n) => `${n}위`, home: ['005930.KS', '삼성전자', (n) => `세계 ${n}위`] },
  en: { title: "Today's market cap ranking", body: 'See how the ranking changed overnight', moved: 'Overnight rank changes', r: (n) => `#${n}` },
  ja: { title: '今日の時価総額ランキング', body: '夜の間に変わった順位をチェック', moved: '夜間の順位変動', r: (n) => `${n}位`, home: ['7203.T', 'トヨタ', (n) => `世界${n}位`] },
  zh: { title: '今日市值排行', body: '看看隔夜排名有什么变化', moved: '隔夜排名变动', r: (n) => `第${n}名`, home: ['0700.HK', '腾讯', (n) => `全球第${n}名`] },
  es: { title: 'Ranking de capitalización de hoy', body: 'Mira cómo cambió el ranking durante la noche', moved: 'Cambios de la noche', r: (n) => `n.º ${n}`, home: ['ITX.MC', 'Inditex', (n) => `n.º ${n} mundial`] },
  id: { title: 'Peringkat kapitalisasi hari ini', body: 'Lihat perubahan peringkat semalam', moved: 'Perubahan peringkat semalam', r: (n) => `#${n}`, home: ['BBCA.JK', 'BCA', (n) => `#${n} dunia`] },
};
const KO = { AAPL: '애플', MSFT: '마이크로소프트', NVDA: '엔비디아', GOOGL: '구글', AMZN: '아마존', META: '메타', TSLA: '테슬라', AVGO: '브로드컴', TSM: 'TSMC', SPCX: '스페이스X', ANT: '앤트로픽', MU: '마이크론', '005930.KS': '삼성전자', '000660.KS': 'SK하이닉스' };

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let lang = 'ko';
    try { const r = await (await caches.open('mc')).match('lang'); if (r) lang = (await r.text()) || 'ko'; } catch (err) { /* 기본 한국어 */ }
    const L = T[lang] || T.en;
    let title = L.title, body = L.body;
    try {
      const d = await (await fetch(DATA, { cache: 'no-store' })).json();
      const name = (r) => (lang === 'ko' && KO[r.symbol]) || r.name.split(/[ ,]/)[0];
      if (d.base) {
        const mv = d.rows.slice(0, 100).map((r, i) => ({ r, n: i + 1, o: d.base[r.symbol] }))
          .filter((x) => x.o && x.o !== x.n).sort((a, b) => Math.abs(b.o - b.n) - Math.abs(a.o - a.n)).slice(0, 3);
        const lines = mv.map(({ r, n, o }) => `${name(r)} ${L.r(o)} → ${L.r(n)}`);
        const h = L.home ? d.rows.findIndex((r) => r.symbol === L.home[0]) : -1;
        if (h >= 0) lines.push(`${L.home[1]} ${L.home[2](h + 1)}`);
        if (lines.length) { title = L.moved; body = lines.join('\n'); }
      }
    } catch (err) { /* 못 받으면 기본 문구 */ }
    await self.registration.showNotification(title, { body, tag: 'marketcap', icon: '/marketcap/apple-touch-icon.png' });
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow('./'));
});
