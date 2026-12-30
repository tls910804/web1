import { useEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from 'react';
import '../room.css';
import { tt, uiLang } from '../i18n';
import { Icon } from '../components/Icon';
import { SheetHead } from '../components/Layer';
import { Alert, AlertDescription } from '../components/ui/alert';
import { Button } from '../components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '../components/ui/empty';
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from '../components/ui/field';
import { Input } from '../components/ui/input';
import { Item, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from '../components/ui/item';
import { NativeSelect, NativeSelectOption } from '../components/ui/native-select';
import { CONTACT, type ICON } from '../constants';
import { aiFix, aiLimited, aiOn, aiSuggest, aiTranslate, type Fix, type Word } from '../lib/callAi';
import { daysIn, opensAt } from '../lib/age';
import { load, put } from '../lib/chat';
import { grow, logout, tooYoung, useGate, withdraw } from '../lib/login';
import { needsLearn } from '../lib/native';
import { langIn, langTag } from '../lib/text';
import { dropDm, leaveRoom, loadBlocks, loadDms, moveRoom, saveDm, shrink, unblock, useRoom, type Dm, type Me, type NoWhy, type Person, type RoomEvent, type Why } from '../lib/room';
import { sfx } from '../lib/sfx';
import { useUi } from '../ui';
import { GOOGLE, openDoc, useAccount, useLogin } from './Account';
import { AskTip, Dots, FixCard, FixWait, Foot, Hear, keepKeyboard, MicWarn, Rise, Send, useMic, Words } from './ChatParts';

// 그룹방: 모르는 사람들과 배우는 말로 얘기하는 방 (언어마다 따로). 들어가면 서버가 빈자리 있는 방을 무작위로 골라 줘요
const ME_KEY = 'room-me';
const SEATS = 6; // 방 하나에 들어오는 사람 수 (서버의 ROOM.seats와 같아요)
const SEEN_KEY = 'room-seen'; // 처음 안내를 닫았는지
const NAMES = ['Sunny', 'Mango', 'Cloud', 'Pebble', 'Coco', 'Maple', 'Pixel', 'Olive', 'Comet', 'Peach', 'Waffle', 'Breeze', 'Kiwi', 'Panda', 'Mocha', 'Star'];
const anyName = () => NAMES[Math.floor(Math.random() * NAMES.length)];
const WHY: Record<NoWhy, string> = {
  not_english: '방에는 {l}만 보낼 수 있어요', length: '너무 길어요. 조금 줄여 주세요', slow: '너무 빨라요. 잠시 뒤에 다시 보내 주세요',
  lost: '연결이 끊겨서 못 보냈어요. 다시 보내 주세요',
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

type RoomProps = { tabs: ReactNode; learn: string; onList: () => void; onDm: (d: Dm) => void; dm?: Dm };
/** dm이 있으면 그 1대1 방, 없으면 그룹방. onDm: 1대1 방 열기, onList: 대화 목록 */
export function Room(p: RoomProps) {
  const gate = useGate();
  return gate === 'ok' ? <Inside {...p} /> : <Gate at={gate} tabs={p.tabs} />;
}
const Gate = ({ at, tabs }: { at: 'login' | 'age' | 'young'; tabs: ReactNode }) => (at === 'login' ? <Login tabs={tabs} /> : at === 'age' ? <Age tabs={tabs} /> : <Young tabs={tabs} />);

function Inside({ tabs, learn, onList, onDm, dm }: RoomProps) {
  const [me, setMe] = useState(loadMe);
  const [turn, setTurn] = useState(0); // 다른 방으로 가면 화면을 처음부터 다시 그려요
  const save = (m: Me) => { put(ME_KEY, m); setMe(m); };
  return <Talk key={`${dm?.room}${turn}`} tabs={tabs} me={me} learn={learn} dm={dm} onMe={save} onList={onList} onDm={onDm} onMoved={() => setTurn((t) => t + 1)} />;
}

/** 가운데 안내: 혼자 있을 때, 끊겼을 때, 막혔을 때처럼 대화 대신 보여 줘요 */
function Note({ icon, title, text, top, children }: { icon?: keyof typeof ICON; title: string; text?: string; top?: boolean; children?: ReactNode }) {
  return (
    <Empty className={`rm-card tw:gap-4 tw:px-4 tw:py-5${top ? '' : ' tw:my-auto'}`}>
      <EmptyHeader>
        {icon && <EmptyMedia variant="icon"><Icon name={icon} /></EmptyMedia>}
        <EmptyTitle className="tw:font-bold">{title}</EmptyTitle>
        {text && <EmptyDescription>{text}</EmptyDescription>}
      </EmptyHeader>
      {children && <EmptyContent className="tw:flex-row tw:flex-wrap tw:justify-center tw:gap-2">{children}</EmptyContent>}
    </Empty>
  );
}

/** 그룹방에 들어가기 전 로그인 */
function Login({ tabs }: { tabs: ReactNode }) {
  const { busy, err, start } = useLogin('chat');
  return (
    <section className="screen ct ct-tab rm-list">
      {tabs}
      <div className="ct-body tw:pt-4">
        <Empty className="rm-card tw:gap-5 tw:px-4 tw:py-6">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Icon name="users" /></EmptyMedia>
            <EmptyTitle className="tw:font-bold">{tt('그룹방은 로그인하고 들어가요')}</EmptyTitle>
            <EmptyDescription>{tt('이름과 이메일은 받지 않아요')}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="tw:max-w-none tw:gap-2">
            {/* 색은 구글이 정한 것 */}
            <Button size="lg" className="tw:whitespace-normal tw:!border tw:!border-[#747775] tw:!bg-white tw:!text-[#1f1f1f] tw:dark:!border-[#8e918f] tw:dark:!bg-[#131314] tw:dark:!text-[#e3e3e3]" disabled={busy} onClick={start}>{GOOGLE}{tt('Google로 계속하기')}</Button>
            <p role="status" className={`tw:text-sm tw:empty:hidden ${err ? 'tw:text-destructive' : 'tw:text-muted-foreground'}`}>{err || (busy && tt('로그인하는 중이에요'))}</p>
            <p className="tw:mt-3 tw:text-xs tw:text-muted-foreground">{tt('계속하면 아래 내용에 동의하게 돼요')}</p>
            <div className="tw:-mt-2 tw:flex tw:flex-wrap tw:justify-center">
              <Button variant="link" className="tw:text-xs" onClick={() => openDoc('terms')}>{tt('이용약관')}</Button>
              <Button variant="link" className="tw:text-xs" onClick={() => openDoc('privacy')}>{tt('개인정보처리방침')}</Button>
            </div>
          </EmptyContent>
        </Empty>
        <p className="tw:mt-1 tw:text-center tw:text-sm tw:text-muted-foreground">{tt('AI 채팅과 번역은 로그인 없이 쓸 수 있어요')}</p>
      </div>
    </section>
  );
}

type Part = 'year' | 'month' | 'day';
const PART: Record<Part, string> = { year: '태어난 해', month: '태어난 달', day: '태어난 날' };
/** 만 14세가 안 됐어요. 계정은 바로 지우고, 인터넷이 끊겨 못 지웠으면 이 화면을 다시 볼 때 지워요 */
function Young({ tabs }: { tabs: ReactNode }) {
  useEffect(() => { withdraw(); }, []);
  return (
    <section className="screen ct ct-tab rm-list">
      {tabs}
      <div className="ct-body tw:pt-4"><Note top icon="shield" title={tt('아직 그룹방에 들어갈 수 없어요')} text={tt('그룹방은 만 14세부터 쓸 수 있어요. AI 채팅과 번역은 그대로 쓸 수 있어요')} /></div>
    </section>
  );
}

/** 로그인하고 처음 한 번만: 생년월일과 별명. 생년월일은 서버로 안 보내고 만 14세가 넘었다는 것만 알려요 */
function Age({ tabs }: { tabs: ReactNode }) {
  const [name, setName] = useState(() => loadMe().name);
  const [busy, setBusy] = useState(false);
  const [b, setB] = useState<Record<Part, string>>({ year: '', month: '', day: '' });
  const [err, setErr] = useState('');
  const tag = langTag(uiLang()), this_ = new Date().getFullYear(), days = daysIn(+b.year, +b.month);
  const show = (o: Intl.DateTimeFormatOptions, y: number, m = 0, d = 1) => new Intl.DateTimeFormat(tag, o).format(new Date(y, m, d));
  // 칸 순서는 그 언어에서 날짜를 쓰는 순서대로
  const order = new Intl.DateTimeFormat(tag, { year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts().map((x) => x.type).filter((t): t is Part => t in PART);
  const list: Record<Part, [number, string][]> = {
    year: Array.from({ length: 121 }, (_, i) => [this_ - i, show({ year: 'numeric' }, this_ - i)]),
    // 베트남어는 짧은 달 이름도 'Tháng 10'이라 칸을 넘쳐요. 이름표가 달이니 숫자만
    month: Array.from({ length: 12 }, (_, i) => [i + 1, show({ month: tag.startsWith('vi') ? 'numeric' : 'short' }, 2000, i)]),
    day: Array.from({ length: days }, (_, i) => [i + 1, show({ day: 'numeric' }, 2000, 0, i + 1)]),
  };
  const pick = (k: Part, v: string) => {
    const n = { ...b, [k]: v }, gone = +n.day > daysIn(+n.year, +n.month); // 2월 30일처럼 없는 날이 되면 날만 비워요
    setB(gone ? { ...n, day: '' } : n);
    setErr(gone ? tt('그 달에는 없는 날이에요. 날을 다시 골라 주세요') : '');
  };
  const check = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (order.some((k) => !b[k])) return setErr(tt('세 칸을 모두 골라 주세요'));
    const at = opensAt([b.year, b.month.padStart(2, '0'), b.day.padStart(2, '0')].join('-'));
    if (at === null) return setErr(tt('날짜를 다시 확인해 주세요'));
    if (at > Date.now()) return tooYoung(at);
    put(ME_KEY, { ...loadMe(), name: name.trim() });
    setBusy(true);
    if (!(await grow())) { setBusy(false); setErr(tt('연결이 끊겼어요. 잠시 뒤에 다시 해 주세요')); }
  };
  const full = order.every((k) => b[k]);
  return (
    <section className="screen ct ct-tab rm-list">
      {tabs}
      <div className="ct-body tw:pt-4">
        <form className="rm-card tw:p-3 tw:pt-5" noValidate onSubmit={check}>
            <FieldSet className="tw:gap-4 tw:p-0">
              <FieldLegend className="tw:mb-4 tw:w-full tw:p-0 tw:text-center tw:text-lg tw:font-bold">{tt('처음 한 번만 알려 주세요')}</FieldLegend>
              <NameField id="b-name" name={name} onName={setName} />
              <div className="tw:grid tw:grid-cols-3 tw:gap-1.5">
                {order.map((k) => (
                  <Field key={k} className="tw:justify-end tw:gap-1.5">
                    <FieldLabel htmlFor={`b-${k}`} className="tw:text-xs tw:text-muted-foreground">{tt(PART[k])}</FieldLabel>
                    <NativeSelect id={`b-${k}`} name={`bday-${k}`} autoComplete={`bday-${k}`} value={b[k]} aria-invalid={!!err && (full || !b[k])} aria-describedby="b-err" onChange={(e) => pick(k, e.target.value)}>
                      <NativeSelectOption value="">{tt('고르기')}</NativeSelectOption>
                      {list[k].map(([v, t]) => <NativeSelectOption key={v} value={v}>{t}</NativeSelectOption>)}
                    </NativeSelect>
                  </Field>
                ))}
              </div>
              <div id="b-err"><FieldError>{err}</FieldError></div>
              <Safe>{tt('생년월일은 서버로 보내지 않아요. 만 14세가 넘었는지만 남겨요')}</Safe>
              <Button type="submit" size="lg" disabled={busy}>{tt('시작하기')}</Button>
            </FieldSet>
          </form>
        <Button variant="link" className="tw:mx-auto tw:mt-1 tw:flex tw:text-sm" onClick={logout}>{tt('다른 계정으로 로그인')}</Button>
      </div>
    </section>
  );
}

/** 파란 바탕의 개인정보 안내 */
const Safe = ({ children }: { children: ReactNode }) => <Alert role="note" className="tw:rounded-xl tw:border-0 tw:bg-(--ds-tint) tw:px-3 tw:py-2.5"><Icon name="shield" style={{ color: 'var(--ds-blue)' }} /><AlertDescription className="tw:text-xs">{children}</AlertDescription></Alert>;

/** 목록 한 줄. onClick이 있으면 줄 전체가 버튼이에요 */
function Row({ face, title, sub, onClick, children }: { face?: ReactNode; title: string; sub?: string; onClick?: () => void; children?: ReactNode }) {
  const inside = <>
    {face && <ItemMedia className="tw:[&>.rm-face]:size-12">{face}</ItemMedia>}
    <ItemContent className="tw:gap-0.5"><ItemTitle className="tw:text-base tw:font-bold tw:break-words">{title}</ItemTitle>{sub && <ItemDescription>{sub}</ItemDescription>}</ItemContent>
    {children ?? <Icon name="chev" />}
  </>, c = 'tw:w-full tw:flex-nowrap tw:gap-3 tw:rounded-2xl tw:px-3 tw:py-2.5 tw:min-h-13 tw:active:bg-accent';
  return onClick ? <Item asChild className={c}><button onClick={onClick}>{inside}</button></Item> : <Item className={c}>{inside}</Item>;
}
const Head = ({ text, n }: { text: string; n: number }) => <h2 className="tw:mx-3 tw:mt-5 tw:mb-1 tw:text-sm tw:font-bold tw:text-muted-foreground">{text}{n > 0 && ` ${n}`}</h2>;

type ListProps = { tabs: ReactNode; onRoom: () => void; onDm: (d: Dm) => void };
/** 대화 목록: 맨 위 그룹방, 아래로 1대1 방, 맨 아래 내 계정 */
export function RoomList(p: ListProps) {
  const gate = useGate();
  return gate === 'ok' ? <List {...p} /> : <Gate at={gate} tabs={p.tabs} />;
}
function List({ tabs, onRoom, onDm }: ListProps) {
  const { toast } = useUi();
  const { askOut, askQuit } = useAccount();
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
        <Row face={<i className="rm-face tw:!bg-none tw:!bg-(--ds-tint) tw:!text-primary" aria-hidden="true"><Icon name="users" /></i>} title={tt('그룹방')} sub={tt('최대 6명까지 들어와요')} onClick={onRoom} />
        <Head text={tt('1:1 대화')} n={dms.length} />
        {dms.length ? dms.map((d) => <Row key={d.room} face={<Face name={d.name} pic={d.pic} c={d.name.charCodeAt(0)} />} title={d.name} sub={left(d.until)} onClick={() => onDm(d)} />)
          : <Note top title={tt('아직 1:1 대화가 없어요')} text={tt('그룹방에서 사람을 누르면 1:1 대화를 요청할 수 있어요')} />}
        {blocks.length > 0 && <Head text={tt('차단한 사람')} n={blocks.length} />}
        {blocks.map((b) => (
          <Row key={b.id} face={<Face name={b.name} c={b.name.charCodeAt(0)} />} title={b.name}>
            <Button variant="outline" aria-label={tt('{n}님 차단 풀기', { n: b.name })} onClick={() => free(b)}>{tt('차단 풀기')}</Button>
          </Row>
        ))}
        <Head text={tt('내 계정')} n={0} />
        <Row title={tt('로그아웃')} onClick={askOut} />
        <Row title={tt('탈퇴하기')} onClick={askQuit} />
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
    <div className="ct rm-sheet">
      <SheetHead title={tt('{n}의 프로필', { n: p.name })} />
      <div className="tw:flex tw:items-center tw:gap-4">
        <Face name={p.name} pic={pic} c={p.id} big />
        <div className="tw:min-w-0 tw:flex-1">
          <small className="tw:text-sm tw:font-semibold tw:text-muted-foreground">{p.gone ? tt('대화방을 나갔어요') : p.on ? tt('접속 중') : tt('지금은 없어요')}</small>
          <p className="tw:text-base tw:break-words">{p.bio || tt('아직 자기소개가 없어요')}</p>
        </div>
      </div>
      {onAsk && <>
        <Button size="lg" disabled={!p.on} onClick={onAsk}><Icon name="chat" />{tt('1:1 대화 요청')}</Button>
        <p className="tw:-mt-1 tw:text-center tw:text-sm tw:text-muted-foreground">{p.on ? tt('상대가 수락하면 둘만의 대화방이 7일 동안 열려요') : tt('지금 방에 들어와 있는 사람에게만 요청할 수 있어요')}</p>
      </>}
      <div className="rm-two"><Button variant="outline" onClick={onReport}><Icon name="flag" />{tt('신고하기')}</Button><Button variant="outline" onClick={onBlock}><Icon name="close" />{tt('차단하기')}</Button></div>
    </div>
  );
}

/** 이유를 고르면 바로 신고돼요. text가 있으면 그 말, 없으면 프로필 신고 */
function Report({ name, text, onPick }: { name: string; text?: string; onPick: (why: Why) => void }) {
  return (
    <div className="ct rm-sheet">
      <SheetHead title={text ? tt('이 말을 신고할까요?') : tt('{n}님의 프로필을 신고할까요?', { n: name })} />
      {text && <p className="tw:line-clamp-2 tw:rounded-xl tw:bg-muted tw:px-3 tw:py-2 tw:text-sm tw:break-words">{text}</p>}
      <p className="tw:text-base tw:font-bold">{tt('이유를 고르면 바로 신고돼요')}</p>
      <ItemGroup className="tw:-mx-3">{REASONS.map(([why, label]) => <Row key={why} title={tt(label)} onClick={() => onPick(why)} />)}</ItemGroup>
      <Safe>{text ? tt('이 말과 앞뒤 몇 줄을 운영자가 볼 수 있게 30일 동안 보관해요. 상대에게는 알리지 않아요') : tt('별명, 자기소개, 사진을 운영자가 볼 수 있게 30일 동안 보관해요. 상대에게는 알리지 않아요')}</Safe>
    </div>
  );
}

/** 별명 칸: 비우면 바로 알려 주고, 옆 버튼으로 무작위 별명을 골라요 */
function NameField({ id, name, onName }: { id: string; name: string; onName: (v: string) => void }) {
  const empty = !name.trim();
  return (
    <Field className="tw:gap-1.5">
      <FieldLabel htmlFor={id}>{tt('별명')}</FieldLabel>
      <div className="tw:flex tw:gap-2 tw:text-base">
        <Input id={id} className="tw:flex-1" value={name} maxLength={12} autoComplete="off" aria-invalid={empty} aria-describedby={`${id}-err`} onChange={(e) => onName(e.target.value)} />
        <Button type="button" variant="outline" className="tw:h-12" onClick={() => onName(anyName())}><Icon name="repeat" />{tt('다른 별명')}</Button>
      </div>
      <div id={`${id}-err`}>{empty && <FieldError>{tt('별명을 써 주세요')}</FieldError>}</div>
    </Field>
  );
}

/** 내 프로필 고치기: 사진, 별명, 자기소개 */
function EditMe({ me, c, onSave }: { me: Me; c: number; onSave: (m: Me) => void }) {
  const { toast } = useUi();
  const [m, setM] = useState(me);
  const file = useRef<HTMLInputElement>(null);
  const empty = !m.name.trim();
  const pick = async (f?: File) => {
    if (!f) return;
    const pic = await shrink(f).catch(() => '');
    if (pic) setM((x) => ({ ...x, pic })); else toast(tt('이 사진은 쓸 수 없어요. 다른 사진을 골라 주세요'));
  };
  return (
    <div className="ct rm-sheet">
      <SheetHead title={tt('프로필 꾸미기')} />
      <button className="rm-pic" aria-label={tt('프로필 사진 고르기')} onClick={() => file.current?.click()}><Face name={m.name} pic={m.pic} c={c} big /><i><Icon name="plus" /></i></button>
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      {m.pic && <Button variant="ghost" className="tw:-my-2 tw:self-center" onClick={() => setM({ ...m, pic: '' })}>{tt('사진 빼기')}</Button>}
      <NameField id="me-name" name={m.name} onName={(name) => setM({ ...m, name })} />
      <Field className="tw:gap-1.5 tw:text-base">
        <FieldLabel htmlFor="me-bio" className="tw:justify-between">{tt('자기소개')} <span className="tw:font-normal tw:text-muted-foreground">{m.bio.length}/40</span></FieldLabel>
        <Input id="me-bio" value={m.bio} maxLength={40} placeholder={tt('예: 영화 좋아하는 대학생이에요')} onChange={(e) => setM({ ...m, bio: e.target.value })} />
      </Field>
      <Safe>{tt('같은 방 사람들에게 보여요. 연락처나 얼굴이 또렷한 남의 사진은 올리지 마세요')}</Safe>
      <Button size="lg" disabled={empty} onClick={() => onSave({ name: m.name.trim(), bio: m.bio.trim(), pic: m.pic })}>{tt('저장')}</Button>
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
  const read = () => { put(SEEN_KEY, true); setSeen(true); };
  const [slow, setSlow] = useState(false); // 4초 넘게 못 이었어요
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
  useEffect(() => { setSlow(false); if (r.at !== 'wait') return; const t = setTimeout(() => setSlow(true), 4000); return () => clearTimeout(t); }, [r.at]);
  const hi = !seen && !dm && r.at === 'on';
  const heard = useRef(-1);
  useEffect(() => {
    if (r.at !== 'on') return;
    if (heard.current >= 0 && r.msgs.slice(heard.current).some((m) => m.who !== r.me)) sfx('get');
    heard.current = r.msgs.length;
  }, [r.msgs.length, r.at]);
  const here = r.people.filter((p) => !p.gone);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { setTr({}); setShut([]); setFix({}); setOpen(null); }, [r.id]); // 방이 바뀌면 번호가 겹쳐요
  // 맨 아래를 보고 있었으면 키보드나 버튼 줄 때문에 높이가 바뀌어도 맨 아래에 둬요
  const end = useRef(false);
  useEffect(() => { const b = box.current!, o = new ResizeObserver(() => { if (end.current) b.scrollTop = b.scrollHeight; }); o.observe(b); return () => o.disconnect(); }, []);
  // 글을 쓰다가 대화 속 버튼을 누르면 키보드가 먼저 닫히며 화면이 밀려서 엉뚱한 곳이 눌려요. 눌린 다음에 닫아요
  const typing = () => document.activeElement === input.current;
  const hold = { onMouseDown: (e: MouseEvent) => { if (typing() && (e.target as Element).closest('button')) e.preventDefault(); }, onClickCapture: () => { if (typing()) input.current?.blur(); } };
  const first = useRef(true); // 처음 들어올 때는 바로 맨 아래로 (부드럽게 내리면 중간에 멈출 때가 있어요)
  useEffect(() => { if (!box.current || !r.msgs.length && !draft) return;
    const b = box.current, down = () => b.scrollTo({ top: b.scrollHeight, behavior: 'auto' });
    if (first.current) { down(); setTimeout(down, 400); } else b.scrollTo({ top: b.scrollHeight, behavior: 'smooth' }); // 사람 줄이 뒤늦게 생기면 높이가 바뀌어서 한 번 더
    first.current = false; end.current = true; }, [r.msgs.length, draft]);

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
    if (hi) read();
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
    // shortcut: 결제가 아직 없어서 안내만. 결제 붙일 때 여기서 시작
    else if (got === 'pay') openDialog(tt('오늘의 무료 이동을 다 썼어요'), tt('프리미엄이면 다른 방으로 마음껏 옮길 수 있어요. 무료로는 하루에 한 번 옮길 수 있어요.'), [
      { label: tt('닫기') },
      { label: tt('프리미엄 시작하기'), kind: 'dark', fn: () => toast(tt('프리미엄은 준비 중이에요')) },
    ]);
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
  const editMe = () => openSheet(<EditMe me={me} c={r.me} onSave={(m) => { closeLayer(); onMe(m); if (r.at === 'swear' || r.at === 'contact') onMoved(); }} />);
  const showPerson = (p: Person) => (p.id === r.me ? editMe() : openSheet(<Profile p={p} pic={r.pics[p.id]} onAsk={dm || p.gone ? undefined : () => askDm(p)} onReport={() => report(p)} onBlock={() => block(p)} />));
  const other = dm ? r.people.find((p) => p.id !== r.me) : undefined;

  const empty = !dm && r.at === 'on' && !r.msgs.length && !draft; // 아직 아무도 말을 안 했어요: 오늘의 질문을 크게 보여 줘요
  const sorted = [...here].sort((a, b) => Number(b.id === r.me) - Number(a.id === r.me) || Number(b.on) - Number(a.on));
  const showAll = () => openSheet(<div className="ct rm-sheet"><SheetHead title={tt('방에 있는 사람')} /><ItemGroup>{sorted.map((p) => (
    <Row key={p.id} face={<Face name={p.name} pic={r.pics[p.id]} c={p.id} />} title={p.name} sub={p.id === r.me ? tt('프로필 꾸미기') : p.on ? tt('접속 중') : tt('지금은 없어요')} onClick={() => showPerson(p)} />
  ))}</ItemGroup></div>);
  const more = () => openSheet(<div className="ct rm-sheet"><SheetHead title={tt('더 보기')} /><ItemGroup>
    <Row face={<Icon name="chat" />} title={tt('대화 목록')} onClick={() => { closeLayer(); onList(); }} />
    {r.at === 'on' && <Row face={<Icon name="close" />} title={tt('나가기')} onClick={leave} />}
  </ItemGroup></div>);

  const list = <Button variant="outline" onClick={onList}><Icon name="chat" />{tt('대화 목록')}</Button>;

  return (
    <section className={`screen ct ct-talk rm${dm ? '' : ' ct-tab'}`} onMouseDown={keepKeyboard}>
      {!dm && tabs}
      {dm ? <header className="ct-head">
        <button aria-label={tt('뒤로')} onClick={onList}><Icon name="back" /></button>
        <p><b>{dm.name}</b><small role="status">{r.at === 'on' ? `${other?.gone ? tt('대화방을 나갔어요') : other?.on ? tt('접속 중') : tt('지금은 없어요')} · ${left(r.until)}` : r.at === 'wait' ? tt('연결하는 중…') : ''}</small></p>
        <Button variant="ghost" onClick={leaveDm}>{tt('나가기')}</Button>
      </header> : (r.at === 'on' || (r.at === 'wait' && r.question)) && <header className="rm-top">
        <div className="rm-bar">
          <button className="rm-who" disabled={r.at !== 'on'} aria-haspopup="dialog" onClick={showAll}>
            {r.at === 'on' && <span>{sorted.slice(0, 3).map((p) => <i key={p.id} className={p.on ? 'on' : ''}><Face name={p.name} pic={r.pics[p.id]} c={p.id} /></i>)}</span>}
            <small role="status">{r.at !== 'on' ? tt('연결하는 중…') : here.length < 2 ? tt('지금은 혼자 있어요') : tt('{n}명', { n: here.length })}</small>
          </button>
          <Button variant="outline" className="tw:rounded-full tw:shadow-none" disabled={moving || r.at !== 'on'} onClick={move}><Icon name="swap" />{tt('다른 방')}</Button>
          <Button variant="outline" size="icon" className="tw:size-11 tw:rounded-full tw:shadow-none" aria-label={tt('더 보기')} aria-haspopup="dialog" onClick={more}><Icon name="more" />{loadDms().length > 0 && <i className="dot" />}</Button>
        </div>
        {!empty && <div className="rm-pin"><small>{tt('오늘의 질문')}</small><h1 lang={tag}>{r.question}</h1></div>}
      </header>}
      <div className="ct-body" ref={box} aria-live="polite" {...hold} onScroll={(e) => { const b = e.currentTarget; end.current = b.scrollHeight - b.scrollTop - b.clientHeight < 40; }}>
        {r.at === 'on' && dm && !r.msgs.length && !draft && <Note title={tt('{n}님과 둘만의 대화방이에요. 먼저 인사해 보세요', { n: dm.name })} />}
        {empty && <>
          <div className="rm-ask">
            <small>{tt('오늘의 질문')}</small>
            <h1 lang={tag}>{r.question}</h1>
            <p>{tt('먼저 답하면 다음 사람이 이어서 말해요')}</p>
            {aiOn ? <Button disabled={!!sug} onClick={suggest}><Icon name="spark" />{tt('답할 말 추천받기')}</Button> : <Button onClick={() => input.current?.focus()}><Icon name="pencil" />{tt('답 쓰기')}</Button>}
          </div>
          <div className="rm-seats">
            <div aria-hidden="true">{sorted.map((p) => <Face key={p.id} name={p.name} pic={r.pics[p.id]} c={p.id} />)}{Array.from({ length: Math.max(0, SEATS - here.length) }, (_, i) => <i key={i} className="none" />)}</div>
            <p>{here.length < SEATS && <span>{tt('{n}자리가 비어 있어요', { n: SEATS - here.length })}</span>}<button onClick={editMe}>{tt('프로필 꾸미기')}</button></p>
          </div>
        </>}
        {r.at === 'wait' && !r.msgs.length && (slow
          ? <Note icon="offline" title={tt('연결이 안 되고 있어요')} text={tt('인터넷을 확인해 주세요. 연결되면 저절로 이어져요')}><Button onClick={onMoved}><Icon name="repeat" />{tt('다시 시도')}</Button>{!dm && list}</Note>
          : <div className="tw:m-auto tw:text-center tw:text-muted-foreground" role="status"><Dots /><p>{tt('연결하는 중…')}</p></div>)}
        {r.msgs.map((m, i) => {
          const same = r.msgs[i - 1]?.who === m.who;
          if (m.who === r.me) {
            const f = fix[m.id];
            return (
              <div key={m.id} className={`me${same ? ' same' : ''}`}>
                <div className="bub" lang={tag}>{m.text}</div>
                {aiOn && !picked.current.has(m.text) && (open === m.id
                  ? (f === 'wait' ? <FixWait /> : <FixCard said={m.text} lang={learn} f={f ?? undefined} b={f ? { en: f.better, tr: f.tr } : null} onClose={() => setOpen(null)} />)
                  : <Button variant={f ? 'outline' : 'ghost'} className="tw:-my-1 tw:text-muted-foreground" onClick={() => askFix(i)}><Icon name="pencil" />{f ? tt('첨삭 보기') : tt('첨삭하기')}</Button>)}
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
                <div className="rm-tools">
                  {native !== learn && <Button variant="outline" size="sm" aria-expanded={on} aria-busy={t === 'wait'} disabled={t === 'wait'} onClick={() => translate(m.id, m.text)}>
                    <Icon name="lang" />{t === 'wait' ? tt('번역하는 중') : on ? tt('원문만 보기') : tt('번역 보기')}
                  </Button>}
                  {p && <Button variant="outline" size="sm" className="flag" aria-label={tt('이 말 신고하기')} onClick={() => report(p, m)}><Icon name="flag" /></Button>}
                </div>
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
        {r.at === 'wait' && slow && r.msgs.length > 0 && <Alert role="status" className="tw:rounded-xl"><Icon name="offline" /><AlertDescription>{tt('연결이 끊겼어요. 다시 잇고 있어요')}</AlertDescription></Alert>}
        {r.at === 'closed' && <Note icon="clock" title={tt('대화방이 닫혔어요')}>{list}</Note>}
        {r.at === 'limit' && <Note icon="clock" title={tt('오늘은 새 방에 더 들어갈 수 없어요')}>{list}</Note>}
        {r.at === 'banned' && <Note icon="shield" title={tt('지금은 그룹방을 쓸 수 없어요')} text={tt('규칙을 어겨서 이용이 막혔어요. 잘못된 것 같으면 문의 이메일로 알려 주세요')}>{CONTACT && <Button asChild><a href={`mailto:${CONTACT}`} className="tw:no-underline">{tt('문의하기')}</a></Button>}{list}</Note>}
        {(r.at === 'swear' || r.at === 'contact') && <Note icon="user" title={tt(BAD_ME[r.at])}><Button onClick={editMe}>{tt('프로필 꾸미기')}</Button>{list}</Note>}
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
      {hi && !sug && <div className="rm-note"><Icon name="shield" /><p><span>{tt('내 언어로 써도 {l}로 바꿔 드려요', { l })}</span><span>{tt('전화번호, 주소, 다른 앱 아이디는 남기지 마세요')}</span></p><button onClick={read}>{tt('알겠어요')}</button></div>}
      {aiOn && !empty && (r.at === 'on' || r.at === 'wait') && <AskTip on={!!sug} disabled={r.at !== 'on'} onAsk={suggest} />}
      {(r.at === 'on' || r.at === 'wait') && <Foot value={text} onChange={setText} onSend={() => write(text)} placeholder={tt('{l}로 써 보세요', { l })} lang={tag} mic={mic} max={200} busy={r.at !== 'on'} inputRef={input} />}
    </section>
  );
}
