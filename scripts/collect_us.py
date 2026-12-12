#!/usr/bin/env python3
"""미국 상장 종목 3축 보강 — 재무(SEC XBRL) · 밸류에이션(무료 시세) · 제품(10-K Item 1).

전제: data/company-data.js의 `usAll`(5,293종목: CIK·SIC·연간 매출/영업이익/순이익/자본/자산/EPS)이 이미 있다.
이 스크립트는 그 위에 다음을 더한다.

  재무  SEC XBRL frames (전 종목 일괄, companyfacts 개별 호출 없음)
        · Liabilities                        부채총계
        · NetCashProvidedByUsedInOperatingActivities  영업활동현금흐름
        · DepreciationDepletionAndAmortization        감가상각비(EBITDA 계산용)
        · CashAndCashEquivalentsAtCarryingValue       현금성자산
  밸류  Yahoo Finance spark (배치 시세) + dei:EntityCommonStockSharesOutstanding frames
        · 시가총액 = 주가 × 발행주식수, PER = 주가/EPS, PBR = 시총/자본,
          배당수익률 = DPS/주가, EV/EBITDA = (시총+부채-현금)/(영업이익+감가상각)
  제품  SEC 10-K 원문 Item 1 Business → 제품·서비스 문장 추출 (근거 URL 보존)

원칙: 원문에 없는 값은 만들지 않는다. 계산값은 `calc`로 표시하고 구성요소가 없으면 null.
사용:
  python3 scripts/collect_us.py --frames          # 재무 프레임만
  python3 scripts/collect_us.py --prices          # 시세·밸류에이션
  python3 scripts/collect_us.py --products --limit 300
  python3 scripts/collect_us.py --status
"""
import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import html as _html

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
CACHE = os.path.join(ROOT, '.cache', 'us')
DATA = os.path.join(ROOT, 'data', 'company-data.js')
OUT = os.path.join(ROOT, 'data', 'us-extra.json')
PRODUCTS = os.path.join(ROOT, 'data', 'companies-products-us.json')
UA = 'Pickle Research Agent research@pickle.local'
WORKERS = 3
NOW = time.strftime('%Y-%m-%d')
YEAR = int(NOW[:4])


def log(*a):
    print(*a, flush=True)


