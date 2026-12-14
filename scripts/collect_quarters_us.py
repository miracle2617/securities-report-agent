#!/usr/bin/env python3
"""해외 전 종목 1Q·2Q·3Q·4Q 재무제표 수집 → data/quarters/us/{00..63}.json

소스: SEC EDGAR XBRL frames API (https://data.sec.gov/api/xbrl/frames)
  · 기간(3개월) 프레임 CY2024Q1 … CY2026Q3, 연간 프레임 CY2024·CY2025
  · 시점 프레임 CY2024Q4I … CY2026Q3I (자산·부채·자본)
  · 4Q 단독 = 연간 − (Q1+Q2+Q3) — 같은 개념·같은 회계연도가 모두 있을 때만
  · 결산월이 12월이 아닌 회사(NVDA 1월, AAPL 9월)는 SEC 가 보고한 기간 종료일(end)을
    그대로 쓰고, 달력 분기 라벨로 묶는다. 라벨은 '보고 기간이 끝난 달력 분기'다.
  · 비USD 통화는 환산하지 않는다(프레임이 USD 로만 제공하는 값은 USD 그대로 두고,
    보고 통화가 다른 ADR 은 20-F/ADR 수집분(data/collect-adr)이 있으면 cur 를 그대로 표기).

산출
  data/quarters/us/{00..63}.json  {"m":{...},"c":{티커:{cik,cur,u,q:{2025Q1:{...}}}}}
사용
  python3 scripts/collect_quarters_us.py
"""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
import concurrent.futures as cf

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
DATA = os.path.join(ROOT, 'data')
OUT = os.path.join(DATA, 'quarters', 'us')
CACHE = os.path.join(ROOT, '.cache', 'us-frames')
os.makedirs(OUT, exist_ok=True)
os.makedirs(CACHE, exist_ok=True)
UA = 'Pickle Research Agent research@pickle.local'
API = 'https://data.sec.gov/api/xbrl/frames'
QUOTA_PATH = os.path.join(DATA, 'quarters', 'quota-us.json')

QUARTERS = ['2024Q1', '2024Q2', '2024Q3', '2024Q4', '2025Q1', '2025Q2', '2025Q3', '2025Q4',
            '2026Q1', '2026Q2', '2026Q3']
INSTANTS = ['2024Q4I', '2025Q1I', '2025Q2I', '2025Q3I', '2025Q4I', '2026Q1I', '2026Q2I', '2026Q3I']

REV = ['RevenueFromContractWithCustomerExcludingAssessedTax', 'Revenues', 'SalesRevenueNet',
       'RevenueFromContractWithCustomerIncludingAssessedTax', 'RevenuesNetOfInterestExpense',
       'RegulatedAndUnregulatedOperatingRevenue']
OP = ['OperatingIncomeLoss']
NET = ['NetIncomeLoss', 'ProfitLoss']
OCF = ['NetCashProvidedByUsedInOperatingActivities']
EPS = ['EarningsPerShareDiluted', 'EarningsPerShareBasic']
ASSETS = ['Assets']
LIAB = ['Liabilities']
EQ = ['StockholdersEquity', 'StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest']


def log(*a):
    print(*a, flush=True)


def qload():
    if os.path.exists(QUOTA_PATH):
        try:
            return json.load(open(QUOTA_PATH, encoding='utf-8'))
        except Exception:
            pass
    return {'calls': 0, 'hits': 0}


QUOTA = qload()


