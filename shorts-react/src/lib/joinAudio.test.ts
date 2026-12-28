import assert from 'node:assert/strict';
import { joinPcm, speechSpan, wav } from './joinAudio.ts';

const SR = 24000;
/** 빈 소리 head초 + 말 1초 + 빈 소리 tail초 */
const clip = (head: number, tail: number) => { const a = new Float32Array(Math.round((head + 1 + tail) * SR)); a.fill(0.5, Math.round(head * SR), Math.round((head + 1) * SR)); return a; };

const near = (x: number, y: number) => assert.ok(Math.abs(x - y) < 0.011, `${x} ≠ ${y}`);
const [s, e] = speechSpan(clip(0.18, 0.12));
near(s / SR, 0.13); near(e / SR, 1.28);
assert.deepEqual(speechSpan(new Float32Array(1000)), [0, 1000]); // 소리가 없는 파일
assert.deepEqual(speechSpan(new Float32Array(1000).fill(0.5)), [0, 1000]); // 빈 소리가 없는 파일

const { pcm, starts } = joinPcm([clip(0.18, 0.12), clip(0.2, 0.9), clip(0.01, 0)]);
near(starts[0], 0); near(starts[1], 1.28); near(starts[2], 1.28 + 1.15);
// 첫 문장 앞 빈 소리는 남고, 문장 사이 빈 소리는 0.15초
near(pcm.findIndex((v) => v) / SR, 0.18);
const quiet = pcm.subarray(Math.round(1.19 * SR)), first = quiet.findIndex((v) => v === 0);
near(quiet.subarray(first).findIndex((v) => v) / SR, 0.15);
assert.equal(wav(pcm).size, 44 + pcm.byteLength);
console.log('joinAudio ok');
