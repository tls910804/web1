import { useRef, type ChangeEvent } from 'react';
import { tt, uiLang } from '../i18n';
import { CONTACT, FONT_SIZES, MODES, THEMES } from '../constants';
import { IconButton } from '../components/Button';
import { Icon } from '../components/Icon';
import { Group, Note, Row, ToggleRow } from '../components/Rows';
import { Lbl } from '../components/Layer';
import { notifPerm, pushReady } from '../lib/notify';
import { roomOn } from '../lib/room';
import { useActions } from '../lib/useActions';
import { allCards } from '../lib/feed';
import { normalize, useStore } from '../store';
import { useUi } from '../ui';
import type { AppState, FontKey, ModeKey, ThemeKey } from '../types';
import { LangPickers } from './LangPickers';
import { LevelSheet } from './Sheets';

// 실제로 하는 일만 적어요. 보내는 정보가 바뀌면 (callAi.ts, ai-call-worker) 여기도 같이 고쳐요
const PRIVACY = [
  ['이 기기에 저장하는 것', '저장한 문장, 복습 기록, 설정, AI와 나눈 대화는 이 브라우저에만 저장돼요. 저희 서버에는 보관하지 않아요. 브라우저 기록을 지우면 함께 사라져요.'],
  ['AI 전화와 AI 채팅', '내가 한 말과 바로 앞 대화 몇 줄을 서버(Cloudflare)를 거쳐 Google AI로 보내 답과 목소리를 만들어요. 이름, 연락처, 비밀번호 같은 정보는 말하지 마세요.'],
  ['번역과 할 말 추천', '번역할 글이나 대화 몇 줄을 위와 같은 길로 Google AI에 보내요. 번역한 내용은 이 기기에만 저장돼요.'],
  ...(roomOn ? [['그룹방 로그인', 'Google로 로그인하면 회원 번호를 알아볼 수 없게 바꿔서 서버(Cloudflare)에 보관해요. 이름, 이메일, 생년월일은 받지 않고, 만 14세가 넘었는지와 프로필만 함께 남겨요. 마이 › 탈퇴하기나 그룹방 › 대화 목록 › 탈퇴하기를 누르면 바로 지워요. 이용이 막힌 기록과 신고된 내용은 정해진 기간까지 남아요.'],
    ['그룹방', '그룹방에서 쓴 별명, 프로필 사진, 자기소개와 말은 같은 방 사람들에게 보여요. 서버(Cloudflare)에 보관하고, 탈퇴하면 지워요. 1대1 방의 말은 7일 뒤 방이 닫히면 지워요. 신고된 말과 앞뒤 몇 줄, 신고된 프로필은 30일 동안 보관했다가 지워요. 번역, 첨삭, 할 말 추천을 누르면 그 말과 앞 대화 몇 줄을 Google AI로 보내요. 다른 사람이 쓴 말도 들어갈 수 있어요.']] : []),
  ['사용 횟수', '하루 사용량을 세려고 임의로 만든 기기 번호와 인터넷 주소(IP)별 횟수를 하루 남짓 보관한 뒤 지워요.'],
  ['마이크', '말한 소리는 브라우저의 음성 인식 기능이 글자로 바꿔요. 브라우저에 따라 Google이나 Apple이 소리를 처리할 수 있어요. 저희는 소리를 녹음하거나 저장하지 않아요.'],
  ['영상과 접속 기록', '쇼츠 영상은 유튜브가 직접 보여 주고 유튜브의 개인정보 정책을 따라요. 앱과 음성 파일을 보내 주는 GitHub와 Cloudflare에는 인터넷 주소 같은 접속 기록이 남을 수 있어요.'],
  ['지우는 방법', '마이 › 데이터 › 기록 모두 지우기를 누르면 이 기기의 기록이 모두 지워져요.'],
];

function Header({ title }: { title: string }) {
  const { goBack } = useUi();
  return <div className="hdr"><IconButton label={tt('뒤로')} onClick={goBack}><Icon name="back" /></IconButton><h2>{title}</h2></div>;
}

