"""문단 문장 음성을 Edge TTS(무료)로 만들어요. 목소리는 gen_words.py와 같아요.

사용: python3 tools/audio/gen_para.py 중급 고급
  결과: tools/audio/para-out/<언어>/<문단 id>-<문장 번호>.m4a (깃에 안 넣어요. R2의 audio/para/ 아래로 올려요)
  파일 이름이 글 내용과 상관없고 1년 캐시라, 글을 고칠 문단은 고친 뒤에 만들어요.
"""
import asyncio, json, os, re, sys
from gen_words import HERE, ROOT, VOICES, make

def plain(line): return re.sub(r'\[\d ([^\[\]]+)\]', r'\1', line)  # 앱의 lib/paraText.ts plain과 같게

def main(levels):
    ids = [m['id'] for m in json.load(open(ROOT + '/src/data/para/index.json')) if m['level'] in levels]
    jobs = []
    for lang, voice in VOICES.items():
        out = f'{HERE}/para-out/{lang}'
        os.makedirs(out, exist_ok=True)
        text = json.load(open(f'{ROOT}/src/data/para/{lang}.json'))
        jobs += [(plain(l), voice, f'{out}/{i}-{n}.m4a') for i in ids for n, l in enumerate(text[i][1:])]
    print('문장', len(jobs), '개', flush=True)
    asyncio.run(make(jobs))
    print('있는 파일', sum(os.path.exists(j[2]) for j in jobs), '/', len(jobs))

if __name__ == '__main__':
    assert plain('[0 There is only] one [1 cake].') == 'There is only one cake.'
    main(sys.argv[1:] or sys.exit(__doc__))
