#!/usr/bin/env python3
"""국내 상장 전 종목(코피·코스닥) 기업 데이터 배치 수집기.

종목당 요청 4건 (모두 네이버금융 공개 화면, 키 불필요)
  1) c1010001.aspx   기업개요 원문 · 시세 · 시가총액 · PER/PBR/EV·EBITDA · 컨센서스
  2) ajax/cF1001.aspx 주요재무정보 — 연간 3개년 + 최근 분기 (자산·부채·자본·현금흐름 포함)
  3) c1020001.aspx   주요제품 매출구성 (제품명·구성비)
  4) m.stock API integration — 동일업종 피어 · 컨센서스 · 증권사 리포트 목록

원칙
  · 페이지에 적힌 값만 옮긴다. 없는 값은 null(미확인). 추정·보간·창작 금지.
  · 종목당 0.8~1.2초 지연, 4워커, 실패는 2회 재시도 후 `수집 실패`로 기록.
  · 결과 캐시(.cache/kr/{code}.json)로 재개 가능. 배치마다 진행 로그 기록.

사용
  python3 scripts/collect_kr.py --pilot 20
  python3 scripts/collect_kr.py --limit 200 --offset 0
  python3 scripts/collect_kr.py --all
  python3 scripts/collect_kr.py --status
"""
import argparse
import json
import os
import random
import re
import sys
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kr_parse as K

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
CACHE = os.path.join(ROOT, '.cache', 'kr')
OUT = os.path.join(ROOT, 'data', 'companies-kr.json')
PRODUCTS = os.path.join(ROOT, 'data', 'companies-products.json')
LOG = os.path.join(ROOT, 'data', 'kr-collect-log.json')
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36'
ENC = 'RWNIVjl5VmJhS0ZzanQzQmlHREFKQT09'
TODAY = time.strftime('%Y-%m-%d')
_lock = threading.Lock()


def log(*a):
    print(*a, flush=True)


def http(url, ua=UA, timeout=45, tries=3):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': ua, 'Referer': 'https://stock.naver.com/',
                                                       'Accept-Language': 'ko-KR,ko;q=0.9'})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                raw = r.read()
            try:
                return raw.decode('utf-8')
            except UnicodeDecodeError:
                return raw.decode('euc-kr', 'ignore')
        except Exception as e:
            last = e
            time.sleep(1.5 * (i + 1))
    raise last


def load_json(path, default):
    if os.path.exists(path):
        try:
            return json.load(open(path, encoding='utf-8'))
        except Exception:
            return default
    return default


def save_json(path, obj):
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(tmp, path)


# ------------------------------------------------------------------ universe
def universe(refresh=False):
    path = os.path.join(CACHE, 'universe.json')
    if os.path.exists(path) and not refresh:
        age = time.time() - os.path.getmtime(path)
        if age < 86400 * 1:
            return json.load(open(path, encoding='utf-8'))
    rows = []
    for market in ('KOSPI', 'KOSDAQ'):
        page = 1
        while page <= 40:
            u = f'https://m.stock.naver.com/api/stocks/marketValue/{market}?page={page}&pageSize=100'
            d = json.loads(http(u, ua=UA, timeout=40))
            stocks = d.get('stocks') or []
            if not stocks:
                break
            for s in stocks:
                if s.get('stockEndType') != 'stock':
                    continue
                code = s.get('itemCode')
                if not code or not re.match(r'^\d{6}$', code):
                    continue
                rows.append({'code': code, 'name': s.get('stockName'), 'market': market,
                             'price': K.num(s.get('closePrice')),
                             'marketValue': K.num(s.get('marketValue')),
                             'tradedAt': (s.get('localTradedAt') or '')[:10]})
            total = d.get('totalCount') or 0
            if page * 100 >= total:
                break
            page += 1
            time.sleep(0.25)
    seen, out = set(), []
    for r in rows:
        if r['code'] in seen:
            continue
        seen.add(r['code'])
        out.append(r)
    os.makedirs(CACHE, exist_ok=True)
    save_json(path, out)
    log(f'· universe {len(out)} stocks (KOSPI/KOSDAQ, stockEndType=stock)')
    return out


def classify(name, title):
    n = name or ''
    if '스팩' in n or '기업인수목적' in n:
        return 'spac'
    if n.endswith('리츠') or '부동산투자회사' in n:
        return 'reit'
    if 'ETF' in (title or '') or 'ETN' in (title or ''):
        return 'etf'
    return 'stock'


