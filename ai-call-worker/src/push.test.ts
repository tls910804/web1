import { test } from 'node:test';
import assert from 'node:assert/strict';
import { invalidSub, localHour, shouldSend, vapidAuth, type Sub } from './push.ts';

const url = 'https://fcm.googleapis.com/fcm/send/abc';
const base: Sub = { url, tz: 'Asia/Seoul', m: true, e: true, due: 1 };

test('구독 검사', () => {
  assert.equal(invalidSub(base), null);
  assert.equal(invalidSub({ ...base, url: 'https://evil.example/x' }), 'url');
  assert.equal(invalidSub({ ...base, tz: 'Nowhere/Land' }), 'tz');
  assert.equal(invalidSub({ ...base, due: 'x' }), 'due');
});

test('서울 8시·20시에만 보내요', () => {
  const at = (h: number) => new Date(Date.UTC(2026, 11, 21, h - 9)); // 서울 = UTC+9
  assert.equal(localHour('Asia/Seoul', at(8)), 8);
  assert.equal(shouldSend(base, at(8)), true);
  assert.equal(shouldSend({ ...base, m: false }, at(8)), false);
  assert.equal(shouldSend(base, at(20)), true);
  assert.equal(shouldSend({ ...base, due: 0 }, at(20)), false); // 복습할 문장 없음
  assert.equal(shouldSend({ ...base, due: at(21).getTime() }, at(20)), false); // 아직 때가 안 됨
  assert.equal(shouldSend(base, at(9)), false);
});

test('VAPID 서명이 공개키로 확인돼요', async () => {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const pub = Buffer.from(await crypto.subtle.exportKey('raw', k.publicKey)).toString('base64url');
  const d = (await crypto.subtle.exportKey('jwk', k.privateKey)).d!;
  const h = await vapidAuth(url, pub, d, 0);
  const [, t, key] = h.match(/^vapid t=(.+), k=(.+)$/)!;
  assert.equal(key, pub);
  const [a, b, s] = t.split('.');
  assert.equal(JSON.parse(Buffer.from(b, 'base64url').toString()).aud, 'https://fcm.googleapis.com');
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k.publicKey, Buffer.from(s, 'base64url'), new TextEncoder().encode(`${a}.${b}`)));
});
