import { lang } from './text';

export const speechOk = () => 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

export function hasVoice(code: string) {
  const vs = speechSynthesis.getVoices();
  if (!vs.length) return true; // 목록을 아직 못 받았으면 일단 시도
  const p = lang(code).voice.split('-')[0].toLowerCase();
  return vs.some((v) => v.lang && v.lang.toLowerCase().replace('_', '-').indexOf(p) === 0);
}

const keep: { u?: SpeechSynthesisUtterance } = {}; // 크롬은 잡아 두지 않으면 읽다가 지워서 onend가 안 와요

/** onEnd: 다 읽었으면 true, 못 읽었거나 끊겼으면 false */
export function say(text: string, code: string, rate: number, repeat = 1, onEnd?: (ok: boolean) => void) {
  speechSynthesis.cancel();
  for (let i = 0; i < repeat; i++) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang(code).voice;
    u.rate = rate;
    if (onEnd && i === repeat - 1) { u.onend = () => onEnd(true); u.onerror = () => onEnd(false); }
    keep.u = u;
    speechSynthesis.speak(u);
  }
}
