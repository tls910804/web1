import { tt } from '../i18n';
import { useUi } from '../ui';

/** 둘러보기 위쪽 글자 탭: 문장 / 문단 (쇼츠는 당분간 숨김) */
export function ModeTabs({ at }: { at: 'feed' | 'para' | 'shorts' }) {
  const { go } = useUi();
  const tab = (id: typeof at, name: string, hidden?: boolean) => <button hidden={hidden} className={at === id ? 'on' : ''} aria-current={at === id ? 'page' : undefined} onClick={() => go(id)}>{name}</button>;
  return <div className="sw2">{tab('feed', tt('문장'))}{tab('para', tt('문단'))}{tab('shorts', tt('쇼츠'), true)}</div>;
}
