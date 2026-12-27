#!/usr/bin/env python3
"""문장 카드에 언어별 배우는 차례(o)와 난이도(level)를 매겨요 → shorts-react/src/data/cards.json
사용: python3 tools/sentences/order.py          (fix/*.txt를 반영해 cards.json에 써요)
      python3 tools/sentences/order.py --list en (읽고 고치기 좋게 지금 차례대로 보여 줘요)
      python3 tools/sentences/order.py --test

자동 점수(길이 + 드문 말)로 난이도 안에서 먼저 줄 세우고, 사람이 읽고 고친 것을 fix/<언어>.txt에서 읽어요.
fix 한 줄: `점수: 카드 번호들` (en123이면 123, en-sl4면 -sl4)
  0        입문. 적은 차례가 곧 배우는 차례
  1.0~1.99 초급, 2.0~2.99 중급, 3.0~3.99 고급. 소수점은 그 난이도 안의 자리 (1.5면 초급 한가운데)
"""
import collections, json, math, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
CARDS = os.path.join(HERE, '..', '..', 'shorts-react', 'src', 'data', 'cards.json')
BASE = os.path.join(HERE, 'level0.json')  # 차례를 매기기 전 난이도. 다시 돌려도 결과가 같게 따로 둬요
LEVELS = ['입문', '초급', '중급', '고급']


def text(c):
    return ('' if c['lang'] in ('ja', 'zh') else ' ').join(c['words'])


def toks(lang, s):
    """어려움 재기용 조각. 일본어·중국어는 글자, 한국어는 어절 앞 두 글자, 나머지는 단어"""
    s = s.lower()
    if lang in ('ja', 'zh'): return re.findall(r'[一-鿿ァ-ヶー]', s)
    w = re.findall(r"[^\W\d_]+(?:['’][^\W\d_]+)?", s)
    return [x[:2] for x in w] if lang == 'ko' else w


def auto(cards, lang, corpus):
    """같은 난이도 안의 자리 0~1: 짧고 흔한 말일수록 앞"""
    freq = collections.Counter(t for s in corpus for t in toks(lang, s))
    top = math.log(max(freq.values()) + 1)
    def score(c):
        s, t = text(c), toks(lang, text(c))
        rare = [(1 - math.log(freq[x] + 1) / top) ** 2 for x in t] or [0]
        size = len(s) / 2 if lang in ('ja', 'zh') else len(s.split()) * 1.4 if lang == 'ko' else len(s.split())
        return size * (1 + 1.5 * sum(rare) / len(rare)) + 4 * max(rare)
    return score


def fixes(lang, ids):
    out, path = {}, os.path.join(HERE, 'fix', f'{lang}.txt')
    if not os.path.exists(path): return out
    n = 0
    for line in open(path, encoding='utf-8'):
        line = line.split('#')[0].strip()
        if not line: continue
        g, rest = line.split(':')
        for k in rest.split():
            i = lang + k
            assert i in ids, f'{lang}: {k} 카드가 없어요'
            assert i not in out, f'{lang}: {k} 두 번 적었어요'
            n += 1
            assert 0 <= float(g) < 4, f'{lang}: 점수 {g}'
            out[i] = (float(g), n)
    return out


def course(cards, lang, corpus, base, fix):
    """[(카드, 난이도)] 배우는 차례대로"""
    score, grade = auto(cards, lang, corpus), {}
    for k, lv in enumerate(LEVELS):
        l = sorted((c for c in cards if base[c['id']] == lv), key=score)
        for i, c in enumerate(l): grade[c['id']] = (k + i / len(l), 0)
    grade.update(fix)
    return [(c, LEVELS[int(grade[c['id']][0])]) for c in sorted(cards, key=lambda c: (*grade[c['id']], score(c), c['id']))]


def test():
    mk = lambda i, s: {'id': i, 'lang': 'en', 'words': s.split()}
    cs = [mk('en1', 'a very long line about everything here'), mk('en2', 'hi there'), mk('en3', 'spill the beans'), mk('en4', 'thanks')]
    base = {'en1': '초급', 'en2': '초급', 'en3': '초급', 'en4': '초급'}
    got = course(cs, 'en', [text(c) for c in cs], base, {'en4': (0, 1), 'en3': (2.5, 2)})
    assert [(c['id'], l) for c, l in got] == [('en4', '입문'), ('en2', '초급'), ('en1', '초급'), ('en3', '중급')], got
    print('ok sentences')


def main():
    if '--test' in sys.argv: return test()
    cards = json.load(open(CARDS, encoding='utf-8'))
    if not os.path.exists(BASE):
        with open(BASE, 'w', encoding='utf-8') as f: json.dump({c['id']: c['level'] for c in cards}, f, ensure_ascii=False, separators=(',', ':'))
    base = json.load(open(BASE, encoding='utf-8'))
    by = collections.defaultdict(list)
    for c in cards: by[c['lang']].append(c)
    only = sys.argv[sys.argv.index('--list') + 1] if '--list' in sys.argv else ''
    for lang, l in by.items():
        if only and lang != only: continue
        corpus = [text(c) for c in l] + [c['tr'][lang] for c in cards if c['lang'] != lang and c['tr'].get(lang)]
        got = course(l, lang, corpus, base, fixes(lang, {c['id'] for c in l}))
        if only:
            last = ''
            for c, lv in got:
                if lv != last: print('##', lv); last = lv
                print(c['id'][len(lang):], text(c))
            return
        for n, (c, lv) in enumerate(got): c['level'], c['o'] = lv, n
        print(lang, len(l), dict(collections.Counter(lv for _, lv in got)))
    with open(CARDS, 'w', encoding='utf-8') as f:
        f.write('[' + ',\n'.join(json.dumps(c, ensure_ascii=False, separators=(',', ':')) for c in cards) + ']\n')


if __name__ == '__main__': main()
