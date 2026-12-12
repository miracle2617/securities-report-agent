#!/usr/bin/env python3
"""Refresh data/us-financials.json from SEC EDGAR companyfacts (public XBRL).

Run locally:  python3 scripts/sec_refresh.py .
GitHub Actions runs it weekly (.github/workflows/sec-refresh.yml) so the static
site always serves a recent SEC 10-K snapshot from its own origin (no CORS).
"""
import json, os, sys, time, urllib.request, gzip
from datetime import date

TICKERS = {
    'NVDA': 1045810, 'AAPL': 320193, 'AVGO': 1730168, 'MSFT': 789019,
    'TSLA': 1318605, 'GOOGL': 1652044, 'AMZN': 1018724, 'META': 1326801,
    'AMD': 2488, 'INTC': 50863, 'QCOM': 804328, 'ORCL': 1341439,
}

def get(url):
    req = urllib.request.Request(url, headers={
        'User-Agent': 'Pickle Research research@pickle.local',
        'Accept-Encoding': 'gzip, deflate',
    })
    with urllib.request.urlopen(req, timeout=45) as r:
        data = r.read()
    if data[:2] == b'\x1f\x8b':
        data = gzip.decompress(data)
    return json.loads(data.decode('utf-8'))

def parse(d):
    try:
        y, m, dd = [int(x) for x in d.split('-')]
        return date(y, m, dd)
    except Exception:
        return None

def annual(facts, tag, duration=True):
    node = (facts.get('us-gaap', {}) or {}).get(tag) or (facts.get('dei', {}) or {}).get(tag)
    if not node:
        return {}
    out = {}
    for unit, rows in (node.get('units') or {}).items():
        if unit not in ('USD', 'USD/shares', 'shares'):
            continue
        for r in rows:
            if r.get('form') != '10-K' or not r.get('end'):
                continue
            if duration:
                a, b = parse(r.get('start') or ''), parse(r['end'])
                if not a or not b:
                    continue
                days = (b - a).days
                if days < 330 or days > 400:
                    continue
            key = r['end']
            prev = out.get(key)
            if prev is None or (r.get('filed') or '') > (prev.get('filed') or ''):
                out[key] = r
    return out

def series(facts, tags, scale=1, limit=5, duration=True):
    merged = {}
    used = None
    for tag in tags:
        got = annual(facts, tag, duration)
        if not got:
            continue
        if used is None:
            used = tag
        for k, r in got.items():
            if k not in merged and r.get('val') is not None:
                merged[k] = r
    if not merged:
        return [], [], None
    keys = sorted(merged)[-limit:]
    years = []
    vals = []
    for k in keys:
        years.append(k[:4])
        vals.append(round(merged[k]['val'] / scale, 4))
    return years, vals, used

def main(root):
    pack = {}
    for tic, cik in TICKERS.items():
        try:
            facts = get(f'https://data.sec.gov/api/xbrl/companyfacts/CIK{cik:010d}.json')
            f = facts.get('facts', {})
            fy, rev, tag_r = series(f, ['RevenueFromContractWithCustomerExcludingAssessedTax', 'Revenues', 'SalesRevenueNet'], 1e6)
            _, op, tag_o = series(f, ['OperatingIncomeLoss'], 1e6)
            _, net, tag_n = series(f, ['NetIncomeLoss'], 1e6)
            _, eps, tag_e = series(f, ['EarningsPerShareDiluted'], 1, limit=5)
            _, eq, tag_q = series(f, ['StockholdersEquity'], 1e6, duration=False)
            _, assets, _ = series(f, ['Assets'], 1e6, duration=False)
            _, ocf, _ = series(f, ['NetCashProvidedByUsedInOperatingActivities'], 1e6)
            _, capex, _ = series(f, ['PaymentsToAcquirePropertyPlantAndEquipment'], 1e6)
            _, cash, _ = series(f, ['CashAndCashEquivalentsAtCarryingValue'], 1e6, duration=False)
            _, shares, _ = series(f, ['EntityCommonStockSharesOutstanding'], 1, duration=False)
            filings = {}
            for tag in [tag_r, tag_o, tag_n, tag_e]:
                if not tag:
                    continue
                for k, r in annual(f, tag).items():
                    filings[k] = {'form': r.get('form'), 'filed': r.get('filed'), 'end': r.get('end')}
            pack[tic] = {
                'cik': cik,
                'entity': facts.get('entityName'),
                'periodEnd': fy,
                'revenue': rev, 'operatingIncome': op, 'netIncome': net, 'epsDiluted': eps,
                'equity': eq, 'assets': assets, 'ocf': ocf, 'capex': capex, 'cash': cash,
                'shares': shares,
                'tags': {'revenue': tag_r, 'op': tag_o, 'net': tag_n, 'eps': tag_e, 'equity': tag_q},
                'filings': filings,
                'source': 'SEC EDGAR companyfacts (10-K)',
            }
            print(tic, 'ok', fy[-2:], rev[-2:], op[-2:], 'eps', eps[-1:], flush=True)
        except Exception as e:
            print(tic, 'ERR', e, flush=True)
        time.sleep(0.3)
    out = {
        'generatedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
        'source': 'SEC EDGAR · https://data.sec.gov/api/xbrl/companyfacts',
        'note': 'US 10-K annual figures in USD millions (EPS in USD). Periods end on the company fiscal year end.',
        'companies': pack,
    }
    path = os.path.join(root, 'data', 'us-financials.json')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    print('written', path, len(pack))

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '.')
