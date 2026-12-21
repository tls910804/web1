"""AI 채팅 8명, 일반인처럼 편한 말투 샘플: 첫인사를 Gemini TTS로 만들고 앞서 만든 Chirp 샘플(sample_people.py)과 나란히 들어요.

사용: python3 tools/audio/sample_people_casual.py
  키는 화면에 안 보이게 직접 입력해요(getpass). 파일에 저장하지 않아요. 이미 만든 샘플은 다시 만들지 않아요.
"""
import base64, getpass, html, json, os, subprocess, time, urllib.error, urllib.request, wave
from sample_people import OUT, PICK, people

MODEL = 'gemini-3.8-flash-tts'
BASE = ('An ordinary person in their twenties or thirties sending a quick voice message on their phone, NOT a voice actor, announcer or assistant. '
        'Unpolished, relaxed, slightly imperfect everyday speech: casual mumbling on small words, natural uneven rhythm, no projected or smiling "presenter" voice. '
        'Normal quick native pace, no long pauses')
WHO = {  # 목소리와 그 사람만의 말투
    'p-samantha': ('Leda', 'Close friend, a bit impatient and giggly, half shouting over a busy cafe line'),
    'p-jake': ('Zubenelgenubi', 'Laid-back surfer barista, a little sleepy and slow to get going, friendly'),
    'p-olivia': ('Aoede', 'Young shop clerk, soft and friendly, chatting across the counter'),
    'p-ethan': ('Umbriel', 'Easygoing coworker leaning over your desk, low energy, dry'),
    'p-mia': ('Zephyr', 'Outdoorsy tour guide talking to one person, upbeat but normal volume'),
    'p-liam': ('Puck', 'Young hostel guy, talks fast, jokey, a bit all over the place'),
    'p-priya': ('Achernar', 'Kind neighbourhood pharmacist, quiet and caring, at normal talking volume'),
    'p-noah': ('Achird', 'Gym trainer greeting a newcomer, warm and energetic but not shouting'),
}


def tts(pid, key):
    voice, style = WHO[pid]
    prompt = f"### DIRECTOR'S NOTES (do not read aloud)\n{BASE}. {style}.\n\n#### TRANSCRIPT (read only this)\n{people[pid]['turns'][0]['ai']}"
    req = urllib.request.Request(
        f'https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent',
        json.dumps({'contents': [{'parts': [{'text': prompt}]}], 'generationConfig': {'responseModalities': ['AUDIO'], 'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': voice}}}}}).encode(),
        {'content-type': 'application/json', 'x-goog-api-key': key})
    return base64.b64decode(json.load(urllib.request.urlopen(req, timeout=120))['candidates'][0]['content']['parts'][0]['inlineData']['data'])


def make(key):
    for pid in WHO:
        f = f'{OUT}/{pid}-casual.m4a'
        if os.path.exists(f):
            continue
        t = time.time()
        try:
            pcm = tts(pid, key)
        except urllib.error.HTTPError as e:
            print('실패, 멈춤:', pid, e.code, e.read().decode(errors='replace')[:200]); return False  # 다시 시도하지 않아요
        except Exception as e:
            print('실패, 멈춤:', pid, type(e).__name__); return False
        took = time.time() - t
        with wave.open(f + '.wav', 'wb') as w:  # 24kHz 16비트 모노
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000); w.writeframes(pcm)
        subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '64000', '-c', '1', f + '.wav', f], check=True)
        os.remove(f + '.wav')
        print(f'완료 {people[pid]["who"]} ({took:.1f}초 걸림)')  # 실제 대화 답장에 쓸 만큼 빠른지 보려고
    return True


def page():
    s = open(OUT + '/index.html').read()
    head = s[:s.index('<h1>')]
    rows = ''
    for pid, (voice, _) in WHO.items():
        p = people[pid]
        rows += (f'<section><img src="../../shorts-react/public/people/{pid}.webp" alt=""><div><h2>{p["who"]} <small>{p["role"]}</small></h2><p>{html.escape(p["turns"][0]["ai"])}</p>'
                 f'<label><span><b>새 샘플</b> · 편한 말투</span><audio controls preload="none" src="{pid}-casual.m4a"></audio></label>'
                 f'<label><span>아까 1번</span><audio controls preload="none" src="{pid}-{PICK[pid][0]}.mp3"></audio></label></div></section>')
    open(OUT + '/casual.html', 'w').write(head + '<h1>편한 말투 샘플</h1>' + rows + s[s.index('<script>'):])


if __name__ == '__main__':
    while not ((key := getpass.getpass('Gemini API 키 (그만두려면 Ctrl+C): ').strip()) and key.isascii()):
        print('키가 비었거나 한글이 섞였어요. 다시 넣어 주세요.')
    ok = make(key)
    page()
    if ok:
        subprocess.run(['open', OUT + '/casual.html'])
    print('다 됐어요' if ok else '여기까지 만들었어요')
