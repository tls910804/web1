// AI 전화 서버(ai-call-worker)에 사용자 말에 대한 AI의 다음 대사와 그 목소리(Chirp 3 HD)를 받아요.
// 서버 주소가 없거나, 한도를 넘었거나, 실패하면 null → 앱은 대본으로 그냥 이어가요.
import { uiLang } from '../i18n';

const API = import.meta.env.VITE_CALL_API as string | undefined;
export const aiOn = !!API;

const DEV_KEY = 'call-device';
const device = () => {
  try {
    let id = localStorage.getItem(DEV_KEY);
    if (!id) { id = crypto.randomUUID(); localStorage.setItem(DEV_KEY, id); }
    return id;
  } catch { return 'anon'; }
};

type Scene = { title: string; who: string; role: string; level: string; mission: string[]; persona?: string; twist?: string; sex?: 'm' | 'f' };
type Hist = { who: 'ai' | 'me'; en: string }[];
const post = async (path: string, body: object) => {
  if (!API) return null;
  try {
    const r = await fetch(`${API.replace(/\/$/, '')}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000), // 너무 오래 걸리면 기다리지 않고 대본으로
    });
    return r.ok ? await r.json() : null;
  } catch { return null; }
};
const base = (scene: Scene, said: string, history: Hist) => ({
  device: device(),
  lang: uiLang(), // 번역·첨삭 설명을 내 모국어로
  scene: { title: scene.title, who: scene.who, role: scene.role, level: scene.level, mission: scene.mission, persona: scene.persona, twist: scene.twist }, // 캐릭터 설정은 AI 채팅에만 있어요
  voice: scene.sex,
  said: said.slice(0, 200),
  history: history.slice(-6).map((l) => ({ who: l.who, en: l.en.slice(0, 300) })),
});

/** ko: 내 모국어 번역 (이름은 예전 그대로) */
export async function aiReact(scene: Scene, next: string, said: string, history: Hist): Promise<{ en: string; ko: string; audio: string } | null> {
  const d = await post('/react', { ...base(scene, said, history), next });
  return typeof d?.en === 'string' && d.en && typeof d.audio === 'string' && d.audio ? { en: d.en, ko: typeof d.ko === 'string' ? d.ko : '', audio: `data:audio/mpeg;base64,${d.audio}` } : null;
}

export type Fix = { good: string; better: string; changed: string[]; why: string; tr: string; heard: string; meant: string };
/** 첨삭: [첨삭하기]를 눌렀을 때만 불러요. 실패하면 null */
export async function aiFix(scene: Scene, said: string, how: 'said' | 'typed', history: Hist): Promise<Fix | null> {
  const d = await post('/fix', { ...base(scene, said, history), how });
  if (typeof d?.better !== 'string' || !d.better) return null;
  const s = (v: unknown) => (typeof v === 'string' ? v : '');
  return { good: s(d.good), better: d.better, changed: Array.isArray(d.changed) ? d.changed.filter((w: unknown) => typeof w === 'string' && w) : [], why: s(d.why), tr: s(d.tr), heard: s(d.heard), meant: s(d.meant) };
}
