# 세계 시장(금·코인·지수·원자재·환율·금리) 시세와 30일 흐름. get(url)은 crumb을 붙여 JSON을 돌려주는 함수
import urllib.parse
SYMS = ["GC=F", "SI=F", "BTC-USD", "ETH-USD", "^GSPC", "^IXIC", "^DJI", "^KS11", "^KQ11", "^N225", "^HSI", "000001.SS",
        "CL=F", "DX-Y.NYB", "KRW=X", "^TNX", "^VIX",
        "JPY=X", "CNY=X", "EUR=X", "MXN=X", "IDR=X", "^IBEX", "^MXX", "^JKSE"]  # 언어별 화면(통화·자기 나라 지수)용
# 시가총액이 없는 금은 '땅 위에 있는 금의 양'으로 추정해요 (세계금협회 2024년 말 약 21.6만 톤 + 해마다 약 3천 톤)
GOLD_TONNES = 222_000
OZ_PER_TONNE = 32_150.7

def norm(v):
    if len(v) < 2: return None
    lo, hi = min(v), max(v)
    return [round((x - lo) / (hi - lo) * 99) if hi > lo else 50 for x in v]

def fetch_markets(get):
    q = get("https://query1.finance.yahoo.com/v7/finance/quote?symbols=" + urllib.parse.quote(",".join(SYMS)))
    if not q: return None
    closes, res = {}, []
    for i in range(0, len(SYMS), 20):  # spark는 한 번에 20개까지
        sp = get("https://query1.finance.yahoo.com/v7/finance/spark?range=1mo&interval=1d&symbols=" + urllib.parse.quote(",".join(SYMS[i:i + 20])))
        res += (sp or {}).get("spark", {}).get("result") or []
    for x in res:
        try: closes[x["symbol"]] = [c for c in x["response"][0]["indicators"]["quote"][0]["close"] if c is not None]
        except (KeyError, IndexError, TypeError): pass
    out = []
    for r in q["quoteResponse"]["result"]:
        s, c = r["symbol"], closes.get(r["symbol"], [])
        m = {"symbol": s, "price": r.get("regularMarketPrice"), "change_pct": r.get("regularMarketChangePercent"),
             "spark": norm(c), "chg30": round((c[-1] / c[0] - 1) * 100, 2) if len(c) > 1 and c[0] else None}
        if s in ("BTC-USD", "ETH-USD") and r.get("marketCap"): m["cap_usd"] = r["marketCap"]
        if s == "GC=F" and m["price"]: m["cap_usd"] = m["price"] * GOLD_TONNES * OZ_PER_TONNE
        out.append(m)
    return out

# 환율 탭: 1달러에 얼마인지(p), 오늘 변동 %(d), 최근 한 달 하루 값(c). 화면에서 나눠서 원·엔 등 다른 돈끼리도 계산해요
FXC = "USD EUR JPY CNY GBP HKD TWD THB VND SGD PHP IDR MYR KRW AUD NZD CAD CHF INR MXN BRL TRY AED SAR ZAR SEK NOK DKK PLN CZK HUF ILS CLP COP PEN ARS".split()

