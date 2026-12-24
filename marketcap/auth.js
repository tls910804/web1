// 구글 로그인 + 관심 회사(★)를 계정(Firestore users/<uid>)에 저장해서 폰·PC에서 같이 보기
// 로그인은 구글 원탭(GIS): 구글 창이 바로 떠요. GIS가 막히면 예전 Firebase 팝업으로.
// app.js 와는 window.MCAuth(로그인·버튼·저장)와 'mc-auth' 이벤트(로그인 상태·계정에 저장된 목록)로만 이야기해요
import cfg from './fb-config.js?v=2';
const B = 'https://www.gstatic.com/firebasejs/11.10.0/';
const CLIENT = '709014211020-fapfdk378ss6ssfca62adi5bg5to2t01.apps.googleusercontent.com';
if (cfg.apiKey) {
  const [{ initializeApp }, A, F] = await Promise.all(['firebase-app', 'firebase-auth', 'firebase-firestore'].map((n) => import(B + n + '.js')));
  const auth = A.getAuth(initializeApp(cfg)), db = F.getFirestore();
  let me = null, gis = null;
  // 원탭에서 받은 구글 토큰으로 Firebase에 로그인
  const onCred = (r) => A.signInWithCredential(auth, A.GoogleAuthProvider.credential(r.credential)).catch((e) => console.warn(e));
  const gisReady = new Promise((ok) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => { gis = google.accounts.id; gis.initialize({ client_id: CLIENT, callback: onCred, use_fedcm_for_prompt: true, cancel_on_tap_outside: true }); ok(gis); };
    s.onerror = () => ok(null);
    document.head.append(s);
  });
  window.MCAuth = {
    login: () => A.signInWithPopup(auth, new A.GoogleAuthProvider()).catch((e) => console.warn(e)),
    logout: () => { gis?.disableAutoSelect(); return A.signOut(auth); },
    // 구글 공식 로그인 버튼을 el 안에 그려요. GIS가 없으면 false
    button: async (el, locale, wide) => {
      const g = await gisReady; if (!g || !el) return false;
      g.renderButton(el, { theme: 'outline', shape: 'rectangular', size: wide ? 'large' : 'medium', text: wide ? 'continue_with' : 'signin', locale });
      return true;
    },
    token: () => me?.getIdToken(),
    save: (stars) => me && F.setDoc(F.doc(db, 'users', me.uid), { stars: [...stars].slice(0, 1000), updated: F.serverTimestamp() }).catch((e) => console.warn(e)),
  };
  A.onAuthStateChanged(auth, async (u) => {
    me = u;
    let cloud = [];
    if (u) try { cloud = (await F.getDoc(F.doc(db, 'users', u.uid))).data()?.stars || []; } catch (e) { console.warn(e); }
    dispatchEvent(new CustomEvent('mc-auth', { detail: { user: u && { name: u.displayName || u.email, photo: u.photoURL }, cloud } }));
    // 로그아웃 상태면 오른쪽 위에 원탭 카드 (구글이 너무 자주 안 뜨게 알아서 조절)
    if (!u) (await gisReady)?.prompt();
  });
}
