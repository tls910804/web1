import { Component, type ReactNode } from 'react';
import { tt } from '../i18n';
import { Button } from './Button';

/** 화면을 그리다 오류가 나면 빈 화면 대신 안내를 보여 줘요. 기록은 저장소에 그대로 있어서 다시 열면 이어서 쓸 수 있어요 */
export class Crash extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  render() {
    if (!this.state.bad) return this.props.children;
    return (
      <div className="app">
        <section className="screen crash" role="alert">
          <h1>{tt('문제가 생겼어요')}</h1>
          <p>{tt('저장한 문장과 기록은 그대로 있어요. 앱을 다시 열어 주세요.')}</p>
          <Button auto onClick={() => location.reload()}>{tt('다시 열기')}</Button>
        </section>
      </div>
    );
  }
}
