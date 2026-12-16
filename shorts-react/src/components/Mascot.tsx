import { useState } from 'react';

// 민트 마스코트: 손 흔들기 반복 영상(WebP, public/mascot/). 누르면 통 튀어요
const SRC = `${import.meta.env.BASE_URL}mascot/mint-wave.webp`;

export function Mascot() {
  const [pop, setPop] = useState(0);
  return (
    <button type="button" className="mascot" aria-label="mascot" onClick={() => setPop(pop + 1)}>
      <span className="mascot-float">
        <img key={pop} className={pop ? 'pop' : ''} src={SRC} alt="" width={385} height={461} />
      </span>
    </button>
  );
}
