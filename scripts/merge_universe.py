#!/usr/bin/env python3
"""수집 결과를 앱 데이터(window.SRS_REAL)로 병합.

  data/companies-kr.json        국내 2,671종목 수집 결과 → companies{}
  data/companies-products.json  국내 제품·개요(정규화 스키마) → companies[].products/segments
  data/us-extra.json            미국 밸류에이션(XBRL+시세) → usAll[].val
  data/companies-products-us.json 미국 10-K Item1 제품·사업개요 → usAll[].products/business
  data/dart/*                   OpenDART 실측(scripts/collect_dart.py) → companies[].dart
                                · 사업보고서 주요계정(2023~2025)으로 국내 재무 교차검증·보정
                                · 사업보고서 원문의 매출구성·수주상황·연구개발·가동률
                                · 공시 접수번호(rcept_no)·원문 링크

원칙
  · 큐레이션 프리셋(수작업 제품 서술)은 덮어쓰지 않는다. 빈 칸만 채운다.
  · 재무는 값이 더 많이 찬 쪽(비어있지 않은 셀 수)을 남긴다.
  · 모든 제품·세그먼트에 출처 URL·기준일·등급(primary/aggregator)을 남긴다.
  · 재무는 DART 사업보고서(공식)를 기준으로 삼는다. 집계(FnGuide)와 다르면 공식 값으로
    바꾸고 차이를 dart.check/dart.diffs 에 남긴다(출처 없는 추정은 하지 않는다).

사용: python3 scripts/merge_universe.py [--dry]
"""
import json
import os
import re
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



# --------------------------------------------------------------- OpenDART
DART_DIR = os.path.join(ROOT, 'data', 'dart')
DART_TOL = 0.01     # 1% 이내면 일치로 본다(집계 반올림 허용)


def _cmp_fin(a, b):
    if a is None or b is None:
        return None
    if abs(a - b) <= 1.0:
        return True
    return abs(a - b) / max(abs(a), abs(b), 1.0) <= DART_TOL


def _fit(arr, n):
    arr = list(arr or [])
    return (arr + [None] * n)[:n]


def apply_dart_fin(f, d):
    """DART 사업보고서 주요계정을 기준으로 fin을 보정한다.

    반환: (비교 셀 수, 대체 셀 수, 대체 내역)
    """
    years = (d or {}).get('years') or {}
    if not years:
        return 0, 0, []
    cols = list(f.get('cols') or [])
    if not cols:
        ys = [y for y in ('2023', '2024', '2025')
              if any((years.get(y) or {}).get(k) is not None for k in ('revenue', 'op', 'net'))]
        if not ys:
            return 0, 0, []
        cols = ys
        f['cols'] = cols
        f['consensus'] = [False] * len(cols)
        f['unit'] = '억원'
    n = len(cols)
    for k in ('revenue', 'op', 'net', 'opm', 'roe', 'debt', 'assets', 'liab', 'equity'):
        f[k] = _fit(f.get(k), n)
    n_cmp = n_rep = 0
    diffs = []
    for i, c in enumerate(cols):
        label = str(c)
        if label.endswith('E'):
            continue
        y = label[:4]
        dy = years.get(y)
        if not dy:
            continue
        for k in ('revenue', 'op', 'net'):
            dv = dy.get(k)
            if dv is None:
                continue
            nv = f[k][i]
            if nv is None:
                f[k][i] = dv
                n_rep += 1
                continue
            n_cmp += 1
            ok = _cmp_fin(dv, nv)
            if ok is False:
                f[k][i] = dv
                n_rep += 1
                diffs.append({'year': y, 'field': k, 'dart': dv, 'naver': nv})
        for k in ('assets', 'liab', 'equity'):
            dv = dy.get(k)
            if dv is None:
                continue
            nv = f[k][i]
            if nv is None or _cmp_fin(dv, nv) is False:
                f[k][i] = dv
    # 파생 지표 재계산(공식 값끼리 일관되게)
    for i in range(n):
        rev, op = f['revenue'][i], f['op'][i]
        net, eq, liab = f['net'][i], f['equity'][i], f['liab'][i]
        if rev not in (None, 0) and op is not None:
            f['opm'][i] = round(op / rev * 100, 2)
        if net is not None and eq not in (None, 0) and eq > 0:
            f['roe'][i] = round(net / eq * 100, 2)
        if liab is not None and eq not in (None, 0) and eq > 0:
            f['debt'][i] = round(liab / eq * 100, 2)
    src = 'DART 전자공시 사업보고서'
    f['source'] = (src + ('(%s)' % d['fsDiv'] if d.get('fsDiv') else '') +
                   ' · 네이버금융 집계(FnGuide) 교차검증')
    if d.get('annualRceptNo'):
        f['dartRceptNo'] = d['annualRceptNo']
    return n_cmp, n_rep, diffs


