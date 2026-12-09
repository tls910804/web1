// 한국어 → 로마자 발음 (국어의 로마자 표기법 + 소리 나는 대로 바뀌는 규칙). 글자 마디는 · 로 끊는다.
// 띄어쓰기 단위 안에서만 소리 규칙을 적용한다 (단어 사이 연음은 무시).
// shortcut: 된소리·사이시옷·예외 발음은 안 다룸, 틀린 게 자주 보이면 예외 표를 붙이기.

const CHO = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
const JUNG = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
// 받침 번호 (0 = 없음)
const F = { g: 1, gg: 2, gs: 3, n: 4, nj: 5, nh: 6, d: 7, l: 8, lg: 9, lm: 10, lb: 11, ls: 12, lt: 13, lp: 14, lh: 15, m: 16, b: 17, bs: 18, s: 19, ss: 20, ng: 21, j: 22, ch: 23, k: 24, t: 25, p: 26, h: 27 };
// 첫소리 번호
const C = { g: 0, kk: 1, n: 2, d: 3, r: 5, m: 6, b: 7, s: 9, ss: 10, o: 11, j: 12, ch: 14, k: 15, t: 16, p: 17, h: 18 };
// 다음 글자 첫소리가 ㅇ일 때: [남는 받침, 넘어가는 첫소리]
const MOVE: Record<number, [number, number]> = {
  [F.g]: [0, C.g], [F.gg]: [0, C.kk], [F.gs]: [F.g, C.ss], [F.n]: [0, C.n], [F.nj]: [F.n, C.j], [F.d]: [0, C.d], [F.l]: [0, C.r],
  [F.lg]: [F.l, C.g], [F.lm]: [F.l, C.m], [F.lb]: [F.l, C.b], [F.ls]: [F.l, C.ss], [F.lt]: [F.l, C.t], [F.lp]: [F.l, C.p],
  [F.m]: [0, C.m], [F.b]: [0, C.b], [F.bs]: [F.b, C.ss], [F.s]: [0, C.s], [F.ss]: [0, C.ss], [F.j]: [0, C.j], [F.ch]: [0, C.ch],
  [F.k]: [0, C.k], [F.t]: [0, C.t], [F.p]: [0, C.p],
};
// 받침의 대표 소리
const SOUND: Record<number, string> = {};
const put = (v: string, ks: number[]) => ks.forEach((k) => { SOUND[k] = v; });
put('k', [F.g, F.gg, F.gs, F.lg, F.k]); put('t', [F.d, F.s, F.ss, F.j, F.ch, F.t, F.h]); put('p', [F.b, F.bs, F.lp, F.p, F.lb]);
put('n', [F.n, F.nj, F.nh]); put('l', [F.l, F.ls, F.lt, F.lh]); put('m', [F.m, F.lm]); put('ng', [F.ng]);
const ASP: Record<number, number> = { [C.g]: C.k, [C.d]: C.t, [C.b]: C.p, [C.j]: C.ch }; // + ㅎ → 거센소리

type Syl = { c: number; v: number; f: number };

