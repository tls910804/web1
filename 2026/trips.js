/* 일정과 예약 메일에서 다녀온 여행을 골라낸다. 모두 이 브라우저 안에서 계산하고 밖으로 보내지 않는다. */
self.TripFinder = (places, km) => {
  const IATA = { ICN: '서울', GMP: '서울', SEL: '서울', PUS: '부산', CJU: '제주', TAE: '대구', CJJ: '청주', NRT: '도쿄', HND: '도쿄', KIX: '오사카', ITM: '오사카', FUK: '후쿠오카', CTS: '삿포로', OKA: '오키나와', NGO: '나고야', TPE: '타이베이', TSA: '타이베이', KHH: '가오슝', HKG: '홍콩', MFM: '마카오', PVG: '상하이', SHA: '상하이', PEK: '베이징', PKX: '베이징', TAO: '칭다오', CAN: '광저우', SZX: '선전', HAN: '하노이', DAD: '다낭', CXR: '나트랑', SGN: '호치민', PQC: '푸꾸옥', DLI: '달랏', BKK: '방콕', DMK: '방콕', CNX: '치앙마이', HKT: '푸켓', CEB: '세부', MNL: '마닐라', KLO: '보라카이', TAG: '보홀', SIN: '싱가포르', KUL: '쿠알라룸푸르', BKI: '코타키나발루', DPS: '발리', CGK: '자카르타', YIA: '욕야카르타', SUB: '수라바야', LOP: '롬복', GUM: '괌', SPN: '사이판', HNL: '호놀룰루', LAX: '로스앤젤레스', SFO: '샌프란시스코', LAS: '라스베이거스', SEA: '시애틀', JFK: '뉴욕', EWR: '뉴욕', ORD: '시카고', YVR: '밴쿠버', YYZ: '토론토', SYD: '시드니', MEL: '멜버른', BNE: '브리즈번', AKL: '오클랜드', LHR: '런던', LGW: '런던', CDG: '파리', ORY: '파리', FCO: '로마', MXP: '밀라노', VCE: '베네치아', BCN: '바르셀로나', MAD: '마드리드', LIS: '리스본', FRA: '프랑크푸르트', MUC: '뮌헨', BER: '베를린', AMS: '암스테르담', ZRH: '취리히', VIE: '빈', PRG: '프라하', BUD: '부다페스트', ATH: '아테네', IST: '이스탄불', HEL: '헬싱키', DXB: '두바이', AUH: '아부다비', DOH: '도하' };
  // 흔한 낱말과 겹치는 지명은 제목에서 찾지 않는다
  const STOP = new Set('나라 빈 니스 사파 공주 양산 장수 기장 연수 영주 상주 보은 진도 사상 동작 구로 남동 고양 분당 판교 우도 성산 중문 성수 잠실 홍대 여의도 의성 화성 청도 수성 동래 사하 강동 강북 강남 서초 송파 노원 마포 용산 종로 은평 광진 중랑 성동 성북 도봉 관악 금천 양천 영도 연제 수영 금정 계양 부평 유성 대덕 북구 남구 서구 동구 중구'.split(' '));
  const STOPE = new Set(['nice', 'split', 'udo', 'nara', 'porto', 'bohol sea']);
  const by = new Map(places.map((p) => [p[0], p])), METRO = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '제주'];
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const ko = places.filter((p) => p[0].length > 1 && !STOP.has(p[0]) && !/ .구$/.test(p[0])).map((p) => p[0]).sort((a, b) => b.length - a.length);
  const en = new Map(places.filter((p) => p[4] && p[4].length > 3 && !STOPE.has(p[4].toLowerCase()) && (p[5] !== 'KR' || METRO.includes(p[0]) || ['강릉', '속초', '경주', '전주', '여수', '포항', '서귀포'].includes(p[0]))).map((p) => [p[4].toLowerCase(), p[0]]));
  en.set('danang', '다낭').set('hoian', '호이안').set('ho chi minh', '호치민').set('seminyak', '발리').set('denpasar', '발리').set('kuta', '발리').set('ubud', '발리');
  const rKo = new RegExp('(^|[^가-힣])(' + ko.map(esc).join('|') + ')(?=$|[^가-힣]|(?:특별|광역|자치)|시(?:$|[^가-힣])|에|으로|로 |행|여행|출장|도착|출발|공항|호텔|투어)', 'g');
  const rEn = new RegExp('(^|[^a-z])(' + [...en.keys()].sort((a, b) => b.length - a.length).map(esc).join('|') + ')(?![a-z])', 'gi'), rIa = new RegExp('\\b(' + Object.keys(IATA).join('|') + ')\\b', 'g');
  const metro = (n) => { const p = by.get(n); if (!p) return null; const m = METRO.find((x) => p[1].startsWith(x)); return by.get(m || n) || p; };
  function spots(t) { const o = []; let m; t = String(t || '');
    for (const [r, f] of [[rKo, (x) => x], [rEn, (x) => en.get(x.toLowerCase())], [rIa, (x) => IATA[x]]]) { r.lastIndex = 0; while ((m = r.exec(t))) { const p = metro(f(m[2] || m[1])); if (p) o.push({ i: m.index, p }); if (r === rKo || r === rEn) r.lastIndex = m.index + m[0].length; } }
    return o.sort((a, b) => a.i - b.i); }
  const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 }, MN = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec';
  // 글에서 날짜를 찾는다. 연도가 없으면 메일을 받은 날 뒤로 가장 가까운 날로 본다
  function dates(t, base) { const o = [], put = (i, y, m, d) => { if (m < 0 || m > 11 || d < 1 || d > 31) return; let v; if (y) v = new Date(y, m, d); else { v = new Date(base.getFullYear(), m, d); if (v < base - 3 * 864e5) v = new Date(base.getFullYear() + 1, m, d); } o.push({ i, d: v }); }; let m;
    let r = /(?:(20\d\d)\s*년\s*)?(\d{1,2})\s*월\s*(\d{1,2})\s*일/g; while ((m = r.exec(t))) put(m.index, +m[1] || 0, m[2] - 1, +m[3]);
    r = /(20\d\d)\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{1,2})/g; while ((m = r.exec(t))) put(m.index, +m[1], m[2] - 1, +m[3]);
    r = new RegExp('\\b(' + MN + ')[a-z]*\\.?\\s+(\\d{1,2}),?\\s+(20\\d\\d)', 'gi'); while ((m = r.exec(t))) put(m.index, +m[3], MON[m[1].toLowerCase()], +m[2]);
    r = new RegExp('\\b(\\d{1,2})\\s+(' + MN + ')[a-z]*\\.?,?\\s+(20\\d\\d)', 'gi'); while ((m = r.exec(t))) put(m.index, +m[3], MON[m[2].toLowerCase()], +m[1]);
    return o.sort((a, b) => a.i - b.i); }
  const day = (d) => Math.floor((d - new Date(d.getFullYear(), 0, 1)) / 864e5 + .5);
  const BNO = /(?:예약\s*(?:번호|ID)|확정예약\s*ID|Booking\s*(?:No\.?|ID|reference)|Reservation\s*(?:No\.?|number))\s*(?:는|은)?[^\dA-Z]{0,8}([A-Z0-9]{6,})/i;

  function fromCalendar(evs) { const o = [];
    for (const e of evs) { const t = String(e.title || ''), f = t.match(/^(?:Flight to|항공편:?)\s+(.+?)(?:\s*\(([A-Z0-9 ]+)\))?$/i);
      if (f) { const to = spots(f[1])[0], fr = spots(e.loc)[0]; if (to) o.push({ t: e.start, u: e.end, p: to.p, from: fr?.p, k: 'fly', w: t }); continue; }
      if (/생일|기념일|만료|구독|비행기표|한국\s*돌아오|birthday|deadline/i.test(t)) continue;
      const s = spots(t); const l = s.length ? s : spots(e.loc).slice(-1); if (l.length) o.push({ t: e.start, u: e.end, p: l[0].p, k: s.length ? 'cal' : 'loc', w: t }); }
    return o; }
  function fromMail(ms) { const o = [], dead = new Set();
    for (const m of ms) if (/취소되|취소했|환불|cancel(?:l)?ed|refund/i.test(m.subject)) { const b = (m.subject + ' ' + m.body).match(BNO); if (b) dead.add(b[1]); }
    for (const m of ms) { const S = m.subject; if (/^\(?광고|^\[광고|취소|환불|cancel|refund|eSIM|후기|review|recommend|초대|invit|요금이|할인|쿠폰|보험|deal|결제 완료|receipt|영수증|payment|남지 않았|현황|최신|거부|보상/i.test(S)) continue;
      const B = m.body || '', no = (S + ' ' + B).match(BNO)?.[1]; if (no && dead.has(no)) continue; const all = (S + ' \n ' + B).slice(0, 9000);
      const legs = [...S.matchAll(/([A-Za-z가-힣 ]{2,20}?)\s*[-–→]\s*([A-Za-z가-힣 ]{2,20})(?=$|,|\)|\s-)/g)].map((x) => [spots(x[1].trim()).at(-1)?.p, spots(x[2].trim())[0]?.p]).filter((x) => x[0] && x[1] && x[0] !== x[1]);
      if (legs.length && /항공|flight|e-?ticket|여정|itinerary|탑승/i.test(S)) { const ds = [...new Set(dates(B, m.date).filter((x) => x.d >= m.date - 2 * 864e5 && x.d - m.date < 330 * 864e5).map((x) => +x.d))].sort((a, b) => a - b); legs.forEach(([a, b], i) => { const d = ds[Math.min(i, ds.length - 1)]; if (d) o.push({ t: new Date(d + 36e5 * (12 + i)), u: new Date(d + 36e5 * (13 + i)), p: b, from: a, k: 'fly', w: S, no }); }); continue; }
      const ci = all.search(/체크인\W{0,14}(?:20\d\d|\d{1,2}월)|check-?in\W{0,14}(?:20\d\d|[A-Z][a-z]{2})/i);
      if (ci >= 0) { const ds = dates(all.slice(ci), m.date), a = ds[0]?.d, co = all.slice(ci).search(/체크아웃|check-?out/i), b = co > 0 ? dates(all.slice(ci + co), m.date)[0]?.d : null; const cnt = new Map(); for (const s of spots(all.slice(0, ci + 1500))) { cnt.set(s.p, (cnt.get(s.p) || 0) + 1); } const p = [...cnt].sort((x, y) => y[1] - x[1])[0]?.[0]; if (a && p) o.push({ t: new Date(+a + 15 * 36e5), u: b && b > a && b - a < 60 * 864e5 ? b : a, p, k: 'stay', w: S, no }); continue; }
      if (/train|승차권|기차|버스|ferry|페리|티켓|e-?ticket|투어|tour|KTX|SRT/i.test(S + all.slice(0, 300))) { const p = [...new Set(spots(all.slice(0, 5000)).map((x) => x.p))], ds = dates(all, m.date).filter((x) => x.d >= m.date - 864e5 && x.d - m.date < 200 * 864e5); if (p.length && ds.length) o.push({ t: new Date(+ds[0].d + 14 * 36e5), u: ds[0].d, p: p.at(-1), from: p.length > 1 ? p[0] : null, k: 'ride', w: S, no }); } }
    return o; }

  function noTransit(ev, isH = () => false) { ev = ev.map((e) => ({ ...e })); const drop = new Set();
    for (const e of [...ev].sort((a, b) => a.t - b.t)) { if (e.k !== 'fly' || isH(e.p)) continue; const x = ev.find((x) => x !== e && x.k === 'fly' && x.from === e.p && x.t >= e.t && x.t - e.u < 14 * 36e5 && x.p !== e.from); if (x && !ev.some((y) => y.k !== 'fly' && y.p === e.p && Math.abs(y.t - e.t) < 2 * 864e5)) { drop.add(e); if (e.from) x.from = e.from; } }
    return ev.filter((e) => !drop.has(e)); }
  /* 근거를 날짜순으로 이어 여행으로 묶는다 */
  function build(ev, year, home, until = new Date()) {
    const H = [home[2], home[3]], isH = (p) => km([p[2], p[3]], H) < 45, far = (p) => km([p[2], p[3]], H) > 450;
    ev = ev.filter((e) => e.t.getFullYear() === year && e.t <= until).sort((a, b) => a.t - b.t || (a.k === 'fly' ? -1 : 1));
    // 같은 비행기를 메일과 일정에서 두 번 찾은 경우 하나로
    ev = ev.filter((e, i) => !(e.k === 'fly' && ev.some((x, j) => x.k === 'fly' && x.p === e.p && Math.abs(x.t - e.t) < 1.6 * 864e5 && (j < i))));
    // 갈아타려고 잠깐 내린 곳은 뺀다
    ev = noTransit(ev, isH);
    const out = []; let cur = null, last = 0, air = false, first = true;
    const push = (p, t) => { if (!cur) { cur = { m: t.getMonth() + 1, s: [] }; out.push(cur); } if (cur.s.at(-1) !== p) cur.s.push(p); };
    for (const e of ev) { const u = e.u && e.u > e.t ? e.u : e.t;
      if (cur && (air ? e.t - last > 75 * 864e5 : e.t - last > 4 * 864e5)) { cur = null; air = false; }
      if (e.k === 'fly' && isH(e.p)) { if (!cur && first && e.from && !isH(e.from)) { cur = { m: e.t.getMonth() + 1, s: [e.from], st: 1 }; out.push(cur); cur.m = 1; } else if (cur && e.from && !isH(e.from) && cur.s.at(-1) !== e.from && far(e.from) && !ev.some((x) => x.k === 'fly' && x.p === e.from && x.t < e.t && e.t - x.t < 864e5)) cur.s.push(e.from); cur = null; air = false; last = +u; first = false; continue; }
      if (isH(e.p)) { if (!air && e.t > last - 864e5) cur = null; continue; }
      // 해외에 있는 동안의 국내 일정은 미리 적어 둔 것으로 보고 넘긴다
      if (air && !far(e.p) && e.k !== 'fly') continue;
      if (!air && far(e.p) && e.k === 'loc') continue;
      // 비행기 근거 없이 국내와 해외가 이어지면 다른 여행으로 본다
      if (cur && !air && far(cur.s.at(-1)) !== far(e.p)) cur = null;
      push(e.p, e.t); if (far(e.p) && e.k === 'fly') air = true; last = Math.max(last, +u); first = false; }
    return out.map((t) => { const s = t.s.filter((p, i, a) => i === 0 || p !== a[i - 1]); return { ...t, s: s.slice(0, 14) }; }).filter((t) => t.s.length);
  }
  /* 집: 비행기로 돌아온 도시 → 없으면 일정에 가장 자주 나온 도시 */
  function guessHome(ev, tz) { const c = new Map(), slept = new Set(ev.filter((e) => e.k === 'stay').map((e) => e.p)), add = (p, n) => c.set(p, (c.get(p) || 0) + n); for (const e of noTransit(ev)) if (e.k === 'fly') { if (e.from) add(e.from, 1); add(e.p, 1.5); } else if (e.k === 'loc') add(e.p, .4); const b = [...c].filter((x) => !slept.has(x[0])).sort((x, y) => y[1] - x[1])[0]; return b && b[1] >= 1.5 ? b[0] : by.get('서울'); }
  return { spots, dates, fromCalendar, fromMail, build, guessHome };
};
