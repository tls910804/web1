// 정답 확인·필터 개수 자체 점검. 실행: npm run test
import assert from 'node:assert/strict';
import { diff, findMiss, norm, blankOf, exKind, alike, altOf } from '../screens/Exercise';
import { countFeed, feedCards, feedLang, tabOf, TABS, timed, videoCards } from './feed';
import { GRAD_AT, interval, rateResult, streakInfo, wrongNote } from './srs';
import { normalize } from '../store';
import { answerOf } from './quiz';
import { dayKey } from './text';
import { DAY } from '../constants';
import { CARDS, GLOSS } from '../data';
import allCards from '../data/cards.json';
import allGloss from '../data/gloss.json';
import type { AppState, SavedItem } from '../types';

// 앱은 언어별로 나눠 받지만 여기서는 전부 채워 놓고 점검해요
CARDS.push(...(allCards as unknown as typeof CARDS));
Object.assign(GLOSS, allGloss);

// norm: 대소문자·문장부호·공백 무시, 띄어 쓰지 않는 언어는 공백도 무시
assert.equal(norm("  I'm Running   LATE! ", 'en'), 'im running late');
assert.equal(norm('こんにちは、 世界。', 'ja'), 'こんにちは世界');

// diff: 몇 글자 다른지와 내가 쓴 글자 중 틀린 자리
assert.deepEqual(diff('runing', 'running').n, 1);
assert.equal(diff('running', 'running').n, 0);
assert.deepEqual([...diff('rxnning', 'running').bad], [1]);
assert.equal(diff('', 'abc').n, 3);

// findMiss: 정답 앞부분을 쓰는 중이면 지적하지 않아요
const en = CARDS.find((c) => c.id === 'en1')!;
const ans = en.key.map((i) => en.words[i]).join(' ');
assert.equal(findMiss('runn', ans, 'en', 'ko'), null);
assert.equal(findMiss('', ans, 'en', 'ko'), null);
// 다른 카드에 나오는 표현을 쓰면 그 뜻을 알려줘요
const other = CARDS.find((c) => c.lang === 'en' && c.id !== 'en1' && c.key.length)!;
const otherExpr = other.key.map((i) => other.words[i]).join(' ').replace(/[.,!?]+$/, '');
const miss = findMiss(otherExpr, ans, 'en', 'ko');
assert.ok(miss && miss.mean, `다른 표현 '${otherExpr}'의 뜻을 찾아야 해요`);

// 빈칸·연습 종류
const item = (kind: 'w' | 's', step: number, wi = -1) => ({ kind, step, wi, card: en }) as unknown as SavedItem;
assert.deepEqual(blankOf(item('w', 0, 2)), [2]);
assert.deepEqual(blankOf(item('s', 0)), en.key);
assert.equal(exKind(item('s', 4)), 'dictation');
assert.equal(exKind(item('s', 1)), 'type');

// 필터 개수: 전체 = 상황 탭별 합, 이미 아는 문장은 빠져요
const s = { learn: ['en'], custom: [], known: [], level: '전체', feedAt: '' } as unknown as AppState;
const all = countFeed(s, '전체', []);
assert.equal(all, CARDS.filter((c) => c.lang === 'en').length);
assert.equal(TABS.reduce((n, t) => n + countFeed(s, '전체', [], t), 0), all);
assert.equal(countFeed({ ...s, known: ['en1'] } as AppState, '전체', []), all - 1);
assert.ok(TABS.includes(tabOf(en)));
const lv = ['초급', '중급', '고급'].reduce((n, l) => n + countFeed(s, l, []), 0);
assert.equal(lv, all, '난이도별 합도 전체와 같아야 해요 (초급에 입문이 들어 있어요)');
assert.ok(countFeed(s, '입문', []) > 0 && countFeed(s, '초급', []) > countFeed(s, '입문', []));
// 여러 언어를 배워도 한 번에 한 언어만: 마지막에 본 문장의 언어
const two = { ...s, learn: ['en', 'ja'] } as AppState;
assert.ok(feedCards(two, []).every((c) => c.lang === 'en') && feedCards(two, [])[0].o === 0);
assert.ok(feedCards({ ...two, feedAt: 'ja5' } as AppState, []).every((c) => c.lang === 'ja'));
assert.equal(feedLang({ ...s, feedAt: 'ja5' } as AppState), 'en'); // 더는 안 배우는 언어

