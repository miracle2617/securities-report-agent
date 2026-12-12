#!/usr/bin/env python3
"""Build data/company-data.js — the real-data brain of the app.

Sources (all public, no paid key):
  US  SEC EDGAR
      · company_tickers_exchange.json      ticker ↔ CIK ↔ exchange
      · api/xbrl/frames (us-gaap)          annual + latest-quarter XBRL values for ALL filers
      · DERA financial statement data set  company → SIC code (all filers, latest quarter)
      · submissions/CIK*.json              SIC + business description for curated names
      · 10-K primary document              "Item 1. Business" text for curated names
  KR  Naver Finance mobile API (m.stock.naver.com / api.stock.naver.com)
      · integration                        기업개요, 동일업종, 컨센서스, 증권사 리포트
      · finance/annual, finance/quarterly  손익·재무 (2022~최근 분기)
  JP  Naver Finance world API (same shape, .T codes) — used for peer companies

Curated product / segment / peer mapping lives in data/company-seed.json and is
merged over the fetched numbers.  Nothing is synthesised: a value that is not in
a source stays null and is rendered as "—" / "미확인" by the app.

Usage:
    python3 scripts/build_company_data.py            # full rebuild
    python3 scripts/build_company_data.py --kr-only  # skip SEC frames (fast)
    DART_KEY=xxxx python3 scripts/build_company_data.py --dart  # add DART figures
"""
import json, os, re, sys, time, gzip, zipfile, io, datetime, urllib.request, urllib.error

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
CACHE = os.path.join(ROOT, '.cache', 'build')
os.makedirs(CACHE, exist_ok=True)
SEC_UA = 'Pickle Research Agent research@pickle.local'
NAVER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36'
NOW = datetime.datetime.now(datetime.timezone.utc)
TODAY = NOW.strftime('%Y-%m-%d')

def log(*a):
    print(*a, flush=True)

def cached(name, fn, max_age_h=24 * 7):
    path = os.path.join(CACHE, name)
    if os.path.exists(path):
        age = time.time() - os.path.getmtime(path)
        if age < max_age_h * 3600:
            with open(path, 'rb') as f:
                return f.read()
    data = fn()
    with open(path, 'wb') as f:
        f.write(data)
    return data

def http(url, ua=SEC_UA, accept=None, timeout=90, tries=3):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': ua, 'Accept-Encoding': 'gzip, deflate',
                                                       'Accept': accept or '*/*'})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                raw = r.read()
            if raw[:2] == b'\x1f\x8b':
                raw = gzip.decompress(raw)
            return raw
        except Exception as e:
            if i == tries - 1:
                raise
            time.sleep(1.5 * (i + 1))

def get_json(url, ua=SEC_UA, timeout=90):
    key = re.sub(r'[^A-Za-z0-9_.-]+', '_', url)[-160:] + '.json'
    for attempt in range(4):
        try:
            raw = cached(key, lambda: http(url, ua=ua, timeout=timeout, accept='application/json'))
            return json.loads(raw.decode('utf-8'))
        except urllib.error.HTTPError as e:
            if e.code in (409, 429, 503) and attempt < 3:
                time.sleep(2 + attempt * 3)
                continue
            raise

# ----------------------------------------------------------------- SEC index
def sec_tickers():
    d = get_json('https://www.sec.gov/files/company_tickers_exchange.json')
    fields = d['fields']  # ['cik','name','ticker','exchange']
    out = {}
    for row in d['data']:
        cik, name, tic, exch = row
        if not tic:
            continue
        out[str(tic).upper()] = {'cik': int(cik), 'name': name, 'exchange': exch or ''}
    return out

