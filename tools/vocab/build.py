"""단어장 글(batches/*.txt)을 검사하고 앱 데이터(src/data/vocab/<배우는 언어>-<내 언어>.json)로 만들어요. 형식은 README.md"""
import glob, json, os, re, sys, unicodedata
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '../../shorts-react/src/data/vocab')
LANGS = ['en', 'ko', 'ja', 'zh', 'es', 'id', 'vi']
BOOKS = {'en': ['toeic', 'toefl'], 'ko': ['topik1', 'topik2'], 'ja': ['n5', 'n4', 'n3'], 'zh': ['hsk12', 'hsk3', 'hsk4'], 'es': ['delea', 'deleb'], 'id': ['bipa'], 'vi': ['nltv']}
TOPICS = ['일상·약속', '시간·약속', '쇼핑·돈', '음식', '여행·교통', '회사·공부', '감정·생각', '건강', '자주 쓰는 표현', '장소', '사람', '날씨·건강', '취미·일', '기본 동사·형용사']
SCRIPT = {'ko': r'[가-힣]', 'ja': r'[ぁ-んァ-ヶ一-龯]', 'zh': r'[一-龯]'}
MARK = re.compile(r'\[([^\[\]]+)\]')
plain = lambda s: s.replace('[', '').replace(']', '')

def parse(text, name=''):
    words, bad = [], []
    for block in re.split(r'\n(?=@ )', '\n' + text.strip()):
        lines = [unicodedata.normalize('NFC', x).strip() for x in block.strip().split('\n') if x.strip()]
        if not lines: continue
        head = [x.strip() for x in lines[0].lstrip('@ ').split('|')]
        if len(head) != 3: bad.append(f'{name}: 첫 줄 형식 {lines[0]}'); continue
        w = dict(book=head[0], word=head[1], topic=head[2], ex='', tr={}, at=f'{name} {head[1]}')
        for l in lines[1:]:
            p = [x.strip() for x in l.split('|')]
            if p[0] == 'ex' and len(p) == 2: w['ex'] = p[1]
            elif p[0] in LANGS and len(p) == 3 and p[0] not in w['tr']: w['tr'][p[0]] = p[1:]
            else: bad.append(f"{w['at']}: 줄 형식 {l[:50]}")
        words.append(w)
    return words, bad

def blank(ex, form, whole):
    """앱(lib/vocab.ts cloze)이 찾는 빈칸 자리"""
    b = r'(?!\w)' if whole else ''
    m = re.search(rf'(?<![^\W\d_])({re.escape(form)}){b}', ex, re.I)
    return m.start(1) if m else (-1 if whole else ex.find(form))

def check(words):
    bad, seen, means = [], {}, {}
    for w in words:
        at, lang = w['at'], w['book'].split('-')[0]
        if lang not in LANGS or (w['book'] != lang and w['book'][len(lang) + 1:] not in BOOKS[lang]): bad.append(f"{at}: 모르는 단어장 {w['book']}"); continue
        if w['topic'] not in TOPICS: bad.append(f"{at}: 모르는 주제 {w['topic']}")
        k = (lang, w['word'].lower())
        if k in seen: bad.append(f'{at}: 같은 단어가 {seen[k]}에도 있어요')
        seen[k] = at
        m = MARK.findall(w['ex'])
        if len(m) != 1: bad.append(f"{at}: ex의 [ ]는 하나 {w['ex']}")
        elif blank(plain(w['ex']), m[0], lang == 'en') != w['ex'].index('['): bad.append(f"{at}: ex에서 [{m[0]}]가 앞에 또 있거나 낱말 중간이에요")
        need = [l for l in LANGS if l != lang]
        if sorted(w['tr']) != sorted(need): bad.append(f"{at}: 내 언어 줄 {sorted(set(need) ^ set(w['tr']))}")
        for l, (mean, tr) in w['tr'].items():
            if not mean or len(mean) > 45: bad.append(f'{at} {l}: 뜻이 비었거나 길어요 {mean}')
            if len(MARK.findall(tr)) != 1 or tr.count('[') != 1: bad.append(f'{at} {l}: 해석의 [ ]는 하나 {tr}')
            if l in SCRIPT and not (re.search(SCRIPT[l], mean) and re.search(SCRIPT[l], tr)) or l not in SCRIPT and re.search(r'[가-힣ぁ-んァ-ヶ一-龯]', mean + tr): bad.append(f'{at} {l}: 다른 언어 글자 {mean} / {tr}')
            mk = (w['book'], l, mean.lower())
            if mk in means: bad.append(f'{at} {l}: 뜻이 {means[mk]}와 같아요 ({mean})')
            means[mk] = w['word']
    return bad

