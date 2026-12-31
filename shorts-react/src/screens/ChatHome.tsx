import { useEffect, useState, type ReactNode } from 'react';
import { ICON } from '../constants';
import { tt, uiLang } from '../i18n';
import { Icon } from '../components/Icon';
import { loadSaved } from '../lib/chat';
import { lang, langIn, langTag } from '../lib/text';
import { loadDms, roomOn } from '../lib/room';
import { useStore } from '../store';
import { Words } from './ChatParts';

export type Place = 'talk' | 'tr' | 'room';
type Point = [keyof typeof ICON, string];
type Page = { id: Place; name: string; scenes?: ReactNode[][]; points: Point[]; go: string }; // scenes가 없으면 번역 예시(Typing), points: 아이콘, 설명(*별표* 안은 파란 포인트 단어)
const BEAT = 850, REST = 3; // 하나씩 나오는 간격(ms), 다 나온 뒤 쉬는 박자 수
// 번역 예시: [내 언어로 쓰는 말, 배우는 말로 쓰는 말]. 둘 다 질문이에요(대답하지 않고 번역만 하는 걸 보여 주려고)
const ASK: Record<string, [string, string]> = {
  ko: ['몇 시에 문 닫아요?', '여기 앉아도 돼요?'], en: ['What time do you close?', 'Can I sit here?'], ja: ['何時に閉まりますか？', 'ここに座ってもいいですか？'],
  zh: ['你们几点关门？', '我可以坐这里吗？'], es: ['¿A qué hora cierran?', '¿Puedo sentarme aquí?'], id: ['Tutup jam berapa?', 'Boleh duduk di sini?'], vi: ['Mấy giờ đóng cửa ạ?', 'Tôi ngồi đây được không?'],
};
// 위 두 말의 주요 단어: [몇 시, 닫다, 앉다, 여기]. 배우는 말 줄이 단어, 내 언어 줄이 뜻이에요
const KEY: Record<string, [string, string, string, string]> = {
  ko: ['몇 시', '문을 닫다', '앉다', '여기'], en: ['what time', 'close', 'sit', 'here'], ja: ['何時', '閉まる', '座る', 'ここ'], zh: ['几点', '关门', '坐', '这里'],
  es: ['qué hora', 'cerrar', 'sentarse', 'aquí'], id: ['jam berapa', 'tutup', 'duduk', 'di sini'], vi: ['mấy giờ', 'đóng cửa', 'ngồi', 'đây'],
};
// 대화·그룹방 예시 (배우는 말로). fix의 *별표* 안은 고친 곳
const SHOW: Record<string, { ai: string; me: string; fix: string; ice: string; ask: string; talk: [string, string, string] }> = {
  en: { ai: 'What can I get started for you?', me: 'I want ice americano.', fix: '*Can I get an iced* americano, *please*?', ice: 'Can I get extra ice, please?', ask: 'What did you eat today?', talk: ['Ramen. Again.', 'Same here!', 'I had pizza!'] },
  ko: { ai: '주문 도와드릴까요?', me: '아이스 아메리카노 원해요.', fix: '아이스 아메리카노 *한 잔 주세요*.', ice: '얼음 많이 넣어 주세요.', ask: '오늘 뭐 먹었어요?', talk: ['또 라면이요.', '저도요!', '저는 피자 먹었어요!'] },
  ja: { ai: 'ご注文はお決まりですか？', me: 'アイスアメリカーノがほしいです。', fix: 'アイスアメリカーノ*をお願いします*。', ice: '氷多めでお願いします。', ask: '今日、何食べました？', talk: ['またラーメンです。', '私も！', 'ピザを食べました！'] },
  zh: { ai: '您好，想喝点什么？', me: '我要一个冰美式。', fix: '*来一杯*冰美式*，谢谢*。', ice: '麻烦多加点冰。', ask: '今天吃了什么？', talk: ['又是拉面。', '我也是！', '我吃了披萨！'] },
  es: { ai: '¿Qué te sirvo?', me: 'Yo quiero americano frío.', fix: '*¿Me das un* americano *con hielo, por favor*?', ice: '¿Me pones más hielo, por favor?', ask: '¿Qué comiste hoy?', talk: ['Ramen. Otra vez.', '¡Yo también!', '¡Yo comí pizza!'] },
  id: { ai: 'Mau pesan apa, Kak?', me: 'Saya mau americano dingin.', fix: '*Es* americano *satu, ya*.', ice: 'Esnya yang banyak, ya.', ask: 'Hari ini makan apa?', talk: ['Ramen lagi.', 'Sama!', 'Aku makan pizza!'] },
  vi: { ai: 'Bạn uống gì ạ?', me: 'Tôi muốn americano lạnh.', fix: '*Cho mình một ly* americano *đá nhé*.', ice: 'Cho mình nhiều đá nhé.', ask: 'Hôm nay bạn ăn gì?', talk: ['Lại mì ramen.', 'Mình cũng vậy!', 'Mình ăn pizza!'] },
};
const TICK = 80, START = 5, THINK = 5, WORDS = 8, HOLD = 46, CLEAR = 4; // 글자 하나 치는 시간(ms)과, 치기 전·번역 전·번역 뒤 단어 전·번역을 보여 주는·지우는 동안 쉬는 칸 수

