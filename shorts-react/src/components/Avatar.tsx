import { PEOPLE } from '../lib/chat';

// AI 채팅 사람들의 그림 얼굴. 사진 대신 코드로 그려요: [피부, 머리 색, 머리 모양, 옷 색, 안경(g)·수염(b)]
type Hair = 'long' | 'bob' | 'short' | 'bun' | 'curly' | 'cap' | 'bald';
const LOOK: Record<string, [string, string, Hair, string, string?]> = {
  'p-samantha': ['#f6cfb2', '#a8552f', 'long', '#5b8def'], 'p-jake': ['#f2c5a0', '#c98a3c', 'short', '#3f7d63', 'b'],
  'p-emily': ['#f8d8c0', '#5a3825', 'bob', '#4b4f78', 'g'], 'p-rose': ['#f6d3bd', '#e4e6ec', 'bun', '#d9708c', 'g'],
  'p-marcus': ['#8a5a3c', '#2a211d', 'cap', '#e0a93b', 'b'], 'p-priya': ['#c98d63', '#241a1c', 'long', '#eef1f6'],
  'p-daniel': ['#f0c6a2', '#3a3a40', 'short', '#eef1f6', 'g'], 'p-chloe': ['#f8d8c0', '#e9b94f', 'bun', '#9c7be0'],
  'p-liam': ['#f8d4bd', '#c65a2a', 'curly', '#2f7d5a'], 'p-grace': ['#eebf98', '#2b2226', 'bob', '#39466b'],
  'p-tom': ['#f3caaa', '#b9bcc4', 'bald', '#7a5b45', 'g'], 'p-mia': ['#d8a074', '#3a241b', 'curly', '#2f95a3'],
  'p-carlos': ['#d9a27a', '#2b1f1a', 'short', '#c8453f', 'b'], 'p-hannah': ['#f6cfb2', '#d9a860', 'bob', '#2f3445'],
  'p-ethan': ['#f0c6a2', '#25262b', 'short', '#5d8f78', 'g'], 'p-olivia': ['#f8d8c0', '#e08a8f', 'long', '#f2c14b'],
  'p-noah': ['#7a4c33', '#1f1917', 'short', '#e2683c'], 'p-aisha': ['#a66e49', '#231a18', 'bun', '#2d4a86'],
  'p-ben': ['#f1c4a4', '#d5d8de', 'bald', '#5f7fa8', 'b'], 'p-sophie': ['#f8d4bd', '#7a452a', 'bob', '#ee9b6a'],
};
const BACK: Partial<Record<Hair, JSX.Element>> = {
  long: <path d="M27 45C25 20 38 14 50 14s25 6 23 31l4 35H23z" />,
  bob: <path d="M27 45C25 20 38 14 50 14s25 6 23 31l1 18q-24 8-48 0z" />,
  bun: <><circle cx="50" cy="13" r="9" /><path d="M29 46C26 22 39 17 50 17s24 5 21 29z" /></>,
  curly: <><circle cx="33" cy="33" r="10" /><circle cx="43" cy="23" r="11" /><circle cx="57" cy="23" r="11" /><circle cx="67" cy="33" r="10" /><circle cx="30" cy="44" r="7" /><circle cx="70" cy="44" r="7" /></>,
  bald: <><circle cx="31" cy="44" r="6" /><circle cx="69" cy="44" r="6" /></>,
};
const FRINGE = <path d="M30 44C27 24 39 18 51 18c15 0 22 10 19 26-2-6-6-10-12-11-9 3-20 1-25 4z" />;
const FRONT: Partial<Record<Hair, JSX.Element>> = {
  long: FRINGE, bob: FRINGE, short: FRINGE, bun: FRINGE,
  curly: <path d="M31 40q4-14 19-14t19 14q-6-7-19-7t-19 7z" />,
  cap: <><path d="M30 36c0-14 9-20 20-20s20 6 20 20z" /><path d="M28 34h48q3 5-2 5H30z" opacity=".8" /></>,
};

// 사진이 있는 사람 (public/people/아이디.webp, 카드 비율 · AI로 만든 가상 인물). 없으면 위의 코드 얼굴
const PICS = ['p-samantha', 'p-jake', 'p-olivia', 'p-ethan', 'p-mia', 'p-liam', 'p-priya', 'p-noah'];
export const personPic = (id: string) => (PICS.includes(id) ? `${import.meta.env.BASE_URL}people/${id}.webp` : '');

export function Avatar({ id, className = '' }: { id: string; className?: string }) {
  const p = PEOPLE.find((x) => x.id === id)!, [skin, hair, style, top, extra = ''] = LOOK[id], pic = personPic(id);
  return (
    <span className={`cx-face ${className}`} style={{ background: `linear-gradient(${p.colors[0]}, ${p.colors[1]})` }} aria-hidden="true">
      {pic ? <img src={pic} alt="" /> : <svg viewBox="0 0 100 100">
        <g fill={hair}>{BACK[style]}</g>
        <path d="M42 58h16v18H42z" fill={skin} /><path d="M42 64q8 8 16 0v4q-8 8-16 0z" opacity=".12" />
        <path d="M12 108c0-24 14-34 30-36q8 7 16 0c16 2 30 12 30 36z" fill={top} />
        <ellipse cx="50" cy="46" rx="19.5" ry="22" fill={skin} />
        {extra === 'b' && <path d="M31 49c1 14 9 20 19 20s18-6 19-20c-3 6-7 7-10 6q-9-3-18 0c-3 1-7 0-10-6z" fill={hair} />}
        <g fill={hair}>{FRONT[style]}</g>
        <g fill="#2a2326"><circle cx="43" cy="47" r="2.1" /><circle cx="57" cy="47" r="2.1" /></g>
        <path d="M44 57q6 6 12 0z" fill="#fff" stroke="#9c4a44" strokeWidth="1.2" strokeLinejoin="round" />
        {extra === 'g' && <g fill="rgba(255,255,255,.25)" stroke="#3a3a44" strokeWidth="1.6"><circle cx="42.5" cy="47" r="6.2" /><circle cx="57.5" cy="47" r="6.2" /><path d="M48.7 47h2.6" /></g>}
      </svg>}
    </span>
  );
}
