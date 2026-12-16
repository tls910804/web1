import { useState } from 'react';

// 파란 뿔귀 인형(로고 캐릭터): 숨쉬기 반복 영상(WebP, public/mascot/). 누르면 통 튀어요
const SRC = `${import.meta.env.BASE_URL}mascot/blue-breath.webp`;

export function Mascot() {
  const [pop, setPop] = useState(0);
  return (
    <button type="button" className="mascot" aria-label="mascot" onClick={() => setPop(pop + 1)}>
      <span className="mascot-float">
        <img key={pop} className={pop ? 'pop' : ''} src={SRC} alt="" width={300} height={409} />
      </span>
    </button>
  );
}
