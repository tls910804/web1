"""끝을 자른 문단 음성(para-out/trim)을 R2의 audio/para/에 올려요. 올린 것은 trim/.done에 적고, 다시 실행하면 이어서 올려요.

사용: python3 tools/audio/upload_para.py [--limit 10]   (wrangler 로그인 필요)
  Cloudflare 제한이 5분에 1,200번이라 5분마다 1,100개씩 올려요. 두 번 연달아 실패하면 멈춰요.
  같은 이름을 바꿔 올릴 땐 앱 ParaCard.tsx의 ?v= 숫자를 올려야 기기가 새로 받아요 (1년 캐시).
"""
import glob, json, os, subprocess, sys, tempfile, time

HERE = os.path.dirname(os.path.realpath(__file__))
TRIM = os.path.realpath(HERE + '/para-out/trim')
DONE = TRIM + '/.done'
REPO = os.path.dirname(os.path.dirname(os.path.dirname(TRIM)))[:-len('/tools')]
WR = REPO + '/ai-call-worker/node_modules/.bin/wrangler'
CHUNK, WINDOW = 1100, 305

def put(keys):
    with tempfile.NamedTemporaryFile('w', suffix='.json') as f:
        json.dump([{'key': 'audio/para/' + k, 'file': f'{TRIM}/{k}'} for k in keys], f); f.flush()
        r = subprocess.run([WR, 'r2', 'bulk', 'put', 'langshort-audio', '-f', f.name, '--content-type', 'audio/mp4', '--cache-control',
                            'public, max-age=31536000, immutable', '--remote', '--force', '--concurrency', '8'], capture_output=True, text=True, cwd=REPO + '/ai-call-worker')
    if r.returncode: print((r.stdout + r.stderr)[-600:], flush=True)
    return r.returncode == 0

def main(limit):
    level = {m['id']: ['입문', '초급', '중급', '고급'].index(m['level']) for m in json.load(open(HERE + '/../../shorts-react/src/data/para/index.json'))}
    done = set(open(DONE).read().split()) if os.path.exists(DONE) else set()
    todo = [os.path.relpath(p, TRIM) for p in glob.glob(TRIM + '/*/*.m4a')]
    todo = sorted((k for k in todo if k not in done), key=lambda k: (level[k.split('/')[1].rsplit('-', 1)[0]], k))[:limit]  # 쉬운 것부터
    print('올릴 파일', len(todo), '개', flush=True)
    bad = 0
    while todo:
        t, part = time.time(), todo[:CHUNK]
        if put(part):
            bad, todo = 0, todo[CHUNK:]
            with open(DONE, 'a') as f: f.write('\n'.join(part) + '\n')
            print(time.strftime('%H:%M'), '남은 파일', len(todo), flush=True)
        else:
            bad += 1
            if bad == 2: sys.exit('두 번 연달아 실패해서 멈췄어요. 다시 실행하면 이어서 올려요')
        if todo: time.sleep(max(0, WINDOW - (time.time() - t)))
    print('다 올렸어요', flush=True)

if __name__ == '__main__': main(int(sys.argv[sys.argv.index('--limit') + 1]) if '--limit' in sys.argv else None)
