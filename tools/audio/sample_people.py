"""AI 채팅 8명 목소리 샘플: 첫인사를 후보 목소리 2개씩(Google Chirp 3 HD)으로 만들고, 골라 듣는 페이지를 열어요.

사용: python3 tools/audio/sample_people.py
  키는 화면에 안 보이게 직접 입력해요(getpass). 파일에 저장하지 않아요. 이미 만든 샘플은 다시 만들지 않아요.
"""
import base64, getpass, html, json, os, subprocess, urllib.error, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(HERE + '/../..')
OUT = ROOT + '/참고자료/AI채팅-목소리-샘플'
PICK = {  # 앞이 추천, 뒤가 다른 후보
    'p-samantha': ['Leda', 'Laomedeia'], 'p-jake': ['Umbriel', 'Zubenelgenubi'],
    'p-olivia': ['Aoede', 'Achernar'], 'p-ethan': ['Charon', 'Iapetus'],
    'p-mia': ['Zephyr', 'Autonoe'], 'p-liam': ['Puck', 'Sadachbia'],
    'p-priya': ['Sulafat', 'Vindemiatrix'], 'p-noah': ['Fenrir', 'Orus'],
}
people = {p['id']: p for p in json.load(open(ROOT + '/shorts-react/src/data/people.json'))}


def make(key):
    for pid, voices in PICK.items():
        for v in voices:
            f = f'{OUT}/{pid}-{v}.mp3'
            if os.path.exists(f):
                continue
            req = urllib.request.Request(
                'https://texttospeech.googleapis.com/v1/text:synthesize?key=' + urllib.parse.quote(key),
                data=json.dumps({'input': {'text': people[pid]['turns'][0]['ai']}, 'voice': {'languageCode': 'en-US', 'name': f'en-US-Chirp3-HD-{v}'}, 'audioConfig': {'audioEncoding': 'MP3'}}).encode(),
                headers={'content-type': 'application/json'})
            try:
                audio = base64.b64decode(json.load(urllib.request.urlopen(req, timeout=30))['audioContent'])
            except urllib.error.HTTPError as e:
                print('실패, 멈춤:', pid, v, e.code, e.read().decode(errors='replace')[:200]); return False  # 다시 시도하지 않아요
            except Exception as e:
                print('실패, 멈춤:', pid, v, type(e).__name__); return False
            open(f, 'wb').write(audio)
            print('완료', people[pid]['who'], v)
    return True


def page():
    rows = ''
    for pid, voices in PICK.items():
        p = people[pid]
        au = ''.join(f'<label><span>{"①②"[i]} {v}{" · 추천" if i == 0 else ""}</span><audio controls preload="none" src="{pid}-{v}.mp3"></audio></label>' for i, v in enumerate(voices))
        rows += f'<section><img src="../../shorts-react/public/people/{pid}.webp" alt=""><div><h2>{p["who"]} <small>{p["role"]} · {p["traits"][0]}</small></h2><p>{html.escape(p["turns"][0]["ai"])}</p>{au}</div></section>'
    open(OUT + '/index.html', 'w').write('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>8명 목소리 샘플</title><style>body{margin:0 auto;max-width:680px;padding:24px 16px;font-family:Pretendard,-apple-system,sans-serif;background:#f6f7fb;color:#16181d}h1{font-size:24px}section{display:flex;gap:16px;background:#fff;border-radius:20px;padding:16px;margin:12px 0}img{width:96px;height:122px;object-fit:cover;border-radius:14px;flex:none}section>div{min-width:0;flex:1}h2{font-size:18px;margin:0}small{font-size:13px;font-weight:400;color:#667}p{margin:6px 0 10px;font-size:14px;line-height:1.5}label{display:flex;align-items:center;gap:10px;margin-top:6px;font-size:13px}label span{width:130px;flex:none}audio{flex:1;min-width:0;height:36px}</style><h1>8명 목소리 샘플</h1>' + rows + '<script>addEventListener("play",e=>document.querySelectorAll("audio").forEach(a=>a!==e.target&&a.pause()),true)</script></html>')


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    while not (key := getpass.getpass('Google Cloud API 키 (AIza로 시작, 그만두려면 Ctrl+C): ').strip()).startswith('AIza'):
        print('AIza로 시작하는 키가 아니에요. 아무것도 보내지 않았어요. 다시 넣어 주세요.')
    ok = make(key)
    page()
    if ok:
        subprocess.run(['open', OUT + '/index.html'])
    print('다 됐어요' if ok else '여기까지 만들었어요')