/** 하나씩 차례로 나타나는 예시. 장면이 다 나오면 잠깐 쉬고 다음 장면으로. 움직임 줄이기면 장면만 바뀌어요 */
function Motion({ scenes }: { scenes: ReactNode[][] }) {
  const [still] = useState(() => matchMedia('(prefers-reduced-motion:reduce)').matches);
  const [[at, n], set] = useState([0, 1]); // 몇 번째 장면의 몇 개까지 나왔는지. 첫 항목(제목)은 처음부터 떠 있어요
  const lens = scenes.map((x) => x.length).join();
  useEffect(() => {
    const len = lens.split(',').map(Number);
    const t = setInterval(() => set(([s, x]) => (x >= len[s] + REST ? [(s + 1) % len.length, 1] : [s, x + 1])), BEAT);
    return () => clearInterval(t);
  }, [lens]);
  return <>{scenes.map((items, s) => (
    <div key={s} className={`sc${s === at ? ' on' : ''}`}>{items.map((x, i) => <div key={i} className={`it${!i || (s === at && (still || i < n)) ? ' on' : ''}`}>{x}</div>)}</div>
  ))}</>;
}

/** 번역 예시: 같은 카드에 내 언어로 쓰면 배우는 말로, 배우는 말로 쓰면 내 언어로. 카드는 그대로 있고 글과 언어 이름만 바뀌어요 */
function Typing({ native, learn }: { native: string; learn: string }) {
  const a = ASK[native] ? native : 'en', b = ASK[learn] && learn !== a ? learn : a === 'en' ? 'ko' : 'en';
  const [still] = useState(() => matchMedia('(prefers-reduced-motion:reduce)').matches);
  const [[k, n], set] = useState([0, 0]); // 몇 번째 차례의 몇 칸째인지
  const at = k % 2, src = [ASK[a][0], ASK[b][1]], out = [ASK[b][0], ASK[a][1]];
  const len = src[at].length, done = START + len + THINK, end = done + HOLD;
  useEffect(() => {
    const t = setInterval(() => set(([x, y]) => (y >= end + CLEAR ? [x + 1, 0] : [x, y + 1])), TICK);
    return () => clearInterval(t);
  }, [end]);
  const typed = still ? len : Math.min(len, Math.max(0, n - START));
  const from = k === 0 || typed > 1 ? at : 1 - at; // 두 글자쯤 치면 언어를 알아채요
  const on = (yes: boolean) => (yes ? 'on' : undefined);
  const names = (top: number) => <div className="nm">{[a, b].map((x, i) => <span key={x} className={on(i === top)}>{tt(lang(x).ko)}</span>)}</div>;
  return (
    <div className="sc on">
      <div className="it on"><p className="cap">{tt('무엇을 쓰든 그대로 번역해요')}<small>{tt('질문에도 대답하지 않아요')}</small></p></div>
      <div className="tx">
        {names(from)}
        <div className="src">{src.map((t, i) => {
          const c = i === at ? typed : t.length;
          return <span key={i} lang={langTag(i ? b : a)} className={on(i === at && n < end)}>{t.slice(0, c)}<i /><u>{t.slice(c)}</u></span>;
        })}</div>
        <hr />
        {names(1 - from)}
        <div className="out">{out.map((t, i) => <span key={i} lang={langTag(i ? a : b)} className={on(i === at && n < end && (still || n >= done))}>{t}</span>)}</div>
        <div className="wd">{[0, 2].map((w, i) => (
          <div key={w} className={on(i === at && n < end && (still || n >= done + WORDS))}><Words lang={b} words={[w, w + 1].map((x) => ({ w: KEY[b][x], m: KEY[a][x] }))} /></div>
        ))}</div>
      </div>
    </div>
  );
}

