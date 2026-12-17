// AI 채팅에서 같이 쓰는 것: 대화 상대, 이 기기에 저장한 대화·번역, 저장용 카드
import { uiLang } from '../i18n';
import PEOPLE_RAW from '../data/people.json';
import type { Scene } from '../screens/Call';
import type { Card } from '../types';
import type { Fix, Word } from './callAi';

/** 이 기기에 저장한 값 읽기. 없거나 깨졌으면 def */
export const load = <T>(key: string, def: T): T => { try { return (JSON.parse(localStorage.getItem(key) || 'null') as T) ?? def; } catch { return def; } };
export const put = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* 저장만 못 해요 */ } };

/** tr: 내 모국어 번역, ko: 대본 한국어, src: 모국어로 썼다가 영어로 바꿔 보낸 원래 글 */
export type Msg = { who: 'ai' | 'me'; en: string; ko?: string; tr?: string; audio?: string; how?: 'said' | 'typed' | 'picked'; good?: boolean; turn: number; src?: string; fix?: Fix };
export type Saved = { id: string; msgs: Msg[]; k: number };
// AI 채팅 대화 상대 20명: 성격·말투·상황·변수(twist)를 AI에게 같이 보내요. 대본(turns)은 AI가 안 될 때와 힌트용
export type Person = Scene & { age: number; from: string; sex: 'm' | 'f'; traits: string[]; talk: string[]; where: string; goals: string[]; persona: string; twist: string; colors: string[] };
export const PEOPLE = (PEOPLE_RAW as unknown as Omit<Person, 'voice' | 'missionKo' | 'mins'>[]).map((p): Person => ({ ...p, voice: '', missionKo: [], mins: 3 }));

const LAST_KEY = 'chat-last';
const MAX_MSGS = 200; // 한 사람과의 대화에서 남겨 두는 말 수
/** 사람마다 하나씩, 최근 것부터. 예전에는 마지막 대화 하나만 저장해서(배열이 아님) 그것도 읽어요 */
export const loadSaved = (): Saved[] => {
  const v = load<Saved | Saved[]>(LAST_KEY, []);
  return (Array.isArray(v) ? v : [v]).filter((x) => x && Array.isArray(x.msgs) && PEOPLE.some((p) => p.id === x.id));
};
export const putSaved = (s: Saved) =>
  put(LAST_KEY, [{ ...s, msgs: s.msgs.slice(-MAX_MSGS).map(({ audio: _a, ...m }) => m) }, ...loadSaved().filter((x) => x.id !== s.id)]);

export type Trans = { src: string; text: string; from: 'native' | 'learn'; words: Word[] };
const TR_KEY = 'chat-tr';
export const loadTrans = () => { const v = load<Trans[]>(TR_KEY, []); return Array.isArray(v) ? v : []; };
export const putTrans = (l: Trans[]) => put(TR_KEY, l.slice(-50));

/** 저장용 카드. 문장은 예전에 저장한 것과 같은 id라 겹치지 않아요 */
export const sentCard = (text: string, mean: string, lang = 'en'): Card => ({ id: `call-${text}`, lang, cat: '일상', words: text.split(' '), key: [], expr: '', tr: { [uiLang()]: mean }, mean: {} });
/** 핵심 단어는 '표현'으로 저장해요 (낱말 전체가 표현인 카드) */
export const wordCard = (w: Word, lang = 'en'): Card => ({ id: `call-w-${w.w}`, lang, cat: '일상', words: w.w.split(' '), key: w.w.split(' ').map((_, i) => i), expr: w.w, tr: { [uiLang()]: w.m }, mean: { [uiLang()]: w.m } });
