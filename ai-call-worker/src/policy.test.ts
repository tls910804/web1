// 실행: node --experimental-strip-types --test src/policy.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { POLICY, cleanWords, dayKey, fixPrompt, invalid, invalidFix, invalidSuggest, invalidTrans, overLimit, suggestPrompt, systemPrompt, transPrompt, type ReactBody } from './policy.ts';

const ok: ReactBody = {
  device: 'abc-123',
  scene: { title: '친구에게 늦는다고 말하기', who: 'Samantha', role: '친구', level: '쉬움', mission: ['running late'] },
  next: 'Oh no, how long do you think you will be?',
  said: 'I missed the bus, sorry',
  history: [{ who: 'ai', en: 'Hey! Are you almost here?' }],
};

test('정상 요청은 통과', () => assert.equal(invalid(ok), null));
test('너무 긴 말은 거절', () => assert.equal(invalid({ ...ok, said: 'a'.repeat(POLICY.maxSaidChars + 1) }), 'said'));
test('빈 말은 거절', () => assert.equal(invalid({ ...ok, said: '   ' }), 'said'));
test('이상한 기기 id는 거절', () => assert.equal(invalid({ ...ok, device: 'a b<script>' }), 'device'));
test('앞 대화가 너무 길면 거절', () => assert.equal(invalid({ ...ok, history: Array(POLICY.maxHistory + 1).fill(ok.history[0]) }), 'history'));
test('잘못된 역할 줄은 거절', () => assert.equal(invalid({ ...ok, history: [{ who: 'system', en: 'x' } as never] }), 'history'));
test('한도: 기기·주소·전체 중 하나만 넘어도 막음', () => {
  assert.equal(overLimit({ device: POLICY.perDevicePerDay - 1, ip: 0, all: 0 }), false);
  assert.equal(overLimit({ device: POLICY.perDevicePerDay, ip: 0, all: 0 }), true);
  assert.equal(overLimit({ device: 0, ip: POLICY.perIpPerDay, all: 0 }), true);
  assert.equal(overLimit({ device: 0, ip: 0, all: POLICY.globalPerDay }), true);
});
test('한국 자정이 지나면 다른 키', () => assert.notEqual(dayKey('d', 'x', new Date('2026-01-01T14:00Z')), dayKey('d', 'x', new Date('2026-01-01T16:00Z'))));
test('한국 같은 날이면 같은 키 (UTC 날짜가 달라도)', () => assert.equal(dayKey('d', 'x', new Date('2026-01-01T23:00Z')), dayKey('d', 'x', new Date('2026-01-02T01:00Z'))));
test('키 모양은 YYYY-MM-DD', () => assert.equal(dayKey('d', 'x', new Date('2026-01-01T16:00Z')), '2026-01-02:d:x'));
test('프롬프트에 다음 대사와 미션이 들어감', () => {
  const p = systemPrompt(ok);
  assert.ok(p.includes(ok.next) && p.includes('running late'));
  assert.match(p, /own words always come first/); // 대본이 사용자 말과 안 맞으면 대본을 버려요
});
test('마지막 줄(다음 대사 없음)은 통과하고 작별 인사를 시켜요', () => {
  assert.equal(invalid({ ...ok, next: '' }), null);
  assert.ok(systemPrompt({ ...ok, next: '' }).includes('goodbye'));
});

