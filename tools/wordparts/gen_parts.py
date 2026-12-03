"""여러 단어 덩어리(예: a table for two.)를 단어로 나눠 단어마다 뜻을 만들어요. 단어 시트의 회색 칩에 써요.
결과는 out_<내 언어>.json에만 저장하고, --apply 로 앱 데이터(src/data/wordParts_<내 언어>.json)에 넣어요.

실행:  python3 tools/wordparts/gen_parts.py all        (키를 물어봐요. 다시 실행하면 안 된 것만 이어서)
       python3 tools/wordparts/gen_parts.py --apply
       python3 tools/wordparts/gen_parts.py --test
키 오류·한도 초과(4xx)는 바로 멈추고, 그 밖의 실패는 그 묶음만 건너뛰어요(다음 실행 때 다시).
"""
import getpass, json, os, re, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'translate'))
import compare as m  # 요청·응답 해석·모델 찾기 재사용
import fill  # retry·save 재사용

HERE = os.path.dirname(os.path.abspath(__file__))
NATIVE = os.environ.get('PARTS_NATIVE', 'ko')
NAMES = {'ko': 'Korean', 'en': 'English', 'ja': 'Japanese', 'zh': 'Simplified Chinese', 'es': 'Spanish', 'id': 'Indonesian'}
OUT = os.path.join(HERE, f'out_{NATIVE}.json')
APP = os.path.join(m.DATA, f'wordParts_{NATIVE}.json')  # 내 언어별 파일 (앱은 그 언어 것만 받아요)
LANGS = [l for l in ['en', 'ko', 'ja', 'zh', 'es', 'id'] if l != NATIVE]
CJK = ('ja', 'zh')
BATCH = int(os.environ.get('BATCH', '40'))  # 답이 끊기는 묶음은 작게 다시 (BATCH=10)
MAX_COST = float(os.environ.get('MAX_COST', '8'))
PUNCT = re.compile(r'[\s\.,!?。、！？，…「」"\'·:;()（）~\-]')

PROMPT = """Split each chunk of a sentence into its words and give a short NAME meaning for each word, as used in this sentence.
Each item has: the language, the whole sentence, its NAME translation, and "chunk" (a piece of the sentence).
Rules:
- Space-separated languages: one part per space-separated word, in order, copied exactly (keep punctuation attached).
- Japanese/Chinese: split into natural word units a learner would look up (e.g. お願い / します, 洗手 / 间 is wrong: 洗手间 is one word).
  Keep particles/endings with a short meaning (e.g. ですか → です "~입니다" / か "~까?" style).
- If the chunk is really one word, return a single part.
- Meanings: dictionary-style, very short (1-4 words), in NAME, fitting this sentence. Never use "|".
Return ONLY a JSON array, one object per item, same order: {"k": item key, "parts": [{"w": word, "m": meaning}, ...]}

Items:
""".replace('NAME', NAMES[NATIVE])
_S = {'type': 'STRING'}
SCHEMA = {'type': 'ARRAY', 'items': {'type': 'OBJECT', 'required': ['k', 'parts'], 'properties': {
    'k': _S, 'parts': {'type': 'ARRAY', 'items': {'type': 'OBJECT', 'required': ['w', 'm'], 'properties': {'w': _S, 'm': _S}}}}}}


def needs(lang, w):
    """여러 단어로 된 덩어리만 (띄어 쓰는 언어는 공백, 일본어·중국어는 3글자 이상)"""
    return len(PUNCT.sub('', w)) >= 3 if lang in CJK else ' ' in w.strip()


def items(cards):
    out = []
    for c in cards:
        if c['lang'] not in LANGS:
            continue
        sent = ('' if c['lang'] in CJK else ' ').join(c['words'])
        for i, w in enumerate(c['words']):
            if needs(c['lang'], w):
                out.append({'k': f"{c['id']}|{i}", 'lang': c['lang'], 'sentence': sent,
                            'meaning': c.get('tr', {}).get(NATIVE, ''), 'chunk': w})
    return out


def good(item, x):
    """나눈 단어를 붙이면 원래 덩어리와 같아야 해요 (공백·문장부호는 무시)"""
    if not (isinstance(x, dict) and x.get('k') == item['k'] and isinstance(x.get('parts'), list) and x['parts']):
        return False
    if not all(isinstance(p, dict) and isinstance(p.get('w'), str) and isinstance(p.get('m'), str) and p['w'].strip()
               and p['m'].strip() and '|' not in p['m'] for p in x['parts']):
        return False
    return PUNCT.sub('', ''.join(p['w'] for p in x['parts'])) == PUNCT.sub('', item['chunk'])


