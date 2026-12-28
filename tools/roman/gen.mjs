// 일본어·중국어 카드의 로마자 발음을 미리 만들어 둬요 (한자 읽기 사전이 커서 앱에는 안 넣어요).
// 쓰는 법: 빈 폴더에서 `npm i pinyin-pro@3 kuromoji@0.1` 한 뒤
//   node tools/roman/gen.mjs <그 폴더/node_modules> shorts-react/src/data
// 결과: roman_ja.json, roman_zh.json = { 카드 id: [단어 조각마다 발음] }
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [mods, dataDir] = process.argv.slice(2);
const req = createRequire(join(mods, 'x.js'));
const { pinyin } = req('pinyin-pro');
const kuromoji = req('kuromoji');
const cards = JSON.parse(readFileSync(join(dataDir, 'cards.json'), 'utf8'));

// --- 중국어: 문장 전체로 읽기를 정한 뒤(多音字) 단어 조각에 나눠 담아요
const zh = {};
for (const c of cards.filter((x) => x.lang === 'zh')) {
  const all = pinyin(c.words.join(''), { type: 'all' });
  let k = 0;
  zh[c.id] = c.words.map((w) => {
    const out = [];
    for (const ch of [...w]) {
      const p = all[k++];
      if (p?.isZh) out.push(p.pinyin);
      else if (/[\p{L}\p{N}]/u.test(ch)) out.push(ch);
    }
    return out.join(' ');
  });
}
writeFileSync(join(dataDir, 'roman_zh.json'), JSON.stringify(zh));