const Points = ({ name, points }: { name: string; points: Point[] }) => (
  <ul className="ch-points" role="tabpanel" aria-label={name}>{points.map(([icon, t]) => <li key={t}><i><Icon name={icon} /></i><span>{t.split('*').map((x, i) => (i % 2 ? <b key={i}>{x}</b> : x))}</span></li>)}</ul>
);
const trPoints = (): Point[] => [['book', tt('*주요 단어의 뜻*도 같이 알려 줘요')], ['swap', tt('언어를 안 골라도 *자동으로* 바꿔 줘요')]];

/** 번역 탭의 설명: 움직이는 예시와 특징. 글을 쓰기 시작하면 사라져요 (ChatTrans) */
export function TransIntro({ learn }: { learn: string }) {
  return (
    <div className="tr-intro">
      <p className="sr">{tt('무엇을 쓰든 그대로 번역해요')}. {tt('질문에도 대답하지 않아요')}</p>
      <div className="ch-stage" data-c="tr" aria-hidden="true" {...{ inert: '' }}><Typing native={uiLang()} learn={learn} /></div>
      <Points name={tt('번역')} points={trPoints()} />
    </div>
  );
}

/** 위쪽 탭: 채팅(그룹방) · AI 채팅 · 번역. 세 시작 화면이 같이 써요 */
export function Tabs({ tab, onTab }: { tab: Place; onTab: (p: Place) => void }) {
  const names: [Place, string][] = [...(roomOn ? [['room', tt('채팅')] as [Place, string]] : []), ['talk', tt('AI 채팅')], ['tr', tt('번역')]]; // 채팅(그룹방)은 서버 주소(VITE_ROOM_API)가 있을 때만
  return (
    <nav className="ch-tabs" role="tablist">
      {names.map(([id, name]) => <button key={id} role="tab" aria-selected={id === tab} onClick={() => onTab(id)}>{name}</button>)}
      <i aria-hidden="true" style={{ width: `${100 / names.length}%`, translate: `${Math.max(0, names.findIndex(([id]) => id === tab)) * 100}% 0` }} />
    </nav>
  );
}