// 오답 노트: 약점은 GRAD_AT번 연속 맞혀야 졸업, 틀리면 처음부터
const w = { ...item('s', 0), lapses: 2 } as SavedItem;
assert.deepEqual(wrongNote(w, 'good'), { lapses: 2, okRun: 1, grad: false });
assert.deepEqual(wrongNote({ ...w, okRun: GRAD_AT - 1 }, 'good'), { lapses: 0, okRun: 0, grad: true });
assert.deepEqual(wrongNote({ ...w, okRun: 2 }, 'again'), { lapses: 3, okRun: 0, grad: false });
assert.equal(wrongNote({ ...w, lapses: 1 }, 'good').lapses, 0);

// 쉬는 날 지키기: 한 주 한 번 하루 빈 날을 메우고, 이틀 연속 빈 날은 끊겨요
const wed = new Date(2026, 10, 18, 12).getTime(); // 수요일
const lg = (offs: number[]) => Object.fromEntries(offs.map((o) => [dayKey(wed - o * DAY), { n: 1, ok: 1 }]));
assert.equal(streakInfo(lg([0, 1, 2]), wed).n, 3);
const f = streakInfo(lg([0, 2, 3]), wed); // 화요일만 빠짐
assert.equal(f.n, 3); assert.equal(f.frozen.length, 1); assert.equal(f.left, 0);
assert.equal(streakInfo(lg([0, 3, 4]), wed).n, 1); // 이틀 빠지면 끊김
const sun = new Date(2026, 10, 22, 12).getTime(); // 같은 주 토·목이 빠지면 한 번만 메워요
assert.equal(streakInfo(Object.fromEntries([0, 2, 4, 5].map((o) => [dayKey(sun - o * DAY), { n: 1, ok: 1 }])), sun).n, 2);
assert.equal(streakInfo(lg([1, 2]), wed).left, 1);

// 복습 간격: 좋음은 한 단계, 쉬움은 두 단계, 다시는 처음부터 내일
const st0 = { ...item('s', 0), step: 0 } as SavedItem;
assert.deepEqual(rateResult('std', st0, 'good'), { step: 1, days: 3 });
assert.deepEqual(rateResult('std', { ...st0, step: 2 }, 'again'), { step: 0, days: 1 });
assert.deepEqual(rateResult('std', st0, 'hard'), { step: 1, days: 1 });
assert.equal(interval('std', 10), 120); // 아무리 잘해도 120일이 최대

// 예전 데이터 변환: 단어 항목 id에 :e가 붙고, 깨진 항목·틀린 모양 값은 걸러져요
const old = normalize({ saved: [{ id: 'w:en1', kind: 'w', card: CARDS[0] } as SavedItem, { kind: 's' } as SavedItem], notify: null } as unknown as Partial<AppState>);
assert.equal(old.saved.length, 1);
assert.equal(old.saved[0].id, 'w:en1:e');
assert.equal(old.saved[0].wi, -1);
assert.equal(old.saved[0].step, 0);
assert.deepEqual(old.notify, { morning: false, evening: false });
assert.equal(normalize({ log: 'x' } as unknown as Partial<AppState>).log.constructor, Object);
// 내 언어는 배울 언어 6개 중 하나만: 예전 pt 사용자는 영어로, 배울 언어가 비면 하나 채움
const pt = normalize({ native: 'pt', learn: ['en'] } as Partial<AppState>);
assert.equal(pt.native, 'en'); assert.deepEqual(pt.learn, ['ja']);
assert.equal(normalize({ native: 'ja', learn: ['en'] } as Partial<AppState>).native, 'ja');
// 실력 테스트: 처음 온 사람은 비어 있고, 쓰던 사람은 배우던 언어를 권한 것으로 채워요. 틀린 값은 버려요
assert.deepEqual(normalize({}).testAt, {});
assert.deepEqual(normalize({ onboarded: true, learn: ['en', 'ja'] } as Partial<AppState>).testAt, { en: -1, ja: -1 });
assert.deepEqual(normalize({ onboarded: true, learn: ['en', 'ja'], testAt: { en: 5, ko: 99, zh: 'x' } } as unknown as Partial<AppState>).testAt, { en: 5 });

