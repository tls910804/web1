import { useEffect, useState, type CSSProperties } from 'react';
import { tt } from '../i18n';
import { Button } from '../components/Button';
import { Hello } from '../components/Hello';
import { Mascot } from '../components/Mascot';
import { Icon } from '../components/Icon';
import { PLACES } from '../lib/course';
import { CARDS, NATIVE_SHOWN, SHOWN_LANGS } from '../data';
import { WordChips } from '../components/WordChips';
import { lang, langTag, sentence, trOf, langName } from '../lib/text';
import { useStore } from '../store';
import { useUi } from '../ui';
import { useLangPick } from './LangPickers';
import { Code } from './Settings';
import { Flag, LANG_ORDER } from '../components/Flag';

// 맨 처음 화면은 누가 볼지 몰라서 고른 언어로 바로 보여 준다 (앱 번역 파일과 따로)
const ASK: Record<string, [string, string, string, string]> = {
  ko: ['어떤 언어를 쓰세요?', '문장의 뜻과 설명이 이 언어로 나와요.', '기기 언어', '한국어로 시작하기'],
  en: ['Which language do you speak?', 'Meanings and explanations will appear in this language.', 'Device', 'Continue in English'],
  ja: ['どの言語を使いますか？', '文の意味と説明がこの言語で表示されます。', '端末の言語', '日本語で始める'],
  zh: ['你使用哪种语言？', '句子的意思和说明将以这种语言显示。', '设备语言', '用中文开始'],
  es: ['¿Qué idioma hablas?', 'Los significados y explicaciones aparecerán en este idioma.', 'Del dispositivo', 'Continuar en español'],
  fr: ['Quelle langue parlez-vous ?', "Les sens et explications s'afficheront dans cette langue.", "De l'appareil", 'Continuer en français'],
  de: ['Welche Sprache sprichst du?', 'Bedeutungen und Erklärungen erscheinen in dieser Sprache.', 'Gerät', 'Weiter auf Deutsch'],
  pt: ['Qual idioma você fala?', 'Os significados e explicações aparecerão neste idioma.', 'Do aparelho', 'Continuar em português'],
  ru: ['На каком языке вы говорите?', 'Значения и пояснения будут на этом языке.', 'Язык устройства', 'Продолжить на русском'],
  vi: ['Bạn nói ngôn ngữ nào?', 'Nghĩa và giải thích sẽ hiển thị bằng ngôn ngữ này.', 'Thiết bị', 'Tiếp tục bằng tiếng Việt'],
  id: ['Bahasa apa yang kamu gunakan?', 'Arti dan penjelasan akan tampil dalam bahasa ini.', 'Perangkat', 'Lanjut dengan bahasa Indonesia'],
};
/** 진행 점: 내 언어 → 배울 언어 → 쓸 곳 → 저장 체험 */
const Dots = ({ at }: { at: number }) => <div className="ob-dots">{[0, 1, 2, 3].map((i) => <i key={i} className={i <= at ? 'on' : ''} />)}</div>;

