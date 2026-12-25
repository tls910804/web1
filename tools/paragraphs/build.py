"""batches/*.txt → shorts-react/src/data/para/<언어>.json (기준은 README.md)
실행: python3 tools/paragraphs/build.py            (검사하고 앱 데이터 만들기)
      python3 tools/paragraphs/build.py --check 파일…  (검사만)
      python3 tools/paragraphs/build.py --test
"""
import collections, glob, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'shorts-react', 'src', 'data', 'para')
LANGS = ['en', 'ko', 'ja', 'zh', 'es', 'id', 'vi']
LINES = {'초급': 5, '중급': 6, '고급': 7}
ODD = {'saturday': 6}  # 규칙이 생기기 전에 음성까지 만들어 둔 문단만 예외
CATS = {'일상', '감정', '회사', '여행', '카페·식당', '쇼핑', '연애', '병원', '드라마·영화', '학교', '약속', '연락', '집'}
MARK = re.compile(r'\[(\d) ([^\[\]]+)\]')
plain = lambda s: MARK.sub(r'\2', s)
SCRIPT = {'ko': '[가-힣]', 'ja': '[ぁ-んァ-ヶ]', 'zh': '[一-鿿]'}


def parse(text, name=''):
    out, errs = [], []
    for block in re.split(r'\n\s*\n', text.strip()):
        rows = [[c.strip() for c in r.split('|')] for r in block.strip().split('\n') if r.strip()]
        if not rows or not rows[0][0].startswith('@'):
            errs.append(f'{name}: @ 줄이 없어요: {block[:50]}'); continue
        pid = rows[0][0][1:].strip(); bad = lambda m: errs.append(f'{name} {pid}: {m}')
        if len(rows[0]) != 4: bad('첫 줄은 4칸이어야 해요'); continue
        _, lv, cat, place = rows[0]; n0 = len(errs)
        if lv not in LINES or cat not in CATS or place not in LANGS + ['all']: bad(f'난이도·분류·배경: {rows[0][1:]}'); continue
        if [r[0] for r in rows[1:]] != LANGS: bad(f'언어 줄: {[r[0] for r in rows[1:]]}'); continue
        want, need = None, ODD.get(pid, LINES[lv])
        for r in rows[1:]:
            lang, title, lines = r[0], r[1], r[2:]
            if len(lines) != need: bad(f'{lang} 문장 {len(lines)}개 (필요 {need}개)'); break
            if '[' in title or not title: bad(f'{lang} 제목')
            got = []
            for i, s in enumerate(lines):
                nums = sorted(m[0] for m in MARK.findall(s))
                if re.search(r'[\[\]]', plain(s)): bad(f'{lang} {i+1}번째 대괄호가 안 맞아요')
                if len(set(nums)) != len(nums) or '0' not in nums or not 2 <= len(nums) <= 3: bad(f'{lang} {i+1}번째 번호 {nums}')
                if lang in SCRIPT and not re.search(SCRIPT[lang], s): bad(f'{lang} {i+1}번째가 그 언어가 아니에요')
                if lang not in ('ko',) and re.search('[가-힣]', s): bad(f'{lang} {i+1}번째에 한글')
                if lang not in ('ja',) and re.search('[ぁ-んァ-ヶ]', s): bad(f'{lang} {i+1}번째에 가나')
                got.append(nums)
            if want is None: want = got
            elif got != want: bad(f'{lang} 번호가 en과 달라요: {[i+1 for i, (a, b) in enumerate(zip(got, want)) if a != b]}번째')
        if len(errs) == n0:
            out.append({'id': pid, 'level': lv, 'cat': cat, 'place': place, 'text': {r[0]: {'t': r[1], 'l': r[2:]} for r in rows[1:]}})
    return out, errs


def toks(lang, s):
    """어려움 재기용 조각: 띄어쓰기 언어는 단어, 일본어·중국어는 글자"""
    s = plain(s).lower()
    return re.findall(r'[一-鿿ァ-ヶー]', s) if lang in ('ja', 'zh') else re.findall(r"[^\W\d_]+", s)


