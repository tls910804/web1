// 문단 글. tools/paragraphs/build.py가 batches/*.txt로 만들어요 (여기 파일을 직접 고치지 않아요)
import type { ParaMeta } from '../lib/paraOrder';
import index from './para/index.json';

/** 모든 문단의 목차. 글은 언어별 파일에 있어요 */
export const PARAS = index as ParaMeta[];

/** 문단 id → [제목, 문장…] */
export type ParaTexts = Record<string, string[]>;
/** 받은 언어의 글만 들어 있어요. loadParas가 채워요 */
export const PARA_TEXT: Record<string, ParaTexts> = {};

const LOAD = import.meta.glob<{ default: ParaTexts }>(['./para/*.json', '!./para/index.json']);

/** 이 언어들의 글을 받아요. 하나라도 못 받으면 실패 */
export const loadParas = (langs: string[]) => Promise.all(langs.map(async (l) => {
  PARA_TEXT[l] ??= (await LOAD[`./para/${l}.json`]()).default;
}));
