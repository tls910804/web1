"""세계 순위 맨 위 '핫한 뉴스'의 언어별 현지 기사 3개.
GDELT가 15분마다 공개하는 기사 목록에서 골라요 (상업적 사용 가능, 사이트에 출처 링크를 꼭 달아야 해요: gdeltproject.org)"""
import calendar, datetime as dt, html, io, json, math, re, time, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

GD = "https://storage.googleapis.com/data.gdeltproject.org/gdeltv2/"  # data.gdeltproject.org와 같은 파일, https로
JS = Path(__file__).resolve().parents[2] / "marketcap"
SRC = {"kor": "ko", "jpn": "ja", "zho": "zh", "spa": "es", "ind": "id"}  # 영어는 번역 정보가 없는 별도 파일로 와요
HOME = {"ko": (".KS", ".KQ"), "ja": (".T",), "zh": (".SS", ".SZ", ".HK"), "es": (".MC", ".MX"), "id": (".JK",), "en": ()}
# 증시 기사인지 알아보는 말
KEY = {"ko": r"코스피|코스닥|증시|주가|주식|나스닥|시총|시가총액|신고가|상한가|하한가",
       "ja": r"日経平均|株価|東証|株式(?!会社)|米国株|日本株|株高|株安|ストップ高|時価総額|ナスダック",
       "zh": r"股价|涨停|跌停|美股|A股|港股|市值|沪指|恒指|恒生|股市|纳指|道指|涨超|跌超",
       "es": r"\bbolsas? (?:de (?:valores|madrid|nueva york|m[eé]xico|tokio)|mexicana|europeas?|asi[aá]ticas?|espa[nñ]ola)|\blas bolsas\b|wall street|\bacciones (?:suben|caen|se disparan|se desploman)|\bibex\b|\bbmv\b|nasdaq|dow jones|s&p 500|burs[aá]til|mercados? (?:financieros?|de valores)",
       "id": r"\bihsg\b|\bsaham\b|\bbursa (?:saham|efek|asia|eropa|global|as)\b|wall street|nasdaq",
       "en": r"\bstocks?\b(?! (?:up on|photo|image))|\bshares (?:of|rise|fall|jump|surge|drop|slide|soar|climb|tumble)|wall street|\bnasdaq\b|\bs&p 500\b|dow jones|market cap|\bnikkei\b"}
# 코인 탭 뉴스: 코인 기사인지 알아보는 말
CKEY = {"ko": r"비트코인|이더리움|가상자산|가상화폐|암호화폐|스테이블코인|알트코인|업비트|빗썸|리플\b|솔라나",
        "ja": r"ビットコイン|イーサリアム|暗号資産|仮想通貨|ステーブルコイン|リップル|ソラナ",
        "zh": r"比特币|以太坊|以太币|加密货币|虚拟货币|稳定币|数字货币|加密资产",
        "es": r"bitcoin|ethereum|criptomonedas?|criptoactivos?|stablecoins?|\bcripto\b",
        "id": r"bitcoin|ethereum|\bkripto\b|stablecoin|aset digital",
        "en": r"\bbitcoin\b|\bethereum\b|\bcrypto(?:currency|currencies)?\b|\bstablecoins?\b|\bsolana\b|\bxrp\b"}
COINS = {"BTC-USD": r"bitcoin|비트코인|ビットコイン|比特币", "ETH-USD": r"ethereum|이더리움|イーサリアム|以太坊|以太币", "XRP-USD": r"\bxrp\b|리플|リップル|瑞波",
         "SOL-USD": r"\bsolana\b|솔라나|ソラナ", "DOGE-USD": r"dogecoin|도지코인|ドージコイン|狗狗币", "BNB-USD": r"\bbnb\b|바이낸스코인"}
