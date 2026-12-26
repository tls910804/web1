"""문장 음성의 0.6배 느린 파일(<id>.slow.m4a)을 Edge 목소리로 만들어요. 무료, 키 필요 없음.
보통 속도 목소리의 성별에 맞춰 그 언어 원어민 목소리로 만들어요 (영어: Leda·Kore 여자 → Ava, Iapetus 남자 → Andrew).
앱은 0.6배를 고르면 이 파일을 그대로 틀고, 0.8배는 보통 파일을 늘려서 틀어요.

실행:  python3 tools/audio/gen_edge_slow.py en        (영어 문장 전부. 다시 실행하면 안 된 것만)
       python3 tools/audio/gen_edge_slow.py en 5      (5개만 시험)
       python3 tools/audio/gen_edge_slow.py --test
"""
import asyncio, json, os, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
AUDIO = os.path.join(HERE, '..', '..', 'shorts-react', 'public', 'audio')
MANIFEST = os.path.join(AUDIO, 'manifest.json')
RATE = '-40%'  # 0.6배
# 언어별 원어민 목소리 (여자, 남자). 스페인어 카드는 스페인식(coger·vosotros)이라 es-ES
NATIVE = {'en': ('en-US-AvaMultilingualNeural', 'en-US-AndrewMultilingualNeural'),
          'ko': ('ko-KR-SunHiNeural', 'ko-KR-InJoonNeural'),
          'ja': ('ja-JP-NanamiNeural', 'ja-JP-KeitaNeural'),
          'zh': ('zh-CN-XiaoxiaoNeural', 'zh-CN-YunxiNeural'),
          'es': ('es-ES-ElviraNeural', 'es-ES-AlvaroNeural'),
          'id': ('id-ID-GadisNeural', 'id-ID-ArdiNeural'),
          'vi': ('vi-VN-HoaiMyNeural', 'vi-VN-NamMinhNeural')}
FEMALE = {'Leda', 'Kore'}
GEMINI = FEMALE | {'Iapetus'}
def edge_voice(lang, v): return NATIVE[lang][0 if v in FEMALE else 1]
PAR = 2  # 동시에 4개 (너무 많으면 Edge가 잠깐 막아요)


def todo(manifest, lang):
    """보통 속도가 Gemini 문장이고 아직 느린 파일이 없는 것"""
    out = []
    for k, e in manifest.items():
        l, text = k.split('|', 1)
        if l == lang and e.get('v') in GEMINI and not os.path.exists(os.path.join(AUDIO, e['f'] + '.slow.m4a')):
            out.append((k, text, e))
    return out


async def one(text, voice, dst):
    import edge_tts
    with tempfile.TemporaryDirectory() as d:
        mp3 = os.path.join(d, 'a.mp3')
        for n in range(3):  # Edge는 가끔 소리 없이 끝나요 → 잠깐 쉬고 다시 (무료라 한도 걱정 없음)
            try:
                await edge_tts.Communicate(text, voice, rate=RATE).save(mp3)
                if os.path.getsize(mp3) > 1000:
                    break
            except Exception as ex:  # noqa: BLE001
                err = ex
            await asyncio.sleep(3 * (n + 1))
        else:
            raise RuntimeError(f'소리를 못 받았어요: {err if "err" in dir() else "빈 파일"}')
        tmp = dst + '.tmp.m4a'
        subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '64000', mp3, tmp], check=True)
        os.replace(tmp, dst)


async def run(lang, limit):
    manifest = json.load(open(MANIFEST))
    rest = todo(manifest, lang)
    if limit:
        rest = rest[:limit]
    print(f'{lang}: 만들 파일 {len(rest)}개 ({NATIVE[lang][0]} · {NATIVE[lang][1]}, {RATE})')
    sem, made, fail = asyncio.Semaphore(PAR), [], []

    async def go(k, text, e):
        async with sem:
            try:
                await one(text, edge_voice(lang, e['v']), os.path.join(AUDIO, e['f'] + '.slow.m4a'))
                made.append(k)
            except Exception as ex:  # noqa: BLE001 — 하나 실패해도 나머지는 계속
                fail.append(k)
                print('  실패:', text[:40], str(ex)[:80])
            if (len(made) + len(fail)) % 50 == 0:
                print(f'  {len(made) + len(fail)}/{len(rest)}')

    await asyncio.gather(*(go(*t) for t in rest))
    # 느린 파일이 생긴 문장에 표시 (앱은 0.6배일 때만 이 파일을 틀어요)
    manifest = json.load(open(MANIFEST))
    for k in made:
        manifest[k]['s'] = 1
    with open(MANIFEST + '.tmp', 'w') as f:
        json.dump(manifest, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(MANIFEST + '.tmp', MANIFEST)
    print(f'끝! 만듦 {len(made)} · 실패 {len(fail)} (실패한 건 다시 실행하면 이어서)')


def test():
    m = {'en|A b.': {'f': 'x1', 'v': 'Leda'}, 'en|word': {'f': 'x2'}, 'ko|가.': {'f': 'x3', 'v': 'Iapetus'},
         'en|C d.': {'f': 'x4', 'v': 'Iapetus'}}
    t = todo(m, 'en')
    assert [x[0] for x in t] == ['en|A b.', 'en|C d.'] and edge_voice('en', t[1][2]['v']).startswith('en-US-Andrew') and edge_voice('ko', 'Kore') == 'ko-KR-SunHiNeural'
    print('ok edge-slow')


if __name__ == '__main__':
    a = sys.argv[1:]
    if a == ['--test']:
        test()
    elif a:
        asyncio.run(run(a[0], int(a[1]) if len(a) > 1 else 0))
    else:
        sys.exit(__doc__)
