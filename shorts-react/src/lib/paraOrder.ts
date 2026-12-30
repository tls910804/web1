// 문단을 보여 줄 순서와 챕터. 화면과 상관없는 순수 함수만 둬요 (검사: paraOrder.test.ts)

/** o: 언어별 차례 (LANGS 순서, 0이 맨 처음. 입문→심화, 쉬운 것부터. tools/paragraphs/build.py course) · k: 표현을 파랗게 보여 줄 문장 번호 (tools/paragraphs/keep.txt) · place: 이야기가 벌어지는 나라의 언어 코드 또는 'all' */
export interface ParaMeta { id: string; level: string; cat: string; place: string; k?: number[]; o: number[] }
export interface ParaRef { lang: string; m: ParaMeta }

const LANGS = ['en', 'ko', 'ja', 'zh', 'es', 'id', 'vi']; // tools/paragraphs/build.py의 LANGS와 같은 순서
const LEVELS = ['입문', '초급', '중급', '고급', '심화'];
const SIZE = 10; // 한 챕터의 문단 수

/** 언어까지 붙인 문단 이름. 음성 파일·저장한 카드·들은 기록이 같이 써요. 맨 처음 만든 영어 토요일 문단만 언어 없이 */
export const paraKey = (lang: string, id: string) => (lang === 'en' && id === 'saturday' ? id : `${lang}/${id}`);

/** 배우는 언어 중 문단이 있는 것 */
export const paraLangs = (learn: string[]) => learn.filter((l) => LANGS.includes(l));

export interface Chapter { level: string; list: ParaMeta[] }

/** 한 언어의 모든 문단을 처음부터 끝까지, 난이도마다 10개씩. 끝에 몇 개만 남으면 앞 챕터에 붙여요 */
export function chapters(all: ParaMeta[], lang: string): Chapter[] {
  const at = LANGS.indexOf(lang);
  return LEVELS.flatMap((level) => {
    const l = all.filter((m) => m.level === level).sort((a, b) => a.o[at] - b.o[at]);
    const n = l.length && Math.max(1, Math.round(l.length / SIZE));
    return Array.from({ length: n }, (_, i) => ({ level, list: l.slice(i * SIZE, i === n - 1 ? undefined : (i + 1) * SIZE) }));
  });
}

/** 이어서 볼 문단: 마지막에 본 것. 그걸 다 들었으면 그 뒤에서, 없으면 앞에서 아직 안 들은 것. 처음이면 실력 테스트로 정한 챕터(start)부터, 테스트를 안 했으면 고른 난이도의 첫 문단 (초급이면 입문부터) */
export function resume(chs: Chapter[], lang: string, last: string, done: string[], level = '', start = -1): string {
  const heard = new Set(done), flat = chs.flatMap((c) => c.list), key = (m: ParaMeta) => paraKey(lang, m.id);
  const at = flat.findIndex((m) => key(m) === last);
  if (at >= 0 && !heard.has(last)) return last;
  const from = at >= 0 ? at : start >= 0 ? flat.indexOf(chs[start].list[0]) : Math.max(0, level === '초급' ? 0 : flat.findIndex((m) => m.level === level));
  const next = flat.slice(from).find((m) => !heard.has(key(m))) ?? flat.find((m) => !heard.has(key(m))) ?? flat[0];
  return next ? key(next) : '';
}
