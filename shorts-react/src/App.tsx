import { useEffect, useRef, useState } from 'react';
import { tt } from './i18n';
import { FONT_SIZES } from './constants';
import { Icon } from './components/Icon';
import { Layer } from './components/Layer';
import { TAB_SCREENS, TabBar } from './components/TabBar';
import { Toast } from './components/Toast';
import { loadCards } from './lib/cards';
import { PLACES } from './lib/course';
import { NATIVE_LANGS, ON_LANGS } from './data';
import { dueNotifications, syncPush } from './lib/notify';
import { useActions } from './lib/useActions';
import { speechOk } from './lib/speech';
import { langTag } from './lib/text';
import { streakOf } from './lib/srs';
import { useStore } from './store';
import { useUi } from './ui';
import { Add } from './screens/Add';
import { All } from './screens/All';
import { Feed } from './screens/Feed';
import { LevelTest } from './screens/LevelTest';
import { Paragraph } from './screens/Paragraph';
import { Onboarding } from './screens/Onboarding';
import { Review, ReviewDone } from './screens/Review';
import { Saved } from './screens/Saved';
import { Settings } from './screens/Settings';
import { Splash } from './screens/Splash';
import { Stats } from './screens/Stats';
import { StreakBroken } from './screens/Streak';
import { Study } from './screens/Study';
import { Call } from './screens/Call'; // AI 전화 숨김 중: SurpriseCall 다시 import
import { Chat } from './screens/Chat';
import { Rest } from './screens/Rest';
import { cameTo } from './lib/login';
import { StoryScreen } from './screens/Story';
import { Sub } from './screens/Sub';
import { Vocab } from './screens/Vocab';