TRAD = re.compile("[漲價個點億萬這對開關國際產業經濟電視證際報後來車學會與戰為於說網應讓將從時當們]")  # 중국어는 간체 화면이라 번체 기사는 빼요
GENERIC = {"the", "bank", "china", "general", "american", "national", "united", "first", "grupo", "banco", "home", "international", "applied", "texas"}
AD = re.compile(r"プレスリリース|\[광고\]|广告|\bbest\b.*\b(?:platforms?|exchanges?|wallets?|casinos?)\b|\bpresale\b|\bcasinos?\b|pdvsa|f[uú]tbol", re.I)
AGE = 18 * 3600


def names(lang):
    """사이트가 쓰는 회사 이름(names.js, i18n.js) → {티커: 이름}"""
    if lang not in ("ko", "ja", "zh"): return {}
    wd = json.loads(re.search(r"WD_NAMES=(\{.*\})", (JS / "names.js").read_text("utf-8"))[1])[lang]
    own = re.search(r"const %s_NAMES=\{(.*?)\};" % lang.upper(), (JS / "i18n.js").read_text("utf-8"), re.S)[1]
    return {**wd, **{a or b: n for a, b, n in re.findall(r"(?:'([^']+)'|(\w+)):'([^']*)'", own)}}


def companies(rows, lang):
    """[(이름 정규식, 티커, 오늘 변동%)] — 세계 100위와 그 나라 상위 60곳"""
    local, out = names(lang), []
    home = [r for r in rows if HOME[lang] and r["symbol"].endswith(HOME[lang])][:60]
    for r in {r["symbol"]: r for r in rows[:100] + home}.values():
        n = local.get(r["symbol"])
        ks = [k.strip() for k in re.split(r"[()]", n) if len(k.strip()) >= 2] if n else []
        en = next((w for w in re.findall(r"\w+", r["name"]) if w.lower() != "the"), "")
        if len(en) >= 4 and en.lower() not in GENERIC: ks.append(en)
        ks = [r"\b%s\b" % re.escape(k) if k.isascii() else re.escape(k) for k in ks]
        if ks: out.append((re.compile("|".join(ks), re.I), r["symbol"], abs(r.get("change_pct") or 0)))
    return out


def clean(t):
    """'제목 | 증권 | 신문사' 에서 제목만"""
    t = re.sub(r"\s+", " ", html.unescape(html.unescape(t))).strip()
    return max(re.split(r"\s+[|｜_-]\s+|[|｜_]", t), key=len).strip()


def parse(blob, en=False):
    """GDELT 파일 하나 → [(언어, 기사)]"""
    z = zipfile.ZipFile(io.BytesIO(blob))
    for l in z.read(z.namelist()[0]).decode("utf-8", "replace").split("\n"):
        f = l.split("\t")
        if len(f) < 27 or not f[4].startswith("https://"): continue
        lang = "en" if en else SRC.get((re.search(r"srclc:(\w+)", f[25]) or [0, 0])[1])
        t = re.search("<PAGE_TITLE>(.*?)</PAGE_TITLE>", f[26])
        if lang and t:
            yield lang, {"t": clean(t[1]), "u": f[4], "p": f[3], "at": calendar.timegm(time.strptime(f[1][:14], "%Y%m%d%H%M%S"))}


def pick(lang, items, comps, now, keys=KEY):
    """증시 말이 있고 회사가 많이 움직였고 여러 곳에서 다룬 새 기사일수록 위로. 회사마다 1개, 모두 3개"""
    key, seen, pool = re.compile(keys[lang], re.I), set(), []
    for a in items:
        if now - a["at"] > AGE or not 10 <= len(a["t"]) <= 160 or a["t"] in seen or AD.search(a["t"]): continue
        if lang == "zh" and TRAD.search(a["t"]): continue
        if not key.search(a["t"]): continue
        hit = max((c for c in comps if c[0].search(a["t"])), key=lambda c: c[2], default=None)
        seen.add(a["t"]); pool.append((a, hit))
    buzz = {}
    for _, h in pool:
        if h: buzz[h[1]] = buzz.get(h[1], 0) + 1
    score = lambda x: (2 + min(x[1][2], 10) / 2 + 2 * math.log2(buzz[x[1][1]]) if x[1] else 0) - (now - x[0]["at"]) / 3600 * .4
    out, used, sites = [], set(), set()
    for a, h in sorted(pool, key=score, reverse=True):
        s = h[1] if h else ""
        if s and s in used or a["p"] in sites and len(sites) < 3 and len({x["p"] for x, _ in pool}) > 2: continue
        used.add(s); sites.add(a["p"]); out.append({**{k: a[k] for k in ("t", "u", "p", "at")}, "s": s})
        if len(out) == 3: break
    return out