// 영상: 단어 수만큼 시간이 있어야 보여줘요
const vid = (times?: number[]) => ({ words: ['a', 'b'], video: { id: 'x', start: 0, end: 1, times } }) as unknown as Parameters<typeof timed>[0];
assert.ok(timed(vid([0, 0.5])) && !timed(vid()) && !timed(vid([0])));
assert.equal(videoCards({ learn: ['en'], known: [] } as unknown as AppState).length, 11);

console.log('ok answer/filter');

// alike: 강조 말·줄임말·끝의 '요'가 달라도 같은 답
assert.ok(alike('really happy', 'very happy', 'en'));
assert.ok(alike("I am late", "I'm late", 'en'));
assert.ok(alike('진짜 기뻐', '정말 기뻐요', 'ko'));
assert.ok(!alike('happy', 'very happy', 'en'));
// altOf: 카드에 적어 둔 다른 답은 '좋은 표현'
const moon = CARDS.find((c) => c.id === 'en5')!;
assert.ok(altOf('Thrilled', moon, 'ko'));
assert.ok(altOf('super happy', moon, 'ko'));
assert.ok(!altOf('sad', moon, 'ko'));

// 6개 언어 규칙
assert.ok(alike('colour', 'color', 'en'));
assert.ok(alike('esta bien', 'Está bien', 'es'));
assert.ok(alike('yo estoy cansado', 'estoy cansado', 'es'));
assert.ok(alike('saya nggak tahu', 'saya tidak tahu', 'id'));
assert.ok(alike('senang sekali', 'sangat senang', 'id'));
assert.ok(alike('すごく嬉しい', 'とても嬉しい', 'ja'));
assert.ok(alike('遅れそうです', '遅れそう', 'ja'));
assert.ok(alike('おくれそう', '遅れそう', 'ja', 'おくれそう'));
assert.ok(alike('オクレソウ', '遅れそう', 'ja', 'おくれそう'));
assert.ok(alike('bing meishi', '冰美式', 'zh', 'bingmeishi'));
assert.ok(alike('bīng měishì', '冰美式', 'zh', 'bingmeishi'));
assert.ok(alike('非常开心', '很开心', 'zh'));
assert.ok(!alike('bing', '冰美式', 'zh', 'bingmeishi'));

// 베트남어: 조합형 입력·성조 자리 표기·대소문자·문장부호는 같은 답, 성조나 모음 부호가 다르면 다른 말
assert.ok(alike('Hoà bình.'.normalize('NFD'), 'hòa bình', 'vi'));
assert.equal(norm('Khoẻ, Thuỷ!', 'vi'), norm('khỏe thủy', 'vi'));
assert.ok('hoàn'.startsWith(norm('hòa', 'vi'))); // 쓰는 중에 틀렸다고 하지 않아요
assert.equal(norm('quỳ', 'vi'), 'quỳ');
assert.ok(!alike('hoa', 'hòa', 'vi') && !alike('hóa', 'hòa', 'vi') && !alike('ban', 'bạn', 'vi') && !alike('bân', 'bạn', 'vi') && !alike('den', 'đen', 'vi'));
// 중국어 쉼표(，)와 쌍반점도 정답에서 떼요: 정답만 티 나거나, 부호를 안 쳤다고 틀리면 안 돼요
assert.equal(norm('打包，', 'zh'), norm('打包', 'zh'));
assert.deepEqual(CARDS.filter((c) => c.key.length && /[;:，；：]$/.test(answerOf(c))).map((c) => c.id), []);