# ----------------------------------------------------------------- DERA SIC
def dera_sic():
    """cik -> (sic, name) from the most recent DERA financial statement data set."""
    for q in ['2026q3', '2026q2', '2026q1', '2025q4', '2025q3']:
        try:
            url = f'https://www.sec.gov/files/dera/data/financial-statement-data-sets/{q}.zip'
            path = os.path.join(CACHE, f'fds_{q}.zip')
            if not os.path.exists(path):
                log('  · downloading DERA', q)
                raw = http(url, timeout=600)
                with open(path, 'wb') as f:
                    f.write(raw)
            z = zipfile.ZipFile(path)
            txt = z.read('sub.txt').decode('utf-8', 'ignore')
            lines = txt.split('\n')
            head = lines[0].split('\t')
            ix = {k: i for i, k in enumerate(head)}
            out = {}
            for ln in lines[1:]:
                cols = ln.split('\t')
                if len(cols) < len(head) - 2:
                    continue
                try:
                    cik = int(cols[ix['cik']])
                    sic = cols[ix['sic']].strip()
                except Exception:
                    continue
                if not sic or not sic.isdigit():
                    continue
                prev = out.get(cik)
                # keep the row with the latest period for each filer
                if prev is None or cols[ix['period']] > prev[1]:
                    out[cik] = (sic, cols[ix['period']], cols[ix['name']])
            log(f'  · DERA {q}: {len(out)} filers with SIC')
            return out, q
        except Exception as e:
            log('  · DERA', q, 'failed:', e)
    return {}, ''

# ----------------------------------------------------------------- SEC frames
CONCEPTS = [
    ('rev1', 'Revenues', 'USD', True),
    ('rev2', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'USD', True),
    ('rev3', 'RevenueFromContractWithCustomerIncludingAssessedTax', 'USD', True),
    ('op', 'OperatingIncomeLoss', 'USD', True),
    ('net', 'NetIncomeLoss', 'USD', True),
    ('eps', 'EarningsPerShareDiluted', 'USD/shares', True),
    ('eq', 'StockholdersEquity', 'USD', False),
    ('assets', 'Assets', 'USD', False),
]

def frame(concept, unit, ccp):
    url = f'https://data.sec.gov/api/xbrl/frames/us-gaap/{concept}/{urllib.parse.quote(unit)}/{ccp}.json'
    try:
        d = get_json(url)
    except Exception as e:
        return {}
    out = {}
    for row in d.get('data', []):
        try:
            cik = int(row['cik'])
            val = row.get('val')
        except Exception:
            continue
        if val is None:
            continue
        out[cik] = val
    return out

