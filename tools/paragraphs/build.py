"""batches/*.txt → shorts-react/src/data/para/<언어>.json (기준은 README.md)
실행: python3 tools/paragraphs/build.py            (검사하고 앱 데이터 만들기)
      python3 tools/paragraphs/build.py --check 파일…  (검사만)
      python3 tools/paragraphs/build.py --test
"""
import collections, glob, json, math, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'shorts-react', 'src', 'data', 'para')
LANGS = ['en', 'ko', 'ja', 'zh', 'es', 'id', 'vi']
LINES = {'입문': 5, '초급': 5, '중급': 6, '고급': 7, '심화': 7}
CATS = {'일상', '감정', '회사', '여행', '카페·식당', '쇼핑', '연애', '병원', '드라마·영화', '학교', '약속', '연락', '집', '과학', '뉴스', '비문학', '문학'}
MARK = re.compile(r'\[(\d) ([^\[\]]+)\]')
plain = lambda s: MARK.sub(r'\2', s)
with open(os.path.join(HERE, 'keep.txt'), encoding='utf-8') as f:
    KEEP = re.compile(r'(?<!\w)(?:' + '|'.join(l.strip() for l in f if l.strip() and l[0] != '#') + r')(?!\w)')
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
        want, need = None, LINES[lv]
        for r in rows[1:]:
            lang, title, lines = r[0], r[1], r[2:]
            if len(lines) != need: bad(f'{lang} 문장 {len(lines)}개 (필요 {need}개)'); break
            if '[' in title or not title: bad(f'{lang} 제목')
            got = []
            for i, s in enumerate(lines):
                nums = sorted(m[0] for m in MARK.findall(s))
                if re.search(r'[\[\]]', plain(s)): bad(f'{lang} {i+1}번째 대괄호가 안 맞아요')
                if len(set(nums)) != len(nums) or '0' not in nums or not (1 if lv == '입문' else 2) <= len(nums) <= 3:  # 입문의 '안녕하세요' 같은 줄은 표현만
                    bad(f'{lang} {i+1}번째 번호 {nums}')
                if lang in SCRIPT and not re.search(SCRIPT[lang], s): bad(f'{lang} {i+1}번째가 그 언어가 아니에요')
                if lang not in ('ko',) and re.search('[가-힣]', s): bad(f'{lang} {i+1}번째에 한글')
                if lang not in ('ja',) and re.search('[ぁ-んァ-ヶ]', s): bad(f'{lang} {i+1}번째에 가나')
                got.append(nums)
            if want is None: want = got
            elif got != want: bad(f'{lang} 번호가 en과 달라요: {[i+1 for i, (a, b) in enumerate(zip(got, want)) if a != b]}번째')
        if len(errs) == n0:
            out.append({'id': pid, 'level': lv, 'cat': cat, 'place': place, 'text': {r[0]: {'t': r[1], 'l': r[2:]} for r in rows[1:]}})
    return out, errs


def keys(lines):
    """앱에서 파랗게 보여 줄 문장 번호: 영어 표현이 두 낱말 이상이고 keep.txt에 있는 말일 때만"""
    ex = [next((m[1] for m in MARK.findall(s) if m[0] == '0'), '').lower() for s in lines]
    return [i for i, e in enumerate(ex) if ' ' in e and KEEP.search(e)]


def toks(lang, s):
    """어려움 재기용 조각: 띄어쓰기 언어는 단어, 일본어·중국어는 글자"""
    s = plain(s).lower()
    return re.findall(r'[一-鿿ァ-ヶー]', s) if lang in ('ja', 'zh') else re.findall(r"[^\W\d_]+", s)


