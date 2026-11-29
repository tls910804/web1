"""카드 앞면 "왜 이렇게 말해?" 팁을 Gemini로 만들어요 (시안 35). 결과는 out_ko.json에만 저장해요.

실행:  python3 tools/tips/gen_tips.py 30         (언어별로 골고루 30개 샘플)
       python3 tools/tips/gen_tips.py en,id      (그 언어 카드 전부. 다시 실행하면 안 된 것만 이어서)
       python3 tools/tips/gen_tips.py --test
팁이 필요한 표현(관용·말투·문화·자주 틀림)에만 팁을 쓰고, 나머지는 빈 팁으로 둬요.
키 오류·한도 초과(4xx)는 바로 멈추고, 그 밖의 실패는 그 묶음만 건너뛰어요(다음 실행 때 다시).
"""
import getpass, json, os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'translate'))
import compare as m  # 요청·응답 해석·모델 찾기 재사용
import fill  # retry·save 재사용

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out_ko.json')
LANGS = ['en', 'ja', 'zh', 'es', 'id']  # 한국어 사용자가 배우는 언어
BATCH = 25  # 작게 보내야 답이 꼼꼼해요 (글 모델은 음성처럼 하루 100번 한도가 아니에요)
MAX_COST = float(os.environ.get('MAX_COST', '5'))  # 자리 비울 때 돈이 예상보다 많이 나가면 멈춰요 (달러)
FIELDS = ['category', 'short', 'origin', 'feel', 'warn', 'instead']

PROMPT = """You decide whether a phrase needs a short tip for Korean learners, and write it in natural, plain Korean (해요체).
For each card (a sentence in "lang", its key phrase "key", Korean meaning) pick ONE category:
 "idiom"    - the meaning cannot be guessed from the words (figurative, phrasal verb with a non-literal meaning, set expression)
 "register" - politeness/casualness really matters: fine with friends but rude or odd with strangers/boss, or the reverse
 "culture"  - it carries a custom or way of thinking of that culture that Koreans would not expect
 "mistake"  - Koreans often get it wrong because a direct translation from Korean sounds unnatural or means something else
 "none"     - an ordinary phrase whose meaning is clear from its words. Most everyday phrases are "none".
Be strict: when in doubt choose "none". Expect roughly one card in three to need a tip.
Return ONLY a JSON array, same order, one object per card:
{"id": card id, "category": one of the five,
 "short": "" if none; else the main point in one line, max 20 Korean characters,
 "origin": "" unless category is idiom AND you are sure of the real origin; 1 short sentence. Never invent or guess.
 "feel": "" if none; else 1-2 short sentences: who uses it, in what situation, what to say instead in formal settings,
 "warn": "" unless it can truly sound rude, offensive or insulting to the listener. Casual is NOT rude. 1 short sentence,
 "instead": "" unless warn is set; then 1 safer alternative in the original language}

Cards:
"""
_S = {'type': 'STRING'}
SCHEMA = {'type': 'ARRAY', 'items': {'type': 'OBJECT', 'required': ['id'] + FIELDS,
          'properties': {**{k: _S for k in ['id'] + FIELDS},
                         'category': {'type': 'STRING', 'enum': ['idiom', 'register', 'culture', 'mistake', 'none']}}}}


