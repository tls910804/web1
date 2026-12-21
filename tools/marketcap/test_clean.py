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
