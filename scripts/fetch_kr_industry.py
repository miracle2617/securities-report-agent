#!/usr/bin/env python3
"""네이버금융 업종(WICS) 분류 수집 — 업종코드 → 업종명 + 소속 종목(경로 A).

data/collect/naver-industry.json      업종 79개 목록(코드·이름·종목수)
data/collect/kr-industry-members.json  업종코드별 소속 종목코드 목록

사용: python3 scripts/fetch_kr_industry.py
"""
import json, os, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/124 Safari/537.36'
BASE = 'https://m.stock.naver.com/api/stocks/industry'


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Referer': 'https://m.stock.naver.com/'})
    with urllib.request.urlopen(req, timeout=25) as r:
        return json.loads(r.read().decode('utf-8'))


def main():
    groups = get(BASE + '?page=1&pageSize=100')['groups']
    names = {str(g['no']): g['name'] for g in groups}
    out = {'asOf': time.strftime('%Y-%m-%d'), 'source': '네이버금융 업종분류(WICS) · m.stock.naver.com/api/stocks/industry',
           'names': names, 'members': {}}
    for i, g in enumerate(groups):
        no = str(g['no'])
        codes, page = [], 1
        while True:
            try:
                d = get(f'{BASE}/{no}?page={page}&pageSize=100')
            except Exception as e:
                print('  !', no, names.get(no), page, e)
                break
            stocks = d.get('stocks') or []
            codes += [s['itemCode'] for s in stocks if s.get('stockEndType') == 'stock']
            if len(stocks) < 100 or page >= 20:
                break
            page += 1
            time.sleep(0.12)
        out['members'][no] = codes
        print(f'[{i+1}/{len(groups)}] {no} {names[no]} {len(codes)}종목')
        time.sleep(0.12)
    path = os.path.join(ROOT, 'data', 'collect', 'kr-industry-members.json')
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False)
    labeled = sum(len(v) for v in out['members'].values())
    print('저장', path, '· 업종', len(names), '· 분류된 종목', labeled)


if __name__ == '__main__':
    main()
