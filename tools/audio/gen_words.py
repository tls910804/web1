"""단어장(src/data/vocab)의 단어와 예문 음성을 Edge TTS로 만들어 manifest에 더해요. 이미 있는 음성은 건드리지 않아요.

사용: python3 tools/audio/gen_words.py [--limit 3]
  느리게 듣기는 앱이 재생 속도(0.8×, 0.6×)로 처리해서 느린 파일은 만들지 않아요.
  비공식 서비스라 갑자기 막힐 수 있고, 앱을 공개·수익화하면 약관 위험이 있어요 (gen_edge.py와 같음).
  --limit N: 언어마다 N개만 tools/audio/sample/에 만들어 들어 봐요 (앱 파일은 그대로).
"""
import asyncio, hashlib, json, os, subprocess, sys
import edge_tts

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(HERE + '/../../shorts-react')
LIMIT = int(sys.argv[sys.argv.index('--limit') + 1]) if '--limit' in sys.argv else None
OUT = HERE + '/sample' if LIMIT else ROOT + '/public/audio'
VOICES = {'en': 'en-US-AriaNeural', 'ko': 'ko-KR-SunHiNeural', 'ja': 'ja-JP-NanamiNeural', 'zh': 'zh-CN-XiaoxiaoNeural',
          'es': 'es-ES-ElviraNeural', 'id': 'id-ID-GadisNeural', 'vi': 'vi-VN-HoaiMyNeural'}  # gen_edge.py와 같은 목소리
PAR = 4  # 동시에 만드는 수 (너무 많으면 Edge가 잠깐 막아요)

async def edge(text, voice, m4a):
    """음성 하나를 만들어요. Edge는 가끔 빈 소리를 줘서 3번까지 다시 해요"""
    mp3 = m4a + '.mp3'
    for n in range(3):
        try:
            await edge_tts.Communicate(text, voice).save(mp3)
            p = await asyncio.create_subprocess_exec('afconvert', '-f', 'm4af', '-d', 'aac', '-b', '48000', '-c', '1', mp3, m4a + '.tmp',
                                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            if await p.wait(): raise RuntimeError('afconvert')
            os.replace(m4a + '.tmp', m4a)
            return
        except Exception:
            if n == 2: raise
            await asyncio.sleep(4 * (n + 1))
        finally:
            if os.path.exists(mp3): os.remove(mp3)

async def make(jobs):
    """jobs: (글, 목소리, 파일). 이미 있으면 건너뛰고, 10개 연달아 실패하면 멈춰요. 다시 실행하면 이어서"""
    todo, bad, done = iter([j for j in jobs if not os.path.exists(j[2])]), 0, 0
    async def work():
        nonlocal bad, done
        for text, voice, m4a in todo:
            if bad >= 10: return
            try:
                await edge(text, voice, m4a); bad = 0
            except Exception as e:
                bad += 1; print('실패:', voice, text[:40], repr(e)[:100], flush=True)
            done += 1
            if done % 200 == 0: print(done, flush=True)
    await asyncio.gather(*(work() for _ in range(PAR)))
    if bad >= 10: print('연달아 실패해서 멈췄어요', flush=True)

def fid(lang, text): return hashlib.sha1(f'{lang}|{text}'.encode()).hexdigest()[:12]

async def main():
    os.makedirs(OUT, exist_ok=True)
    mpath = ROOT + '/public/audio/manifest.json'
    manifest = json.load(open(mpath))
    jobs = []
    for lang in VOICES:
        # 단어와 예문은 내 언어가 달라도 같아서 아무 파일이나 하나만 봐요
        rows = [w for ws in json.load(open(f"{ROOT}/src/data/vocab/{lang}-{'ko' if lang == 'en' else 'en'}.json")).values() for w in ws]
        texts = [t for w in rows for t in (w[0], w[2])]
        new = [t for t in dict.fromkeys(texts) if f'{lang}|{t}' not in manifest]
        jobs += [(lang, t) for t in (new[:LIMIT] if LIMIT else new)]
    print('만들 음성', len(jobs), '개', flush=True)
    path = lambda l, t: f'{OUT}/{fid(l, t)}.m4a'
    await make([(t, VOICES[l], path(l, t)) for l, t in jobs])
    made = [(l, t) for l, t in jobs if os.path.exists(path(l, t))]
    if LIMIT: print('테스트:', OUT, '에서 들어 보세요'); return
    manifest = json.load(open(mpath))  # 오래 걸리니 그 사이 바뀐 것까지 다시 읽어요
    for l, t in made: manifest.setdefault(f'{l}|{t}', {'f': fid(l, t)})
    with open(mpath + '.tmp', 'w') as f: json.dump(manifest, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(mpath + '.tmp', mpath)
    print('manifest에 더함', len(made), '/', len(jobs))

if __name__ == '__main__': asyncio.run(main())