def sample(cards, n):
    """배울 언어별로 골고루, 핵심 표현이 있는 카드만"""
    per, out = max(1, n // len(LANGS)), []
    for l in LANGS:
        cs = [c for c in cards if c['lang'] == l and c.get('expr')]
        out += cs[::max(1, len(cs) // per)][:per]
    return out[:n]


def brief(c):
    return {'id': c['id'], 'lang': c['lang'], 'sentence': ('' if c['lang'] in ('ja', 'zh') else ' ').join(c['words']),
            'key': c['expr'], 'ko': c.get('tr', {}).get('ko', ''), 'keyKo': c.get('mean', {}).get('ko', '')}


def good(x, ids):
    return (isinstance(x, dict) and x.get('id') in ids and all(isinstance(x.get(k), str) for k in FIELDS)
            and x['category'] in ('idiom', 'register', 'culture', 'mistake', 'none'))


def clean(x):
    """"none"이면 내용을 다 비워요 (모델이 그래도 뭔가 써 오는 경우)"""
    t = {k: x[k].strip() for k in FIELDS}
    if t['category'] == 'none':
        t.update({k: '' for k in FIELDS if k != 'category'})
    if not t['warn']:
        t['instead'] = ''
    return t


def test():
    cards = [{'id': f'{l}{i}', 'lang': l, 'words': ['a', 'b'], 'expr': 'a b' if i else ''} for l in LANGS for i in range(4)]
    s = sample(cards, 10)
    assert len(s) == 10 and all(c['expr'] for c in s) and {c['lang'] for c in s} == set(LANGS)
    assert brief({'id': 'j', 'lang': 'ja', 'words': ['今', '行く'], 'expr': '行く'})['sentence'] == '今行く'
    ok = {'id': 'en1', 'category': 'none', 'short': '쉬움', 'origin': '', 'feel': 'x', 'warn': '', 'instead': 'y'}
    assert good(ok, {'en1'}) and not good({**ok, 'feel': None}, {'en1'}) and not good(ok, {'en2'})
    assert not good({**ok, 'category': 'other'}, {'en1'})
    assert clean(ok) == {'category': 'none', 'short': '', 'origin': '', 'feel': '', 'warn': '', 'instead': ''}
    assert clean({**ok, 'category': 'idiom'})['instead'] == ''  # 경고 없으면 대신 쓸 말도 없음
    print('ok tips')


def run(cards, label):
    done = json.load(open(OUT)) if os.path.exists(OUT) else {}
    rest = [c for c in cards if c['id'] not in done]
    if not rest:
        sys.exit('할 카드가 없어요.')
    print(f'{label}: 남은 카드 {len(rest)}개. 멈추려면 Ctrl+C')
    key = (os.environ.get('GEMINI_API_KEY') or getpass.getpass('Gemini API 키 (안 보여요): ')).strip()
    if not key or not key.isascii():
        sys.exit('키가 비었거나 한글이 섞였어요.')
    model = fill.retry(lambda: m.gemini_model(key))
    print('모델:', model)
    pin, pout = m.PRICE['gemini']
    used, skips, cost = {'in': 0, 'out': 0}, 0, 0.0
    for i in range(0, len(rest), BATCH):
        batch = rest[i:i + BATCH]
        ids = {c['id'] for c in batch}

        def ask():
            r = m.post(f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
                       {'contents': [{'parts': [{'text': PROMPT + json.dumps([brief(c) for c in batch], ensure_ascii=False)}]}],
                        'generationConfig': {'responseMimeType': 'application/json', 'responseSchema': SCHEMA,
                                             'thinkingConfig': {'thinkingLevel': 'low'}}}, {'x-goog-api-key': key})
            u = r.get('usageMetadata', {})  # 버린 답도 값은 나가니까 먼저 더해요
            used['in'] += u.get('promptTokenCount', 0)
            used['out'] += u.get('candidatesTokenCount', 0) + u.get('thoughtsTokenCount', 0)
            got = {x['id']: clean(x) for x in m.parse(r['candidates'][0]['content']['parts'][0]['text']) if good(x, ids)}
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
        n_tip = sum(1 for v in done.values() if v['category'] != 'none')
        print(f'  {min(i + BATCH, len(rest))}/{len(rest)} · 팁 있음 {n_tip}/{len(done)} · 약 ${cost:.2f}')
        if cost > MAX_COST:
            sys.exit(f'예상보다 돈이 많이 나가서 멈췄어요 (약 ${cost:.2f} > ${MAX_COST}). 여기까지는 저장했어요.')
    print(f'끝! 약 ${cost:.2f}')


if __name__ == '__main__':
    a = sys.argv[1:]
    if a == ['--test']:
        test()
    elif a and a[0].isdigit():
        run(sample(json.load(open(os.path.join(m.DATA, 'cards.json'))), int(a[0])), '샘플')
    elif a and all(l in LANGS for l in a[0].split(',')):
        ls = a[0].split(',')
        run([c for c in json.load(open(os.path.join(m.DATA, 'cards.json'))) if c['lang'] in ls and c.get('expr')], '+'.join(ls))
    else:
        sys.exit(__doc__)
