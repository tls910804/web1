/// <reference types="vite/client" />
/** 언어별 문장 파일 (vite.config.ts가 만들어요) */
declare module 'virtual:cards/*' {
  const pack: import('./lib/cards').Pack;
  export default pack;
}
