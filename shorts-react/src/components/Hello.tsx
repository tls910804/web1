import { useEffect, useRef } from 'react';

// 여러 언어 인사말을 펜으로 쓰듯 그렸다 지워요. 글꼴을 따로 받지 않으려고 획을 직접 점으로 적었어요.
// 획 = "x,y x,y …" (기준선 y=100). 점 사이는 부드럽게 잇고, 같은 점을 두 번 적으면 그 자리에서 꺾여요.
// 타이핑 버전은 git b96f273e, 흩뿌린 손글씨 버전은 c1f6c165에 있어요
type P = [number, number];
/** 동그라미: 위에서 시작해 왼쪽으로 한 바퀴 */
const ring = (cx: number, cy: number, r: number) => [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => {
  const a = -Math.PI / 2 - (k * Math.PI) / 4;
  return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
}).join(' ');
const dot = (x: number, y: number) => `${x},${y} ${x + 1},${y}`;
const pts = (s: string, dx = 0) => s.split(' ').map((t) => t.split(',').map(Number)).map(([x, y]): P => [x + dx, y]);

// 이어 쓰는 글자: 앞 글자 끝점(y=88)에서 시작해 다음 글자 시작점에서 끝나요. [획, 나중에 찍는 점·부호]
const ABC: Record<string, [string, string?]> = {
  h: ['0,88 16,74 31,46 35,23 28,12 20,24 17,60 14,100 14,100 19,74 32,60 43,68 43,86 50,98 62,88'],
  e: ['0,88 14,82 25,70 23,59 13,58 5,69 5,84 13,97 26,98 40,88'],
  l: ['0,88 14,74 25,44 27,23 20,13 13,24 11,50 12,82 20,98 31,98 42,88'],
  o: ['0,88 8,72 20,60 33,59 33,59 20,57 9,66 6,80 12,95 25,98 37,86 37,68 29,59 38,67 50,65 60,56'],
  O: ['0,88 8,72 20,60 33,59 33,59 20,57 9,66 6,80 12,95 25,98 37,86 37,68 29,59 36,69 46,73'], // 뒤에 l이 이어지는 o
  L: ['11,66 23,42 25,22 18,13 11,24 9,50 10,82 18,98 29,98 40,88'], // o 뒤에 오는 l
  a: ['0,88 8,72 20,60 36,61 36,61 21,56 9,65 6,81 13,96 25,96 35,82 39,60 39,60 37,82 42,97 52,98 62,88'],
  'à': ['0,88 8,72 20,60 36,61 36,61 21,56 9,65 6,81 13,96 25,96 35,82 39,60 39,60 37,82 42,97 52,98 62,88', '14,30 28,42'],
  x: ['0,66 9,58 18,68 27,88 36,98 48,88', '42,57 23,78 4,99'],
  i: ['0,88 11,74 18,58 18,58 16,82 21,97 30,98 40,88', dot(19, 36)],
  n: ['0,88 10,72 16,58 16,58 15,80 13,100 13,100 19,72 31,59 41,68 41,86 48,98 60,88'],
  c: ['0,88 10,70 23,58 36,63 36,63 22,56 9,66 6,82 14,97 28,98 42,88'],
};
/** 글자들을 한 획으로 잇고, 점·부호는 그 뒤에 찍어요 */
function cursive(text: string, x = 0): { strokes: P[][]; end: number } {
  const line: P[] = [], late: P[][] = [];
  for (const ch of text) {
    const [main, mark] = ABC[ch], p = pts(main, x);
    if (mark) late.push(pts(mark, x));
    line.push(...(line.length && p[0][0] === x ? p.slice(1) : p)); // 이은 자리의 같은 점은 한 번만
    x = line[line.length - 1][0];
  }
  return { strokes: [line, ...late], end: x };
}

