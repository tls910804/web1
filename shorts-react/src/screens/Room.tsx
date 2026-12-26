import { useEffect, useRef, useState, type ReactNode } from 'react';
import { tt, uiLang } from '../i18n';
import { Icon } from '../components/Icon';
import { Grab, SheetHead } from '../components/Layer';
import { aiFix, aiLimited, aiOn, aiSuggest, aiTranslate, type Fix, type Word } from '../lib/callAi';
import { opensAt } from '../lib/age';
import { load, put } from '../lib/chat';
import { needsLearn } from '../lib/native';
import { langIn, langTag } from '../lib/text';
import { dropDm, leaveRoom, loadBlocks, loadDms, moveRoom, saveDm, shrink, unblock, useRoom, type Dm, type Me, type NoWhy, type Person, type RoomEvent, type Why } from '../lib/room';
import { sfx } from '../lib/sfx';
import { useUi } from '../ui';
import { AskTip, Dots, FixCard, FixWait, Foot, Hear, MicWarn, Rise, Send, useMic, Words } from './ChatParts';

// 그룹방: 모르는 사람들과 배우는 말로 얘기하는 하루짜리 방 (언어마다 따로). 들어가면 서버가 빈자리 있는 방을 무작위로 골라 줘요
const ME_KEY = 'room-me';
const SEEN_KEY = 'room-seen'; // 처음 안내를 닫았는지
const AGE_KEY = 'room-age'; // 만 14세가 넘었으면 true, 아니면 들어올 수 있는 때. 이 기기에만 있어요
const NAMES = ['Sunny', 'Mango', 'Cloud', 'Pebble', 'Coco', 'Maple', 'Pixel', 'Olive', 'Comet', 'Peach', 'Waffle', 'Breeze', 'Kiwi', 'Panda', 'Mocha', 'Star'];
const anyName = () => NAMES[Math.floor(Math.random() * NAMES.length)];
const WHY: Record<NoWhy, string> = {
  not_english: '방에는 {l}만 보낼 수 있어요', length: '너무 길어요. 조금 줄여 주세요', slow: '너무 빨라요. 잠시 뒤에 다시 보내 주세요',
  full: '이 방에는 더 쓸 수 없어요', lost: '연결이 끊겨서 못 보냈어요. 다시 보내 주세요',
  away: '지금 방에 없는 사람이에요', expired: '요청이 끝났어요. 다시 요청해 달라고 해 주세요',
  swear: '욕설이 들어 있어서 못 보내요', contact: '전화번호, 이메일, 링크, 메신저 아이디는 보낼 수 없어요', reports: '오늘은 신고를 더 할 수 없어요. 급하면 문의 이메일로 알려 주세요',
};
const BAD_ME = { swear: '별명이나 자기소개에 욕설이 있어요. 고쳐 주세요', contact: '별명이나 자기소개에 연락처나 링크가 있어요. 빼 주세요' };
const REASONS: [Why, string][] = [['abuse', '욕설이나 괴롭힘'], ['sexual', '성적인 말이나 사진'], ['contact', '연락처나 개인정보'], ['spam', '광고나 도배'], ['other', '그 밖의 이유']];
const left = (until: number) => { const m = Math.max(1, Math.round((until - Date.now()) / 6e4)); return m < 60 ? tt('{n}분 남음', { n: m }) : m < 2880 ? tt('{n}시간 남음', { n: Math.round(m / 60) }) : tt('{n}일 남음', { n: Math.round(m / 1440) }); };

/** 처음이면 별명을 무작위로 정해서 바로 들어가요 (예전 별명이 있으면 그대로) */
function loadMe(): Me {
  const v = load<Partial<Me> | null>(ME_KEY, null);
  if (v?.name) return { name: v.name, bio: v.bio ?? '', pic: v.pic ?? '' };
  const me = { name: load('room-name', '') || anyName(), bio: '', pic: '' };
  put(ME_KEY, me);
  return me;
}

