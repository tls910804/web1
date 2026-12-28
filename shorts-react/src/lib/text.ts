import { GLOSS, LANGS } from '../data';
import { NO_SPACE } from '../constants';
import type { Card } from '../types';
import { tt, uiLang } from '../i18n';

/** 글꼴을 고르는 데 쓰는 언어 태그. 중국어는 간체/번체가 글꼴이 달라서 구분한다 */
export const langTag = (code: string) => (code === 'zh' ? 'zh-Hans' : code);

export function lang(code: string) {
  return LANGS.find((l) => l.code === code) ?? LANGS[0];
}

/** 카드 위에 붙는 언어 이름: 한국어 화면은 그 나라 말(English, 日本語), 다른 화면은 화면 언어로 (Korean) */
export const langName = (code: string) => (uiLang() === 'ko' ? lang(code).name : tt(lang(code).ko));

/** 문장 가운데 넣는 언어 이름: '영어로' → 'in English', 'en inglés', 'dalam bahasa Inggris', 'bằng tiếng Anh' */
export function langIn(code: string) {
  const n = tt(lang(code).ko), ui = uiLang();
  return ui === 'id' ? `bahasa ${n.replace(/^bahasa /i, '')}` : ui === 'es' || ui === 'vi' ? n[0].toLowerCase() + n.slice(1) : n;
}

export function trOf(obj: Record<string, string> | undefined, native: string): string {
  if (!obj) return '';
  return obj[native] || obj.ko || obj.en || Object.values(obj)[0] || '';
}

/** 조각 i 앞의 띄어쓰기. 한국어 '이에요·예요·이다'는 앞말에 붙여 써요 */
export const gap = (card: Card, i: number) => (!i || NO_SPACE[card.lang] || (card.lang === 'ko' && /^(이에요|예요|이다)[.?!]*$/.test(card.words[i])) ? '' : ' ');
export const sentence = (card: Card) => card.words.map((w, i) => gap(card, i) + w).join('');
/** 베트남어: 조합형/완성형(NFD/NFC)과 성조 자리 표기(hòa = hoà, thủy = thuỷ)를 하나로. 성조 자체가 다르면 그대로 다른 말 */
export const viTone = (s: string) => s.normalize('NFD')
  .replace(/(o(?=.[ae])|(?<!q)u(?=.y))([\u0300\u0301\u0303\u0309\u0323])([aey])(?![\p{L}\p{M}])/giu, '$1$3$2')
  .normalize('NFC');
export const clean = (w: string) => w.replace(/^[¡¿\s]+|[.,!?。、！？\s]+$/g, '');

// gloss 한 칸 "ko|en|id|ja|zh|es|fr|de|vi"의 순서. tools/translate/fill.py의 ORDER와 같아야 해요
const GLOSS_ORDER = ['ko', 'en', 'id', 'ja', 'zh', 'es', 'fr', 'de', 'vi'];

function glossOf(card: Card, wi: number, native: string) {
  const g = GLOSS[card.id]?.[wi] || '';
  if (!g) return '';
  const p = g.split('|');
  // 내 언어 뜻이 없으면 영어, 그것도 없으면 한국어
  return p[GLOSS_ORDER.indexOf(native)] || p[1] || p[0] || '';
}

export interface WordInfo { wi: number; expr: boolean; text: string; mean: string; speak: string }

// 단어 조각 하나의 정보. 핵심 표현 조각은 표현 전체(expr)로 합쳐서 다룬다.
export function wordInfo(card: Card, wi: number, native: string): WordInfo {
  if (wi < 0 || card.key.includes(wi)) {
    return { wi: -1, expr: true, text: card.expr, mean: trOf(card.mean, native), speak: card.expr.replace(/\s*\(.*\)$/, '') };
  }
  const t = clean(card.words[wi]);
  return { wi, expr: false, text: t, mean: glossOf(card, wi, native), speak: t };
}

// 난이도: 문장 데이터의 level(사람이 매긴 값). 없는 문장(직접 추가 등)은 길이로 대충 추정
export function levelOf(card: Card): string {
  if (card.level) return card.level;
  const n = card.words.length;
  return n <= 5 ? '초급' : n <= 9 ? '중급' : '고급';
}

export const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const dayKey = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export const todayKey = () => dayKey(Date.now());
