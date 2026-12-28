import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import calls from './src/data/calls.json';
import cards from './src/data/cards.json';
import gloss from './src/data/gloss.json';
import stories from './src/data/stories.json';
import videos from './src/data/videos.json';

// 언어 하나의 문장·단어 뜻만 담은 파일(virtual:cards/en 등). 앱은 쓰는 언어만 받아요 (src/lib/cards.ts).
// 아직 '내 언어'로 고를 수 없는 프랑스어·독일어 뜻은 빼서 가볍게 해요. gloss는 순서가 정해져 있어 자리만 비워요 (text.ts의 GLOSS_ORDER).
const HID = ['fr', 'de'], HID_AT = [6, 7];
const trim = (o?: Record<string, string>) => o && Object.fromEntries(Object.entries(o).filter(([k]) => !HID.includes(k)));
function pack(lang: string) {
  const at: number[] = [], list: object[] = [], words: Record<string, string[]> = {};
  (cards as { id: string; lang: string; tr: Record<string, string>; mean: Record<string, string>; trKey?: Record<string, string> }[]).forEach((c, i) => {
    if (c.lang !== lang) return;
    at.push(i);
    list.push({ ...c, tr: trim(c.tr), mean: trim(c.mean), trKey: trim(c.trKey) });
    const g = (gloss as Record<string, string[]>)[c.id];
    if (g) words[c.id] = g.map((x) => x.split('|').map((p, k) => (HID_AT.includes(k) ? '' : p)).join('|'));
  });
  if (!list.length) throw new Error(`cards.json에 ${lang} 문장이 없어요`);
  return { at, cards: list, gloss: words };
}

// GitHub Pages 하위 경로(/web1/shorts-react/)에서도 동작하도록 상대 경로로 빌드한다.
export default defineConfig({
  base: './',
  build: { copyPublicDir: !process.env.IOS_APP }, // 아이폰 앱에는 음성(940MB)을 빼고 필요한 파일만 넣어요 (npm run build:ios)
  // shadcn 부품끼리 부르는 주소
  resolve: { alias: { '@': '/src' } },
  plugins: [react(), tailwindcss(), {
    name: 'cards-by-lang',
    resolveId: (id) => (id.startsWith('virtual:cards/') ? `\0${id}` : undefined),
    load: (id) => (id.startsWith('\0virtual:cards/') ? `export default JSON.parse(${JSON.stringify(JSON.stringify(pack(id.split('/')[1])))})` : undefined),
  }, {
    name: 'content-json', // 모든 내용을 하나로 묶은 파일. 문장 모아보기(sentences.html)가 읽어요
    generateBundle() {
      if (process.env.IOS_APP) return; // 모아보기 페이지는 앱에 없어요
      const c = { cards, gloss, stories, videos, calls };
      this.emitFile({ type: 'asset', fileName: 'content.json', source: JSON.stringify(c) });
    },
  }],
});