/** dm이 있으면 그 1대1 방, 없으면 그룹방. onDm: 1대1 방 열기, onList: 대화 목록 */
export function Room({ tabs, learn, onList, onDm, dm }: { tabs: ReactNode; learn: string; onList: () => void; onDm: (d: Dm) => void; dm?: Dm }) {
  const [me, setMe] = useState(loadMe);
  const [turn, setTurn] = useState(0); // 다른 방으로 가면 화면을 처음부터 다시 그려요
  const [grown, setGrown] = useState(() => { const v = load<true | number>(AGE_KEY, 0); return v === true || (v > 0 && v <= Date.now()); });
  const save = (m: Me) => { put(ME_KEY, m); setMe(m); };
  if (!grown) return <Age tabs={tabs} onOk={() => setGrown(true)} />;
  return <Talk key={`${dm?.room}${turn}`} tabs={tabs} me={me} learn={learn} dm={dm} onMe={save} onList={onList} onDm={onDm} onMoved={() => setTurn((t) => t + 1)} />;
}

/** 처음 들어갈 때 나이 확인. 생년월일은 서버로 안 보내요. 만 14세가 안 됐으면 들어올 수 있는 때만 이 기기에 남겨요 */
function Age({ tabs, onOk }: { tabs: ReactNode; onOk: () => void }) {
  const [birth, setBirth] = useState('');
  const [err, setErr] = useState(false);
  const [young, setYoung] = useState(() => load<true | number>(AGE_KEY, 0) !== 0); // 나이가 안 됐다고 이미 답했어요
  const check = () => {
    const at = opensAt(birth);
    if (at === null) return setErr(true);
    const ok = at <= Date.now();
    put(AGE_KEY, ok || at);
    if (ok) onOk(); else setYoung(true);
  };
  return (
    <section className="screen ct ct-tab rm-list">
      {tabs}
      <div className="ct-body">
        {young ? <div className="ct-card rm-end"><b>{tt('아직 그룹방에 들어갈 수 없어요')}</b><p>{tt('그룹방은 만 14세부터 쓸 수 있어요. AI 채팅과 번역은 그대로 쓸 수 있어요')}</p></div>
          : <div className="ct-card"><div className="ct rm-pf rm-edit">
            <h2 className="rm-ttl">{tt('생년월일을 알려 주세요')}</h2>
            <label><small>{tt('생년월일')}</small>
              <span className="rm-in"><input type="date" value={birth} aria-invalid={err} aria-describedby="age-err" onChange={(e) => { setBirth(e.target.value); setErr(false); }} /></span></label>
            <p id="age-err" role="alert">{err && tt('날짜를 다시 확인해 주세요')}</p>
            <p className="why"><Icon name="shield" />{tt('그룹방을 쓸 수 있는 나이인지 확인할 때만 써요. 서버로 보내지 않아요')}</p>
            <button className="rm-go" disabled={!birth} onClick={check}>{tt('확인')}</button>
          </div></div>}
      </div>
    </section>
  );
}

/** 대화 목록: 맨 위 그룹방, 아래로 1대1 방 (이 기기에 저장된 자리표) */
export function RoomList({ tabs, onRoom, onDm }: { tabs: ReactNode; onRoom: () => void; onDm: (d: Dm) => void }) {
  const { toast } = useUi();
  const dms = loadDms();
  const [blocks, setBlocks] = useState(loadBlocks);
  const free = async (b: { id: string; name: string }) => { const ok = await unblock(b.id); setBlocks(loadBlocks()); toast(ok ? tt('{n}님의 차단을 풀었어요', { n: b.name }) : tt('지금은 풀지 못했어요. 잠시 뒤에 다시 해 주세요')); };
  return (
    <section className="screen ct ct-tab rm-list">
      {tabs}
      <header className="ct-head">
        <button aria-label={tt('뒤로')} onClick={onRoom}><Icon name="back" /></button>
        <p><b>{tt('대화 목록')}</b></p>
      </header>
      <div className="ct-body">
        <button className="rm-row" onClick={onRoom}>
          <i className="rm-face grp" aria-hidden="true"><Icon name="users" /></i>
          <span><b>{tt('그룹방')}</b><small>{tt('최대 6명 · 하루 뒤에 닫혀요')}</small></span>
          <Icon name="chev" />
        </button>
        <h2 className="rm-sub">{tt('1:1 대화')}{dms.length > 0 && <small>{dms.length}</small>}</h2>
        {dms.length ? dms.map((d) => (
          <button key={d.room} className="rm-row" onClick={() => onDm(d)}>
            <Face name={d.name} pic={d.pic} c={d.name.charCodeAt(0)} />
            <span><b>{d.name}</b><small>{left(d.until)}</small></span>
            <Icon name="chev" />
          </button>
        )) : <p className="rm-none">{tt('그룹방에서 사람을 누르면 1:1 대화를 요청할 수 있어요')}</p>}
        {blocks.length > 0 && <h2 className="rm-sub">{tt('차단한 사람')}<small>{blocks.length}</small></h2>}
        {blocks.map((b) => (
          <div key={b.id} className="rm-row">
            <Face name={b.name} c={b.name.charCodeAt(0)} />
            <span><b>{b.name}</b></span>
            <button className="ct-chip" aria-label={tt('{n}님 차단 풀기', { n: b.name })} onClick={() => free(b)}>{tt('차단 풀기')}</button>
          </div>
        ))}
      </div>
    </section>
  );
}

