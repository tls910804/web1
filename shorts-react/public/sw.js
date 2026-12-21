// 서비스 워커: 앱을 닫아 두어도 알림 서버(ai-call-worker/src/push.ts)의 푸시를 받아 알림을 띄워요.
// 푸시에는 내용이 없어요. 글은 앱이 열릴 때마다 저장해 두는 'notify' 자료로 만들어요 (src/lib/notify.ts의 savePushData).
const CACHE = 'langshorts-notify';
const DATA = 'notify.json';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

const dayKey = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    const r = await (await caches.open(CACHE)).match(DATA);
    const d = r ? await r.json() : null;
    const now = new Date();
    let title = 'Langshorts', body = '', tag = 'daily';
    if (now.getHours() >= 14) {
      // 저녁: 복습할 문장 수
      const n = Math.min((d?.dues || []).filter((t) => t <= now.getTime()).length, d?.daily || 99);
      tag = 'review';
      if (d && n) { title = d.ev.title.replace('{n}', n); body = d.ev.body; } else if (d) { title = d.ev.none; }
    } else {
      const m = d?.m?.[dayKey(now)];
      if (m) { title = m.title; body = m.body; } else if (d) { title = d.def; }
    }
    await self.registration.showNotification(title, { body, tag, icon: 'apple-touch-icon.png' });
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (list[0]) return list[0].focus();
    return self.clients.openWindow('./');
  })());
});
