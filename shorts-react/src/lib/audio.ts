// 미리 만들어 둔 음성 파일(public/audio)을 재생한다. 파일이 없는 문장(직접 추가한 문장 등)은 false를 돌려줘서
// 호출한 쪽이 브라우저 기본 음성으로 읽게 한다.
import { CONTENT_BASE } from './content';

interface Entry { f: string; s?: number }

let manifest: Record<string, Entry> | null = null;
// 목록(manifest)은 사이트와 같이 배포하고, 음성 파일은 R2(VITE_AUDIO_BASE)에서 받아요. 없으면(개발) 사이트의 public/audio
export const AUDIO_BASE = `${import.meta.env.VITE_AUDIO_BASE || CONTENT_BASE}audio/`;
const base = AUDIO_BASE;

fetch(`${CONTENT_BASE}audio/manifest.json`)
  .then((r) => (r.ok ? r.json() : null))
  .then((m) => { manifest = m; })
  .catch(() => { manifest = null; });

// 아이폰(사파리)은 사용자가 누른 순간에 한 번 재생한 audio 요소만 나중에 스스로 재생할 수 있어요.
// 그래서 재생기를 하나만 두고, 첫 터치 때 아주 짧은 무음을 틀어 잠금을 풀어 둬요 (자동재생용).
let player: HTMLAudioElement | null = null; // 테스트(브라우저 아님)에서도 불러올 수 있게 처음 쓸 때 만들어요
// crossOrigin: R2(다른 주소) 음성을 Web Audio에 연결하면 CORS 허가 없이는 소리가 0이 돼요 (버킷에 CORS 설정함)
const getPlayer = () => (player ??= Object.assign(new Audio(), { crossOrigin: 'anonymous' }));
// 아이폰은 Web Audio에 연결한 재생기로 속도를 바꾸면 소리가 뚝뚝 끊겨요 → 1배속이 아닐 땐 연결 안 한 재생기로 틀어요
let plainPlayer: HTMLAudioElement | null = null;
const getPlain = () => (plainPlayer ??= Object.assign(new Audio(), { crossOrigin: 'anonymous' }));
let routed = false;
function silentWav() {
  const n = 240, b = new DataView(new ArrayBuffer(44 + n * 2)); // 24kHz 10ms 무음
  const s = (o: number, t: string) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); s(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true);
  b.setUint16(22, 1, true); b.setUint32(24, 24000, true); b.setUint32(28, 48000, true); b.setUint16(32, 2, true);
  b.setUint16(34, 16, true); s(36, 'data'); b.setUint32(40, n * 2, true);
  return URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' }));
}
let unlocked = false;
let ctx: AudioContext | null = null;
const unlock = () => {
  if (unlocked) return;
  unlocked = true;
  const p = getPlayer();
  // 아이폰은 소리를 낼 때마다 스피커를 켜면서 '딱' 소리가 나요 → Web Audio를 켜 두고 재생기를 그 위로 연결해 스피커를 계속 켜 둬요.
  // Web Audio는 무음 스위치를 따르므로, 지원하면 '재생' 종류로 지정해 무음 모드에서도 들리게 해요(iOS 17+)
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (AC && !ctx) {
      if (session) session.type = 'playback';
      ctx = new AC();
      if (session) { ctx.createMediaElementSource(p).connect(ctx.destination); routed = true; } // 다른 기기는 효과음(flick)에만 써요
    }
    ctx?.resume().catch(() => {});
  } catch { /* 안 되면 예전처럼 그냥 재생 */ }
  if (p.paused) { p.src = silentWav(); p.play().catch(() => { unlocked = false; }); } // 첫 터치 전에 막힌 자동재생이 있어도 무음으로 잠금만 풀어요
  if (routed) { const q = getPlain(); q.src = silentWav(); q.play().catch(() => {}); } // 속도 바꿀 때 쓰는 재생기도 잠금을 풀어 둬요
};
if (typeof document !== 'undefined') ['touchend', 'click'].forEach((t) => document.addEventListener(t, unlock, { capture: true }));

/** 아이폰 소리 모드: 'playback'(재생 전용)이면 마이크가 안 열려요(InvalidStateError). AI 전화에서는 'play-and-record'로 바꿔요 */
export function setAudioMode(mode: 'playback' | 'play-and-record') {
  const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
  if (session && ctx) session.type = mode; // ctx가 없으면 원래 모드 그대로라 바꿀 필요 없어요
}

