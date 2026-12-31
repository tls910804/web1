# python3 test_clean.py — 걸러내기 규칙 확인
import json, os, subprocess, sys, tempfile
def row(s, n, cap, vol): return {"symbol": s, "name": n, "cap_usd": cap, "vol_usd": vol, "currency": "USD"}
raw = [row("PG", "The Procter & Gamble Company", 404e9, 9e8), row("KO", "The Coca-Cola Company", 402e9, 8e8),
       row("ANT", "Anthropic, PBC Class A Common Stock", 2073e9, 9e9), row("1ANT.DE", "Anthropic PBC                 R", 1911e9, 1e7),
       row("SKM", "SK Telecom Co., Ltd.", 11e9, 9e8), row("017670.KS", "SK Telecom Co.,Ltd", 11.8e9, 1e7),
       row("PAMPA.SN", "Pampa Investments S.A.", 2276e9, 4e8),
       row("L1TM34.SA", "LATAM AIRLN DRN", 5723e9, 9e8), row("LTM", "LATAM Airlines Group S.A.", 14e9, 4e7), row("BPAC11.SA", "Banco BTG Pactual S.A.", 32e9, 9e8)]
d = tempfile.mkdtemp(); json.dump(raw, open(d + "/raw_all.json", "w"))
subprocess.run([sys.executable, os.path.abspath("clean.py")], cwd=d, check=True, capture_output=True)
got = [r["symbol"] for r in json.load(open(d + "/data_all.json"))["rows"]]
assert got == ["ANT", "PG", "KO", "BPAC11.SA", "LTM", "017670.KS"], got
print("ok")

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extra import norm
assert norm([1, None, 3, 2]) == [0, 99, 50] and norm([5, 5]) == [50, 50] and norm([1]) is None
print("extra ok")

import datetime as dt
from extra import rebase
old = {"rows": [{"symbol": "A"}, {"symbol": "B"}]}
assert rebase(old, dt.datetime(2026, 12, 22, 23)) == ("2026-12-22", {"A": 1, "B": 2})  # 한국 아침 8시: 새로 굳힘
same = {"base_day": "2026-12-22", "base": {"B": 1}, "rows": old["rows"]}
assert rebase(same, dt.datetime(2026, 12, 23, 10)) == ("2026-12-22", {"B": 1})  # 같은 날: 그대로
assert rebase(same, dt.datetime(2026, 12, 23, 22, 5))[1] == {"A": 1, "B": 2}  # 다음 날 아침: 바뀜
assert rebase({}, dt.datetime(2026, 12, 23))[1] is None
print("rebase ok")

from markets import fetch_markets
fake = {"quoteResponse": {"result": [{"symbol": "GC=F", "regularMarketPrice": 2000.0, "regularMarketChangePercent": 1.0}, {"symbol": "BTC-USD", "regularMarketPrice": 9e4, "marketCap": 1.8e12}]}}
spark = {"spark": {"result": [{"symbol": "GC=F", "response": [{"indicators": {"quote": [{"close": [1900.0, None, 2000.0]}]}}]}]}}
mk = {m["symbol"]: m for m in fetch_markets(lambda u: fake if "quote?" in u else spark)}
assert abs(mk["GC=F"]["cap_usd"] - 2000 * 222000 * 32150.7) < 1 and mk["GC=F"]["chg30"] == 5.26 and mk["BTC-USD"]["cap_usd"] == 1.8e12
print("markets ok")

from markets import fetch_cmd
N, DAY = 1_800_000_000, 86400
cq = {"quoteResponse": {"result": [{"symbol": "ZC=F", "currency": "USX", "regularMarketPrice": 450.0, "regularMarketChangePercent": 1.0, "regularMarketTime": N},
                                   {"symbol": "TIO=F", "currency": "USD", "regularMarketPrice": 161.9, "regularMarketTime": N - 900 * DAY},
                                   {"symbol": "HRC=F", "currency": "USD", "regularMarketPrice": 9.0, "regularMarketTime": N - 900 * DAY}]}}
