"""회사 이름 한국어·일본어·중국어판을 위키데이터에서 받아 marketcap/names.js 로 (검색이 각 언어 이름으로 걸리게)
위키데이터의 '상장 티커'와 Yahoo 티커를 맞추고, 영어 이름이 겹치는지로 한 번 더 확인해요.
스페인어·인니어는 회사 이름을 보통 영어 그대로 써서 만들지 않아요.
이름은 거의 안 바뀌니 가끔(몇 달에 한 번) 다시 돌리면 돼요.
  python3 tools/marketcap/names.py [상위 몇 곳, 기본 3000] [위키데이터 결과 json(테스트용)]
"""
import json, re, sys, urllib.request, urllib.parse
from pathlib import Path

DATA = "https://raw.githubusercontent.com/tls910804/web1/marketcap-data/data.json"
OUT = Path(__file__).resolve().parents[2] / "marketcap" / "names.js"
LANGS = {"ko": "ko", "ja": "ja", "zh": "zh-hans"}
QUERY = """SELECT ?item ?ticker ?en %s WHERE {
  ?item p:P414 ?st . ?st pq:P249 ?ticker .
  OPTIONAL { ?item rdfs:label ?en FILTER(LANG(?en)="en") }
  %s
}""" % (" ".join("?" + k for k in LANGS),
        "\n  ".join(f'OPTIONAL {{ ?item rdfs:label ?{k} FILTER(LANG(?{k})="{v}") }}' for k, v in LANGS.items()))
STOP = {"inc", "incorporated", "corp", "corporation", "co", "company", "ltd", "limited", "plc", "sa", "ag", "se", "nv", "the",
        "and", "of", "group", "holdings", "holding", "international", "class", "a", "b", "ord", "shares", "de", "spa", "asa", "ab", "publ"}


def tick(s):
    """비교용 티커: 시장 꼬리(.T 등)·기호를 빼고, 숫자 티커는 앞 0을 떼요 (0700.HK ↔ 700)"""
    t = re.sub(r"[^A-Z0-9]", "", s.split(".")[0].upper())
    return t.lstrip("0") or t if t.isdigit() else t


def words(n):
    return {w for w in re.findall(r"[a-z0-9]+", (n or "").lower()) if w not in STOP}


def latin(s):
    return bool(re.fullmatch(r"[\x00-\x7f]+", s))


def match(rows, wd):
    by = {}
    for w in wd: by.setdefault(tick(w["ticker"]), []).append(w)
    out = {k: {} for k in LANGS}
    for r in rows:
        best, score = None, 0.0
        for w in by.get(tick(r["symbol"]), []):
            a, b = words(r["name"]), words(w.get("en"))
            sc = len(a & b) / len(a | b) if a and b else 0
            if sc > score: best, score = w, sc
        if not best or score < 0.25: continue  # 티커만 같고 다른 회사면 버려요
        for k in LANGS:
            v = re.sub(r"\s*[（(][^)）]*[)）]$", "", best.get(k, "")).strip()  # "(기업)" 같은 꼬리 빼기
            if v and not latin(v): out[k][r["symbol"]] = v
    return out


def query():
    req = urllib.request.Request("https://query.wikidata.org/sparql?format=json&query=" + urllib.parse.quote(QUERY),
                                 headers={"User-Agent": "marketcap-names/1.0 (static site build)", "Accept": "application/sparql-results+json"})
    d = json.load(urllib.request.urlopen(req, timeout=180))
    return [{k: v["value"] for k, v in b.items()} for b in d["results"]["bindings"]]


if __name__ == "__main__":
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 3000
    wd = json.load(open(sys.argv[2])) if len(sys.argv) > 2 else query()
    rows = json.load(urllib.request.urlopen(DATA, timeout=60))["rows"][:n]
    out = match(rows, wd)
    # 꼭 맞아야 하는 몇 곳으로 확인
    assert out["ko"].get("005930.KS") == "삼성전자", out["ko"].get("005930.KS")
    assert "トヨタ" in out["ja"].get("7203.T", ""), out["ja"].get("7203.T")
    OUT.write_text("// 위키데이터에서 받은 회사 이름 (tools/marketcap/names.py가 만들어요. 직접 고치지 말고 i18n.js의 *_NAMES에 넣기)\n"
                   "const WD_NAMES=" + json.dumps(out, ensure_ascii=False, separators=(",", ":"), sort_keys=True) + ";\n", encoding="utf-8")
    print(OUT, {k: len(v) for k, v in out.items()}, OUT.stat().st_size // 1024, "KB")
