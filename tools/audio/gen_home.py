"""첫 화면(index.html)에서 소리 내는 글을 Edge TTS로 미리 만들어요. 글을 바꿨으면 다시 실행해요.

사용: python3 tools/audio/gen_home.py   (pip install edge-tts, macOS afconvert)
파일 이름은 home/audio/<언어>-<글의 FNV-1a>.m4a 이고, index.html의 say()가 같은 식으로 찾아요.
"""
import ast, asyncio, html, json, os, re, subprocess, sys
import edge_tts

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(HERE + '/../..')
OUT = ROOT + '/home/audio'
# gen_edge.py는 import하면 바로 실행되니 VOICES 값만 읽어요
VOICES = ast.literal_eval(re.search(r'VOICES = (\{.*?\})', open(HERE + '/gen_edge.py').read(), re.S).group(1))


def fnv(s):
    h = 0x811c9dc5
    for b in s.encode():
        h = (h ^ b) * 0x01000193 & 0xffffffff
    return f'{h:08x}'


def texts():
    page = open(ROOT + '/index.html').read()
    i18n = json.loads(re.search(r'^const I18N=(.*);$', page, re.M).group(1))
    main = page[page.index('<main>'):page.index('</main>')]
    join = lambda lang, words: ('' if lang in ('ja', 'zh') else ' ').join(words)
    out = {('en', html.unescape(t)) for t in re.findall(r'data-say="([^"]*)"', main)}
    deck = main[main.index('<div class="deck"'):main.index('<div class="study"')]
    for lang, ws in re.findall(r'<div class="ws" lang="(\w+)">(.*?)</div>', deck):
        out.add((lang, join(lang, map(html.unescape, re.findall(r'<span class="w[^"]*">([^<]*)</span>', ws)))))
    for key, z in i18n.items():
        if key == '_flags':
            continue
        lang, hero = z['L'], z['hero']
        out.add((lang, ' '.join(hero['w'])))
        out.add((lang, re.sub(r'[?.!,]+$', '', hero['w'][hero['k'][0]])))
        out.add((lang, ' '.join(z['study']['w'])))
        out.update((lang, join(lang, c['w'])) for c in z['deck'])
    return sorted(out)


async def main():
    os.makedirs(OUT, exist_ok=True)
    jobs = texts()
    sem, streak, failed = asyncio.Semaphore(2), 0, []

    async def one(lang, text):
        nonlocal streak
        m4a = f'{OUT}/{lang}-{fnv(text)}.m4a'
        async with sem:
            if os.path.exists(m4a) or streak >= 10:
                return
            try:
                await edge_tts.Communicate(text, VOICES[lang]).save(m4a + '.mp3')
                subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '48000', '-c', '1', m4a + '.mp3', m4a + '.tmp'], check=True, capture_output=True)
                os.replace(m4a + '.tmp', m4a)
                streak = 0
            except Exception as e:
                streak += 1
                failed.append(text)
                print('FAIL', lang, text, repr(e)[:100])
            finally:
                if os.path.exists(m4a + '.mp3'):
                    os.remove(m4a + '.mp3')

    await asyncio.gather(*(one(*j) for j in jobs))
    missing = [j for j in jobs if not os.path.exists(f'{OUT}/{j[0]}-{fnv(j[1])}.m4a')]
    print('글', len(jobs), '· 없는 파일', len(missing), '· 안 쓰는 파일', len(set(os.listdir(OUT)) - {f'{l}-{fnv(t)}.m4a' for l, t in jobs}))
    if missing:
        sys.exit(1)


asyncio.run(main())