function word(w: string): string {
  const s: (Syl | string)[] = [...w].map((ch) => {
    const n = ch.charCodeAt(0) - 0xac00;
    return n >= 0 && n < 11172 ? { c: Math.floor(n / 588), v: Math.floor((n % 588) / 28), f: n % 28 } : ch;
  });
  for (let i = 0; i + 1 < s.length; i++) {
    const a = s[i], b = s[i + 1];
    if (typeof a === 'string' || typeof b === 'string' || !a.f) continue;
    const hf = a.f === F.h || a.f === F.nh || a.f === F.lh; // ㅎ이 들어간 받침
    const hKeep = a.f === F.nh ? F.n : a.f === F.lh ? F.l : 0;
    if (b.c === C.o) { // 연음
      if (hf) { a.f = 0; if (hKeep) b.c = hKeep === F.n ? C.n : C.r; continue; } // 좋아 → 조아, 않아 → 아나, 싫어 → 시러
      const m = MOVE[a.f]; if (!m) continue; // ㅇ 받침은 그대로
      [a.f, b.c] = m;
      if (b.v === 20 && (b.c === C.d || b.c === C.t)) b.c = b.c === C.d ? C.j : C.ch; // 구개음화: 굳이 → 구지, 같이 → 가치
      continue;
    }
    if (hf) { // ㅎ 받침 + ㄱㄷㅈ → ㅋㅌㅊ, + ㅅ → ㅆ, + ㄴ → ㄴ
      if (ASP[b.c] !== undefined && b.c !== C.b) { b.c = ASP[b.c]; a.f = hKeep; continue; }
      if (b.c === C.s) { b.c = C.ss; a.f = hKeep; continue; }
      if (b.c === C.n) { a.f = hKeep || F.n; if (hKeep === F.l) b.c = C.r; continue; }
      a.f = hKeep; continue; // 그 밖의 자음 앞 ㅎ은 소리가 안 남: 놓친 → 노친
    }
    const snd = SOUND[a.f];
    if (b.c === C.h && (snd === 'k' || snd === 't' || snd === 'p')) { // 받침 + ㅎ → 거센소리: 부탁해 → 부타캐
      b.c = a.f === F.j || a.f === F.ch ? C.ch : ASP[snd === 'k' ? C.g : snd === 't' ? C.d : C.b];
      a.f = a.f === F.lg || a.f === F.lb ? F.l : 0;
      continue;
    }
    if (b.c === C.r) { // ㄴ+ㄹ → ㄹㄹ, 그 밖의 받침 뒤 ㄹ → ㄴ
      if (snd === 'n') { a.f = F.l; continue; }
      if (snd !== 'l') b.c = C.n;
    }
    if (snd === 'l' && b.c === C.n) { b.c = C.r; continue; } // ㄹ+ㄴ → ㄹㄹ
    if ((b.c === C.n || b.c === C.m) && (snd === 'k' || snd === 't' || snd === 'p')) a.f = snd === 'k' ? F.ng : snd === 't' ? F.n : F.m; // 비음화: 합니다 → 함니다
  }
  const out: string[] = [];
  let prevL = false, prevRaw = false;
  s.forEach((x, i) => {
    if (typeof x === 'string') { // 숫자·영문은 붙여서 그대로 (10분 → 10·bun), 문장부호는 뺀다
      if (/[\p{L}\p{N}]/u.test(x)) { if (prevRaw) out[out.length - 1] += x; else out.push(x); prevRaw = true; }
      prevL = false; return;
    }
    prevRaw = false;
    const f = x.f ? SOUND[x.f] : '';
    const v = x.v === 19 && (x.c !== C.o || i > 0) ? 'i' : JUNG[x.v]; // 의는 첫 글자가 아니면 이: 편의점 → 펴니점, 회의 → 회이
    out.push((x.c === C.r ? (prevL ? 'l' : 'r') : CHO[x.c]) + v + f);
    prevL = f === 'l';
  });
  return out.join('·');
}

const romanizeKo = (text: string) => text.split(/\s+/).map(word).filter(Boolean).join(' ');

// 러시아어 → 라틴 글자 (읽기 쉬운 영어식 표기). 글자 마디는 · 로 끊는다.
// shortcut: 강세·모음 약화(о → a)는 표시 안 함, 끝의 -ого/-его만 소리대로 -ovo/-yevo.
const RU: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p',
  р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
};
const RU_V = 'аеёиоуыэюя';
const RU_SAY: Record<string, string> = { сегодня: 'севодня', что: 'што', чтобы: 'штобы', конечно: 'конешно', скучно: 'скушно' };
const RU_GO = new Set(['много', 'немного', 'намного', 'ненамного', 'строго', 'дорого', 'недорого', 'убого', 'полого']);
function ruWord(w0: string): string {
  let w = w0.toLowerCase().replace(/[^а-яё0-9-]/g, '');
  if (!w) return '';
  if (w.includes('-')) return w.split('-').map(ruWord).join('-'); // что-то → shto-to
  w = RU_SAY[w] ?? w;
  if (!RU_GO.has(w)) w = w.replace(/([ое])го$/, '$1во'); // страшного → страшнова
  w = w.replace(/ть?ся$/, 'ца'); // -тся/-ться → -ца
  // 마디 나누기: 모음마다 한 마디. 모음 사이 자음은 뒤 마디로 (й는 앞에, р л м н 뒤에 자음이 더 있으면 앞에)
  const sy: string[] = [];
  let cur = '';
  const ch = [...w];
  ch.forEach((c, i) => {
    cur += c;
    if (!RU_V.includes(c)) return;
    const rest = ch.slice(i + 1);
    const nextV = rest.findIndex((x) => RU_V.includes(x));
    if (nextV < 0) return; // 마지막 모음: 남은 자음은 이 마디에
    let take = 0; // 앞 마디에 남길 자음 수
    while (take < nextV && 'йьъ'.includes(rest[take])) take++;
    if (take + 1 < nextV && 'рлмн'.includes(rest[take])) take++;
    cur += rest.slice(0, take).join('');
    ch.splice(i + 1, take);
    sy.push(cur); cur = '';
  });
  if (cur) sy.push(cur);
  return sy.map((x, si) => [...x].map((c, i) => {
    const prev = i ? x[i - 1] : si ? sy[si - 1].slice(-1) : '';
    if (c === 'е' && (!prev || RU_V.includes(prev) || 'ьъ'.includes(prev))) return 'ye'; // 단어 처음·모음 뒤 е는 ye
    return RU[c] ?? c;
  }).join('')).join('·');
}
const romanizeRu = (text: string) => text.split(/[\s—]+/).map(ruWord).filter(Boolean).join(' ');

/** 로마자 발음을 보여 주는 언어 (원래 라틴 글자인 언어는 없음) */
export const ROMAN: Record<string, (text: string) => string> = { ko: romanizeKo, ru: romanizeRu };
export const romanize = romanizeKo;
