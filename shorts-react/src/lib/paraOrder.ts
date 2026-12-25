// 문단을 보여 줄 순서. 화면과 상관없는 순수 함수만 둬요 (검사: paraOrder.test.ts)

/** d: 언어별 어려움 (LANGS 순서, 작을수록 쉬움) · place: 이야기가 벌어지는 나라의 언어 코드 또는 'all' */
export interface ParaMeta { id: string; level: string; cat: string; place: string; d: number[] }
export interface ParaRef { lang: string; m: ParaMeta }

const LANGS = ['en', 'ko', 'ja', 'zh', 'es', 'id', 'vi']; // tools/paragraphs/build.py의 LANGS와 같은 순서
const LEVELS = ['초급', '중급', '고급'];
const BLOCK = 10;

/** 언어까지 붙인 문단 이름. 음성 파일·저장한 카드·들은 기록이 같이 써요. 맨 처음 만든 영어 토요일 문단만 언어 없이 */
export const paraKey = (lang: string, id: string) => (lang === 'en' && id === 'saturday' ? id : `${lang}/${id}`);

interface Opt { learn: string[]; level: string; done?: string[]; /** 분류별로 저장한 수 */ likes?: Record<string, number> }

const inLevel = (level: string) => (m: ParaMeta) => level === '전체' || m.level === level;

export const countParas = (list: ParaMeta[], learn: string[], level: string) =>
  list.filter(inLevel(level)).length * learn.filter((l) => LANGS.includes(l)).length;

/**
 * 배우는 언어를 번갈아, 언어마다 초급→고급, 같은 난이도는 그 언어로 쉬운 것부터.
 * 10개 묶음 안에서는 그 언어 나라 이야기 → 저장을 많이 한 분류를 앞으로, 같은 분류는 되도록 떨어뜨려요. 다 들은 문단은 맨 뒤.
 */
export function orderParas(list: ParaMeta[], { learn, level, done = [], likes = {} }: Opt): ParaRef[] {
  const heard = new Set(done), out: ParaRef[] = [];
  let last = '';
  for (const old of [false, true]) {
    const lanes = learn.filter((l) => LANGS.includes(l)).map((lang, k, all) => {
      const at = LANGS.indexOf(lang);
      // 여러 언어를 배우면 난이도마다 이야기를 언어 수만큼 나눠 서로 다른 몫부터 봐요 (같은 이야기가 곧바로 다른 언어로 또 안 나오게)
      const part = new Map(list.map((m, i) => [m.id, (i + k) % all.length]));
      const blocks = LEVELS.flatMap((lv) => all.map((_, j) => [lv, j] as const)).flatMap(([lv, j]) => {
        const same = list.filter((m) => m.level === lv && part.get(m.id) === j && inLevel(level)(m) && heard.has(paraKey(lang, m.id)) === old).sort((a, b) => a.d[at] - b.d[at]);
        return Array.from({ length: Math.ceil(same.length / BLOCK) }, (_, i) => same.slice(i * BLOCK, (i + 1) * BLOCK)
          .sort((a, b) => Number(b.place === lang) - Number(a.place === lang) || (likes[b.cat] ?? 0) - (likes[a.cat] ?? 0)));
      });
      return { lang, blocks };
    });
    while (lanes.some((l) => l.blocks.length)) {
      for (const { lang, blocks } of lanes) {
        const b = blocks[0];
        if (!b) continue;
        // 한 분류가 남은 것의 절반을 넘으면 지금 써야 뒤에서 몰리지 않아요
        const crowd = b.find((m) => b.filter((x) => x.cat === m.cat).length * 2 > b.length)?.cat;
        const want = crowd && crowd !== last ? b.findIndex((m) => m.cat === crowd) : b.findIndex((m) => m.cat !== last);
        const [m] = b.splice(Math.max(0, want), 1);
        if (!b.length) blocks.shift();
        out.push({ lang, m });
        last = m.cat;
      }
    }
  }
  return out;
}
