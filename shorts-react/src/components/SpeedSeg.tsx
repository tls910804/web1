import { tt } from '../i18n';
import { useStore } from '../store';

export const SPEEDS = [1, 0.8, 0.6] as const;

/** 듣기 속도 1× · 0.8× · 0.6×. 앱 전체에 한 값(state.speed)이라 어디서 바꿔도 같이 바뀌어요. 고르면 그 속도로 한 번 들려줘요 */
export function SpeedSeg({ play }: { play: (speed: number) => void }) {
  const { state, set } = useStore();
  return (
    <div className="spd-seg" role="radiogroup" aria-label={tt('듣기 속도')}>
      {SPEEDS.map((v) => (
        <button key={v} role="radio" aria-checked={state.speed === v} className={state.speed === v ? 'on' : ''}
          onClick={() => { set({ speed: v }); play(v); }}>{v}×</button>
      ))}
    </div>
  );
}

/** 좁은 자리(세로 버튼 줄)용: 누를 때마다 1× → 0.8× → 0.6× 순서로 바꾸고 들려줘요 */
export function SpeedCycle({ play }: { play: (speed: number) => void }) {
  const { state, set } = useStore();
  const next = SPEEDS[(SPEEDS.indexOf(state.speed as 1) + 1) % SPEEDS.length];
  return <button className={`spd-cyc${state.speed < 1 ? ' on' : ''}`} aria-label={tt('듣기 속도')} onClick={() => { set({ speed: next }); play(next); }}>{state.speed}×</button>;
}
