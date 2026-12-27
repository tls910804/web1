# raw_all.json → 같은 회사 중복 상장·가짜 상장 걸러서 상위 11000개 data_all.json
import json, re, time
N = 11000
raw = json.load(open("raw_all.json"))
BAD = re.compile(r"(\.(IL|F|BE|DU|HM|HA|MU|SG|NE|XC|SW?X?)$)|(^0[A-Z0-9]{3}\.L$)|(\d{2}\.SA$)|(\.(BA|MX)$)")  # 보조 거래소·BDR·CEDEAR
BLOCK = {"PAMPA.SN", "SPCX.WA", "GE.NE", "GCP.DE",  # 눈으로 확인한 가짜·중복 (값이 틀린 상장)
         "SKM", "KT"}  # 미국에 상장한 SK텔레콤·KT. 한국 주식(017670.KS·030200.KS)을 써요
def words(n): return re.sub(r"[^a-z0-9 ]", " ", re.sub(r"\b(class [a-z]|common stock)\b.*$", "", re.sub(r"\s{3,}\S{1,3}\s*$", "", n.lower()))).split()
def key(n): return "".join(x for x in words(n) if x not in SKIP)
SKIP = set("inc corp corporation ltd limited co company plc sa nv ag se holding holdings group".split())
# 같은 회사 여러 상장 중 거래대금이 가장 큰 것을 진짜로 봐요
raw.sort(key=lambda r: -r.get("vol_usd", 0))
seen, res, near = set(), [], {}
for r in raw:
    if "CDR" in r["name"] or r.get("vol_usd", 0) <= 0: continue  # 캐나다 CDR·거래 없는 종목 제외
    k = key(r["name"])
    if k in seen or r["symbol"] in BLOCK: continue
    # 이름 앞 두 단어("the" 빼고)가 같고 시가총액이 3% 안이면 같은 회사의 다른 상장
    w = " ".join([x for x in words(r["name"]) if x != "the"][:2]) or k
    if any(abs(c / r["cap_usd"] - 1) < .03 for c in near.get(w, [])): continue
    near.setdefault(w, []).append(r["cap_usd"])
    seen.add(k); res.append(r)
res.sort(key=lambda r: -r["cap_usd"])
res = res[:N]
json.dump({"updated": time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime()), "rows": res}, open("data_all.json", "w"), ensure_ascii=False)
print("kept", len(res), "11000th $M", round(res[-1]["cap_usd"] / 1e6))
for r in res[:45]: print(r["symbol"], r["name"][:26], round(r["cap_usd"] / 1e9), r["currency"])
