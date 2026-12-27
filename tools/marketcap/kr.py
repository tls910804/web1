# 한국 상장사의 한글 이름·시장·하는 일 → kr.json (검색용 회사 페이지에 써요)
# 한국거래소 KIND의 상장법인목록을 받아 두고 손으로 돌려요. 새 회사가 많이 들어왔을 때만 다시 받으면 돼요:
#   python3 tools/marketcap/kr.py <상장법인목록 파일> <data.json>
import html, json, pathlib, re, sys

# 등록된 이름보다 사람들이 흔히 쓰는 이름
FIX = {"030200": "KT", "010120": "LS일렉트릭", "033780": "KT&G", "064400": "LG CNS", "002380": "KCC", "326030": "SK바이오팜", "018260": "삼성SDS", "122870": "YG엔터테인먼트", "000810": "삼성화재", "005380": "현대차"}

def parse(raw):
    out = {}
    for tr in re.findall(r"<tr.*?</tr>", raw, re.S)[1:]:
        c = [re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", td))).strip() for td in re.findall(r"<td.*?</td>", tr, re.S)]
        if len(c) >= 6:
            out[c[2].zfill(6)] = {"n": FIX.get(c[2].zfill(6), c[0]), "m": c[1], "w": c[4], "d": c[5]}
    return out

if __name__ == "__main__":
    all_ = parse(open(sys.argv[1], encoding="euc-kr", errors="replace").read())
    rows = [r["symbol"] for r in json.load(open(sys.argv[2]))["rows"] if re.search(r"\.K[SQ]$", r["symbol"])]
    got = {s: all_[s[:6]] for s in rows if s[:6] in all_}
    print(len(rows), "중", len(got), "| 없음:", [s for s in rows if s not in got])
    assert len(got) > len(rows) * .9 and not any("\ufffd" in v["n"] for v in got.values())
    pathlib.Path(__file__).with_name("kr.json").write_text("{\n" + ",\n".join(f"{json.dumps(k)}:{json.dumps(v, ensure_ascii=False)}" for k, v in got.items()) + "\n}\n")