def fetch_fx(get):
    want = [c + "=X" for c in FXC if c != "USD"]
    q = get("https://query1.finance.yahoo.com/v7/finance/quote?symbols=" + urllib.parse.quote(",".join(want)))
    if not q: return None
    cur = lambda s: s.replace("=X", "")[-3:]  # 인도 루피만 USDINR=X로 돌아와요
    days = {}
    for i in range(0, len(want), 20):
        sp = get("https://query1.finance.yahoo.com/v7/finance/spark?range=1mo&interval=1d&symbols=" + urllib.parse.quote(",".join(want[i:i + 20])))
        for x in (sp or {}).get("spark", {}).get("result") or []:
            try:
                r = x["response"][0]
                days[cur(x["symbol"])] = {t // 86400: c for t, c in zip(r["timestamp"], r["indicators"]["quote"][0]["close"]) if c}
            except (KeyError, IndexError, TypeError): pass
    cal = sorted({d for v in days.values() for d in v})  # 빠진 날은 전날 값으로 채워 날짜를 맞춰요
    price = {cur(r["symbol"]): r for r in q["quoteResponse"]["result"] if r.get("regularMarketPrice")}
    out = {"USD": {"p": 1, "d": 0, "c": [1] * len(cal)}}
    for c in FXC:
        if c == "USD" or c not in price: continue
        o = out[c] = {"p": price[c]["regularMarketPrice"], "d": round(price[c].get("regularMarketChangePercent") or 0, 3)}
        v = days.get(c)
        if v and len(v) > 1:
            last, o["c"] = v[min(v)], []
            for d in cal:
                last = v.get(d, last); o["c"].append(float(f"{last:.6g}"))
    return out

# 원자재 탭: 에너지·금속·농산물. 이름과 단위는 화면(cmd.js)에 있어요
# 석탄·우라늄·에탄올·프로판 등은 Yahoo 값이 몇 달~몇 년 전에 멈춰 있어서 뺐어요
CMD = ("CL=F BZ=F NG=F TTF=F NBP=F JKM=F RB=F HO=F GC=F SI=F HG=F PL=F PA=F ALI=F TIO=F HRC=F "
       "ZC=F ZW=F ZS=F ZR=F ZL=F CPO=F KC=F SB=F CC=F OJ=F CT=F LE=F HE=F").split()

def fetch_cmd(get, now, prev=None):
    q = get("https://query1.finance.yahoo.com/v7/finance/quote?symbols=" + urllib.parse.quote(",".join(CMD)))
    if not q: return None
    days = {}
    for i in range(0, len(CMD), 20):
        sp = get("https://query1.finance.yahoo.com/v7/finance/spark?range=1mo&interval=1d&symbols=" + urllib.parse.quote(",".join(CMD[i:i + 20])))
        for x in (sp or {}).get("spark", {}).get("result") or []:
            try:
                r = x["response"][0]
                days[x["symbol"]] = [(t, c) for t, c in zip(r["timestamp"], r["indicators"]["quote"][0]["close"]) if c]
            except (KeyError, IndexError, TypeError): pass
    quote, out = {r["symbol"]: r for r in q["quoteResponse"]["result"]}, []
    last = {m["symbol"]: m for m in prev or []}
    fresh = lambda t: (t or 0) > now - 10 * 86400  # 연휴가 길어도 열흘이면 새 값이 있어요
    for s in CMD:
        r, d = quote.get(s, {}), days.get(s, [])
        c = [v for _, v in d]
        if r.get("regularMarketPrice") and fresh(r.get("regularMarketTime")): p, ch, at = r["regularMarketPrice"], r.get("regularMarketChangePercent") or 0, r["regularMarketTime"]
        elif len(c) > 1 and fresh(d[-1][0]): p, ch, at = c[-1], (c[-1] / c[-2] - 1) * 100, d[-1][0]  # 지금 값이 멈춘 것은 하루 값으로
        else: continue
        # 장이 쉬면 0%로 바뀌어 와요. 그 뒤로 거래가 없었으면 지난번에 받은 변동을 그대로 써요
        # (하루 종가끼리 비교하면 안 돼요: 거래하는 달이 바뀌는 날 값이 크게 튀어요)
        if not ch and last.get(s, {}).get("at") == at: ch = last[s]["change_pct"]
        m = {"symbol": s, "price": p, "at": at, "change_pct": round(ch, 3), "spark": norm(c), "chg30": round((c[-1] / c[0] - 1) * 100, 2) if len(c) > 1 else None}
        if r.get("currency") == "USX": m["price"] = round(p / 100, 6)  # 미국 센트 → 달러
        if r.get("currency") == "EUR": m["cur"] = "EUR"
        out.append(m)
    return out or None
