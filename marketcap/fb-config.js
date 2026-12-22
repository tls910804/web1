// Firebase 웹 설정 (Firebase 콘솔 → 프로젝트 설정 → 내 앱 → marketcap-web 의 firebaseConfig 를 그대로 붙여 넣기)
// 웹 설정값은 원래 방문자 브라우저에 공개되는 값이에요. 데이터는 Firestore 보안 규칙(자기 문서만)으로 지켜요.
// apiKey 가 비어 있으면 로그인 버튼이 안 보이고, 관심 회사는 지금처럼 이 기기에만 저장돼요.
export default {
  apiKey: "AIzaSyABoay-dyr2v0POqI6PsjhJk2m_XZhLVKU",
  authDomain: "langshorts-marketcap.firebaseapp.com",
  projectId: "langshorts-marketcap",
  appId: "1:709014211020:web:227686200edd2d692d3569",
};
