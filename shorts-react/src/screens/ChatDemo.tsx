import { useEffect, useState } from 'react';
import { tt, uiLang } from '../i18n';
import { Icon } from '../components/Icon';
import { lang } from '../lib/text';

const STAY = 2800; // 한 장면을 보여 주는 시간

/** 처음 온 사람에게 가운데에 보여 주는 짧은 예시 세 장면: 이렇게 쓰면 → 이렇게 돼요. 첫 대화를 하면 안 나와요 */
export function Demo() {
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const t = setInterval(() => setAt((x) => (x + 1) % 3), STAY);
    return () => clearInterval(t);
  }, []);
  const scenes = [
    { cap: tt('{l}로 써도 괜찮아요', { l: tt(lang(uiLang()).ko) }), from: tt('얼음 많이 넣어 주세요'), to: 'Can I get extra ice, please?' },
    { cap: tt('더 나은 문장도 알려 줘요'), from: 'I want ice americano.', to: 'Can I get an iced americano, please?' },
    { cap: tt('할 말이 안 떠오르면'), from: <Icon name="bulb" />, to: 'What do you recommend?' },
  ];
  const s = scenes[at];
  return (
    <div aria-hidden="true" className="ct-demo">
      <div key={at}><b>{s.cap}</b><span>{s.from}</span><Icon name="up" style={{ rotate: '180deg' }} /><strong lang="en">{s.to}</strong></div>
      <p>{scenes.map((_, i) => <i key={i} className={i === at ? 'on' : ''} />)}</p>
    </div>
  );
}
