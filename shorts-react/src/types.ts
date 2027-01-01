export interface Lang { code: string; name: string; ko: string; voice: string }

export interface Card {
  id: string;
  lang: string;
  cat: string;
  /** 둘러보기 상단 탭. 없으면 회사는 '일·업무', 나머지는 '일상' */
  tab?: string;
  words: string[];
  key: number[];
  expr: string;
  tr: Record<string, string>;
  mean: Record<string, string>;
  /** 뜻(tr) 안에서 빈칸(key)에 해당하는 부분. 자동 공부에서 색으로 표시 */
  trKey?: Record<string, string>;
  /** 빈칸에 써도 '좋은 표현'으로 받아 주는 다른 답 (예: over the moon → thrilled) */
  alt?: string[];
  /** 배우는 차례. 언어마다 0부터, 쉬운 것부터 (tools/sentences/order.py). 직접 추가한 문장에는 없어요 */
  o?: number;
  /** 입문(인사·한마디) · 초급(A1~A2 흔한 말) · 중급(B1~B2 관용 표현) · 고급(C1 긴 문장·뉘앙스). 없으면 길이로 추정 */
  level?: string;
  /** 유튜브 영상 카드: 이 구간(초)을 카드 위에서 재생한다 */
  /** full: 카드 전체를 영상으로 채우고 자막을 위에 겹친다, ratio: 영상 가로/세로 비율 */
  video?: { id: string; start: number; end: number; times?: number[]; full?: boolean; ratio?: number };
}

export interface SavedItem {
  id: string;
  kind: 's' | 'w';
  card: Card;
  wi: number;
  learned: boolean;
  due: number;
  at: number;
  step: number;
  /** '다시'를 받은 횟수 (약점 판단) */
  lapses?: number;
  /** 오답 노트(약점)에 들어온 뒤 연속으로 맞힌 횟수. GRAD_AT번이면 졸업 */
  okRun?: number;
  note?: string;
}

export type ThemeKey = 'light' | 'dark' | 'system';
export type FontKey = 'sm' | 'md' | 'lg';
export type ModeKey = 'std' | 'slow' | 'dense';

export interface AppState {
  onboarded: boolean;
  native: string;
  learn: string[];
  saved: SavedItem[];
  custom: Card[];
  known: string[];
  hideTr: boolean;
  /** 단어 칩 안에 로마자 발음 (한국어·러시아어 등) */
  roman: boolean;
  tapped: boolean;
  streak: number;
  best: number;
  lastReview: string | null;
  /** 날짜별 기록: n 복습 수 · ok 맞춘 수 · s 자동 공부 문장 · c AI 전화 */
  log: Record<string, { n: number; ok: number; s?: number; c?: number }>;
  level: string;
  /** 사용자가 필터에서 난이도를 직접 고른 적 있음 (그러면 자동으로 바꾸지 않아요) */
  levelPicked?: boolean;
  /** 퀴즈 연속 정답 때 '더 어려운 문장' 권하기를 이미 했음 (한 번만) */
  levelAsked?: boolean;
  auto: boolean;
  autoRepeat: number;
  /** 듣기 속도: 1 보통 · 0.8 조금 느리게 · 0.6 느리게 */
  speed: number;
  mode: ModeKey;
  daily: number;
  fontSize: FontKey;
  theme: ThemeKey;
  notify: { morning: boolean; evening: boolean };
  notified: { m?: string; e?: string };
  notifyAsked: boolean;
  lastBackup: number | null;
  /** 단어장 기록: '언어:단어' → [칸, 다음에 볼 시각] */
  vocab: Record<string, [number, number]>;
  /** 단어장에서 고른 주제. ''은 전체 */
  vocabTopic: string;
  /** 언어별로 고른 단어장 ('' 일상 회화, 'toeic') */
  vocabBook: Record<string, string>;
  /** 하다 만 단어장 한 판 (이어서 하기). code가 ''이면 없음 */
  /** 단어장 공부한 날 (dayKey) */
  vocabDays: string[];
  /** 소리 없이: 저절로 읽어 주지 않아요 */
  vocabMute: boolean;
  /** 주요 클릭 효과음 (lib/sfx.ts) */
  sfx: boolean;
  /** 무료 새 단어 사용량 (lib/vocab.ts freeLeft) */
  vocabFree: { n: number };
  vocabRun: { code: string; ids: number[]; done: number[]; miss: number[]; knew: number[]; knewIt?: number[]; newly?: number[]; /** ids의 단어들. 단어가 늘어 번호가 밀려도 이어서 하게 (lib/vocab.ts restoreRun) */ words?: string[] };
  /** 문장 묶음 공부를 멈춘 곳: 다음에 할 카드와 지금까지 한 문장 수. id가 ''이면 없음 */
  studyAt: { id: string; n: number };
  /** 마지막에 본 문단과 다 들은 문단들 (lib/paraOrder.ts paraKey) */
  paraAt: string;
  paraDone: string[];
  /** 어디에서 쓸 말을 먼저 볼지 (lib/course.ts PLACES의 id). 안 고르면 빈 목록 */
  places: string[];
  /** 둘러보기에서 마지막에 본 문장과 지금까지 본 문장들 (카드 id, lib/course.ts) */
  feedAt: string;
  seen: string[];
  /** 실력 테스트 결과: 언어 → 시작하는 칸 0~11 (lib/level.ts). -1은 권했지만 결과가 없음 */
  testAt: Record<string, number>;
  /** 카드별 퀴즈·공부 결과 (lib/quiz.ts) */
  quiz: Record<string, { ok: number; no: number; t: number; last: 0 | 1 }>;
}

export type Screen =
  | 'splash' | 'onboarding' | 'all' | 'feed' | 'shorts' | 'saved' | 'stats' | 'settings'
  | 'sub' | 'review' | 'review-done' | 'add' | 'streak' | 'study' | 'call' | 'rest' | 'shorts2' | 'story' | 'vocab' | 'chat' | 'para' | 'level';

export type SubName = 'langs' | 'learn' | 'review-mode' | 'notify' | 'display' | 'data' | 'privacy';

export type Rate = 'again' | 'hard' | 'good' | 'easy';

/** 자동 공부: 둘러보기에서 이어지는 문장들(영상 제외)과, 끝나고 돌아갈 둘러보기 순서 */
export interface StudySession { queue: Card[]; feedIds: string[]; /** 끝나면 돌아갈 화면 (기본 둘러보기) */ back?: Screen }

export interface ReviewSession { ids: string[]; i: number; shown: boolean; known: string[]; again: string[] }

export interface DialogAction { label: string; kind?: 'dark' | 'light' | 'danger'; fn?: () => void }