export function App() {
  const { state, set, saveFailed, retrySave } = useStore();
  const { screen, go, toast, openDialog, setStreakWas } = useUi();
  const [online, setOnline] = useState(navigator.onLine !== false);
  const stateRef = useRef(state);
  stateRef.current = state;
  const { exportData } = useActions();
  const exportRef = useRef(exportData); // 창이 열린 뒤에도 그때의 최신 상태를 내보내도록
  exportRef.current = exportData;

  // 배우는 언어와 저장해 둔 문장의 언어, AI 전화·채팅에서 밑줄 그을 영어 문장을 받는다
  const need = [...new Set([...state.learn, ...state.saved.map((x) => x.card.lang), ...(screen === 'call' || screen === 'chat' ? ['en'] : [])])].sort().join();
  useEffect(() => {
    if (need) loadCards(need.split(',')).then((changed) => { if (changed) set({}); }); // 상태를 새로 만들어 목록을 다시 세게 해요
  }, [need, online, set]);

  // 화면 언어: 글꼴(styles.css의 --f-ui)과 화면 읽어 주기가 이걸 봐요
  useEffect(() => { document.documentElement.lang = langTag(state.native); }, [state.native]);

  // 화면 테마 · 글자 크기
  useEffect(() => {
    const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    const apply = () => {
      const t = state.theme === 'system' ? (mq?.matches ? 'dark' : 'light') : state.theme;
      document.documentElement.dataset.theme = t;
      document.documentElement.style.setProperty('--fs', String(FONT_SIZES[state.fontSize].v));
    };
    apply();
    mq?.addEventListener?.('change', apply);
    return () => mq?.removeEventListener?.('change', apply);
  }, [state.theme, state.fontSize]);

  // 모바일 브라우저는 하단 도구 모음이 접히고 펴지면서 화면 크기가 바뀌므로, 실제로 보이는 영역에 맞춘다.
  useEffect(() => {
    const fit = () => {
      const v = window.visualViewport;
      const root = document.documentElement.style;
      root.setProperty('--vh', `${v ? v.height : window.innerHeight}px`);
      root.setProperty('--vt', `${v ? v.offsetTop : 0}px`);
    };
    fit();
    window.addEventListener('resize', fit);
    window.addEventListener('orientationchange', fit);
    window.visualViewport?.addEventListener('resize', fit);
    window.visualViewport?.addEventListener('scroll', fit);
    if (speechOk() && speechSynthesis.getVoices) speechSynthesis.getVoices();
    return () => {
      window.removeEventListener('resize', fit);
      window.removeEventListener('orientationchange', fit);
      window.visualViewport?.removeEventListener('resize', fit);
      window.visualViewport?.removeEventListener('scroll', fit);
    };
  }, []);

  // 오프라인 안내
  useEffect(() => {
    const on = () => { setOnline(true); toast(tt('다시 연결됐어요')); };
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, [toast]);

  // 알림: 앱을 다시 열었을 때 시각이 지났으면 한 번만 띄운다
  useEffect(() => {
    const check = () => {
      const notified = dueNotifications(stateRef.current);
      if (notified) set({ notified });
    };
    // 앱을 닫을 때 알림 서버에 복습 시각 등을 맞춰 둬요
    const onVis = () => { if (!document.hidden) check(); else syncPush(stateRef.current); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [set]);
  useEffect(() => { syncPush(stateRef.current); }, [state.notify.morning, state.notify.evening]);

  // 저장 공간이 꽉 차면 알려 준다
  useEffect(() => {
    if (!saveFailed) return;
    openDialog(tt('저장하지 못했어요'), tt('브라우저 저장 공간이 꽉 찼거나 비공개 모드일 수 있어요. 이 화면을 닫으면 방금 바꾼 내용이 사라질 수 있으니 파일로 내보내 두세요.'), [
      { label: tt('다시 시도'), kind: 'light', fn: () => { if (retrySave()) toast(tt('저장했어요')); } },
      { label: tt('파일로 내보내기'), kind: 'dark', fn: () => exportRef.current() },
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saveFailed]);

  // 시작: 스플래시 뒤에 온보딩 또는 둘러보기. 연속 기록이 끊겼으면 안내 화면을 먼저 보여 준다.
  useEffect(() => {
    let off = false;
    // 상세페이지 '시작하기'(?start&native=&learn=)로 처음 온 사람은 온보딩 없이 바로 둘러보기로
    const q = new URLSearchParams(location.search);
    let ready = state.onboarded, learn = state.learn;
    if (q.has('start')) {
      if (!ready) {
        const native = NATIVE_LANGS.includes(q.get('native') || '') ? q.get('native')! : state.native;
        learn = (q.get('learn') || '').split(',').filter((c) => ON_LANGS.includes(c) && c !== native);
        if (!learn.length) learn = [native === 'en' ? 'ko' : 'en'];
        const places = (q.get('places') || '').split(',').filter((id) => PLACES.some((p) => p.id === id)); // 소개 페이지에서 고른 쓸 곳
        set({ onboarded: true, native, learn, places });
        ready = true;
      }
      history.replaceState(null, '', location.pathname + location.hash);
    }
    // 쓰던 사람은 문장을 다 받을 때까지 시작 화면을 보여 준다 (못 받으면 둘러보기에서 안내해요)
    Promise.all([new Promise((r) => setTimeout(r, 1100)), ready && loadCards(learn)]).then(() => {
      if (off) return;
      const s = stateRef.current;
      if (!s.onboarded) { go('onboarding'); return; }
      // 연속 일수는 공부 기록(streakOf) 하나로 세요. state.streak은 "지난번 열었을 때의 연속 일수"로만 써서 끊김을 알아채요
      const now = streakOf(s.log);
      if (cameTo) go(cameTo); // 로그인하고 돌아왔어요
      else if (s.streak > 0 && !now) {
        setStreakWas(s.streak);
        set({ best: Math.max(s.best || 0, s.streak), streak: 0 });
        go('streak');
      } else {
        if (now !== s.streak) set({ streak: now, best: Math.max(s.best || 0, now) });
        go('feed');
      }
      const notified = dueNotifications(stateRef.current);
      if (notified) set({ notified });
      syncPush(stateRef.current);
    });
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="app" id="app">
      {screen === 'splash' && <Splash />}
      {screen === 'onboarding' && <Onboarding />}
      {screen === 'all' && <All />}
      {screen === 'feed' && <Feed />}
      {screen === 'shorts' && <Feed onlyVideo overlay />}
      {screen === 'shorts2' && <Feed onlyVideo overlay />}
      {screen === 'para' && <Paragraph />}
      {screen === 'level' && <LevelTest />}
      {screen === 'saved' && <Saved />}
      {screen === 'stats' && <Stats />}
      {screen === 'settings' && <Settings />}
      {screen === 'sub' && <Sub />}
      {screen === 'review' && <Review />}
      {screen === 'review-done' && <ReviewDone />}
      {screen === 'add' && <Add />}
      {screen === 'streak' && <StreakBroken />}
      {screen === 'study' && <Study />}
      {screen === 'rest' && <Rest />}
      {screen === 'story' && <StoryScreen />}
      {screen === 'call' && <Call />}
      {screen === 'chat' && <Chat />}
      {screen === 'vocab' && <Vocab />}

      {!online && (
        <div className="net"><Icon name="offline" /><span><b>{tt('오프라인이에요')}</b>{tt('저장한 문장과 복습은 그대로 쓸 수 있어요')}</span></div>
      )}
      {TAB_SCREENS.includes(screen) && <TabBar />}
      {/* AI 전화 숨김 중: <SurpriseCall /> */}
      <Toast />
      <Layer />
    </div>
  );
}