const STEP = 3, REST = 26; // 선을 잘게 나누는 길이, 획 사이에 펜을 옮기는 시간(길이로 침)
type Seg = { a: P; b: P; at: number; over?: P[] };
/** 점들을 지나는 부드러운 선(Catmull-Rom)을 짧은 선분으로 나눠요. at = 펜이 그 선분 끝에 닿는 때 */
function ink(strokes: P[][], pen = 7.5) {
  const segs: Seg[] = [];
  let at = 0;
  for (const p of strokes) {
    const closed = p.length > 2 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 0.01; // 동그라미는 이은 자리도 둥글게
    let last = p[0];
    for (let i = 0; i < p.length - 1; i++) {
      const [p0, p1, p2, p3] = [p[i - 1] ?? (closed ? p[p.length - 2] : p[i]), p[i], p[i + 1], p[i + 2] ?? (closed ? p[1] : p[i + 1])];
      const n = Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / STEP);
      for (let k = 1; k <= n; k++) {
        const t = k / n, q = [0, 1].map((c) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t ** 3)) as P;
        at += Math.hypot(q[0] - last[0], q[1] - last[1]);
        segs.push({ a: last, b: q, at });
        last = q;
      }
    }
    at += REST;
  }
  // 한참 전에 그린 선 위를 지나는 구간을 찾아 그 첫 선분에 적어 둬요 (그림자용)
  let run: P[] | null = null;
  segs.forEach((s, i) => {
    const crosses = segs.slice(0, i).some((o) => s.at - o.at > 45 && Math.hypot(s.b[0] - o.b[0], s.b[1] - o.b[1]) < pen);
    if (!crosses) run = null;
    else if (run) run.push(s.b);
    else s.over = run = [s.a, s.b];
  });
  const xs = segs.flatMap((s) => [s.a[0], s.b[0]]), x0 = Math.min(...xs);
  return { segs, pen, x0, w: Math.max(...xs) - x0, len: at - REST };
}
const word = (g: [string[], number][]) => ink(g.flatMap(([gl, x]) => gl.map((s) => pts(s, x))), 6.5); // 획이 많은 글자는 펜을 얇게

const hola = cursive('hOLa', 26), xin = cursive('xin'), chao = cursive('chào', xin.end + 30);
const WORDS = [
  ink(cursive('hello').strokes),
  word([
    [[ring(20, 42, 15), '50,20 50,46 49,72', '50,45 63,44', '15,78 14,99 14,99 34,100 58,98'], 0],
    [['9,28 9,56 9,56 18,57 28,54', '32,34 49,33', '33,47 49,46', '50,18 50,42 49,66', ring(33, 88, 15)], 78],
    [['12,24 27,23', '2,40 20,39 37,38', ring(19, 68, 15), '51,18 51,60 50,105', '51,60 65,59'], 154],
    [['21,30 17,56 1,84', '17,54 24,70 34,82', '30,54 44,53', '44,26 44,60 43,95', '59,18 59,60 58,105'], 230],
    [[ring(34, 42, 17), '24,68 23,90', '45,68 45,90', '0,92 34,91 68,90'], 304],
  ]),
  word([
    [['10,32 28,32 47,34 47,34 38,43', '9,68 8,84 22,94 38,94 53,90'], 0],
    [['33,20 20,60 3,102 3,102 13,76 23,64 31,70 31,88 37,100 49,95 59,76'], 66],
    [['10,26 5,60 8,99 8,99 15,86', '29,40 42,41 56,38', '28,72 27,86 40,93 58,90'], 140],
    [['4,38 28,38 54,32', '28,18 22,48 13,78 13,78 28,64 46,63 55,78 45,95 20,101'], 208],
    [['10,26 5,60 8,99 8,99 15,86', '27,44 42,44 62,41', '46,22 47,58 46,86 37,98 26,92 29,82 44,83 62,97'], 276],
  ]),
  ink([pts(dot(8, 60)), pts('8,76 7,98 5,122'), ...hola.strokes, pts('22,14 20,44 17,76', hola.end), pts(dot(16, 98), hola.end)]),
  ink([...xin.strokes, ...chao.strokes]),
  ink(cursive('halo').strokes),
  word([
    [['26,18 16,42 2,62', '17,44 17,74 16,105', '42,18 36,38 26,52', '37,36 52,36 68,33 68,33 60,46', '51,37 51,70 50,98 50,98 41,91', '37,58 33,72 25,84', '60,58 70,78'], 0],
    [['20,18 14,42 7,66 7,66 20,80 36,96', '31,42 24,74 2,103', '0,48 20,45 40,42', '47,28 60,27 72,25 72,25 58,46', '58,46 62,72 58,99 58,99 48,93', '42,62 60,60 80,57'], 80],
  ]),
];