/** 첫 실행: 내 언어(기기 언어가 미리 골라짐) → 배울 언어 → 쓸 곳(건너뛸 수 있다) → 저장 체험 → 바로 앱 (저장 체험은 건너뛸 수 있다) */
export function Onboarding() {
  const { state, set } = useStore();
  const { go, setIndex } = useUi();
  const [step, setStep] = useState(1);
  const { setNative, toggleLearn } = useLangPick(true);
  const dev = navigator.language.slice(0, 2);
  const ask = ASK[state.native] || ASK.en;
  // 설명 언어는 묻지 않고 기기 언어로 맞춘다 (지원하지 않는 언어면 기본값 유지)
  useEffect(() => {
    const code = navigator.language.slice(0, 2);
    if (code !== state.native && NATIVE_SHOWN.some((l) => l.code === code)) set((s) => ({ native: code, learn: s.learn.filter((c) => c !== code) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [tapped, setTapped] = useState(false);
  const [saved, setSaved] = useState(false);
  const n = state.learn.length, places = state.places;
  const sample = CARDS.find((c) => c.lang === state.learn[0]);
  const finish = () => { set({ onboarded: true }); setIndex(0); go('feed'); };
  const tr = sample ? trOf(sample.tr, state.native) : '';

  // 저장 체험 가이드: 1 단어 누르기 → 2 두 번 탭 → 3 완료
  const guide = !tapped ? 1 : !saved ? 2 : 3;
  const practiceCard = sample && (
    <div className={`rcard ob-practice g${guide}`} onDoubleClick={() => setSaved(true)} style={{ '--tap-hint': JSON.stringify(tt('여기를 눌러 보세요')) } as CSSProperties}>
      <div className="ob-head"><span className="ob-tag">{tt('연습')}</span><span className="rc-chip">{langName(sample.lang)}</span></div>
      {/* 연습 카드는 아이콘 줄을 숨겨 눈이 단어에만 가게 */}
      <div className="rc-main">
        <WordChips card={sample} onWord={() => setTapped(true)} />
        <p className="rc-tr">{tr}</p>
        <div className="rc-expr"><b lang={langTag(sample.lang)}>{sample.expr}</b><span>{trOf(sample.mean, state.native)}</span></div>
      </div>
      {guide === 2 && <i className="ob-tap" aria-hidden />}
    </div>
  );

  return (
    <section className={`screen${step === 1 ? ' ob-s1' : ''}`}>
      <div className="page" style={{ paddingTop: 16, paddingBottom: step === 2 ? 300 : 190 }}>
        {step === 1 && (
          <>
            <Dots at={0} />
            <Mascot />
            <Hello />
            <h2 className="title ob-q">{ask[0]}</h2>
            {state.native !== 'en' && <p className="ob-en">Which language do you speak?</p>}
            <div className="ob-nat">
              {[...NATIVE_SHOWN].sort((a, b) => (a.code === dev ? -1 : b.code === dev ? 1 : LANG_ORDER.indexOf(a.code) - LANG_ORDER.indexOf(b.code))).map((l) => {
                const on = l.code === state.native;
                const sub = l.code === dev ? ask[2] : state.native === 'ko' && l.code !== 'ko' ? tt(l.ko) : '';
                return (
                  <button key={l.code} className={on ? 'on' : ''} onClick={() => setNative(l.code)}>
                    <Flag code={l.code} />
                    <span className="nm"><b>{l.name.replace('Bahasa ', '')}</b>{sub && <small className={l.code === dev ? 'dev' : ''}>{sub}</small>}</span>
                    {on && <span className="ck"><Icon name="check" /></span>}
                  </button>
                );
              })}
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <div className="ob-top"><Dots at={1} /><button className="ob-natpill" onClick={() => setStep(1)}>{tt('뜻은')} <b>{tt(lang(state.native).ko)}</b><Icon name="chev" /></button></div>
            <h2 className="title ob-q">{tt('어떤 언어를')}<br />{tt('배울까요?')}</h2>
            <p className="desc">{tt('여러 개 골라도 돼요. 둘러보기의 챕터 버튼에서 언어를 바꿔 볼 수 있어요.')}</p>
            <div className="lg-grid ob-grid">
              {SHOWN_LANGS.filter((l) => l.code !== state.native).map((l) => {
                const on = state.learn.includes(l.code);
                return (
                  <button key={l.code} className={on ? 'on' : ''} onClick={() => toggleLearn(l.code)}>
                    <Code c={l.code} /><span className="nm">{tt(l.ko)}<small>{l.name}</small></span><span className="ck">{on && <Icon name="check" />}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}
        {step === 3 && (
          <>
            <Dots at={2} />
            <h2 className="title ob-q">{tt('어디에서 쓸 거예요?')}</h2>
            <p className="desc">{tt('쉬운 것부터, 고른 곳에 맞는 말을 먼저 보여 드려요. 여러 개 골라도 돼요.')}</p>
            <div className="ob-place">
              {PLACES.map((p) => {
                const on = places.includes(p.id);
                return (
                  <button key={p.id} className={on ? 'on' : ''} aria-pressed={on} onClick={() => set((s) => ({ places: on ? s.places.filter((x) => x !== p.id) : [...s.places, p.id] }))}>
                    <span className="em" aria-hidden="true">{p.emoji}</span>
                    {on && <span className="ck"><Icon name="check" /></span>}
                    <b>{tt(p.title)}</b><small>{tt(p.sub)}</small>
                  </button>
                );
              })}
            </div>
          </>
        )}
        {step === 4 && (
          <>
            <Dots at={3} />
            <h2 className="title">{[tt('파란 단어를 눌러 보세요'), tt('카드를 두 번 톡톡 눌러 저장해요'), tt('잘했어요! 문장을 저장했어요')][guide - 1]}</h2>
            <p className="desc">{[tt('모르는 단어는 눌러서 뜻을 바로 확인해요.'), tt('마음에 드는 문장은 배울래요에 모아 두고 복습해요.'), tt('저장한 문장은 배울래요 탭에서 다시 볼 수 있어요.')][guide - 1]}</p>
            <div className="ob-steps">
              <span className={tapped ? 'fin' : 'now'}><i>{tapped ? '✓' : '1'}</i>{tt('단어 누르기')}</span>
              <b aria-hidden="true">›</b>
              <span className={saved ? 'fin' : tapped ? 'now' : ''}><i>{saved ? '✓' : '2'}</i>{tt('두 번 톡톡 저장')}</span>
            </div>
            {practiceCard}
            {guide === 2 && <div className="ob-coach"><b>{tt('카드 아무 곳이나 톡톡 두 번')}</b><small>{tt('배울래요에 저장돼요')}</small></div>}
            {guide === 3 && <div className="ob-saved"><Icon name="check" />{tt('배울래요에 저장했어요')}</div>}
          </>
        )}
      </div>
      <div className="bottom rv-card" style={{ textAlign: 'center' }}>
        {step === 1 && <button className="ob-go" onClick={() => setStep(2)}>{ask[3]}</button>}
        {step === 2 && (
          <>
            {sample && (
              <div className="ob-pv" key={sample.id}>
                <span className="cap"><Code c={sample.lang} />{tt('이런 문장이 나와요')}</span>
                <b lang={langTag(sample.lang)}>{sentence(sample)}</b>
                <small>{tr}</small>
              </div>
            )}
            <Button disabled={!n} onClick={() => setStep(3)}>{n ? tt('{n}개 언어로 시작하기', { n }) : tt('배울 언어를 골라 주세요')}</Button>
            <p className="ob-foot" style={{ marginTop: 10 }}>{tt('언어는 \'마이\' 탭에서 언제든 바꿀 수 있어요')}</p>
          </>
        )}
        {step === 3 && (
          <>
            <button className="ob-go" disabled={!places.length} onClick={() => setStep(4)}>{places.length ? tt('{n}개 고르고 시작하기', { n: places.length }) : tt('쓸 곳을 골라 주세요')}</button>
            <Button kind="link" onClick={() => { set({ places: [] }); setStep(4); }}>{tt('아직 모르겠어요')}</Button>
          </>
        )}
        {step === 4 && (
          <Button disabled={!(tapped && saved)} onClick={finish}>{tt(['단어를 누르면 다음으로', '저장하면 다음으로', '시작하기'][guide - 1])}</Button>
        )}
        {step === 4 && !saved && <Button kind="link" style={{ marginTop: -4 }} onClick={finish}>{tt('건너뛰기')}</Button>}
      </div>
    </section>
  );
}
