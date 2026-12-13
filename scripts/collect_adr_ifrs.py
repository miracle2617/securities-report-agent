#!/usr/bin/env python3
"""미국 ADR·IFRS(20-F) 커버리지 확충 — 유니버스 재무 누락 복구 + 20-F Item 4 사업설명 + 회사 IR 대조.

문제: data/us-universe.json(4,676종목) 중 usAll(단일 us-gaap frames 수집)에 매칭되는 종목이 2,931개뿐.
      원인 ① us-gaap frames는 USD 단위만 색인 → EUR/GBP/JPY 보고 20-F 제출사 전부 누락
           ② 매출 태그가 Revenues/RevenueFromContractWithCustomer 계열이 아닌 회사(전력·은행·리츠)
           ③ SPAC·트러스트·워런트·유닛은 재무가 없는 것이 정상

수집 경로
  A  SEC XBRL companyfacts (CIK별 1회). us-gaap·ifrs-full 두 택사노미와 *보고 통화 단위*를 모두 읽는다.
     · 환산 없음: EUR 보고 회사는 EUR 백만으로 싣고 currency='EUR' 로 표시한다.
  B  SEC 20-F 원문 Item 4. Information on the Company → 사업 개요·판매 품목·시장·고객
  C  회사 공식 웹사이트(IR·제품 페이지) → B와 항목별 대조(일치/20-F만/IR만/불일치)

사용
  python3 scripts/collect_adr_ifrs.py --scan          # 누락 종목 submissions 스캔(폼 종류·SIC·웹사이트)
  python3 scripts/collect_adr_ifrs.py --classify      # 비운영(SPAC·워런트·유닛·트러스트) 분류
  python3 scripts/collect_adr_ifrs.py --facts         # companyfacts → 재무 시계열
  python3 scripts/collect_adr_ifrs.py --item4         # 20-F Item 4 사업설명·품목
  python3 scripts/collect_adr_ifrs.py --ir --limit 60 # 회사 IR 대조(배치)
  python3 scripts/collect_adr_ifrs.py --merge         # company-data.js·company-extras.js·coverage-report.json 반영
  python3 scripts/collect_adr_ifrs.py --status
"""
import argparse
import gzip
import html as _html
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
CACHE = os.path.join(ROOT, '.cache', 'adr')
OUTDIR = os.path.join(ROOT, 'data', 'collect-adr')
DATA = os.path.join(ROOT, 'data', 'company-data.js')
EXTRAS = os.path.join(ROOT, 'data', 'company-extras.js')
UNIVERSE = os.path.join(ROOT, 'data', 'us-universe.json')
COVERAGE = os.path.join(ROOT, 'data', 'coverage-report.json')
UA = 'Pickle Research Agent research@pickle.local'
NOW = time.strftime('%Y-%m-%d')
YEAR = int(NOW[:4])
YEARS = [YEAR - 3, YEAR - 2, YEAR - 1, YEAR]
WORKERS = 6
_lock = threading.Lock()
_last = {'t': 0.0}


def log(*a):
    print(*a, flush=True)


def throttle(min_gap=0.11):
    """SEC 공정사용: 전역 최소 간격."""
    with _lock:
        dt = time.time() - _last['t']
        if dt < min_gap:
            time.sleep(min_gap - dt)
        _last['t'] = time.time()


def http(url, timeout=90, tries=3, accept='application/json,text/html,*/*'):
    last = None
    for i in range(tries):
        throttle()
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Encoding': 'gzip, deflate',
                                                       'Accept': accept})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                raw = r.read()
            if raw[:2] == b'\x1f\x8b':
                raw = gzip.decompress(raw)
            return raw
        except urllib.error.HTTPError as e:
            last = e
            if e.code == 404:
                raise
            time.sleep(1.5 + i * 2)
        except Exception as e:
            last = e
            time.sleep(1.5 + i * 2)
    raise last


def cache_path(name):
    os.makedirs(CACHE, exist_ok=True)
    return os.path.join(CACHE, name)


def cached_fetch(name, url, timeout=90, max_age=86400 * 5, accept='application/json,text/html,*/*'):
    path = cache_path(name)
    if os.path.exists(path) and time.time() - os.path.getmtime(path) < max_age:
        return open(path, 'rb').read()
    raw = http(url, timeout=timeout, accept=accept)
    tmp = path + '.tmp'
    with open(tmp, 'wb') as f:
        f.write(raw)
    os.replace(tmp, path)
    return raw


def jload(path, default):
    try:
        return json.load(open(path, encoding='utf-8'))
    except Exception:
        return default