// 선을 따라 이어지는 색
const COLORS = [[38, 150, 160], [98, 186, 110], [240, 196, 52], [242, 142, 56], [226, 84, 74], [206, 104, 178], [118, 88, 210], [62, 112, 226], [88, 172, 236]];
const colorAt = (t: number) => {
  const k = Math.min(t, 0.9999) * (COLORS.length - 1), i = Math.floor(k);
  return `rgb(${COLORS[i].map((c, n) => Math.round(c + (COLORS[i + 1][n] - c) * (k - i))).join()})`;
};

const TOP = 4, TALL = 124; // 글씨 칸의 위쪽 y와 높이
function draw(cv: HTMLCanvasElement, { segs, pen, x0, w, len }: (typeof WORDS)[0], upto: number) {
  const dpr = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight, g = cv.getContext('2d');
  if (!g || !W) return;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const k = Math.min(H / TALL, (W * 0.52) / w);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, cv.width, cv.height);
  g.setTransform(k * dpr, 0, 0, k * dpr, ((W - w * k) / 2 - x0 * k) * dpr, ((H - TALL * k) / 2 - TOP * k) * dpr);
  g.lineJoin = 'round';
  const line = (p: P[], width: number, color: string) => {
    g.lineWidth = width; g.strokeStyle = color;
    g.beginPath(); p.forEach((q) => g.lineTo(...q)); g.stroke();
  };
  for (const { a, b, at, over } of segs) {
    if (at > upto) break;
    if (over) { // 먼저 그린 선 위에만 옅은 그림자
      g.globalCompositeOperation = 'source-atop'; g.lineCap = 'butt';
      for (const wide of [1.25, 1.5, 1.8]) line(over, pen * wide, 'rgba(30,30,70,.06)');
      g.globalCompositeOperation = 'source-over';
    }
    g.lineCap = 'round';
    line([a, b], pen, colorAt(at / len));
  }
}

const HOLD = 1500, BLANK = 350; // 다 쓴 뒤 보여 주는 시간, 다 지운 뒤 쉬는 시간(ms)
const ease = (t: number) => t * t * (3 - 2 * t);

/** 첫 화면 위쪽 장식: 인사말이 손글씨로 써졌다가 거꾸로 지워지고 다음 언어로 넘어가요. 움직임 줄이기 설정이면 hello로 가만히 있어요 */
export function Hello() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const ro = new ResizeObserver(() => draw(cv, WORDS[0], Infinity));
      ro.observe(cv);
      return () => ro.disconnect();
    }
    let i = 0, from = 0, raf = 0;
    const tick = (now: number) => {
      from ||= now;
      const word = WORDS[i], write = 700 + word.len * 1.5, wipe = write * 0.4, t = now - from;
      const p = t < write ? ease(t / write) : t < write + HOLD ? 1 : 1 - ease(Math.min(1, (t - write - HOLD) / wipe));
      draw(cv, word, p > 0 ? p * word.len + 0.01 : -1);
      if (t > write + HOLD + wipe + BLANK) { i = (i + 1) % WORDS.length; from = now; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="ob-hello" aria-hidden="true" />;
}