export function Sub() {
  const { state, set, replace } = useStore();
  const ui = useUi();
  const { sub, openSub, openDialog, openSheet, toast, go } = ui;
  const { exportData } = useActions();
  const fileRef = useRef<HTMLInputElement>(null);

  const setNotify = (key: 'morning' | 'evening') => {
    const p = notifPerm();
    if (state.notify[key]) { set({ notify: { ...state.notify, [key]: false } }); return; }
    if (p === 'granted') { set({ notify: { ...state.notify, [key]: true } }); return; }
    if (p === 'default') {
      Notification.requestPermission().then((r) => { if (r === 'granted') set((s) => ({ notify: { ...s.notify, [key]: true } })); });
    }
  };

  const onImport = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      let data: Partial<AppState> | null;
      try { data = JSON.parse(String(r.result)); } catch { data = null; }
      if (!data || !Array.isArray(data.saved) || !Array.isArray(data.learn)) {
        openDialog(tt('가져오지 못했어요'), tt('Langshorts에서 내보낸 파일이 아니거나 파일이 손상됐어요.'), [{ label: tt('확인'), kind: 'dark' }]);
        return;
      }
      // 모양이 틀린 항목은 빼고 가져온다 (normalize)
      const incoming = normalize({ ...state, ...data });
      openDialog(tt('데이터를 가져올까요?'), tt('저장한 항목 {n}개를 가져와요. 지금 이 기기의 데이터는 파일 내용으로 바뀌어요.', { n: incoming.saved.length }), [
        { label: tt('취소'), kind: 'light' },
        { label: tt('가져오기'), kind: 'dark', fn: () => { replace(incoming); toast(tt('데이터를 가져왔어요')); go('settings'); } },
      ]);
    };
    r.readAsText(f);
  };

  // 저장한 문장뿐 아니라 AI와 나눈 대화, 기기 번호까지 이 앱이 남긴 것을 모두 지워요
  const wipe = () => openDialog(tt('기록을 모두 지울까요?'), tt('저장한 문장, 복습 기록, 설정이 이 기기에서 모두 지워져요. 되돌릴 수 없어요.'), [
    { label: tt('취소'), kind: 'light' },
    { label: tt('삭제'), kind: 'danger', fn: () => { try { localStorage.clear(); } catch { /* 무시 */ } location.reload(); } },
  ]);

  const unhide = () => { const n = state.known.length; set({ known: [] }); toast(tt('숨긴 문장 {n}개를 다시 보여줘요', { n })); };

  let body = null;
  if (sub === 'langs') {
    const n = state.learn.length;
    body = <><Header title={tt('언어')} /><p className="desc">{tt('{n}개 언어 · 문장 {c}개를 배울 수 있어요', { n, c: allCards(state).length })}</p><LangPickers /></>;
  }
  if (sub === 'learn') {
    body = (
      <><Header title={tt('학습')} />
        <Group>
          <ToggleRow label={tt('자동재생')} sub={tt('카드를 넘기면 발음이 자동으로 나와요')} on={state.auto} onClick={() => set({ auto: !state.auto })} />
          <Row label={tt('듣기 속도')} value={`${state.speed}× · ${tt('카드에서 바꿀 수 있어요')}`} onClick={() => set({ speed: state.speed === 1 ? 0.8 : state.speed === 0.8 ? 0.6 : 1 })} />
          <Row label={tt('복습 방식')} value={tt(MODES[state.mode].name)} onClick={() => openSub('review-mode')} />
          <Row label={tt('하루 복습 개수')} value={tt('{n}문장', { n: state.daily })} onClick={() => openSub('review-mode')} />
          <Row label={tt('난이도')} value={tt(state.level)} onClick={() => openSheet(<LevelSheet />)} />
        </Group></>
    );
  }
  if (sub === 'review-mode') {
    body = (
      <><Header title={tt('복습 방식')} />
        <p className="desc" style={{ marginBottom: 14 }}>{tt('기억한 정도에 따라 다음 복습 시점이 달라져요.')}</p>
        <span className="lbl" style={{ marginTop: 0 }}>{tt('복습 간격')}</span>
        {(Object.keys(MODES) as ModeKey[]).map((k) => (
          <button key={k} className={`opt${state.mode === k ? ' on' : ''}`} onClick={() => set({ mode: k })}>
            <span className="rd" /><span><b>{tt(MODES[k].name)}</b><span>{MODES[k].days.map((d) => (d === 1 ? tt('내일') : tt('{n}일', { n: d }))).join(' → ')}</span></span>
          </button>
        ))}
        <Lbl>{tt('하루 복습 개수')}</Lbl>
        <div className="cnt3">{[5, 10, 20].map((n) => <button key={n} className={state.daily === n ? 'on' : ''} onClick={() => set({ daily: n })}><b>{n}</b><span>{tt('문장')}</span></button>)}</div>
        <Note>{tt('이미 정해진 복습 날짜는 그대로 두고, 다음 평가부터 새 간격을 써요.')}</Note></>
    );
  }
  if (sub === 'notify') {
    const p = notifPerm();
    const blocked = p === 'denied' || p === 'unsupported';
    body = (
      <><Header title={tt('알림')} />
        {p === 'denied' && <div className="banner warn"><Icon name="warn" /><div className="tx"><b>{tt('알림이 꺼져 있어요')}</b>{tt('브라우저 설정에서 이 사이트의 알림을 허용해 주세요')}</div></div>}
        {p === 'unsupported' && <div className="banner warn"><Icon name="warn" /><div className="tx"><b>{tt('이 브라우저는 알림을 지원하지 않아요')}</b>{tt('아이폰은 홈 화면에 추가하면 알림을 받을 수 있어요')}</div></div>}
        <Group>
          <ToggleRow label={tt('아침 한 문장')} sub={tt('오전 8시에 오늘의 문장 1개를 보내 드려요')} on={!blocked && state.notify.morning} onClick={() => setNotify('morning')} disabled={blocked} />
          <ToggleRow label={tt('저녁 복습 알림')} sub={tt('복습할 문장이 있는 날만 오후 8시에 알려요')} on={!blocked && state.notify.evening} onClick={() => setNotify('evening')} disabled={blocked} />
        </Group>
        <Note>{pushReady() ? tt('앱을 닫아 두어도 정해진 시각에 알림이 와요. 아이폰은 홈 화면에 추가해야 받을 수 있어요.') : tt('지금은 서버 없이 브라우저만으로 동작해서, 알림 시각이 지난 뒤 앱을 열었을 때 알림을 띄워요.')}</Note></>
    );
  }
  if (sub === 'display') {
    body = (
      <><Header title={tt('화면')} />
        <div className="preview"><div className="words"><span className="w">Nice</span><span className="w key">to meet</span><span className="w">you.</span></div><p className="tr" style={{ marginTop: 8 }}>{tt('만나서 반가워요.')}</p></div>
        <Lbl>{tt('글자 크기')}</Lbl>
        <div className="cnt3">{(Object.keys(FONT_SIZES) as FontKey[]).map((k) => (
          <button key={k} className={state.fontSize === k ? 'on' : ''} onClick={() => set({ fontSize: k })}><b style={{ fontSize: Math.round(18 * FONT_SIZES[k].v) }}>{tt('가')}</b><span>{tt(FONT_SIZES[k].name)}</span></button>
        ))}</div>
        <Lbl>{tt('다크 모드')}</Lbl>
        <div className="cnt3">{(Object.keys(THEMES) as ThemeKey[]).map((k) => (
          <button key={k} className={state.theme === k ? 'on' : ''} onClick={() => set({ theme: k })}><b style={{ fontSize: 16 }}>{tt(THEMES[k])}</b><span>{k === 'system' ? tt('기기 설정 따라') : k === 'dark' ? tt('어두운 화면') : tt('밝은 화면')}</span></button>
        ))}</div></>
    );
  }
  if (sub === 'data') {
    body = (
      <><Header title={tt('내 기록 백업')} />
        <div className="banner info"><Icon name="info" /><div className="tx"><b>{tt('이 브라우저에만 저장돼 있어요')}</b><span>{tt('백업해 두면 폰을 바꿔도 이어서 쓸 수 있어요')}</span></div></div>
        <Group>
          <Row label={tt('파일로 내보내기')} value="JSON" onClick={exportData} />
          <Row label={tt('파일에서 가져오기')} value="JSON" onClick={() => fileRef.current?.click()} />
          <Row label={tt('\'이미 알아요\' 문장 다시 보기')} value={tt('{n}개', { n: state.known.length })} onClick={unhide} disabled={!state.known.length} />
        </Group>
        <Group><Row label={tt('기록 모두 지우기')} red onClick={wipe} /></Group>
        <Note>{tt('마지막 백업')}: {state.lastBackup ? new Date(state.lastBackup).toLocaleString(uiLang()) : tt('없음')}</Note></>
    );
  }
  if (sub === 'privacy') {
    body = (
      <><Header title={tt('개인정보 안내')} />
        <p className="desc">{tt(roomOn ? '공부 기록은 이 기기에만 남아요. 그룹방만 로그인이 필요해요.' : '회원가입이 없어요. 기록은 이 기기에만 남아요.')}</p>
        <div className="pv">{PRIVACY.map(([t, d]) => <section key={t}><h3>{tt(t)}</h3><p>{tt(d)}</p></section>)}</div>
        {CONTACT && <Group><Row label={tt('문의하기')} value={CONTACT} onClick={() => { location.href = `mailto:${CONTACT}`; }} /></Group>}
        <Note>{tt('마지막으로 고친 날')}: {new Date(2026, 11, 27).toLocaleDateString(uiLang())}</Note></>
    );
  }

  return (
    <section className="screen">
      <div className="page">{body}</div>
      <input type="file" ref={fileRef} accept="application/json,.json" hidden onChange={onImport} />
    </section>
  );
}
