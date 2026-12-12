#!/usr/bin/env python3
"""수집 결과를 앱 데이터(window.SRS_REAL)로 병합.

  data/companies-kr.json        국내 2,671종목 수집 결과 → companies{}
  data/companies-products.json  국내 제품·개요(정규화 스키마) → companies[].products/segments
  data/us-extra.json            미국 밸류에이션(XBRL+시세) → usAll[].val
  data/companies-products-us.json 미국 10-K Item1 제품·사업개요 → usAll[].products/business

원칙
  · 큐레이션 프리셋(수작업 제품 서술)은 덮어쓰지 않는다. 빈 칸만 채운다.
  · 재무는 값이 더 많이 찬 쪽(비어있지 않은 셀 수)을 남긴다.
  · 모든 제품·세그먼트에 출처 URL·기준일·등급(primary/aggregator)을 남긴다.

사용: python3 scripts/merge_universe.py [--dry]
"""
import json
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
DATA = os.path.join(ROOT, 'data', 'company-data.js')
KEEP = ('products', 'oneLiner', 'sector', 'peers', 'aliases', 'curated', 'tenK')


def load(path, default):
    if os.path.exists(path):
        try:
            return json.load(open(path, encoding='utf-8'))
        except Exception as e:
            print('load fail', path, e)
    return default


def last_num(arr):
    for v in reversed(arr or []):
        if v is not None:
            return v
    return None


def fin_score(fin):
    if not fin:
        return -1
    n = 0
    for k, v in fin.items():
        if isinstance(v, list):
            n += sum(1 for x in v if x is not None)
    return n


def _name(p):
    return p.get('name') or p.get('n')


def kr_products_schema(rec, segs):
    """수집 레코드 → 요구 스키마(name/sharePct/source/sourceUrl/asOf/sourceGrade)."""
    out = []
    for p in rec.get('products') or []:
        if not _name(p):
            continue
        out.append({
            'name': _name(p),
            'sharePct': p.get('s'),
            'description': p.get('d'),
            'use': p.get('u'),
            'source': '네이버금융 주요제품 매출구성(FnGuide)',
            'sourceUrl': rec.get('source') or None,
            'asOf': rec.get('checkedAt'),
            'sourceGrade': 'aggregator',
        })
    if not out:
        for s in segs or []:
            if s.get('n') in ('기타', '합계', '계'):
                continue
            out.append({'name': s.get('n'), 'sharePct': s.get('share'), 'description': None, 'use': None,
                        'source': '네이버금융 주요제품 매출구성(FnGuide)',
                        'sourceUrl': rec.get('source') or None, 'asOf': rec.get('checkedAt'),
                        'sourceGrade': 'aggregator'})
    return out


def normalize_kr_products(kr, prod):
    """국내 제품 파일을 스키마에 맞춰 다시 쓴다."""
    companies = prod.get('companies') or {}
    changed = 0
    for code, rec in companies.items():
        if not isinstance(rec, dict):
            continue
        entry = kr.get(code) or {}
        rec['products'] = kr_products_schema(rec, entry.get('segments'))
        rec['segments'] = [{
            'name': s.get('n'), 'revenue': None, 'sharePct': s.get('share'),
            'source': '네이버금융 주요제품 매출구성(FnGuide)',
            'sourceUrl': rec.get('source') or entry.get('productSource') or entry.get('source'),
            'asOf': rec.get('checkedAt'), 'sourceGrade': 'aggregator',
        } for s in (entry.get('segments') or [])]
        rec['sourceGrade'] = 'aggregator'
        changed += 1
    prod['schema'] = 'products[{name,sharePct,description,use,source,sourceUrl,asOf,sourceGrade}]'
    return changed


