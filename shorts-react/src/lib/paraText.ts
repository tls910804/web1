import { NO_SPACE } from '../constants.ts';
import type { Card } from '../types';
import { paraKey, type ParaRef } from './paraOrder.ts';

/** 글 조각. n: 0 배울 표현 · 1, 2 단어 (다른 언어의 같은 번호가 그 뜻이에요). 없으면 보통 글 */
export interface Seg { t: string; n?: number }

/** '[0 Every day], I [1 run].' → 조각들 */
export const segs = (line: string): Seg[] =>
  line.split(/\[(\d [^[\]]+)\]/).map((t, i) => (i % 2 ? { t: t.slice(2), n: Number(t[0]) } : { t })).filter((s) => s.t);
export const plain = (line: string) => segs(line).map((s) => s.t).join('');
export const mark = (line: string, n: number) => segs(line).find((s) => s.n === n)?.t ?? '';

/** 띄어 쓰지 않는 언어를 낱말로 (못 나누는 옛 브라우저는 통째로) */
export const cut = (t: string, lang: string) =>
  ('Segmenter' in Intl ? Array.from(new Intl.Segmenter(lang, { granularity: 'word' }).segment(t), (x) => x.segment) : [t]);

/** 문장을 카드 조각으로 나누고 표현 자리(key)를 찾아요. 문장부호는 옆 낱말에 붙여요 */
export function chunks(line: string, lang: string): { words: string[]; key: number[] } {
  const words: string[] = [], key: number[] = [];
  if (!NO_SPACE[lang]) {
    const before = line.indexOf('[0 ');
    const from = plain(line.slice(0, Math.max(0, before))).length, to = from + mark(line, 0).length;
    let at = 0;
    for (const w of plain(line).split(' ')) {
      if (before >= 0 && at < to && at + w.length > from) key.push(words.length);
      words.push(w);
      at += w.length + 1;
    }
    return { words, key };
  }
  for (const s of segs(line)) {
    for (const t of s.n === 0 ? [s.t] : cut(s.t, lang)) {
      const prev = words.length - 1;
      if (prev >= 0 && (/^[\p{P}\p{S}\s]+$/u.test(t) && !/[\p{Ps}\p{Pi}]/u.test(t) || /[\p{Ps}\p{Pi}]$/u.test(words[prev]))) words[prev] += t;
      else words.push(t);
      if (s.n === 0) key.push(words.length - 1);
    }
  }
  return { words, key };
}

/** 문단의 문장 하나를 문장 카드로 (배울래요에 저장하려고). 뜻은 내 언어로 */
export function lineCard({ lang, m }: ParaRef, native: string, i: number, src: string, tr: string): Card {
  const mean = { [native]: mark(tr, 0) };
  return {
    id: `para-${paraKey(lang, m.id)}-${i}`, lang, cat: m.cat, level: m.level, ...chunks(src, lang),
    expr: mark(src, 0), tr: { [native]: plain(tr) }, mean, trKey: mean,
  };
}
