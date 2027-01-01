// 검색 사이트(네이버·빙 등)에 바뀐 페이지 주소를 알려요. 한 곳에 보내면 IndexNow 참여 사이트끼리 나눠 가져요 (구글은 미참여)
//   node tools/marketcap/indexnow.mjs <사이트 폴더> [all] [--dry]
// 매일 전부 보내지 말라는 IndexNow 안내에 따라 평소엔 순위 페이지만. all은 페이지 내용을 크게 바꿨을 때만 쓰기
import fs from 'node:fs';
import path from 'node:path';

const [dir, ...opt] = process.argv.slice(2);
// 열쇠 파일은 비밀이 아니에요. 사이트 주인 확인용으로 누구나 볼 수 있게 올려 둬요
const key = fs.readdirSync(dir).find(f => /^[0-9a-f]{32}\.txt$/.test(f))?.slice(0, 32);
if (!key) throw new Error('IndexNow key file missing');
const all = [...fs.readFileSync(path.join(dir, 'marketcap/sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)/g)].map(m => m[1]);
const ranking = u => /\/marketcap\/([a-z]{2}\/((country|sector|theme)\/[^/]+\/|crypto\/|etf\/|commodity\/([^/]+\/)?|vs\/|fx\/([a-z]{3}\/)?)?)?$/.test(u);
const urlList = opt.includes('all') ? all : all.filter(ranking);
if (!urlList.length || urlList.length > 10000) throw new Error(`bad url count ${urlList.length}`);
console.log(`${urlList.length} of ${all.length} urls`);
if (!opt.includes('--dry')) {
  const r = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: 'langshorts.com', key, keyLocation: `https://langshorts.com/${key}.txt`, urlList }),
  });
  console.log(`IndexNow ${r.status}`);
  if (!r.ok) throw new Error(await r.text());
}