cs = {"spark": {"result": [{"symbol": "TIO=F", "response": [{"timestamp": [N - 2 * DAY, N - DAY], "indicators": {"quote": [{"close": [80.0, 88.0]}]}}]}]}}
cm = {m["symbol"]: m for m in fetch_cmd(lambda u: cq if "quote?" in u else cs, N)}
cq["quoteResponse"]["result"][0]["regularMarketChangePercent"] = 0.0  # 장이 쉬는 동안 0%로 와요
rest = lambda at: {m["symbol"]: m for m in fetch_cmd(lambda u: cq if "quote?" in u else cs, N, [{"symbol": "ZC=F", "at": at, "change_pct": 1.0}])}["ZC=F"]["change_pct"]
assert rest(N) == 1.0 and rest(N - 60) == 0  # 새 거래가 없으면 지난 변동, 있으면 새 값
assert cm["ZC=F"]["price"] == 4.5 and cm["TIO=F"]["price"] == 88.0 and cm["TIO=F"]["change_pct"] == 10.0 and "HRC=F" not in cm and cm["TIO=F"]["at"] == N - DAY  # 센트, 멈춘 값, 오래된 값
print("cmd ok")

from markets import fetch_fx
D = 86400
fq = {"quoteResponse": {"result": [{"symbol": "KRW=X", "regularMarketPrice": 1300.0, "regularMarketChangePercent": 1.0}, {"symbol": "USDINR=X", "regularMarketPrice": 90.0}]}}
fs = {"spark": {"result": [{"symbol": "KRW=X", "response": [{"timestamp": [D, 2 * D, 3 * D], "indicators": {"quote": [{"close": [1200.0, 1250.0, 1300.0]}]}}]},
                           {"symbol": "INR=X", "response": [{"timestamp": [2 * D, 3 * D], "indicators": {"quote": [{"close": [89.0, None]}]}}]}]}}
fx = fetch_fx(lambda u: fq if "quote?" in u else fs)
assert fx["KRW"] == {"p": 1300.0, "d": 1.0, "c": [1200.0, 1250.0, 1300.0]} and fx["USD"]["c"] == [1, 1, 1] and "INR" in fx and "JPY" not in fx
assert fetch_fx(lambda u: None) is None
print("fx ok")

wk = {"rows": [{"symbol": "A"}, {"symbol": "B"}], "week_day": "2026-12-21", "week": {"B": 1}}
assert rebase(wk, dt.datetime(2026, 12, 25, 10), "week", week=True) == ("2026-12-21", {"B": 1})  # 같은 주: 그대로
assert rebase(wk, dt.datetime(2026, 12, 28, 23), "week", week=True) == ("2026-12-28", {"A": 1, "B": 2})  # 다음 월요일 아침: 새로
print("week ok")

import io, urllib.error
from retry import load
class Op:
    def __init__(self, *a): self.a = list(a)
    def open(self, req, timeout):
        x = self.a.pop(0)
        if isinstance(x, Exception): raise x
        return io.StringIO(x)
H = lambda c: urllib.error.HTTPError("u", c, "", {}, None)
for first in (TimeoutError(), H(500), urllib.error.URLError("x")): assert load(Op(first, "1"), "u", 1, 0) == 1
for bad in ((H(429), "1"), (H(404), "1"), (TimeoutError(), TimeoutError(), "1")):  # 막히면 바로, 두 번 늦으면 그만
    op = Op(*bad)
    try: load(op, "u", 1, 0); assert False
    except OSError: assert op.a == ["1"]
print("retry ok")

