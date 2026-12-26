import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bad } from './filter.ts';

const all = (want: string, list: string[]) => assert.deepEqual(list.filter((t) => bad(t) !== want), []);

test('7개 언어의 흔한 욕설을 막아요', () => all('swear', [
  'What the fuck', 'f u c k you', 'f.u.c.k', 'you are a B*tch', 'this is bullshit', '씨발 뭐야', '아시발', '병신아', '이 새끼야', 'ㅅㅂ', '死ね', 'クソ野郎', '操你妈', '你这个傻逼', '真他妈烦', '他妈的!',
  'hijo de puta', 'eres un pendejo', '¡Mierda!', 'dasar anjing', 'goblok lu', 'địt mẹ mày', 'vcl', 'đồ chó',
]));
test('평범한 말은 욕설로 안 봐요', () => all('', [
  'I live in Fukuoka and love shiitake', 'My class passed the assessment', 'Dick Van Dyke is an actor', 'The cocktail was great', '시발점은 서울이에요', '다시 발표할게요', '다시발송했어요', '새끼손가락이 아파요', '새끼 고양이 귀여워요', '고기를 씹어요', '보지 마세요', '자지 말고 일어나요', '신발 샀어요',
  'サブスクを始めました', '死ねない理由', 'がまんこそ大事', '我妈的手机坏了', '他妈的生日是明天', '妈妈的菜很好吃', '想去死海旅游', '体操你喜欢吗', 'La computadora es nueva', 'Disputa resuelta', 'Anjing saya lucu', 'Saya makan babi panggang', 'Con chó của mình dễ thương', 'Cái đĩa này đẹp', 'Đủ rồi, cảm ơn', 'Bưởi ngon lắm', 'a b c d e',
]));
test('전화번호·이메일·링크·메신저 아이디를 막아요', () => all('contact', [
  '010-1234-5678', '010 1234 5678', '01012345678', '０１０-１２３４-５６７８', 'call me +1 (212) 555-1234', '555-1234', '090-1234-5678', '微信 13812345678', '612 345 678', '0812 3456 7890', '0912345678', '공일공 1234 5678',
  'mango@gmail.com', 'mango at @gmail', 'mango (at) naver (dot) com', 'https://evil.example', 'go to evil.com', 't.me/mango', 'instagram.com/mango', 'open.kakao.com/o/abc', 'mysite.me/hi',
  '카톡 아이디 mango', 'my line id is mango', 'insta: mango_12', '인스타 mango12', '카톡은 mango_12', 'WeChat mango2024', 'QQ 12345678', '微信号：mangolove', '@mango_12', 'zalo là mango99', 'IG @mango.12',
]));
test('시각·가격·날짜·평범한 숫자와 앱 이야기는 괜찮아요', () => all('', [
  'See you at 7:30', '19:00-21:30', '2026-12-26', '2026.12.26 19:30', '26/12/2026', '2026년 12월 26일', '2026年12月26日', '2019 2020 2021', '1990-1995', '12,000원이에요', '1,250,000 won', '150000000원', 'Rp 1.500.000', 'Rp150000', '500000₫', '$1299.99', '3만원', '10-20 people', 'Room 1204', '1 2 3 4 5 6 7 8 9 10', '100 200 300', '3.141592', '一二三四五六七八九十', '100% yes',
  'I use KakaoTalk every day', 'My insta is cool', 'I like Instagram: photos are fun', '카톡 왔어요', '라인 앱 써요?', 'WhatsApp on my iphone15', 'The line is long', '@Mango hi!', 'Thanks.Me too', 'Hola.es verdad', 'I waited in line 20 minutes', 'e.g. cats', 'Wait...what', 'Dr. Kim said no.', '我喜欢用微信',
]));
