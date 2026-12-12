// 문장은 언어별 파일로 나눠 두고, 쓰는 언어만 받아서 CARDS·GLOSS에 채워요 (전부 받으면 첫 화면이 오래 걸려요)
import { CARDS, GLOSS } from '../data';
import type { Card } from '../types';

/** at: 원래 cards.json에서의 순서. 여러 언어를 섞어도 예전과 같은 순서로 나와요 */
export type Pack = { at: number[]; cards: Card[]; gloss: Record<string, string[]> };

// 파일은 vite.config.ts가 cards.json·gloss.json에서 만들어요. 배울 언어(ON_LANGS)를 늘리면 여기에도 더해요
const FILES: Record<string, () => Promise<{ default: Pack }>> = {
  en: () => import('virtual:cards/en'),
  ko: () => import('virtual:cards/ko'),
  ja: () => import('virtual:cards/ja'),
  zh: () => import('virtual:cards/zh'),
  es: () => import('virtual:cards/es'),
  id: () => import('virtual:cards/id'),
  vi: () => import('virtual:cards/vi'),
};

const rows: [number, Card][] = [];
const jobs: Record<string, Promise<void>> = {}; // 받는 중
const status: Record<string, 'ok' | 'fail'> = {};

async function load(l: string) {
  try {
    const { at, cards, gloss } = (await FILES[l]()).default;
    cards.forEach((c, i) => rows.push([at[i], c]));
    rows.sort((a, b) => a[0] - b[0]);
    CARDS.splice(0, CARDS.length, ...rows.map((r) => r[1]));
    Object.assign(GLOSS, gloss);
    status[l] = 'ok';
  } catch { status[l] = 'fail'; }
  delete jobs[l];
}

/** 아직 못 받은 언어를 받아요. 기다린 것이 있으면 true (화면을 다시 그려야 해요) */
export async function loadCards(langs: string[]): Promise<boolean> {
  const todo = langs.filter((l) => FILES[l] && status[l] !== 'ok');
  await Promise.all(todo.map((l) => (jobs[l] ??= load(l))));
  return todo.length > 0;
}

/** 이 언어들의 문장을 다 받았는지 */
export const cardsStatus = (langs: string[]) => {
  const left = langs.filter((l) => FILES[l] && status[l] !== 'ok');
  return !left.length ? 'ok' : left.some((l) => jobs[l] || !status[l]) ? 'load' : 'fail';
};
