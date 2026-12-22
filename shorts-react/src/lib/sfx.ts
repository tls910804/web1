// 주요 클릭의 아주 짧은 효과음 (파일 없이 Web Audio로). 문장 음성과 같은 재생기(audio.ts)를 써서 아이폰에서도 나와요
import { sfxCtx } from './audio';

// [시작 높이, 끝 높이, 크기, 길이(초)]
const KIND = {
  tap: [700, 700, 0.05, 0.05],   // 탭 바 바꾸기
  save: [660, 990, 0.09, 0.12],  // 문장·단어 저장
  send: [520, 880, 0.07, 0.1],   // 메시지 보내기
  get: [988, 740, 0.06, 0.14],   // 메시지 받기 (보낼 때와 반대로 내려가요)
  ok: [880, 1320, 0.16, 0.3],    // 정답
  no: [330, 247, 0.14, 0.3],     // 오답
  done: [784, 1175, 0.14, 0.35], // 복습·공부 다 끝냄
} as const;

export function sfx(kind: keyof typeof KIND) {
  const ctx = sfxCtx();
  if (!ctx) return;
  const [from, to, vol, len] = KIND[kind];
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(from, t);
  o.frequency.setValueAtTime(to, t + Math.min(0.08, len / 2));
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + len + 0.02);
}
