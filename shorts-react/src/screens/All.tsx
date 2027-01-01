import { Art, type ArtName } from '../components/Art';
import { Icon } from '../components/Icon';
import { tt } from '../i18n';
import { todayCount, weakItems } from '../lib/srs';
import { useStore } from '../store';
import { useUi } from '../ui';
import { openAt } from './Chat';
import { WrongSheet } from './Saved';
import { LevelSheet } from './Settings';

/** 전체: 흩어진 기능을 카드로 모은 화면. 톱니를 누르면 마이 */
export function All() {
  const { state } = useStore();
  const { go, openSheet, openLevel } = useUi();
  const due = todayCount(state), wrong = weakItems(state).length, { learn } = state;
  const tiles: [ArtName, string, () => void, string?][] = [
    ['vocab', tt('단어장'), () => go('vocab')],
    ['mark', tt('배울래요'), () => go('saved'), due ? tt('오늘 {n}개', { n: due }) : ''],
    ['tr', tt('번역'), () => { openAt('tr'); go('chat'); }],
    ['para', tt('문단'), () => go('para')],
    ...(learn.length ? [['test', tt('실력 테스트'), () => (learn.length > 1 ? openSheet(<LevelSheet />) : openLevel(learn[0]))] as [ArtName, string, () => void]] : []),
    ['log', tt('내 기록'), () => go('stats')],
    ['wrong', tt('오답 노트'), () => openSheet(<WrongSheet />), wrong ? tt('{n}개', { n: wrong }) : ''],
    ['add', tt('문장 추가'), () => go('add')],
  ];
  return (
    <section className="screen"><div className="page nu">
      <div className="nu-head"><h2>{tt('전체')}</h2><button className="rb" aria-label={tt('마이')} onClick={() => go('settings')}><Icon name="gear" /></button></div>
      <div className="tiles2">
        {tiles.map(([art, name, open, n]) => (
          <button key={art} className="tile2" onClick={open}><span><b>{name}</b>{n && <em>{n}</em>}</span><Art name={art} /></button>
        ))}
      </div>
    </div></section>
  );
}
