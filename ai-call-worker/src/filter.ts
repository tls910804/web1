// 그룹방 거르기: 욕설(7개 언어의 흔한 말)과 연락처(전화번호·이메일·링크·메신저 아이디). 돈 드는 외부 검사 없이 규칙으로만 봐요.
// shortcut: 돌려 쓴 말은 다 못 잡아요. 놓친 말은 신고로 받고, 자주 보이면 여기에 더해요
export type Bad = 'swear' | 'contact';

// 낱말로 끊어 쓰는 언어: 낱말 전체가 맞을 때만 (앞뒤에 글자가 붙으면 다른 말이에요)
const word = (s: string) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${s})(?![\\p{L}\\p{N}])`, 'iu');
const WORDS = word([
  // en
  'f[u*]+c+k+\\w*', 'f[u*]k(?:ing|er|ed)?', 'mother\\s?f[u*]ck\\w*', '(?:bull)?sh[i*]t+(?:ty|s|head)?', 'b[i*]tch(?:es|y)?', 'ass\\s?holes?', 'c[u*]nts?', 'dick\\s?heads?', 'pussy', 'n[i*]gg(?:er|a)s?', 'fag(?:got)?s?', 'sluts?', 'whores?', 'bastards?', 'retard(?:ed|s)?', 'kys', 'kill yourself', '(?:send )?nudes', 'porn(?:o|hub)?', 'blow\\s?jobs?',
  // es
  'put[oa]s?', 'hij[oa]s? de puta', 'mierda', 'joder', 'gilipollas', 'pendej[oa]s?', 'cabr[oó]n(?:es|a|as)?', 'coño', 'maric(?:a|as|ón|on|ones)', 'follar(?:te)?', 'ching(?:a|ar|ada|ado|ate|uen)(?: (?:tu|a tu) madre)?', 'verga',
  // id
  'anjing (?:lu|lo|loe|kau|kamu)', 'dasar (?:anjing|babi)', 'bangsat', 'kontol', 'memek', 'ng?entot', 'jancok|jancuk', 'bajingan', 'goblok', 'tolol', 'brengsek', 'lonte', 'pelacur',
  // vi
  'địt(?: mẹ| con mẹ)?', 'đụ(?: má| mẹ)?', 'đ[mcM]', 'đcm', 'đmm', 'vcl', 'lồn', 'cặc', 'buồi', 'đéo', 'đĩ', 'con đĩ', 'đồ chó', 'óc chó', 'mẹ mày',
].join('|'));
// 붙여 쓰는 언어: 평범한 낱말 속에 들어가는 말(다시 발표, 새끼손가락, 씹다, サブスク, 我妈的…)은 빼요
const GLUED = new RegExp([
  '씨이*발', '씨바(?![가-힣])', '(?<![가-힣])(?:아|야|이|와)?시발(?!점|역|택시|차)', 'ㅅㅂ', 'ㅆㅂ', '씹(?:새|년|놈|할|팔)', '좆', '존나', '병신', 'ㅂㅅ', '지랄', 'ㅈㄹ', '개새끼', '[이저그]\\s?새끼(?!손|발|고양|강아)', '미친\\s?(?:새끼|놈|년)', '썅', '창녀', '느금마', '[니네]\\s?[애에]미', '김치녀', '한남충', '섹스', '야동',
  '死ね(?![ばなる])', 'くたばれ', '殺すぞ', '(?:クソ|くそ)(?:野郎|ガキ|女|男|が)', 'キチガイ', 'きちがい', '(?<!が)(?:まんこ|マンコ)', 'ちんこ', 'チンコ', 'ちんぽ', 'チンポ', 'セックス', 'ヤリマン', 'レイプ', '援交',
  '操你(?:妈|媽|娘|大爷|全家)', '[草艹]你(?:妈|媽)', '肏', '[傻煞沙][逼屄笔比]', '傻[bB]', '(?:真|去)他[妈媽]', '他[妈媽]的(?=$|[\\s!！。，,.…?？])', '婊子', '妓女', '贱[人货]', '王八蛋', '鸡巴', '干你娘', '日你[妈媽]', '去死(?!海)', '强奸', '做爱', '约炮', '裸聊',
].join('|'), 'u');
const PINYIN = word('cnm|nmsl|tmd|wcnm');

const MONEY = '원|won|krw|円|yen|jpy|元|块|rmb|cny|₫|đồng|dong|vnd|rupiah|rp|idr|dollars?|usd|euros?|eur|pesos?|€|\\$|¥|₩|km|m|kg|g|명|people|人';
/** 숫자 덩어리가 전화번호 같은지. 날짜·시각·가격·연도·세기(1 2 3)는 아니에요 */
function phone(text: string) {
  const s = text
    .replace(/\d{4}\s?[-./년年]\s?\d{1,2}\s?[-./월月]\s?\d{1,2}/g, ' _ ').replace(/(?<!\d)\d{1,2}[-./]\d{1,2}[-./](?:19|20)\d{2}(?!\d)/g, ' _ ') // 날짜
    .replace(/\d{1,2}:\d{2}(?::\d{2})?/g, ' _ ') // 시각
    .replace(/\d{1,3}(?:[,.]\d{3})+(?![\d-])/g, ' _ ') // 1,000,000 · 1.000.000
    .replace(new RegExp(`(?:rp|₩|\\$|¥|€|₫)\\s?\\d+|(?<![\\d-])\\d+\\s?(?:${MONEY})(?![a-z0-9])`, 'giu'), ' _ ');
  for (const [run] of s.matchAll(/[+(]?\d(?:[\s().·~-]*\d)+/g)) {
    const parts = run.match(/\d+/g)!, n = parts.join('').length;
    if (parts.length > 1 && (parts.every((p) => /^(19|20)\d\d$/.test(p)) || parts.every((p) => /0$/.test(p) && !/^0/.test(p)) || /^1\D+2\D+3/.test(run))) continue;
    if (n >= 9 || (n >= 8 && /^\(?[+0]/.test(run)) || /(?<!\d)\d{3,4}[-.]\d{4}(?!\d)/.test(run)) return true;
  }
  return /공\s*일\s*공/.test(text) || /(?<!一\s*)[〇零一二三四五六七八九幺]{8,}/u.test(text.replace(/一二三四五六七八九/g, ''));
}
const LINK = new RegExp([
  'https?:', 'www\\.', '\\b(?:t|wa|line|m)\\.me\\b', 'youtu\\.be',
  '[a-z0-9-]{2,}\\.(?:com|net|org|io|kr|jp|cn|vn|gg|ly|app|link|xyz|site|online|shop|info)(?![a-z])', // .me·.id·.es는 띄어쓰기를 빠뜨린 말과 헷갈려서 뒤에 /가 있을 때만
  '[a-z0-9-]{2,}\\.(?:me|id|es|co|tv|to|cc|in|us)\\/',
].join('|'), 'i');
const EMAIL = /[\w.+-]+\s?(?:@|\(at\)|\[at\]|골뱅이)\s?[\w-]+\s?(?:\.|\(dot\)|점)\s?[a-z]{2,}|@\s?(?:gmail|naver|daum|hanmail|kakao|yahoo|hotmail|outlook|icloud|qq|163)\b/i;
const APP = '(?:kakao(?:\\s?talk)?|카카오톡|카톡|텔레그램|텔레|telegram|whats\\s?app|we\\s?chat|위챗|微信|weixin|薇信|qq|instagram|insta|ig|인스타(?:그램)?|インスタ|カカオ(?:トーク)?|snap(?:chat)?|discord|디스코드|zalo|라인|ライン|line)';
const MARK = '[a-z][a-z0-9_.]*[0-9_][a-z0-9_.]*'; // 숫자나 밑줄이 섞인 아이디 (평범한 낱말과 구별돼요)
const ID = new RegExp([
  `(?<![a-z])${APP}\\s?(?:id|아이디|号|號|账号|帳號|アイディー)(?![a-z])[^a-z0-9]{0,8}(?:(?:is|es|adalah|là)\\s)?@?[a-z0-9_.]{4,}`, // 카톡 아이디 mango
  `(?<![a-z])${APP}[은는이가]?(?:\\s?(?:is|es|adalah|là)\\s|[\\s:：=@-]{1,3}|(?=[a-z]))@?(?:(?=[a-z0-9_.]{5})${MARK}|\\d{6,})`, // insta: mango_12
  `(?<![\\w.])@(?=[a-z0-9_.]{4})${MARK}`, // @mango_12 (@Mango처럼 별명을 부르는 건 괜찮아요)
].join('|'), 'i');

/** 막아야 할 말이면 이유, 괜찮으면 '' */
export function bad(raw: string): Bad | '' {
  const t = raw.normalize('NFKC').replace(/[\u200b-\u200f\u2060\ufeff]/g, ''); // 전각 숫자·보이지 않는 글자로 숨긴 것. ㅅㅂ 같은 낱자는 모양이 바뀌어서 원문도 봐요
  const joined = t.replace(/(?<=(?<![\p{L}\p{N}])[\p{L}])[\s.\-_*]+(?=[\p{L}](?![\p{L}\p{N}]))/gu, ''); // f.u.c.k → fuck
  if ([t, joined, raw].some((x) => WORDS.test(x) || PINYIN.test(x) || GLUED.test(x))) return 'swear';
  return EMAIL.test(t) || LINK.test(t) || ID.test(t) || phone(t) ? 'contact' : '';
}
