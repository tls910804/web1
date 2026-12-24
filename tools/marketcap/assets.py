# 코인 시가총액 순위(Yahoo 코인 스크리너, 시총 순 250개에서 겹치는 것 빼기)와 큰 ETF 순자산 순위. get(url)은 crumb을 붙여 JSON을 돌려줘요
import re, urllib.parse

# 미국 상장 큰 ETF (순자산 기준 상위권). Yahoo엔 "순자산 큰 순" 목록이 없어서 직접 골랐어요
# shortcut: 목록이 고정이라 새로 커진 ETF는 빠질 수 있어요, 1년에 한 번쯤 순위표를 보고 고치기
ETFS = ("VOO,IVV,SPY,VTI,QQQ,VUG,VEA,IEFA,VTV,BND,AGG,GLD,IWF,IEMG,VGT,VXUS,IJH,VWO,VIG,IJR,SCHD,XLK,BNDX,VO,RSP,IWM,"
        "SPLG,ITOT,VB,EFA,TLT,IBIT,SCHX,QQQM,SMH,VYM,SGOV,IWD,MUB,XLF,VCIT,SCHG,IAU,VT,VGIT,BIL,XLV,JEPI,SCHF,IVW,"
        "VNQ,DIA,XLE,MBB,LQD,VTEB,IUSB,DGRO,SPYG,COWZ,USMV,FBTC,SLV,ARKK,SOXX,TQQQ,KWEB,EWJ,EWY,INDA").split(",")


# 다른 코인을 담아 둔 증표(랩드·스테이킹·예치·토큰 주식)는 시총이 두 번 세어져서 순위에서 빼요
DERIV = re.compile(r"wrapped|wsteth|^weth$|staked|staking|restaked|bridged|tokenized|beacon eth|\bBEP2\b|TRC20|^aave ethereum|^venus (bnb|btc|usdt)|^syrup|rocket pool eth|lombard|rootstock"
                   r"|solvbtc|\btbtc\b|universal btc|treehouse eth|^gtbtc|^function$|slisbnb|^bond usd0|^usdt0|perps lp|mantle staked", re.I)
OLD = {"TON11419-USD": "GRAM-USD"}  # 이름이 바뀐 코인: 새 이름이 있으면 옛것은 빼요


def norm(v):
    lo, hi = min(v), max(v)
    return [round((x - lo) / (hi - lo) * 99) if hi > lo else 50 for x in v]


def coin_hist(closes, ts):
    """한 달 치 1시간 가격 → 1시간·7일·30일 변동%와 7일 흐름(0~99, 28칸)"""
    p = [(t, c) for t, c in zip(ts, closes) if c]
    if len(p) < 50: return {}
    t1, now = p[-1]
    p = [(t + 3600, c) for t, c in p[:-1] if t + 3600 < t1] + [(t1, now)]  # Yahoo 시각은 봉이 열린 때라, 종가는 1시간 뒤 값이에요
    def ch(sec):  # 앞뒤 두 종가 사이를 비례로 잇기
        t = t1 - sec
        a, b = max((x for x in p if x[0] <= t), default=None), min((x for x in p if x[0] > t), default=None)
        if not a and p[0][0] - t < sec * .1: a = b = p[0]; b = (b[0] + 1, b[1])  # 2월처럼 한 달이 30일보다 짧을 때
        if not a or not b or b[0] - a[0] > 6 * 3600: return None
        return round((now / (a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0])) - 1) * 100, 2)
    wk = [c for t, c in p if t >= t1 - 7 * 86400]
    return {"h1": ch(3600), "d7": ch(7 * 86400), "d30": ch(30 * 86400), "sp": norm([wk[round(i * (len(wk) - 1) / 27)] for i in range(28)])}


def fetch_crypto(get):
    d = get("https://query1.finance.yahoo.com/v1/finance/screener/predefined/saved?scrIds=all_cryptocurrencies_us&count=250")
    try: q = d["finance"]["result"][0]["quotes"]
    except (TypeError, KeyError, IndexError): return None
    have = {x["symbol"] for x in q}
    out = []
    for x in q:
        n = (x.get("shortName") or x["symbol"]).removesuffix(" USD")
        if not x.get("marketCap") or not x.get("regularMarketPrice") or DERIV.search(n) or OLD.get(x["symbol"]) in have: continue
        out.append({"symbol": x["symbol"], "name": n, "cap_usd": x["marketCap"], "price": x["regularMarketPrice"], "change_pct": x.get("regularMarketChangePercent"),
                    "vol": x.get("volume24Hr"), "sup": x.get("circulatingSupply"), "max": x.get("maxSupply") or None,
                    "hi": x.get("fiftyTwoWeekHigh"), "lo": x.get("fiftyTwoWeekLow")})
    by = {x["symbol"]: x for x in out}
    syms = list(by)
    for i in range(0, len(syms), 20):
        d = get("https://query1.finance.yahoo.com/v7/finance/spark?range=1mo&interval=1h&symbols=" + urllib.parse.quote(",".join(syms[i:i + 20])))
        for x in (d or {}).get("spark", {}).get("result") or []:
            try: by[x["symbol"]].update(coin_hist(x["response"][0]["indicators"]["quote"][0]["close"], x["response"][0]["timestamp"]))
            except (KeyError, IndexError, TypeError): pass
    # Yahoo 원본이 망가진 코인(하루 만에 수천 배 등)은 순위·평균을 흐려서 빼요
    ok = lambda x: all(abs(x.get(k) or 0) < 900 for k in ("change_pct", "h1", "d7"))
    return sorted(filter(ok, out), key=lambda x: -x["cap_usd"]) or None


def fetch_etf(get):
    out = []
    for i in range(0, len(ETFS), 50):
        d = get("https://query1.finance.yahoo.com/v7/finance/quote?symbols=" + urllib.parse.quote(",".join(ETFS[i:i + 50])))
        for x in (d or {}).get("quoteResponse", {}).get("result", []):
            if x.get("netAssets"):
                out.append({"symbol": x["symbol"], "name": x.get("longName") or x.get("shortName") or x["symbol"], "cap_usd": x["netAssets"],
                            "price": x.get("regularMarketPrice"), "change_pct": x.get("regularMarketChangePercent"),
                            "fee": x.get("netExpenseRatio"), "ytd": x.get("ytdReturn")})
    return sorted(out, key=lambda x: -x["cap_usd"]) or None
