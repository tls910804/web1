// 단어장 단어. tools/vocab/build.py가 batches/*.txt로 만들어요 (./vocab/의 파일을 직접 고치지 않아요)

/** [단어, 뜻(내 언어), 예문, 예문 해석, 예문 속 모양(활용형일 때만)] */
export type Word = [string, string, string, string, string?];
/** 단어장 id → 단어들. 일상 회화는 언어 코드('en'), 시험 단어장은 '언어-종류'('en-toeic') */
export type Books = Record<string, Word[]>;
/** 단어장 id → 주제 → 단어들 */
type Topics = Record<string, Record<string, string[]>>;

// import() 대신 주소만 갖고 fetch로 받아요: 못 받은 import()를 다시 안 받는 브라우저가 있어서 '다시 시도'가 안 돼요
const URLS = import.meta.glob<string>('./vocab/*.json', { query: '?url', import: 'default', eager: true });
const get = async <T,>(name: string): Promise<T> => {
  const r = await fetch(URLS[`./vocab/${name}.json`]);
  if (!r.ok) throw new Error(`${name} ${r.status}`);
  return r.json();
};

const pair = (learn: string, native: string) => `${learn}-${native}`;
export const hasVocab = (learn: string, native: string) => `./vocab/${pair(learn, native)}.json` in URLS;

// 받은 것만 들어 있어요. loadVocab이 채워요
const VOCAB: Record<string, Books> = {};
export let TOPICS: Topics = {};
let gotTopics = false;

/** 받아 둔 단어장. 아직이면 undefined */
export const vocabOf = (learn: string, native: string): Books | undefined => (gotTopics ? VOCAB[pair(learn, native)] : undefined);

/** 배우는 언어 × 내 언어 한 쌍을 받아요. 못 받으면 실패 */
export async function loadVocab(learn: string, native: string) {
  const [b, t] = await Promise.all([VOCAB[pair(learn, native)] ?? get<Books>(pair(learn, native)), gotTopics ? TOPICS : get<Topics>('topics')]);
  VOCAB[pair(learn, native)] = b; TOPICS = t; gotTopics = true;
}
