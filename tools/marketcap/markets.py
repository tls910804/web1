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
