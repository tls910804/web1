"""영어 문단의 문장별 발음기호 → shorts-react/src/data/para/ipa_en.json (build.py가 불러요)
낱말마다 espeak-ng(brew install espeak-ng) 미국식 발음을 사전 모양으로 바꿔요. 문장째 넣으면 lives·read 같은 말을 자주 틀려서 낱말로 해요.
고칠 말은 ipa_fix.txt에: '낱말 | 발음' 또는 '낱말 | 발음 | 그 말이 든 문장 조각'
"""
import os, re, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
V = 'aeiouæɑɒɔəɛɜɪʊʌ'
ONSET = re.compile(r'(?:s?(?:p[rlj]?|t[rwj]?|k[rlwj]?)|b[rlj]?|d(?:ʒ|[rwj])?|ɡ[rlwj]?|f[rlj]?|v[j]?|θ[rw]?|ð|s[lmnwf]?|z|ʃr?|ʒ|tʃ|h[wj]?|m[j]?|n[j]?|l|r|w|j)$')
WORD = re.compile(r"[A-Za-zÀ-ÿ0-9][A-Za-zÀ-ÿ0-9'’,.]*(?<![,.'’])")


def tidy(word, s):
    """espeak 기호 → 사전 모양 (강세는 음절 앞, 한 음절 낱말은 강세 없이)"""
    s = s.replace('ɾ', 't' if 't' in word.lower() or word.isdigit() else 'd').replace('ʔn̩', 'tən').replace('n̩', 'ən').replace('ʔ', 't')
    s = s.replace('ɹ', 'r').replace('ᵻ', 'ɪ').replace('ɐ', 'ə').replace('ɚ', 'ər').replace('oːr', 'ɔːr').replace('ɛ', 'e')
    s = re.sub('ɜː(?!r)', 'ɜːr', s); s = re.sub('rr+', 'r', s)
    s = re.sub('ɔ(?![ːɪ])', 'ɔː', s); s = re.sub('(?<![eaɔ])ɪ(?=ˌ?oʊ|ə|ˈæ)', 'i', s).replace('uːəl', 'uəl')
    out = []
    for w in s.split():
        if len(re.findall(f'[eaɔ]ɪ|[oa]ʊ|[{V}]', w)) < 2: out.append(re.sub('[ˈˌ]', '', w)); continue
        while m := re.search(f'([^{V}ːˈˌ\u0001\u0002]+)([ˈˌ])', w):  # 강세를 음절 첫소리 앞으로
            on = m[1] if m.start() == 0 else (ONSET.search(m[1]) or [''])[0]
            at = m.end(1) - len(on); w = w[:at] + ('\u0001' if m[2] == 'ˈ' else '\u0002') + on + w[m.end():]
        w = w.replace('\u0001', 'ˈ').replace('\u0002', 'ˌ')
        w = re.sub('(?<![eaɔ])ɪ(?=ˌ(?:wʌn|θɪŋ|weɪ|biː))', 'i', w)
        out.append(re.sub('^([ɪʌ])ŋˈ', r'\1nˈ', re.sub('^e(?=(k|ɡ|m|n|ks)ˈ)', 'ɪ', w)))
    return ' '.join(out)


def fixes():
    with open(os.path.join(HERE, 'ipa_fix.txt'), encoding='utf-8') as f:
        rows = [[c.strip() for c in l.split('|')] for l in f if l.strip() and l[0] != '#']
    return [(r[0].lower(), r[1], r[2] if len(r) > 2 else '') for r in rows]


def lookup(words):
    words = sorted(words)
    got = subprocess.run(['espeak-ng', '-q', '--ipa', '-v', 'en-us'], input='\n\n'.join(w + '.' for w in words), capture_output=True, text=True, check=True).stdout.strip().split('\n\n')
    assert len(got) == len(words), (len(got), len(words))
    return {w: tidy(w, s.strip()) for w, s in zip(words, got)}


def ipa(sentences):
    """문장들 → 발음기호 줄들"""
    toks = [[w.replace('’', "'") for w in WORD.findall(s)] for s in sentences]
    fix, D = fixes(), lookup({w for t in toks for w in t})
    base = {w: p for w, p, ctx in fix if not ctx}
    out = []
    for s, t in zip(sentences, toks):
        here = {w: p for w, p, ctx in fix if ctx and ctx in s}
        r = [here.get(w.lower()) or base.get(w.lower()) or D[w] for w in t]
        for i in range(len(r) - 1):
            if t[i].lower() in ('the', 'to') and r[i + 1].lstrip('ˈˌ')[0] in V: r[i] = {'the': 'ði', 'to': 'tu'}[t[i].lower()]
        out.append(' '.join(r))
    return out


def test():
    assert tidy('about', 'ɐbˈaʊt') == 'əˈbaʊt' and tidy('bird', 'bˈɜːd') == 'bɜːrd' and tidy('better', 'bˈɛɾɚ') == 'ˈbetər'
    assert tidy('morning', 'mˈɔːɹnɪŋ') == 'ˈmɔːrnɪŋ' and tidy('understand', 'ˌʌndɚstˈænd') == 'ˌʌndərˈstænd' and tidy('ladder', 'lˈæɾɚ') == 'ˈlædər'
    assert tidy('exam', 'ɛɡzˈæm') == 'ɪɡˈzæm' and tidy('going', 'ɡˈoʊɪŋ') == 'ˈɡoʊɪŋ' and tidy('anyone', 'ˈɛnɪwˌʌn') == 'ˈeniˌwʌn' and tidy('day', 'dˈeɪ') == 'deɪ'
    assert ipa(['The apple.', 'I live in the US.'])[0] == 'ði ˈæpəl'
    print('ok ipa')


if __name__ == '__main__': test()
