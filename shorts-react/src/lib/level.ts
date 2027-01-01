// 실력 테스트: 문제 고르기 · 난이도 오르내리기 · 시작 챕터. 화면과 상관없는 순수 함수만 둬요 (검사: level.test.ts)
import type { AppState, Card } from '../types';
import type { ParaTexts } from '../data/paragraph';
import type { ParaMeta } from './paraOrder';
import { plain } from './paraText.ts';
import { answerOf } from './quiz.ts';

const LEVELS = ['입문', '초급', '중급', '고급'];
/** 난이도마다 앞·가운데·뒤 세 칸, 모두 12칸 (0 입문 처음 … 11 고급 뒤쪽) */
const PARTS = 3;
const TOP = LEVELS.length * PARTS - 1;
const FIRST = PARTS; // 첫 문제는 초급 처음
export type Kind = 'gap' | 'mean' | 'para';
/** 문제 순서: 빈칸 5 · 뜻 4 · 문단 3 */
export const KINDS: Kind[] = ['gap', 'mean', 'gap', 'para', 'mean', 'gap', 'mean', 'para', 'gap', 'mean', 'gap', 'para'];

/** 지금까지의 답으로 문제마다의 칸. 마지막 값은 다음 문제의 칸이에요.
 * 처음 틀리기 전까지는 두 칸씩, 그 뒤로는 맞히면 한 칸 위로. 틀리면 두 칸 아래로 (넷 중 하나는 찍어도 맞아서 내려갈 때 더 많이) */
export function rungs(oks: boolean[]): number[] {
  const out = [FIRST];
  let missed = false;
  for (const ok of oks) {
    const at = out[out.length - 1];
    missed ||= !ok;
    out.push(Math.max(0, Math.min(TOP, at + (!ok ? -2 : missed ? 1 : 2))));
  }
  return out;
}

/** 결과 칸: 마지막 여섯 칸의 가운데쯤 (내림) */
export function resultOf(oks: boolean[]): number {
  const last = rungs(oks).slice(-6);
  return Math.floor(last.reduce((a, b) => a + b, 0) / last.length);
}
export const levelAt = (rung: number) => LEVELS[Math.floor(rung / PARTS)];

/** 그 칸이 시작하는 챕터 번호 (0부터). 문장과 문단의 챕터가 같이 써요 */
export function chapterAt(chs: { level: string }[], rung: number): number {
  const level = levelAt(rung), from = chs.findIndex((c) => c.level === level);
  const n = chs.filter((c) => c.level === level).length;
  return Math.max(0, from) + Math.floor((n * (rung % PARTS)) / PARTS);
}
/** 실력 테스트로 정한 시작 챕터 번호. 테스트를 안 했으면 -1 */
export const startOf = (chs: { level: string }[], rung = -1) => (rung < 0 || !chs.length ? -1 : chapterAt(chs, rung));
/** 문장의 시작 챕터. 쓸 곳을 골랐으면 그 문장들이 난이도 맨 앞에 모여 있어서, 건너뛰지 않게 그 난이도의 처음부터 */
export const cardStart = (chs: { level: string }[], rung = -1, places: string[] = []) => startOf(chs, places.length && rung > 0 ? rung - (rung % PARTS) : rung);
/** 그 칸에 들어가는 챕터의 문장·문단들 */
function partAt<T>(chs: { level: string; list: T[] }[], rung: number): T[] {
  const from = chapterAt(chs, rung), end = rung < TOP ? chapterAt(chs, rung + 1) : chs.length;
  return chs.slice(from, Math.max(from + 1, end)).filter((c) => c.level === levelAt(rung)).flatMap((c) => c.list); // 문단에만 있는 심화는 안 내요
}

/** 테스트를 이미 권했거나 권하지 않을 언어. 이 기능이 생기기 전부터 쓰던 사람은 배우던 언어와 기록이 있는 언어 모두 */
export function askedBefore(s: Pick<AppState, 'learn' | 'seen' | 'known' | 'quiz' | 'saved' | 'paraDone'>): Record<string, number> {
  const ids = [...s.seen, ...s.known, ...Object.keys(s.quiz)].map((id) => id.slice(0, 2));
  const paras = s.paraDone.map((k) => (k === 'saturday' ? 'en' : k.slice(0, 2)));
  return Object.fromEntries([...s.learn, ...ids, ...paras, ...s.saved.map((x) => x.card.lang)].map((l) => [l, -1]));
}

