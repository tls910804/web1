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
