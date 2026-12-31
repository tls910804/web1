# data_all.json에 본사 국가(country)와 최근 30일 종가(spark, 0~99)를 붙여요
# 국가는 거의 안 바뀌어서 country.json과 지난번에 올린 데이터에서 다시 쓰고, 모르는 회사만 한 번에 MAX개까지 물어봐요
import json, sys, time, datetime as dt, urllib.request, urllib.error, urllib.parse, http.cookiejar
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
CACHE = Path(__file__).with_name("country.json")
SCACHE = Path(__file__).with_name("sector.json")  # 업종 (업종 지도용)
PREV = "https://raw.githubusercontent.com/tls910804/web1/marketcap-data/data.json"
MAX = int(sys.argv[1]) if len(sys.argv) > 1 else 500
DIVS = 200

def norm(closes):
    v = [x for x in closes if x is not None]
    if len(v) < 2: return None
    lo, hi = min(v), max(v)
    return [round((x - lo) / (hi - lo) * 99) if hi > lo else 50 for x in v]

def ago(closes, ts):
    """5년 치 주간 종가에서 5년 전 가격이 지금의 몇 배였는지. 1년 전은 y1(fetch_all.py)을 써요"""
    pts = [(t, c) for t, c in zip(ts, closes) if c]
    if len(pts) < 3: return None
    now_t, now_c = pts[-1]
    return {"g5": round(pts[0][1] / now_c, 4)} if now_t - pts[0][0] > 4.9 * 365 * 86400 else None

def year_divs(d, now):
    """최근 1년 동안 실제로 준 배당 하나하나: [(그 나라 날짜로 몇 월, 배당금 ÷ 지금 주가)]. d는 Yahoo chart(events=div) 응답.
    마지막 배당일에서 350일 안쪽만 더해서, 배당일이 며칠 당겨져도 같은 배당을 두 번 세지 않아요.
    1년에 한 번 주는 회사가 올해 며칠 늦으면 지난번 배당을 그대로 써요"""
    r = d["chart"]["result"][0]
    ds = [(x["date"], x["amount"]) for x in ((r.get("events") or {}).get("dividends") or {}).values() if x.get("amount")]
    last = max((t for t, _ in ds), default=0)
    if last < now - 400 * 86400: return []
    m = r["meta"]
    return [(dt.datetime.fromtimestamp(t + m.get("gmtoffset", 0), dt.timezone.utc).month, a / m["regularMarketPrice"])
            for t, a in sorted(ds) if t == last or t > max(last - 350 * 86400, now - 365 * 86400)]

def year_div(d, now): return sum(a for _, a in year_divs(d, now))

def rebase(prev, now, field="base", week=False):
    """하루 한 번(한국 아침 7시, 미국장 끝난 뒤) 직전 데이터의 순위를 '어제 순위'로 굳혀요. 상위 1000개만.
    week=True면 월요일 아침에 한 번 굳혀 '이번 주 시작 순위'로 써요"""
    d = (now - dt.timedelta(hours=22)).date()
    if week: d -= dt.timedelta(days=d.weekday())
    day = d.isoformat()
    if prev.get(field + "_day") == day and prev.get(field): return day, prev[field]
    if prev.get("rows"): return day, {r["symbol"]: i + 1 for i, r in enumerate(prev["rows"][:1000])}
    return day, None

def load_prev(waits=(5, 15, 30)):
    """지난번 데이터. 못 읽었는데 그냥 넘어가면 모아 둔 배당·국가·어제 순위가 지워져요.
    몇 번 더 물어보고, 그래도 안 되면 멈춰서 사이트에는 지난번 것이 그대로 남게 해요"""
    for w in (*waits, None):
        try: return json.load(urllib.request.urlopen(PREV, timeout=30))
        except (OSError, ValueError) as e:
            if getattr(e, "code", 0) == 404: print("지난 데이터 없음"); return {}  # 맨 처음 한 번
            print("지난 데이터 다시 읽기:", e)
            if w is None: raise
            time.sleep(w)

def add_base(prev):
    data = json.load(open("data_all.json"))
    now = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)
    data["base_day"], data["base"] = rebase(prev, now)
    data["week_day"], data["week"] = rebase(prev, now, "week", week=True)
    json.dump(data, open("data_all.json", "w"), ensure_ascii=False, separators=(",", ":"))

def gain(closes):
    """최근 거래일 5일·한 달 동안 오른 정도(%) [1주, 1달]. 하루에 2배 넘게 뛰거나 반 토막 난 기록은 주식 나누기·합치기일 수 있어 빼요"""
    c = [x for x in closes if x]
    if len(c) < 6 or any(not .5 < b / a < 2 for a, b in zip(c, c[1:])): return None
    return [round((c[-1] / c[-6] - 1) * 100, 1), round((c[-1] / c[0] - 1) * 100, 1) if len(c) > 14 else None]

