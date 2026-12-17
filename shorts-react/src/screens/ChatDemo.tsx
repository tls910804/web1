import { useEffect, useState } from 'react';
import { tt, uiLang } from '../i18n';
import { Icon } from '../components/Icon';
import { lang } from '../lib/text';
import { Dots, Rise, Send } from './ChatParts';

// 처음 온 사람에게 보여 주는 움직이는 예시 (시안 3): 할 말 추천 → 한국어로 쓰기 → 첨삭. 첫 대화를 하면 안 나와요
const Q = 'What do you recommend?', BAD = 'I want ice americano.', ICE = 'Can I get extra ice, please?';
const NONE = { cap: 0, a1: false, sg: false, hit: false, bulb: false, me: false, native: false, mine: '', sub: '', en: false, ask: false, fx: false, hi: false, why: false, act: false, w1: false, w2: false, sv: false, a2: false, reply: '', typed: '', tap: '', fade: false };
export type DemoState = typeof NONE;
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

/** 예시가 지금 어떤 장면인지. on이 꺼지면 바로 멈춰요 */
export function useDemo(on: boolean): DemoState {
  const [d, setD] = useState(NONE);
  useEffect(() => {
    if (!on) return;
    let live = true;
    const s = (p: Partial<DemoState>) => { if (live) setD((x) => ({ ...x, ...p })); };
    const w = (ms: number) => new Promise<void>((r) => { setTimeout(() => { if (live) r(); }, ms); }); // 멈추면 다음으로 안 넘어가요
    const tap = async (k: string) => { s({ tap: k }); await w(400); s({ tap: '' }); };
    const type = async (t: string, ms: number) => { for (let i = 1; i <= t.length; i++) { s({ typed: t.slice(0, i) }); await w(ms); } await w(350); };
    const send = async (mine: string, native = false) => { await tap('send'); s({ typed: '', mine, native, sub: '', me: true }); await w(650); };
    const jake = async (t: string) => { s({ a2: true, reply: '' }); await w(900); s({ reply: t }); await w(2200); };
    const next = async (cap: number) => { s({ fade: true }); await w(350); s({ ...NONE, cap, fade: true }); await w(450); s({ a1: true, fade: false }); await w(800); };
    (async () => {
      if (calm()) { s({ ...NONE, cap: 2, a1: true, me: true, mine: BAD, fx: true, hi: true, why: true, act: true, w1: true, w2: true }); return; }
      const ice = tt('얼음 많이 넣어 주세요');
      for (;;) {
        s({ ...NONE, a1: true }); await w(1600);
        s({ bulb: true }); await tap('bulb'); s({ sg: true }); await w(1900); s({ hit: true }); await tap('hit'); s({ typed: Q }); await w(350); s({ sg: false, bulb: false }); await w(650);
        await send(Q); await jake('Our flat white is a local favourite!');
        await next(1); await type(ice, 85); await send(ice, true); s({ en: true }); await w(2400);
        await tap('use'); s({ en: false, native: false, mine: ICE, sub: ice }); await w(700); await jake('Sure thing! Extra ice coming up.');
        await next(2); await type(BAD, 60); await send(BAD);
        s({ ask: true }); await w(700); await tap('ask'); s({ ask: false, fx: true }); await w(550); s({ hi: true }); await w(800); s({ why: true }); await w(1300); s({ act: true }); await w(300); s({ w1: true }); await w(300); s({ w2: true }); await w(900); s({ sv: true }); await w(2800);
        s({ fade: true }); await w(350); s({ ...NONE, fade: true }); await w(450);
      }
    })();
    return () => { live = false; setD(NONE); };
  }, [on]);
  return d;
}

/** 위 제목과 막대 세 개 */
export function DemoCap({ at }: { at: number }) {
  const caps = [tt('할 말이 안 떠오르면'), tt('{l}로 써도 괜찮아요', { l: tt(lang(uiLang()).ko) }), tt('더 나은 문장도 알려 줘요')];
  return <div className="ct-cap"><b key={at}>{caps[at]}</b><span>{caps.map((_, i) => <i key={i} className={i === at ? 'on' : ''} />)}</span></div>;
}

const chip = (icon: 'speak' | 'mark', t: string) => <span className="ct-chip"><Icon name={icon} />{t}</span>;
const word = (w: string, m: string, sv = false) => <div className="ct-xw"><p><b>{w}</b> {m}</p><span><Icon name="speak" /></span><span className={sv ? 'on' : ''}><Icon name="mark" /></span></div>;

/** 첫 질문 아래에 이어지는 예시 대화 (보기만, 누르면 진짜 대화로) */
export function DemoTalk({ d, face }: { d: DemoState; face: JSX.Element }) {
  return (
    <div aria-hidden="true" className="ct-demo">
      <Rise on={d.me} className="me"><div className={`bub${d.native ? ' native' : ''}`}>{d.mine}{d.sub && <small>{d.sub}</small>}</div></Rise>
      <Rise on={d.en}><div className="ct-card"><small className="dir">{tt('이렇게 말해 보세요')}</small><p className="ct-xbig">{ICE}</p><p className="mn"><b>extra</b> {tt('더 많이, 추가로')}</p><div className="ct-acts"><span className={`ct-chip pri${d.tap === 'use' ? ' ct-tap' : ''}`}><Send />{tt('이대로 보내기')}</span>{chip('speak', tt('듣기'))}</div></div></Rise>
      <Rise on={d.ask} className="me"><span className={`ct-chip pri${d.tap === 'ask' ? ' ct-tap' : ''}`}><Icon name="pencil" />{tt('첨삭하기')}</span></Rise>
      <Rise on={d.fx}>
        <div className={`ct-card fix${d.hi ? ' hi' : ''}`}>
          <b className="ct-xhd"><Icon name="pencil" />{tt('첨삭')}</b>
          <div className="ct-xtip"><small>{tt('이렇게 쓰면 더 자연스러워요')}</small><p><u>Can I get an iced</u> americano, <u>please</u>?</p><Rise on={d.why}><p className="why">{tt('"I want"는 조금 딱딱해요. 주문할 때는 "Can I get"을 많이 써요.')}</p></Rise></div>
          <Rise on={d.act}><div className="ct-acts">{chip('speak', tt('듣기'))}{chip('mark', tt('문장 저장'))}</div></Rise>
          <div className="ct-words"><Rise on={d.w1}><small>{tt('핵심 단어')}</small>{word('Can I get…', tt('~ 주시겠어요?'), d.sv)}</Rise><Rise on={d.w2}>{word('iced', tt('얼음을 넣은'))}</Rise></div>
        </div>
      </Rise>
      <Rise on={d.a2} className="ai">{face}<div className="bub">{d.reply || <Dots />}</div></Rise>
    </div>
  );
}
export const DEMO_SUG = () => [{ en: 'Can I get an iced americano, please?', tr: tt('아이스 아메리카노 주시겠어요?') }, { en: Q, tr: tt('추천해 줄 만한 거 있어요?') }];
