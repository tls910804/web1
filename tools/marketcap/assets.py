# 코인 시가총액 순위(Yahoo 코인 스크리너, 시총 순 100개)와 큰 ETF 순자산 순위. get(url)은 crumb을 붙여 JSON을 돌려줘요
import urllib.parse

# 미국 상장 큰 ETF (순자산 기준 상위권). Yahoo엔 "순자산 큰 순" 목록이 없어서 직접 골랐어요
# shortcut: 목록이 고정이라 새로 커진 ETF는 빠질 수 있어요, 1년에 한 번쯤 순위표를 보고 고치기
ETFS = ("VOO,IVV,SPY,VTI,QQQ,VUG,VEA,IEFA,VTV,BND,AGG,GLD,IWF,IEMG,VGT,VXUS,IJH,VWO,VIG,IJR,SCHD,XLK,BNDX,VO,RSP,IWM,"
        "SPLG,ITOT,VB,EFA,TLT,IBIT,SCHX,QQQM,SMH,VYM,SGOV,IWD,MUB,XLF,VCIT,SCHG,IAU,VT,VGIT,BIL,XLV,JEPI,SCHF,IVW,"
        "VNQ,DIA,XLE,MBB,LQD,VTEB,IUSB,DGRO,SPYG,COWZ,USMV,FBTC,SLV,ARKK,SOXX,TQQQ,KWEB,EWJ,EWY,INDA").split(",")


def fetch_crypto(get):
    d = get("https://query1.finance.yahoo.com/v1/finance/screener/predefined/saved?scrIds=all_cryptocurrencies_us&count=100")
    try: q = d["finance"]["result"][0]["quotes"]
    except (TypeError, KeyError, IndexError): return None
    out = [{"symbol": x["symbol"], "name": (x.get("shortName") or x["symbol"]).removesuffix(" USD"), "cap_usd": x["marketCap"],
            "price": x.get("regularMarketPrice"), "change_pct": x.get("regularMarketChangePercent")}
           for x in q if x.get("marketCap")]
    return sorted(out, key=lambda x: -x["cap_usd"]) or None


def fetch_etf(get):
    out = []
    for i in range(0, len(ETFS), 50):
        d = get("https://query1.finance.yahoo.com/v7/finance/quote?symbols=" + urllib.parse.quote(",".join(ETFS[i:i + 50])))
        for x in (d or {}).get("quoteResponse", {}).get("result", []):
            if x.get("netAssets"):
                out.append({"symbol": x["symbol"], "name": x.get("longName") or x.get("shortName") or x["symbol"], "cap_usd": x["netAssets"],
                            "price": x.get("regularMarketPrice"), "change_pct": x.get("regularMarketChangePercent"),
                            "fee": x.get("netExpenseRatio"), "ytd": x.get("ytdReturn")})
    return sorted(out, key=lambda x: -x["cap_usd"]) or None
