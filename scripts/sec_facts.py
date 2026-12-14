#!/usr/bin/env python3
"""SEC EDGAR companyfacts 파서 — 보고 통화 그대로, 3개월 분기·연간·시점 잔액을 뽑는다.

왜 필요한가
  api/xbrl/frames 는 ① USD 만 색인하고 ② 결산월이 12월이 아닌 회사(Apple 9월, Microsoft 6월,
  NVIDIA 1월)의 회계연도 말 분기(10-Q 가 없는 분기)를 주지 않는다. companyfacts 는 그 회사가
  제출한 10-Q/10-K/20-F 원문 팩트를 모두 담고 있어, 누적(YTD) 값의 차분으로 빠진 분기를
  직접 계산할 수 있다.

원칙
  · 값은 원문 그대로. 없는 분기는 만들지 않는다(null).
  · 환산하지 않는다 — 보고 통화(units 키: USD·EUR·DKK·TWD·CNY·JPY…)를 그대로 쓰고
    표시 단위는 '{CCY} 백만' 이다.
  · 3개월이 아닌 구간(반기·연간)은 차분으로만 분기에 쪼갠다. 쪼갤 수 없으면 남기지 않는다.
"""
import json
import os
import time
import urllib.error
import urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
CACHE = os.path.join(ROOT, '.cache', 'sec-facts-out')
RAW = os.path.join(ROOT, '.cache', 'sec-facts')
UA = 'Pickle Research Agent research@pickle.local'
os.makedirs(CACHE, exist_ok=True)
os.makedirs(RAW, exist_ok=True)

MONEY_TAGS = {
    'rev': ['RevenueFromContractWithCustomerExcludingAssessedTax', 'RevenueFromContractWithCustomerIncludingAssessedTax',
            'Revenues', 'SalesRevenueNet', 'RevenuesNetOfInterestExpense', 'RegulatedAndUnregulatedOperatingRevenue',
            'Revenue', 'RevenueFromContractsWithCustomers', 'GrossInvestmentIncomeOperating'],
    'op': ['OperatingIncomeLoss', 'ProfitLossFromOperatingActivities', 'OperatingProfitLoss'],
    'net': ['NetIncomeLoss', 'ProfitLoss', 'NetIncomeLossAttributableToOwnersOfParent', 'ProfitLossAttributableToOwnersOfParent'],
    'ocf': ['NetCashProvidedByUsedInOperatingActivities',
            'CashFlowsFromUsedInOperatingActivities', 'NetCashProvidedByUsedInOperatingActivitiesContinuingOperations'],
    'assets': ['Assets'],
    'liab': ['Liabilities'],
    'equity': ['StockholdersEquity', 'StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest',
               'Equity', 'EquityAttributableToOwnersOfParent'],
}
EPS_TAGS = ['EarningsPerShareDiluted', 'EarningsPerShareBasic', 'IncomeLossFromContinuingOperationsPerBasicShare']
NS_ORDER = ['us-gaap', 'ifrs-full']


def _path(cik):
    return os.path.join(CACHE, '%010d.json' % int(cik))


def fetch_facts(cik, tries=3, timeout=90, polite=0.10):
    """companyfacts 원응답을 받아 파싱 결과만 캐시한다(원문 JSON 은 남기지 않는다).
    이미 파싱해 둔 CIK 는 다시 요청하지 않는다."""
    p = os.path.join(CACHE, '%010d.json' % int(cik))
    if os.path.exists(p):
        try:
            return {'cached': json.load(open(p, encoding='utf-8'))}
        except Exception:
            pass
    url = 'https://data.sec.gov/api/xbrl/companyfacts/CIK%010d.json' % int(cik)
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': 'application/json',
                                                       'Accept-Encoding': 'gzip'})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                raw = r.read()
            if raw[:2] == b'\x1f\x8b':
                import gzip
                raw = gzip.decompress(raw)
            d = json.loads(raw)
            time.sleep(polite)
            return d
        except urllib.error.HTTPError as e:
            if getattr(e, 'code', None) == 404:
                json.dump({'none': True}, open(p, 'w', encoding='utf-8'))
                return {}
            time.sleep(1.2 * (i + 1))
        except Exception:
            time.sleep(1.2 * (i + 1))
    return None


def _ns_facts(facts, ns):
    return (facts.get('facts') or {}).get(ns) or {}


def pick_series(facts, tags, per_share=False, instant=False):
    """태그 후보를 순서대로 보며 가장 많은 원문 팩트를 가진 것을 고른다.
    반환: (tag, ns, unit, [entries])."""
    best = None
    for ns in NS_ORDER:
        block = _ns_facts(facts, ns)
        for tag in tags:
            node = block.get(tag)
            if not node:
                continue
            for unit, arr in (node.get('units') or {}).items():
                if per_share:
                    if '/' not in unit:
                        continue
                elif not (len(unit) == 3 and unit.isalpha()):
                    continue
                if instant:
                    rows = [x for x in arr if x.get('end') and not x.get('start')]
                else:
                    rows = [x for x in arr if x.get('start') and x.get('end')]
                if not rows:
                    continue
                latest = max(str(x.get('end') or '') for x in rows)
                score = (latest, len(rows))
                if best is None or score > best[4]:
                    best = (tag, ns, unit, rows, score)
    return best[:4] if best else None


