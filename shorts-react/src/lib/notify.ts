import { tt } from '../i18n';
import { DAY } from '../constants';
import type { AppState } from '../types';
import { allCards } from './feed';
import { todayCount } from './srs';
import { sentence, startOfDay, todayKey, trOf } from './text';

const icon = `${import.meta.env.BASE_URL}apple-touch-icon.png`;

export const notifPerm = (): NotificationPermission | 'unsupported' => ('Notification' in window ? Notification.permission : 'unsupported');

export function notifySummary(s: AppState) {
  const p = notifPerm();
  if (p === 'denied' || p === 'unsupported') return tt('꺼짐');
  if (s.notify.morning && s.notify.evening) return tt('아침 · 저녁');
  if (s.notify.morning) return tt('매일 오전 8:00');
  if (s.notify.evening) return tt('매일 오후 8:00');
  return tt('꺼짐');
}

/** 알림 시각이 지난 뒤 앱을 열었을 때 한 번만 띄운다. 새로 기록할 값을 돌려준다. */
export function dueNotifications(s: AppState): AppState['notified'] | null {
  if (notifPerm() !== 'granted' || pushOn()) return null;
  const now = new Date(), k = todayKey();
  const notified = { ...s.notified };
  try {
    if (s.notify.morning && now.getHours() >= 8 && notified.m !== k) {
      const cards = allCards(s);
      const c = cards[Math.floor(startOfDay(Date.now()) / DAY) % cards.length];
      if (c) new Notification(tt('오늘의 한 문장'), { body: `${sentence(c)}\n${trOf(c.tr, s.native)}`, tag: 'daily', icon });
      notified.m = k;
    }
    if (s.notify.evening && now.getHours() >= 20 && notified.e !== k && todayCount(s)) {
      new Notification(tt('복습할 문장이 {n}개 있어요', { n: todayCount(s) }), { body: tt('오늘 복습하면 연속 기록을 이어 갈 수 있어요'), tag: 'review', icon });
      notified.e = k;
    }
  } catch { /* 모바일 크롬은 페이지에서 바로 알림을 띄우지 못한다 */ }
  return notified;
}

// 앱을 닫아도 오는 알림(웹 푸시). 서버: ai-call-worker/src/push.ts, 받는 쪽: public/sw.js
const PUSH_API = import.meta.env.VITE_PUSH_API as string | undefined;
const PUSH_KEY = import.meta.env.VITE_PUSH_KEY as string | undefined;
const SENT = 'push-sent';
export const pushReady = () => !!(PUSH_API && PUSH_KEY && 'serviceWorker' in navigator && 'PushManager' in window && 'caches' in window);
/** 푸시로 알림을 받고 있으면 앱을 열 때 띄우는 알림은 건너뛰어요 (두 번 오지 않게) */
export const pushOn = () => !!localStorage.getItem(SENT);

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

/** 서비스 워커가 알림 글을 만들 자료: 앞으로 14일 아침 문장, 복습 시각들 */
async function savePushData(s: AppState) {
  const cards = allCards(s), m: Record<string, { title: string; body: string }> = {};
  for (let i = 0; i < 14 && cards.length; i++) {
    const t = Date.now() + i * DAY, c = cards[Math.floor(startOfDay(t) / DAY) % cards.length];
    m[dayKey(new Date(t))] = { title: tt('오늘의 한 문장'), body: `${sentence(c)}\n${trOf(c.tr, s.native)}` };
  }
  const dues = s.saved.filter((x) => !x.learned).map((x) => x.due);
  const data = { m, dues, daily: s.daily, def: tt('오늘의 한 문장'), ev: { title: tt('복습할 문장이 {n}개 있어요'), body: tt('오늘 복습하면 연속 기록을 이어 갈 수 있어요'), none: tt('오늘 복습하면 연속 기록을 이어 갈 수 있어요') } };
  await (await caches.open('langshorts-notify')).put('notify.json', new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } }));
}

const keyBytes = (k: string) => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** 알림 설정을 서버에 맞춰요. 앱이 열리고 닫힐 때, 알림을 켜고 끌 때 불러요. 실패해도 조용히 넘어가요 */
export async function syncPush(s: AppState) {
  if (!pushReady()) return;
  try {
    const reg = await navigator.serviceWorker.register('./sw.js');
    const on = notifPerm() === 'granted' && (s.notify.morning || s.notify.evening);
    let sub = await reg.pushManager.getSubscription();
    if (!on) {
      if (sub) { await fetch(`${PUSH_API}/unsub`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: sub.endpoint }) }); await sub.unsubscribe(); }
      localStorage.removeItem(SENT);
      return;
    }
    await savePushData(s);
    sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(PUSH_KEY!) });
    const next = s.saved.filter((x) => !x.learned).map((x) => x.due).sort((a, b) => a - b)[0] ?? 0;
    const body = JSON.stringify({ url: sub.endpoint, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, m: s.notify.morning, e: s.notify.evening, due: next });
    // 바뀐 게 없으면 하루 한 번만 보내요 (서버에서 두 달 안 오면 지워져요)
    if (localStorage.getItem(SENT) === todayKey() + body) return;
    const r = await fetch(`${PUSH_API}/sub`, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
    if (r.ok) localStorage.setItem(SENT, todayKey() + body);
  } catch { /* 알림 서버나 브라우저가 안 되면 앱을 열 때 띄우는 알림으로 남아요 */ }
}
