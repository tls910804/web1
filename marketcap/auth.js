// 구글 로그인 + 관심 회사(★)를 계정(Firestore users/<uid>)에 저장해서 폰·PC에서 같이 보기
// app.js 와는 window.MCAuth(로그인·저장)와 'mc-auth' 이벤트(로그인 상태·계정에 저장된 목록)로만 이야기해요
import cfg from './fb-config.js?v=1';
const B = 'https://www.gstatic.com/firebasejs/11.10.0/';
if (cfg.apiKey) {
  const [{ initializeApp }, A, F] = await Promise.all(['firebase-app', 'firebase-auth', 'firebase-firestore'].map((n) => import(B + n + '.js')));
  const auth = A.getAuth(initializeApp(cfg)), db = F.getFirestore();
  let me = null;
  window.MCAuth = {
    login: () => A.signInWithPopup(auth, new A.GoogleAuthProvider()).catch((e) => console.warn(e)),
    logout: () => A.signOut(auth),
    save: (stars) => me && F.setDoc(F.doc(db, 'users', me.uid), { stars: [...stars].slice(0, 1000), updated: F.serverTimestamp() }).catch((e) => console.warn(e)),
  };
  A.onAuthStateChanged(auth, async (u) => {
    me = u;
    let cloud = [];
    if (u) try { cloud = (await F.getDoc(F.doc(db, 'users', u.uid))).data()?.stars || []; } catch (e) { console.warn(e); }
    dispatchEvent(new CustomEvent('mc-auth', { detail: { user: u && { name: u.displayName || u.email, photo: u.photoURL }, cloud } }));
  });
}