def us_financials(tickers):
    year = NOW.year
    years = [year - 3, year - 2, year - 1, year]
    annual = {}
    for y in years:
        for key, concept, unit, dur in CONCEPTS:
            vals = frame(concept, unit, f'CY{y}')
            for cik, v in vals.items():
                slot = annual.setdefault(cik, {}).setdefault(key, {})
                slot[str(y)] = v
            time.sleep(0.15)
        # instant concepts need the I suffix (balance-sheet date)
        for key, concept in [('eq', 'StockholdersEquity'), ('assets', 'Assets')]:
            vals = frame(concept, 'USD', f'CY{y}Q4I') or frame(concept, 'USD', f'CY{y}Q3I')
            for cik, v in vals.items():
                annual.setdefault(cik, {}).setdefault(key, {})[str(y)] = v
            time.sleep(0.15)
    # latest quarters
    quarters = []
    for y in [year - 1, year]:
        for q in [1, 2, 3]:
            tag = f'CY{y}Q{q}'
            if tag > f'CY{year}Q{max(1, (NOW.month - 1) // 3)}':
                continue
            quarters.append(tag)
    qdata = {}
    for tag in quarters:
        got = {}
        for key, concept in [('rev', ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax']),
                             ('op', ['OperatingIncomeLoss']), ('net', ['NetIncomeLoss'])]:
            for concept in concept:
                vals = frame(concept, 'USD', tag)
                if vals:
                    got[key] = vals
                    break
            time.sleep(0.1)
        qdata[tag] = got
    return years, annual, quarters, qdata

def sec_submissions(cik, ticker):
    url = f'https://data.sec.gov/submissions/CIK{int(cik):010d}.json'
    try:
        return get_json(url)
    except Exception as e:
        log('  · submissions fail', ticker, e)
        return None

def tenk_business(sub):
    """Return (text, url, filed) of Item 1 Business from the latest 10-K."""
    try:
        rec = sub['filings']['recent']
        for i, form in enumerate(rec['form']):
            if form != '10-K':
                continue
            acc = rec['accessionNumber'][i].replace('-', '')
            doc = rec['primaryDocument'][i]
            filed = rec['filingDate'][i]
            cik = int(sub['cik'])
            url = f'https://www.sec.gov/Archives/edgar/data/{cik}/{acc}/{doc}'
            raw = http(url, timeout=120)
            html = raw.decode('utf-8', 'ignore')
            txt = re.sub(r'<[^>]+>', ' ', html)
            txt = re.sub(r'&#\d+;|&[a-z]+;', ' ', txt)
            txt = re.sub(r'\s+', ' ', txt)
            i1 = re.search(r'Item\s*1\.?\s*Business', txt, re.I)
            if not i1:
                continue
            body = txt[i1.end(): i1.end() + 9000]
            m = re.search(r'Item\s*1A\.?\s*Risk Factors', body, re.I)
            if m:
                body = body[:m.start()]
            body = body.strip()
            if len(body) < 200:
                continue
            return body[:4200], url, filed
    except KeyError:
        return '', '', ''
    return '', '', ''

# ----------------------------------------------------------------- Naver
def naver_kr(code, endpoint):
    url = f'https://m.stock.naver.com/api/stock/{code}/{endpoint}'
    try:
        return get_json(url, ua=NAVER_UA, timeout=40)
    except Exception as e:
        log('  · naver kr fail', code, endpoint, e)
        return None

def naver_world(code, endpoint):
    url = f'https://api.stock.naver.com/stock/{code}/{endpoint}'
    try:
        return get_json(url, ua=NAVER_UA, timeout=20)
    except Exception as e:
        log('  · naver world fail', code, endpoint, e)
        return None

def num(v):
    if v is None:
        return None
    if isinstance(v, (int, float)):
        return float(v)
    s = str(v).replace(',', '').replace('%', '').replace('배', '').strip()
    if s in ('', '-', '—', 'N/A'):
        return None
    try:
        return float(s)
    except Exception:
        return None

def parse_kr_finance(fin):
    """finance/annual (domestic shape) -> {years, cols, revenue, op, net, opm, roe, debt, eps, per, pbr, bps, consensus}"""
    if not fin:
        return None
    info = fin.get('financeInfo') or fin
    titles = info.get('trTitleList') or []
    if not titles:
        return None
    cols, flags = [], []
    for t in titles:
        cols.append(t.get('title'))
        flags.append(t.get('isConsensus') == 'Y')
    rows = {r['title']: r['columns'] for r in (info.get('rowList') or [])}
    def series(title, key='value'):
        if title not in rows:
            return [None] * len(cols)
        return [num((rows[title].get(t['key']) or {}).get(key)) for t in titles]
    out = {
        'cols': cols, 'consensusCols': flags,
        'revenue': series('매출액'), 'op': series('영업이익'), 'net': series('당기순이익'),
        'opm': series('영업이익률'), 'npm': series('순이익률'), 'roe': series('ROE'),
        'debt': series('부채비율'), 'eps': series('EPS'), 'per': series('PER'),
        'pbr': series('PBR'), 'bps': series('BPS'), 'ebitda': series('EBITDA'),
        'unit': '억원'
    }
    return out

def parse_quarter(fin):
    if not fin:
        return None
    info = fin.get('financeInfo') or fin
    titles = info.get('trTitleList') or []
    if not titles:
        return None
    cols = [t.get('title') for t in titles]
    flags = [isinstance(t.get('isConsensus'), str) and 'Y' in str(t.get('isConsensus')) for t in titles]
    rows = {r['title']: r['columns'] for r in (info.get('rowList') or [])}
    def series(title):
        if title not in rows:
            return [None] * len(cols)
        return [num((rows[title].get(t['key']) or {}).get('value')) for t in titles]
    return {'cols': cols, 'cns': flags, 'revenue': series('매출액'), 'op': series('영업이익'),
            'net': series('당기순이익'), 'opm': series('영업이익률')}

def parse_world_finance(fin):
    """world finance/annual -> rows: 매출액, PER, PBR, EBITDA, EBIT, 당기순이익, 배당수익률, ROA"""
    if not fin or 'trTitleList' not in fin:
        return None
    titles = fin['trTitleList']
    cols = [t.get('title') for t in titles]
    flags = [t.get('isConsensus') == 'Y' for t in titles]
    rows = {r['title']: r['columns'] for r in (fin.get('rowList') or [])}
    def series(title):
        if title not in rows:
            return [None] * len(cols)
        return [num((rows[title].get(t['key']) or {}).get('value')) for t in titles]
    return {'cols': cols, 'consensusCols': flags, 'revenue': series('매출액'),
            'op': series('EBIT'), 'net': series('당기순이익'), 'per': series('PER'),
            'pbr': series('PBR'), 'ebitda': series('EBITDA'), 'roa': series('ROA'),
            'div': series('배당수익률'), 'unit': fin.get('unit') or ''}

def kr_entry(code):
    integ = naver_kr(code, 'integration') or {}
    basic = naver_kr(code, 'basic') or {}
    fin = naver_kr(code, 'finance/annual')
    q = naver_kr(code, 'finance/quarter')
    infos = {i.get('code'): i.get('value') for i in (integ.get('totalInfos') or [])}
    e = {
        'market': 'KOSPI' if str(basic.get('stockExchangeName', '')).upper().startswith('KOSPI') else (basic.get('stockExchangeName') or ''),
        'currency': 'KRW', 'country': 'KR',
        'name': integ.get('stockName') or basic.get('stockName') or code,
        'description': (integ.get('description') or '').strip(),
        'price': num(basic.get('closePrice')) or num(infos.get('lastClosePrice')),
        'marketCap': infos.get('marketValue') or '',
        'per': num(infos.get('per')), 'eps': num(infos.get('eps')),
        'cnsPer': num(infos.get('cnsPer')), 'cnsEps': num(infos.get('cnsEps')),
        'pbr': num(infos.get('pbr')), 'bps': num(infos.get('bps')),
        'divYield': num(infos.get('dividendYieldRatio')), 'dps': num(infos.get('dividend')),
        'high52': num(infos.get('highPriceOf52Weeks')), 'low52': num(infos.get('lowPriceOf52Weeks')),
        'foreignRate': infos.get('foreignRate') or '',
        'consensus': integ.get('consensusInfo') or {},
        'industryCode': integ.get('industryCode') or '',
        'industryPeers': [p.get('itemCode') for p in (integ.get('industryCompareInfo') or []) if p.get('itemCode')],
        'reports': [{'title': r.get('tit'), 'broker': r.get('bnm'), 'date': r.get('wdt')} for r in (integ.get('researches') or [])],
        'fin': canon_fin(parse_kr_finance(fin), 'KRW'),
        'quarterly': parse_quarter(q),
        'sources': [f'네이버금융 기업분석({code})', 'https://m.stock.naver.com/api/stock/%s/integration' % code],
        'asOf': (basic.get('localTradedAt') or '')[:10],
    }
    return e

def world_entry(code):
    integ = naver_world(code, 'integration') or {}
    basic = naver_world(code, 'basic') or {}
    fin = naver_world(code, 'finance/annual')
    summ = integ.get('summaries') or {}
    ex = basic.get('stockExchangeType') or {}
    cur = (basic.get('currencyType') or {}).get('code') or 'USD'
    e = {
        'market': ex.get('name') or basic.get('stockExchangeName') or '',
        'currency': cur, 'country': ex.get('nationType') or '',
        'name': basic.get('stockName') or summ.get('representativeName') or code,
        'nameEn': basic.get('stockNameEng') or '',
        'description': (integ.get('corporateOverview') or '').strip(),
        'price': num(basic.get('closePrice')),
        'shares': num(basic.get('countOfListedStock')),
        'marketValueLocal': num(basic.get('marketValueFullRaw')),
        'marketValueKrw': num(basic.get('marketValueKrwRaw')),
        'consensus': integ.get('consensusInfo') or {},
        'industryPeers': [p.get('reutersCode') for p in ((integ.get('industryCompareInfo') or {}).get('globalStocks') or [])],
        'fin': canon_fin(parse_world_finance(fin), cur),
        'sources': [f'네이버금융 해외기업({code})', f'https://api.stock.naver.com/stock/{code}/integration'],
        'asOf': (basic.get('localTradedAt') or '')[:10],
    }
    return e

def canon_fin(f, ccy):
    """One financial schema for both markets. All values may be None (미확인)."""
    if not f:
        return None
    cols_raw = f.get('cols') or []
    years, cns = [], []
    for i, c in enumerate(cols_raw):
        flag = bool((f.get('consensusCols') or [None] * len(cols_raw))[i])
        y = str(c)[:4]
        years.append(y + ('E' if flag else ''))
        cns.append(flag)
    n = len(years)
    def arr(key):
        v = f.get(key) or []
        return (list(v) + [None] * n)[:n]
    rev, op, net = arr('revenue'), arr('op'), arr('net')
    opm = arr('opm')
    if all(x is None for x in opm):
        opm = [round(op[i] / rev[i] * 100, 2) if (op[i] is not None and rev[i]) else None for i in range(n)]
    out = {
        'cols': years, 'consensus': cns, 'unit': '억원' if ccy == 'KRW' else ccy + ' 백만',
        'revenue': rev, 'op': op, 'net': net, 'opm': opm,
        'eps': arr('eps'), 'roe': arr('roe'), 'debt': arr('debt'),
        'per': arr('per'), 'pbr': arr('pbr'), 'bps': arr('bps'), 'ebitda': arr('ebitda'),
        'npm': arr('npm'), 'roa': arr('roa'), 'div': arr('div'),
        'source': '네이버금융 집계(FnGuide) · 분기 공시 반영',
    }
    return out

def kr_index():
    """All KOSPI/KOSDAQ listed names → code (for resolving any Korean company name)."""
    out = {}
    for market in ['KOSPI', 'KOSDAQ']:
        page = 1
        while page <= 40:
            d = get_json(f'https://m.stock.naver.com/api/stocks/marketValue/{market}?page={page}&pageSize=100',
                         ua=NAVER_UA, timeout=40)
            rows = (d or {}).get('stocks') or []
            if not rows:
                break
            for r in rows:
                code = r.get('itemCode')
                if code:
                    out[code] = {'name': r.get('stockName'), 'market': market,
                                 'price': num(r.get('closePrice'))}
            total = (d or {}).get('totalCount') or 0
            if page * 100 >= total:
                break
            page += 1
    return out

# ----------------------------------------------------------------- merge
def build(us_only=False, kr_only=False):
    seed_path = os.path.join(ROOT, 'data', 'company-seed.json')
    seed = {}
    if os.path.exists(seed_path):
        seed = json.load(open(seed_path, encoding='utf-8'))
    kr_seed = seed.get('kr', {})
    world_seed = seed.get('world', {})

    out = {'meta': {}, 'companies': {}, 'usAll': {}, 'sicNames': seed.get('sicNames', {}), 'krIndex': {}}
    existing_path = os.path.join(ROOT, 'data', 'company-data.js')
    if os.path.exists(existing_path) and '--merge' in sys.argv:
        try:
            prev = open(existing_path, encoding='utf-8').read()
            prev = json.loads(prev[prev.index('{'):prev.rindex(';')])
            out['companies'] = prev.get('companies') or {}
            out['usAll'] = prev.get('usAll') or {}
            out['krIndex'] = prev.get('krIndex') or {}
            out['meta'] = prev.get('meta') or {}
            log('· merged previous snapshot:', len(out['companies']), 'companies')
        except Exception as e:
            log('· merge failed', e)

    # ---- KR & world curated / peer companies
    codes_kr = list(kr_seed.keys())
    codes_world = list(world_seed.keys())
    # world seeds are keyed by ticker; the API code is `code` (e.g. AMD.O)
    code_to_key = {str(v.get('code') or k): k for k, v in world_seed.items()}
    codes_world = list(code_to_key.keys())
    for k, v in list(kr_seed.items()) + list(world_seed.items()):
        for p in v.get('peers', []):
            if isinstance(p, dict):
                p = p.get('code') or p.get('ticker')
            if not p:
                continue
            if str(p).isdigit() and len(str(p)) == 6:
                if p not in codes_kr:
                    codes_kr.append(p)
            elif p not in codes_world:
                codes_world.append(p)
                code_to_key[p] = p

    from concurrent.futures import ThreadPoolExecutor
    if not us_only:
        log(f'· Naver KR {len(codes_kr)} codes')
        with ThreadPoolExecutor(max_workers=3) as ex:
            for c, e in zip(codes_kr, ex.map(kr_entry, codes_kr)):
                if e:
                    out['companies'][c] = dict(out['companies'].get(c) or {}, **e)
    if not us_only:
        log(f'· Naver world {len(codes_world)} codes')
        with ThreadPoolExecutor(max_workers=1) as ex:
            for c, e in zip(codes_world, ex.map(world_entry, codes_world)):
                if e:
                    k = code_to_key.get(c, c)
                    out['companies'][k] = dict(out['companies'].get(k) or {}, **e)

    if not kr_only:
        log('· SEC tickers')
        tick = sec_tickers()
        log('  ·', len(tick), 'tickers')
        sic, sic_q = dera_sic()
        years, annual, quarters, qdata = us_financials(tick)
        log('  · frames:', len(annual), 'filers with annual data')
        us_all = {}
        for tic, info in tick.items():
            cik = info['cik']
            a = annual.get(cik)
            if not a:
                continue
            def ser(key):
                d = a.get(key) or {}
                return [d.get(str(y)) for y in years]
            rev = ser('rev1')
            if all(v is None for v in rev):
                rev = ser('rev2')
            if all(v is None for v in rev):
                rev = ser('rev3')
            op, net, eq, assets, eps = ser('op'), ser('net'), ser('eq'), ser('assets'), ser('eps')
            if all(v is None for v in rev):
                continue
            q = None
            for tag in reversed(quarters):
                g = qdata.get(tag) or {}
                if cik in (g.get('rev') or {}):
                    q = {'period': tag, 'revenue': g['rev'][cik],
                         'op': (g.get('op') or {}).get(cik), 'net': (g.get('net') or {}).get(cik)}
                    break
            sicrow = sic.get(cik)
            us_all[tic] = {
                'cik': cik, 'name': info['name'], 'exch': info['exchange'],
                'sic': (sicrow[0] if sicrow else ''),
                'fin': {'years': years, 'revenue': rev, 'op': op, 'net': net,
                        'equity': eq, 'assets': assets, 'eps': eps,
                        'unit': 'USD 백만'},
                'q': q,
            }
        out['usAll'] = us_all
        log('  · usAll total', len(us_all), 'companies with financials')
        out['meta']['sicQuarter'] = sic_q

        # curated US companies get submissions + 10-K business text
        for tic, v in world_seed.items():
            if not v.get('tenK'):
                continue
            info = tick.get(tic.split('.')[0])
            if not info:
                continue
            sub = sec_submissions(info['cik'], tic)
            if not sub:
                continue
            ent = out['companies'].setdefault(tic, {})
            ent['sec'] = {'cik': info['cik'], 'sic': sub.get('sic'), 'sicDescription': sub.get('sicDescription'),
                          'fiscalYearEnd': sub.get('fiscalYearEnd'), 'entity': sub.get('name')}
            txt, url, filed = tenk_business(sub)
            if txt:
                ent['business'] = {'text': txt, 'url': url, 'filed': filed}
                log('  · 10-K Item 1', tic, filed, len(txt))

    # merge curated fields
    for group in (kr_seed, world_seed):
        for code, cur in group.items():
            ent = out['companies'].setdefault(code, {})
            for k, v in cur.items():
                if k == 'peers':
                    continue
                ent[k] = v
            ent['peers'] = cur.get('peers', [])
            ent['curated'] = True

    out['meta'].update({
        'generatedAt': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'asOf': TODAY,
        'usYearRange': [str(NOW.year - 3), str(NOW.year)],
        'counts': {'companies': len(out['companies']), 'usAll': len(out['usAll'])},
        'sources': [
            'SEC EDGAR company_tickers_exchange.json / api/xbrl/frames (10-K, 10-Q) — 실측',
            'SEC EDGAR DERA financial statement data sets — SIC 업종',
            'SEC EDGAR 10-K Item 1 Business — 사업 설명(큐레이션 종목)',
            '네이버금융 기업분석(국내·해외) — 시세·재무·컨센서스',
        ],
        'disclaimer': '수집 시점의 공개 데이터입니다. 값이 없는 항목은 비어 있으며 앱은 이를 미확인으로 표시합니다.',
    })

    try:
        out['krIndex'] = kr_index()
        log('  · krIndex', len(out['krIndex']))
    except Exception as e:
        log('  · krIndex fail', e)
    js = '/* generated by scripts/build_company_data.py — do not edit */\nwindow.SRS_REAL=' + \
         json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
    path = os.path.join(ROOT, 'data', 'company-data.js')
    with open(path, 'w', encoding='utf-8') as f:
        f.write(js)
    log('written', path, f'{len(js)/1024/1024:.2f} MB')
    return out

if __name__ == '__main__':
    args = sys.argv[1:]
    build(us_only='--us-only' in args, kr_only='--kr-only' in args)