def http(url, ua=UA, timeout=120, tries=3):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': ua, 'Accept': 'application/json,text/html,*/*'})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            last = e
            if e.code == 404:
                raise
            time.sleep(2 + i * 3)
        except Exception as e:
            last = e
            time.sleep(2 + i * 3)
    raise last


def load_data():
    raw = open(DATA, encoding='utf-8').read()
    return json.loads(raw[raw.index('{'):raw.rindex(';')])


def load_json(path, default):
    if os.path.exists(path):
        try:
            return json.load(open(path, encoding='utf-8'))
        except Exception:
            pass
    return default


def save_json(path, obj):
    tmp = path + '.tmp'
    json.dump(obj, open(tmp, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    os.replace(tmp, path)


def frame(concept, unit, period, ns='us-gaap'):
    key = f'frame_{ns}_{concept}_{period}.json'
    path = os.path.join(CACHE, key)
    if os.path.exists(path):
        age = time.time() - os.path.getmtime(path)
        if age < 86400 * 2:
            return json.load(open(path, encoding='utf-8'))
    url = f'https://data.sec.gov/api/xbrl/frames/{ns}/{concept}/{urllib.parse.quote(unit)}/{period}.json'
    log('  · frame', concept, period)
    d = json.loads(http(url).decode('utf-8'))
    save_json(path, d)
    return d


def frame_map(d):
    out = {}
    for row in d.get('data', []):
        cik = row.get('cik')
        v = row.get('val')
        if cik is None or v is None:
            continue
        out[int(cik)] = v
    return out


def collect_frames(years):
    os.makedirs(CACHE, exist_ok=True)
    concepts = [
        ('Liabilities', 'USD', 'I'),
        ('NetCashProvidedByUsedInOperatingActivities', 'USD', 'D'),
        ('DepreciationDepletionAndAmortization', 'USD', 'D'),
        ('CashAndCashEquivalentsAtCarryingValue', 'USD', 'I'),
    ]
    out = {}
    for concept, unit, kind in concepts:
        for y in years:
            period = f'CY{y}Q4I' if kind == 'I' else f'CY{y}'
            try:
                d = frame(concept, unit, period)
            except Exception as e:
                log('   frame fail', concept, period, e)
                continue
            m = frame_map(d)
            for cik, v in m.items():
                slot = out.setdefault(cik, {}).setdefault(concept, {})
                slot[str(y)] = v
            time.sleep(0.12)
        # 최신 분기 잔액 (연말 결산이 아닌 회사 대응)
        period = f'CY{YEAR}Q{max(1, (int(NOW[5:7]) - 1) // 3)}I'
        try:
            d = frame(concept, unit, period)
            for cik, v in frame_map(d).items():
                out.setdefault(cik, {}).setdefault(concept, {})[period] = v
        except Exception:
            pass
    # 발행주식수 (dei)
    shares = {}
    for period in [f'CY{YEAR}Q{q}I' for q in (3, 2, 1)] + [f'CY{YEAR-1}Q4I']:
        try:
            d = frame('EntityCommonStockSharesOutstanding', 'shares', period, ns='dei')
        except Exception:
            continue
        for cik, v in frame_map(d).items():
            shares.setdefault(cik, v)
        if len(shares) > 3000:
            break
        time.sleep(0.15)
    return out, shares, years


def collect_prices(tickers):
    px = load_json(os.path.join(CACHE, 'prices.json'), {})
    todo = [t for t in tickers if t not in px and re.match(r'^[A-Z0-9\-\.]{1,7}$', t)]
    log(f'· prices: {len(tickers)} symbols, {len(todo)} to fetch')
    def fetch_chunk(chunk):
        url = ('https://query1.finance.yahoo.com/v8/finance/spark?symbols='
               + urllib.parse.quote(','.join(chunk)) + '&range=5d&interval=1d')
        try:
            d = json.loads(http(url, timeout=45, tries=1).decode('utf-8'))
            for sym, v in d.items():
                closes = [c for c in (v.get('close') or []) if c is not None]
                if closes:
                    px[sym.upper()] = closes[-1]
            for t in chunk:
                px.setdefault(t.upper(), None)
            return
        except Exception:
            if len(chunk) > 1:
                mid = len(chunk) // 2
                fetch_chunk(chunk[:mid])
                fetch_chunk(chunk[mid:])
            else:
                px[chunk[0].upper()] = None

    for i in range(0, len(todo), 40):
        fetch_chunk(todo[i:i + 40])
        save_json(os.path.join(CACHE, 'prices.json'), px)
        log(f'  {min(i+40, len(todo))}/{len(todo)}')
        time.sleep(0.8)
    return px


# --------------------------------------------------------------- 10-K products
ITEM1 = re.compile(r'Item\s*1[\.\s]*Business', re.I)
RISK = re.compile(r'Item\s*1A[\.\s]*Risk\s*Factors', re.I)
PROD_HINT = re.compile(r'\b(our|we)\b[^.]{0,80}\b(products?|services?|offer|provide|sell|manufactur)', re.I)
DROP = re.compile(r'^(the|our|we|these|such|all|other|any|its)\b', re.I)


def tenk_urls(cik, sub):
    rec = sub['filings']['recent']
    out = []
    for i, form in enumerate(rec['form']):
        if form not in ('10-K', '10-K/A'):
            continue
        acc = rec['accessionNumber'][i].replace('-', '')
        doc = rec['primaryDocument'][i]
        out.append((rec['filingDate'][i], f'https://www.sec.gov/Archives/edgar/data/{int(cik)}/{acc}/{doc}'))
        if len(out) >= 2:
            break
    return out


def clean_text(html):
    t = re.sub(r'<script.*?</script>|<style.*?</style>', ' ', html, flags=re.S | re.I)
    t = re.sub(r'<[^>]+>', ' ', t)
    t = _html.unescape(t)
    return re.sub(r'\s+', ' ', t)


def extract_products(text):
    """10-K Item 1의 제품·서비스 목록 문장에서 명사구만 보수적으로 추출.

    'our products include A, B and C' 처럼 명시적 목록 구조만 인정하고,
    동사구·수식절·일반명사는 버린다. 확신이 없으면 빈 배열(미확인).
    """
    BAD = re.compile(r'\b(that|which|are|is|were|was|subject|deemed|characterized|competitive|competition|'
                     r'brand|business|market|markets|industry|including|such|related|various|other|'
                     r'third-party|arrangements|global|standard|regulations?)\b', re.I)
    GENERIC = {'products', 'services', 'product', 'service', 'solutions', 'software', 'hardware'}
    prods = []
    for m in re.finditer(r'[^.]{0,200}\b(?:our|its|the company\'s)\s+(?:products?|services?|product offerings|product portfolio|portfolio of products)[^.]{0,80}\b(?:include|includes|consist of|consists of|comprise|comprises|are|offer|offers|sell|sells|provide|provides)\b[^.]{1,400}\.', text, re.I):
        s = m.group(0)
        body = re.split(r'\b(?:include|includes|consist of|consists of|comprise|comprises|offer|offers|sell|sells|provide|provides)\b', s, maxsplit=1, flags=re.I)
        if len(body) < 2:
            continue
        tail = body[1]
        tail = re.split(r'\.\s', tail)[0]
        parts = re.split(r',\s*|\s+and\s+|\s*;\s*', tail)
        for p in parts:
            p = re.sub(r'\s+', ' ', p).strip(' .;:()\"\'')
            p = re.sub(r'^(and|or|such as|including|including our|as well as)\s+', '', p, flags=re.I)
            if not (2 < len(p) <= 45) or len(p.split()) > 4:
                continue
            if not re.match(r'^[A-Za-z0-9(]', p):
                continue
            if p.lower() in GENERIC or BAD.search(p):
                continue
            if re.match(r'^(a|an|the|to|in|on|for|with|from)\s', p, re.I):
                continue
            if len(p.split()) >= 2 and re.match(r'^(to|in|on|for|with|from|of)\b', p.split()[1], re.I):
                continue
            if p not in prods:
                prods.append(p)
        if len(prods) >= 5:
            break
    if prods:
        return prods[:6]
    # 2차: "designs, manufactures and markets A, B and C" 형태
    for m in re.finditer(r'\b(?:designs|develops|manufactures|markets|offers|provides|sells)\b[^.]{0,20}\b([A-Za-z][^.]{3,300})\.', text[:12000]):
        tail = m.group(1)
        parts = re.split(r',\s*|\s+and\s+|\s*;\s*', tail)
        cand = []
        for p in parts:
            p = re.sub(r'\s+', ' ', p).strip(' .;:()"\'')
            p = re.sub(r'^(and|or|such as|including|including our|as well as|a variety of|various)\s+', '', p, flags=re.I)
            if not (2 < len(p) <= 45) or len(p.split()) > 4 or not re.match(r'^[A-Za-z0-9(]', p):
                continue
            if BAD.search(p) or p.lower() in GENERIC:
                continue
            cand.append(p)
        if len(cand) >= 2:
            return cand[:6]
    return []


def collect_products(rows, limit=0, offset=0):
    os.makedirs(CACHE, exist_ok=True)
    doc = load_json(PRODUCTS, {'asOf': NOW, 'source': 'SEC EDGAR 10-K Item 1 Business', 'companies': {}})
    comp = doc['companies']
    todo = [r for r in rows if r['ticker'] not in comp or comp[r['ticker']].get('status') == 'fetch_failed']
    todo = todo[offset:]
    if limit:
        todo = todo[:limit]
    log(f'· 10-K products: {len(todo)} companies to fetch')
    from concurrent.futures import ThreadPoolExecutor
    import threading
    lock = threading.Lock()
    counter = {'n': 0}

    def one(r):
        tic, cik = r['ticker'], r['cik']
        rec = {'ticker': tic, 'cik': cik, 'name': r.get('name'), 'status': 'not_found',
               'products': [], 'item1_url': '', 'filed': '', 'checkedAt': NOW}
        try:
            sub = json.loads(http(f'https://data.sec.gov/submissions/CIK{int(cik):010d}.json', timeout=60).decode('utf-8'))
            for filed, url in tenk_urls(cik, sub):
                try:
                    html = http(url, timeout=120).decode('utf-8', 'ignore')
                except Exception:
                    continue
                txt = clean_text(html)
                body, best = '', -1
                for m in list(ITEM1.finditer(txt))[:10]:
                    cand = txt[m.end():m.end() + 80000]
                    rm = RISK.search(cand)
                    if rm and rm.start() > 2000:
                        cand = cand[:rm.start()]
                    if len(cand) < 600:
                        continue
                    # 목차(Item 1·1A·2… 나열)는 사업 본문이 아니다: 감점
                    score = len(cand) - 2500 * cand[:3000].count('Item ')
                    if 'Risk Factors' in cand[:400]:
                        score -= 20000
                    if score > best:
                        best, body = score, cand
                if len(body) < 600:
                    continue
                prods = extract_products(body)
                rec.update({'status': 'confirmed' if prods else 'item1_no_product_list',
                            'products': [{'n': p, 'd': None, 'u': None, 's': None} for p in prods],
                            'item1_url': url, 'filed': filed,
                            'excerpt': body[:900]})
                break
        except Exception as e:
            rec['status'] = 'fetch_failed'
            rec['error'] = repr(e)[:160]
        with lock:
            comp[tic] = rec
            counter['n'] += 1
            if counter['n'] % 25 == 0:
                save_json(PRODUCTS, doc)
                log(f'  {counter["n"]}/{len(todo)} · {sum(1 for v in comp.values() if v.get("status")=="confirmed")} confirmed')
        time.sleep(0.35)
        return rec

    with ThreadPoolExecutor(max_workers=WORKERS) as ex:
        list(ex.map(one, todo))
    save_json(PRODUCTS, doc)
    done = [v for v in comp.values()]
    log(json.dumps({'total': len(done), 'confirmed': sum(1 for v in done if v['status'] == 'confirmed'),
                    'item1_no_product_list': sum(1 for v in done if v['status'] == 'item1_no_product_list'),
                    'not_found': sum(1 for v in done if v['status'] == 'not_found'),
                    'fetch_failed': sum(1 for v in done if v['status'] == 'fetch_failed')}, ensure_ascii=False))


# --------------------------------------------------------------- valuation
def build_valuation():
    data = load_data()
    us = data.get('usAll') or {}
    extra = load_json(OUT, {})
    px = load_json(os.path.join(CACHE, 'prices.json'), {})
    years = extra.get('years') or [YEAR - 3, YEAR - 2, YEAR - 1, YEAR]
    fr = extra.get('frames') or {}
    shares = extra.get('shares') or {}
    out, filled = {}, {'price': 0, 'cap': 0, 'per': 0, 'pbr': 0, 'ev': 0, 'div': 0}
    for tic, u in us.items():
        cik = u.get('cik')
        if cik is None:
            continue
        f = u.get('fin') or {}
        rev, op, net, eq, eps = f.get('revenue') or [], f.get('op') or [], f.get('net') or [], f.get('equity') or [], f.get('eps') or []
        e = fr.get(str(cik)) or {}
        liab = [ (e.get('Liabilities') or {}).get(str(y)) for y in years ]
        cashop = [ (e.get('NetCashProvidedByUsedInOperatingActivities') or {}).get(str(y)) for y in years ]
        da = [ (e.get('DepreciationDepletionAndAmortization') or {}).get(str(y)) for y in years ]
        cash = [ (e.get('CashAndCashEquivalentsAtCarryingValue') or {}).get(str(y)) for y in years ]
        price = px.get(tic) or px.get(str(tic).upper())
        sh = shares.get(str(cik)) or shares.get(cik)
        rec = {'price': price, 'shares': sh}
        if price and sh:
            cap = price * sh
            rec['marketCapUsd'] = cap
            filled['price'] += 1
            filled['cap'] += 1
            e_last = next((v for v in reversed(eps) if v), None)
            net_last = next((v for v in reversed(net) if v is not None), None)
            if e_last:
                rec['per'] = round(price / e_last, 2)
                rec['perBasis'] = 'price/EPS'
                filled['per'] += 1
            elif net_last and net_last > 0:
                rec['per'] = round(cap / net_last, 2)
                rec['perBasis'] = '시가총액/당기순이익(계산)'
                rec['epsCalc'] = round(net_last / sh, 2)
                filled['per'] += 1
            eq_last = next((v for v in reversed(eq) if v), None)
            if eq_last:
                rec['pbr'] = round(cap / eq_last, 2)
                filled['pbr'] += 1
            liab_last = next((v for v in reversed(liab) if v), None)
            cash_last = next((v for v in reversed(cash) if v), None)
            op_last = next((v for v in reversed(op) if v is not None), None)
            da_last = next((v for v in reversed(da) if v), None)
            if liab_last is not None and op_last and da_last:
                ev = cap + liab_last - (cash_last or 0)
                ebitda = (op_last + da_last)
                if ebitda > 0:
                    rec['evEbitda'] = round(ev / ebitda, 2)
                    filled['ev'] += 1
        out[tic] = rec
    extra['valuation'] = out
    save_json(OUT, extra)
    log('valuation', json.dumps(filled))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--frames', action='store_true')
    ap.add_argument('--prices', action='store_true')
    ap.add_argument('--products', action='store_true')
    ap.add_argument('--limit', type=int, default=0)
    ap.add_argument('--offset', type=int, default=0)
    ap.add_argument('--status', action='store_true')
    args = ap.parse_args()
    os.makedirs(CACHE, exist_ok=True)
    if args.status:
        doc = load_json(PRODUCTS, {'companies': {}})
        vals = list((doc.get('companies') or {}).values())
        log(json.dumps({'products_records': len(vals),
                        'confirmed': sum(1 for v in vals if v.get('status') == 'confirmed'),
                        'no_list': sum(1 for v in vals if v.get('status') == 'item1_no_product_list'),
                        'not_found': sum(1 for v in vals if v.get('status') == 'not_found'),
                        'failed': sum(1 for v in vals if v.get('status') == 'fetch_failed')}, ensure_ascii=False))
        return
    data = load_data()
    us = data.get('usAll') or {}
    extra = load_json(OUT, {})
    if args.frames:
        years = [YEAR - 3, YEAR - 2, YEAR - 1, YEAR]
        fr, shares, years = collect_frames(years)
        extra['frames'] = {str(k): v for k, v in fr.items()}
        extra['shares'] = {str(k): v for k, v in shares.items()}
        extra['years'] = years
        extra['framesAsOf'] = NOW
        save_json(OUT, extra)
        log(f'· frames: {len(fr)} filers with supplemental items, {len(shares)} share counts')
    if args.prices:
        px = collect_prices(sorted(us.keys()))
        build_valuation()
    if args.products:
        uni = load_json(os.path.join(ROOT, 'data', 'us-universe.json'), {}).get('companies') or {}
        rows = []
        for t, u in us.items():
            if not u.get('cik'):
                continue
            idx = (uni.get(t) or {}).get('indices') or []
            pri = 0 if ('dow' in idx or 'sp500' in idx) else (1 if 'nasdaq' in idx else 2)
            rows.append({'ticker': t, 'cik': u.get('cik'), 'name': u.get('name'), 'pri': pri, 'indices': idx})
        rows.sort(key=lambda r: (r['pri'], r['ticker']))
        log('· priority counts:', {p: sum(1 for r in rows if r['pri'] == p) for p in (0, 1, 2)})
        collect_products(rows, args.limit, args.offset)


if __name__ == '__main__':
    main()
