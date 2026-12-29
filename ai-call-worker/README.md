# AI 전화 서버 (Cloudflare Worker)

AI 전화에서 사용자가 말할 때마다 AI(Gemini Flash-Lite)가 반응하며 다음 대사를 만들고, Google Chirp 3 HD 목소리로 읽어 보내는 작은 서버예요.
첫인사는 미리 만든 파일(`tools/audio/gen_call_chirp.py`)이에요. 서버가 없거나 실패하면 앱은 대본(미리 만든 음성)으로 이어가요.

## 운영 정책

| 항목 | 정한 값 | 이유 |
|---|---|---|
| 통화의 뼈대 | 대본(`calls.json`)의 흐름만 안내로 | AI가 사용자 말에 맞춰 자기 말로 이어가요 |
| AI가 말하는 때 | 사용자가 말하거나 고를 때마다 한 번 (첫인사 제외) | |
| AI 대답 | 영어 1~2문장(25단어 이하) + 한국어 뜻 | 마지막 차례엔 작별 인사 |
| 배우는 말 | `learn`(en·ko·ja·zh·es·id·vi) | 없으면 영어(AI 전화·예전 앱). 목소리는 영어만 만들어요. 앱보다 서버를 먼저 올려요: 예전 서버는 이 값을 몰라서 영어로 답해요 |
| 모델 | `gemini-flash-lite-latest` | 짧은 회화엔 충분하고 아주 싸요 (한 번에 0.1~0.2원) |
| AI 목소리 | Google Chirp 3 HD `en-US-Chirp3-HD-Kore` | 빠르고(0.3초 안팎) 한 번에 3원 안팎. 목소리를 못 만들면 글만 보내지 않고 대본으로 |
| 말 인식 | 브라우저 음성 인식(무료) | 지금과 같음 |
| 기기당 한도 | 하루 AI 대답 20번 | 통화 5~6번 분량 |
| 번역·할 말 추천 한도 | 하루 50번 (주소 150번) | 목소리가 없어 훨씬 싸서 따로 세요. 전체 한도는 같이 써요 |
| 같은 인터넷 주소 한도 | 하루 60번 | 기기 id를 지워 가며 쓰는 것 막기 |
| 전체 한도 | 하루 3,000번 | 갑자기 몰려도 하루 요금이 수천 원을 못 넘게 |
| 한도를 넘으면 | 대본으로만 진행 (앱엔 오류 없음) | |
| 사용자가 한 말 | 200자까지, 앞 대화 6줄까지만 보냄 | 요금과 악용 막기 |
| 받는 곳 | 배포 주소와 개발 미리보기 주소만 | 다른 사이트가 이 서버를 못 쓰게 |
| API 키 | Cloudflare 비밀 값으로만 보관 | 앱·저장소에는 절대 넣지 않아요 |

숫자는 `src/policy.ts`의 `POLICY`에서만 바꿔요. 프리미엄이 생기면 기기 한도를 프리미엄만 늘리면 돼요(로그인 필요).

## 처음 한 번 설정 (직접 해 주세요)

1. Cloudflare 무료 가입 → 터미널에서 `cd ai-call-worker && npm install && npx wrangler login`
2. 횟수 저장소 만들기: `npx wrangler kv namespace create LIMITS` → 나온 `id`를 `wrangler.toml`의 `REPLACE_WITH_KV_ID` 자리에 넣기
3. Google Cloud 콘솔에서 Text-to-Speech API 켜기 → API 키 만들기(그 API만 쓰게 제한) → `npx wrangler secret put GOOGLE_TTS_KEY`
   Gemini 키는 따로: Google AI Studio(aistudio.google.com/apikey)에서 같은 프로젝트로 만들기 → `npx wrangler secret put GEMINI_KEY`
4. 배포: `npm run deploy` → 나온 주소(예: `https://langshort-ai-call.xxx.workers.dev`)를 복사
5. 앱에 연결: `shorts-react/.env.production` 파일에 `VITE_CALL_API=복사한 주소` 한 줄 (개발용은 `.env.local`)
6. Google Cloud 결제에서 **예산 알림**(예: 월 1만 원)을 꼭 걸어 두기 — 마지막 안전장치예요

## 확인

- `npm test` — 정책(요청 검사·한도) 테스트
- `npm run check` — 타입 검사

# 그룹방 서버