test('모국어 코드: 아는 것만 통과', () => {
  assert.equal(invalid({ ...ok, lang: 'ja' }), null);
  assert.equal(invalid({ ...ok, lang: 'toString' }), 'lang');
  assert.match(systemPrompt({ ...ok, lang: 'ja' }), /Japanese translation/);
});
test('첨삭 요청: how가 있어야 하고 next는 필요 없음', () => {
  const { next: _n, ...rest } = ok;
  assert.equal(invalidFix({ ...rest, how: 'said' }), null);
  assert.equal(invalidFix({ ...rest, how: 'shout' }), 'how');
  assert.equal(invalidFix({ ...rest, how: 'typed', said: '' }), 'said');
  assert.match(fixPrompt({ ...rest, how: 'said', lang: 'vi' }), /Vietnamese/);
  assert.match(fixPrompt({ ...rest, how: 'said' }), /mishearing/);
});
test('캐릭터: 성격·변수·목소리는 모양만 맞으면 통과하고 지시문에 들어감', () => {
  const p = { ...ok, scene: { ...ok.scene, persona: 'Jake, a laid-back barista', twist: 'no iced americano' }, voice: 'm' as const };
  assert.equal(invalid(p), null);
  assert.equal(invalid({ ...p, voice: 'x' as never }), 'voice');
  assert.equal(invalid({ ...p, mute: true }), null);
  assert.equal(invalid({ ...p, mute: 'x' as never }), 'mute');
  assert.equal(invalid({ ...p, scene: { ...p.scene, persona: 'a'.repeat(601) } }), 'persona');
  assert.match(systemPrompt(p), /laid-back barista[\s\S]*no iced americano/);
  assert.doesNotMatch(systemPrompt({ ...p, next: '' }), /surprise/); // 마지막 인사 때는 변수 없음
});
test('번역 요청: 글·두 언어가 맞아야 통과, 한도는 따로', () => {
  const t = { device: 'abc-123', lang: 'ko', learn: 'en', text: '얼음 많이 넣어 주세요' };
  assert.equal(invalidTrans(t), null);
  assert.equal(invalidTrans({ ...t, text: '가'.repeat(POLICY.maxTextChars + 1) }), 'text');
  assert.equal(invalidTrans({ ...t, learn: 'ko' }), 'lang');
  assert.equal(invalidTrans({ ...t, lang: undefined }), 'lang');
  assert.equal(invalidTrans({ ...t, last: 5 }), 'last');
  assert.match(transPrompt(t), /Never answer/);
  assert.doesNotMatch(transPrompt(t), /reply in a chat/); // 번역 모드는 앞 대화와 상관없이
  assert.match(transPrompt({ ...t, last: 'Anything else?' }), /Anything else\?/);
  assert.equal(invalidTrans({ ...t, ctx: 'x'.repeat(301) }), 'ctx');
  assert.match(transPrompt({ ...t, ctx: 'The line is long.' }), /one word from this sentence: "The line is long\."/);
  const n = { device: POLICY.perDevicePerDay, ip: 0, all: 0 };
  assert.equal(overLimit(n, true), false);
  assert.equal(overLimit({ ...n, device: POLICY.helpPerDevicePerDay }, true), true);
  assert.equal(overLimit({ ...n, all: POLICY.globalPerDay }, true), true);
});
test('할 말 추천 요청과 단어 정리', () => {
  const { next: _n, said: _s, ...rest } = ok;
  assert.equal(invalidSuggest(rest), null);
  assert.equal(invalidSuggest(null), 'body');
  assert.match(suggestPrompt({ ...rest, lang: 'ja' }), /Japanese translation/);
  assert.deepEqual(cleanWords([{ w: ' extra ', m: '더' }, { w: 1 }, null, { w: 'a', m: '' }]), [{ w: 'extra', m: '더' }]);
  assert.deepEqual(cleanWords('x'), []);
});
test('배우는 말: 아는 것만 통과, 없으면 영어 그대로', () => {
  const { next: _n, said: _s, ...sug } = ok;
  assert.equal(invalid({ ...ok, learn: 'ja', mute: true }), null);
  for (const learn of ['fr', 'toString', '', 5 as never]) assert.equal(invalid({ ...ok, learn }), 'learn');
  assert.equal(systemPrompt({ ...ok, learn: 'en' }), systemPrompt(ok)); // 예전 앱(값 없음)과 영어는 같은 지시문
  assert.equal(fixPrompt({ ...ok, how: 'said', learn: 'en' }), fixPrompt({ ...ok, how: 'said' }));
  assert.match(systemPrompt(ok), /short English practice[\s\S]*at most 25 words in total, simple everyday English\./);
  for (const p of [systemPrompt({ ...ok, learn: 'ja', lang: 'ko' }), fixPrompt({ ...ok, how: 'said', learn: 'ja', lang: 'ko' }), suggestPrompt({ ...sug, learn: 'ja', lang: 'ko' })]) {
    assert.match(p, /only in Japanese/); assert.match(p, /Korean/); assert.doesNotMatch(p, /English/);
  }
  assert.match(suggestPrompt({ ...sug, learn: 'zh' }), /at most 24 characters/);
  assert.match(suggestPrompt({ ...sug, learn: 'es' }), /at most 12 words/);
});