def old(lang):
    """예전 단어장의 단어: 공부 기록이 남아 있어서 없애면 안 돼요 (seed/<언어>.txt)"""
    p = os.path.join(HERE, 'seed', f'{lang}.txt')
    return [tuple(x.strip() for x in l.split('|')[:2]) for l in open(p, encoding='utf8') if l.strip()] if os.path.exists(p) else []

def load(files):
    words, bad = [], []
    for f in files:
        w, b = parse(open(f, encoding='utf8').read(), os.path.basename(f)); words += w; bad += b
    return words, bad + check(words)

def main():
    sel = [a for a in sys.argv[1:] if not a.startswith('--')]
    words, bad = load(sorted(sel or glob.glob(os.path.join(HERE, 'batches/*.txt'))))
    have = {(w['book'], w['word']) for w in words}
    for l in LANGS:
        miss = [x for x in old(l) if x not in have]
        if miss and not sel: bad.append(f'{l}: 예전 단어 {len(miss)}개 없음 {[x[1] for x in miss[:5]]}')
    print('\n'.join(bad[:60]))
    count = {}
    for w in words: count[w['book']] = count.get(w['book'], 0) + 1
    print(f'단어 {len(words)}개, 문제 {len(bad)}개', count)
    if bad or '--check' in sys.argv: sys.exit(bool(bad))
    os.makedirs(OUT, exist_ok=True)
    topics = {}
    for l in LANGS:
        order = {x: i for i, x in enumerate(old(l))}
        mine = sorted((w for w in words if w['book'].split('-')[0] == l), key=lambda w: order.get((w['book'], w['word']), len(order)))
        if not mine: continue
        for w in mine: topics.setdefault(w['book'], {}).setdefault(w['topic'], []).append(w['word'])
        for n in LANGS:
            if n == l: continue
            books = {}
            for w in mine:
                form = MARK.search(w['ex'])[1]
                books.setdefault(w['book'], []).append([w['word'], w['tr'][n][0], plain(w['ex']), w['tr'][n][1]] + ([form] if form != w['word'] else []))
            with open(os.path.join(OUT, f'{l}-{n}.json'), 'w', encoding='utf8') as f:
                f.write('{\n' + ',\n'.join(f'{json.dumps(b)}:[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) for x in ws) + '\n]' for b, ws in books.items()) + '\n}\n')
    json.dump(topics, open(os.path.join(OUT, 'topics.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))

def test():
    ok = '@ en | manage | 회사·공부\nex | I [managed] to finish.\n' + '\n'.join(f'{l} | {m} | {t}' for l, m, t in [('ko', '해내다', '[겨우] 끝냈어요.'), ('ja', 'やり遂げる', '[なんとか]終えました。'), ('zh', '设法做到', '我[总算]做完了。'), ('es', 'lograr', '[Logré] acabar.'), ('id', 'berhasil', 'Saya [berhasil] selesai.'), ('vi', 'xoay xở được', 'Mình [xoay xở] xong rồi.')])
    w, b = parse(ok); assert not b and not check(w), check(w)
    assert check(parse(ok.replace('[managed]', 'managed'))[0])
    assert check(parse(ok.replace('해내다', 'manage'))[0])
    assert check(parse(ok + '\n' + ok)[0])
    assert check(parse(ok.rsplit('\n', 1)[0])[0])
    print('ok vocab build')

if __name__ == '__main__': test() if '--test' in sys.argv else main()