/** 카드 넘길 때 '톡' 하는 짧은 소리. 앱을 켜고 한 번도 안 눌렀으면 브라우저가 막아서 조용히 넘어가요 */
export function flick() {
  if (!ctx || !sfxOn) return;
  if (ctx.state !== 'running') { ctx.resume().catch(() => {}); return; }
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(560, t);
  o.frequency.exponentialRampToValueAtTime(240, t + 0.07);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.12, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + 0.1);
}

let current: HTMLAudioElement | null = null;

let sfxOn = true;
/** 마이 > 효과음 켜기/끄기 (store.tsx가 맞춰 줘요) */
export const setSfx = (on: boolean) => { sfxOn = on; };
/** 효과음(lib/sfx.ts)이 쓸 Web Audio. 꺼져 있거나 문장 음성이 나오는 중이면 null */
export function sfxCtx() {
  if (!ctx || !sfxOn) return null;
  if ((current && !current.paused) || (typeof speechSynthesis !== 'undefined' && speechSynthesis.speaking)) return null;
  if (ctx.state !== 'running') ctx.resume().catch(() => {}); // 첫 터치엔 막 켜지는 중이라, 예약해 두면 켜지자마자 나요
  return ctx;
}
let token = 0;

const warm = new Set<string>();
/** 다음 카드의 음성을 미리 받아 둔다 */
export function preloadAudio(text: string, lang: string) {
  const e = manifest?.[`${lang}|${text}`];
  if (!e || warm.has(e.f)) return;
  warm.add(e.f);
  const a = new Audio();
  a.crossOrigin = 'anonymous'; // 재생기와 같은 방식으로 받아야 캐시를 같이 써요
  a.preload = 'auto';
  a.src = `${base}${e.f}.m4a`;
}

export function stopAudio() {
  token++;
  if (current) { current.pause(); current = null; }
}

/** 서버가 보낸 음성(AI 전화 즉석 대사)을 같은 재생기로 틀어요 (아이폰 잠금 풀린 재생기라야 소리가 나요). onFail: 파일이 없거나 못 받았을 때 */
export function playSrc(src: string, rate = 1, onEnd?: () => void, onFail?: () => void) {
  stopAudio();
  const a = routed && rate !== 1 ? getPlain() : getPlayer();
  ctx?.resume().catch(() => {});
  const my = token;
  a.onended = onEnd ? () => { if (token === my) onEnd(); } : null; // 다른 소리로 바뀌었으면 안 불러요
  a.onerror = onFail ? () => { if (token === my) onFail(); } : null;
  a.src = src;
  a.defaultPlaybackRate = a.playbackRate = rate;
  current = a;
  a.play().catch(() => {});
  return a;
}

export function playAudio(text: string, lang: string, rate: number, repeat = 1): boolean {
  // 0.6배는 Edge로 천천히 읽은 파일(.slow)이 있으면 그걸 그대로 틀어요 (늘린 소리는 끊겨 들려서). 0.8배는 보통 파일을 늘려요
  const e = manifest?.[`${lang}|${text}`];
  const slowFile = rate <= 0.65 && !!e?.s;
  if (!e) return false;
  stopAudio();
  const my = token;
  const url = `${base}${e.f}${slowFile ? '.slow' : ''}.m4a`;
  let left = repeat;
  const play = () => {
    const a = routed && !slowFile && rate !== 1 ? getPlain() : getPlayer();
    ctx?.resume().catch(() => {}); // 앱을 다시 열었을 때 멈춰 있으면 깨워요 (안 깨우면 소리가 안 나요)
    a.src = url;
    // 느린 파일이 따로 없으면 보통 파일을 느리게(음높이는 그대로). 사파리는 src를 바꾸면 속도를 default로 되돌려요
    a.defaultPlaybackRate = a.playbackRate = slowFile ? 1 : rate;
    current = a;
    a.onended = () => { if (token === my && --left > 0) setTimeout(play, 350); };
    const go = () => { if (token === my) a.play().catch(() => { /* 자동 재생이 막힌 경우는 조용히 넘어간다 */ }); };
    // 아이폰: 쉬다 오면 소리 통로가 꺼져 있어서 바로 틀면 첫 소리가 잘려요 → 켜진 뒤에 틀어요
    if (a === player && routed && ctx && ctx.state !== 'running') { let once = false; const g = () => { if (!once) { once = true; go(); } }; ctx.resume().then(g, g); setTimeout(g, 400); } // 안 켜져도 0.4초 뒤엔 그냥 틀어요
    else go();
  };
  play();
  return true;
}
