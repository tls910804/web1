// 문단 이어 듣기: 문장 소리들의 앞뒤 빈 소리를 잘라 한 덩어리(WAV)로 이어요.
// 재생기 하나가 파일 하나를 쭉 틀어서, 문장마다 새 파일을 여는 틈이 없고 속도를 바꿔도 목소리 높이가 그대로예요.
const SR = 24000, W = SR / 100; // 10ms씩 봐요
const LOUD = 0.01;
const HEAD = SR * 0.05, TAIL = SR * 0.1; // 말 앞뒤로 남기는 여유. 합친 0.15초가 문장 사이 쉼이에요

const loud = (a: Float32Array, i: number) => { for (let k = i; k < i + W && k < a.length; k++) if (Math.abs(a[k]) > LOUD) return true; return false; };

/** 말이 있는 곳 [시작, 끝] (여유 포함) */
export function speechSpan(a: Float32Array): [number, number] {
  let s = 0, e = a.length - (a.length % W);
  while (s < a.length && !loud(a, s)) s += W;
  if (s >= a.length) return [0, a.length]; // 소리를 못 찾으면 그대로 둬요
  while (!loud(a, e)) e -= W;
  return [Math.max(0, s - HEAD), Math.min(a.length, e + W + TAIL)];
}

/** 이어 붙인 소리와 문장마다 시작하는 시각(초). 맨 앞 빈 소리는 아이폰에서 첫 발음이 잘리지 않게 남겨요 */
export function joinPcm(parts: Float32Array[]) {
  const cut = parts.map((a, i) => { const [s, e] = speechSpan(a); return a.subarray(i ? s : 0, e); });
  const pcm = new Int16Array(cut.reduce((n, a) => n + a.length, 0));
  const starts: number[] = [];
  let o = 0;
  for (const a of cut) {
    starts.push(o / SR);
    const fade = Math.min(SR * 0.03, a.length); // 끝을 살짝 줄여서 자른 자리에 '틱' 소리가 안 나게
    for (let i = 0; i < a.length; i++) pcm[o + i] = Math.max(-1, Math.min(1, a[i])) * 32767 * Math.min(1, (a.length - i) / fade);
    o += a.length;
  }
  return { pcm, starts };
}

export function wav(pcm: Int16Array) {
  const h = new DataView(new ArrayBuffer(44)), len = pcm.byteLength;
  const s = (o: number, t: string) => [...t].forEach((c, i) => h.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); h.setUint32(4, 36 + len, true); s(8, 'WAVEfmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true);
  h.setUint16(22, 1, true); h.setUint32(24, SR, true); h.setUint32(28, SR * 2, true); h.setUint16(32, 2, true);
  h.setUint16(34, 16, true); s(36, 'data'); h.setUint32(40, len, true);
  return new Blob([h.buffer, pcm], { type: 'audio/wav' });
}

/** 받은 음성 파일을 소리 값으로 풀어요 (스피커를 안 쓰는 방식이라 누르기 전에도 돼요) */
export async function decode(file: ArrayBuffer) {
  return (await new OfflineAudioContext(1, 1, SR).decodeAudioData(file)).getChannelData(0);
}