/** 얼굴: 사진이 있으면 사진, 없으면 별명 첫 글자 */
const Face = ({ name, pic, c, big }: { name: string; pic?: string; c: number; big?: boolean }) =>
  pic ? <img className={`rm-face${big ? ' big' : ''}`} src={pic} alt="" /> : <i className={`rm-face${big ? ' big' : ''}`} data-c={c % 6} aria-hidden="true">{name[0]}</i>;

/** 다른 사람 프로필 */
function Profile({ p, pic, onAsk, onReport, onBlock }: { p: Person; pic?: string; onAsk?: () => void; onReport: () => void; onBlock: () => void }) {
  return (
    <div className="ct rm-pf">
      <Grab />
      <Face name={p.name} pic={pic} c={p.id} big />
      <b>{p.name}</b>
      <p>{p.bio || tt('아직 자기소개가 없어요')}</p>
      {onAsk && <>
        <button className="rm-go" disabled={!p.on} onClick={onAsk}><Icon name="chat" />{tt('1:1 대화 요청')}</button>
        <small className="why">{p.on ? tt('상대가 수락하면 둘만의 대화방이 7일 동안 열려요') : tt('지금 방에 들어와 있는 사람에게만 요청할 수 있어요')}</small>
      </>}
      <div className="ct-acts"><button className="ct-chip" onClick={onReport}><Icon name="flag" />{tt('신고하기')}</button><button className="ct-chip" onClick={onBlock}><Icon name="close" />{tt('차단하기')}</button></div>
    </div>
  );
}

/** 이유를 고르면 바로 신고돼요. text가 있으면 그 말, 없으면 프로필 신고 */
function Report({ name, text, onPick }: { name: string; text?: string; onPick: (why: Why) => void }) {
  return (
    <>
      <SheetHead title={text ? tt('이 말을 신고할까요?') : tt('{n}님의 프로필을 신고할까요?', { n: name })} />
      {REASONS.map(([why, label]) => <button key={why} className="rm-row" onClick={() => onPick(why)}><span><b>{tt(label)}</b></span><Icon name="chev" /></button>)}
      <p className="rm-none">{text ? tt('이 말과 앞뒤 몇 줄을 운영자가 볼 수 있게 30일 동안 보관해요. 상대에게는 알리지 않아요') : tt('별명, 자기소개, 사진을 운영자가 볼 수 있게 30일 동안 보관해요. 상대에게는 알리지 않아요')}</p>
    </>
  );
}

/** 내 프로필 고치기: 사진, 별명, 자기소개 */
function EditMe({ me, c, onSave, onLeave }: { me: Me; c: number; onSave: (m: Me) => void; onLeave: () => void }) {
  const { toast } = useUi();
  const [m, setM] = useState(me);
  const file = useRef<HTMLInputElement>(null);
  const pick = async (f?: File) => {
    if (!f) return;
    const pic = await shrink(f).catch(() => '');
    if (pic) setM((x) => ({ ...x, pic })); else toast(tt('이 사진은 쓸 수 없어요. 다른 사진을 골라 주세요'));
  };
  return (
    <div className="ct rm-pf rm-edit">
      <Grab />
      <h2 className="rm-ttl">{tt('프로필 꾸미기')}</h2>
      <button className="rm-pic" aria-label={tt('프로필 사진 고르기')} onClick={() => file.current?.click()}><Face name={m.name} pic={m.pic} c={c} big /><i><Icon name="plus" /></i></button>
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      {m.pic && <button className="ct-chip quiet" onClick={() => setM({ ...m, pic: '' })}>{tt('사진 빼기')}</button>}
      <label><small>{tt('별명')}</small>
        <span className="rm-in"><input value={m.name} maxLength={12} onChange={(e) => setM({ ...m, name: e.target.value })} /><button type="button" aria-label={tt('다른 별명')} onClick={() => setM({ ...m, name: anyName() })}><Icon name="repeat" /></button></span></label>
      <label><small>{tt('자기소개')} <span>{m.bio.length}/40</span></small>
        <span className="rm-in"><input value={m.bio} maxLength={40} placeholder={tt('예: 영화 좋아하는 대학생이에요')} onChange={(e) => setM({ ...m, bio: e.target.value })} /></span></label>
      <p className="why"><Icon name="shield" />{tt('같은 방 사람들에게 보여요. 연락처나 얼굴이 또렷한 남의 사진은 올리지 마세요')}</p>
      <button className="rm-go" disabled={!m.name.trim()} onClick={() => onSave({ name: m.name.trim(), bio: m.bio.trim(), pic: m.pic })}>{tt('저장')}</button>
      <button className="rm-leave" onClick={onLeave}>{tt('방에서 나가기')}</button>
    </div>
  );
}