const bare = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
/** 두 말이 얼마나 겹치는지 (0~1): 짧은 쪽의 두 글자 묶음이 긴 쪽에 들어 있는 비율 */
function overlap(a: string, b: string): number {
  const two = (s: string) => { const t = bare(s); return new Set(t.length < 2 ? [t] : Array.from({ length: t.length - 1 }, (_, i) => t.slice(i, i + 2))); };
  const x = two(a), y = two(b);
  let n = 0;
  for (const p of x) if (y.has(p)) n++;
  return n / Math.min(x.size, y.size);
}
const SAME = 0.5;
/** 어느 언어로 옮겨도 뜻이 비슷하면 보기에 같이 내지 않아요: 정답이 둘로 보여요 */
const alike = (a: Record<string, string>, b: Record<string, string>) => Object.keys(a).some((l) => a[l] && b[l] && overlap(a[l], b[l]) >= SAME);

/** 글자는 달라도 서로 바꿔 쓸 수 있는 짧은 말 (영어 뜻으로 봐요). 같은 줄끼리는 보기에 같이 내지 않아요 */
const GROUPS = [
  /\b(hi|hello|good (morning|afternoon|evening)|how are you|how have you been|nice to meet you|long time no see|welcome home|i'm home|i'll be back)\b/,
  /\b(bye|goodbye|good ?night|see you|take care|have a (good|nice|safe)|sleep well|going to bed|i'm off|leaving now)\b/,
  /\b(thanks?|thank you|enjoy your meal|cheers)\b/,
  /\b(sorry|excuse me|pardon)\b/,
  /\b(worry|worries|no problem|never mind|not at all|you're welcome|(it's|that's|i'm) (ok|okay|fine|good)|calm down|cheer up|feel better|hope everything)\b/,
  /\b(sure|of course|okay|got it|understood|i understand|i see|agree|you're right|that's right|exactly|go ahead|why not|will do)\b/,
  /\b(really|seriously|no way|for real|goodness)\b/,
  /\b(great|awesome|amazing|very good|good (job|for you|luck)|congratulations|proud of you|i love it|fun|cute|perfect|excited|very happy|so happy)\b/,
  /\b(don't (know|get it|understand|really understand)|no idea|what did you say|(say|repeat) (it|that|please)|slow(er|ly))\b/,
  /\b(tired|sleepy|exhausted|sick|have a (cold|fever))\b/,
  /\b(expensive|discount)\b/,
  /\b(wait|just a (moment|minute)|one moment|almost there)\b/,
  /\b(delicious|full|hungry)\b/,
  /\b(i'll (take|have)|this one|just this|one (coffee|more))\b/,
  /\b(from|korean)\b/,
  /\b(straight|around the corner|turn (left|right)|to the right)\b/,
];
const groupsOf = (c: Card) => { const t = (c.tr.en ?? c.words.join(' ')).toLowerCase(); return t.length > 40 ? [] : GROUPS.filter((g) => g.test(t)); };
const swaps = (a: Card, b: Card) => { const g = groupsOf(a); return g.length > 0 && groupsOf(b).some((x) => g.includes(x)); };

export interface Src { cards: { level: string; list: Card[] }[]; paras: { level: string; list: ParaMeta[] }[]; /** 배우는 말과 내 말의 문단 글 */ src: ParaTexts; tr: ParaTexts; native: string }
export interface Q { kind: Kind; /** 같은 문제가 두 번 안 나오게 */ id: string; card?: Card; /** 문단 앞부분 */ lines?: string[]; opts: string[]; answer: string }
type Rand = () => number;

const shuffle = <T,>(a: T[], rand: Rand) => a.map((x) => [rand(), x] as const).sort((p, q) => p[0] - q[0]).map((p) => p[1]);

/** 정답과 길이가 비슷한 보기 3개. 서로도 뜻이 겹치지 않아요. 못 채우면 undefined */
function wrongs<T>(pool: T[], text: (x: T) => string, answer: string, ok: (x: T) => boolean, clash: (a: T, b: T) => boolean, rand: Rand): string[] | undefined {
  const near = shuffle(pool, rand).sort((a, b) => Math.abs(text(a).length - answer.length) - Math.abs(text(b).length - answer.length));
  const out: T[] = [];
  for (const x of shuffle(near.slice(0, 12), rand).concat(near.slice(12))) {
    if (overlap(text(x), answer) < SAME && ok(x) && !out.some((o) => clash(o, x) || overlap(text(o), text(x)) >= SAME)) out.push(x);
    if (out.length === 3) return out.map(text);
  }
  return undefined;
}

function cardQ(kind: 'gap' | 'mean', s: Src, rung: number, used: string[], rand: Rand): Q | undefined {
  const all = s.cards.filter((c) => c.level === levelAt(rung)).flatMap((c) => c.list);
  const text = (c: Card) => (kind === 'gap' ? answerOf(c) : c.tr[s.native] ?? '');
  // 빈칸은 이어진 한 자리이고, 문장에 다른 말이 남아 있어야 해요
  const fits = (c: Card) => !!text(c) && !c.video && (kind === 'mean' || (c.key.length < c.words.length && c.key.every((k, i) => !i || k === c.key[i - 1] + 1)));
  const clash = (a: Card, b: Card) => alike(a.mean, b.mean) || alike(a.tr, b.tr) || swaps(a, b);
  for (const c of shuffle(partAt(s.cards, rung).filter((x) => fits(x) && !used.includes(x.id)), rand)) {
    const answer = text(c);
    const pool = all.filter((x) => x.id !== c.id && fits(x)
      && (kind === 'mean' || (x.key[0] === 0) === (c.key[0] === 0))); // 문장 첫머리 말은 첫머리 말끼리: 대문자로 답이 보이지 않게
    const w = wrongs(pool, text, answer, (x) => !clash(x, c) && !c.alt?.some((a) => overlap(a, text(x)) >= SAME), clash, rand);
    if (w) return { kind, id: c.id, card: c, opts: shuffle([answer, ...w], rand), answer };
  }
  return undefined;
}

/** 화면에서 차지하는 폭: 한글·한자·가나는 두 칸 */
const wide = (t: string) => [...t].reduce((n, c) => n + (/[\u1100-\uffef]/.test(c) ? 2 : 1), 0);
/** 문단 앞 두세 문장(길면 둘)을 읽고, 거기 나온 말의 뜻을 골라요. 틀린 보기는 다른 주제의 문단에서 */
function paraQ(s: Src, rung: number, used: string[], rand: Rand): Q | undefined {
  const all = s.paras.filter((c) => c.level === levelAt(rung)).flatMap((c) => c.list);
  const part = (m: ParaMeta, t: ParaTexts) => (t[m.id] ?? []).slice(1, 4).map(plain);
  for (const m of shuffle(partAt(s.paras, rung).filter((x) => !used.includes(x.id) && s.src[x.id] && s.tr[x.id]), rand)) {
    const three = part(m, s.src), n = wide(three.join('')) > 220 ? 2 : 3;
    const lines = three.slice(0, n), means = part(m, s.tr).slice(0, n);
    const answer = shuffle(means.slice().sort((a, b) => Math.abs(wide(a) - 60) - Math.abs(wide(b) - 60)).slice(0, 2), rand)[0]; // 너무 짧거나 두 줄이 넘는 말은 되도록 피해요
    const pool = all.filter((x) => x.cat !== m.cat && s.src[x.id] && s.tr[x.id])
      .flatMap((x) => part(x, s.tr).map((t, i) => ({ t, o: part(x, s.src)[i] })));
    const w = wrongs(pool, (x) => x.t, answer, (x) => !means.some((t) => overlap(t, x.t) >= SAME) && !lines.some((t) => overlap(t, x.o) >= SAME), () => false, rand);
    if (w) return { kind: 'para', id: m.id, lines, opts: shuffle([answer, ...w], rand), answer };
  }
  return undefined;
}

/** n번째 문제. 그 칸에서 못 만들면 뜻 고르기로 바꿔요 */
export function question(s: Src, n: number, rung: number, used: string[], rand: Rand = Math.random): Q | undefined {
  const kind = KINDS[n];
  return (kind === 'para' ? paraQ(s, rung, used, rand) : cardQ(kind, s, rung, used, rand)) ?? cardQ('mean', s, rung, used, rand);
}
