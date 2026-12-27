# 나라별로 시가총액 큰 순으로 받아 달러로 합치고 상위 N개만 data_all.json에 저장
import json, time, sys, urllib.request, http.cookiejar, urllib.parse
from retry import load
REGIONS = "ae ar at au be br ca ch cl cn co cz de dk ee eg es fi fr gb gr hk hu id ie il in is it jp kr kw lk lt lv mx my nl no nz pe ph pk pl pt qa ro ru sa se sg th tr tw us ve vn za".split()
N = 11000
UNIT = {"GBp": ("GBP", .01), "ZAc": ("ZAR", .01), "ILA": ("ILS", .01)}  # 가격 단위만 센트/펜스. 시가총액은 큰 단위라 가격만 바꿔요

cj = http.cookiejar.CookieJar()
op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj)); op.addheaders = [("User-Agent", "Mozilla/5.0")]
try: op.open("https://fc.yahoo.com", timeout=15)
except Exception: pass
crumb = op.open("https://query1.finance.yahoo.com/v1/test/getcrumb", timeout=15).read().decode()
calls = 0

def screener(region, off):
    global calls; calls += 1
    body = {"size": 250, "offset": off, "sortField": "intradaymarketcap", "sortType": "DESC", "quoteType": "EQUITY",
            "query": {"operator": "AND", "operands": [{"operator": "eq", "operands": ["region", region]}, {"operator": "gt", "operands": ["intradaymarketcap", 0]}]},
            "userId": "", "userIdType": "guid"}
    r = urllib.request.Request("https://query1.finance.yahoo.com/v1/finance/screener?crumb=" + crumb, json.dumps(body).encode(), {"Content-Type": "application/json"})
    return load(op, r, 30)["finance"]["result"][0]["quotes"]

def year(x):
    """1년 동안 주가가 몇 % 바뀌었는지. 상장한 지 1년이 안 된 회사는 비워 둬요"""
    first, v = x.get("firstTradeDateMilliseconds"), x.get("fiftyTwoWeekChangePercent")
    return round(v, 1) if v is not None and first and first < (time.time() - 370 * 86400) * 1000 else None

fx = {"USD": 1.0}
def rate(c):
    global calls
    c = UNIT.get(c, (c,))[0]
    if c not in fx:
        calls += 1
        u = "https://query1.finance.yahoo.com/v7/finance/quote?" + urllib.parse.urlencode({"symbols": c + "USD=X", "crumb": crumb})
        res = load(op, u, 20)["quoteResponse"]["result"]
        fx[c] = res[0]["regularMarketPrice"] if res else None
    return fx[c]

def run(cut):
    out = []
    for reg in REGIONS:
        off = 0
        while off < 10000:
            qs = screener(reg, off)
            if not qs: break
            for x in qs:
                c = x.get("currency") or "USD"; rt = rate(c); mc = x.get("marketCap")
                if mc and rt: out.append({"symbol": x["symbol"], "name": x.get("longName") or x.get("shortName") or x["symbol"], "cap_usd": mc * rt,
                    "price": (x.get("regularMarketPrice") or 0) * (UNIT[c][1] if c in UNIT else 1), "currency": UNIT.get(c, (c,))[0] if c in UNIT else c, "change_pct": x.get("regularMarketChangePercent"), "earn": x.get("earningsTimestampStart"), "earn_last": x.get("earningsTimestamp"), "div": x.get("dividendYield"), "y1": year(x), "hd": round(x["fiftyTwoWeekHighChangePercent"], 3) if x.get("fiftyTwoWeekHighChangePercent") is not None else None,
                    "vol_usd": (x.get("averageDailyVolume3Month") or 0) * (x.get("regularMarketPrice") or 0) * rt * (UNIT[c][1] if c in UNIT else 1)})
            # Yahoo가 시가총액을 가끔 비워서 줘요. 맨 끝 회사만 보면 거기서 끝난 줄 알고 나머지를 통째로 놓쳐요
            last = next((x for x in reversed(qs) if x.get("marketCap") and rate(x.get("currency") or "USD")), None)
            if len(qs) < 250 or last and last["marketCap"] * rate(last.get("currency") or "USD") < cut: break
            off += 250
            time.sleep(0.15)
    return out

t = time.time()
out = run(float(sys.argv[1]) if len(sys.argv) > 1 else 3e7)
json.dump(out, open("raw_all.json", "w"), ensure_ascii=False)
print("calls", calls, "sec", round(time.time() - t), "raw", len(out))
