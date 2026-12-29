# 첫 화면용 작은 파일: 상위 100곳만. 큰 data.json(1MB)을 받는 동안 순위표를 먼저 보여 줘요
import json, sys
KEYS = ("symbol", "name", "cap_usd", "price", "currency", "change_pct", "country", "spark")

def top(d, n=100):
    rows = [{k: r[k] for k in KEYS if k in r} for r in d["rows"][:n]]
    base = d.get("base")
    return {"updated": d["updated"], "n": len(d["rows"]), "krw": d.get("krw"), "fx": d.get("fx"),
            "markets": [m for m in d.get("markets") or [] if m["symbol"].endswith("=X")],
            "base": base and {r["symbol"]: base[r["symbol"]] for r in rows if r["symbol"] in base}, "rows": rows}

if __name__ == "__main__":
    json.dump(top(json.load(open(sys.argv[1]))), open(sys.argv[2], "w"), ensure_ascii=False, separators=(",", ":"))