def course(paras, lang, freq):
    """처음 배우는 사람이 앞에서부터 하나씩 볼 순서: 난이도마다, 짧은 문장이고 앞에서 안 나온 드문 말이 적은 문단부터"""
    T = {p['id']: [toks(lang, s) for s in p['text'][lang]['l']] for p in paras}
    words = {i: set(t for x in ts for t in x) for i, ts in T.items()}
    size = {i: .6 * sum(map(len, ts)) / len(ts) + .4 * max(map(len, ts)) for i, ts in T.items()}
    top = math.log(max(freq.values()) + 1)
    rare = {t: (1 - math.log(freq[t]) / top) ** 2 for w in words.values() for t in w}  # 0 아주 흔함 ~ 1 한 번만 나옴
    out, known, last = [], set(), ''
    for lv in LINES:
        rest = [p for p in paras if p['level'] == lv]
        if lv == '입문':  # 첫걸음은 쓴 차례가 곧 배우는 차례예요 (batches/n1-*.txt)
            out += [p['id'] for p in rest]; known |= set().union(*(words[p['id']] for p in rest)); continue
        while rest:
            # 같은 분류가 연달아 나오지 않게 조금 뒤로
            best = min(rest, key=lambda p: size[p['id']] * (1 + 3 * sum(rare[t] for t in words[p['id']] if t not in known) / len(words[p['id']])) * (1.15 if p['cat'] == last else 1))
            rest.remove(best); out.append(best['id']); known |= words[best['id']]; last = best['cat']
    return {pid: n for n, pid in enumerate(out)}


def test():
    row = lambda l, w: f'{l} | {w} | ' + ' | '.join([f'[0 {w}] [1 {w}x]'] * 5)
    W = {'en': 'a', 'ko': '가', 'ja': 'あ', 'zh': '一', 'es': 'b', 'id': 'c', 'vi': 'd'}
    good = '@ t1 | 초급 | 일상 | all\n' + '\n'.join(row(l, W[l]) for l in LANGS)
    assert parse(good)[1] == [] and len(parse(good)[0]) == 1
    assert parse(good.replace('[1 bx]', 'bx', 1))[1] and parse(good.replace('ja |', 'xx |'))[1] and parse(good.replace('초급', '중급'))[1]
    assert plain('[0 Every day], I [1 run].') == 'Every day, I run.'
    assert keys(['[0 Three] minutes.', 'We [0 ended up] here.', 'I [0 have a] cat.', 'She [0 looks after] him.']) == [1, 3]
    q = lambda i, lv, s: {'id': i, 'level': lv, 'cat': i, 'text': {'en': {'l': [s]}}}
    ps = [q('hard', '중급', 'hi'), q('long', '초급', 'i am at the big old house now'), q('short', '초급', 'i am here'), q('first', '입문', 'hello my dear old friend'), q('next', '입문', 'hi')]
    assert course(ps, 'en', collections.Counter(t for p in ps for t in toks('en', p['text']['en']['l'][0]))) == {'first': 0, 'next': 1, 'short': 2, 'long': 3, 'hard': 4}
    print('ok paragraphs'); import ipa; ipa.test()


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
    meta = [{'id': p['id'], 'level': p['level'], 'cat': p['cat'], 'place': p['place'], 'k': keys(p['text']['en']['l']), 'o': []} for p in paras]
    for l in LANGS:
        s = course(paras, l, freqs[l])
        for m in meta: m['o'].append(s[m['id']])
        with open(os.path.join(OUT, f'{l}.json'), 'w', encoding='utf-8') as f:
            f.write('{\n' + ',\n'.join(json.dumps(p['id']) + ':' + json.dumps([p['text'][l]['t'], *p['text'][l]['l']], ensure_ascii=False, separators=(',', ':')) for p in paras) + '\n}\n')
    import ipa
    rows = [[plain(s) for s in [p['text']['en']['t'], *p['text']['en']['l']]] for p in paras]
    got = iter(ipa.ipa([s for r in rows for s in r]))
    with open(os.path.join(OUT, 'ipa_en.json'), 'w', encoding='utf-8') as f:  # 영어 발음기호. en.json과 줄이 같아요
        f.write('{\n' + ',\n'.join(json.dumps(p['id']) + ':' + json.dumps([next(got) for _ in r], ensure_ascii=False, separators=(',', ':')) for p, r in zip(paras, rows)) + '\n}\n')
    with open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps(m, ensure_ascii=False, separators=(',', ':')) for m in meta) + '\n]\n')


if __name__ == '__main__': main()