from extra import year_div, year_divs
DAY = 86400
ch = lambda *ds: {"chart": {"result": [{"meta": {"regularMarketPrice": 183700}, "events": {"dividends": {str(t): {"date": t * DAY, "amount": a} for t, a in ds}}}]}}
assert round(year_div(ch((1000, 370), (1091, 566), (1182, 372), (1273, 374), (1365, 4601)), 1450 * DAY) * 100, 2) == 3.22  # 삼성전자: 특별 배당은 한 번만
assert year_div(ch((1000, 1837), (1363, 1837)), 1364 * DAY) == .01  # 1년에 한 번: 두 번 세지 않아요
assert year_div(ch((1000, 1837)), 1370 * DAY) == .01  # 올해 배당이 며칠 늦음
assert year_div(ch((1000, 1837), (1149, 1837), (1310, 1837)), 1377 * DAY) == .02  # 1년에 두 번(공상은행): 세 번 세지 않아요
assert year_div(ch((1000, 1837)), 1500 * DAY) == 0  # 배당을 끊은 회사
assert year_div({"chart": {"result": [{"meta": {"regularMarketPrice": 1}}]}}, 0) == 0
au = ch((1000, 1837), (1181, 1837)); au["chart"]["result"][0]["meta"]["gmtoffset"] = 36000
for x in au["chart"]["result"][0]["events"]["dividends"].values(): x["date"] -= 3600  # 호주: 그 나라 날짜로는 다음 날
assert [m for m, _ in year_divs(au, 1200 * DAY)] == [9, 3]  # 1972-09-27, 1973-03-27
au["chart"]["result"][0]["events"]["dividends"] = {"1": {"date": 1185 * DAY + 82800, "amount": 1}}
assert year_divs(au, 1200 * DAY)[0][0] == 4  # 세계 시각 3월 31일 23시 = 호주 4월 1일
print("dividend ok")

from extra import ago
Y = 365 * 86400
assert ago([10, None, 20, 40], [0, Y * 2, Y * 4, Y * 5]) == {"g5": 0.25}  # 5년 전 10, 지금 40
assert ago([10, 20], [0, Y]) is None
assert ago([10, 20, 40], [Y * 3, Y * 4, Y * 5]) is None  # 상장 2년: 5년 전 없음
print("ago ok")

from top import top
tp = top({"updated": "u", "krw": 1, "rows": [{"symbol": str(i), "name": "n", "cap_usd": 9, "dp": 1} for i in range(150)], "base": {"0": 2, "140": 1}, "markets": [{"symbol": "KRW=X"}, {"symbol": "GC=F"}]})
assert len(tp["rows"]) == 100 and tp["n"] == 150 and tp["base"] == {"0": 2} and "dp" not in tp["rows"][0] and len(tp["markets"]) == 1
print("top ok")

from localnews import KEY, clean, companies, pick
assert clean("코스피 급등 | 증권 | 신문") == "코스피 급등" and clean("英伟达大涨领衔芯片股_财经_网") == "英伟达大涨领衔芯片股"
a = lambda t, at=99000, p="a.com": {"t": t, "u": "https://" + t, "p": p, "at": at}
cs = companies([{"symbol": "NVDA", "name": "NVIDIA Corporation", "change_pct": 4}, {"symbol": "AAPL", "name": "Apple Inc.", "change_pct": 1}], "ko")
got = pick("ko", [a("코스피 오늘 하루 소폭 상승 마감"), a("엔비디아 주가 크게 올라 신기록 세워", p="b.com"), a("엔비디아 주가 또 오른다는 전망 나와", p="c.com"), a("오늘 날씨는 맑고 조금 추워요", p="d.com"), a("코스피 이틀 전에 나온 오래된 기사", 1)], cs, 100000)
assert [g["s"] for g in got] == ["NVDA", ""], got  # 회사마다 1개, 증시와 상관없거나 오래된 기사는 빼기
import re as _re
for l, bad in {"ja": "レポート株式会社の新製品を発表", "es": "Coordinan acciones de prevención; sensor Nuevo En Bolsa", "id": "Bursa Transfer Super League"}.items(): assert not _re.search(KEY[l], bad, _re.I), l
print("local news ok")