def currency_of(facts):
    for fld, inst in (('rev', False), ('net', False), ('assets', True)):
        got = pick_series(facts, MONEY_TAGS[fld], instant=inst)
        if got and len(got[2]) == 3 and got[2].isalpha():
            return got[2]
    return None


def _days(e):
    try:
        from datetime import date
        return (date.fromisoformat(e['end']) - date.fromisoformat(e['start'])).days
    except Exception:
        return None


def _qlabel(end):
    """보고 기간 종료일 → 달력 분기 라벨(2026Q3)."""
    return '%dQ%d' % (int(end[:4]), (int(end[5:7]) - 1) // 3 + 1)


def _dedupe(rows):
    """같은 기간(start,end)의 중복 제출(정정·비교표시)은 최신 filed 를 남긴다."""
    by = {}
    for e in rows:
        if e.get('val') is None:
            continue
        k = (e.get('start'), e.get('end'))
        cur = by.get(k)
        if cur is None or str(e.get('filed') or '') >= str(cur.get('filed') or ''):
            by[k] = e
    return list(by.values())


def quarters_for(facts, field, tags=None, per_share=False, instant=False):
    """{label: 값(보고 통화 원 또는 주당)} — 3개월 단독.
    3개월 팩트를 우선 쓰고, 없으면 같은 회계연도 누적(YTD) 팩트의 차분으로 채운다."""
    tags = tags or MONEY_TAGS[field]
    got = pick_series(facts, tags, per_share=per_share, instant=instant)
    if not got:
        return {}, None
    tag, ns, unit, rows = got
    rows = _dedupe(rows)
    out = {}
    if instant:
        for e in rows:
            out[_qlabel(e['end'])] = float(e['val'])
        return out, unit
    q3 = [e for e in rows if _days(e) is not None and 70 <= _days(e) <= 110]
    for e in q3:
        out[_qlabel(e['end'])] = float(e['val'])
    bystart = {}
    for e in rows:
        d = _days(e)
        if d is None or d <= 110 or d > 400:
            continue
        bystart.setdefault(e['start'], []).append(e)
    for start, arr in bystart.items():
        arr.sort(key=lambda x: x['end'])
        prev_val, prev_d = 0.0, 0
        for e in arr:
            d = _days(e)
            val = float(e['val'])
            step = d - prev_d
            if 70 <= step <= 110:
                out.setdefault(_qlabel(e['end']), val - prev_val)
            prev_val, prev_d = val, d
    return out, unit


def annual_for(facts, field, tags=None, per_share=False):
    """{회계연도 종료 연도: 값}. 340~380일 팩트, 시점 항목은 연말 잔액."""
    tags = tags or MONEY_TAGS[field]
    inst = field in ('assets', 'liab', 'equity')
    got = pick_series(facts, tags, per_share=per_share, instant=inst)
    if not got:
        return {}, None
    tag, ns, unit, rows = got
    rows = _dedupe(rows)
    out = {}
    if inst:
        for e in rows:
            out[int(e['end'][:4])] = float(e['val'])
        return out, unit
    for e in rows:
        d = _days(e)
        if d is not None and 340 <= d <= 380:
            out[int(e['end'][:4])] = float(e['val'])
    return out, unit


def build(cik):
    """한 회사의 분기·연간 시계열. 값 단위는 보고 통화 원(백만 환산은 호출측)."""
    p = os.path.join(CACHE, '%010d.json' % int(cik))
    if os.path.exists(p):
        try:
            cached = json.load(open(p, encoding='utf-8'))
            return cached or None
        except Exception:
            pass
    facts = fetch_facts(cik)
    if not facts or facts.get('cached') is not None:
        return None
    if not facts:
        return None
    ccy = currency_of(facts)
    if not ccy:
        return None
    q, a, tags = {}, {}, {}
    for fld in ('rev', 'op', 'net', 'ocf'):
        ser, _ = quarters_for(facts, fld)
        if ser:
            q[fld] = ser
        ser, _ = annual_for(facts, fld)
        if ser:
            a[fld] = ser
        got = pick_series(facts, MONEY_TAGS[fld], instant=(fld in ('assets', 'liab', 'equity')))
        if got:
            tags[fld] = [got[1] + ':' + got[0]]
    for fld in ('assets', 'liab', 'equity'):
        ser, _ = quarters_for(facts, fld, instant=True)
        if ser:
            q[fld] = ser
        ser, _ = annual_for(facts, fld)
        if ser:
            a[fld] = ser
        got = pick_series(facts, MONEY_TAGS[fld], instant=True)
        if got:
            tags[fld] = [got[1] + ':' + got[0]]
    ser, unit = quarters_for(facts, 'eps', tags=EPS_TAGS, per_share=True)
    if ser:
        q['eps'] = ser
        tags['eps'] = [unit]
    ser, _ = annual_for(facts, 'eps', tags=EPS_TAGS, per_share=True)
    if ser:
        a['eps'] = ser
    out = {'cik': int(cik), 'cur': ccy, 'unit': ccy + ' 백만', 'q': q, 'a': a, 'tags': tags}
    json.dump(out, open(p, 'w', encoding='utf-8'), ensure_ascii=False)
    return out