def score(paras, lang, freq):
    """그 언어 글 자체의 어려움: 문장 길이 + 드문 말의 비율 (같은 난이도 안에서 쉬운 것부터 보여주려고)"""
    res = {}
    for p in paras:
        ls = p['text'][lang]['l']; ts = [toks(lang, s) for s in ls]; flat = [t for x in ts for t in x]
        rare = sum(freq[t] < 5 for t in flat) / max(1, len(flat))
        res[p['id']] = sum(len(plain(s)) if lang in ('ja', 'zh') else len(t) for s, t in zip(ls, ts)) / len(ls) * (1 + 2 * rare)
    return res


def test():
    row = lambda l, w: f'{l} | {w} | ' + ' | '.join([f'[0 {w}] [1 {w}x]'] * 5)
    W = {'en': 'a', 'ko': '가', 'ja': 'あ', 'zh': '一', 'es': 'b', 'id': 'c', 'vi': 'd'}
    good = '@ t1 | 초급 | 일상 | all\n' + '\n'.join(row(l, W[l]) for l in LANGS)
    assert parse(good)[1] == [] and len(parse(good)[0]) == 1
    assert parse(good.replace('[1 bx]', 'bx', 1))[1] and parse(good.replace('ja |', 'xx |'))[1] and parse(good.replace('초급', '중급'))[1]
    assert plain('[0 Every day], I [1 run].') == 'Every day, I run.'
    print('ok paragraphs')


def main():
    a = sys.argv[1:]
    if a[:1] == ['--test']: return test()
    files = a[1:] if a[:1] == ['--check'] else sorted(glob.glob(os.path.join(HERE, 'batches', '*.txt')))
    paras, errs = [], []
    for f in files:
        p, e = parse(open(f, encoding='utf-8').read(), os.path.basename(f)); paras += p; errs += e
    ids = collections.Counter(p['id'] for p in paras); errs += [f'같은 id: {k}' for k, v in ids.items() if v > 1]
    for l in LANGS:
        for t, v in collections.Counter(p['text'][l]['t'].lower() for p in paras).items():
            if v > 1: errs.append(f'같은 제목 {l}: {t}')
    print('\n'.join(errs)); print(f'문단 {len(paras)}개, 문제 {len(errs)}개', dict(collections.Counter(p['level'] for p in paras)), dict(collections.Counter(p['place'] for p in paras)))
    if a[:1] == ['--check']: sys.exit(bool(errs))
    seen = set(); paras = [p for p in paras if not (p['id'] in seen or seen.add(p['id']))]
    os.makedirs(OUT, exist_ok=True)
    cards = json.load(open(os.path.join(OUT, '..', 'cards.json'), encoding='utf-8'))
    order = list(LINES)
    paras.sort(key=lambda p: (order.index(p['level']), p['id']))
    freqs = {}
    for l in LANGS:
        freqs[l] = collections.Counter(t for c in cards if c['lang'] == l for t in toks(l, ' '.join(c['words'])))
        for p in paras: freqs[l].update(toks(l, ' '.join(p['text'][l]['l'])))
    meta = [{'id': p['id'], 'level': p['level'], 'cat': p['cat'], 'place': p['place'], 'd': []} for p in paras]
    for l in LANGS:
        s = score(paras, l, freqs[l])
        for m in meta: m['d'].append(round(s[m['id']], 1))
        with open(os.path.join(OUT, f'{l}.json'), 'w', encoding='utf-8') as f:
            f.write('{\n' + ',\n'.join(json.dumps(p['id']) + ':' + json.dumps([p['text'][l]['t'], *p['text'][l]['l']], ensure_ascii=False, separators=(',', ':')) for p in paras) + '\n}\n')
    with open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps(m, ensure_ascii=False, separators=(',', ':')) for m in meta) + '\n]\n')


if __name__ == '__main__': main()
