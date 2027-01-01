import { IN_APP, MODES, PREMIUM_ON } from '../constants';
import { tt, uiLang } from '../i18n';
import { Icon } from '../components/Icon';
import { SheetHead } from '../components/Layer';
import { Group, Note, Row, ToggleRow } from '../components/Rows';
import { notifySummary } from '../lib/notify';
import { lang } from '../lib/text';
import { useStore } from '../store';
import { useUi } from '../ui';
import { NATIVE_SHOWN, SHOWN_LANGS } from '../data';
import { API } from '../lib/login';
import { Account, openDoc, Quit } from './Account';
import { useLangPick } from './LangPickers';
import { Flag, byOrder } from '../components/Flag';

export const Code = ({ c }: { c: string }) => {
  const col = 'var(--sub)'; // 흑백 톤: 언어마다 색을 따로 주지 않아요
  return <span className="lg-code" style={{ color: col, background: `color-mix(in srgb, ${col} 13%, transparent)` }}>{c.toUpperCase()}</span>;
};

/** 언어 설정 시트: 마이 언어 카드에서 누른 쪽만 보여줘요. 배울 언어(여러 개) / 내 언어(하나), 온보딩과 같은 국기 카드 */
function LangSheet({ tab }: { tab: 'learn' | 'native' }) {
  const { state } = useStore();
  const { closeLayer } = useUi();
  const { setNative, toggleLearn } = useLangPick();
  const dev = navigator.language.slice(0, 2);
  const items = [...(tab === 'native' ? NATIVE_SHOWN : SHOWN_LANGS)].sort(byOrder).filter((l) => tab === 'native' || l.code !== state.native);
  return (
    <div className="lg-sheet">
      <div className="grab" />
      <div className="lg-hd"><h3>{tab === 'learn' ? tt('배울 언어') : tt('내 언어')}</h3><button onClick={closeLayer}>{tt('완료')}</button></div>
      <small className="lg-s">{tab === 'learn' ? tt('이 언어 문장이 나와요 · 여러 개 골라도 돼요') : tt('뜻과 설명, 앱 글자가 이 언어로 나와요 · 하나만')}</small>
      <div className={`lg-flags${tab === 'native' ? ' one' : ''}`}>
        {items.map((l) => {
          const on = tab === 'learn' ? state.learn.includes(l.code) : l.code === state.native;
          const main = tab === 'learn' ? tt(l.ko) : l.name.replace('Bahasa ', '');
          const sub = tab === 'learn' ? l.name.replace('Bahasa ', '') : l.code === dev ? tt('기기 언어') : tt(l.ko);
          return (
            <button key={l.code} className={on ? 'on' : ''} onClick={() => (tab === 'learn' ? toggleLearn(l.code) : setNative(l.code))}>
              <Flag code={l.code} size={28} />
              <span className="nm"><b>{main}</b><small>{sub}</small></span>
              <span className="ck">{on && <Icon name="check" />}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** 결과가 있으면(0 이상) 다시 보기, 없거나 권하기만 했으면(-1) 보기 */
const levelText = (at = -1) => (at >= 0 ? tt('실력 테스트 다시 보기') : tt('실력 테스트 보기'));

/** 배울 언어가 여럿일 때 어느 언어의 실력 테스트를 볼지 골라요 */
export function LevelSheet() {
  const { state } = useStore();
  const { openLevel } = useUi();
  return (
    <div className="lg-sheet">
      <SheetHead title={tt('어떤 언어를 테스트할까요?')} />
      <div className="lg-flags">
        {state.learn.map((c) => (
          <button key={c} onClick={() => openLevel(c)}>
            <Flag code={c} size={28} />
            <span className="nm"><b>{tt(lang(c).ko)}</b><small>{levelText(state.testAt[c])}</small></span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** 마이: 이름과 지금 값만 한 줄씩 */
export function Settings() {
  const { state, set } = useStore();
  const { openSub, go, toast, openSheet, openLevel } = useUi();
  const dark = state.theme === 'system' ? !!window.matchMedia?.('(prefers-color-scheme: dark)').matches : state.theme === 'dark';
  const soon = () => toast(tt('프리미엄은 준비 중이에요'));
  return (
    <section className="screen"><div className="page nu">
      <div className="nu-head"><button className="rb" aria-label={tt('뒤로')} onClick={() => go('all')}><Icon name="back" /></button></div>
      <h2 className="nu-big">{tt('마이')}</h2>
      {API && <Account />}
      {/* shortcut: 결제가 아직 없어서 버튼은 안내만 띄움, 결제 붙일 때 연결 */}
      {PREMIUM_ON && <div className="my-pro">
        <div className="top"><span className="lb">PREMIUM</span><span className="pill">{tt('연 이용권 7일 무료')}</span></div>
        <h3>{tt('AI 채팅은 더 많이,')}<br />{tt('새 단어는 끝까지')}</h3>
        <ul>
          {[tt('AI 채팅 답 하루 40번'), tt('번역·할 말 추천 하루 150번'), tt('새 단어 제한 없이')].map((s) => (
            <li key={s}><span className="ck"><Icon name="check" /></span>{s}</li>
          ))}
        </ul>
        <div className="bot">
          <div className="price"><b>9,900</b><small>{tt('원 / 월')}</small><span>{tt('1년 59,000원 · 한 달 약 4,900원')}</span></div>
          <button onClick={soon}>{tt('시작하기')}</button>
        </div>
      </div>}

      <Group>
        <Row label={tt('내 언어')} value={tt(lang(state.native).ko)} onClick={() => openSheet(<LangSheet tab="native" />)} />
        <Row label={tt('배울 언어')} value={state.learn.length ? state.learn.map((c) => tt(lang(c).ko)).join(', ') : tt('골라 주세요')} onClick={() => openSheet(<LangSheet tab="learn" />)} />
      </Group>
      <Group>
        <Row label={tt('학습 방식')} value={tt(MODES[state.mode].name)} onClick={() => openSub('learn')} />
        {state.learn.length > 0 && <Row label={levelText(Math.min(...state.learn.map((c) => state.testAt[c] ?? -1)))} onClick={() => (state.learn.length > 1 ? openSheet(<LevelSheet />) : openLevel(state.learn[0]))} />}
        <Row label={tt('알림')} value={notifySummary(state)} onClick={() => openSub('notify')} />
        <ToggleRow label={tt('자동재생')} on={state.auto} onClick={() => set({ auto: !state.auto })} />
        <ToggleRow label={tt('효과음')} on={state.sfx} onClick={() => set({ sfx: !state.sfx })} />
        <ToggleRow label={tt('다크 모드')} on={dark} onClick={() => set({ theme: dark ? 'light' : 'dark' })} />
      </Group>
      <Group>
        <Row label={tt('내 기록 백업')} value={state.lastBackup ? new Date(state.lastBackup).toLocaleDateString(uiLang(), { month: 'long', day: 'numeric' }) : undefined} onClick={() => openSub('data')} />
        {/* 임시: 온보딩 확인용, 나중에 지운다 */}
        <Row label={tt('처음 화면 다시 보기')} onClick={() => go('onboarding')} />
        {!IN_APP && <Row label={tt('새로 고침')} onClick={() => location.reload()} />}
        {!IN_APP && <Row label={tt('Langshorts 소개')} onClick={() => { location.href = '/'; }} />}
      </Group>
      <Group>
        <Row label={tt('개인정보 안내')} onClick={() => openSub('privacy')} />
        <Row label={tt('이용약관')} onClick={() => openDoc('terms')} />
        <Row label={tt('개인정보처리방침')} onClick={() => openDoc('privacy')} />
        {API && <Quit />}
      </Group>
      <img className="set-logo" src={`${import.meta.env.BASE_URL}apple-touch-icon.png`} alt="" width={44} height={44} />
      <Note>{tt('Langshorts · 외국어 문장과 뜻은 아직 원어민 검수 전이에요.')}</Note>
    </div></section>
  );
}