def fetch(prev, rows, cprev=None, crypto=(), now=None):
    """새 파일만 받고(평소 1시간 치, 처음엔 6시간 치) 지난번에 고른 것과 다시 겨뤄요 → ({언어: 증시 기사 3개}, {언어: 코인 기사 3개})"""
    now = now or time.time()
    t = dt.datetime.fromtimestamp(now, dt.timezone.utc).replace(second=0, microsecond=0)
    t -= dt.timedelta(minutes=t.minute % 15)
    n = 4 if all(len(prev.get(l) or []) == 3 for l in KEY) and cprev else 24
    def get(job):
        i, en = job
        u = GD + (t - dt.timedelta(minutes=15 * i)).strftime("%Y%m%d%H%M%S") + (".gkg.csv.zip" if en else ".translation.gkg.csv.zip")
        try: return list(parse(urllib.request.urlopen(u, timeout=40).read(), en))
        except Exception as e: print("뉴스 파일 건너뜀:", i, e); return []  # 막 나온 시각의 파일은 아직 없을 수 있어요
    items = {l: list(prev.get(l) or []) + list((cprev or {}).get(l) or []) for l in KEY}
    coins = [(re.compile(COINS[x["symbol"]], re.I), x["symbol"], abs(x.get("change_pct") or 0)) for x in crypto if x["symbol"] in COINS]
    with ThreadPoolExecutor(3) as ex:
        for part in ex.map(get, [(i, en) for i in range(n) for en in (False, True)]):
            for l, a in part: items[l].append(a)
    return ({l: pick(l, items[l], companies(rows, l), now) for l in KEY}, {l: pick(l, items[l], coins, now, CKEY) for l in KEY})


def fear():
    """코인 공포·탐욕 지수 31일 치 (alternative.me, 숫자 바로 옆에 출처를 적으면 상업적 사용 가능)"""
    d = json.load(urllib.request.urlopen(urllib.request.Request("https://api.alternative.me/fng/?limit=31", headers={"User-Agent": "Mozilla/5.0"}), timeout=20))["data"]
    return {"at": int(d[0]["timestamp"]), "v": [int(x["value"]) for x in reversed(d)]}  # 오래된 것 → 오늘


if __name__ == "__main__":  # data_all.json에 뉴스와 공포·탐욕 지수를 넣어요. 못 받은 건 지난번 것을 써요 (Yahoo와 상관없이 돌아요)
    from extra import load_prev
    data = json.load(open("data_all.json"))
    try: prev = load_prev()
    except (OSError, ValueError): prev = {}
    old, cold = prev.get("hot") or {}, prev.get("chot") or {}
    try: data["fng"] = fear()
    except Exception as e:
        print("공포·탐욕 지수 못 받음:", e)
        if prev.get("fng"): data["fng"] = prev["fng"]
    new, cnew = fetch(old, data["rows"], cold, data.get("crypto") or [])
    data["hot"] = {l: new[l] or old.get(l) or [] for l in KEY}
    data["chot"] = {l: cnew[l] or cold.get(l) or [] for l in KEY}
    json.dump(data, open("data_all.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print("hot", {k: len(v) for k, v in data["hot"].items()}, "coin", {k: len(v) for k, v in data["chot"].items()}, "fng", (data.get("fng") or {}).get("v", [None])[-1])