def main():
    dry = '--dry' in sys.argv
    raw = open(DATA, encoding='utf-8').read()
    doc = json.loads(raw[raw.index('{'):raw.rindex(';')])
    companies = doc.setdefault('companies', {})
    us_all = doc.setdefault('usAll', {})

    kr = load(os.path.join(ROOT, 'data', 'companies-kr.json'), {})
    prod_doc = load(os.path.join(ROOT, 'data', 'companies-products.json'), {})
    us_extra = load(os.path.join(ROOT, 'data', 'us-extra.json'), {})
    us_prod = load(os.path.join(ROOT, 'data', 'companies-products-us.json'), {})

    added_kr = filled = 0
    seg_pref = 0
    for code, e in kr.items():
        cur = companies.get(code)
        if not cur:
            companies[code] = e
            added_kr += 1
            continue
        for k, v in e.items():
            if k in KEEP:
                continue
            if k in ('industryPeers', 'peerWhy', 'peerBasis') and not cur.get('curated'):
                cur[k] = v
                continue
            if k == 'fin':
                if fin_score(v) > fin_score(cur.get('fin')):
                    cur['fin'] = v
                    filled += 1
                continue
            if k == 'segments':
                cur_shares = sum(1 for s in (cur.get('segments') or []) if s.get('share') is not None)
                new_shares = sum(1 for s in (v or []) if s.get('share') is not None)
                if new_shares > cur_shares:
                    cur['segments'] = v
                    seg_pref += 1
                continue
            if cur.get(k) in (None, '', [], {}):
                cur[k] = v

    # 국내 제품 스키마 정규화 + 엔진용 축약 필드 유지
    n_norm = normalize_kr_products(kr, prod_doc)
    for code, rec in (prod_doc.get('companies') or {}).items():
        ent = companies.get(code)
        if not isinstance(rec, dict) or not ent:
            continue
        if ent.get('curated'):
            ent['productInfo'] = {
                'status': rec.get('status'),
                'products': [p for p in rec.get('products') or []][:8],
                'segments': [s for s in rec.get('segments') or []][:8],
                'source': rec.get('source'), 'sourceGrade': rec.get('sourceGrade'), 'asOf': rec.get('checkedAt'),
            }
        else:
            ent['sourceGrade'] = rec.get('sourceGrade') or 'aggregator'
            ent['source'] = ent.get('source') or rec.get('source')

    # 미국 재무 단위 정규화: XBRL 원값(USD) → 백만 달러 (엔진 unit 'USD 백만'과 일치)
    scaled = 0
    for tic, u in us_all.items():
        if u.get('unitScaled'):
            continue
        f = u.get('fin') or {}
        for k in ('revenue', 'op', 'net', 'equity', 'assets'):
            arr = f.get(k)
            if isinstance(arr, list):
                f[k] = [None if v is None else round(v / 1e6, 2) for v in arr]
        u['unitScaled'] = 1
        u['fin'] = f
        scaled += 1

    # 미국 피어: 동일 SIC + 매출 규모 근접 (SEC 업종 분류 기반, 제품 겹침 아님)
    by_sic = {}
    for tic, u in us_all.items():
        sic = u.get('sic')
        if not sic:
            continue
        rev = last_num((u.get('fin') or {}).get('revenue'))
        by_sic.setdefault(str(sic), []).append((tic, rev))
    peer_n = 0
    for sic, rows in by_sic.items():
        if len(rows) < 2:
            continue
        for tic, rev in rows:
            if not rev:
                continue
            cand = sorted([x for x in rows if x[0] != tic and x[1]
                           and '-' not in x[0] and x[0][-1] not in 'UWR'
                           and not (us_all.get(x[0]) or {}).get('name', '').lower().count('preferred')],
                          key=lambda x: abs(x[1] - rev))[:5]
            if len(cand) < 2:
                continue
            us_all[tic]['industryPeers'] = [c[0] for c in cand]
            us_all[tic]['peerBasis'] = 'sec-sic'
            peer_n += 1

    # 미국 밸류에이션
    val = us_extra.get('valuation') or {}
    us_val = 0
    for tic, v in val.items():
        u = us_all.get(tic)
        if not u:
            continue
        if v.get('price') or v.get('per') or v.get('pbr'):
            u['val'] = v
            us_val += 1

    # 미국 제품·사업개요
    uprod = (us_prod.get('companies') or {})
    us_prod_n = 0
    for tic, p in uprod.items():
        u = us_all.get(tic) or companies.get(tic)
        if not isinstance(p, dict) or not u:
            continue
        if p.get('status') == 'confirmed' and p.get('products'):
            u['products'] = [{'n': x.get('n'), 's': None} for x in p['products'][:6]]
            u['productSource'] = '10-K Item 1'
            u['productUrl'] = p.get('item1_url')
            u['productAsOf'] = p.get('filed')
            u['productGrade'] = 'primary'
            us_prod_n += 1
        if p.get('segments') and not u.get('products'):
            u['segments'] = [{'n': x.get('n'), 'share': x.get('sharePct'), 'src': '10-K Item1 세그먼트 서술',
                              'url': p.get('item1_url'), 'asOf': p.get('filed'), 'grade': 'primary'} for x in p['segments'][:8]]
        if p.get('excerpt'):
            u['business'] = {'text': (p.get('excerpt') or '')[:520], 'url': p.get('item1_url'), 'filed': p.get('filed'),
                             'source': 'SEC 10-K Item 1 Business'}

    # 큐레이션 프리셋에도 미국 밸류에이션·피어·제품을 보강(수작업 서술은 유지)
    for tic, u in us_all.items():
        ent = companies.get(tic)
        if not ent:
            continue
        for k in ('val', 'industryPeers', 'peerBasis', 'products', 'business', 'segment'):
            if ent.get(k) in (None, '', [], {}):
                ent[k] = u.get(k)
        if ent.get('peerBasis') is None:
            ent['peerBasis'] = u.get('peerBasis')

    # 커버리지 메타
    kr_n = sum(1 for c, e in companies.items() if e.get('country') == 'KR')
    kr_fin = sum(1 for c, e in companies.items() if e.get('country') == 'KR' and fin_score(e.get('fin')) > 0)
    kr_prod = sum(1 for c, e in companies.items() if e.get('country') == 'KR' and (e.get('products') or (e.get('segments') or [])))
    us_prod_total = sum(1 for t, u in us_all.items() if u.get('products') or u.get('segments'))
    us_product_names = sum(1 for t, u in us_all.items() if u.get('products'))
    us_biz = sum(1 for t, u in us_all.items() if u.get('business'))
    us_val_total = sum(1 for t, u in us_all.items() if u.get('val'))
    us_fin = sum(1 for t, u in us_all.items() if (u.get('fin') or {}).get('revenue'))
    doc.setdefault('meta', {})['coverage'] = {
        'kr': {'companies': kr_n, 'financials': kr_fin, 'products': kr_prod},
        'us': {'companies': len(us_all), 'financials': us_fin, 'products': us_prod_total,
               'businessText': us_biz, 'valuation': us_val_total},
        'productsFile': 'data/companies-products.json',
        'usProductsFile': 'data/companies-products-us.json',
        'usUniverseFile': 'data/us-universe.json',
    }
    doc['meta']['mergedAt'] = __import__('time').strftime('%Y-%m-%dT%H:%M:%SZ')

    js = ('/* generated by scripts/build_company_data.py + scripts/merge_universe.py — do not edit */\n'
          'window.SRS_REAL=' + json.dumps(doc, ensure_ascii=False, separators=(',', ':')) + ';\n')
    size = len(js.encode('utf-8'))
    print(json.dumps({'usScaled': scaled, 'addedKr': added_kr, 'filledExisting': filled, 'segmentsPreferred': seg_pref,
                      'krProductsNormalized': n_norm, 'usVal': us_val, 'usProducts': us_prod_n,
                      'coverage': doc['meta']['coverage'], 'sizeMB': round(size / 1048576, 2)}, ensure_ascii=False))
    if dry:
        return
    with open(DATA, 'w', encoding='utf-8') as f:
        f.write(js)
    json.dump(prod_doc, open(os.path.join(ROOT, 'data', 'companies-products.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, separators=(',', ':'))
    print('written', DATA)


if __name__ == '__main__':
    main()