def apply():
    done = json.load(open(OUT))
    app = {}
    for k, parts in done.items():
        parts = [p for p in parts if PUNCT.sub('', p['w'])]  # 문장부호만 있는 칩은 빼요
        if len(parts) < 2:  # 한 단어면 칩을 보여 줄 필요가 없어요
            continue
        cid, wi = k.split('|')
        app.setdefault(cid, {})[wi] = [[p['w'], p['m']] for p in parts]
    fill.save(APP, json.dumps(app, ensure_ascii=False, separators=(',', ':')))
    print(f'카드 {len(app)}장, 덩어리 {sum(len(v) for v in app.values())}개를 앱에 넣었어요.')


def test():
    assert needs('en', 'a table for two.') and not needs('en', 'like') and needs('ja', 'お願いします。') and not needs('zh', '好。')
    it = {'k': 'en1|2', 'chunk': 'a table for two.'}
    ok = {'k': 'en1|2', 'parts': [{'w': 'a', 'm': '하나의'}, {'w': 'table', 'm': '테이블'}, {'w': 'for', 'm': '~을 위한'}, {'w': 'two.', 'm': '두 명'}]}
    assert good(it, ok) and not good(it, {**ok, 'parts': ok['parts'][:3]}) and not good(it, {**ok, 'k': 'x'})
    assert not good(it, {**ok, 'parts': [{'w': 'a', 'm': 'a|b'}] + ok['parts'][1:]})
    j = {'k': 'ja1|1', 'chunk': 'お願いします。'}
    assert good(j, {'k': 'ja1|1', 'parts': [{'w': 'お願い', 'm': '부탁'}, {'w': 'します。', 'm': '합니다'}]})
    print('ok parts')


def run():
    done = json.load(open(OUT)) if os.path.exists(OUT) else {}
    rest = [x for x in items(json.load(open(os.path.join(m.DATA, 'cards.json')))) if x['k'] not in done]
    if not rest:
        sys.exit('할 덩어리가 없어요. --apply 로 넣으세요.')
    print(f'남은 덩어리 {len(rest)}개 (뜻은 {NAMES[NATIVE]}). 멈추려면 Ctrl+C')
    key = (os.environ.get('GEMINI_API_KEY') or getpass.getpass('Gemini API 키 (안 보여요): ')).strip()
    if not key or not key.isascii():
        sys.exit('키가 비었거나 한글이 섞였어요.')
    model = fill.retry(lambda: m.gemini_model(key))
    print('모델:', model)
    pin, pout = m.PRICE['gemini']
    used, skips, cost = {'in': 0, 'out': 0}, 0, 0.0
    for i in range(0, len(rest), BATCH):
        batch = rest[i:i + BATCH]
        by = {x['k']: x for x in batch}

        def ask():
            r = m.post(f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
                       {'contents': [{'parts': [{'text': PROMPT + json.dumps(batch, ensure_ascii=False)}]}],
                        'generationConfig': {'responseMimeType': 'application/json', 'responseSchema': SCHEMA,
                                             'thinkingConfig': {'thinkingLevel': 'low'}}}, {'x-goog-api-key': key})
            u = r.get('usageMetadata', {})
            used['in'] += u.get('promptTokenCount', 0)
            used['out'] += u.get('candidatesTokenCount', 0) + u.get('thoughtsTokenCount', 0)
            got = {x['k']: [{'w': p['w'].strip(), 'm': p['m'].strip()} for p in x['parts']]
                   for x in m.parse(r['candidates'][0]['content']['parts'][0]['text'])
                   if isinstance(x, dict) and x.get('k') in by and good(by[x['k']], x)}
            if not got:
                raise ValueError('쓸 수 있는 답이 없어요')
            return got

        try:
            got = fill.retry(ask)
            skips = 0
        except SystemExit as e:
            skips += 1
            if '요청 실패 4' in str(e) or skips >= 5:
                raise
            print('  이 묶음은 건너뛰어요:', str(e)[:120])
            got = {}
        done.update(got)
        fill.save(OUT, json.dumps(done, ensure_ascii=False, indent=1))
        cost = used['in'] / 1e6 * pin + used['out'] / 1e6 * pout
        print(f'  {min(i + BATCH, len(rest))}/{len(rest)} · 버린 답 {len(batch) - len(got)} · 약 ${cost:.2f}')
        if cost > MAX_COST:
            sys.exit(f'예상보다 돈이 많이 나가서 멈췄어요 (약 ${cost:.2f} > ${MAX_COST}). 여기까지는 저장했어요.')
    print(f'끝! 약 ${cost:.2f} · 이제: python3 tools/wordparts/gen_parts.py --apply')


if __name__ == '__main__':
    a = sys.argv[1:]
    test() if a == ['--test'] else apply() if a == ['--apply'] else run() if a == ['all'] else sys.exit(__doc__)
