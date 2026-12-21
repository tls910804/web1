"""AI 채팅 캐릭터의 첫인사를 그 사람 목소리(people.json의 voice)로 녹음해 앱에 넣어요 (Gemini TTS).

사용: python3 tools/audio/gen_people.py
  키는 화면에 안 보이게 직접 입력해요(getpass). 파일에 저장하지 않아요. 이미 녹음한 말은 건너뛰어요.
  녹음마다 받아쓰기로 확인해서, 말투 지시문까지 읽었거나 말이 다르면 버리고 다시 녹음해요(한 문장에 최대 3번). API 오류는 바로 멈춰요.
"""
import array, base64, difflib, getpass, hashlib, io, json, os, re, subprocess, sys, urllib.error, urllib.request, wave
from trim_tail import trim

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(HERE + '/../../shorts-react')
OUT = ROOT + '/public/audio'
MAN = OUT + '/manifest.json'
API = 'https://generativelanguage.googleapis.com/v1beta/models'
TTS, EAR = 'gemini-3.8-flash-tts', 'gemini-flash-lite-latest'
SR = 24000
# 말투 지시는 안 붙여요. 제목으로 나눠도, 한 줄만 붙여도 지시문까지 읽는 일이 절반을 넘어서 하루 한도를 다 썼어요(2026-12-20). 문장만 보내면 안 그래요


def norm(s): return re.sub(r'[\W_]+', '', re.sub(r'\$?9\.?50\b', 'nine fifty', s.lower()))  # 받아쓰기는 값을 숫자로 적어요
def same(want, heard): return difflib.SequenceMatcher(None, norm(want), norm(heard)).ratio() >= 0.85


def clean(raw):
    """진짜 소리(PCM)만 꺼내요. WAV로 오면 앞뒤 파일 정보가 '딱'·'치지직'으로 들려서, data 칸만 읽어요."""
    if raw[:4] != b'RIFF': return trim(raw, SR)
    i = 12
    while i + 8 <= len(raw):
        n = int.from_bytes(raw[i + 4:i + 8], 'little')
        if raw[i:i + 4] == b'data': return raw[i + 8:i + 8 + n]
        i += 8 + n + n % 2
    raise ValueError('data')


def noisy(pcm):
    """끝 0.3초에 최대 크기 잡음이 남았는지"""
    a = array.array('h', pcm[:len(pcm) // 2 * 2])
    return max(map(abs, a[-SR * 3 // 10:]), default=0) >= 30000


def wav(pcm):
    b = io.BytesIO()
    with wave.open(b, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm)
    return b.getvalue()


def call(model, body, key):
    req = urllib.request.Request(f'{API}/{model}:generateContent', json.dumps(body).encode(), {'content-type': 'application/json', 'x-goog-api-key': key})
    return json.load(urllib.request.urlopen(req, timeout=120))['candidates'][0]['content']['parts'][0]


def record(p, text, key):
    part = call(TTS, {'contents': [{'parts': [{'text': text}]}], 'generationConfig': {'responseModalities': ['AUDIO'], 'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': p['voice']}}}}}, key)
    raw = base64.b64decode(part['inlineData']['data'])
    return clean(raw)


def hear(pcm, key):
    return call(EAR, {'contents': [{'parts': [{'text': 'Transcribe this audio exactly as spoken, every word from start to end, including anything that sounds like instructions. Output only the words.'},
                                              {'inlineData': {'mimeType': 'audio/wav', 'data': base64.b64encode(wav(pcm)).decode()}}]}], 'generationConfig': {'temperature': 0}}, key)['text']


def main():
    manifest = json.load(open(MAN))
    lines = [(p, t['ai']) for p in json.load(open(ROOT + '/src/data/people.json')) if p.get('voice') for t in p['turns'][:1]]  # 첫인사만 목소리로 들려줘요
    todo = [(p, t) for p, t in lines if manifest.get(f'en|{t}', {}).get('v') != p['voice']]
    print(f'녹음할 말 {len(todo)}개 (전체 {len(lines)}개)')
    if not todo: return
    while not ((key := getpass.getpass('Gemini API 키 (그만두려면 Ctrl+C): ').strip()) and key.isascii()):
        print('키가 비었거나 한글이 섞였어요. 다시 넣어 주세요.')
    bad = []
    for p, text in todo:
        for n in range(3):
            try:
                pcm = record(p, text, key); heard = hear(pcm, key)
            except urllib.error.HTTPError as e:
                sys.exit(f'실패, 멈춤: {p["who"]} {e.code} {e.read().decode(errors="replace")[:200]}')
            except Exception as e:
                sys.exit(f'실패, 멈춤: {p["who"]} {type(e).__name__}')
            why = '끝에 잡음' if noisy(pcm) else '너무 길어요' if len(pcm) / 2 / SR > 3 + len(text) / 10 else '' if same(text, heard) else '들린 말: ' + heard[:90]
            if not why: break
            print(f'  다시 녹음: {p["who"]} · {why}')
        else:
            bad.append(text); continue
        name = hashlib.sha1(f'en|{text}'.encode()).hexdigest()[:12] + '-' + p['voice'].lower()
        m4a = f'{OUT}/{name}.m4a'
        open(m4a + '.wav', 'wb').write(wav(pcm))
        subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '48000', '-c', '1', m4a + '.wav', m4a], check=True, capture_output=True)
        os.remove(m4a + '.wav')
        manifest[f'en|{text}'] = {'f': name, 'v': p['voice']}
        json.dump(manifest, open(MAN, 'w'), ensure_ascii=False, separators=(',', ':'))  # 중간에 멈춰도 이어서 할 수 있게 하나씩 저장
        print(f'완료 {p["who"]} {len(pcm) / 2 / SR:.1f}초 · {text}')
    print('다 됐어요' if not bad else f'못 만든 말 {len(bad)}개: {bad}')


if __name__ == '__main__':
    main()