from localnews import CKEY
assert [g["t"][:4] for g in pick("ko", [a("비트코인 하루 만에 5% 올라 신고가"), a("코스피 오늘 하루 소폭 상승 마감")], [], 100000, CKEY)] == ["비트코인"]
from assets import DERIV, coin_hist, fetch_crypto
for n in ("Wrapped Bitcoin", "Lido Staked ETH", "Lido wstETH", "WETH", "NVIDIA Tokenized bStocks", "Wrapped eETH"): assert DERIV.search(n), n
for n in ("Bitcoin", "Ethereum", "Lido DAO", "Aave", "Ethena", "Stacks", "Mantle", "Usual USD", "Rocket"): assert not DERIV.search(n), n
H = 3600; ts = [i * H for i in range(721)]
h = coin_hist([100.0] * 745 + [110.0], [i * H for i in range(746)])
assert h["h1"] == h["d7"] == h["d30"] == 10 and len(h["sp"]) == 28 and h["sp"][-1] == 99, h
assert coin_hist([1.0] * 100, ts[:100])["d30"] is None  # 새로 나온 코인은 30일 값이 없어요
C = lambda s, n, c: {"symbol": s, "shortName": n + " USD", "marketCap": c, "regularMarketPrice": 1}
g = fetch_crypto(lambda u: {"finance": {"result": [{"quotes": [C("TON11419-USD", "Toncoin", 9), C("GRAM-USD", "Gram", 5), C("WBTC-USD", "Wrapped Bitcoin", 8), C("BTC-USD", "Bitcoin", 10), {**C("BLAST28480-USD", "Blast", 7), "regularMarketChangePercent": 1666808.9}]}]}} if "screener" in u else None)
assert [x["symbol"] for x in g] == ["BTC-USD", "GRAM-USD"], g
print("coins ok")

# 지난 데이터 읽기: 잠깐 고장(503)이면 다시 읽고, 끝까지 안 되면 멈춰요. 맨 처음(404)만 빈 값
import io, urllib.error, extra
def fake(*steps):
    it = iter(steps)
    def go(*a, **k):
        s = next(it)
        if isinstance(s, int): raise urllib.error.HTTPError("u", s, "x", {}, None)
        return io.StringIO(s)
    return go
real = extra.urllib.request.urlopen
try:
    extra.urllib.request.urlopen = fake(503, 503, '{"a": 1}'); assert extra.load_prev((0, 0, 0)) == {"a": 1}
    extra.urllib.request.urlopen = fake(404); assert extra.load_prev((0,)) == {}
    extra.urllib.request.urlopen = fake(503, 503)
    try: extra.load_prev((0,)); raise SystemExit("멈춰야 해요")
    except urllib.error.HTTPError: pass
finally: extra.urllib.request.urlopen = real
print("prev ok")

# Yahoo가 막히면 지난번 그래프·국가·환율을 그대로, 시세는 새것
pv = {"krw": 1300, "markets": [1], "rows": [{"symbol": "A", "price": 10, "country": "Japan", "spark": [0, 99], "dp": ["d", 1, []], "div": 10}, {"symbol": "B", "price": 5, "div": None, "spark": [9]}]}
new = lambda: {"rows": [{"symbol": "A", "price": 20, "div": 88}, {"symbol": "B", "price": 6, "div": 77, "spark": None}, {"symbol": "C", "price": 1, "div": 3}]}
got = extra.carry(new(), pv, True); A, B, C = got["rows"]
assert got["krw"] == 1300 and got["markets"] == [1] and A["price"] == 20 and A["country"] == "Japan" and A["spark"] == [0, 99] and A["div"] == 5.0
assert B["spark"] == [9] and B["div"] is None and C["div"] is None and "spark" not in C
ok = extra.carry({**new(), "krw": 1400}, pv, False); assert ok["krw"] == 1400 and ok["markets"] == [1] and ok["rows"][1]["spark"] is None and ok["rows"][0]["div"] == 88
assert extra.carry(new(), {}, True)["rows"][0]["symbol"] == "A"
assert extra.gain([100, None, 100, 100, 100, 100, 110]) == [10.0, None] and extra.gain([100] * 14 + [120]) == [20.0, 20.0]
assert extra.gain([100] * 5) is None and extra.gain([100] * 14 + [1000]) is None and extra.gain([]) is None
print("carry ok")