// 지금은 안 써요: 바로 시작 화면이 나오게 바꿨고, 앱이 커지면 소개 화면으로 다시 쓰려고 남겨 둬요
/** AI 채팅 탭의 소개 화면: 위 탭으로 기능을 고르면 움직이는 예시, 특징, 시작 버튼이 나와요 */
export function ChatHome({ tab, onTab, onOpen, onList }: { tab: Place; onTab: (p: Place) => void; onOpen: (p: Place) => void; onList: () => void }) {
  const { state } = useStore();
  const learn = state.learn[0], ex = SHOW[learn] ?? SHOW.en, l = langIn(learn), tag = langTag(learn);
  const pages: Page[] = [
    { id: 'talk', name: tt('AI 채팅'), go: loadSaved(learn).length ? tt('이어서 대화하기') : tt('바로 대화하기'),
      scenes: [
        [
          <p className="cap">{tt('마음껏 틀려도 괜찮아요')}<small>{tt('첨삭해드려요')}</small></p>,
          <div className="l"><img className="face" src={`${import.meta.env.BASE_URL}apple-touch-icon.png`} alt="" /><p lang={tag}>{ex.ai}</p></div>,
          <div className="r"><p lang={tag}>{ex.me}</p></div>,
          <div className="tip"><small><Icon name="pencil" />{tt('첨삭')}</small><b lang={tag}>{ex.fix.split('*').map((x, i) => (i % 2 ? <u key={i}>{x}</u> : x))}</b></div>,
        ],
        ...(uiLang() === learn ? [] : [[ // 모국어와 배우는 말이 같으면 바꿔 줄 말이 없어요
          <p className="cap">{tt('{l}로 써도 돼요', { l: tt(lang(uiLang()).ko) })}<small>{tt('{l}로 직접 써드려요', { l })}</small></p>,
          <div className="r mine"><p>{tt('얼음 많이 넣어 주세요')}</p></div>,
          <div className="tip"><small>{tt('이렇게 말해 보세요')}</small><b lang={tag}>{ex.ice}</b><span>{tt('이대로 보내기')}</span></div>,
          <div className="r"><p lang={tag}>{ex.ice}</p></div>,
        ]]),
      ],
      points: [['lang', tt('내 언어로 써도 *{l}로 바꿔* 줘요', { l })], ['pencil', tt('더 *자연스러운 문장*을 알려 줘요')], ['spark', tt('할 말이 안 떠오르면 *추천*해 줘요')]] },
    { id: 'tr', name: tt('번역'), go: tt('번역하기'),
      points: trPoints() },
    ...(roomOn ? [{ id: 'room', name: tt('채팅'), go: tt('채팅 들어가기'), // 서버 주소(VITE_ROOM_API)가 있을 때만
      scenes: [[
        <p className="cap">{tt('여럿이 함께 {l}로', { l })}<small>{tt('최대 6명까지 들어와요')}</small></p>,
        <div className="ask"><small>{tt('오늘의 질문')}</small><b lang={tag}>{ex.ask}</b></div>,
        <div className="l"><i className="rm-face" data-c="0">M</i><p lang={tag}>{ex.talk[0]}</p></div>,
        <div className="l"><i className="rm-face" data-c="1">L</i><p lang={tag}>{ex.talk[1]}</p></div>,
        <div className="r"><p lang={tag}>{ex.talk[2]}</p></div>,
      ]],
      points: [['users', tt('*최대 6명*이 함께 {l}로 얘기해요', { l })], ['chat', tt('*오늘의 질문*으로 쉽게 시작해요')], ['clock', tt('방이 닫히지 않아서 대화가 *계속 남아요*')]] }] satisfies Page[] : []),
  ];
  const p = pages.find((x) => x.id === tab) ?? pages[0];
  return (
    <section className="screen ct ch-home">
      <Tabs tab={p.id} onTab={onTab} />
      <div className="ch-stage" data-c={p.id} aria-hidden="true" {...{ inert: '' }}>{p.scenes ? <Motion key={p.id} scenes={p.scenes} /> : <Typing native={uiLang()} learn={learn} />}</div>
      <Points name={p.name} points={p.points} />
      <button className="rm-go" onClick={() => onOpen(p.id)}>{p.go}</button>
      {p.id === 'room' && <button className="ch-list" onClick={onList}><Icon name="chat" />{tt('대화 목록')}{loadDms().length > 0 && <b>{loadDms().length}</b>}</button>}
    </section>
  );
}
