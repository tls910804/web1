/** 전체 화면과 단어장 카드의 색 그림 (36×36) */
const ART = {
  vocab: '<rect x="11" y="4" width="21" height="24" rx="6" fill="#f5a623"/><rect x="4" y="8" width="22" height="24" rx="6" fill="#ffd43b"/><path d="M10 17h10M10 23h6" stroke="#8a5a00" stroke-width="2.6" stroke-linecap="round"/>',
  mark: '<path d="M9 4h18a3 3 0 0 1 3 3v23.5a1.6 1.6 0 0 1-2.5 1.3L18 25.500l-9.500 6.300A1.600 1.600 0 0 1 6 30.500V7a3 3 0 0 1 3-3z" fill="#0084fe"/>',
  tr: '<circle cx="18" cy="18" r="15" fill="#8b5cf6"/><path d="M11 15h13l-3.500-3.500M25 21H12l3.500 3.500" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  para: '<rect x="5" y="4" width="26" height="28" rx="7" fill="#14b8a6"/><path d="M12 12h12M12 18h12M12 24h7" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  test: '<circle cx="18" cy="18" r="15" fill="#22b45e"/><path d="M11.500 18.500l4.500 4.500 8.500-9.500" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  log: '<path d="M19 3c1.500 6 9.500 9 9.500 18.500a10.500 10.500 0 0 1-21 0c0-5.500 3.700-7.500 4-13 2.700 1.600 4.300 4 4.600 6.500C18 12 19.500 8 19 3z" fill="#ff7a1a"/><path d="M18 20c1 2.500 4 3.600 4 7a4.200 4.200 0 0 1-8.400 0c0-3.200 3.600-4 4.400-7z" fill="#ffd43b"/>',
  wrong: '<rect x="5" y="4" width="26" height="28" rx="7" fill="#f43f7a"/><path d="M13.500 13.500l9 9M22.500 13.500l-9 9" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  add: '<circle cx="18" cy="18" r="15" fill="#4b5563"/><path d="M18 11.500v13M11.500 18h13" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  talk: '<path d="M9 6h18a5 5 0 0 1 5 5v9a5 5 0 0 1-5 5H17l-6.500 5.500V25H9a5 5 0 0 1-5-5v-9a5 5 0 0 1 5-5z" fill="#0084fe"/><circle cx="12" cy="15.500" r="1.900" fill="#fff"/><circle cx="18" cy="15.500" r="1.900" fill="#fff"/><circle cx="24" cy="15.500" r="1.900" fill="#fff"/>',
  work: '<path d="M13 10V8a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v2" stroke="#b45309" stroke-width="2.600"/><rect x="4" y="10" width="28" height="21" rx="6" fill="#f59e42"/><path d="M4 19h28" stroke="#b45309" stroke-width="2.400"/><rect x="15" y="17" width="6" height="5" rx="1.500" fill="#fff"/>',
  school: '<path d="M9 17v8c0 2.500 18 2.500 18 0v-8z" fill="#0f766e"/><path d="M18 6l16 8-16 8L2 14z" fill="#14b8a6"/><path d="M31 16v8" stroke="#0f766e" stroke-width="2.400" stroke-linecap="round"/>',
  mix: '<rect x="4" y="4" width="28" height="28" rx="9" fill="#8b5cf6"/><path d="M10 13h3.500l8 10H26M10 23h3.500l8-10H26" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  seed: '<circle cx="18" cy="18" r="15" fill="#22b45e"/><path d="M18 27v-9M18 18c0-4-2.500-6-6.500-6 0 4 2.500 6 6.500 6zM18 16.500c0-3.500 2.300-5.500 6-5.500 0 3.500-2.300 5.500-6 5.500z" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
} as const;

export type ArtName = keyof typeof ART;
// 코드 안에 고정된 svg라 그대로 넣어도 안전해요
export const Art = ({ name }: { name: ArtName }) => <svg className="art" viewBox="0 0 36 36" fill="none" aria-hidden dangerouslySetInnerHTML={{ __html: ART[name] }} />;