// --- 일본어: 가타카나 읽기 → 헵번식 로마자, 박자마다 · , 낱말 사이 띄어쓰기
const BASE = {
  ア: 'a', イ: 'i', ウ: 'u', エ: 'e', オ: 'o', カ: 'ka', キ: 'ki', ク: 'ku', ケ: 'ke', コ: 'ko', ガ: 'ga', ギ: 'gi', グ: 'gu', ゲ: 'ge', ゴ: 'go',
  サ: 'sa', シ: 'shi', ス: 'su', セ: 'se', ソ: 'so', ザ: 'za', ジ: 'ji', ズ: 'zu', ゼ: 'ze', ゾ: 'zo', タ: 'ta', チ: 'chi', ツ: 'tsu', テ: 'te', ト: 'to',
  ダ: 'da', ヂ: 'ji', ヅ: 'zu', デ: 'de', ド: 'do', ナ: 'na', ニ: 'ni', ヌ: 'nu', ネ: 'ne', ノ: 'no', ハ: 'ha', ヒ: 'hi', フ: 'fu', ヘ: 'he', ホ: 'ho',
  バ: 'ba', ビ: 'bi', ブ: 'bu', ベ: 'be', ボ: 'bo', パ: 'pa', ピ: 'pi', プ: 'pu', ペ: 'pe', ポ: 'po', マ: 'ma', ミ: 'mi', ム: 'mu', メ: 'me', モ: 'mo',
  ヤ: 'ya', ユ: 'yu', ヨ: 'yo', ラ: 'ra', リ: 'ri', ル: 'ru', レ: 're', ロ: 'ro', ワ: 'wa', ヲ: 'o', ヴ: 'vu',
};
const LONG = { a: 'ā', i: 'ī', u: 'ū', e: 'ē', o: 'ō' };
const SMALL = { ャ: 'a', ュ: 'u', ョ: 'o', ァ: 'a', ィ: 'i', ゥ: 'u', ェ: 'e', ォ: 'o' };
const toKata = (s) => s.replace(/[ぁ-ゖ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x60));
// st.gem: 앞 낱말 끝의 ッ을 다음 낱말 첫소리에 이어 줘요 (降っ+て → fut·te)
function kanaSyl(kata, st, verb) {
  const syl = [];
  let gem = st.gem; st.gem = false; st.tail = '';
  const chars = [...kata];
  chars.forEach((ch, i) => {
    if (ch === 'ッ') { gem = true; return; }
    if (ch === 'ン') { if (syl.length) syl[syl.length - 1] += 'n'; else syl.push('n'); return; }
    if (ch === 'ー') { const l = syl[syl.length - 1]; if (l && /[aiueo]$/.test(l)) syl[syl.length - 1] = l.slice(0, -1) + LONG[l.slice(-1)]; return; }
    if (SMALL[ch] && syl.length) { // キャ → kya, シャ → sha, ティ → ti
      const p = syl[syl.length - 1];
      const head = 'ャュョ'.includes(ch) ? (/(sh|ch|j)i$/.test(p) ? p.slice(0, -1) : p.slice(0, -1) + 'y') : p.slice(0, -1);
      syl[syl.length - 1] = head + SMALL[ch];
      return;
    }
    let r = BASE[ch];
    if (!r) { if (/[\p{L}\p{N}]/u.test(ch)) syl.push(ch); return; }
    if (gem) { const c0 = r.startsWith('ch') ? 't' : r[0]; if (syl.length) syl[syl.length - 1] += c0; else if (st.carry) st.tail = c0; else r = c0 + r; gem = false; }
    // 장음은 앞 박자에 붙여 길게: kyo·u → kyō, shu·u → shū (동사 끝의 う는 그대로: 思う)
    const last = syl[syl.length - 1];
    if (r === 'u' && /[ou]$/.test(last ?? '') && !(verb && i === chars.length - 1)) { syl[syl.length - 1] = last.slice(0, -1) + LONG[last.slice(-1)]; return; }
    if (r === 'o' && /o$/.test(last ?? '')) { syl[syl.length - 1] = last.slice(0, -1) + 'ō'; return; }
    syl.push(r);
  });
  st.gem = gem;
  return syl.join('·');
}
const FIX = { 試: 'シ' }; // 사전에 읽기가 없는 글자 (試着)
const PART = { は: 'wa', へ: 'e', を: 'o' };
const GREET = { こんにちは: 'kon·ni·chi·wa', こんばんは: 'kon·ban·wa' }; // 사전이 한 낱말로 봐서 끝의 は를 ha로 읽어요
const CONTENT_POS = ['名詞', '動詞', '形容詞', '副詞', '連体詞', '接続詞', '感動詞', '接頭詞', 'フィラー'];
const tokenizer = await new Promise((ok, no) => kuromoji.builder({ dicPath: join(mods, 'kuromoji/dict') }).build((e, t) => (e ? no(e) : ok(t))));
const ja = {};
for (const c of cards.filter((x) => x.lang === 'ja')) {
  ja[c.id] = c.words.map((w) => {
    const greet = GREET[w.replace(/[。、！？]/g, '')];
    if (greet) return greet;
    let out = '';
    let prev = null;
    const st = { gem: false, tail: '', carry: false };
    for (const t of tokenizer.tokenize(w)) {
      if (t.pos === '記号') { prev = t; continue; }
      const read = t.pos === '助詞' && PART[t.surface_form] ? PART[t.surface_form] : (st.carry = !!out, kanaSyl(toKata(FIX[t.surface_form] || t.reading || t.surface_form), st, t.pos === '動詞'));
      if (!read) continue;
      out += st.tail; // 앞 낱말 끝 ッ: 降っ+て → fut·te
      const newWord = (CONTENT_POS.includes(t.pos) && !['接尾', '非自立'].includes(t.pos_detail_1)) || (t.pos === '助詞' && t.pos_detail_1 !== '接続助詞');
      const sep = !out ? '' : prev?.pos === '接頭詞' ? '·' : newWord ? ' ' : '·';
      out += sep + read;
      prev = t;
    }
    return out;
  });
}
writeFileSync(join(dataDir, 'roman_ja.json'), JSON.stringify(ja));
console.log('zh', Object.keys(zh).length, 'ja', Object.keys(ja).length);