def sanitize_consensus(f):
    """집계 컨센서스 열이 직전 실적과 크게 어긋나면 표시하지 않는다.

    (예: 2026E 매출이 2025 실적의 2배를 넘거나, 영업이익이 4배를 넘는 값 — 소스 집계 오류)
    지운 사실을 fin.droppedConsensus 에 남겨 추정으로 메우지 않는다."""
    cols = list(f.get('cols') or [])
    if not cols or not any(str(c).endswith('E') for c in cols):
        return 0
    n = len(cols)
    rev, op, net, opm = (_fit(f.get(k), n) for k in ('revenue', 'op', 'net', 'opm'))
    eps = _fit(f.get('eps'), n)
    dropped = 0
    for i, c in enumerate(cols):
        if not str(c).endswith('E'):
            continue
        prev = [j for j in range(i) if rev[j]]
        prev_op = [j for j in range(i) if op[j] and rev[j]]
        bad = False
        if rev[i] and prev:
            r = rev[i] / rev[prev[-1]]
            if r > 2.2 or r < 0.4:
                bad = True
        if op[i] and prev_op:
            r = abs(op[i] / op[prev_op[-1]])
            if r > 4:
                bad = True
        prev_net = [j for j in range(i) if net[j]]
        if net[i] and prev_net and net[i] > 0 and net[prev_net[-1]] > 0 and net[i] / net[prev_net[-1]] > 4:
            bad = True
        prev_eps = [j for j in range(i) if eps[j]]
        if eps[i] and prev_eps and eps[i] > 0 and eps[prev_eps[-1]] > 0 and eps[i] / eps[prev_eps[-1]] > 4:
            bad = True
        if rev[i] and op[i] and abs(op[i] / rev[i] * 100) > 60:
            bad = True
        if bad:
            rev[i] = op[i] = net[i] = opm[i] = None
            dropped += 1
    if dropped:
        f['revenue'], f['op'], f['net'], f['opm'] = rev, op, net, opm
        f['droppedConsensus'] = ['컨센서스 값이 직전 실적과 2~4배 이상 차이 나 신뢰할 수 없어 표시하지 않음']
    return dropped


def ccy_kr(e):
    return (e.get('currency') or 'KRW') == 'KRW'