# ETF: 이름으로 갈래 나누기, 한국 ETF 이름, 한 쪽이라도 못 받으면 지난번 것 쓰기
from assets import fetch_etf, fetch_etk, kind, kr_name, land
for n, g in (("Vanguard S&P 500 ETF", "st"), ("ProShares UltraPro QQQ", "lv"), ("PGIM Ultra Short Bond ETF", "bd"), ("SPDR Gold Shares", "gd"), ("Goldman Sachs S&P 500 Premium Income ETF", "dv"),
             ("Global X Defense Tech ETF", "th"), ("iShares MSCI South Korea ETF", "wd"), ("State Street SPDR Dow Jones Industrial Average ETF Trust", "st"), ("iShares Core 40/60 Moderate Allocation ETF", None)): assert kind(n) == g, (n, kind(n))
for n, g in (("KODEX 200", "st"), ("KODEX INVERSE", "lv"), ("TIGER 미국S&P500", "wd"), ("KODEX 반도체", "th"), ("TIGER 국고채30년", "bd")): assert kind(n, True) == g, (n, kind(n, True))
for n, c in (("TIGER 미국S&P500", "us"), ("TIGER 차이나항셍테크", "cn"), ("TIGER China Global Leaders Top3 Plus", "cn"), ("KODEX 아시아AI반도체exChina액티브", "gl"), ("KODEX China Humanoid Robot", "cn"), ("TIGER 코스닥글로벌", None), ("KODEX MACHINARY & EQUIPMENT", None), ("ACE 인도네시아MSCI", "ot"), ("KODEX 인도Nifty50", "in"),
             ("RISE 미국30년국채엔화노출", "us"), ("TIGER 200커뮤니케이션서비스", None), ("TIGER 일본니케이225", "jp"), ("KODEX 200", None)): assert land(n) == c, (n, land(n))
kq = [{"symbol": f"{i}.KS", "shortName": n, "regularMarketPrice": 10, "averageDailyVolume3Month": v} for i, (n, v) in enumerate((("KODEX 200", 9), ("TIGER 미국배당다우존스", 8), ("SOL Global Gold", 7), ("TIGER MSCIKOREATotalReturn", 6), ("KODEX 인버스", None)))]
assert [(x["g"], x.get("c")) for x in fetch_etk(lambda u, b: {"finance": {"result": [{"quotes": kq}]}})] == [("st", None), ("dv", "us"), ("gd", None), ("st", None)]
assert kr_name("한국투자 KINDEX200 증권상장지수투자신탁(주식)", "ACE 200") == "ACE 200"
assert kr_name("신한SOL조선TOP3플러스증권상장지수투자신탁[주식]", "SOL Shipbuilding TOP3 Plus Leve") == "SOL 조선TOP3플러스 레버리지"
assert kr_name("Samsung Kodex Semiconductor Front-End Process Etf", "KODEX Semiconductor Front-End P") == "KODEX Semiconductor Front-End Process"
pg = [{"symbol": f"E{i}", "longName": "x", "netAssets": 1000 - i, "regularMarketPrice": 1} for i in range(250)]
assert len(fetch_etf(lambda u, b: {"finance": {"result": [{"quotes": pg if b["offset"] < 250 else pg[:9]}]}})) == 250
assert fetch_etf(lambda u, b: {"finance": {"result": [{"quotes": pg}]}} if b["offset"] < 250 else None) is None
print("etf ok")