def carry(data, prev, lost):
    """못 받은 자리를 지난번 데이터로 채워요. lost: 이번에 Yahoo가 막혔거나(429) 중간에 실패했는지.
    잘 받은 날에는 회사별 값을 채우지 않아요. 거래가 멈춘 회사의 옛 그래프가 계속 남지 않게요"""
    for k in ("krw", "markets", "fx", "cmd", "crypto", "etf", "etk"):
        if not data.get(k) and prev.get(k): data[k] = prev[k]
    if not lost: return data
    old = {r["symbol"]: r for r in prev.get("rows", [])}
    for r in data["rows"]:
        o = old.get(r["symbol"], {})
        for k in ("country", "sector", "spark", "up", "g5", "dp"):
            if not r.get(k) and o.get(k): r[k] = o[k]
        # Yahoo 배당률은 특별 배당 때문에 틀릴 수 있어서, 확인해 둔 1년 치로 다시 계산하고 없으면 지난번 값
        r["div"] = round(r["dp"][1] / r["price"] * 100, 2) or None if r.get("dp") and r.get("price") else o.get("div")
        r.pop("vol_usd", None)
    return data

def main(prev):
    op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar())); op.addheaders = [("User-Agent", "Mozilla/5.0")]
    try: op.open("https://fc.yahoo.com", timeout=15)
    except Exception: pass
    crumb = urllib.parse.quote(op.open("https://query1.finance.yahoo.com/v1/test/getcrumb", timeout=15).read().decode())
    blocked, failed = [], []

    def get(url, body=None):
        if blocked: return None  # 한 번 막히면(429) 더 부르지 않아요
        try: return json.load(op.open(urllib.request.Request(url + "&crumb=" + crumb, body and json.dumps(body).encode(), {"Content-Type": "application/json"} if body else {}), timeout=20))
        except urllib.error.HTTPError as e:
            (blocked if e.code == 429 else failed).append(e.code)
        except Exception: failed.append(0)

    data = json.load(open("data_all.json"))
    rows = data["rows"]
    cache = json.loads(CACHE.read_text()) if CACHE.exists() else {}
    scache = json.loads(SCACHE.read_text()) if SCACHE.exists() else {}

    for r in prev.get("rows", []):
        if "country" in r: cache.setdefault(r["symbol"], r["country"])
        if "sector" in r: scache.setdefault(r["symbol"], r["sector"])

    def country(s):
        d = get(f"https://query1.finance.yahoo.com/v10/finance/quoteSummary/{urllib.parse.quote(s)}?modules=assetProfile")
        res = d and d["quoteSummary"]["result"]
        if res:
            a = res[0].get("assetProfile", {})
            cache[s] = a.get("country", ""); scache[s] = a.get("sector", "")

    def spark(chunk):
        d = get("https://query1.finance.yahoo.com/v7/finance/spark?range=1mo&interval=1d&symbols=" + urllib.parse.quote(",".join(chunk)))
        out = {}
        for x in (d or {}).get("spark", {}).get("result") or []:
            try: c = x["response"][0]["indicators"]["quote"][0]["close"]; out[x["symbol"]] = norm(c), gain(c)
            except (KeyError, IndexError, TypeError): pass
        return out

    def hist(chunk):  # 상위 회사만: 5년 전 가격 비율. 3개월 간격으로 받으면 몇 달 어긋나서 1주 간격으로
        d = get("https://query1.finance.yahoo.com/v7/finance/spark?range=5y&interval=1wk&symbols=" + urllib.parse.quote(",".join(chunk)))
        out = {}
        for x in (d or {}).get("spark", {}).get("result") or []:
            try:
                g = ago(x["response"][0]["indicators"]["quote"][0]["close"], x["response"][0]["timestamp"])
                if g: out[x["symbol"]] = g
            except (KeyError, IndexError, TypeError): pass
        return out

    # Yahoo의 배당률은 최근 배당 한 번을 1년 내내 주는 걸로 쳐서, 특별 배당이 있으면 크게 틀려요(삼성전자 10%).
    # 배당률을 보여 주는 회사만 실제 1년 치를 더해요. dp=[확인한 날, 1년 치 배당금, [[몇 월, 배당금], …]]. 한 번에 DIVS개씩, 7일마다 다시.
    # 1개월 단위로 물어야 해요. 3개월로 물으면 매달 주는 배당(리얼티인컴)이 빠져요
    today = dt.datetime.now(dt.timezone.utc).date()
    kr = json.loads(Path(__file__).with_name("kr.json").read_text())
    pay = [r for i, r in enumerate(rows) if (i < 1000 or r["symbol"] in kr) and r.get("div") and r.get("price")]
    old = {r["symbol"]: r["dp"] for r in prev.get("rows", []) if r.get("dp")}
    def paid(r):
        d = get(f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(r['symbol'])}?range=2y&interval=1mo&events=div")
        try:
            ds = [[m, round(a * r["price"], 6)] for m, a in year_divs(d, dt.datetime.now().timestamp())]
            old[r["symbol"]] = [str(today), round(sum(a for _, a in ds), 6), ds]
        except (KeyError, IndexError, TypeError, ZeroDivisionError): pass  # 못 받으면 지난번 값 그대로

    syms = [r["symbol"] for r in rows]
    sparks, hists = {}, {}
    with ThreadPoolExecutor(6) as ex:
        for part in ex.map(spark, [syms[i:i + 20] for i in range(0, len(syms), 20)]): sparks.update(part)
        for part in ex.map(hist, [syms[i:i + 20] for i in range(0, 200, 20)]): hists.update(part)
        week = str(today - dt.timedelta(days=7))
        seen = lambda r: (old.get(r["symbol"]) or [""])[0] if len(old.get(r["symbol"]) or []) == 3 else ""  # 달이 없는 예전 기록은 먼저 다시
        list(ex.map(paid, sorted([r for r in pay if seen(r) <= week], key=seen)[:DIVS]))
        list(ex.map(country, [s for s in syms if s not in cache or s not in scache][:MAX]))
    fx = get("https://query1.finance.yahoo.com/v7/finance/quote?symbols=KRW%3DX")  # 원화 보기용 1달러=몇 원
    try: data["krw"] = fx["quoteResponse"]["result"][0]["regularMarketPrice"]
    except (TypeError, KeyError, IndexError): print("환율 못 받음")
    try:
        from markets import fetch_cmd, fetch_fx, fetch_markets
        mk = fetch_markets(get)
        if mk: data["markets"] = mk
        fxs = fetch_fx(get) or prev.get("fx")
        if fxs: data["fx"] = fxs
        cmd = fetch_cmd(get, dt.datetime.now().timestamp(), prev.get("cmd")) or prev.get("cmd")
        if cmd: data["cmd"] = cmd
    except Exception as e: print("시장 데이터 못 받음:", e)
    try:
        from assets import fetch_crypto, fetch_etf, fetch_etk
        for k, f in (("crypto", fetch_crypto), ("etf", fetch_etf), ("etk", fetch_etk)):
            v = f(get)
            if v: data[k] = v
            elif prev.get(k): data[k] = prev[k]  # 못 받으면 지난번 것 그대로
    except Exception as e: print("코인·ETF 못 받음:", e)
    CACHE.write_text(json.dumps(cache, ensure_ascii=False, sort_keys=True, separators=(",", ":")))
    SCACHE.write_text(json.dumps(scache, ensure_ascii=False, sort_keys=True, separators=(",", ":")))
    for r in pay:  # 아직 확인 못 한 회사는 틀린 숫자 대신 비워 둬요
        r["dp"] = old.get(r["symbol"])
        r["div"] = round(r["dp"][1] / r["price"] * 100, 2) or None if r["dp"] else None
    print("dividends", sum(1 for r in pay if r["dp"]), "of", len(pay))
    for r in rows:
        if r["symbol"] in cache: r["country"] = cache[r["symbol"]]
        if scache.get(r["symbol"]): r["sector"] = scache[r["symbol"]]
        r["spark"], up = sparks.get(r["symbol"], (None, None))
        if up: r["up"] = up  # [1주, 1달] 오른 정도: "요즘 뜨는 주식"
        r.update(hists.get(r["symbol"], {}))
        r.pop("vol_usd", None)  # 페이지에서 안 써요
    json.dump(data, open("data_all.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print("spark", sum(1 for r in rows if r["spark"]), "country", sum(1 for r in rows if r.get("country")), "of", len(rows),
          "429" if blocked else "", "errors", len(failed))
    return bool(blocked)

if __name__ == "__main__":
    prev = load_prev()
    add_base(prev)  # Yahoo가 막혀도 어제 순위는 남겨요
    try: lost = main(prev)
    except Exception as e: lost = True; print("extra 실패, 나머지는 지난번 것을 써요:", e)  # 순위와 시세는 새것
    if lost: print("::warning::extra blocked, kept previous values")
    data = carry(json.load(open("data_all.json")), prev, lost)
    json.dump(data, open("data_all.json", "w"), ensure_ascii=False, separators=(",", ":"))
