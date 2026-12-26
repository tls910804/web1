// node tools/marketcap/test_pages.mjs <만든 폴더(…/marketcap)> — 깨진 링크, 빈칸, 겹치는 제목, 서로 안 맞는 언어 연결, 환율 계산
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
const dir = path.resolve(process.argv[2]), SITE = 'https://langshorts.com/marketcap/';
const files = fs.readdirSync(dir, { recursive: true }).filter(f => f.endsWith('index.html') && f.includes(path.sep));
const pages = new Map(files.map(f => [f.slice(0, -10), fs.readFileSync(path.join(dir, f), 'utf8')])), bad = [], titles = new Map(), alts = new Map();
for (const [p, h] of pages) {
  const say = m => bad.push(`${p}: ${m}`), text = h.replace(/<(script|style)[\s\S]*?<\/\1>/g, '');
  const junk = /undefined|NaN|\{\d\}|\[object|∞|\(으\)|>null</.exec(text); if (junk) say(junk[0]);
  if (!h.includes(`rel="canonical" href="${SITE}${p}"`)) say('canonical');
  const t = p.slice(0, 2) + /<title>([^<]*)/.exec(h)[1]; if (titles.has(t)) say('같은 제목: ' + titles.get(t)); titles.set(t, p);
  alts.set(p, new Map([...h.matchAll(/hreflang="(\w\w)" href="https:\/\/langshorts\.com\/marketcap\/([^"]*)"/g)].map(m => [m[1], m[2]])));
  for (const m of h.matchAll(/<a [^>]*href="(\.\.?\/[^"?#]*|[a-z][\w-]*\/[^":?#]*)"/g)) { const to = path.join(p, m[1]).replace(/^\.\/?/, ''); if (to && !pages.has(to)) say('깨진 링크 ' + m[1]); }
  for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(m[1]);
}
for (const [p, a] of alts) { if (a.get(p.slice(0, 2)) !== p) bad.push(p + ': 자기 언어 연결'); for (const to of a.values()) if (!alts.get(to) || ![...alts.get(to).values()].includes(p)) bad.push(`${p}: 언어 연결 ${to}`); }
const map = new Set([...fs.readFileSync(path.join(dir, 'sitemap.xml'), 'utf8').matchAll(/<loc>[^<]*\/marketcap\/([^<]*)/g)].map(m => m[1])); map.delete('');
for (const p of pages.keys()) if (!map.has(p)) bad.push(p + ': 사이트맵에 없음');
assert.equal(map.size, pages.size);
assert(!bad.length, bad.length + '개\n' + bad.slice(0, 25).join('\n'));
console.log(`${pages.size} pages ok`);
