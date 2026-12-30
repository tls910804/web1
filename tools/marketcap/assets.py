# 코인 시가총액 순위(Yahoo 코인 스크리너, 시총 순 250개에서 겹치는 것 빼기)와 큰 ETF 순자산 순위. get(url)은 crumb을 붙여 JSON을 돌려줘요
import re, urllib.parse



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


# ETF 갈래: 받아 오는 곳에 갈래가 없어서 영어 이름으로 나눠요. 위에서부터 먼저 맞는 것 하나 (None은 "전체"에서만 보여요)
# shortcut: 이름만 보고 나눠서 몇 개는 틀릴 수 있어요, 눈에 띄면 낱말을 더하기
KIND = [(k, re.compile(x, re.I)) for k, x in (
    ("lv", r"\b[23]x\b|\bultra(pro)? (?!short|dividend)|leverag|\bleve?$|inverse|\bbull\b|\bbear\b|레버리지|인버스"),
    ("gd", r"\bgold\b(?!man)|silver|precious metal|bitcoin|ethereum|\bether\b|solana|crypto|commodit|platinum|palladium|copper|\boil fund|natural gas fund|골드|금현물|은선물|원유"),
    (None, r"allocation|collateral|month box|all weather|endowment|target retirement|\bTDF|\bTRF"),
    ("bd", r"bond|treasur|t-bill|fixed income|municipal|\bmuni|aggregate|mortgage|\bmbs\b|corporate|high yield(?! (dividend|equity))|\bloan|\bclo\b|credit|\btips\b|inflation|ultra[- ]?short"
           r"|short[- ](term|duration|maturity)|duration|floating|\bdebt|securitized|core plus|preferred|money market|govt|government|investment grade|\bcd\b|\bkofr|\bsofr|\bktb|\bmmf|30y|10y|채권|국채|국고채|미국채|금리|자금"),
    ("dv", r"dividend|premium income|covered call|buywrite|equity income|high income|option income|aristocrat|income etf|yield|배당|커버드콜"),
    ("wd", r"international|\bintl|global|world|emerging|eafe|ex[- ]?u\.?s|developed|euro|japan|china|india|korea|brazil|taiwan|mexico|canada|germany|asia|pacific|kingdom|australia|switzerland"
           r"|vietnam|saudi|israel|latin|hong kong|acwi|france|spain|italy|turkey|argentina|poland|indonesia|singapore|africa|greece|\bcsi\b|차이나|글로벌|일본|인도|베트남|유럽|테슬라"),
    ("th", r"tech\b|technolog|semicon|\bhbm|software|cyber|cloud|\bA\.?I\b|artificial|robot|humanoid|financ|bank|insurance|securities\b|health|biotech|\bbio|pharma|medical|genomic|energy|\boil\b|\bmlp|utilit"
           r"|real estate|\breit|consumer|staples|discretionary|(?<!jones )industrial|materials|communication|internet|media|infrastructure|aerospace|defense|solar|nuclear|uranium|\bwater\b|innovation|batter|secbtry"
           r"|electric|autonomous|transport|airline|\bhome|construction|retail|space\b|blockchain|miners|mining|\bmetals|gaming|quantum|\bgrid\b|disrupt|broker|natural resources|ship|auto\b|\bcar\b|cosmetic|\bIT$|power (equip|grid|core)|single stock|samsung|hynix|group|반도체|2차전지|자동차|바이오|헬스|조선|방산|원자력|은행|증권주|건설|로봇|화장품|부동산|리츠|삼성|테크|지주|경기방어|cell active"),
)]
NAME_FIX = {"232080.KS": "TIGER 코스닥150"}  # 받아 온 정식 이름이 다른 상품 것이에요
OVERSEAS = re.compile(r"\bU\.?S\b|\bUSA\b|S&P ?500|nasdaq|phlx|dow jones|tesla|nvidia|palantir|nikkei|topix|hang seng|stoxx|google|micron|미국|나스닥", re.I)

# 한국 ETF가 투자하는 나라. 위에서부터 먼저 맞는 것: "China Global Leaders"는 중국, "미국채 엔화노출"은 미국
LAND = [(k, re.compile(x, re.I)) for k, x in (
    ("cn", r"(?<!ex-)\bchina|\bcsi ?\d|(?<!제외)차이나|중국|항셍|hang ?seng|hong kong|홍콩|\bbyd\b"),
    ("in", r"\bindia|인도(?!네)|인디아|nifty"),
    ("eu", r"europe|\beuro\b|stoxx|유럽|유로|독일|\bdax\b"),
    ("ot", r"taiwan|대만|tsmc|vietnam|베트남|indonesia|인도네|philippin|필리핀|mexico|멕시코|brazil|브라질|russia|러시아|singapore|싱가포르|australia|호주|canada|캐나다|saudi|사우디|israel|이스라엘"),
    ("gl", r"(?<!k-)global(?! x\b)|(?<!코스닥)글로벌|world|월드|선진국|eafe|emerging|이머징|신흥|\basia\b|아시아|latin|라틴"),
    ("us", OVERSEAS.pattern.replace("|nikkei|topix|hang seng|stoxx", "") + r"|\busd\b|us500|tech 100|apple|microsoft|broadcom|eli lilly|berkshire|spacex|테슬라|엔비디아|구글|애플|팔란티어|다우존스"),
    ("jp", r"japan|nikkei|topix|일본|니케이(?!션)|닛케이"),
)]