모르는 사람끼리 최대 6명이 한 방에서 배우는 말로 얘기하는 서버예요. 언어(`learn`: en·ko·ja·zh·es·id·vi)마다 방이 따로예요. 값이 없으면(예전 앱) 영어 방, 모르는 값이면 400이에요. AI 서버와 따로예요(`wrangler.room.toml`, `src/room.ts`).
들어가면 빈자리가 있는 방에 무작위로 들어가요(지금 사람이 있는 방 먼저). [다른 방]을 누르면 사람이 있는 다른 방으로 옮겨요. 하루 한 번 무료(`ROOM.freeMoves`)이고 더 누르면 402를 줘서 앱이 프리미엄 안내를 띄워요(결제는 아직 없어요). 6자리가 차면 7일(`ROOM.keepMs`) 넘게 소식이 없는 사람 자리를 새 사람이 써요(앱은 방을 보는 동안 10분마다 알려요). 별명·자기소개(40자)·프로필 사진(앱이 192px JPEG로 줄여 보내요)은 같은 방 사람에게 보여요. 방은 닫히지 않고 대화도 남아요(들어올 때 최근 200개를 보내요). 탈퇴하거나 1년 동안 안 쓰면 그 사람이 쓴 말을 지워요. 숫자는 `ROOM`에서만 바꿔요.

1:1 대화: 그룹방에서 지금 접속한 사람에게 요청하고, 상대가 수락하면 두 사람만의 방(같은 Room)을 새로 열어 둘에게 자리표를 줘요. 7일(`ROOM.dmDays`) 뒤 닫혀요. 자리표는 각자 기기에 저장되고(대화 목록), 다른 폰에서 로그인하면 서버가 다시 줘요, 받지 않은 요청은 방이 잠들면 사라져요.

- `npm run room` — 내 컴퓨터에서 켜기(8789) · `test/room.html`에서 여러 명처럼 써 보기
- `npm run test:room` — 자동 시험
- 앱은 `VITE_ROOM_API`에 이 서버 주소가 있을 때만 그룹방을 보여 줘요. 개발용(`shorts-react/.env.development`)과 배포용(`.env.production`)에 있고, 아이폰 앱에서는 `src/lib/login.ts`가 꺼 둬요(구글 로그인이 앱으로 못 돌아와요)

안전 기능 (`src/desk.ts` 안전 창구, `src/filter.ts` 거르기, 숫자는 `SAFE`에서만 바꿔요)
- 신고: 그 말과 앞뒤 3줄, 또는 프로필을 30일 보관하고 자동으로 지워요. 신고한 사람은 기록에 안 남아요. 한 계정 하루 10번
- 차단: 계정끼리 서버에서 막아요(최대 1년). 앱에는 풀 때 쓰는 번호만 줘요
- 운영자: `서버 주소/admin`에서 비밀값을 넣고 신고 보기, 말·프로필 지우기, 7일·계속 막기, 풀기. 비밀값(`ADMIN_KEY`, 16자 이상)은 `npx wrangler secret put ADMIN_KEY -c wrangler.room.toml`로 직접 넣어요. 없으면 전부 거절해요
- 거르기: 욕설(7개 언어)과 전화번호·이메일·링크·메신저 아이디. 사진은 못 걸러요 → 신고와 운영자 삭제로
- 나이: 앱이 처음에 생년월일을 물어요. 서버에는 만 14세가 넘었다는 것만 남고, 안 넘었으면 계정을 바로 지워요
- 한계: 정지는 계정에 걸려서 탈퇴했다 와도 막히지만, 다른 구글 계정으로는 들어올 수 있어요. 나이도 속일 수 있어요

로그인 (`src/login.ts`, 구글)
- 이름과 이메일은 받지 않아요. 회원 번호는 서버만 아는 값과 섞은 해시로 바꿔서 계정 번호로 써요. 이 번호가 방과 안전 창구에서 '기기 번호' 자리에 들어가요.
- 서버만 아는 값은 `Accounts` 저장소 안에 있어요. 이 저장소를 지우면 정지와 차단이 모두 풀려요
- 돌아오는 주소(구글 콘솔에 똑같이 등록): `https://langshort-room.ai-call-worker.workers.dev/auth/google/callback`
- 비밀값은 직접 넣어요. 없으면 로그인하지 못했다고 알려 줘요

```bash
npx wrangler secret put GOOGLE_ID -c wrangler.room.toml
npx wrangler secret put GOOGLE_SECRET -c wrangler.room.toml
```

- 내 컴퓨터에서는 `npm run fake-login`(8791)을 같이 켜면 가짜 구글로 눌러 볼 수 있어요. `LOGIN_TEST`는 시험용이라 진짜 서버에는 절대 넣지 않아요
