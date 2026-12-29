import { useEffect, useRef, useState, type ReactNode } from 'react';
import { tt, uiLang } from '../i18n';
import { Icon } from '../components/Icon';
import { aiLimited, aiTranslate } from '../lib/callAi';
import { loadTrans, putTrans, type Trans as Item } from '../lib/chat';
import { lang, langTag } from '../lib/text';
import { useStore } from '../store';
import { useUi } from '../ui';
import { TransIntro } from './ChatHome';
import { Dots, Foot, Hear, keepKeyboard, MicWarn, SaveSentence, useMic, Words } from './ChatParts';

// 번역 모드: 앞 문장과 상관없이 쓴 문장만 바꿔요. 모국어로 쓰면 배우는 말로, 배우는 말로 쓰면 모국어로
export function ChatTrans({ tabs }: { tabs: ReactNode }) {
  const { state } = useStore();
  const { toast } = useUi();
  const native = uiLang(), learn = state.learn[0];
  const [list, setList] = useState<Item[]>(loadTrans);
  const [text, setText] = useState('');
  const [wrote, setWrote] = useState(false); // 글을 쓰기 시작했는지. 그때부터 설명이 사라져요
  const [wait, setWait] = useState(''); // 번역하는 중인 글
  const intro = !text && !wait && (!wrote || !list.length); // 예전 번역은 설명 위에 있어서 올려 보면 나와요
  const alive = useRef(true);
  const box = useRef<HTMLDivElement>(null);
  const mic = useMic(native, (t) => send(t));
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [list, wait, intro]);

  const send = async (raw: string) => {
    const src = raw.trim().slice(0, 500);
    if (!src || wait) return;
    setWrote(true); setText(''); setWait(src); mic.setNote('');
    const r = await aiTranslate(src, learn);
    if (!alive.current) return;
    setWait('');
    if (!r) { setText(src); mic.setNote(aiLimited ? tt('오늘 쓸 수 있는 번역을 다 썼어요. 내일 다시 써 주세요') : tt('지금은 번역을 못 불러왔어요. 잠시 뒤에 다시 해 주세요')); return; }
    const next = [...loadTrans(), { src, ...r, learn }];
    putTrans(next); setList(next);
  };
  const copy = (t: string) => navigator.clipboard?.writeText(t).then(() => toast(tt('복사했어요')), () => toast(tt('복사하지 못했어요')));
  const n = tt(lang(native).ko), l = tt(lang(learn).ko);

  return (
    <section className="screen ct ct-tab" onMouseDown={keepKeyboard}>
      {tabs}
      <div className="ct-body" ref={box} aria-live="polite">
        {list.map((x, i) => {
          const to = x.learn ?? learn, [a, b] = x.from === 'native' ? [native, to] : [to, native]; // 배우는 말을 바꿔도 예전 기록은 그때 언어로
          const [en, mean] = x.from === 'native' ? [x.text, x.src] : [x.src, x.text];
          return (
            <article key={i} className="ct-card">
              <small className="dir">{tt(lang(a).ko)} → {tt(lang(b).ko)}</small>
              <p className="ct-xsrc" lang={langTag(a)}>{x.src}</p>
              <p className="ct-xbig" lang={langTag(b)}>{x.text}</p>
              <div className="ct-acts"><Hear text={en} lang={to} /><button className="ct-chip" onClick={() => copy(x.text)}><Icon name="copy" />{tt('복사')}</button><SaveSentence text={en} mean={mean} lang={to} /></div>
              <Words words={x.words} lang={to} />
            </article>
          );
        })}
        {wait && <article className="ct-card" aria-label={tt('번역하는 중…')}><p className="ct-xsrc">{wait}</p><Dots /></article>}
        {intro && <TransIntro learn={learn} />}
        <MicWarn err={mic.err} />
      </div>
      <Foot value={text} onChange={(v) => { setWrote(true); setText(v); }} onSend={() => send(text)} placeholder={tt('{a}나 {b}로 쓰세요', { a: n, b: l })} mic={mic} max={500} busy={!!wait} />
    </section>
  );
}
