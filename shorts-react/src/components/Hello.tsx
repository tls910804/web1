import { useEffect, useState, type CSSProperties } from 'react';

// 글꼴(src/assets/hello-*.woff2)에는 여기 있는 글자만 들어 있어요. 인사말을 바꾸면 글꼴도 다시 받아야 해요
// 손으로 쓰는 버전은 git c1f6c165에 있어요
const WORDS: [text: string, lang: string, color: string, emoji: string][] = [
  ['Hello', 'en', '#e5484d', '👋'],
  ['안녕하세요', 'ko', '#3b62e3', '😊'],
  ['こんにちは', 'ja', '#1f8f52', '🙇'],
  ['¡Hola!', 'es', '#d45a08', '💃'],
  ['Xin chào', 'vi', '#8a4fd8', '🌼'],
  ['Halo', 'id', '#0a8596', '🌴'],
  ['你好', 'zh', '#d6409f', '🐼'],
];

/** 첫 화면 위쪽 장식: 인사말이 한 글자씩 쳐지고 이모지가 톡 나온 뒤 지워지고 다음 언어로 넘어가요. 움직임 줄이기 설정이면 Hello로 가만히 있어요 */
export function Hello() {
  const [still] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [{ i, n, del }, set] = useState({ i: 0, n: still ? WORDS[0][0].length : 0, del: false });
  const [text, lang, color, emoji] = WORDS[i];
  const full = n === text.length;
  useEffect(() => {
    if (still) return;
    // 다 치면 1.5초 보여 주고, 다 지우면 0.4초 쉬어요. 치는 속도는 사람처럼 조금씩 달라요
    const wait = del ? (n ? 60 : 400) : full ? 1500 : n ? 110 + Math.random() * 90 : 350;
    const t = setTimeout(() => set(
      del ? (n ? { i, n: n - 1, del } : { i: (i + 1) % WORDS.length, n: 0, del: false })
        : full ? { i, n: n - 1, del: true } : { i, n: n + 1, del },
    ), wait);
    return () => clearTimeout(t);
  }, [still, i, n, del, full]);
  return (
    <div className="ob-hello" aria-hidden="true" lang={lang} style={{ '--c': color } as CSSProperties}>
      {text.slice(0, n)}{full && <span>{emoji}</span>}<i className={full || !n ? 'idle' : ''} />
    </div>
  );
}