function Talk({ tabs, me, learn, dm, onMe, onList, onDm, onMoved }: { tabs: ReactNode; me: Me; learn: string; dm?: Dm; onMe: (m: Me) => void; onList: () => void; onDm: (d: Dm) => void; onMoved: () => void }) {
  const { speak, openDialog, openSheet, closeLayer, toast } = useUi();
  const native = uiLang(), tag = langTag(learn), l = langIn(learn);
  const [text, setText] = useState('');
  const [draft, setDraft] = useState<{ src: string; r: { text: string; words: Word[] } | 'wait' | null } | null>(null); // 모국어로 쓴 말: 나만 보여요
  const [tr, setTr] = useState<Record<number, string | 'wait'>>({}); // 번역해 본 말
  const [shut, setShut] = useState<number[]>([]); // 번역을 접은 말
  const [fix, setFix] = useState<Record<number, Fix | 'wait' | null>>({}); // 내 말 첨삭
  const [open, setOpen] = useState<number | null>(null);
  const [sug, setSug] = useState<{ en: string; tr: string }[] | 'wait' | null>(null);
  const [moving, setMoving] = useState(false);
  const [seen, setSeen] = useState(() => load(SEEN_KEY, false));
  const picked = useRef(new Set<string>()); // 추천·번역을 그대로 보낸 말 (첨삭 안 해요)
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const alive = useRef(true);
  const mic = useMic(learn, (t) => write(t));
  const r = useRoom(me, learn, (why, t, was) => { if (was && (why === 'swear' || why === 'contact')) { onMe(was); return toast(tt(BAD_ME[why])); } setText((x) => x || t); if (why === 'away' || why === 'expired' || why === 'reports') toast(tt(WHY[why])); else mic.setNote(tt(WHY[why], { l })); }, dm, (e) => event.current(e));
  const person = (id: number) => r.people.find((p) => p.id === id);
  // 1대1 소식: 요청이 오면 물어보고, 방이 생기면 목록에 저장해요. 수락한 쪽은 바로 그 방으로
  const event = useRef((_: RoomEvent) => {});
  event.current = (e) => {
    if (e.t === 'dm') { const d = { room: e.room, pass: e.pass, until: e.until, name: e.with.name, pic: e.with.pic, learn }; saveDm(d); if (e.asked) toast(tt('{n}님이 수락했어요. 대화 목록에서 이어서 얘기해요', { n: d.name })); else onDm(d); return; }
    if (e.t === 'blocked') { toast(tt('{n}님을 차단했어요. 대화 목록에서 풀 수 있어요', { n: e.name })); if (dm) { dropDm(dm.room); onList(); } return; }
    if (e.t === 'reported') return openDialog(tt('신고했어요'), tt('운영자가 확인할게요. 이 사람을 차단할까요? 차단하면 말과 프로필이 안 보여요'), [{ label: tt('괜찮아요') }, { label: tt('차단하기'), kind: 'dark', fn: () => r.block(e.to) }]);
    const p = person(e.from), n = p?.name ?? '';
    if (e.t === 'nope') return toast(tt('{n}님이 이번엔 거절했어요', { n }));
    sfx('get');
    openDialog(tt('{n}님이 1:1 대화를 요청했어요', { n }), p?.bio || tt('수락하면 둘만의 대화방이 7일 동안 열려요'), [
      { label: tt('거절'), fn: () => r.answer(e.from, false) },
      { label: tt('수락'), kind: 'dark', fn: () => r.answer(e.from, true) },
    ]);
  };
  const lost = (ok: boolean) => { if (!ok) toast(tt('연결이 끊겼어요. 잠시 뒤에 다시 해 주세요')); };
  const report = (p: Person, m?: { id: number; text: string }) => openSheet(<Report name={p.name} text={m?.text} onPick={(why) => { closeLayer(); lost(r.report(p.id, why, m?.id)); }} />);
  const block = (p: Person) => openDialog(tt('{n}님을 차단할까요?', { n: p.name }), dm ? tt('이 대화방에서 나가고, 앞으로 말과 프로필이 안 보여요. 상대에게는 알리지 않아요') : tt('말과 프로필이 안 보이고 1:1 요청도 안 와요. 상대에게는 알리지 않아요'), [
    { label: tt('취소') },
    { label: tt('차단하기'), kind: 'dark', fn: () => lost(r.block(p.id)) },
  ]);
  const askDm = (p: Person) => { closeLayer(); if (r.ask(p.id)) toast(tt('{n}님에게 요청을 보냈어요. 수락하면 알려 드려요', { n: p.name })); };
  // 효과음: 남이 보낸 말이 오면 (들어올 때 한꺼번에 받는 지난 말은 빼고)
  useEffect(() => { if (dm && r.at === 'closed') dropDm(dm.room); }, [r.at]); // 닫힌 1대1 방은 목록에서 빼요
  const heard = useRef(-1);
  useEffect(() => {
    if (r.at !== 'on') return;
    if (heard.current >= 0 && r.msgs.slice(heard.current).some((m) => m.who !== r.me)) sfx('get');
    heard.current = r.msgs.length;
  }, [r.msgs.length, r.at]);
  const here = r.people.filter((p) => !p.gone);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { setTr({}); setShut([]); setFix({}); setOpen(null); }, [r.id]); // 방이 바뀌면 번호가 겹쳐요
  const first = useRef(true); // 처음 들어올 때는 바로 맨 아래로 (부드럽게 내리면 중간에 멈출 때가 있어요)
  useEffect(() => { if (!box.current || !r.msgs.length && !draft) return; const b = box.current, end = () => b.scrollTo({ top: b.scrollHeight, behavior: 'auto' });
    if (first.current) { end(); setTimeout(end, 400); } else b.scrollTo({ top: b.scrollHeight, behavior: 'smooth' }); // 사람 줄이 뒤늦게 생기면 높이가 바뀌어서 한 번 더
    first.current = false; }, [r.msgs.length, draft]);

  // AI에게 줄 방 상황 (첨삭·추천). 남이 한 말은 'ai', 내 말은 'me'
  const scene = { title: `A group chat with strangers. Today's question: ${r.question}`.slice(0, 80), who: 'the others', role: 'group chat friends', level: 'beginner', mission: ['small talk'], learn };
  const history = (upto = r.msgs.length) => {
    const h = r.msgs.slice(0, upto).slice(-6).map((m) => ({ who: m.who === r.me ? 'me' as const : 'ai' as const, en: m.text }));
    return h.length ? h : [{ who: 'ai' as const, en: r.question }];
  };

  const send = (t: string, pick = false) => {
    if (r.say(t)) { if (pick) picked.current.add(t); setText(''); setDraft(null); setSug(null); mic.setNote(''); } else { setText(t); mic.setNote(tt(WHY.lost)); }
  };
  const toLearn = async (src: string) => {
    setText(''); setSug(null); setDraft({ src, r: 'wait' });
    const got = await aiTranslate(src, learn, [...r.msgs].reverse().find((m) => m.who !== r.me)?.text);
    if (alive.current) setDraft((d) => (d?.src === src ? { src, r: got } : d));
  };
  function write(raw: string) {
    const t = raw.trim();
    if (!t) return;
    if (needsLearn(t, native, learn)) toLearn(t); else send(t);
  }
  const translate = async (id: number, en: string) => {
    if (tr[id]) { setShut((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])); return; }
    setTr((x) => ({ ...x, [id]: 'wait' }));
    const got = await aiTranslate(en, learn);
    if (!alive.current) return;
    setTr(({ [id]: _, ...x }) => (got ? { ...x, [id]: got.text } : x));
    if (!got) toast(aiLimited ? tt('오늘 쓸 수 있는 번역을 다 썼어요. 내일 다시 써 주세요') : tt('지금은 번역을 못 불러왔어요. 잠시 뒤에 다시 해 주세요'));
  };
  const askFix = async (i: number) => {
    const m = r.msgs[i];
    if (open === m.id) { setOpen(null); return; }
    setOpen(m.id);
    if (fix[m.id] || !aiOn) return;
    setFix((x) => ({ ...x, [m.id]: 'wait' }));
    const got = await aiFix(scene, m.text, 'typed', history(i));
    if (alive.current) setFix((x) => ({ ...x, [m.id]: got }));
  };
  const suggest = async () => {
    setSug('wait'); mic.setNote('');
    const got = await aiSuggest(scene, history());
    if (!alive.current) return;
    setSug((s) => (s === 'wait' ? got : s));
    if (!got) mic.setNote(aiLimited ? tt('오늘 쓸 수 있는 추천을 다 썼어요. 내일 다시 써 주세요') : tt('지금은 추천할 말을 못 불러왔어요'));
  };
  const move = async () => {
    setMoving(true);
    const got = await moveRoom(me, learn);
    if (!alive.current) return;
    setMoving(false);
    if (got === 'ok') { toast(tt('다른 방에 들어왔어요')); onMoved(); }
    else toast(got === 'none' ? tt('지금은 갈 수 있는 다른 방이 없어요. 조금 뒤에 다시 해 주세요') : got === 'limit' ? tt('오늘은 방을 더 바꿀 수 없어요') : tt('지금은 방을 못 바꿨어요. 잠시 뒤에 다시 해 주세요'));
  };
  const leaveDm = () => openDialog(tt('대화방에서 나갈까요?'), tt('나가면 이 대화는 다시 볼 수 없어요'), [
    { label: tt('취소') },
    { label: tt('나가기'), kind: 'dark', fn: () => { r.bye(); if (dm) dropDm(dm.room); onList(); } },
  ]);
  const leave = () => openDialog(tt('방에서 나갈까요?'), tt('다시 들어오면 다른 방일 수 있어요'), [
    { label: tt('취소') },
    { label: tt('나가기'), kind: 'dark', fn: async () => { if (await leaveRoom(learn)) onList(); else toast(tt('지금은 나가지 못했어요. 잠시 뒤에 다시 해 주세요')); } },
  ]);
  const editMe = () => openSheet(<EditMe me={me} c={r.me} onSave={(m) => { closeLayer(); onMe(m); if (r.at === 'swear' || r.at === 'contact') onMoved(); }} onLeave={() => { closeLayer(); leave(); }} />);
  const showPerson = (p: Person) => (p.id === r.me ? editMe() : openSheet(<Profile p={p} pic={r.pics[p.id]} onAsk={dm || p.gone ? undefined : () => askDm(p)} onReport={() => report(p)} onBlock={() => block(p)} />));
  const other = dm ? r.people.find((p) => p.id !== r.me) : undefined;

  return (
    <section className={`screen ct ct-talk rm${dm ? '' : ' ct-tab'}`}>
      {!dm && tabs}
      <header className="ct-head">
        {dm && <button aria-label={tt('뒤로')} onClick={onList}><Icon name="back" /></button>}
        {dm ? <p><b>{dm.name}</b><small role="status">{r.at === 'on' ? `${other?.gone ? tt('대화방을 나갔어요') : other?.on ? tt('접속 중') : tt('지금은 없어요')} · ${left(r.until)}` : r.at === 'wait' ? tt('연결하는 중…') : ''}</small></p>
          : <p><b lang={tag}>{r.question || tt('그룹방')}</b><small role="status">{r.at === 'on' ? `${tt('{n}명', { n: here.length })} · ${left(r.until)}` : r.at === 'wait' ? tt('연결하는 중…') : ''}</small></p>}
        {dm ? <button className="out" onClick={leaveDm}>{tt('나가기')}</button> : <>
          <button className="rd" aria-label={tt('대화 목록')} onClick={onList}><Icon name="chat" />{loadDms().length > 0 && <i className="dot" />}</button>
          <button className="out" disabled={moving || r.at !== 'on'} onClick={move}><Icon name="swap" />{tt('다른 방')}</button>
        </>}
      </header>
      {r.at === 'on' && !dm && <div className="rm-who" role="list" aria-label={tt('방에 있는 사람')}>
        {[...here].sort((a, b) => Number(b.id === r.me) - Number(a.id === r.me)).map((p) => (
          <button key={p.id} role="listitem" className={p.on ? 'on' : ''} onClick={() => showPerson(p)}>
            <Face name={p.name} pic={r.pics[p.id]} c={p.id} />
            <small>{p.id === r.me ? tt('나') : p.name}</small>
          </button>
        ))}
      </div>}
      <div className="ct-body" ref={box} aria-live="polite">
        {!seen && !dm && r.at === 'on' && (
          <div className="ct-card rm-hi">
            <div className="rm-hi-top">
              <button className="rm-hi-me" aria-label={tt('프로필 꾸미기')} onClick={editMe}><Face name={me.name} pic={me.pic} c={r.me} /></button>
              <p><small>{tt('반가워요!')}</small><b>{tt('{n}(으)로 들어왔어요', { n: me.name })}</b></p>
              <button className="rm-hi-x" aria-label={tt('닫기')} onClick={() => { put(SEEN_KEY, true); setSeen(true); }}><Icon name="close" /></button>
            </div>
            <ul>
              <li><i><Icon name="globe" /></i>{tt('{l}로만 보내요. 내 언어로 쓰면 {l}로 바꿔 드려요', { l })}</li>
              <li><i><Icon name="shield" /></i>{tt('전화번호, 주소, 다른 앱 아이디는 남기지 마세요')}</li>
              <li><i><Icon name="clock" /></i>{tt('하루 뒤에 방이 닫히고 대화도 지워져요')}</li>
            </ul>
            <button className="rm-hi-pf" onClick={editMe}><Icon name="user" /><span><b>{tt('프로필 꾸미기')}</b><small>{tt('사진과 자기소개를 걸 수 있어요')}</small></span><Icon name="chev" /></button>
          </div>
        )}
        {r.at === 'on' && !r.msgs.length && <p className="rm-none">{dm ? tt('{n}님과 둘만의 대화방이에요. 먼저 인사해 보세요', { n: dm.name }) : here.length < 2 ? tt('지금은 혼자 있어요. 오늘의 질문에 먼저 답을 남기면 들어온 사람이 볼 수 있어요') : tt('아직 아무 말도 없어요. 오늘의 질문에 먼저 답해 보세요')}</p>}
        {r.msgs.map((m, i) => {
          const same = r.msgs[i - 1]?.who === m.who;
          if (m.who === r.me) {
            const f = fix[m.id];
            return (
              <div key={m.id} className={`me${same ? ' same' : ''}`}>
                <div className="bub" lang={tag}>{m.text}</div>
                {aiOn && !picked.current.has(m.text) && (open === m.id
                  ? (f === 'wait' ? <FixWait /> : <FixCard said={m.text} lang={learn} f={f ?? undefined} b={f ? { en: f.better, tr: f.tr } : null} onClose={() => setOpen(null)} />)
                  : <button className={`ct-chip${f ? '' : ' quiet'}`} onClick={() => askFix(i)}><Icon name="pencil" />{f ? tt('첨삭 보기') : tt('첨삭하기')}</button>)}
              </div>
            );
          }
          const t = tr[m.id], on = !!t && !shut.includes(m.id), p = person(m.who);
          return (
            <div key={m.id} className={`ai${same ? ' same' : ''}`}>
              {same || !p ? <i className="rm-gap" /> : <button className="rm-at" aria-label={tt('{n}의 프로필', { n: p.name })} onClick={() => showPerson(p)}><Face name={p.name} pic={r.pics[p.id]} c={dm ? p.name.charCodeAt(0) : p.id} /></button>}
              <div>
                {!same && <small className="nm">{p?.name ?? ''}</small>}
                <button className="bub" aria-label={`${m.text} ${tt('듣기')}`} onClick={() => speak(m.text, learn)}><span lang={tag}>{m.text}</span>{on && t !== 'wait' && <small className="rm-trtx" lang={native}>{t}</small>}</button>
                {native !== learn && <button className={`rm-tr${t === 'wait' ? ' wait' : ''}`} aria-expanded={on} aria-busy={t === 'wait'} disabled={t === 'wait'} onClick={() => translate(m.id, m.text)}>
                  <Icon name="lang" /><span>{t === 'wait' ? tt('번역하는 중') : on ? tt('원문만 보기') : tt('번역 보기')}</span>
                </button>}
                {p && <button className="rm-tr" aria-label={tt('이 말 신고하기')} onClick={() => report(p, m)}><Icon name="flag" /></button>}
              </div>
            </div>
          );
        })}
        {draft && <>
          <div className="me"><div className="bub native" lang={native}>{draft.src}</div></div>
          <div className="ct-card">
            <small className="dir">{tt('{l}로 이렇게 보내시겠어요?', { l })} · {tt('나만 보여요')}</small>
            {draft.r === 'wait' ? <Dots /> : draft.r ? <>
              <p className="ct-xbig" lang={tag}>{draft.r.text}</p>
              <div className="ct-acts"><button className="ct-chip pri" onClick={() => { if (draft.r && draft.r !== 'wait') { sfx('send'); send(draft.r.text.slice(0, 300), true); } }}><Send />{tt('이대로 보내기')}</button><Hear text={draft.r.text} lang={learn} /><button className="ct-chip quiet" onClick={() => setDraft(null)}>{tt('취소')}</button></div>
              <Words words={draft.r.words} lang={learn} />
            </> : <><p className="why">{aiLimited ? tt('오늘 쓸 수 있는 번역을 다 썼어요. 내일 다시 써 주세요') : tt('지금은 번역을 못 불러왔어요. 잠시 뒤에 다시 해 주세요')}</p><div className="ct-acts"><button className="ct-chip" onClick={() => toLearn(draft.src)}><Icon name="repeat" />{tt('다시 시도')}</button></div></>}
          </div>
        </>}
        {(r.at === 'closed' || r.at === 'limit') && (
          <div className="ct-card rm-end"><b>{r.at === 'closed' && dm ? tt('대화방이 닫혔어요') : r.at === 'closed' ? tt('하루가 지나서 방이 닫혔어요') : tt('오늘은 새 방에 더 들어갈 수 없어요')}</b>
            <button className="ct-chip pri" onClick={r.at === 'closed' && !dm ? onMoved : onList}>{r.at === 'closed' && !dm ? tt('새 방 보기') : tt('돌아가기')}</button></div>
        )}
        {r.at === 'banned' && <div className="ct-card rm-end"><b>{tt('지금은 그룹방을 쓸 수 없어요')}</b><p>{tt('규칙을 어겨서 이용이 막혔어요. 잘못된 것 같으면 문의 이메일로 알려 주세요')}</p><button className="ct-chip pri" onClick={onList}>{tt('돌아가기')}</button></div>}
        {(r.at === 'swear' || r.at === 'contact') && <div className="ct-card rm-end"><b>{tt(BAD_ME[r.at])}</b><button className="ct-chip pri" onClick={editMe}>{tt('프로필 꾸미기')}</button></div>}
        <MicWarn err={mic.err} />
      </div>
      <Rise on={!!sug} className="ct-xsg">
        <div className="ct-card">
          <small className="ct-xhd">{tt('이렇게 말해 보는 건 어때요?')}<button aria-label={tt('닫기')} onClick={() => setSug(null)}><Icon name="close" /></button></small>
          {sug === 'wait' ? <Dots /> : sug?.map((s) => (
            <div key={s.en} className="ct-xop">
              <button onClick={() => { setSug(null); setText(s.en); input.current?.focus(); }}><b lang={tag}>{s.en}</b>{s.tr && <span>{s.tr}</span>}</button>
              <button aria-label={`${s.en} ${tt('듣기')}`} onClick={() => speak(s.en, learn)}><Icon name="speak" /></button>
            </div>
          ))}
        </div>
      </Rise>
      {aiOn && (r.at === 'on' || r.at === 'wait') && <AskTip on={!!sug} disabled={r.at !== 'on'} onAsk={suggest} />}
      {(r.at === 'on' || r.at === 'wait') && <Foot value={text} onChange={setText} onSend={() => write(text)} placeholder={tt('{l}로 써 보세요', { l })} lang={tag} mic={mic} max={200} busy={r.at !== 'on'} inputRef={input} />}
    </section>
  );
}
