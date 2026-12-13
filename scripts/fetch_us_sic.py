#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SEC SIC 보강 — usAll 가운데 SIC가 비어 있는 종목의 SIC·설명을 submissions API에서 채운다.

data/collect/us-sic.json  {ticker: {sic, desc}}  (기존 SIC가 있던 종목은 설명만 보강)
사용: python3 scripts/fetch_us_sic.py
"""
import json, os, sys, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = 'Pickle Research research@pickle.local'
OUT = os.path.join(ROOT, 'data', 'collect', 'us-sic.json')


def load_real():
    s = open(os.path.join(ROOT, 'data', 'company-data.js'), encoding='utf-8').read()
    return json.loads(s[s.index('window.SRS_REAL=') + len('window.SRS_REAL='):].strip().rstrip(';'))


def main():
    REAL = load_real()
    us = REAL['usAll']
    done = {}
    if os.path.exists(OUT):
        done = json.load(open(OUT, encoding='utf-8'))
    todo = [k for k, v in us.items() if (not v.get('sic')) and k not in done]
    print('SIC 없는 종목', len(todo))
    for i, k in enumerate(todo):
        cik = us[k].get('cik')
        if not cik:
            continue
        url = f'https://data.sec.gov/submissions/CIK{int(cik):010d}.json'
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Encoding': 'gzip, deflate'})
            import gzip, io
            with urllib.request.urlopen(req, timeout=20) as r:
                raw = r.read()
                if r.headers.get('Content-Encoding') == 'gzip':
                    raw = gzip.decompress(raw)
                j = json.loads(raw.decode('utf-8'))
            done[k] = {'sic': j.get('sic') or '', 'desc': j.get('sicDescription') or ''}
        except Exception as e:
            done[k] = {'sic': '', 'desc': '', 'err': str(e)[:80]}
        if i % 40 == 0:
            print(f'  {i}/{len(todo)} {k} → {(done.get(k) or {}).get("sic")} {(done.get(k) or {}).get("desc")}')
            with open(OUT, 'w', encoding='utf-8') as f:
                json.dump(done, f, ensure_ascii=False, indent=0)
        time.sleep(0.12)
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(done, f, ensure_ascii=False, indent=0)
    ok = sum(1 for v in done.values() if v.get('sic'))
    print('저장', OUT, '· 채움', ok, '/', len(done))


if __name__ == '__main__':
    main()
