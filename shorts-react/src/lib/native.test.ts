import assert from 'node:assert/strict';
import { needsEnglish, needsLearn } from './native.ts';

assert.equal(needsEnglish('얼음 많이 넣어 주세요', 'ko'), true);
assert.equal(needsEnglish('Can I get 아이스 americano?', 'ko'), true);
assert.equal(needsEnglish("I'm at the café, 5 min! 😀", 'ko'), false);
assert.equal(needsEnglish('¿Tienes leche?', 'es'), true);
assert.equal(needsEnglish('Cho tôi thêm đá', 'vi'), true);
assert.equal(needsEnglish('氷を多めに', 'ja'), true);
assert.equal(needsEnglish('안녕', 'en'), false);
// 배우는 말마다: [배우는 말, 모국어, 쓴 글, 바꿔 줘야 하는지]
for (const [learn, native, text, want] of [
  ['en', 'ko', '얼음 주세요', true], ['en', 'en', '안녕', false], ['ko', 'ko', 'hello', false],
  ['ko', 'en', 'Can I get more ice?', true], ['ko', 'en', 'BTS 노래 들었어요', false], ['ko', 'en', 'OK', false], ['ko', 'ja', '氷を多めに', true],
  ['ja', 'ko', '얼음 많이 주세요', true], ['ja', 'ko', '氷多めでお願いします', false], ['ja', 'ko', '了解', false], ['ja', 'zh', '我今天很忙', true], ['ja', 'en', 'konnichiwa', true],
  ['zh', 'ko', '多加点冰', false], ['zh', 'ja', '氷を多めに', true], ['zh', 'en', 'more ice', true], ['zh', 'en', 'Wi-Fi密码是多少？', false],
  ['es', 'ko', '얼음 많이', true], ['es', 'en', 'more ice please', false], ['es', 'vi', 'Cho tôi thêm đá', true], ['es', 'vi', '¿Tienes café?', false],
  ['vi', 'es', '¿Tienes leche?', true], ['vi', 'es', 'Cho tôi thêm đá', false], ['id', 'es', '¿Tienes leche?', true], ['id', 'ko', 'Es batunya yang banyak', false],
] as [string, string, string, boolean][]) assert.equal(needsLearn(text, native, learn), want, `${learn} ${native} ${text}`);
console.log('ok native');