def qsave():
    json.dump(QUOTA, open(QUOTA_PATH, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


def cache_path(name):
    return os.path.join(CACHE, re.sub(r'[^A-Za-z0-9_.-]', '_', name) + '.json')


def frame(concept, unit, period):
    """frames 응답 {cik: value} 로 변환. 캐시 우선."""
    sec_period = period if period.startswith('CY') else 'CY' + period
    name = '%s_%s_%s' % (concept, unit, sec_period)
    cp = cache_path(name)
    if os.path.exists(cp):
        try:
            QUOTA['hits'] += 1
            return json.load(open(cp, encoding='utf-8'))
        except Exception:
            pass
    url = '%s/us-gaap/%s/%s/%s.json' % (API, concept, unit.replace('/', '-per-'), sec_period)
    for i in range(3):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': 'application/json'})
            with urllib.request.urlopen(req, timeout=90) as r:
                raw = r.read()
            QUOTA['calls'] += 1
            d = json.loads(raw)
            out = {'period': period, 'concept': concept, 'unit': unit,
                   'd': {str(x.get('cik')): x.get('val') for x in (d.get('data') or [])
                         if x.get('val') is not None}}
            # 기간 종료일도 보관 (결산월 매핑 검증용)
            ends = {}
            for x in (d.get('data') or []):
                ends[str(x.get('cik'))] = x.get('end')
            out['e'] = ends
            json.dump(out, open(cp, 'w', encoding='utf-8'))
            return out
        except urllib.error.HTTPError as e:
            if e.code == 404:
                out = {'period': period, 'concept': concept, 'unit': unit, 'd': {}, 'e': {}, 'miss': True}
                json.dump(out, open(cp, 'w', encoding='utf-8'))
                return out
            time.sleep(1.5 * (i + 1))
        except Exception:
            time.sleep(1.5 * (i + 1))
    return None


def merge_into(target, src, field):
    """여러 개념을 하나로 합친다 — 이미 값이 있으면 먼저 온 개념을 유지."""
    if not src:
        return
    for cik, v in src['d'].items():
        t = target.setdefault(cik, {})
        if t.get(field) is None:
            t[field] = v
        if src.get('e', {}).get(cik) and not t.get(field + 'e'):
            t[field + 'e'] = src['e'][cik]


def load_universe():
    raw = open(os.path.join(DATA, 'company-data.js'), encoding='utf-8').read()
    i = raw.index('window.SRS_REAL=')
    data = json.loads(raw[i + len('window.SRS_REAL='):].rstrip().rstrip(';'))
    us = data.get('usAll') or {}
    by_cik = {}
    for ticker, u in us.items():
        cik = u.get('cik')
        if not cik:
            continue
        by_cik.setdefault(str(cik), []).append({
            'ticker': ticker, 'name': u.get('name'), 'cur': (u.get('currency') or 'USD'),
            'exch': u.get('exch')})
    return by_cik, len(us)


def main():
    by_cik, n_us = load_universe()
    log('usAll %d종목 · CIK %d개' % (n_us, len(by_cik)))

    quarters = {}
    annual = {}
    inst = {}

    jobs = []
    for q in QUARTERS:
        for c in REV:
            jobs.append(('rev', c, 'USD', q))
        for c in OP:
            jobs.append(('op', c, 'USD', q))
        for c in NET:
            jobs.append(('net', c, 'USD', q))
        for c in OCF:
            jobs.append(('ocf', c, 'USD', q))
        for c in EPS:
            jobs.append(('eps', c, 'USD/shares', q))
    for y in ('2024', '2025'):
        for c in REV:
            jobs.append(('arev', c, 'USD', y))
        for c in OP:
            jobs.append(('aop', c, 'USD', y))
        for c in NET:
            jobs.append(('anet', c, 'USD', y))
        for c in OCF:
            jobs.append(('aocf', c, 'USD', y))
    for p in INSTANTS:
        for c in ASSETS:
            jobs.append(('assets', c, 'USD', p))
        for c in LIAB:
            jobs.append(('liab', c, 'USD', p))
        for c in EQ:
            jobs.append(('equity', c, 'USD', p))
    log('frames 요청 %d건' % len(jobs))

    def work(job):
        field, concept, unit, period = job
        return field, period, frame(concept, unit, period)

    done = 0
    with cf.ThreadPoolExecutor(max_workers=5) as ex:
        for field, period, res in ex.map(work, jobs):
            done += 1
            if done % 20 == 0:
                log('  · %d/%d (API %d · 캐시 %d)' % (done, len(jobs), QUOTA['calls'], QUOTA['hits']))
                qsave()
            if not res:
                continue
            if field in ('assets', 'liab', 'equity'):
                merge_into(inst.setdefault(period, {}), res, field)
            elif period in ('2024', '2025'):
                merge_into(annual.setdefault(period, {}), res, field)
            else:
                merge_into(quarters.setdefault(period, {}), res, field)
            time.sleep(0.02)
    qsave()
    log('수집: 분기 %d · 연간 %d · 시점 %d · API %d회' %
        (len(quarters), len(annual), len(inst), QUOTA['calls']))

    # ---- 4Q = 연간 − (Q1+Q2+Q3)
    for year in ('2024', '2025'):
        ann = annual.get(year) or {}
        q1, q2, q3 = quarters.get(year + 'Q1', {}), quarters.get(year + 'Q2', {}), quarters.get(year + 'Q3', {})
        q4 = {}
        for cik, a in ann.items():
            if cik not in q1 or cik not in q2 or cik not in q3:
                continue
            row = {}
            ok = False
            for f, af in (('rev', 'arev'), ('op', 'aop'), ('net', 'anet'), ('ocf', 'aocf')):
                av = a.get(af)
                b = [q1[cik].get(f), q2[cik].get(f), q3[cik].get(f)]
                if av is None or any(v is None for v in b):
                    continue
                row[f] = av - sum(b)
                ok = True
            if ok:
                for f in ('assets', 'liab', 'equity'):
                    v = inst.get(year + 'Q4I', {}).get(cik, {}).get(f)
                    if v is not None:
                        row[f] = v
                row['d'] = 'FY-9M'
                q4[cik] = row
        raw4 = quarters.get(year + 'Q4') or {}
        merged4 = dict(raw4)
        for cik, row in q4.items():
            base = dict(merged4.get(cik) or {})
            base.update({k: v for k, v in row.items() if v is not None})
            merged4[cik] = base
        quarters[year + 'Q4'] = merged4
        log('  %sQ4 파생 %d사' % (year, len(q4)))

    # ---- 티커별 레코드
    def m(v):
        if v is None:
            return None
        try:
            return round(float(v) / 1e6, 1)
        except Exception:
            return None

    out = {}
    for period in ('2024Q1', '2024Q2', '2024Q3', '2024Q4', '2025Q1', '2025Q2', '2025Q3', '2025Q4',
                   '2026Q1', '2026Q2', '2026Q3'):
        qd = quarters.get(period) or {}
        idt = inst.get(period + 'I') or {}
        for cik, v in qd.items():
            rec = {}
            for f in ('rev', 'op', 'net', 'ocf'):
                if v.get(f) is not None:
                    rec[f] = m(v[f])
            if v.get('eps') is not None:
                rec['eps'] = round(float(v['eps']), 3)
            for f in ('assets', 'liab', 'equity'):
                if idt.get(cik, {}).get(f) is not None:
                    rec[f] = m(idt[cik][f])
                elif v.get(f) is not None:
                    rec[f] = m(v[f])
            if v.get('d'):
                rec['d'] = v['d']
            if not rec:
                continue
            for t in by_cik.get(cik, []):
                tk = t['ticker']
                cur = t.get('cur') or 'USD'
                # 프레임은 USD 로만 준다 — 비USD 보고 기업에 USD 값을 그대로 붙이면 오해를 만든다
                if cur != 'USD':
                    continue
                out.setdefault(tk, {'cik': int(cik), 'cur': 'USD', 'u': 'USD 백만', 'q': {}})
                out[tk]['q'][period] = rec

    cov = {}
    for period in META['periods']:
        cov[period] = sum(1 for rec in out.values() if rec['q'].get(period, {}).get('rev') is not None)
    META['coverage'] = cov
    META['tickers'] = len(out)

    shards = {}
    for tk, rec in out.items():
        b = bucket(tk)
        shards.setdefault(b, {})[tk] = rec
    for b in range(64):
        json.dump({'m': META, 'c': shards.get('%02d' % b, {})},
                  open(os.path.join(OUT, '%02d.json' % b), 'w', encoding='utf-8'),
                  ensure_ascii=False, separators=(',', ':'))
    json.dump(META, open(os.path.join(DATA, 'quarters', 'us-meta.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, indent=1)
    log('저장: %d티커 · 커버리지 %s' % (len(out), META['coverage']))


def bucket(key):
    s = sum(ord(c) for c in str(key).upper())
    return '%02d' % (s % 64)


META = {
    'asOf': time.strftime('%Y-%m-%d'),
    'src': 'SEC EDGAR XBRL frames (10-Q·10-K · 3개월/12개월 · USD)',
    'unit': 'USD 백만',
    'basis': 'SEC 보고 기간 종료일 기준 · 달력 분기 라벨 · 4Q는 연간−9M 파생',
    'periods': ['2024Q1', '2024Q2', '2024Q3', '2024Q4', '2025Q1', '2025Q2', '2025Q3', '2025Q4',
                '2026Q1', '2026Q2', '2026Q3'],
    'coverage': {}
}


if __name__ == '__main__':
    main()
