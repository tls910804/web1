// AI 전화 서버(ai-call-worker)에 사용자 말에 대한 AI의 다음 대사와 그 목소리(Chirp 3 HD)를 받아요.
// 서버 주소가 없거나, 한도를 넘었거나, 실패하면 null → 앱은 대본으로 그냥 이어가요.
import { uiLang } from '../i18n';

const API = import.meta.env.VITE_CALL_API as string | undefined;
export const aiOn = !!API;
/** 방금 요청이 하루 한도 때문에 막혔는지 (안내 문구를 다르게) */
export let aiLimited = false;

const DEV_KEY = 'call-device';
export const device = () => {
  try {
    let id = localStorage.getItem(DEV_KEY);
    if (!id) { id = crypto.randomUUID(); localStorage.setItem(DEV_KEY, id); }
    return id;
  } catch { return 'anon'; }
};

type Scene = { title: string; who: string; role: string; level: string; mission: string[]; persona?: string; twist?: string; sex?: 'm' | 'f'; learn?: string }; // learn: 배우는 말. 없으면 영어 (AI 전화)
type Hist = { who: 'ai' | 'me'; en: string }[];
const post = async (path: string, body: object) => {
  aiLimited = false;
  if (!API) return null;
  try {
    const r = await fetch(`${API.replace(/\/$/, '')}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000), // 너무 오래 걸리면 기다리지 않고 대본으로
    });
    aiLimited = r.status === 429;
    return r.ok ? await r.json() : null;
  } catch { return null; }
};
const base = (scene: Scene, said: string, history: Hist) => ({
  device: device(),
  lang: uiLang(), // 번역·첨삭 설명을 내 모국어로
  learn: scene.learn,
  scene: { title: scene.title, who: scene.who, role: scene.role, level: scene.level, mission: scene.mission, persona: scene.persona, twist: scene.twist }, // 캐릭터 설정은 AI 채팅에만 있어요
  voice: scene.sex,
  said: said.slice(0, 200),
  history: history.slice(-6).map((l) => ({ who: l.who, en: l.en.slice(0, 300) })),
});

/** ko: 내 모국어 번역 (이름은 예전 그대로). mute: 글만 받아요(AI 채팅). 아니면 목소리까지 와야 성공 */
export async function aiReact(scene: Scene, next: string, said: string, history: Hist, mute = false): Promise<{ en: string; ko: string; audio: string } | null> {
  const d = await post('/react', { ...base(scene, said, history), next, mute });
  return typeof d?.en === 'string' && d.en && (mute || (typeof d.audio === 'string' && d.audio)) ? { en: d.en, ko: typeof d.ko === 'string' ? d.ko : '', audio: `data:audio/mpeg;base64,${d.audio}` } : null;
}

export type Word = { w: string; m: string };
export type Fix = { good: string; better: string; changed: string[]; why: string; tr: string; heard: string; meant: string; words: Word[]; alts?: Word[]; grammar?: string }; // alts·grammar는 예전에 저장한 첨삭에는 없어요
const wordsOf = (v: unknown): Word[] => (Array.isArray(v) ? v.filter((x) => x && typeof x.w === 'string' && x.w && typeof x.m === 'string') : []);
/** 첨삭: [첨삭하기]를 눌렀을 때만 불러요. 실패하면 null */
export async function aiFix(scene: Scene, said: string, how: 'said' | 'typed', history: Hist): Promise<Fix | null> {
  const d = await post('/fix', { ...base(scene, said, history), how });
  if (typeof d?.better !== 'string' || !d.better) return null;
  const s = (v: unknown) => (typeof v === 'string' ? v : '');
  return { good: s(d.good), better: d.better, changed: Array.isArray(d.changed) ? d.changed.filter((w: unknown) => typeof w === 'string' && w) : [], why: s(d.why), tr: s(d.tr), heard: s(d.heard), meant: s(d.meant), words: wordsOf(d.words), alts: wordsOf(d.alts), grammar: s(d.grammar) };
}

/** 번역: 모국어 ↔ 배우는 말. last를 주면 대화에서 그 말에 할 답으로 번역해요 (번역 모드에서는 안 줘요). 실패하면 null */
export async function aiTranslate(text: string, learn: string, last?: string, ctx?: string): Promise<{ from: 'native' | 'learn'; text: string; words: Word[] } | null> {
  const d = await post('/translate', { device: device(), lang: uiLang(), learn, text, last: last?.slice(0, 300), ctx: ctx?.slice(0, 300) });
  return typeof d?.text === 'string' && d.text ? { from: d.from === 'learn' ? 'learn' : 'native', text: d.text, words: wordsOf(d.words) } : null;
}

/** 할 말이 안 떠오를 때: 지금 할 수 있는 답 두 개. 실패하면 null */
export async function aiSuggest(scene: Scene, history: Hist): Promise<{ en: string; tr: string }[] | null> {
  const { said: _s, voice: _v, ...b } = base(scene, '', history);
  const d = await post('/suggest', b);
  const l = Array.isArray(d?.items) ? d.items.filter((x: { en?: unknown; tr?: unknown }) => x && typeof x.en === 'string' && x.en && typeof x.tr === 'string') : [];
  return l.length ? l : null;
}
