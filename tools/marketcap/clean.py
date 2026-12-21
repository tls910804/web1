# raw_all.json → 같은 회사 중복 상장·가짜 상장 걸러서 상위 11000개 data_all.json
import json, re, time
N = 11000
raw = json.load(open("raw_all.json"))
BAD = re.compile(r"(\.(IL|F|BE|DU|HM|HA|MU|SG|NE|XC|SW?X?)$)|(^0[A-Z0-9]{3}\.L$)|(\d{2}\.SA$)|(\.(BA|MX)$)")  # 보조 거래소·BDR·CEDEAR
def key(n): return re.sub(r"[^a-z0-9]", "", re.sub(r"\b(inc|corp|corporation|ltd|limited|co|company|plc|sa|nv|ag|se|holdings?|group|class [a-z])\b", "", n.lower()))
# 같은 회사 여러 상장 중 거래대금이 가장 큰 것을 진짜로 봐요
raw.sort(key=lambda r: -r.get("vol_usd", 0))
seen, res = set(), []
for r in raw:
    if "CDR" in r["name"] or r.get("vol_usd", 0) <= 0: continue  # 캐나다 CDR·거래 없는 종목 제외
    k = key(r["name"])
    if k in seen: continue
    seen.add(k); res.append(r)
res.sort(key=lambda r: -r["cap_usd"])
res = res[:N]
json.dump({"updated": time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime()), "rows": res}, open("data_all.json", "w"), ensure_ascii=False)
print("kept", len(res), "11000th $M", round(res[-1]["cap_usd"] / 1e6))
for r in res[:45]: print(r["symbol"], r["name"][:26], round(r["cap_usd"] / 1e9), r["currency"])
