#!/usr/bin/env python3
"""미국 유니버스 = 나스닥 ∪ S&P 500 ∪ 다우 30.

소스
  · SEC company_tickers_exchange.json — 티커·CIK·거래소 (나스닥 상장 목록)
  · Wikipedia 'List of S&P 500 companies' — S&P 500 구성종목 (다우 30은 그 부분집합)
결과: data/us-universe.json  {asOf, counts, companies:{TICKER:{name,cik,exchange,indices:[...]}}}
"""
import json
import os
import re
import time
import urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = os.path.join(ROOT, 'data', 'us-universe.json')
UA = 'Pickle Research Agent research@pickle.local'
BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36'
DOW = ['AAPL', 'AMGN', 'AMZN', 'AXP', 'BA', 'CAT', 'CRM', 'CSCO', 'CVX', 'DIS', 'GS', 'HD', 'HON', 'IBM',
       'JNJ', 'JPM', 'KO', 'MCD', 'MMM', 'MRK', 'MSFT', 'NKE', 'NVDA', 'PG', 'SHW', 'TRV', 'UNH', 'V', 'VZ', 'WMT']


def get(url, ua=UA, timeout=60):
    req = urllib.request.Request(url, headers={'User-Agent': ua, 'Accept': '*/*'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def sec_tickers():
    d = json.loads(get('https://www.sec.gov/files/company_tickers_exchange.json').decode('utf-8'))
    fields = d['fields']
    out = {}
    for row in d['data']:
        rec = dict(zip(fields, row))
        tic = (rec.get('ticker') or '').upper()
        if not tic:
            continue
        out[tic] = {'name': rec.get('name'), 'cik': int(rec.get('cik')),
                    'exchange': rec.get('exchange') or ''}
    return out


def sp500():
    html = get('https://en.wikipedia.org/wiki/List_of_S%26P_500_companies', ua=BROWSER_UA).decode('utf-8', 'ignore')
    # 첫 표의 Symbol 열
    tbl = html.split('id="constituents"')
    body = tbl[1] if len(tbl) > 1 else html
    syms = []
    for m in re.finditer(r'<td[^>]*>\s*<a[^>]*>([A-Z][A-Z\.\-]{0,6})</a>', body[:400000]):
        syms.append(m.group(1).replace('.', '-'))
    # 중복 제거, 상위 503개만
    seen, out = set(), []
    for s in syms:
        if s not in seen:
            seen.add(s)
            out.append(s)
    return out[:503]


def main():
    tick = sec_tickers()
    sp = sp500()
    companies = {}
    nasdaq = [t for t, v in tick.items() if (v.get('exchange') or '').lower() == 'nasdaq']
    for t in nasdaq:
        v = tick[t]
        companies[t] = {'name': v['name'], 'cik': v['cik'], 'exchange': 'Nasdaq', 'indices': ['nasdaq']}
    missing_sp = []
    for t in sp:
        v = tick.get(t)
        if not v:
            missing_sp.append(t)
            continue
        rec = companies.setdefault(t, {'name': v['name'], 'cik': v['cik'], 'exchange': v['exchange'], 'indices': []})
        if 'sp500' not in rec['indices']:
            rec['indices'].append('sp500')
    for t in DOW:
        if t in companies and 'dow' not in companies[t]['indices']:
            companies[t]['indices'].append('dow')
    counts = {
        'total': len(companies),
        'nasdaq': sum(1 for v in companies.values() if 'nasdaq' in v['indices']),
        'sp500': sum(1 for v in companies.values() if 'sp500' in v['indices']),
        'dow': sum(1 for v in companies.values() if 'dow' in v['indices']),
    }
    doc = {'asOf': time.strftime('%Y-%m-%d'), 'counts': counts,
           'sources': ['SEC company_tickers_exchange.json (Nasdaq listed)',
                       'Wikipedia List of S&P 500 companies', 'Dow 30 (S&P 500 부분집합)'],
           'companies': companies}
    json.dump(doc, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(json.dumps({'counts': counts, 'sp500_missing': missing_sp[:10], 'sp500_found': len(sp) - len(missing_sp)},
                     ensure_ascii=False))


if __name__ == '__main__':
    main()
