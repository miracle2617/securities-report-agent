#!/usr/bin/env python3
"""해외 전 종목 분기 재무 보강 — SEC companyfacts 로 결손 분기·비USD ADR 을 채운다.

배경(한계)
  · api/xbrl/frames 는 USD 만 색인 → EUR·DKK·TWD·CNY·JPY 보고 ADR 은 분기 데이터가 아예 없었다.
  · 결산월이 12월이 아닌 회사(Apple 9월·Microsoft 6월·NVIDIA 1월)는 회계연도 말 분기가
    10-Q 에 없어 frames 에서 빠졌다(표에서 —).
해결
  · companyfacts(10-Q·10-K·20-F 원문 팩트)에서 3개월 값을 뽑고, 없는 분기는 같은 회계연도
    누적(YTD)의 차분으로 계산한다. 보고 통화는 환산하지 않는다.
  · 라벨은 '보고 기간 종료일의 달력 분기'(2026-09-26 → 2026Q3)다.

사용
  python3 scripts/collect_quarters_facts.py --targets          # 대상 목록 만들기
  python3 scripts/collect_quarters_facts.py --collect --limit 400
  python3 scripts/collect_quarters_facts.py --build            # 샤드·회사데이터 반영
"""
import argparse
import concurrent.futures as cf
import glob
import json
import os
import re
import sys
import time
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sec_facts as F

ROOT = F.ROOT
DATA = os.path.join(ROOT, 'data')
OUT = os.path.join(DATA, 'quarters', 'us')
TARGETS = os.path.join(DATA, 'quarters', 'facts-targets.json')
EXCH = os.path.join(ROOT, '.cache', 'sec-tickers-exchange.json')
UA = F.UA
PERIODS = ['2023Q1', '2023Q2', '2023Q3', '2023Q4', '2024Q1', '2024Q2', '2024Q3', '2024Q4',
           '2025Q1', '2025Q2', '2025Q3', '2025Q4', '2026Q1', '2026Q2', '2026Q3', '2026Q4']
# 주요 NYSE ADR — 통화가 USD 여도(예: BP·Shell) 반드시 유니버스에 넣는다
CURATED_NYSE = ['TSM', 'SAP', 'NVO', 'BABA', 'TM', 'BP', 'SHEL', 'AZN', 'HSBC', 'UL', 'SNY', 'DEO',
                'RIO', 'BHP', 'VALE', 'PBR', 'ITUB', 'GSK', 'NVS', 'RY', 'TD', 'BNS', 'MUFG', 'SMFG',
                'SONY', 'HMC', 'STLA', 'ORAN', 'E', 'EQNR', 'SU', 'CNQ', 'ENB', 'CP', 'CNI', 'SHOP',
                'SPOT', 'ARM', 'SE', 'GRAB', 'NU', 'MELI', 'CAE', 'RYAAY', 'LULU', 'DDOG']
FOREIGN = re.compile(r'\b(PLC|plc|SE|AG|N\.V\.|NV|S\.A\.|SA|A/S|ASA|AB|SpA|KGaA|Bhd|Oyj|SGPS|Holdings?|'
                     r'Group|Limited|Ltd\.?|ADR|ADS|Soci[eé]t[eé]|Aktiengesellschaft)\b')


def log(*a):
    print(*a, flush=True)


def load_company():
    raw = open(os.path.join(DATA, 'company-data.js'), encoding='utf-8').read()
    return json.loads(raw[raw.index('{'):raw.rindex(';')])


def sec_exchange():
    if os.path.exists(EXCH):
        try:
            return json.load(open(EXCH, encoding='utf-8'))
        except Exception:
            pass
    url = 'https://www.sec.gov/files/company_tickers_exchange.json'
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    d = json.loads(urllib.request.urlopen(req, timeout=90).read())
    f = d['fields']
    rows = [dict(zip(f, r)) for r in d['data']]
    json.dump(rows, open(EXCH, 'w', encoding='utf-8'), ensure_ascii=False)
    return rows


