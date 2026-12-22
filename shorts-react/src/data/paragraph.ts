// 문단 탭 시험용 문단 1개. shortcut: 영어·한국어 해석만 있어요, 문단을 늘릴 때 cards.json처럼 언어별 데이터로 옮겨요
import type { Card } from '../types';

/** w: 이 문장에서 모를 만한 단어 2~3개 [영어, 뜻] (표현 key와 겹치는 건 빼요) */
export interface ParaLine { t: string; ko: string; key: string; keyKo: string; w: [string, string][] }

export const PARAGRAPH = {
  id: 'saturday', // 음성 파일 이름 앞부분 (public/audio/para/saturday-0.m4a …)
  lang: 'en',
  cat: '카페·식당',
  level: '초급',
  title: 'My Saturday café',
  titleKo: '나의 토요일 카페',
  lines: [
    { t: 'Every Saturday, I go to a small café near my apartment.', ko: '토요일마다 나는 아파트 근처의 작은 카페에 가요.', key: 'Every Saturday', keyKo: '토요일마다', w: [['café', '카페'], ['near', '근처에'], ['apartment', '아파트']] },
    { t: 'The owner already knows my order, so I just smile and sit down.', ko: '사장님이 내 주문을 이미 알아서, 나는 그냥 웃고 앉아요.', key: 'already knows my order', keyKo: '내 주문을 이미 알아서', w: [['owner', '주인, 사장님'], ['order', '주문'], ['smile', '웃다']] },
    { t: 'I usually get an iced latte and a piece of banana bread.', ko: '보통 아이스 라테와 바나나 브레드 한 조각을 시켜요.', key: 'a piece of', keyKo: '한 조각', w: [['usually', '보통, 대개'], ['iced latte', '아이스 라테']] },
    { t: 'While I wait, I read a few pages of a book or just look out the window.', ko: '기다리는 동안 책을 몇 쪽 읽거나 그냥 창밖을 봐요.', key: 'While I wait', keyKo: '기다리는 동안', w: [['a few', '몇몇의'], ['pages', '쪽, 페이지'], ['look out', '밖을 내다보다']] },
    { t: 'It’s not a fancy place, but it feels like my second home.', ko: '화려한 곳은 아니지만, 두 번째 집 같은 느낌이에요.', key: 'feels like', keyKo: '같은 느낌이에요', w: [['fancy', '화려한, 고급스러운'], ['place', '곳, 장소'], ['second home', '제2의 집']] },
    { t: 'Honestly, that one quiet hour is the best part of my week.', ko: '솔직히 그 조용한 한 시간이 일주일 중 가장 좋은 시간이에요.', key: 'the best part of', keyKo: '가장 좋은 시간', w: [['honestly', '솔직히'], ['quiet', '조용한'], ['hour', '한 시간']] },
  ] as ParaLine[],
};

/** 문단의 문장을 문장 카드 모양으로 바꿔요 (배울래요에 저장하려고). 표현(key)이 들어간 단어 자리를 빈칸(key)으로 */
export function lineCard(i: number): Card {
  const p = PARAGRAPH, l = p.lines[i];
  const words = l.t.split(' ');
  const at = l.t.indexOf(l.key);
  const first = at < 0 ? -1 : l.t.slice(0, at).split(' ').length - 1;
  const n = l.key.split(' ').length;
  return {
    id: `para-${p.id}-${i}`, lang: p.lang, cat: p.cat, level: p.level, words,
    key: first < 0 ? [] : Array.from({ length: n }, (_, k) => first + k),
    expr: l.key, tr: { ko: l.ko }, mean: { ko: l.keyKo }, trKey: { ko: l.keyKo },
  };
}
