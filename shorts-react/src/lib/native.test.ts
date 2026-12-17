import assert from 'node:assert/strict';
import { needsEnglish } from './native.ts';

assert.equal(needsEnglish('얼음 많이 넣어 주세요', 'ko'), true);
assert.equal(needsEnglish('Can I get 아이스 americano?', 'ko'), true);
assert.equal(needsEnglish("I'm at the café, 5 min! 😀", 'ko'), false);
assert.equal(needsEnglish('¿Tienes leche?', 'es'), true);
assert.equal(needsEnglish('Cho tôi thêm đá', 'vi'), true);
assert.equal(needsEnglish('氷を多めに', 'ja'), true);
assert.equal(needsEnglish('안녕', 'en'), false);
console.log('ok native');
