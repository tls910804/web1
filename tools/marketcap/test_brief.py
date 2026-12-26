"""AI 시장 요약(marketcap/brief.json) 검사: 6개 언어가 다 있고 숫자가 한국어 글과 같은지. 글을 바꾸면 돌려요."""
import json, os, re

B = json.load(open(os.path.join(os.path.dirname(__file__), '../../marketcap/brief.json')))


def nums(s):  # 퍼센트와 세 자리 넘는 수. 1,000과 1.000, 6.8과 6,8은 같은 수예요
    return sorted(re.sub(r'[.,]', '', n) for n in re.findall(r'\d[\d.,]*(?=\s?%)|\d[\d.,]*\d{2}', s))


assert B['at'] > 1.7e9
for lang in ('ko', 'en', 'ja', 'zh', 'es', 'id'):
    x, k = B[lang], B['ko']
    assert x['h'] and nums(x['s']) == nums(k['s']), lang
    assert [v for _, v in x['b']['v']] == [v for _, v in k['b']['v']], lang
    assert len(x['p']) == len(k['p']), lang
    for a, b in zip(x['p'], k['p']):
        assert len(a) == 3 and all(a) and nums(a[2]) == nums(b[2]), (lang, a[0], nums(a[2]), nums(b[2]))
    assert [u for _, u in x['src']] == [u for _, u in k['src']] and all(u.startswith('https://') for _, u in x['src']), lang
print('brief ok')