def jdump(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(tmp, path)


def load_real():
    raw = open(DATA, encoding='utf-8').read()
    i = raw.index('window.SRS_REAL=') + len('window.SRS_REAL=')
    return json.loads(raw[i:raw.rindex(';')])


def universe():
    return jload(UNIVERSE, {}).get('companies') or {}


# ---------------------------------------------------------------- 1) scan
FORM_KINDS = ('10-K', '10-K/A', '20-F', '20-F/A', '40-F', '40-F/A', '10-Q', '6-K', 'S-1', '8-A12B', '10-12B')


def scan_one(ticker, rec):
    cik = rec.get('cik')
    out = {'ticker': ticker, 'cik': cik, 'name': rec.get('name'), 'indices': rec.get('indices') or [],
           'status': 'ok', 'forms': {}, 'lastAnnual': None, 'sic': '', 'sicDesc': '',
           'website': '', 'investorWebsite': '', 'fiscalYearEnd': '', 'checkedAt': NOW}
    try:
        raw = cached_fetch(f'sub_{int(cik)}.json', f'https://data.sec.gov/submissions/CIK{int(cik):010d}.json')
        d = json.loads(raw.decode('utf-8'))
    except Exception as e:
        out['status'] = 'fetch_failed'
        out['error'] = repr(e)[:120]
        return out
    out['sic'] = str(d.get('sic') or '')
    out['sicDesc'] = d.get('sicDescription') or ''
    out['website'] = d.get('website') or ''
    out['investorWebsite'] = d.get('investorWebsite') or ''
    out['fiscalYearEnd'] = d.get('fiscalYearEnd') or ''
    out['entityType'] = d.get('entityType') or ''
    out['secName'] = d.get('name') or ''
    rec_ = d['filings']['recent']
    forms, ann = {}, None
    for i, form in enumerate(rec_['form']):
        forms[form] = forms.get(form, 0) + 1
        if ann is None and form in ('10-K', '20-F', '40-F'):
            acc = rec_['accessionNumber'][i]
            ann = {'form': form, 'filed': rec_['filingDate'][i], 'accession': acc,
                   'doc': rec_['primaryDocument'][i],
                   'url': f"https://www.sec.gov/Archives/edgar/data/{int(cik)}/{acc.replace('-', '')}/{rec_['primaryDocument'][i]}",
                   'period': rec_['reportDate'][i] if 'reportDate' in rec_ else ''}
    out['forms'] = dict(sorted(forms.items(), key=lambda x: -x[1])[:12])
    out['lastAnnual'] = ann
    return out


def cmd_scan(limit=0, only_missing=True):
    real = load_real()
    us = real['usAll']
    uni = universe()
    todo = [(t, u) for t, u in uni.items() if (t not in us if only_missing else True)]
    if limit:
        todo = todo[:limit]
    path = os.path.join(OUTDIR, 'scan.json')
    doc = jload(path, {})
    rows = doc.get('rows') or {}
    todo = [(t, u) for t, u in todo if t not in rows]
    log(f'· scan: {len(todo)} to fetch ({len(rows)} cached)')
    import threading as _t
    lock = _t.Lock()
    n = {'i': 0}

    def one(item):
        t, u = item
        r = scan_one(t, u)
        with lock:
            rows[t] = r
            n['i'] += 1
            if n['i'] % 100 == 0:
                jdump(path, {'asOf': NOW, 'rows': rows})
                log(f'  {n["i"]}/{len(todo)}')

    with ThreadPoolExecutor(max_workers=WORKERS) as ex:
        list(ex.map(one, todo))
    jdump(path, {'asOf': NOW, 'rows': rows})
    log('· scan done', len(rows))


# ---------------------------------------------------------------- 2) classify
SPAC_SIC = {'6770'}
FUND_SIC = {'6726', '6799', '6733', '6722', '6211', '6221'}
SPAC_NAME = re.compile(r'\b(acquisition corp|acquisition corporation|acquisition co|acquisition ltd|'
                       r'acquisition holdings|blank check|special purpose acquisition|spac)\b', re.I)
TRUST_NAME = re.compile(r'\btrust\b', re.I)
BANK_NAME = re.compile(r'\b(bancorp|bancshares|bank|financial|savings|credit union)\b', re.I)


def classify():
    real = load_real()
    us = real['usAll']
    uni = universe()
    bycik = {}
    for t, v in us.items():
        bycik.setdefault(v.get('cik'), []).append(t)
    scan = jload(os.path.join(OUTDIR, 'scan.json'), {}).get('rows') or {}
    out = {}
    for t, u in uni.items():
        if t in us and us[t].get('fin', {}).get('revenue') and any(v is not None for v in us[t]['fin']['revenue']):
            continue
        s = scan.get(t) or {}
        name = (u.get('name') or '')
        secname = s.get('secName') or ''
        nm = name + ' ' + secname
        typ, why = None, ''
        sic = s.get('sic') or ''
        forms = s.get('forms') or {}
        # ① 워런트·유닛·라이트: 같은 CIK의 본주 티커(마지막 글자 제거)가 유니버스에 있으면 파생증권
        if t not in us and len(t) >= 5 and t[-1] in 'WUR':
            base = t[:-1]
            b = uni.get(base)
            if b and b.get('cik') == u.get('cik'):
                typ = {'W': 'warrant', 'U': 'unit', 'R': 'right'}[t[-1]]
                why = f'{base}의 파생증권 티커(동일 CIK {u.get("cik")}) — 독립 재무 없음'
            elif bycik.get(u.get('cik')):
                partner = bycik[u['cik']][0]
                typ = {'W': 'warrant', 'U': 'unit', 'R': 'right'}[t[-1]]
                why = f'동일 CIK({u.get("cik")})의 {partner}가 본주 — 파생상품 티커, 독립 재무 없음'
        if not typ and sic in SPAC_SIC:
            typ = 'trust' if TRUST_NAME.search(nm) else 'spac'
            why = f'SEC SIC {sic} Blank Checks(SPAC) · 10-K상 재무는 예치금·신탁자산뿐'
        if not typ and TRUST_NAME.search(nm) and not forms.get('10-K') and forms.get('20-F') is None \
                and not forms.get('10-K') and (s.get('status') == 'ok'):
            # 재무 제출 자체가 없는 트러스트(수익증권·로열티 트러스트 등)
            if not forms.get('10-K') and not forms.get('20-F') and not forms.get('40-F'):
                typ = 'trust'
                why = '연차보고서(10-K/20-F) 미제출 트러스트 — 재무 없음이 정상'
        if typ:
            out[t] = {'type': typ, 'reason': why, 'sic': sic, 'name': name, 'cik': u.get('cik'),
                      'forms': {k: v for k, v in list(forms.items())[:6]}}
    jdump(os.path.join(OUTDIR, 'entity-types.json'), {'asOf': NOW, 'types': out})
    from collections import Counter
    log('· non-operating', len(out), dict(Counter(v['type'] for v in out.values())))
    return out


# ---------------------------------------------------------------- 3) facts
CUR_UNITS = {'USD': 'USD', 'EUR': 'EUR', 'GBP': 'GBP', 'JPY': 'JPY', 'KRW': 'KRW', 'CHF': 'CHF',
             'SEK': 'SEK', 'CAD': 'CAD', 'BRL': 'BRL', 'INR': 'INR', 'TWD': 'TWD', 'AUD': 'AUD',
             'HKD': 'HKD', 'CNY': 'CNY', 'DKK': 'DKK', 'NOK': 'NOK', 'SGD': 'SGD', 'MXN': 'MXN',
             'ILS': 'ILS', 'ZAR': 'ZAR', 'PLN': 'PLN', 'TRY': 'TRY'}

TAGS = {
    'revenue': ['RevenueFromContractWithCustomerExcludingAssessedTax', 'Revenues',
                'RevenueFromContractWithCustomerIncludingAssessedTax', 'RegulatedAndUnregulatedOperatingRevenue',
                'RevenuesNetOfInterestExpense', 'RevenuesFromExternalCustomers', 'SalesRevenueNet',
                'OperatingLeasesIncomeStatementLeaseRevenue', 'RealEstateRevenueNet',
                'InterestAndDividendIncomeOperating', 'Revenue', 'RevenueFromContractsWithCustomers',
                'RevenueFromSaleOfGoods', 'SalesRevenueGoodsNet', 'RevenueFromRenderingOfServices',
                'RevenueFromConstructionContracts', 'GrossInvestmentIncomeOperating'],
    'op': ['OperatingIncomeLoss', 'OperatingProfitLoss', 'ProfitLossFromOperatingActivities'],
    'net': ['NetIncomeLoss', 'ProfitLoss', 'NetIncomeLossAvailableToCommonStockholdersBasic'],
    'equity': ['StockholdersEquity', 'StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest',
               'Equity', 'PartnersCapital', 'EquityAttributableToOwnersOfParent'],
    'assets': ['Assets'],
    'liab': ['Liabilities'],
    'cash': ['CashAndCashEquivalentsAtCarryingValue',
             'CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents'],
    'cogs': ['CostOfRevenue', 'CostOfGoodsAndServicesSold', 'CostOfGoodsSold', 'CostOfSales',
             'CostOfServices'],
    'gross': ['GrossProfit'],
    'cfo': ['NetCashProvidedByUsedInOperatingActivities',
            'NetCashProvidedByUsedInOperatingActivitiesContinuingOperations',
            'CashFlowsFromUsedInOperatingActivities'],
    'capex': ['PaymentsToAcquirePropertyPlantAndEquipment', 'PaymentsToAcquireProductiveAssets'],
    'inventory': ['InventoryNet', 'Inventories'],
    'ar': ['AccountsReceivableNetCurrent', 'AccountsReceivableNet'],
    'eps': ['EarningsPerShareDiluted', 'EarningsPerShareBasic'],
    'div': ['PaymentsOfDividendsCommonStock', 'PaymentsOfDividends'],
    'buyback': ['PaymentsForRepurchaseOfCommonStock'],
    'shares': ['EntityCommonStockSharesOutstanding', 'CommonStockSharesOutstanding'],
}
FLOW_KEYS = {'revenue', 'op', 'net', 'cogs', 'gross', 'cfo', 'capex', 'div', 'buyback'}
ANNUAL_FORMS = {'10-K', '10-K/A', '20-F', '20-F/A', '40-F', '40-F/A'}


def pick_currency(facts):
    """보고 통화: 가장 최근 연차보고서의 자산·부채·자본 단위.
    (예: Genmab는 2025년 20-F부터 DKK → USD로 보고 통화를 바꿨다. 최신 보고 기준을 따르고
     과거 연도를 다른 통화로 섞지 않는다.)"""
    best = None  # (end, value, unit)
    for tag in ('Assets', 'Liabilities', 'Equity'):
        for ns in ('us-gaap', 'ifrs-full'):
            obj = (facts.get(ns) or {}).get(tag)
            if not obj:
                continue
            for unit, arr in (obj.get('units') or {}).items():
                if unit not in CUR_UNITS:
                    continue
                for f in arr:
                    if f.get('form') not in ANNUAL_FORMS or not f.get('end'):
                        continue
                    cand = (f['end'], abs(f.get('val') or 0), unit)
                    if best is None or cand[:2] > best[:2]:
                        best = cand
    if best:
        return best[2]
    counts = {}
    for ns in ('us-gaap', 'ifrs-full'):
        for tag, obj in (facts.get(ns) or {}).items():
            for unit, arr in (obj.get('units') or {}).items():
                if unit in CUR_UNITS:
                    counts[unit] = counts.get(unit, 0) + len(arr)
    if not counts:
        return None
    return max(counts, key=counts.get)


def annual_series(units_arr, flow=True):
    """{연도: 값} — 연차보고서(10-K/20-F/40-F) 사실만, 회계연도 말 기준."""
    out = {}
    if not isinstance(units_arr, list):
        return out
    for f in units_arr:
        if f.get('form') not in ANNUAL_FORMS:
            continue
        end = f.get('end') or ''
        if len(end) < 10:
            continue
        y = int(end[:4])
        if y < YEARS[0] or y > YEARS[-1] + 1:
            continue
        if flow:
            st = f.get('start')
            if not st:
                continue
            try:
                import datetime
                d0 = datetime.date.fromisoformat(st)
                d1 = datetime.date.fromisoformat(end)
            except Exception:
                continue
            days = (d1 - d0).days
            if days < 340 or days > 380:
                continue
        else:
            if f.get('start'):
                continue
        v = f.get('val')
        if v is None:
            continue
        # 같은 연도에 여러 제출(정정)이 있으면 가장 최근 filed 우선
        prev = out.get(y)
        if prev is None or (f.get('filed') or '') >= (prev[1] or ''):
            out[y] = (v, f.get('filed') or '')
    return {y: v for y, (v, _ ) in out.items()}


def extract_company(d):
    facts = d.get('facts') or {}
    ccy = pick_currency(facts)
    got, meta = {}, {}
    if not ccy:
        return None
    for key, tags in TAGS.items():
        flow = key in FLOW_KEYS or key in ('eps',)
        best = None
        for ns in ('us-gaap', 'ifrs-full'):
            for tag in tags:
                obj = (facts.get(ns) or {}).get(tag)
                if not obj:
                    continue
                ua = obj.get('units') or {}
                if key == 'shares':
                    arr = ua.get('shares')
                elif key == 'eps':
                    arr = ua.get(ccy + '/shares') or ua.get('USD/shares') or ua.get('EUR/shares')
                else:
                    arr = ua.get(ccy)
                if not arr:
                    continue
                ser = annual_series(arr, flow=flow)
                if ser:
                    best = (tag, ns, ser)
                    break
            if best:
                break
        if best:
            got[key] = best[2]
            meta[key] = {'tag': best[0], 'ns': best[1]}
            if key == 'revenue':
                # 두 번째 매출 태그(교차 확인용)
                for ns2 in ('us-gaap', 'ifrs-full'):
                    for tag2 in tags:
                        if tag2 == best[0]:
                            continue
                        obj2 = (facts.get(ns2) or {}).get(tag2)
                        if not obj2:
                            continue
                        arr2 = (obj2.get('units') or {}).get(ccy)
                        if not arr2:
                            continue
                        ser2 = annual_series(arr2, flow=True)
                        if ser2:
                            got['revenue_alt'] = ser2
                            meta['revenue_alt'] = {'tag': tag2, 'ns': ns2}
                            break
                    if 'revenue_alt' in got:
                        break
    # 최근 분기·반기 (20-F 제출사는 6-K 반기)
    q = None
    for key in ('revenue',):
        for ns in ('us-gaap', 'ifrs-full'):
            for tag in TAGS[key]:
                obj = (facts.get(ns) or {}).get(tag)
                if not obj:
                    continue
                arr = (obj.get('units') or {}).get(ccy)
                if not arr:
                    continue
                cands = []
                for f in arr:
                    st, end = f.get('start'), f.get('end')
                    if not st or not end:
                        continue
                    try:
                        import datetime
                        days = (datetime.date.fromisoformat(end) - datetime.date.fromisoformat(st)).days
                    except Exception:
                        continue
                    if 70 <= days <= 200 and end >= f'{YEAR - 1}-06-01':
                        cands.append((end, days, f))
                if cands:
                    cands.sort(key=lambda x: x[0])
                    end, days, f = cands[-1]
                    label = 'H1' if days > 160 else 'Q'
                    q = {'period': f'{end[:4]} {label}', 'end': end, 'days': days,
                         'revenue': f.get('val'), 'form': f.get('form'), 'tag': tag}
                    break
            if q:
                break
        if q:
            break
    return {'currency': ccy, 'series': got, 'tags': meta, 'q': q}


def facts_one(ticker, rec):
    cik = rec.get('cik')
    rec_out = {'ticker': ticker, 'cik': cik, 'name': rec.get('name'), 'status': 'ok'}
    try:
        raw = cached_fetch(f'cf_{int(cik)}.json',
                           f'https://data.sec.gov/api/xbrl/companyfacts/CIK{int(cik):010d}.json',
                           timeout=120, max_age=86400 * 7)
        d = json.loads(raw.decode('utf-8'))
    except Exception as e:
        rec_out['status'] = 'fetch_failed'
        rec_out['error'] = repr(e)[:120]
        return rec_out
    ex = extract_company(d)
    if not ex:
        rec_out['status'] = 'no_currency_facts'
        return rec_out
    rec_out.update(ex)
    n = sum(1 for k, s in ex['series'].items() if s)
    rec_out['concepts'] = n
    if not ex['series'].get('revenue') and not ex['series'].get('assets'):
        rec_out['status'] = 'no_financial_facts'
    return rec_out


def cmd_facts(limit=0, refresh=False):
    real = load_real()
    us = real['usAll']
    uni = universe()
    types = jload(os.path.join(OUTDIR, 'entity-types.json'), {}).get('types') or {}
    scan = jload(os.path.join(OUTDIR, 'scan.json'), {}).get('rows') or {}
    path = os.path.join(OUTDIR, 'facts.json')
    doc = jload(path, {})
    rows = doc.get('rows') or {}
    todo = [(t, u) for t, u in uni.items() if t not in us and t not in types]
    if limit:
        todo = todo[:limit]
    todo = [(t, u) for t, u in todo if refresh or t not in rows or rows[t].get('status') == 'fetch_failed']
    log(f'· facts: {len(todo)} to fetch ({len(rows)} cached)')
    lock = threading.Lock()
    n = {'i': 0}

    def one(item):
        t, u = item
        r = facts_one(t, u)
        s = scan.get(t) or {}
        r['sic'] = s.get('sic') or ''
        r['forms'] = list((s.get('forms') or {}).keys())[:6]
        r['lastAnnual'] = (s.get('lastAnnual') or {}).get('form') or ''
        with lock:
            rows[t] = r
            n['i'] += 1
            if n['i'] % 100 == 0:
                jdump(path, {'asOf': NOW, 'rows': rows})
                log(f'  {n["i"]}/{len(todo)}')

    with ThreadPoolExecutor(max_workers=WORKERS) as ex:
        list(ex.map(one, todo))
    jdump(path, {'asOf': NOW, 'rows': rows})
    from collections import Counter
    got = [r for r in rows.values() if r.get('series', {}).get('revenue')]
    log('· facts done', len(rows), 'with revenue', len(got),
        dict(Counter(r['status'] for r in rows.values())))


# ---------------------------------------------------------------- 4) 20-F Item 4
def clean_text(html):
    t = re.sub(r'<script.*?</script>|<style.*?</style>', ' ', html, flags=re.S | re.I)
    t = re.sub(r'<(br|/p|/div|/tr|/td|/h\d)[^>]*>', ' ', t, flags=re.I)
    t = re.sub(r'<[^>]+>', ' ', t)
    t = _html.unescape(t)
    t = t.replace('\u00a0', ' ')
    return re.sub(r'[ \t]+', ' ', t)


ITEM4 = re.compile(r'Item\s*4[\.\s]*[:\-]?\s*(Information on the Company)?', re.I)
ITEM4_END = re.compile(r'Item\s*4A[\.\s]*[:\-]?\s*(Risk Factors|Unresolved Staff Comments)?|'
                       r'Item\s*5[\.\s]*[:\-]?\s*(Operating and Financial Review|Operating Results)?', re.I)
GENERIC_PROD = {'products', 'services', 'product', 'service', 'solutions', 'software', 'hardware',
                'technologies', 'technology', 'systems', 'platforms', 'offerings', 'business'}
BAD_PROD = re.compile(r'\b(that|which|are|is|were|was|subject|deemed|characterized|including|such|related|'
                      r'various|other|more|less|following|designed|used|sold|based|customers?|markets?|'
                      r'including|through|within|under|during|between|across)\b', re.I)
BAD_SENT = re.compile(r'(accelerated filer|emerging growth|check mark|registrant|securities act|exchange act|'
                      r'forward-looking|annual report|safe harbor|prospectus|indicate by|depositary|'
                      r'private securities litigation|incorporated by reference|table of contents|'
                      r'we believe|we expect|we intend|our ability|we cannot|there can be no assurance|'
                      r'pcaob|public accounting firm|independent registered|report of independent|'
                      r'auditors?|internal control over financial reporting)', re.I)
DOMAIN_NOUN = re.compile(r'\b(provider|supplier|manufacturer|developer|designer|producer|operator|company|group|'
                         r'bank|insurer|reinsurer|lender|retailer|distributor|maker|specialist|leader|'
                         r'holding company|enterprise)\b', re.I)
LEAD_WORD = re.compile(r'\b(leading|global|world[\u2019\']?s|worldwide|largest|one of the|premier|major|'
                       r'pioneer|provider of|manufacturer of|designer of|supplier of|developer of)\b', re.I)
NEG_WORD = re.compile(r'\b(believe|expect|intend|ability|depositary|dividend|compliance|tax|loss carry|'
                      r'employees|shareholders?|investors?|note[s]? \d|financial statements?|'
                      r'lawsuit|litigation|cyber|climate|non-gaap)\b', re.I)


BLOCK_TAG = re.compile(r'<(/?)(p|div|tr|li|h1|h2|h3|h4|h5|h6|table|td|section|article|header|footer|ul|ol)\b[^>]*>',
                        re.I)


def doc_text(html):
    """태그 제거 — 블록 요소만 공백으로, 인라인 태그는 붙여서 지운다.
    20-F 원문은 단어 안에 <span>이 끼어 있어(예: 'AS ML') 인라인 태그를 공백으로 바꾸면 회사명이 깨진다."""
    t = re.sub(r'<script.*?</script>|<style.*?</style>', ' ', html, flags=re.S | re.I)
    t = re.sub(r'<br\s*/?>', '\n', t, flags=re.I)
    t = BLOCK_TAG.sub('\n', t)
    t = re.sub(r'<[^>]+>', '', t)
    t = _html.unescape(t).replace('\u00a0', ' ')
    t = re.sub(r'[ \t\r\f\v]+', ' ', t)
    return re.sub(r'\s+', ' ', t)


def sentences_of(txt, limit=None):
    body = txt[:limit] if limit else txt
    return [s.strip() for s in re.split(r'(?<=[.!?])\s+', body) if 40 < len(s.strip()) < 500]


def name_keys(name):
    STOP = {'inc', 'inc.', 'corp', 'corporation', 'company', 'holdings', 'holding', 'group', 'plc', 'ltd',
            'limited', 'the', 'and', 'nv', 's.a.', 'sa', 'ag', 'se', 'co', 'co.', 'public', 'ordinary',
            'shares', 'ads', 'technologies', 'systems', 'international', 'industries', 'spa', 's.p.a.',
            'a/s', 'as', 'oyj', 'ab', 'publ', 'com'}
    toks = [w for w in re.split(r'[^A-Za-z0-9]+', str(name)) if len(w) > 2 and w.lower() not in STOP]
    return toks[:2]


def pick_description(txt, name, maxn=3):
    """사업 개요 — '회사명 is a/the leading …', 'We are a … company' 형태로 시작하는 문장만.
    재무 주석·위험요소 문장은 문서 앞쪽 우선 규칙과 문장 형태 조건으로 걸러낸다."""
    keys = name_keys(name)
    sents = sentences_of(txt)
    out, seen = [], set()

    def add(s, i, why):
        k = re.sub(r'\W+', '', s[:50].lower())
        if k in seen:
            return
        seen.add(k)
        out.append({'text': s, 'idx': i, 'why': why})

    # 1) 회사명으로 시작하는 정의 문장
    for i, s in enumerate(sents):
        if BAD_SENT.search(s) or NEG_WORD.search(s):
            continue
        head = s[:26]
        if not any(re.match(r'^[\u2018\u2019\'"(]*' + re.escape(k) + r'\b', head, re.I) for k in keys or ['@@']):
            continue
        if not re.search(r'\b(is|are|has been|is one of|was)\s+(a|an|the|one of|the world|the largest|a leading|'
                         r'the leading|today)\b', s[:140], re.I):
            continue
        if not (LEAD_WORD.search(s) or DOMAIN_NOUN.search(s)):
            continue
        add(s, i, '회사명 정의문')
        if len(out) >= 1 and i + 1 < len(sents):
            nxt = sents[i + 1]
            if re.match(r'^(We|The company|The group|It)\b', nxt) and not BAD_SENT.search(nxt):
                add(nxt, i + 1, '이어지는 설명')
        if len(out) >= 2:
            break
    # 2) 'We are a …' 형태
    if len(out) < 2:
        for i, s in enumerate(sents):
            if BAD_SENT.search(s) or NEG_WORD.search(s):
                continue
            if not re.match(r'^(We|The Company|The Group)\s+(are|is)\s+(a|an|the|one of)\b', s, re.I):
                continue
            if not (LEAD_WORD.search(s) or DOMAIN_NOUN.search(s)):
                continue
            add(s, i, '"We are" 정의문')
            if len(out) >= 2:
                break
    # 3) 사업 자체를 말하는 문장 (문장 첫머리에서만)
    if len(out) < 1:
        for i, s in enumerate(sents):
            if BAD_SENT.search(s) or NEG_WORD.search(s):
                continue
            if re.match(r'^(The Company|The Group|Its business|Our business)\b[^.]{0,80}\b'
                        r'(is|are|operates|provides|engages|focuses)\b', s, re.I):
                add(s, i, '사업 정의문')
                break
    out.sort(key=lambda x: x['idx'])
    return out[:maxn]


def split_items(tail):
    items = []
    for p in re.split(r',\s*|\s+and\s+|;\s*|\s+as well as\s+', tail):
        p = re.sub(r'\s+', ' ', p).strip(' .;:()"\u2019\u2018\'')
        p = re.sub(r'^(and|or|such as|including|including our|as well as|principally|mainly|primarily)\s+',
                   '', p, flags=re.I)
        if not (2 < len(p) <= 48) or len(p.split()) > 5:
            continue
        if p.lower() in GENERIC_PROD or BAD_PROD.search(p):
            continue
        if not re.match(r'^[A-Z0-9(]', p):
            continue
        if re.search(r'\d{4}|%$', p):
            continue
        if p not in items:
            items.append(p)
    return items


def pick_products(txt, name, maxn=8):
    """공시 본문에 명시된 제품·서비스 목록만 (추측 금지)."""
    keys = name_keys(name)
    prods = []

    def addlist(tail):
        for p in split_items(tail):
            if p not in prods:
                prods.append(p)

    # 1) our products/services/portfolio include/comprise/consist of/span …
    LIST = re.compile(r'\b(?:our|its|the company[\u2019\']?s|the group[\u2019\']?s)\s+'
                      r'(?:products?|services?|product (?:portfolio|offerings?|lines?|range|areas?)|offerings|'
                      r'solutions|portfolio|segments?|business (?:areas?|segments?))\s+'
                      r'(?:include[sd]?|comprise[sd]?|consist(?:s|ed)? of|are|range[sd]? from|cover[sd]?|'
                      r'span(?:s|ned)?|focus(?:es|ed)? on)\b'
                      r'[^.]{1,500}\.', re.I)
    for m in list(LIST.finditer(txt))[:14]:
        seg = m.group(0)
        parts = re.split(r'\b(?:include[sd]?|comprise[sd]?|consist(?:s|ed)? of|are|range[sd]? from|cover[sd]?|'
                         r'span(?:s|ned)?|focus(?:es|ed)? on)\b', seg, maxsplit=1, flags=re.I)
        if len(parts) < 2:
            continue
        if not re.search(r'products?|services?|solutions|offerings|portfolio|segments?|business', parts[0][-70:], re.I):
            continue
        addlist(parts[1])
        if len(prods) >= maxn:
            break

    # 2) we design/develop/manufacture/sell … including/such as A, B and C
    if len(prods) < 3:
        OFFER = re.compile(r'\b(?:we|the company|the group)\s+(?:design|develop|manufacture|produce|sell|offer|'
                           r'provide|supply|market)\w*(?:[^.]{0,140}?)\b(?:including|such as|namely|comprising)\s+'
                           r'([^.]{10,400})\.', re.I)
        for m in list(OFFER.finditer(txt))[:12]:
            addlist(m.group(1))
            if len(prods) >= maxn:
                break

    # 3) our A, B and C systems/products/solutions  (제품군 나열)
    if len(prods) < 3:
        ADJ = re.compile(r'\b(?:our|its)\s+([a-z][a-z0-9\-]*(?:[\s,&]+[a-z][a-z0-9\-]*){1,7})\s+'
                         r'(systems?|products?|solutions?|services?|platforms?|devices?|technolog(?:y|ies)|'
                         r'equipment|software)\b', re.I)
        for m in list(ADJ.finditer(txt))[:20]:
            tail = m.group(1) + ' ' + m.group(2)
            for p in split_items(tail):
                if p not in prods:
                    prods.append(p)
            if len(prods) >= maxn:
                break
    return [p for p in prods if len(p) > 2][:maxn]


def extract_markets(txt):
    regions = ['North America', 'United States', 'Europe', 'China', 'Japan', 'Korea', 'India',
               'Latin America', 'Middle East', 'Africa', 'Taiwan', 'Germany', 'Netherlands',
               'United Kingdom', 'Asia Pacific', 'Asia-Pacific']
    found = []
    for r in regions:
        for s in sentences_of(txt, limit=int(len(txt) * 0.6)):
            if re.search(r'\b' + re.escape(r) + r'\b', s) and re.search(r'revenue|sales|market|operat', s, re.I):
                found.append(r)
                break
    return found[:8]


def extract_customers(txt):
    out = []
    for s in sentences_of(txt, limit=int(len(txt) * 0.6)):
        if re.search(r'\bcustomers?\b', s, re.I) and re.search(
                r'(accounted for|represent(ed)?|top (ten|\d+)|largest|no single|concentrat|include)', s, re.I):
            if re.search(r'\d', s):
                out.append(s)
        if len(out) >= 3:
            break
    return out


def extract_share(txt):
    """공시된 매출 비중만 — 'X accounted for N% of (our )?(total )?(net )?revenue'."""
    out = []
    BAD_SUBJ = re.compile(r'(expenditure|expense|research|cost|tax|employees?|sales and marketing|'
                          r'investment|capital|debt|borrowing)', re.I)
    for m in re.finditer(r'([A-Z][A-Za-z0-9&\.\- ]{2,40})\s+(?:accounted for|represented|generated|contributed)\s+'
                         r'(?:approximately\s+)?(\d{1,3}(?:\.\d+)?)\s*%\s+of\s+(?:our\s+|the group[\u2019\']?s\s+)?'
                         r'(?:total\s+|consolidated\s+)?(?:net\s+)?(?:revenue|sales|turnover)', txt, re.I):
        nm = m.group(1).strip(' .,')
        share = float(m.group(2))
        if nm.lower() in GENERIC_PROD or len(nm) < 3 or BAD_SUBJ.search(nm):
            continue
        out.append({'name': nm, 'sharePct': share, 'quote': m.group(0)[:200]})
        if len(out) >= 6:
            break
    return out


def item4_section(txt):
    """Item 4 본문(표준 20-F) — 목차·상호참조 페이지는 본문 길이로 걸러낸다."""
    best, best_score = '', -1
    for m in list(ITEM4.finditer(txt))[:14]:
        cand = txt[m.end():m.end() + 120000]
        em = ITEM4_END.search(cand)
        if em and em.start() > 1500:
            cand = cand[:em.start()]
        if len(cand) < 1200:
            continue
        # 사업 부문처럼 보이는가 (Item 4 = Information on the Company)
        if not re.search(r'(Business Overview|History and Development|Organizational Structure|'
                         r'Information on the Company|Principal Activities|Our Business)', cand[:20000], re.I):
            if cand[:20000].count(' we ') < 12:
                continue
        score = len(cand) - 4000 * cand[:4000].count('Item ') - 60000 * int('Risk Factors' in cand[:300])
        if score > best_score:
            best_score, best = score, cand
    return best.strip()


def item4_one(ticker, rec, scan_row):
    ann = (scan_row.get('lastAnnual') or {})
    out = {'ticker': ticker, 'cik': rec.get('cik'), 'name': rec.get('name'), 'status': 'ok'}
    if not ann or ann.get('form') not in ('20-F', '20-F/A', '40-F'):
        out['status'] = 'not_20f'
        return out
    out['filing'] = {'form': ann['form'], 'filed': ann.get('filed'), 'accession': ann.get('accession'),
                     'url': ann.get('url'), 'period': ann.get('period')}
    try:
        raw = cached_fetch(f'f20_{int(rec["cik"])}.htm', ann['url'], timeout=240, max_age=86400 * 21,
                           accept='text/html,*/*')
        html = raw.decode('utf-8', 'ignore')
    except Exception as e:
        out['status'] = 'doc_failed'
        out['error'] = repr(e)[:120]
        return out
    txt = doc_text(html)
    out['docChars'] = len(txt)
    name = (scan_row.get('secName') or rec.get('name') or '')
    body = item4_section(txt) if ann['form'] != '40-F' else ''
    out['item4Chars'] = len(body)
    scope = body if len(body) > 2000 else txt[:int(len(txt) * 0.22)]
    overview = pick_description(scope, name)
    out['overviewSource'] = 'Item 4' if len(body) > 2000 else '문서 앞부분(사업 개요 문장)'
    prods = pick_products(body if len(body) > 2000 else txt, name)
    out.update({
        'overview': [o['text'] for o in overview],
        'overviewWhy': [o.get('why') for o in overview],
        'products': [{'n': p} for p in prods],
        'markets': extract_markets(body if len(body) > 4000 else txt[:int(len(txt) * 0.5)]),
        'customers': extract_customers(body if len(body) > 4000 else txt[:int(len(txt) * 0.5)]),
        'shares': extract_share(body if len(body) > 4000 else txt[:int(len(txt) * 0.6)]),
        'website': scan_row.get('website') or '',
        'investorWebsite': scan_row.get('investorWebsite') or '',
        'excerpt': (body or txt)[:1200],
    })
    out['siteFromFiling'] = best_domain(txt, name)
    if not prods and not overview:
        out['status'] = 'no_content'
    return out


def cmd_item4(limit=0):
    real = load_real()
    us = real['usAll']
    uni = universe()
    types = jload(os.path.join(OUTDIR, 'entity-types.json'), {}).get('types') or {}
    scan = jload(os.path.join(OUTDIR, 'scan.json'), {}).get('rows') or {}
    path = os.path.join(OUTDIR, 'item4.json')
    doc = jload(path, {})
    rows = doc.get('rows') or {}
    cands = [t for t, s in scan.items()
             if t not in types and (s.get('lastAnnual') or {}).get('form') in ('20-F', '20-F/A', '40-F')]
    if limit:
        cands = cands[:limit]
    todo = [t for t in cands if t not in rows or rows[t].get('status') in ('doc_failed',)]
    log(f'· item4: {len(todo)} to fetch ({len(rows)} cached, {len(cands)} 20-F/40-F candidates)')
    lock = threading.Lock()
    n = {'i': 0}

    def one(t):
        r = item4_one(t, uni[t], scan.get(t) or {})
        with lock:
            rows[t] = r
            n['i'] += 1
            if n['i'] % 40 == 0:
                jdump(path, {'asOf': NOW, 'rows': rows})
                log(f'  {n["i"]}/{len(todo)}')

    with ThreadPoolExecutor(max_workers=4) as ex:
        list(ex.map(one, todo))
    jdump(path, {'asOf': NOW, 'rows': rows})
    ok = [r for r in rows.values() if r.get('products') or r.get('overview')]
    log('· item4 done', len(rows), 'with content', len(ok))


# ---------------------------------------------------------------- 5) IR cross-check
FAIL_HINTS = re.compile(r'\b(403|forbidden|access denied|robot|bot|captcha|attention required)\b', re.I)


def fetch_site(url, timeout=25):
    try:
        req = urllib.request.Request(url, headers={
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml', 'Accept-Language': 'en-US,en;q=0.9'})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            raw = r.read(3_000_000)
            return {'ok': True, 'code': r.status, 'url': r.geturl(), 'html': raw.decode('utf-8', 'ignore')}
    except urllib.error.HTTPError as e:
        return {'ok': False, 'code': e.code, 'error': f'HTTP {e.code}'}
    except Exception as e:
        return {'ok': False, 'code': 0, 'error': type(e).__name__}


def site_text(html):
    t = re.sub(r'<script.*?</script>|<style.*?</style>|<nav.*?</nav>|<footer.*?</footer>', ' ', html,
               flags=re.S | re.I)
    t = re.sub(r'<[^>]+>', ' ', t)
    t = _html.unescape(t)
    return re.sub(r'\s+', ' ', t)


def norm(s):
    return re.sub(r'[^a-z0-9 ]+', ' ', s.lower())


def prod_words(p):
    return [w for w in norm(p).split() if len(w) > 2]


ROLE_WORDS = (r'(provider|supplier|manufacturer|developer|designer|producer|operator|company|group|bank|'
              r'insurer|reinsurer|lender|retailer|distributor|maker|specialist|leader|innovator|platform|'
              r'airline|carrier|enterprise|franchisee|brewer|bottler|telecom|pharmaceutical|biopharma)')
BAD_DOMAIN = {'sec.gov', 'fasb.org', 'edgar.sec.gov', 'nyse.com', 'nasdaq.com', 'pcaobus.org', 'ifrs.org',
              'iosco.org', 'deloitte.com', 'pwc.com', 'kpmg.com', 'ey.com', 'ec.europa.eu', 'gov.uk',
              'europa.eu', 'oecd.org', 'worldbank.org', 'imf.org', 'bis.org', 'federalreserve.gov'}


def best_domain(txt, name):
    """공시 본문에 가장 많이 인용된 회사 도메인(회사명 토큰 포함 도메인 우대)."""
    from collections import Counter
    counts = Counter()
    for m in re.finditer(r'\b([a-z0-9][a-z0-9\-]{1,30})\.(com|net|org|co\.uk|de|nl|fr|se|ch|jp|kr|dk|ie|es|it|'
                         r'be|ca|il|in|com\.br|com\.tw|com\.cn|com\.au|eu|co\.jp|lu|no|fi|at|pl)\b',
                         txt[:400000], re.I):
        d = m.group(0).lower()
        if d in BAD_DOMAIN or d.endswith('sec.gov'):
            continue
        counts[d] += 1
    if not counts:
        return ''
    keys = [k.lower() for k in name_keys(name)]
    best, bestscore = '', -1
    for d, c in counts.most_common(40):
        s = c + (25 if any(k in d for k in keys) else 0)
        if s > bestscore:
            best, bestscore = d, s
    return best


def meta_desc(html):
    for pat in (r'<meta[^>]+name=["\u2019\']description["\u2019\'][^>]+content=["\u2019\']([^"\u2019\']{40,400})',
                r'<meta[^>]+content=["\u2019\']([^"\u2019\']{40,400})["\u2019\'][^>]+name=["\u2019\']description',
                r'<meta[^>]+property=["\u2019\']og:description["\u2019\'][^>]+content=["\u2019\']([^"\u2019\']{40,400})'):
        m = re.search(pat, html, re.I)
        if m:
            return re.sub(r'\s+', ' ', _html.unescape(m.group(1))).strip()
    return ''


def site_description(html, txt, name):
    """회사 사이트에서 사업 설명 문장 — meta description 또는 회사명 정의문."""
    d = meta_desc(html)
    if d and len(d) > 50 and not re.search(r'(cookie|newsletter|subscribe|privacy)', d, re.I):
        return {'text': d, 'why': 'meta description'}
    keys = name_keys(name)
    sents = re.split(r'(?<=[.!?])\s+', txt)
    for s in sents[:400]:
        s = s.strip()
        if not (40 < len(s) < 320):
            continue
        if not re.search(ROLE_WORDS, s, re.I):
            continue
        if keys and any(re.search(r'\b' + re.escape(k) + r'\b', s[:80], re.I) for k in keys):
            return {'text': s, 'why': '사이트 정의문'}
    for s in sents[:400]:
        s = s.strip()
        if 60 < len(s) < 320 and re.search(ROLE_WORDS, s, re.I) and re.match(r'^We\b', s):
            return {'text': s, 'why': '사이트 "We" 정의문'}
    return None


PROD_LINK = re.compile(r'(product|solution|what-we-do|our-business|portfolio|brand|service|business)', re.I)


BAD_LINK = re.compile(r'(code of conduct|privacy|contact|career|job|investor|news|press|about|legal|'
                      r'cookie|speak up|ethics|human rights|supplier|sustainab|esg|governance|report)', re.I)


def site_products(html, home_url):
    """제품/솔루션 페이지 링크 수집 — 제품 경로를 우선한다."""
    links = []
    for m in re.finditer(r'<a[^>]+href=["\u2019\']([^"\u2019\'#]+)["\u2019\'][^>]*>(.*?)</a>', html, re.I | re.S):
        href, label = m.group(1), re.sub(r'<[^>]+>', ' ', m.group(2))
        label = re.sub(r'\s+', ' ', _html.unescape(label)).strip()
        if len(label) < 3 or len(label) > 40:
            continue
        if not PROD_LINK.search(href) and not PROD_LINK.search(label):
            continue
        if href.startswith('mailto:') or href.startswith('javascript'):
            continue
        url = urllib.parse.urljoin(home_url, href)
        if urllib.parse.urlparse(url).netloc != urllib.parse.urlparse(home_url).netloc:
            continue
        if BAD_LINK.search(label) or BAD_LINK.search(href):
            continue
        if url not in [x[0] for x in links]:
            score = 3 if re.search(r'product', href, re.I) else (2 if re.search(r'product|solution', label, re.I) else 1)
            links.append((url, label, score))
        if len(links) >= 10:
            break
    links.sort(key=lambda x: -x[2])
    return [(u, l) for u, l, _ in links[:6]]


def product_names_from_page(html):
    """제품 페이지의 제목·목록 항목에서 제품명 후보."""
    out = []
    for m in re.finditer(r'<(h2|h3|h4|strong|b)[^>]*>(.*?)</\1>', html, re.I | re.S):
        t = re.sub(r'<[^>]+>', ' ', m.group(2))
        t = re.sub(r'\s+', ' ', _html.unescape(t)).strip(' .:|\u2013-')
        if 3 < len(t) <= 45 and 1 <= len(t.split()) <= 5 and re.match(r'^[A-Z0-9]', t):
            if t not in out and not re.search(r'\b(read more|learn more|contact|menu|search|home)\b', t, re.I):
                out.append(t)
    return out[:24]


def ir_one(ticker, rec, urec):
    out = {'ticker': ticker, 'status': 'done', 'checkedAt': NOW}
    name = rec.get('name') or ''
    domain = rec.get('siteFromFiling') or ''
    if domain in BAD_DOMAIN:
        domain = ''
    for cand in (rec.get('website'), rec.get('investorWebsite')):
        if cand and not domain:
            m = re.search(r'([a-z0-9][a-z0-9\-]{1,40}\.[a-z]{2,6}(?:\.[a-z]{2})?)', str(cand).lower())
            if m and m.group(1) not in BAD_DOMAIN:
                domain = m.group(1)
    out['domain'] = domain
    if not domain:
        out['status'] = 'no_site'
        out['reason'] = '20-F 본문·SEC 제출정보에 회사 도메인 없음'
        return out
    home = fetch_site('https://www.' + domain)
    if not home.get('ok'):
        home = fetch_site('https://' + domain)
    if not home.get('ok'):
        out['status'] = 'site_blocked'
        out['reason'] = f"{domain} 접속 실패({home.get('error')})"
        return out
    txt = site_text(home['html'])[:60000]
    desc = site_description(home['html'], txt, name)
    # 영어 페이지가 따로 있는 사이트는 영어판 우선 (설명 언어 통일)
    if not desc or len(re.findall(r'[^\x00-\x7f]', (desc or {}).get('text', ''))) > 25:
        for suffix in ('/en', '/en/', '/global/en', '/en/home'):
            r = fetch_site(home['url'].rstrip('/') + suffix)
            time.sleep(0.3)
            if r.get('ok'):
                d2 = site_description(r['html'], site_text(r['html'])[:60000], name)
                if d2:
                    desc = d2
                    break
    out['siteDesc'] = desc
    out['homeUrl'] = home['url']
    # 제품 페이지
    links = site_products(home['html'], home['url'])
    pages = [(home['url'], home['html'])]
    for url, label in links:
        if len(pages) >= 4:
            break
        r = fetch_site(url)
        time.sleep(0.3)
        if r.get('ok') and len(r['html']) > 2000:
            pages.append((r['url'], r['html']))
    prods_site = []
    for url, html in pages[1:]:
        if not re.search(r'(product|solution)', url, re.I):
            continue
        for p in product_names_from_page(html):
            if p not in [x['n'] for x in prods_site]:
                prods_site.append({'n': p, 'url': url})
    alltext = norm(' '.join(site_text(h) for _, h in pages))
    prods20 = [p['n'] for p in (rec.get('products') or [])]
    verified, only20f = [], []
    for p in prods20:
        ws = prod_words(p)
        if not ws:
            continue
        ratio = sum(1 for w in ws if w in alltext) / len(ws)
        (verified if ratio >= 0.6 else only20f).append({'n': p, 'hit': round(ratio, 2)})
    site_only = [p['n'] for p in prods_site
                 if not any(norm(p['n']) and prod_words(q) and
                            sum(1 for w in prod_words(q) if w in norm(p['n'])) / len(prod_words(q)) >= 0.6
                            for q in prods20)]
    out.update({'pages': [u for u, _ in pages], 'productsSite': prods_site[:12], 'siteOnly': site_only[:8],
                'products20f': prods20, 'verified': verified, 'only20f': only20f,
                'verifiedCount': len(verified), 'only20fCount': len(only20f), 'siteChars': len(alltext)})
    if not verified and not prods_site:
        out['status'] = 'site_no_match'
    if desc and rec.get('overview'):
        a = set(w for w in prod_words(rec['overview'][0]) if len(w) > 3)
        b = set(w for w in prod_words(desc['text']) if len(w) > 3)
        ov = len(a & b) / max(1, len(a))
        out['descOverlap'] = round(ov, 2)
        out['descMatch'] = '일치(2경로)' if ov >= 0.35 else '불일치'
    return out


def cmd_ir(limit=0, only=None):
    real = load_real()
    uni = universe()
    item4 = jload(os.path.join(OUTDIR, 'item4.json'), {}).get('rows') or {}
    path = os.path.join(OUTDIR, 'ir.json')
    doc = jload(path, {})
    rows = doc.get('rows') or {}
    targets = []
    for t, r in item4.items():
        if t in rows and rows[t].get('status') not in ('site_blocked',):
            if rows[t].get('status') in ('done', 'no_site', 'site_no_match'):
                continue
        targets.append(t)

    def pri(t):
        idx = (uni.get(t) or {}).get('indices') or []
        p = 0 if ('dow' in idx or 'sp500' in idx) else (1 if 'nasdaq' in idx else 2)
        return (p, -len(item4[t].get('products') or []), t)
    targets.sort(key=pri)
    if only:
        targets = [t for t in targets if t in only]
    if limit:
        targets = targets[:limit]
    log(f'· IR cross-check: {len(targets)} sites ({len(rows)} cached)')
    lock = threading.Lock()
    n = {'i': 0}

    def one(t):
        r = ir_one(t, item4[t], uni.get(t) or {})
        with lock:
            rows[t] = r
            n['i'] += 1
            if n['i'] % 20 == 0:
                jdump(path, {'asOf': NOW, 'rows': rows})
                log(f'  {n["i"]}/{len(targets)} done')

    with ThreadPoolExecutor(max_workers=5) as ex:
        list(ex.map(one, targets))
    jdump(path, {'asOf': NOW, 'rows': rows})
    log('· IR done', len(rows))



# ---------------------------------------------------------------- 6) merge
def m1(v):
    """원 단위 → 백만 단위(표시 통화 그대로, 환산 없음)."""
    if v is None:
        return None
    try:
        return round(float(v) / 1e6, 1)
    except Exception:
        return None


def year_series(series, years):
    return [m1((series or {}).get(str(y))) for y in years]


def build_fin(ex, ccy):
    yv = ex.get('series') or {}
    years = [y for y in YEARS]
    fin = {'years': years, 'unit': f'{ccy} 백만', 'currency': ccy}
    for k in ('revenue', 'op', 'net', 'equity', 'assets', 'eps'):
        fin[k] = year_series(yv.get(k), years) if k != 'eps' else [
            None if (yv.get('eps') or {}).get(str(y)) is None else round(yv['eps'][str(y)], 3) for y in years]
    chk = {'n': 0, 'ok': 0, 'failed': 0, 'failYears': [], 'derived': []}
    liab, eq, assets = dict(yv.get('liab') or {}), yv.get('equity') or {}, yv.get('assets') or {}
    rev, cogs, gross = dict(yv.get('revenue') or {}), yv.get('cogs') or {}, yv.get('gross') or {}
    alt = yv.get('revenue_alt') or {}
    # (a) 매출 − 매출원가 = 매출총이익: 어긋나면 매출원가·매출총이익을 싣지 않는다(값을 만들지 않음)
    drop_cogs, drop_gross = set(), set()
    for y in years:
        r, c, g = rev.get(str(y)), cogs.get(str(y)), gross.get(str(y))
        if r and c is not None and g is not None:
            if abs(r - c - g) <= abs(r) * 0.01:
                chk['n'] += 1
                chk['ok'] += 1
            else:
                drop_cogs.add(y)
                drop_gross.add(y)
                chk['failed'] += 1
                chk['failYears'].append(y)
    for y in drop_cogs:
        cogs.pop(str(y), None)
    for y in drop_gross:
        gross.pop(str(y), None)
    # (b) 매출 태그 2개 교차 확인
    for y in years:
        r, r2 = rev.get(str(y)), alt.get(str(y))
        if r and r2:
            if abs(r - r2) <= abs(r) * 0.02:
                chk['n'] += 1
                chk['ok'] += 1
            else:
                chk['failed'] += 1
                chk['altDiff'] = chk.get('altDiff', []) + [y]
    # (c) 자산 = 부채 + 자본 (부채 태그가 없으면 자산−자본으로 채운다)
    for y in years:
        a, l, e = assets.get(str(y)), liab.get(str(y)), eq.get(str(y))
        if a and l is None and e is not None:
            liab[str(y)] = a - e
            chk['derived'].append({'year': y, 'field': 'liab', 'from': 'assets-equity'})
            l = liab[str(y)]
        if a and l is not None and e is not None and a > 0:
            if abs(a - (l + e)) <= abs(a) * 0.01:
                chk['n'] += 1
                chk['ok'] += 1
            else:
                chk['failed'] += 1
                chk['failYears'].append(y)
                fin['equity'][years.index(y)] = None
    fin['revenue'] = year_series(rev, years)
    fin['cogs'] = year_series(cogs, years)
    fin['gross'] = year_series(gross, years)
    fin['cash'] = year_series(yv.get('cash'), years)
    fin['liab'] = year_series(liab, years)
    fin['cfo'] = year_series(yv.get('cfo'), years)
    fin['capex'] = year_series(yv.get('capex'), years)
    fin['inventory'] = year_series(yv.get('inventory'), years)
    fin['ar'] = year_series(yv.get('ar'), years)
    fin['div'] = year_series(yv.get('div'), years)
    fin['buyback'] = year_series(yv.get('buyback'), years)
    fin['chk'] = chk
    return fin


def extras_record(t, ex, name, ccy):
    """company-extras-us.json 원본 스키마(원 단위). collect_extras.py --build 가 백만 단위로 패킹한다."""
    yv = ex.get('series') or {}
    years = [str(y) for y in YEARS]

    def raw(key):
        return [(yv.get(key) or {}).get(str(y)) for y in YEARS]

    def rows(pairs):
        out = []
        for label, key in pairs:
            vals = raw(key)
            if all(v is None for v in vals):
                continue
            out.append({'k': label, 'v': vals})
        return out
    is_rows = rows([('매출액', 'revenue'), ('매출원가', 'cogs'), ('매출총이익', 'gross'),
                    ('영업이익', 'op'), ('당기순이익', 'net')])
    bs_rows = []
    liab_raw = raw('liab')
    if all(v is None for v in liab_raw):
        a_, e_ = raw('assets'), raw('equity')
        liab_raw = [(None if (a is None or e is None) else a - e) for a, e in zip(a_, e_)]
    for label, key in [('자산총계', 'assets'), ('부채총계', 'liab'), ('자본총계', 'equity'),
                       ('현금성자산', 'cash'), ('재고자산', 'inventory'), ('매출채권', 'ar')]:
        vals = liab_raw if key == 'liab' else raw(key)
        if all(v is None for v in vals):
            continue
        bs_rows.append({'k': label, 'v': vals, 'q': None})
    cf_rows = []
    cfo, capex = raw('cfo'), raw('capex')
    if any(v is not None for v in cfo):
        cf_rows.append({'k': '영업활동현금흐름', 'v': cfo})
    if any(v is not None for v in capex):
        cf_rows.append({'k': 'CAPEX', 'v': capex})
        fcf = [(None if (c is None or x is None) else c - x) for c, x in zip(cfo, capex)]
        if any(v is not None for v in fcf):
            cf_rows.append({'k': 'FCF', 'v': fcf})
    inv = next((v for v in reversed(raw('inventory')) if v), None)
    ar = next((v for v in reversed(raw('ar')) if v), None)
    revv = next((v for v in reversed(raw('revenue')) if v), None)
    dso = round(ar / revv * 365, 1) if (ar and revv) else None
    return {
        'name': name, 'unit': f'{ccy} 백만', 'periods': years,
        'qlabel': (ex.get('q') or {}).get('period'),
        'is': is_rows, 'bs': bs_rows, 'cf': cf_rows,
        'chk': {'n': (ex.get('_chk') or {}).get('n', 0), 'ok': (ex.get('_chk') or {}).get('ok', 0)},
        'lead': {'inventory': inv, 'invTurn': None, 'dso': dso},
        'cap': {}, 'cust': {'top': None, 'share': None},
        'src': 'SEC XBRL companyfacts (20-F/10-K · 보고 통화 그대로)',
    }


def merge_partial_ok(r):
    s = (r.get('series') or {})
    return bool(s.get('revenue') or s.get('assets'))


BAD_PROD_APP = re.compile(r'\b(did|does|do|is|are|was|were|will|would|has|have|had|can|could|provides?|'
                          r'offers?|includes?|collect|engage[sd]?|arrangements?|contractual|wfoes?|however|'
                          r'therefore|inc\.?|ltd\.?|llc|plc|gmbh|corp\.?)\b', re.I)
BAD_SITE_PROD = re.compile(r'(\?|[0-9%]|^(why|how|what|who|where|explore|discover|learn|contact|about|our|the|'
                           r'products?|services?|solutions?|english|deutsch|espa|fran|日本|中国|한국|australia|'
                           r'canada|india|europe|global|usa|uk)\b|best seller|deals?$|how it works|features?$|'
                           r'description|learn more|read more|view all|see all|contact|about us|our (story|team)|'
                           r'news|careers?|menu|search|home|investor|download|password|privacy|cookie|'
                           r'and services|or any|or our)', re.I)


PROD_NOUN = re.compile(r'\b(systems?|devices?|platforms?|solutions?|services?|products?|series|line|kit|'
                       r'modules?|apis?|engines?|tools?|apps?|cloud|software|hardware|sensors?|equipment|'
                       r'technology|technologies|networks?|suite|instruments?)\b', re.I)


def clean_site_product(p):
    p = clean_product(p)
    if not p or BAD_SITE_PROD.search(p):
        return None
    if not PROD_NOUN.search(p):
        return None
    return p


PROD_BLACK = {'directors', 'board', 'board of directors', 'ceo', 'cfo', 'employees', 'subsidiaries',
              'shareholders', 'corporate profile', 'sec filings', 'announcements', 'customers',
              'suppliers', 'management', 'advisory board', 'science', 'research', 'filter', 'home',
              'menu', 'news', 'careers', 'contact', 'prc subsidiaries', 'financial products'}


def clean_product(p):
    p = re.sub(r'\s+', ' ', str(p or '')).strip(' .;:,\u2019\u2018\'"()')
    if p.lower() in PROD_BLACK:
        return None
    if not (2 < len(p) <= 45) or len(p.split()) > 5:
        return None
    if BAD_PROD_APP.search(p) or re.search(r'\d{4}', p):
        return None
    if p.lower() in GENERIC_PROD:
        return None
    return p


def good_desc(text, name):
    """사업 설명으로 쓸 수 있는 문장인가 — 회사명/We로 시작하고 업종 역할 명사가 있어야 한다."""
    if not text or len(text) < 55:
        return False
    if re.search(r'(pcaob|public accounting firm|cookie|newsletter|subscribe|privacy policy|'
                 r'discharge from liability|safe harbor)', text, re.I):
        return False
    keys = name_keys(name)
    head = text[:110]
    has_role = bool(re.search(ROLE_WORDS, text, re.I))
    starts_named = any(re.search(r'\b' + re.escape(k) + r'\b', head, re.I) for k in keys)
    starts_we = bool(re.match(r'^(We|The Company|The Group|Our company)\b', text, re.I))
    return has_role and (starts_named or starts_we)


def has_fin_entry(e):
    f = (e or {}).get('fin') or {}
    for k in ('revenue', 'assets'):
        if any(v is not None for v in (f.get(k) or [])):
            return True
    return False


def cmd_merge(dry=False):
    real = load_real()
    us = real['usAll']
    # 이전에 이 스크립트가 넣은 항목은 최신 수집 결과로 다시 만든다(멱등).
    prev_added = jload(os.path.join(OUTDIR, 'added.json'), {}).get('tickers') or []
    for t in prev_added:
        us.pop(t, None)
    uni = universe()
    scan = jload(os.path.join(OUTDIR, 'scan.json'), {}).get('rows') or {}
    facts = jload(os.path.join(OUTDIR, 'facts.json'), {}).get('rows') or {}
    types = jload(os.path.join(OUTDIR, 'entity-types.json'), {}).get('types') or {}
    item4 = jload(os.path.join(OUTDIR, 'item4.json'), {}).get('rows') or {}
    ir = jload(os.path.join(OUTDIR, 'ir.json'), {}).get('rows') or {}

    added, added_ifrs, added_usgaap, skipped = [], [], [], []
    extras_new = {}
    today = NOW
    for t, ex in facts.items():
        if t in us or t in types:
            continue
        if not merge_partial_ok(ex):
            continue
        u = uni.get(t) or {}
        srow = scan.get(t) or {}
        ccy = ex.get('currency') or 'USD'
        fin = build_fin(ex, ccy)
        entry = {
            'cik': ex.get('cik') or u.get('cik'), 'name': u.get('name') or ex.get('name'),
            'exch': u.get('exchange') or 'Nasdaq', 'sic': srow.get('sic') or '',
            'fin': fin, 'q': ex.get('q'), 'unitScaled': 1, 'currency': ccy,
            'reportCcy': ccy,
            'src': 'SEC XBRL companyfacts (%s · %s)' % ((srow.get('lastAnnual') or {}).get('form') or '10-K/20-F', ccy),
            'asOf': (srow.get('lastAnnual') or {}).get('filed') or today,
        }
        # 사업 설명·품목: 20-F(1차 공시) + 회사 IR 2경로
        i4 = item4.get(t) or {}
        irr = ir.get(t) or {}
        site = (irr.get('siteDesc') or {})
        ov = [x for x in (i4.get('overview') or []) if good_desc(x, entry['name'])]
        if site.get('text') and len(site['text']) > 60:
            entry['business'] = {'text': site['text'], 'url': irr.get('homeUrl') or '',
                                 'filed': '', 'form': 'company IR', 'sourceGrade': 'primary',
                                 'from': 'IR(회사 공식 사이트)'}
            if ov:
                entry['business20f'] = {'text': ov[0], 'url': (i4.get('filing') or {}).get('url'),
                                        'form': (i4.get('filing') or {}).get('form') or '20-F',
                                        'filed': (i4.get('filing') or {}).get('filed')}
        elif ov:
            entry['business'] = {'text': ov[0], 'url': (i4.get('filing') or {}).get('url') or '',
                                 'form': (i4.get('filing') or {}).get('form') or '20-F',
                                 'filed': (i4.get('filing') or {}).get('filed') or '',
                                 'sourceGrade': 'primary', 'from': '20-F Item 4'}
        # 제품: 20-F 목록 + 사이트 목록, 검증 상태 표시
        prods = []
        ver = {p['n']: p for p in (irr.get('verified') or [])}
        only20 = {p['n'] for p in (irr.get('only20f') or [])}
        for p in (i4.get('products') or []):
            n = clean_product(p.get('n'))
            if not n:
                continue
            state = '일치(2경로)' if n in ver else ('20-F만' if n in only20 else None)
            prods.append({'n': n, 'source': '20-F Item 4', 'sourceGrade': 'primary',
                          'sourceUrl': (i4.get('filing') or {}).get('url'),
                          'asOf': (i4.get('filing') or {}).get('filed'), 'verify': state})
        for p in (irr.get('productsSite') or [])[:6]:
            n = clean_site_product(p.get('n'))
            if not n or any(x['n'].lower() == n.lower() for x in prods):
                continue
            prods.append({'n': n, 'source': '회사 IR 제품 페이지', 'sourceGrade': 'primary',
                          'sourceUrl': p.get('url'), 'asOf': irr.get('checkedAt'), 'verify': 'IR만'})
        if prods:
            entry['products'] = prods[:10]
            entry['productGrade'] = 'primary'
        if irr.get('status'):
            entry['irCheck'] = {'status': irr.get('status'), 'domain': irr.get('domain'),
                                'verified': irr.get('verifiedCount'), 'only20f': irr.get('only20fCount'),
                                'descMatch': irr.get('descMatch'), 'reason': irr.get('reason')}
        us[t] = entry
        added.append(t)
        form = (srow.get('lastAnnual') or {}).get('form')
        (added_ifrs if form in ('20-F', '20-F/A', '40-F') else added_usgaap).append(t)
        ex['_chk'] = fin.get('chk') or {}
        extras_new[t] = extras_record(t, ex, entry['name'], ccy)

    # ---- 기존 usAll(이미 재무가 있던 ADR)에도 20-F Item 4·IR 사업설명/품목을 붙인다 (재무는 건드리지 않음)
    enriched = 0
    for t, e in us.items():
        if t in added:
            continue
        i4 = item4.get(t) or {}
        irr = ir.get(t) or {}
        if not i4 and not irr:
            continue
        name = e.get('name') or (uni.get(t) or {}).get('name') or ''
        site = (irr.get('siteDesc') or {})
        ov = [x for x in (i4.get('overview') or []) if good_desc(x, name)]
        if site.get('text') and len(site['text']) > 60:
            e['business'] = {'text': site['text'], 'url': irr.get('homeUrl') or '', 'filed': '',
                             'form': 'company IR', 'sourceGrade': 'primary', 'from': 'IR(회사 공식 사이트)'}
            if ov:
                e['business20f'] = {'text': ov[0], 'url': (i4.get('filing') or {}).get('url'),
                                    'form': (i4.get('filing') or {}).get('form') or '20-F',
                                    'filed': (i4.get('filing') or {}).get('filed')}
        elif ov:
            e['business'] = {'text': ov[0], 'url': (i4.get('filing') or {}).get('url') or '',
                             'form': (i4.get('filing') or {}).get('form') or '20-F',
                             'filed': (i4.get('filing') or {}).get('filed') or '',
                             'sourceGrade': 'primary', 'from': '20-F Item 4'}
        prods = []
        ver = {p['n'] for p in (irr.get('verified') or [])}
        only20 = {p['n'] for p in (irr.get('only20f') or [])}
        for p in (i4.get('products') or []):
            n = clean_product(p.get('n'))
            if not n:
                continue
            prods.append({'n': n, 'source': '20-F Item 4', 'sourceGrade': 'primary',
                          'sourceUrl': (i4.get('filing') or {}).get('url'),
                          'asOf': (i4.get('filing') or {}).get('filed'),
                          'verify': '일치(2경로)' if n in ver else ('20-F만' if n in only20 else None)})
        for p in (irr.get('productsSite') or [])[:6]:
            n = clean_site_product(p.get('n'))
            if not n or any(x['n'].lower() == n.lower() for x in prods):
                continue
            prods.append({'n': n, 'source': '회사 IR 제품 페이지', 'sourceGrade': 'primary',
                          'sourceUrl': p.get('url'), 'asOf': irr.get('checkedAt'), 'verify': 'IR만'})
        if prods and not (e.get('products') or []):
            e['products'] = prods[:10]
            e['productGrade'] = 'primary'
        elif prods:
            have = {x.get('n','').lower() for x in (e.get('products') or [])}
            e['products'] = (e.get('products') or []) + [x for x in prods if x['n'].lower() not in have][:6]
        if irr.get('status'):
            e['irCheck'] = {'status': irr.get('status'), 'domain': irr.get('domain'),
                            'verified': irr.get('verifiedCount'), 'only20f': irr.get('only20fCount'),
                            'descMatch': irr.get('descMatch'), 'reason': irr.get('reason')}
        enriched += 1

    # ---- 커버리지 분해
    nonop = {}
    for t, v in types.items():
        nonop.setdefault(v['type'], []).append(t)
    nonop_set = set(types)
    universe_total = len(uni)
    warrantUnit = sum(len(nonop.get(k, [])) for k in ('warrant', 'unit', 'right'))
    spacTrust = sum(len(nonop.get(k, [])) for k in ('spac', 'trust'))
    operating = universe_total - warrantUnit - spacTrust - len(nonop.get('fund', []))
    matched = [t for t in uni if t in us and has_fin_entry(us[t])]
    matched_operating = [t for t in matched if t not in nonop_set]
    operating_missing = [t for t in uni if t not in nonop_set and not (t in us and has_fin_entry(us[t]))]
    fin_any = [t for t in uni if t in us and ((us[t].get('fin') or {}).get('revenue') and
                                              any(v is not None for v in us[t]['fin']['revenue']))]
    by_form = {'20-F': 0, '10-K': 0, 'unknown': 0}
    for t in matched:
        f = ((scan.get(t) or {}).get('lastAnnual') or {}).get('form')
        by_form['20-F' if f in ('20-F', '20-F/A', '40-F') else ('10-K' if f == '10-K' else 'unknown')] += 1
    missing = []
    for t, u in uni.items():
        if t in nonop_set:
            continue
        if t in us and has_fin_entry(us[t]):
            continue
        r = facts.get(t) or {}
        srow = scan.get(t) or {}
        if r.get('status') == 'no_currency_facts':
            why = 'SEC XBRL companyfacts에 재무 태그 없음(비상장·셸·ADRs 전용 CIK 등)'
        elif r.get('status') == 'no_financial_facts':
            why = 'SEC XBRL에 재무 항목 미제출'
        elif r.get('status') == 'fetch_failed':
            why = 'companyfacts 수집 실패'
        elif not srow.get('lastAnnual'):
            why = '연차보고서(10-K·20-F) 미제출 — SEC XBRL 없음'
        else:
            why = '재무 항목 없음'
        missing.append({'ticker': t, 'name': u.get('name'), 'cik': u.get('cik'), 'reason': why})
    adr_total = sum(1 for t in uni if ((scan.get(t) or {}).get('lastAnnual') or {}).get('form') in
                    ('20-F', '20-F/A', '40-F'))
    adr_with_fin = sum(1 for t in uni if t in us and has_fin_entry(us[t]) and
                       ((scan.get(t) or {}).get('lastAnnual') or {}).get('form') in ('20-F', '20-F/A', '40-F'))
    adr_list = [t for t in uni if ((scan.get(t) or {}).get('lastAnnual') or {}).get('form') in
                ('20-F', '20-F/A', '40-F')]
    adr_20f_desc = sum(1 for t in adr_list if (us.get(t, {}).get('business') or {}).get('from', '').startswith('20-F'))
    adr_ir_desc = sum(1 for t in adr_list if (us.get(t, {}).get('business') or {}).get('from', '').startswith('IR'))
    adr_prod = sum(1 for t in adr_list if us.get(t, {}).get('products'))
    adr_2way = sum(1 for t in adr_list if any(p.get('verify') == '일치(2경로)'
                                              for p in (us.get(t, {}).get('products') or [])))
    desc_mismatch = [t for t in adr_list if (ir.get(t) or {}).get('descMatch') == '불일치']

    cov = jload(COVERAGE, {})
    cov['asOf'] = today
    us_cov = cov.get('us') or {}
    us_cov.update({
        'universeTotal': universe_total,
        'operating': operating,
        'spacTrust': spacTrust,
        'warrantsUnits': warrantUnit,
        'fundProducts': len(nonop.get('fund', [])),
        'matchedFin': len(matched_operating),
        'matchedFinAll': len(matched),
        'matchedWithRevenue': len(fin_any),
        'matchedByForm': by_form,
        'ifrsFin': by_form['20-F'],
        'usGaapFin': by_form['10-K'],
        'stillMissing': missing,
        'adr': {'total': adr_total, 'withFin': adr_with_fin, 'businessDesc': adr_20f_desc + adr_ir_desc,
                'item4Desc': adr_20f_desc, 'irDesc': adr_ir_desc, 'withProducts': adr_prod,
                'twoWay': adr_2way, 'descMismatch': len(desc_mismatch)},
        'nonOperating': {k: len(v) for k, v in nonop.items()},
        'addedThisRun': {'total': len(added), 'ifrs': len(added_ifrs), 'usGaap': len(added_usgaap)},
    })
    prev_known = '미국 나스닥 일부 종목은 SEC XBRL 매출 미제출(SPAC·개발단계 바이오·펀드)로 재무 미확인'
    gaps = [g for g in (cov.get('knownGaps') or []) if g != prev_known]
    gaps.insert(0, 'NYSE 전용 상장 ADR(TSM·NVO·SAP·AZN 등)은 유니버스(나스닥+S&P500+다우)에 포함되지 않음 — 유니버스 확장은 별도 작업')
    gaps.insert(1, '20-F Item 4가 연차보고서형(항목 구조 없음)인 회사는 회사 IR로만 사업 설명 확보 — 20-F 문장 미확보 사유를 레코드에 남김')
    cov['knownGaps'] = gaps
    if dry:
        log('dry', len(added), 'added;', len(matched), 'matched')
        return
    # ---- write company-data.js
    real['usAll'] = us
    real['meta']['counts']['usAll'] = len(us)
    real['meta']['counts']['usUniverse'] = universe_total
    real['meta']['mergedAt'] = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
    real['meta']['coverage']['us']['companies'] = len(us)
    real['meta']['entityTypes'] = {t: {'type': v['type'], 'reason': v['reason']} for t, v in types.items()}
    real['meta']['noFin'] = {m['ticker']: m['reason'] for m in missing}
    js = ('/* generated by scripts/build_company_data.py + scripts/merge_universe.py + scripts/collect_adr_ifrs.py'
          ' — do not edit */\nwindow.SRS_REAL=' + json.dumps(real, ensure_ascii=False, separators=(',', ':')) + ';\n')
    open(DATA, 'w', encoding='utf-8').write(js)
    log('written', DATA, '%.2f MB' % (len(js) / 1024 / 1024), '| 설명·품목 보강(기존 종목)', enriched)
    # ---- extras
    ex_us = jload(os.path.join(ROOT, 'data', 'company-extras-us.json'), {'asOf': today, 'companies': {}})
    ex_us.setdefault('companies', {}).update(extras_new)
    ex_us['asOf'] = ex_us.get('asOf') or today
    jdump(os.path.join(ROOT, 'data', 'company-extras-us.json'), ex_us)
    log('extras-us records', len(extras_new), 'total', len(ex_us['companies']))
    jdump(os.path.join(OUTDIR, 'added.json'), {'asOf': today, 'tickers': added,
                                               'ifrs': added_ifrs, 'usGaap': added_usgaap})
    jdump(COVERAGE, cov)
    log('coverage written: universe', universe_total, 'operating', operating, 'matchedFin', len(matched_operating),
        'operatingMissing', len(operating_missing))


# ---------------------------------------------------------------- status
def cmd_status():
    for name in ('scan', 'facts', 'item4', 'ir'):
        d = jload(os.path.join(OUTDIR, f'{name}.json'), {})
        rows = d.get('rows') or {}
        from collections import Counter
        c = Counter(r.get('status') for r in rows.values())
        extra = ''
        if name == 'facts':
            extra = f" rev={sum(1 for r in rows.values() if (r.get('series') or {}).get('revenue'))}"
        if name == 'item4':
            extra = (f" prod={sum(1 for r in rows.values() if r.get('products'))}"
                     f" overview={sum(1 for r in rows.values() if r.get('overview'))}")
        if name == 'ir':
            extra = (f" 2way={sum(1 for r in rows.values() if r.get('verifiedCount'))}"
                     f" only20f={sum(1 for r in rows.values() if r.get('only20fCount'))}")
        print(name, len(rows), dict(c), extra)

    types = jload(os.path.join(OUTDIR, 'entity-types.json'), {}).get('types') or {}
    from collections import Counter
    print('types', dict(Counter(v['type'] for v in types.values())))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--scan', action='store_true')
    ap.add_argument('--classify', action='store_true')
    ap.add_argument('--facts', action='store_true')
    ap.add_argument('--item4', action='store_true')
    ap.add_argument('--ir', action='store_true')
    ap.add_argument('--merge', action='store_true')
    ap.add_argument('--status', action='store_true')
    ap.add_argument('--dry', action='store_true')
    ap.add_argument('--limit', type=int, default=0)
    ap.add_argument('--all', action='store_true', help='scan: 유니버스 전체(이미 재무가 있는 종목 포함)')
    args = ap.parse_args()
    if args.scan:
        cmd_scan(args.limit, only_missing=not args.all)
    if args.classify:
        classify()
    if args.facts:
        cmd_facts(args.limit)
    if args.item4:
        cmd_item4(args.limit)
    if args.ir:
        cmd_ir(args.limit)
    if args.merge:
        cmd_merge(dry=getattr(args, 'dry', False))
    if args.status:
        cmd_status()


if __name__ == '__main__':
    main()
