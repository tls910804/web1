// 메일·캘린더로 만들기에 쓰는 구글 로그인 설정.
// Google Cloud Console → Google Auth Platform → 클라이언트 → "웹 애플리케이션" 의 클라이언트 ID를 넣으면 버튼이 나타나요.
// 승인된 JavaScript 원본에는 https://langshorts.com 을 넣어요. 클라이언트 ID는 공개돼도 되는 값이고, 보안 비밀번호는 쓰지 않아요.
// mail: false 로 두면 캘린더만 요청해요(심사가 훨씬 가벼워요).
self.GOOGLE_CFG = { clientId: '300384223107-njdvdoj8fs74df5tu221mqt82dtl6eqs.apps.googleusercontent.com', mail: true };
