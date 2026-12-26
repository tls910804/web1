import json, time, urllib.error
def load(op, req, timeout, wait=3):
    """대답이 늦거나 Yahoo 쪽 고장(5xx)일 때만 한 번 더 물어봐요. 막힌 것(429)이나 잘못 물어본 것(4xx)은 바로 멈춰요"""
    try: return json.load(op.open(req, timeout=timeout))
    except OSError as e:  # TimeoutError, URLError, HTTPError 모두 OSError
        if isinstance(e, urllib.error.HTTPError) and e.code < 500: raise
        print("다시 물어봄:", e)
    time.sleep(wait)
    return json.load(op.open(req, timeout=timeout))