def make_targets():
    doc = load_company()
    us = doc.get('usAll') or {}
    uni = json.load(open(os.path.join(DATA, 'us-universe.json'), encoding='utf-8')).get('companies') or {}
    tgt = {}
    for tk, u in us.items():
        cik = u.get('cik')
        if cik:
            tgt[tk] = {'ticker': tk, 'cik': int(cik), 'name': u.get('name') or tk,
                       'cur': u.get('currency') or 'USD', 'src': 'usAll'}
    for tk, u in uni.items():
        if tk in tgt:
            continue
        cik = u.get('cik')
        if cik:
            tgt[tk] = {'ticker': tk, 'cik': int(cik), 'name': u.get('name') or tk,
                       'cur': 'USD', 'src': 'universe'}
    rows = sec_exchange()
    by_t = {r['ticker']: r for r in rows if r.get('ticker')}
    added = 0
    for r in rows:
        tk = r.get('ticker')
        if not tk or tk in tgt or r.get('exchange') != 'NYSE' or not r.get('cik'):
            continue
        name = str(r.get('name') or '')
        if tk in CURATED_NYSE or FOREIGN.search(name):
            tgt[tk] = {'ticker': tk, 'cik': int(r['cik']), 'name': name, 'cur': None, 'src': 'nyse'}
            added += 1
    json.dump({'asOf': time.strftime('%Y-%m-%d'), 'n': len(tgt), 'rows': tgt}, open(TARGETS, 'w', encoding='utf-8'),
              ensure_ascii=False)
    log('대상 %d (usAll %d · universe %d · NYSE 추가 %d)' % (len(tgt), len(us), len(uni), added))


def targets():
    if not os.path.exists(TARGETS):
        make_targets()
    return json.load(open(TARGETS, encoding='utf-8'))['rows']


def collect(limit=0, workers=6):
    tgt = targets()
    todo = [t for t in tgt.values() if not os.path.exists(os.path.join(F.CACHE, '%010d.json' % t['cik']))]
    if limit:
        todo = todo[:limit]
    log('수집 대상 %d (남은 %d)' % (len(todo), len(tgt)))
    done = fail = 0
    t0 = time.time()

    def work(t):
        try:
            return t, F.build(t['cik'])
        except Exception as e:
            return t, {'err': str(e)[:80]}

    with cf.ThreadPoolExecutor(max_workers=workers) as ex:
        for t, res in ex.map(work, todo):
            done += 1
            if not res:
                fail += 1
            if done % 100 == 0:
                log('  · %d/%d (%.0fs)' % (done, len(todo), time.time() - t0))
    log('완료 %d · 데이터없음 %d · %.0fs' % (done, fail, time.time() - t0))


def bucket(key):
    return '%02d' % (sum(ord(c) for c in str(key).upper()) % 64)


def m(v):
    return None if v is None else round(float(v) / 1e6, 1)


def rec_of(facts):
    """facts 파싱 결과 → 분기 레코드 {label: {rev,op,net,ocf,eps,assets,liab,equity}}"""
    q = facts.get('q') or {}
    labels = set()
    for k in ('rev', 'op', 'net', 'ocf', 'eps', 'assets', 'liab', 'equity'):
        labels |= set((q.get(k) or {}).keys())
    out = {}
    for lb in labels:
        if lb not in PERIODS:
            continue
        row = {}
        for k in ('rev', 'op', 'net', 'ocf', 'assets', 'liab', 'equity'):
            v = q.get(k, {}).get(lb)
            if v is not None:
                row[k] = m(v)
        if q.get('eps', {}).get(lb) is not None:
            row['eps'] = round(float(q['eps'][lb]), 3)
        if row:
            out[lb] = row
    # 항등식: 자산 ≠ 부채+자본 이면 부채를 자산−자본으로 보정하고 표시
    for lb, row in out.items():
        a, l, e = row.get('assets'), row.get('liab'), row.get('equity')
        if a is not None and e is not None and (l is None or abs(a - (l + e)) > max(1.0, abs(a) * 0.02)):
            row['liab'] = round(a - e, 1)
            row['derived'] = 'A-E'
    return out


