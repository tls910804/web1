# python3 test_clean.py — 걸러내기 규칙 확인
import json, os, subprocess, sys, tempfile
def row(s, n, cap, vol): return {"symbol": s, "name": n, "cap_usd": cap, "vol_usd": vol, "currency": "USD"}
raw = [row("PG", "The Procter & Gamble Company", 404e9, 9e8), row("KO", "The Coca-Cola Company", 402e9, 8e8),
       row("ANT", "Anthropic, PBC Class A Common Stock", 2073e9, 9e9), row("1ANT.DE", "Anthropic PBC                 R", 1911e9, 1e7),
       row("PAMPA.SN", "Pampa Investments S.A.", 2276e9, 4e8)]
d = tempfile.mkdtemp(); json.dump(raw, open(d + "/raw_all.json", "w"))
subprocess.run([sys.executable, os.path.abspath("clean.py")], cwd=d, check=True, capture_output=True)
got = [r["symbol"] for r in json.load(open(d + "/data_all.json"))["rows"]]
assert got == ["ANT", "PG", "KO"], got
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

wk = {"rows": [{"symbol": "A"}, {"symbol": "B"}], "week_day": "2026-12-21", "week": {"B": 1}}
assert rebase(wk, dt.datetime(2026, 12, 25, 10), "week", week=True) == ("2026-12-21", {"B": 1})  # 같은 주: 그대로
assert rebase(wk, dt.datetime(2026, 12, 28, 23), "week", week=True) == ("2026-12-28", {"A": 1, "B": 2})  # 다음 월요일 아침: 새로
print("week ok")

from extra import ago
Y = 365 * 86400
assert ago([10, None, 20, 40], [0, Y * 2, Y * 4, Y * 5]) == {"g1": 0.5, "g5": 0.25}  # 1년 전 20, 5년 전 10, 지금 40
assert ago([10, 20], [0, Y]) is None
assert "g5" not in ago([10, 20, 40], [Y * 3, Y * 4, Y * 5])  # 상장 2년: 5년 전 없음
print("ago ok")

from extra import pick_news
N = {"symbol": "NVDA", "name": "NVIDIA Corporation"}
art = lambda t, at, u="https://x/" , tk=("NVDA",): {"title": t, "providerPublishTime": at, "link": u, "relatedTickers": list(tk)}
assert pick_news(N, [art("Antimony stock wilts", 999000), art("Nvidia stumbles", 998000)], 1000000)["t"] == "Nvidia stumbles"  # 제목에 이름이 있는 것만
assert pick_news(N, [art("Nvidia old", 1)], 1000000) is None and pick_news(N, [art("Nvidia", 999000, "javascript:1")], 1000000) is None
assert pick_news(N, [art("Nvidia", 999000)], 1000000, ["https://x/"]) is None and pick_news(N, None, 1) is None
print("news ok")

from localnews import KEY, clean, companies, pick
assert clean("코스피 급등 | 증권 | 신문") == "코스피 급등" and clean("英伟达大涨领衔芯片股_财经_网") == "英伟达大涨领衔芯片股"
a = lambda t, at=99000, p="a.com": {"t": t, "u": "https://" + t, "p": p, "at": at}
cs = companies([{"symbol": "NVDA", "name": "NVIDIA Corporation", "change_pct": 4}, {"symbol": "AAPL", "name": "Apple Inc.", "change_pct": 1}], "ko")
got = pick("ko", [a("코스피 오늘 하루 소폭 상승 마감"), a("엔비디아 주가 크게 올라 신기록 세워", p="b.com"), a("엔비디아 주가 또 오른다는 전망 나와", p="c.com"), a("오늘 날씨는 맑고 조금 추워요", p="d.com"), a("코스피 이틀 전에 나온 오래된 기사", 1)], cs, 100000)
assert [g["s"] for g in got] == ["NVDA", ""], got  # 회사마다 1개, 증시와 상관없거나 오래된 기사는 빼기
import re as _re
for l, bad in {"ja": "レポート株式会社の新製品を発表", "es": "Coordinan acciones de prevención; sensor Nuevo En Bolsa", "id": "Bursa Transfer Super League"}.items(): assert not _re.search(KEY[l], bad, _re.I), l
print("local news ok")