# ------------------------------------------------------------------ one stock
def fetch_stock(row, refresh=False):
    code, name, market = row['code'], row['name'], row['market']
    cpath = os.path.join(CACHE, f'{code}.json')
    if os.path.exists(cpath) and not refresh:
        try:
            rec = json.load(open(cpath, encoding='utf-8'))
            if rec.get('_v') == 2 and rec.get('status') in ('ok', 'not_applicable'):
                return rec
        except Exception:
            pass
    rec = {'code': code, 'name': name, 'market': market, 'status': 'fail', '_v': 2,
           'checkedAt': TODAY, 'kind': 'stock'}
    try:
        # 1) 기업개요 + 시세 + 투자지표
        html1 = http(f'https://navercomp.wisereport.co.kr/v3/company/c1010001.aspx?cmp_cd={code}&theme=light&cn=')
        page = K.parse_page(html1, code)
        rec['kind'] = classify(page.get('name') or name, page.get('title'))
        if rec['kind'] == 'etf':
            rec['status'] = 'not_applicable'
            save_json(cpath, rec)
            return rec
        rec['page'] = page
        # 2) 재무제표
        html2 = http(f'https://navercomp.wisereport.co.kr/v3/company/ajax/cF1001.aspx?cmp_cd={code}&fin_typ=0&freq_typ=A&encparam={ENC}')
        fin = K.parse_financials(html2)
        if fin:
            rec['fin'] = fin['fin']
            rec['quarterly'] = fin['quarterly']
        # 3) 주요제품 매출구성
        html3 = http(f'https://navercomp.wisereport.co.kr/v3/company/c1020001.aspx?cmp_cd={code}&theme=light&cn=')
        rec['productsTable'] = parse_product_table(html3)
        # 4) 동일업종·컨센서스·리포트
        rec['integration'] = parse_integration(code)
        rec['status'] = 'ok'
    except Exception as e:
        rec['status'] = 'fail'
        rec['error'] = repr(e)[:180]
    save_json(cpath, rec)
    return rec


def parse_product_table(html):
    from bs4 import BeautifulSoup
    soup = BeautifulSoup(html, 'lxml')
    for t in soup.find_all('table'):
        txt = t.get_text(' ', strip=True)
        if '제품명' in txt and '구성비' in txt:
            rows = []
            for tr in t.find_all('tr'):
                cells = [re.sub(r'\s+', ' ', c.get_text(' ', strip=True)).strip() for c in tr.find_all(['th', 'td'])]
                if len(cells) >= 2 and cells[0] and cells[0] != '제품명':
                    share = K.num(cells[1])
                    if cells[0] not in ('합계', '계'):
                        rows.append({'n': cells[0], 'share': share})
            return rows[:10]
    return []


def parse_integration(code):
    try:
        d = json.loads(http(f'https://m.stock.naver.com/api/stock/{code}/integration', ua=UA, timeout=30))
    except Exception:
        return {}
    infos = {i.get('code'): i.get('value') for i in (d.get('totalInfos') or [])}
    cns = d.get('consensusInfo') or {}
    return {
        'industryCode': d.get('industryCode') or '',
        'peers': [{'code': p.get('itemCode'), 'name': p.get('stockName')}
                  for p in (d.get('industryCompareInfo') or []) if p.get('itemCode')][:8],
        'consensus': cns,
        'reports': [{'title': r.get('tit'), 'broker': r.get('bnm'), 'date': r.get('wdt')}
                    for r in (d.get('researches') or [])][:6],
        'infos': {k: infos.get(k) for k in ('marketValue', 'per', 'eps', 'cnsPer', 'cnsEps', 'pbr', 'bps',
                                            'dividendYieldRatio', 'dividend', 'highPriceOf52Weeks',
                                            'lowPriceOf52Weeks', 'foreignRate', 'lastClosePrice')},
        'description': (d.get('description') or '').strip(),
    }


# ------------------------------------------------------------------ assemble
FIN_KEYS = ('revenue', 'op', 'net', 'opm', 'roe', 'debt', 'per', 'pbr', 'bps', 'eps', 'assets', 'liab', 'equity', 'cashOp')


def _round(v):
    if v is None:
        return None
    try:
        f = float(v)
    except Exception:
        return v
    return int(f) if abs(f - round(f)) < 1e-9 and abs(f) < 1e15 else round(f, 2)


def _arr(a):
    return [_round(x) for x in (a or [])]


def trim_fin(fin):
    if not fin:
        return None
    out = {'cols': fin.get('cols'), 'consensus': fin.get('consensus'), 'unit': fin.get('unit')}
    for k in FIN_KEYS:
        if k in fin:
            out[k] = _arr(fin[k])
    out['source'] = fin.get('source')
    return out


def trim_q(q):
    if not q:
        return None
    out = {'cols': q.get('cols')}
    for k in ('revenue', 'op', 'net', 'opm'):
        if q.get(k):
            out[k] = _arr(q[k])
    return out