def build():
    tgt = targets()
    doc = load_company()
    us = doc.get('usAll') or {}
    old = {}
    for p in sorted(glob.glob(os.path.join(OUT, '*.json'))):
        try:
            j = json.load(open(p, encoding='utf-8'))
        except Exception:
            continue
        for tk, rec in (j.get('c') or {}).items():
            old[tk] = rec
    out = {}
    stats = {'facts': 0, 'fallback': 0, 'newAdr': 0, 'q4derived': 0, 'nonusd': 0}
    new_entries = {}
    for tk, t in tgt.items():
        p = os.path.join(F.CACHE, '%010d.json' % t['cik'])
        facts = None
        if os.path.exists(p):
            try:
                facts = json.load(open(p, encoding='utf-8'))
            except Exception:
                facts = None
        rec = rec_of(facts) if facts and not facts.get('none') else {}
        if rec:
            stats['facts'] += 1
            cur = facts['cur']
            if cur != 'USD':
                stats['nonusd'] += 1
            out[tk] = {'cik': t['cik'], 'cur': cur, 'u': cur + ' 백만', 'q': rec}
        elif tk in old:
            out[tk] = old[tk]
            stats['fallback'] += 1
        # 새 ADR 회사 데이터 / 기존 항목의 결손 재무 보강
        if facts and facts.get('a') and not facts.get('none'):
            cur = facts['cur']
            has_fin = bool((facts.get('a') or {}).get('rev'))
            if tk in us and has_fin:
                e = us[tk]
                f = e.get('fin') or {}
                stale = (not f.get('cols')) or (str(e.get('currency') or 'USD').upper() != cur) \
                    or not any(v not in (None, 0) for v in (f.get('revenue') or []))
                if stale:
                    fixed = adr_entry(tk, t, facts)
                    keep = {k: e.get(k) for k in ('name', 'products', 'productGrade', 'business', 'segments', 'peers',
                                                  'peerWhy', 'sector', 'cik', 'exch', 'description', 'oneLiner') if e.get(k)}
                    keep.update({'fin': fixed['fin'], 'currency': cur, 'asOf': fixed['asOf']})
                    if not (e.get('val') or {}).get('price') and fixed.get('val'):
                        keep['val'] = fixed['val']
                    us[tk] = dict(e, **keep)
                    stats.setdefault('filled', 0)
                    stats['filled'] += 1
            elif tk not in us and (cur != 'USD' or tk in CURATED_NYSE):
                new_entries[tk] = adr_entry(tk, t, facts)
                stats['newAdr'] += 1

    # 샤드 저장
    shards = {}
    for tk, rec in out.items():
        shards.setdefault(bucket(tk), {})[tk] = rec
    periods = PERIODS
    cov = {p: sum(1 for r in out.values() if (r.get('q', {}).get(p) or {}).get('rev') is not None) for p in periods}
    meta = {'asOf': time.strftime('%Y-%m-%d'),
            'src': 'SEC EDGAR companyfacts (10-Q·10-K·20-F XBRL · 3개월/YTD 차분)',
            'unit': '보고 통화 백만 (USD·EUR·DKK·TWD·CNY·JPY…)',
            'basis': '보고 기간 종료일의 달력 분기 라벨 · 회계연도 말 분기는 YTD 차분 · 환산 없음',
            'periods': periods, 'coverage': cov, 'tickers': len(out)}
    os.makedirs(OUT, exist_ok=True)
    for b in range(64):
        json.dump({'m': meta, 'c': shards.get('%02d' % b, {})},
                  open(os.path.join(OUT, '%02d.json' % b), 'w', encoding='utf-8'),
                  ensure_ascii=False, separators=(',', ':'))
    json.dump(meta, open(os.path.join(DATA, 'quarters', 'us-meta.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, indent=1)
    log('분기 샤드: %d티커 (facts %d · 기존유지 %d · 비USD %d)' % (len(out), stats['facts'], stats['fallback'], stats['nonusd']))
    log('커버리지 ' + json.dumps({k: cov[k] for k in periods[-6:]}))

    if new_entries or stats.get('filled'):
        for tk, e in new_entries.items():
            us[tk] = e
        doc['usAll'] = us
        raw = open(os.path.join(DATA, 'company-data.js'), encoding='utf-8').read()
        head = raw[:raw.index('window.SRS_REAL=')]
        with open(os.path.join(DATA, 'company-data.js'), 'w', encoding='utf-8') as fh:
            fh.write(head + 'window.SRS_REAL=' + json.dumps(doc, ensure_ascii=False, separators=(',', ':')) + ';\n')
        log('신규 ADR 회사데이터 %d종목 추가' % len(new_entries))
    json.dump({'asOf': time.strftime('%Y-%m-%d'), 'stats': stats, 'coverage': cov, 'tickers': len(out),
               'newAdr': sorted(new_entries)}, open(os.path.join(DATA, 'quarters', 'facts-report.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, indent=1)


def quote(tk):
    """시세 — 네이버 해외주식 API(없으면 Yahoo chart). 실패하면 None."""
    hdr = {'User-Agent': 'Mozilla/5.0'}
    try:
        u = 'https://api.stock.naver.com/stock/%s/basic' % tk
        d = json.loads(urllib.request.urlopen(urllib.request.Request(u, headers=hdr), timeout=20).read())
        price = float(str(d.get('closePrice') or '').replace(',', ''))
        cap = d.get('marketValue')
        return {'price': price, 'marketCap': cap, 'name': d.get('stockName'),
                'exchange': d.get('stockExchangeName'), 'industry': (d.get('industryCodeType') or {}).get('industryGroupKor')}
    except Exception:
        pass
    try:
        u = 'https://query1.finance.yahoo.com/v8/finance/chart/%s?range=5d&interval=1d' % tk
        d = json.loads(urllib.request.urlopen(urllib.request.Request(u, headers=hdr), timeout=20).read())
        meta = d['chart']['result'][0]['meta']
        return {'price': meta.get('regularMarketPrice'), 'marketCap': None, 'name': meta.get('longName'),
                'exchange': meta.get('fullExchangeName'), 'industry': None}
    except Exception:
        return None


def adr_entry(tk, t, facts):
    a = facts.get('a') or {}
    years = sorted(set().union(*[set(a.get(k, {})) for k in ('rev', 'op', 'net', 'assets', 'equity')]))
    years = sorted([int(y) for y in years if str(y).isdigit() and int(y) >= 2021])[-4:]
    def arr(k):
        return [m(a.get(k, {}).get(str(y), a.get(k, {}).get(y))) if (a.get(k, {}).get(str(y), a.get(k, {}).get(y)) is not None) else None for y in years]
    rev, op, net = arr('rev'), arr('op'), arr('net')
    assets, eq = arr('assets'), arr('equity')
    liab = [None if (x is None or e is None) else round(x - e, 1) for x, e in zip(assets, eq)]
    cols = [str(y) for y in years]
    opm = [None if not (r and o is not None) else round(o / r * 100, 2) for r, o in zip(rev, op)]
    roe = [None if not (n is not None and e) else round(n / e * 100, 2) for n, e in zip(net, eq)]
    debt = [None if not (l is not None and e) else round(l / e * 100, 2) for l, e in zip(liab, eq)]
    q = quote(tk) or {}
    price = q.get('price')
    cap = q.get('marketCap')
    per = pbr = None
    if price and net and net[-1] and cap:
        per = round(cap / net[-1], 2) if isinstance(cap, (int, float)) else None
    if cap and eq and eq[-1] and isinstance(cap, (int, float)):
        pbr = round(cap / eq[-1], 2)
    name = q.get('name') or t.get('name') or tk
    return {'name': name, 'nameEn': t.get('name') or name, 'market': q.get('exchange') or 'NYSE',
            'currency': facts['cur'], 'country': 'US', 'code': tk, 'ticker': tk,
            'cik': t['cik'], 'sector': q.get('industry') or '', 'partial': True, 'secOnly': True,
            'fin': {'cols': cols, 'consensus': [False] * len(cols), 'unit': facts['cur'] + ' 백만',
                    'revenue': rev, 'op': op, 'net': net, 'opm': opm, 'eps': [None] * len(cols),
                    'equity': eq, 'assets': assets, 'liab': liab, 'roe': roe, 'debt': debt,
                    'per': [], 'pbr': [], 'source': 'SEC EDGAR XBRL companyfacts (20-F/40-F) · 회계연도 종료 연도 기준'},
            'val': {'price': price, 'marketCapUsd': cap, 'per': per, 'pbr': pbr},
            'price': price, 'marketValueLocal': cap,
            'asOf': time.strftime('%Y-%m-%d'),
            'src': 'SEC 20-F/40-F XBRL · 네이버 해외주식 시세'}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--targets', action='store_true')
    ap.add_argument('--collect', action='store_true')
    ap.add_argument('--build', action='store_true')
    ap.add_argument('--limit', type=int, default=0)
    ap.add_argument('--workers', type=int, default=6)
    args = ap.parse_args()
    if args.targets:
        make_targets()
    if args.collect:
        collect(args.limit, args.workers)
    if args.build:
        build()


if __name__ == '__main__':
    main()
