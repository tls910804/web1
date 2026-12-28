"""문단 문장 음성을 Edge TTS(무료)로 만들어요. 목소리는 gen_words.py와 같아요.

사용: python3 tools/audio/gen_para.py 중급 고급   (--trim-only: 새로 만들지 않고 끝 자르기만)
  결과: tools/audio/para-out/<언어>/<문단 id>-<문장 번호>.m4a (원본, 깃에 안 넣어요)
  Edge는 문장 끝에 0.9초쯤 빈 소리를 붙여요. 이어 들으면 뚝뚝 끊겨서, 끝을 자른 것을 para-out/trim/<언어>/에 따로 만들어요.
  앱과 R2(audio/para/)에는 trim 쪽을 써요.
  파일 이름이 글 내용과 상관없고 1년 캐시라, 글을 고칠 문단은 고친 뒤에 만들어요.
"""
import array, asyncio, json, os, re, struct, subprocess, sys, wave
from concurrent.futures import ThreadPoolExecutor
from gen_words import HERE, ROOT, VOICES, make

def plain(line): return re.sub(r'\[\d ([^\[\]]+)\]', r'\1', line)  # 앱의 lib/paraText.ts plain과 같게

def end_of(a, sr=24000):
    """말이 끝난 곳 + 0.12초 (샘플 번호). 앞의 빈 소리는 아이폰에서 첫 발음이 잘리지 않게 그대로 둬요"""
    w = sr // 100
    for i in range(len(a) - w, -1, -w):
        if max(map(abs, a[i:i + w])) > 100: return min(len(a), i + w + sr * 12 // 100)
    raise ValueError('소리가 없어요')

def trim(src, dst):
    if os.path.exists(dst): return True
    wav = dst + '.wav'
    try:
        subprocess.run(['afconvert', '-f', 'WAVE', '-d', 'LEI16@24000', '-c', '1', src, wav], check=True, capture_output=True)
        d = open(wav, 'rb').read(); i = d.find(b'data'); n = struct.unpack('<I', d[i + 4:i + 8])[0]
        a = array.array('h', d[i + 8:i + 8 + n // 2 * 2])
        with wave.open(wav, 'wb') as f:
            f.setnchannels(1); f.setsampwidth(2); f.setframerate(24000); f.writeframes(a[:end_of(a)].tobytes())
        subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '48000', '-c', '1', wav, dst + '.tmp'], check=True, capture_output=True)
        os.replace(dst + '.tmp', dst)
        return True
    except Exception as e:
        print('자르기 실패:', src, repr(e)[:100], flush=True); return False
    finally:
        if os.path.exists(wav): os.remove(wav)

def trim_all(jobs):
    made = [j[2] for j in jobs if os.path.exists(j[2])]
    pairs = [(p, p.replace('/para-out/', '/para-out/trim/')) for p in made]
    for lang in VOICES: os.makedirs(f'{HERE}/para-out/trim/{lang}', exist_ok=True)
    with ThreadPoolExecutor(6) as ex: ok = sum(ex.map(lambda p: trim(*p), pairs))
    print('끝을 자른 파일', ok, '/', len(pairs), flush=True)

def main(levels, make_new=True):
    ids = [m['id'] for m in json.load(open(ROOT + '/src/data/para/index.json')) if m['level'] in levels]
    jobs = []
    for lang, voice in VOICES.items():
        out = f'{HERE}/para-out/{lang}'
        os.makedirs(out, exist_ok=True)
        text = json.load(open(f'{ROOT}/src/data/para/{lang}.json'))
        jobs += [(plain(l), voice, f'{out}/{i}-{n}.m4a') for i in ids for n, l in enumerate(text[i][1:])]
    print('문장', len(jobs), '개', flush=True)
    if make_new: asyncio.run(make(jobs))
    print('있는 파일', sum(os.path.exists(j[2]) for j in jobs), '/', len(jobs), flush=True)
    trim_all(jobs)

if __name__ == '__main__':
    assert plain('[0 There is only] one [1 cake].') == 'There is only one cake.'
    assert end_of(array.array('h', [0] * 2400 + [500] * 2400 + [0] * 24000)) == 4800 + 2880
    args = [a for a in sys.argv[1:] if a != '--trim-only']
    main(args or sys.exit(__doc__), '--trim-only' not in sys.argv)
