// 구글 로그인 + 관심 회사(★)를 계정(Firestore users/<uid>)에 저장해서 폰·PC에서 같이 보기
// 로그인은 구글 원탭(GIS): 구글 창이 바로 떠요. GIS가 막히면 예전 Firebase 팝업으로.
// app.js 와는 window.MCAuth(로그인·버튼·저장)와 'mc-auth'(로그인 상태)·'mc-stars'(계정에 저장된 목록) 이벤트로만 이야기해요
import cfg from './fb-config.js?v=2';
const B = 'https://www.gstatic.com/firebasejs/11.10.0/';
const CLIENT = '709014211020-fapfdk378ss6ssfca62adi5bg5to2t01.apps.googleusercontent.com';
if (cfg.apiKey) {
  // 저장소(Firestore)는 가벼운 판을 쓰고, 로그인 확인이 이걸 기다리지 않게 따로 받아요
  const store = import(B + 'firebase-firestore-lite.js'); store.catch(() => {});
  const [{ initializeApp }, A] = await Promise.all(['firebase-app', 'firebase-auth'].map((n) => import(B + n + '.js')));
  const app = initializeApp(cfg), auth = A.getAuth(app);
  const ref = async (u) => { const F = await store; return [F, F.doc(F.getFirestore(app), 'users', u.uid)]; };
  // synced: 계정 목록을 받아 합친 뒤에만 저장해요. 먼저 저장하면 계정에 있던 ★을 덮어써요
  let me = null, gis = null, synced = false;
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
    save: async (stars) => {
      if (!me || !synced) return;
      const list = [...stars].slice(0, 1000);
      try { const [F, d] = await ref(me); await F.setDoc(d, { stars: list, updated: F.serverTimestamp() }); } catch (e) { console.warn(e); }
    },
  };
  A.onAuthStateChanged(auth, async (u) => {
    me = u; synced = false;
    // 이름은 바로 보여 주고, 계정에 저장된 목록은 받는 대로 합쳐요
    dispatchEvent(new CustomEvent('mc-auth', { detail: { user: u && { name: u.displayName || u.email, photo: u.photoURL } } }));
    if (u) try {
      const [F, d] = await ref(u), cloud = (await F.getDoc(d)).data()?.stars || [];
      if (me !== u) return;
      synced = true; dispatchEvent(new CustomEvent('mc-stars', { detail: cloud }));
    } catch (e) { console.warn(e); }
    // 로그아웃 상태면 오른쪽 위에 원탭 카드 (구글이 너무 자주 안 뜨게 알아서 조절)
    if (!u) (await gisReady)?.prompt();
  });
}