def build_entry(rec):
    """엔진(window.SRS_REAL)이 읽는 형태로 정리."""
    if rec.get('status') != 'ok':
        return None
    p = rec.get('page') or {}
    q = p.get('quote') or {}
    ind = p.get('indicators') or {}
    it = rec.get('integration') or {}
    infos = it.get('infos') or {}
    fin = rec.get('fin') or {}
    products_table = rec.get('productsTable') or []
    overview = [b for b in (p.get('overview') or []) if b and '해당 자료가 없습니다' not in b][:4]
    # 컨센서스: 기업개요 페이지 우선, 없으면 integration
    cons = p.get('consensus') or {}
    cns = it.get('consensus') or {}
    target = cons.get('priceTargetMean') or cns.get('priceTargetMean')
    recomm = cons.get('recommMean') or cns.get('recommMean')
    entry = {
        'market': rec['market'], 'currency': 'KRW', 'country': 'KR',
        'name': p.get('name') or rec['name'], 'code': rec['code'],
        'kind': rec.get('kind', 'stock'),
        'price': q.get('price') or K.num(infos.get('lastClosePrice')),
        'marketCap': q.get('marketCap') or '',
        'per': ind.get('per') if ind.get('per') is not None else K.num(infos.get('per')),
        'eps': ind.get('eps') if ind.get('eps') is not None else K.num(infos.get('eps')),
        'cnsPer': K.num(infos.get('cnsPer')), 'cnsEps': K.num(infos.get('cnsEps')),
        'pbr': ind.get('pbr') if ind.get('pbr') is not None else K.num(infos.get('pbr')),
        'bps': ind.get('bps') if ind.get('bps') is not None else K.num(infos.get('bps')),
        'evEbitda': ind.get('evEbitda'), 'pcr': ind.get('pcr'),
        'divYield': ind.get('divYield') if ind.get('divYield') is not None else K.num(infos.get('dividendYieldRatio')),
        'dps': ind.get('dps') if ind.get('dps') is not None else K.num(infos.get('dividend')),
        'high52': q.get('high52') or K.num(infos.get('highPriceOf52Weeks')),
        'low52': q.get('low52') or K.num(infos.get('lowPriceOf52Weeks')),
        'foreignRate': q.get('foreignRate') or (infos.get('foreignRate') or ''),
        'shares': q.get('shares'),
        'industryCode': it.get('industryCode') or '',
        'industryPeers': [x['code'] for x in (it.get('peers') or []) if x.get('code')],
        'peerBasis': 'naver-industry',
        'consensus': {'priceTargetMean': target, 'recommMean': recomm,
                      'createDate': (cns.get('createDate') or '')},
        'reports': (it.get('reports') or [])[:3],
        'overview': [o[:240] for o in overview[:3]],
        'overviewBasis': p.get('overviewBasis'),
        'description': (overview[0][:300] if overview else None),
        'fin': trim_fin(fin) or None,
        'quarterly': trim_q(rec.get('quarterly')),
        'segments': [{'n': x['n'], 'share': x['share'], 'note': '매출 구성'} for x in products_table if x.get('n')][:8],
        'source': f'https://navercomp.wisereport.co.kr/v3/company/c1010001.aspx?cmp_cd={rec["code"]}',
        'productSource': f'https://navercomp.wisereport.co.kr/v3/company/c1020001.aspx?cmp_cd={rec["code"]}',
        'productSource': f'https://navercomp.wisereport.co.kr/v3/company/c1020001.aspx?cmp_cd={rec["code"]}',
        'asOf': TODAY,
        'partial': False,
    }
    # 빈 값 정리
    for k in list(entry.keys()):
        v = entry[k]
        if v == '' or v == [] or v == {}:
            if k not in ('marketCap', 'reports', 'segments', 'overview'):
                entry.pop(k, None)
    return entry


def product_record(rec, entry):
    if rec.get('status') == 'not_applicable':
        return {'code': rec['code'], 'name': rec['name'], 'market': rec['market'],
                'kind': rec.get('kind'), 'status': 'not_applicable',
                'products': [], 'overview': [], 'source': '', 'checkedAt': TODAY,
                'reason': 'ETF/ETN — 기업분석 대상 아님'}
    if entry is None:
        return {'code': rec['code'], 'name': rec['name'], 'market': rec['market'],
                'kind': rec.get('kind'), 'status': 'collect_failed', 'products': [],
                'overview': [], 'source': '', 'checkedAt': TODAY,
                'reason': (rec.get('error') or '수집 실패')[:160]}
    overview = entry.get('overview') or []
    prods = []
    for x in (entry.get('segments') or []):
        if x.get('n') and x['n'] not in ('기타', '합계', '계'):
            prods.append({'n': x['n'], 'd': None, 'u': None, 's': x.get('share')})
    derived = K.products_from_overview(overview)
    if derived and not prods:
        prods = [{'n': d, 'd': None, 'u': None, 's': None, 'basis': '기업개요 원문'} for d in derived]
    status = 'confirmed' if prods else ('overview_only' if overview else 'not_found')
    return {
        'code': entry['code'], 'name': entry['name'], 'market': entry['market'],
        'kind': entry.get('kind', 'stock'), 'status': status,
        'products': prods[:8], 'overview': overview,
        'source': entry.get('productSource') or entry.get('source') or '',
        'checkedAt': TODAY,
        'revenueShareBasis': '네이버금융 주요제품 매출구성(FnGuide) · DART 미대조',
    }


