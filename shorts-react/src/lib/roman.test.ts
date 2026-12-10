import assert from 'node:assert/strict';
import { romanize, ROMAN } from './roman.ts';

const cases: [string, string][] = [
  ['부탁해요.', 'bu·ta·kae·yo'], ['자리', 'ja·ri'], ['두 명', 'du myeong'], ['감사합니다', 'gam·sa·ham·ni·da'],
  ['한국어', 'han·gu·geo'], ['같이', 'ga·chi'], ['좋아요', 'jo·a·yo'], ['좋다', 'jo·ta'], ['않아요', 'a·na·yo'], ['싫어요', 'si·reo·yo'],
  ['설날', 'seol·lal'], ['신라', 'sil·la'], ['종로', 'jong·no'], ['읽어요', 'il·geo·yo'], ['먹고', 'meok·go'], ['입학', 'i·pak'],
  ['몰라요', 'mol·la·yo'], ['3시', '3·si'], ['괜찮아요?', 'gwaen·cha·na·yo'], ['없어요', 'eop·sseo·yo'], ['놓칠', 'no·chil'], ['10분', '10·bun'], ['TMI인데', 'TMI·in·de'], ['편의점', 'pyeo·ni·jeom'], ['의자', 'ui·ja'], ['회의', 'hoe·i'],
];
for (const [k, want] of cases) assert.equal(romanize(k), want, k);
console.log('ok roman');

const ru: [string, string][] = [
  ['Я', 'ya'], ['уже', 'u·zhe'], ['иду.', 'i·du'], ['Счёт,', 'schyot'], ['пожалуйста.', 'po·zha·luy·sta'], ['находится', 'na·kho·di·tsa'],
  ['Ничего', 'ni·che·vo'], ['страшного.', 'stra·shno·vo'], ['начнём', 'na·chnyom'], ['сегодня', 'se·vo·dnya'], ['сколько', 'skol·ko'], ['намного', 'nam·no·go'], ['что-то', 'shto-to'], ['нравится', 'nra·vi·tsa'], ['справишься', 'spra·vi·shsya'], ['завтра', 'za·vtra'], ['её', 'ye·yo'], ['объявление', 'o·bya·vle·ni·ye'],
];
for (const [k, want] of ru) assert.equal(ROMAN.ru(k), want, k);
console.log('ok roman ru');
