import { CONTACT, IN_APP, MODES, PREMIUM_ON } from '../constants';
import { tt, uiLang } from '../i18n';
import { Icon } from '../components/Icon';
import { SheetHead } from '../components/Layer';
import { Note } from '../components/Rows';
import { notifySummary } from '../lib/notify';
import { lang } from '../lib/text';
import { useStore } from '../store';
import { useUi } from '../ui';
import { NATIVE_SHOWN, SHOWN_LANGS } from '../data';
import { API } from '../lib/login';
import { Account, openDoc, Quit } from './Account';
import { useLangPick } from './LangPickers';
import { Flag, byOrder } from '../components/Flag';

type IconName = Parameters<typeof Icon>[0]['name'];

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
function LevelSheet() {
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

/** 색 아이콘 + 이름 + 지금 값(아래 줄) */
function Item({ icon, color, label, value, onClick }: { icon: IconName; color: string; label: string; value: string; onClick: () => void }) {
  return (
    <button className="my-item" onClick={onClick}>
      <span className="my-ic" style={{ color, background: `color-mix(in srgb, ${color} 13%, transparent)` }}><Icon name={icon} /></span>
      <span className="my-tx"><b>{label}</b><small>{value}</small></span>
      <span className="my-chev"><Icon name="chev" /></span>
    </button>
  );
}

/** 마이 탭 (예전 설정 탭) */
export function Settings() {
  const { state, set } = useStore();
  const { openSub, go, toast, openSheet, openLevel } = useUi();
  const dark = state.theme === 'system' ? !!window.matchMedia?.('(prefers-color-scheme: dark)').matches : state.theme === 'dark';
  const soon = () => toast(tt('프리미엄은 준비 중이에요'));
  return (
    <section className="screen"><div className="page my">
      <h2 className="title" style={{ marginBottom: 14 }}>{tt('마이')}</h2>
      {API && <Account />}
      {/* 언어: 내 언어 / 배울 언어를 따로 눌러 각자 시트를 열어요 */}
      <div className="my-card list my-lang">
        <button className="my-item" onClick={() => openSheet(<LangSheet tab="native" />)}>
          <span className="fl"><Flag code={state.native} size={30} /></span>
          <span className="my-tx"><b>{tt('내 언어')}</b><small>{tt('뜻과 설명이 이 언어로 나와요')}</small></span>
          <span className="val">{tt(lang(state.native).ko)}</span>
          <span className="my-chev"><Icon name="chev" /></span>
        </button>
        <button className="my-item" onClick={() => openSheet(<LangSheet tab="learn" />)}>
          <span className="fl stack">{state.learn.slice(0, 3).map((c) => <Flag key={c} code={c} size={30} />)}</span>
          <span className="my-tx"><b>{tt('배울 언어')}</b><small>{tt('이 언어 문장이 나와요')}</small></span>
          <span className="val b">{state.learn.length ? state.learn.map((c) => tt(lang(c).ko)).join(', ') : tt('골라 주세요')}</span>
          <span className="my-chev"><Icon name="chev" /></span>
        </button>
      </div>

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

      <div className="group-t">{tt('바로 바꾸기')}</div>
      <div className="my-quick">
        <button onClick={() => set({ auto: !state.auto })}>
          <span className="top"><span className="my-ic" style={{ color: 'var(--sub)', background: 'color-mix(in srgb, var(--sub) 13%, transparent)' }}><Icon name="skip" /></span><span className={`switch${state.auto ? ' on' : ''}`} /></span>
          <b>{tt('자동재생')}</b><small>{state.auto ? tt('켜짐 · 다음 문장으로') : tt('꺼짐 · 직접 넘기기')}</small>
        </button>
        <button onClick={() => set({ theme: dark ? 'light' : 'dark' })}>
          <span className="top"><span className="my-ic" style={{ color: 'var(--sub)', background: 'color-mix(in srgb, var(--sub) 13%, transparent)' }}><Icon name="moon" /></span><span className={`switch${dark ? ' on' : ''}`} /></span>
          <b>{tt('다크 모드')}</b><small>{dark ? tt('켜짐 · 어두운 화면') : tt('꺼짐 · 밝은 화면')}</small>
        </button>
      </div>

      <div className="group-t">{tt('학습')}</div>
      <div className="my-card list">
        <Item icon="book" color="var(--sub)" label={tt('학습 방식')} value={`${state.auto ? tt('자동재생') : tt('수동')} · ${tt(MODES[state.mode].name)}`} onClick={() => openSub('learn')} />
        {state.learn.length > 0 && <Item icon="check" color="var(--sub)" label={levelText(Math.min(...state.learn.map((c) => state.testAt[c] ?? -1)))} value={tt('시작할 챕터를 찾아 드려요')} onClick={() => (state.learn.length > 1 ? openSheet(<LevelSheet />) : openLevel(state.learn[0]))} />}
        <Item icon="bell" color="var(--sub)" label={tt('알림')} value={notifySummary(state)} onClick={() => openSub('notify')} />
        <button className="my-item" role="switch" aria-checked={state.sfx} onClick={() => set({ sfx: !state.sfx })}>
          <span className="my-ic" style={{ color: 'var(--sub)', background: 'color-mix(in srgb, var(--sub) 13%, transparent)' }}><Icon name="speak" /></span>
          <span className="my-tx"><b>{tt('효과음')}</b><small>{state.sfx ? tt('켜짐 · 누를 때 작은 소리') : tt('꺼짐 · 소리 없이')}</small></span>
          <span className={`switch${state.sfx ? ' on' : ''}`} />
        </button>
      </div>
      <div className="group-t">{tt('기타')}</div>
      <div className="my-card list">
        <Item icon="download" color="var(--sub)" label={tt('내 기록 백업')} value={state.lastBackup ? `${tt('마지막 백업')} ${new Date(state.lastBackup).toLocaleDateString(uiLang(), { month: 'long', day: 'numeric' })}` : tt('저장한 문장·복습 기록을 파일로 보관해요')} onClick={() => openSub('data')} />
        {/* 임시: 온보딩 확인용, 나중에 지운다 */}
        <Item icon="undo" color="var(--sub)" label={tt('처음 화면 다시 보기')} value={tt('언어 고르기부터 다시 시작')} onClick={() => go('onboarding')} />
        <Item icon="info" color="var(--sub)" label={tt('개인정보 안내')} value={CONTACT ? tt('무엇을 저장하고 보내는지 · 문의처') : tt('무엇을 저장하고 보내는지')} onClick={() => openSub('privacy')} />
        {!IN_APP && <Item icon="repeat" color="var(--sub)" label={tt('새로 고침')} value={tt('새로 배포한 내용 받기')} onClick={() => location.reload()} />}
        {!IN_APP && <Item icon="globe" color="var(--sub)" label={tt('Langshorts 소개')} value={tt('소개 페이지로 가기')} onClick={() => { location.href = '/'; }} />}
      </div>
      <div className="my-card list">
        <Item icon="info" color="var(--sub)" label={tt('이용약관')} value={tt('서비스 규칙 · 그룹방 규칙')} onClick={() => openDoc('terms')} />
        <Item icon="info" color="var(--sub)" label={tt('개인정보처리방침')} value={tt('무엇을 어디에 얼마나 보관하는지')} onClick={() => openDoc('privacy')} />
        {API && <Quit />}
      </div>
      <img className="set-logo" src={`${import.meta.env.BASE_URL}apple-touch-icon.png`} alt="" width={44} height={44} />
      <Note>{tt('Langshorts · 외국어 문장과 뜻은 아직 원어민 검수 전이에요.')}</Note>
    </div></section>
  );
}
