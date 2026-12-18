import hashlib, json, os, sys, time, urllib.parse, urllib.request, urllib.error

API = "https://en.wiktionary.org/w/api.php"
UA = "fluidapp-eval-research/1.0 (Tamil verb table answer key; research use)"
CACHE = os.path.join(os.path.dirname(__file__), "..", ".cache")
_last = [0.0]


def get(params, cache=True):
    q = urllib.parse.urlencode(sorted(params.items()))
    key = hashlib.sha1(q.encode()).hexdigest()
    path = os.path.join(CACHE, key + ".json")
    if cache and os.path.exists(path):
        with open(path) as f:
            return json.load(f)
    delay = 5
    for _ in range(6):
        wait = 1.05 - (time.time() - _last[0])
        if wait > 0:
            time.sleep(wait)
        _last[0] = time.time()
        req = urllib.request.Request(API + "?" + q, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                data = json.load(r)
            break
        except urllib.error.HTTPError as e:
            if e.code in (429, 503):
                time.sleep(delay)
                delay *= 2
                continue
            raise
    else:
        raise RuntimeError("gave up after repeated 429/503: " + q)
    if cache:
        os.makedirs(CACHE, exist_ok=True)
        with open(path, "w") as f:
            json.dump(data, f)
    return data