def land(name):
    return next((k for k, x in LAND if x.search(name)), None)


def kind(name, kr=False):
    """갈래. 한국 ETF는 해외에 투자하는 것이 wd, 나머지 주식이 st"""
    n = re.sub(r"^Global X |Dimensional World|Power Buffer", "", name)
    if kr: n = re.sub(r"\bkorea\b|\bk-", "", re.sub(r"\b(samsung|mirae asset|hanwha) (?=kodex|tiger|plus)", "", n, flags=re.I), flags=re.I)
    for k, x in KIND:
        if kr and k == "wd" and OVERSEAS.search(n): return "wd"
        if x.search(n): return k
    return "st"


def kr_name(long, short):
    """한국 ETF 이름: 긴 정식 이름에서 회사 이름과 '증권상장지수투자신탁…'을 빼요. 상표가 바뀐 것(KOSEF→KIWOOM)은 짧은 이름을 따라요"""
    brand = re.match(r"[A-Za-z0-9]+?(?=\s|\d{2,}|$)", short)
    brand = brand.group() if brand else short
    if re.search("[가-힣]{2}", long):
        body = re.split(r"\s*(?:증권)?\s*상장지수", long)[0]
        m = re.search(r"KODEX|TIGER|KSTAR|KBSTAR|RISE|KOSEF|KIWOOM|아리랑|ARIRANG|PLUS|KINDEX|ACE|SOL|HANARO|TIMEFOLIO|TIME|FOCUS|마이티|파워|에셋플러스|히어로즈|WOORI|WON|1Q|KTOP|KoAct|UNICORN", body, re.I)
        n = m and body[m.end():].strip()
        if n:
            for en, ko in (("lev", "레버리지"), ("inverse", "인버스")):  # 정식 이름에서 빠져 오는 일이 있는데, 위험이 다른 상품이라 꼭 적어요
                if re.search(r"\b" + en, short, re.I) and ko not in n: n += " " + ko
            return f"{brand} {n}"
    if len(short) < 31: return short
    n = long.split(" - ")[-1]  # 짧은 이름은 31자에서 잘려요
    m = list(re.finditer(r"\b" + brand + r"\b", n, re.I))
    n = n[m[-1].end():].strip() if m else n
    return f"{brand} " + re.sub(r"(\s+(etf|fund))+$|\s+(etf )?securities listed.*$", "", n, flags=re.I)


def screen(get, region, sort, order, pages):
    out = []
    for i in range(pages):
        d = get("https://query1.finance.yahoo.com/v1/finance/screener?lang=" + ("ko-KR&region=KR" if region == "kr" else "en-US&region=US"),
                {"size": 250, "offset": i * 250, "sortField": sort, "sortType": order, "quoteType": "ETF",
                 "query": {"operator": "AND", "operands": [{"operator": "EQ", "operands": ["region", region]}]}, "userId": "", "userIdType": "guid"})
        try: q = d["finance"]["result"][0]["quotes"]
        except (TypeError, KeyError, IndexError): return []  # 한 쪽이라도 못 받으면 순위가 틀려서 지난번 것을 써요
        out += q
        if len(q) < 250: break
    return out


def fetch_etf(get):
    """미국 상장 ETF: 순자산 큰 순 1,000개"""
    out = {}
    for x in screen(get, "us", "fundnetassets", "DESC", 4):
        n = x.get("longName") or x.get("shortName") or x["symbol"]
        if x.get("netAssets") and x.get("regularMarketPrice"):
            out[x["symbol"]] = {"symbol": x["symbol"], "name": n, "cap_usd": x["netAssets"], "price": x["regularMarketPrice"],
                                "change_pct": x.get("regularMarketChangePercent"), "fee": x.get("netExpenseRatio"), "g": kind(n)}
    return sorted(out.values(), key=lambda x: -x["cap_usd"]) or None


def fetch_etk(get):
    """한국 상장 ETF: 순자산은 안 줘서, 석 달 하루 평균 거래대금(거래량 × 가격) 큰 순 1,000개. c = 투자하는 나라(한국이면 없음)"""
    out = {}
    for x in screen(get, "kr", "ticker", "ASC", 12):
        s, p, v = x.get("shortName") or x["symbol"], x.get("regularMarketPrice"), x.get("averageDailyVolume3Month")
        n = NAME_FIX.get(x["symbol"]) or kr_name(x.get("longName") or s, s)
        if p and v: out[x["symbol"]] = {"symbol": x["symbol"], "name": n, "vol": round(p * v), "price": p, "currency": "KRW",
                                        "change_pct": x.get("regularMarketChangePercent"), "g": kind(s + " " + n, True)}
        else: continue
        o = out[x["symbol"]]
        c = land(s + " " + n) if o["g"] != "gd" else None  # 금·원유는 나라가 아니에요
        if c: o["c"] = c
        elif o["g"] == "wd": o["g"] = "st"  # MSCI KOREA, 한류
    return sorted(out.values(), key=lambda x: -x["vol"])[:1000] or None