def apply_dart(companies_kr):
    """국내 전 종목에 DART 실측 요약(dart)을 붙이고 재무를 교차검증·보정한다."""
    def L(name, default=None):
        p = os.path.join(DART_DIR, name)
        if not os.path.exists(p):
            return default
        try:
            return json.load(open(p, encoding='utf-8'))
        except Exception:
            return default

    cmap = (L('corp-map.json') or {}).get('map') or {}
    fin = L('kr-fin.json') or {}
    ver = L('verify.json') or {}
    docs = L('kr-docs.json') or {}
    cash = L('kr-cash.json') or {}
    checks = ver.get('checks') or {}
    st = {'mapped': 0, 'fin': 0, 'compared': 0, 'replaced': 0, 'filled': 0, 'docs': 0, 'orders': 0, 'filings': 0}
    fm = L('filings-meta.json') or {}
    st['filings'] = fm.get('companies') or 0
    st['filingItems'] = fm.get('items') or 0
    for code, e in companies_kr.items():
        m = cmap.get(code) or {}
        corp = m.get('corp_code')
        if not corp:
            continue
        st['mapped'] += 1
        d = fin.get(corp) or {}
        f = e.get('fin') or {}
        if not f:
            f = {'cols': [], 'consensus': [], 'unit': '억원'}
        chk = checks.get(code) or {}
        doc = docs.get(code) or {}
        csh = cash.get(corp) or {}
        block = {'corpCode': corp, 'corpName': m.get('corp_name') or '',
                 'fsDiv': d.get('fsDiv') or '', 'source': 'OpenDART 전자공시'}
        if d.get('annualRceptNo'):
            block['annual'] = {'rceptNo': d['annualRceptNo'], 'reprt': d.get('annualReprt') or '사업보고서',
                               'url': 'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=' + d['annualRceptNo']}
        n_cmp, n_rep, diffs = (0, 0, [])
        if d.get('years'):
            n_cmp, n_rep, diffs = apply_dart_fin(f, d)
            st['compared'] += n_cmp
            st['replaced'] += n_rep
            if d.get('years', {}).get('2025'):
                st['fin'] += 1
        if not f.get('cols'):
            e.pop('fin', None)
        else:
            if ccy_kr(e):
                sanitize_consensus(f)
            e['fin'] = f
        e['dart'] = block
        block['check'] = {'status': chk.get('status') or ('dartOnly' if d.get('years') else 'none'),
                          'comparedCells': n_cmp, 'replacedCells': n_rep,
                          'diffCount': len(diffs)}
        if diffs:
            block['diffs'] = diffs[:6]
            block['diffNote'] = 'DART 사업보고서 공식 수치를 기준으로 삼았습니다(집계와 차이 %d칸).' % len(diffs)
        if d.get('latest'):
            lt = d['latest']
            block['latest'] = {'period': '2026Q3', 'periodName': lt.get('periodName') or '2026.09 누적',
                               'revenue': lt.get('revenue'), 'op': lt.get('op'), 'net': lt.get('net'),
                               'assets': lt.get('assets'), 'liab': lt.get('liab'), 'equity': lt.get('equity'),
                               'rceptNo': lt.get('rcept_no') or '',
                               'url': ('https://dart.fss.or.kr/dsaf001/main.do?rcpNo=' + lt['rcept_no']) if lt.get('rcept_no') else ''}
        if isinstance(csh, dict) and csh.get('cfo') is not None:
            block['cash'] = {'cfo': csh.get('cfo'), 'capex': csh.get('capex'), 'da': csh.get('da'),
                             'rd': csh.get('rd'), 'fsDiv': csh.get('fsDiv'),
                             'rceptNo': csh.get('rcept_no') or ''}
        mix = [it for it in (doc.get('productMix') or [])
               if it.get('share') is not None or (it.get('revenue') or 0) > 0]
        if mix:
            block['products'] = {'items': mix[:10], 'unit': doc.get('productUnit') or '억원',
                                 'title': doc.get('productTitle') or '', 'rceptNo': doc.get('rcept_no') or '',
                                 'url': doc.get('url') or ''}
            st['docs'] += 1
        if doc.get('orders'):
            # 값이 전부 '-'·공란인 껍데기 표는 싣지 않는다(원문에 수치가 없으면 빈 표가 된다)
            tables = []
            for t in doc['orders']:
                rows = [r for r in (t.get('rows') or [])
                        if any(re.search(r'\d', str(c)) for c in r)]
                if rows:
                    tables.append(dict(t, rows=rows[:12]))
            if tables:
                block['orders'] = {'tables': tables, 'rceptNo': doc.get('rcept_no') or '',
                                   'url': doc.get('url') or ''}
                st['orders'] += 1
        if doc.get('rd'):
            block['rd'] = doc['rd']
        if doc.get('util'):
            block['util'] = doc['util']
        if not (block.get('products') or block.get('orders') or block.get('latest') or diffs):
            block['note'] = 'DART 사업보고서 원문에서 매출구성·수주 표를 찾지 못했습니다(금융·리츠·SPAC 등).'
    return st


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

    dart_stats = apply_dart(kr)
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
            if k == 'dart':
                # DART 실측 블록은 수집분이 늘 때마다 최신으로 교체한다(빈 칸만 채우면 갱신이 안 됨)
                if v:
                    cur['dart'] = v
                continue
            if k == 'fin':
                # DART 사업보고서로 교차검증·보정한 재무는 공식 기준이므로 우선한다
                if (v or {}).get('dartRceptNo') or fin_score(v) > fin_score(cur.get('fin')):
                    if cur.get('fin') != v:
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
    doc.setdefault('meta', {})['dart'] = dict(dart_stats, **{
        'source': 'OpenDART 전자공시(corpCode·fnlttMultiAcnt·list·document)',
        'asOf': __import__('datetime').date.today().isoformat(),
        'verify': {k: (json.load(open(os.path.join(DART_DIR, 'verify.json'), encoding='utf-8')).get(k)
                       if os.path.exists(os.path.join(DART_DIR, 'verify.json')) else None)
                   for k in ('match', 'diff', 'dartOnly', 'naverOnly', 'none', 'compared')},
        'quota': (json.load(open(os.path.join(DART_DIR, 'quota.json'), encoding='utf-8'))
                  if os.path.exists(os.path.join(DART_DIR, 'quota.json')) else None),
    })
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