# ------------------------------------------------------------------ batch
def run_batch(rows, workers=4, refresh=False, label=''):
    out = load_json(OUT, {})
    _pdoc = load_json(PRODUCTS, {})
    prods = _pdoc.get('companies') if isinstance(_pdoc.get('companies'), dict) else {}
    lock = threading.Lock()
    done = {'ok': 0, 'na': 0, 'fail': 0}

    def work(row):
        rec = fetch_stock(row, refresh=refresh)
        entry = build_entry(rec) if rec.get('status') == 'ok' else None
        pr = product_record(rec, entry)
        with lock:
            if rec.get('status') == 'ok' and entry:
                out[row['code']] = entry
                done['ok'] += 1
            elif rec.get('status') == 'not_applicable':
                done['na'] += 1
            else:
                done['fail'] += 1
            prods[row['code']] = pr
        time.sleep(random.uniform(0.8, 1.2))
        return rec.get('status')

    t0 = time.time()
    with ThreadPoolExecutor(max_workers=workers) as ex:
        list(ex.map(work, rows))
    save_json(OUT, out)
    save_json(PRODUCTS, {'asOf': TODAY, 'universe': 'KOSPI+KOSDAQ(보통주, ETF/ETN 제외)',
                         'source': '네이버금융 기업개요·주요제품 매출구성(c1010001·c1020001)',
                         'companies': prods})
    lg = load_json(LOG, {'batches': []})
    lg['batches'].append({'at': time.strftime('%Y-%m-%dT%H:%M:%S'), 'label': label,
                          'n': len(rows), 'ok': done['ok'], 'na': done['na'], 'fail': done['fail'],
                          'seconds': round(time.time() - t0, 1)})
    vals = [v for v in prods.values() if isinstance(v, dict)]
    lg['total'] = {'companies_kr': len(out), 'product_records': len(vals),
                   'products': sum(1 for v in vals if v.get('status') == 'confirmed'),
                   'overview_only': sum(1 for v in vals if v.get('status') == 'overview_only'),
                   'not_found': sum(1 for v in vals if v.get('status') == 'not_found'),
                   'collect_failed': sum(1 for v in vals if v.get('status') == 'collect_failed'),
                   'not_applicable': sum(1 for v in vals if v.get('status') == 'not_applicable')}
    save_json(LOG, lg)
    log(f'batch done {label}: ok={done["ok"]} na={done["na"]} fail={done["fail"]} '
        f'in {time.time()-t0:.0f}s · totals {lg["total"]}')


def status():
    prods = load_json(PRODUCTS, {'companies': {}}).get('companies', {})
    from collections import Counter
    c = Counter(v.get('status') for v in prods.values())
    kinds = Counter(v.get('kind') for v in prods.values())
    log(json.dumps({'count': len(prods), 'status': dict(c), 'kind': dict(kinds)}, ensure_ascii=False))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--pilot', type=int, default=0, help='소규모 표본: 시총 상위/중위/하위 섞어 N개')
    ap.add_argument('--limit', type=int, default=0)
    ap.add_argument('--offset', type=int, default=0)
    ap.add_argument('--workers', type=int, default=4)
    ap.add_argument('--refresh', action='store_true')
    ap.add_argument('--status', action='store_true')
    ap.add_argument('--all', action='store_true')
    args = ap.parse_args()
    os.makedirs(CACHE, exist_ok=True)
    if args.status:
        status()
        return
    uni = universe(refresh=args.refresh)
    if args.pilot:
        step = max(1, len(uni) // args.pilot)
        rows = uni[::step][:args.pilot]
        run_batch(rows, args.workers, args.refresh, 'pilot%d' % args.pilot)
        return
    rows = uni[args.offset:]
    if args.limit:
        rows = rows[:args.limit]
    run_batch(rows, args.workers, args.refresh, f'offset{args.offset}+{len(rows)}')


if __name__ == '__main__':
    main()
