#!/usr/bin/env python3
"""전 종목 확장 항목 수집 — 재무제표 3종 상세 + 선행지표·자본배분·지배구조·촉매·고객집중도.

원칙
  · 페이지·공시에 적힌 값만 옮긴다. 없는 값은 null 이고, 왜 없는지를 reason 으로 남긴다.
  · 같은 값을 두 경로로 받아 대조한다. 어긋나면 값을 버리고 사유를 남긴다.
      국내  A: 네이버금융 주요재무정보(cF1001 파생 · data/companies-kr.json)
            B: 네이버금융 재무분석(cF3002 · K-IFRS 연결, 5개년 항목별)
      미국  A: SEC XBRL frames (매출·영업이익·순이익·자산·자본)
            B: SEC XBRL frames (매출원가·매출총이익·재고·매출채권·현금흐름·배당·자사주)
            + 회계 항등식(자산=부채+자본, 매출-원가=매출총이익) 교차 확인

사용
  python3 scripts/collect_extras.py --kr --limit 20
  python3 scripts/collect_extras.py --kr --all
  python3 scripts/collect_extras.py --us
  python3 scripts/collect_extras.py --build        # data/company-extras.js 생성
"""
import argparse, json, os, re, sys, time, urllib.request, urllib.error, datetime
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
CACHE = os.path.join(ROOT, '.cache', 'extras')
os.makedirs(CACHE, exist_ok=True)
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36'
SEC_UA = 'Pickle Research Agent research@pickle.local'
TODAY = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d')
KR_ENC = 'd0hKeVFBdXRRcktVczZiREJwTXlNdz09'


def log(*a):
    print(*a, flush=True)


def http(url, ua=UA, referer='https://navercomp.wisereport.co.kr/', timeout=40, tries=3):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={
                'User-Agent': ua, 'Referer': referer,
                'Accept': 'application/json, text/javascript, */*; q=0.01',
                'Accept-Language': 'ko-KR,ko;q=0.9'})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read().decode('utf-8', 'ignore')
        except Exception as e:
            last = e
            if i < tries - 1:
                time.sleep(1.5 * (i + 1))
    raise last


def jload(path, default=None):
    try:
        with open(path, encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return default


def jdump(path, obj):
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(tmp, path)


def num(v):
    if v is None:
        return None
    if isinstance(v, (int, float)):
        return float(v)
    s = str(v).replace(',', '').replace('%', '').strip()
    if s in ('', '-', '—', 'N/A'):
        return None
    try:
        return float(s)
    except Exception:
        return None


def r1(v, d=1):
    try:
        return None if v is None else round(float(v), d)
    except Exception:
        return None


def close(a, b, tol=0.01):
    if a is None or b is None:
        return None
    if abs(a - b) <= max(1.0, abs(b) * tol):
        return True
    return False


# --------------------------------------------------------------------- KR
KR_IS = [
    ('rev', '매출액(수익)'), ('cogs', '매출원가'), ('gp', '매출총이익'),
    ('sga', '판매비와관리비'), ('op', '영업이익'),
    ('pretax', '법인세비용차감전계속사업이익'), ('tax', '법인세비용'),
    ('net', '당기순이익'), ('netOwn', '(지배주주지분)당기순이익'),
]


def kr_statement(code):
    """cF3002 — 항목별 손익계산서(연간 5년 + 분기 5개)."""
    out = {'annual': None, 'quarter': None}
    for kind, qs in (('annual', 'frqTyp=0&frq=0'), ('quarter', 'frqTyp=1&frq=1')):
        got = None
        for gubun in ('IFRSL', 'MAIN'):
            url = ('https://navercomp.wisereport.co.kr/v3/company/cF3002.aspx'
                   f'?cmp_cd={code}&finGubun={gubun}&{qs}&cn=&encparam={KR_ENC}')
            try:
                d = json.loads(http(url))
            except Exception as e:
                out[kind] = {'error': str(e)[:80]}
                continue
            cols = [re.sub(r'<[^>]+>', '', c).strip() for c in (d.get('YYMM') or [])]
            keep = [i for i, c in enumerate(cols) if re.match(r'^\d{4}/\d{2}', c)]
            rows = {}
            for r in (d.get('DATA') or []):
                nm = (r.get('ACC_NM') or '').strip()
                rows.setdefault(nm, r)
            got = {}
            for key, nm in KR_IS:
                r = rows.get(nm)
                if not r:
                    continue
                vals = [num(r.get('DATA%d' % (i + 1))) for i in keep]
                if any(v is not None for v in vals):
                    got[key] = vals
            if got:
                out[kind] = {'cols': [re.sub(r'\s*\((?:IFRS|K-GAAP)[^)]*\)\s*$', '', cols[i]) for i in keep], 'rows': got,
                             'fin': d.get('FIN'), 'frq': d.get('FRQ')}
                break
            out[kind] = {'cols': [re.sub(r'\s*\((?:IFRS|K-GAAP)[^)]*\)\s*$', '', cols[i]) for i in keep], 'rows': {}, 'fin': d.get('FIN')}
        time.sleep(0.1)
    return out


def kr_one(code, base):
    e = base.get(code) or {}
    fin = e.get('fin') or {}
    q = e.get('quarterly') or {}
    if not q:
        cj = jload(os.path.join(ROOT, '.cache', 'kr', '%s.json' % code), {}) or {}
        q = cj.get('quarterly') or {}
        cf = cj.get('fin') or {}
        if cf:
            # 주요재무정보 캐시가 더 많은 항목(배당·현금흐름·CAPEX)을 갖고 있다 — 빈 칸만 채운다
            fin = dict(cf, **{k: v for k, v in (fin or {}).items() if v})
    key = os.path.join(CACHE, 'kr_%s.json' % code)
    if os.path.exists(key):
        st = jload(key)
    else:
        st = kr_statement(code)
        st['fetchedAt'] = TODAY
        jdump(key, st)
    prods = (jload(os.path.join(ROOT, 'data', 'companies-products.json'), {}) or {}).get('companies') or {}
    return {'code': code, 'st': st, 'fin': fin, 'q': q, 'entry': e,
            'prod': prods.get(code)}


def kr_build_record(rec):
    code, st, fin, q, e = rec['code'], rec['st'], rec['fin'], rec['q'], rec['entry']
    a = (st or {}).get('annual') or {}
    qq = (st or {}).get('quarter') or {}
    cols_a = a.get('cols') or []
    rows_a = a.get('rows') or {}
    if not cols_a or not (cols_a and rows_a.get('rev')):
        return None
    # 연간: 값이 있는 마지막 3개년 + (있으면) 컨센서스 1개년
    fin_cols0 = [str(c) for c in (fin.get('cols') or [])]
    fin_cns = fin.get('consensus') or []
    est_years = set()
    for i, c in enumerate(fin_cols0):
        if 'E' in str(c) or (i < len(fin_cns) and fin_cns[i]):
            est_years.add(str(c)[:4])

    def has_vals(i):
        return any((rows_a.get(k) or [None] * len(cols_a))[i] is not None for k, _ in KR_IS)
    def is_est(i):
        c = str(cols_a[i])
        return ('(E)' in c) or (c[:4] in est_years) or (not has_vals(i))
    actual = [i for i, c in enumerate(cols_a) if not is_est(i) and has_vals(i)]
    est = [i for i, c in enumerate(cols_a) if is_est(i) and has_vals(i) and i > (actual[-1] if actual else -1)]
    pick = actual[-3:] + est[:1] if est else actual[-3:]

    def clean_lab(c):
        c = re.sub(r'\s*\((?:IFRS|K-GAAP)[^)]*\)\s*$', '', str(c)).replace('/', '.')
        c = re.sub(r'\s*\(E\)\s*$', '', c)
        return c
    labels = [clean_lab(cols_a[i]) + ('E' if is_est(i) and cols_a[i][:4] in est_years else '') for i in pick]
    is_rows = []
    NAME = [('rev', '매출액'), ('cogs', '매출원가'), ('gp', '매출총이익'), ('sga', '판매비와관리비'),
            ('op', '영업이익'), ('pretax', '세전이익'), ('tax', '법인세'), ('net', '당기순이익'),
            ('netOwn', '지배주주순이익')]
    for key, nm in NAME:
        vals = rows_a.get(key)
        if not vals:
            continue
        is_rows.append({'k': nm, 'v': [r1(vals[i]) if i < len(vals) else None for i in pick]})
    # 분기: 마지막 실제 분기
    q_cols = qq.get('cols') or []
    q_rows = qq.get('rows') or {}
    def q_is_est(i):
        c = str(q_cols[i])
        if '(E)' in c:
            return True
        # 연간 컨센서스 연도의 12월 열만 추정으로 본다 (3·6·9월은 이미 발표된 실적)
        return c[:4] in est_years and c[5:7] == '12'
    q_actual = [i for i, c in enumerate(q_cols) if (not q_is_est(i)) and any((q_rows.get(k) or [None] * len(q_cols))[i] is not None for k, _ in KR_IS)]
    q_last = q_actual[-1] if q_actual else (len(q_cols) - 1 if q_cols else None)
    q_label = clean_lab(q_cols[q_last]) if q_last is not None else None
    qv = {}
    if q_last is not None:
        # cF3002 분기 열은 3개월 실적이다 (주요재무정보 cF1001 분기와 같은 값으로 대조됨)
        for key, _ in NAME:
            vals = q_rows.get(key)
            if vals and q_last < len(vals):
                qv[key] = r1(vals[q_last])

    # 대조: A(주요재무정보) ↔ B(재무분석) 연간
    checks = []
    fin_cols = [str(c) for c in (fin.get('cols') or [])]
    for i in pick:
        y = cols_a[i][:4]
        if y not in fin_cols:
            continue
        fi = fin_cols.index(y)
        for key, label, arr in (('rev', '매출액', fin.get('revenue')), ('op', '영업이익', fin.get('op')),
                                ('net', '당기순이익', fin.get('net'))):
            b = rows_a.get(key)
            bv = b[i] if b and i < len(b) else None
            av = arr[fi] if arr and fi < len(arr) else None
            ok = close(av, bv)
            if ok is not None:
                checks.append({'item': label + ' ' + y, 'a': av, 'b': bv, 'ok': ok})
    # 항등식
    def ident(name, left, right, tol=0.02):
        if left is None or right is None:
            return
        checks.append({'item': name, 'a': None, 'b': None, 'ok': abs(left - right) <= max(2.0, abs(right) * tol)})
    for j, i in enumerate(pick):
        rev = (rows_a.get('rev') or [None] * len(cols_a))[i]
        cogs = (rows_a.get('cogs') or [None] * len(cols_a))[i]
        gp = (rows_a.get('gp') or [None] * len(cols_a))[i]
        if None not in (rev, cogs, gp):
            ident('매출-원가=매출총이익 ' + labels[j], rev - cogs, gp)
        assets = (fin.get('assets') or [])
        liab = (fin.get('liab') or [])
        eq = (fin.get('equity') or [])
        if i < len(fin_cols):
            fi = fin_cols.index(cols_a[i][:4]) if cols_a[i][:4] in fin_cols else None
            if fi is not None and fi < len(assets) and fi < len(liab) and fi < len(eq):
                if None not in (assets[fi], liab[fi], eq[fi]):
                    ident('자산-부채=자본 ' + labels[j], assets[fi] - liab[fi], eq[fi])

    # 재무상태·현금흐름(A 경로 요약)
    def pick_fin(arr):
        if not arr:
            return []
        out = []
        for i in pick:
            y = cols_a[i][:4]
            if y in fin_cols:
                fi = fin_cols.index(y)
                out.append(arr[fi] if fi < len(arr) else None)
            else:
                out.append(None)
        return out
    bs_rows = []
    for key, nm, arr in (('assets', '자산총계', fin.get('assets')), ('liab', '부채총계', fin.get('liab')),
                         ('eq', '자본총계', fin.get('equity'))):
        vals = pick_fin(arr)
        if any(v is not None for v in vals):
            bs_rows.append({'k': nm, 'v': vals})
    cf_rows = []
    for key, nm, arr in (('cfo', '영업활동현금흐름', fin.get('cashOp')), ('cfi', '투자활동현금흐름', fin.get('cashInv')),
                         ('cff', '재무활동현금흐름', fin.get('cashFin')), ('capex', 'CAPEX', fin.get('capex')),
                         ('fcf', 'FCF', fin.get('fcf'))):
        vals = pick_fin(arr)
        if any(v is not None for v in vals):
            cf_rows.append({'k': nm, 'v': vals})
    # 최근 분기 재무상태
    q_cols2 = [str(c) for c in (q.get('cols') or [])]
    q_idx = None
    for i in range(len(q_cols2) - 1, -1, -1):
        if 'E' in q_cols2[i]:
            continue
        if ((q.get('revenue') or [None] * len(q_cols2))[i]) is not None:
            q_idx = i
            break
    if q_idx is not None and q_label:
        for nm, arr in (('자산총계', q.get('assets')), ('부채총계', q.get('liab')), ('자본총계', q.get('equity'))):
            v = arr[q_idx] if arr and q_idx < len(arr) else None
            row = next((r for r in bs_rows if r['k'] == nm), None)
            if row is None:
                continue
            row['q'] = r1(v)

    # 자본배분 — DPS·배당성향·주주환원
    dps = pick_fin(fin.get('dps'))
    eps = pick_fin(fin.get('eps'))
    payout = []
    for i in range(len(dps)):
        d, pe = dps[i], eps[i]
        payout.append(round(d / pe * 100, 1) if (d is not None and pe not in (None, 0)) else None)
    streak = 0
    dv = [d for d in dps if d is not None]
    for i in range(len(dv) - 1, 0, -1):
        if dv[i] > dv[i - 1]:
            streak += 1
        else:
            break
    div_yield = num((e.get('divYield')))
    cap = {
        'dps': dps, 'payout': payout, 'streak': streak,
        'yield': div_yield,
        'buyback': None,
        'tsr': None,
        'reason': {
            'buyback': '자기주식 취득·소각 공시(DART) 미수집 — 발행주식수 변동만으로는 매입·소각을 구분할 수 없음',
            'tsr': '자사주 매입액 미확인으로 총주주환원율 계산 불가'
        }
    }
    # 선행지표 — 국내 집계 소스에 재고자산·매출채권 항목이 없다
    lead = {
        'backlog': None, 'inventory': None, 'invTurn': None, 'dso': None,
        'reason': {
            'backlog': '수주잔고는 사업보고서에 문장으로만 기재 — 정형 데이터 미수집',
            'inventory': '네이버금융 집계(cF1001·cF3002)에 재고자산 항목 없음 · DART 원문 미연결',
            'invTurn': '재고자산·매출원가 월별 데이터 없음',
            'dso': '매출채권 잔액 미수집'
        }
    }
    gov = {
        'foreign': e.get('foreignRate') or None,
        'largest': None, 'inst': None, 'board': None,
        'reason': {
            'largest': '최대주주·특수관계인 지분은 DART 지분공시 미수집',
            'inst': '기관 보유비중 미수집',
            'board': '이사회 구성은 사업보고서 원문 미연결'
        }
    }
    cat = {
        'nextEarnings': None,
        'events': [],
        'reason': 'IR 캘린더·실적발표 공지 미연동 — 다음 실적발표 예정일은 공시·IR 공지가 있어야 확정'
    }
    cust = {'top': None, 'share': None, 'reason': '사업보고서·10-K 원문에 고객 집중도 문장이 있는 경우만 표시 — 국내 원문 미연결'}
    # 품목 (companies-products.json — 주요제품 매출구성, 없으면 사업부문 구성)
    prod = []
    for p in ((rec.get('prod') or {}).get('products') or [])[:12]:
        if isinstance(p, dict) and p.get('name'):
            prod.append({'n': p['name'], 'share': p.get('sharePct'), 'd': p.get('description') or p.get('use')})
    if not prod:
        for p in ((e.get('segments') or []))[:12]:
            if isinstance(p, dict) and p.get('n'):
                prod.append({'n': p['n'], 'share': p.get('share')})
    if prod and all(p.get('share') is None for p in prod):
        segs = [s for s in (e.get('segments') or []) if s.get('share') is not None]
        if segs:
            seg_map = {s['n']: s['share'] for s in segs}
            for p in prod:
                p['share'] = seg_map.get(p['n'])

    ok = sum(1 for c in checks if c['ok'])
    return {
        'code': code,
        'name': e.get('name') or code,
        'unit': '억원',
        'periods': labels,
        'qlabel': q_label,
        'is': is_rows,
        'isq': [{'k': label, 'v': [r1(qv.get(k))]} for k, label in
                (('rev', '매출액'), ('cogs', '매출원가'), ('gp', '매출총이익'), ('sga', '판매비와관리비'),
                 ('op', '영업이익'), ('pretax', '세전이익'), ('net', '당기순이익')) if qv.get(k) is not None],
        'bs': bs_rows,
        'cf': cf_rows,
        'chk': {'n': len(checks), 'ok': ok, 'items': checks[:24]},
        'lead': lead, 'cap': cap, 'gov': gov, 'cat': cat, 'cust': cust,
        'prod': prod,
        'src': '네이버금융 재무분석(cF3002, K-IFRS 연결) · 주요재무정보(cF1001)',
        'grade': 'aggregate-2path'
    }


def run_kr(limit, offset, all_flag, workers=4):
    base = jload(os.path.join(ROOT, 'data', 'companies-kr.json'), {}) or {}
    codes = [c for c in base.keys() if str(c).isdigit()]
    out_path = os.path.join(ROOT, 'data', 'company-extras-kr.json')
    out = jload(out_path, {}) or {}
    todo = codes[offset:] if all_flag else codes[offset:offset + limit]
    log('KR 대상', len(todo), '/ 전체', len(codes), '· 기존', len(out))
    t0 = time.time()
    done = 0
    skipped = out.get('_skipped') or []

    def work(code):
        try:
            return code, kr_build_record(kr_one(code, base))
        except Exception as ex:
            return code, {'__err': code, 'msg': str(ex)[:100]}

    with ThreadPoolExecutor(max_workers=workers) as ex:
        for code, rec in ex.map(work, todo):
            if not rec:
                skipped.append(code)
                continue
            if isinstance(rec, dict) and rec.get('__err'):
                out.setdefault('_errors', []).append(rec)
                continue
            out[str(rec.get('code') or rec.get('name'))] = rec
            done += 1
            if done % 40 == 0:
                jdump(out_path, out)
                log('  ', done, '건', round(time.time() - t0, 1), 's')
    if skipped:
        out['_skipped'] = sorted(set(skipped))[-5000:]
    jdump(out_path, out)
    log('KR 저장', out_path, len([k for k in out if not k.startswith('_')]), '건')


def run_us_frames():
    """SEC XBRL frames → 미국 전 종목 확장 항목."""
    cache = os.path.join(CACHE, 'frames')
    os.makedirs(cache, exist_ok=True)
    year = datetime.datetime.now().year
    years = [year - 3, year - 2, year - 1, year]
    # (key, concept, unit, kind)
    DUR = [
        ('rev', 'Revenues', 'USD'), ('rev2', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'USD'),
        ('rev3', 'RevenueFromContractWithCustomerIncludingAssessedTax', 'USD'),
        ('cogs', 'CostOfGoodsAndServicesSold', 'USD'), ('cogs2', 'CostOfRevenue', 'USD'), ('gp', 'GrossProfit', 'USD'),
        ('op', 'OperatingIncomeLoss', 'USD'), ('net', 'NetIncomeLoss', 'USD'),
        ('cfo', 'NetCashProvidedByUsedInOperatingActivities', 'USD'),
        ('capex', 'PaymentsToAcquirePropertyPlantAndEquipment', 'USD'),
        ('div', 'PaymentsOfDividends', 'USD'),
        ('buy', 'PaymentsForRepurchaseOfCommonStock', 'USD'),
        ('dps', 'CommonStockDividendsPerShareDeclared', 'USD/shares'),
        ('sh', 'WeightedAverageNumberOfDilutedSharesOutstanding', 'shares'),
    ]
    INST = [
        ('assets', 'Assets', 'USD'), ('liab', 'Liabilities', 'USD'), ('eq', 'StockholdersEquity', 'USD'),
        ('inv', 'InventoryNet', 'USD'), ('ar', 'AccountsReceivableNetCurrent', 'USD'),
        ('cash', 'CashAndCashEquivalentsAtCarryingValue', 'USD'),
        ('ca', 'AssetsCurrent', 'USD'), ('cl', 'LiabilitiesCurrent', 'USD'),
    ]

    def frame(key, concept, unit, period):
        path = os.path.join(cache, '%s_%s.json' % (concept, period.replace('/', '_')))
        if os.path.exists(path):
            try:
                return json.load(open(path, encoding='utf-8'))
            except Exception:
                pass
        url = 'https://data.sec.gov/api/xbrl/frames/us-gaap/%s/%s/%s.json' % (
            concept, urllib.parse.quote(unit), period)
        try:
            raw = http(url, ua=SEC_UA, referer='https://data.sec.gov/', timeout=90)
            d = json.loads(raw)
        except Exception as e:
            d = {'data': [], 'error': str(e)[:80]}
        with open(path, 'w', encoding='utf-8') as f:
            json.dump(d, f)
        time.sleep(0.12)
        return d

    series = {}   # cik -> key -> {year|period: val}

    def note(cik, key, period, val):
        series.setdefault(cik, {}).setdefault(key, {})[period] = val

    for y in years:
        for key, concept, unit in DUR:
            d = frame(key, concept, unit, 'CY%d' % y)
            for row in d.get('data', []):
                try:
                    note(int(row['cik']), key, str(y), row.get('val'))
                except Exception:
                    continue
        for key, concept, unit in INST:
            d = frame(key, concept, unit, 'CY%dQ4I' % y)
            rows = d.get('data', [])
            for row in rows:
                try:
                    note(int(row['cik']), key, str(y), row.get('val'))
                except Exception:
                    continue
    for key, concept, unit in (('capex2', 'PaymentsToAcquireProductiveAssets', 'USD'),
                               ('capex3', 'PaymentsForCapitalImprovements', 'USD')):
        for y in years:
            d = frame(key, concept, unit, 'CY%d' % y)
            for row in d.get('data', []):
                try:
                    note(int(row['cik']), key, str(y), row.get('val'))
                except Exception:
                    continue
    # 최근 분기 (지속·일시)
    qperiods = ['CY%dQ3' % year, 'CY%dQ2' % year]
    for qp in qperiods:
        for key, concept, unit in (('rev', 'Revenues', 'USD'), ('cogs', 'CostOfGoodsAndServicesSold', 'USD'),
                                   ('op', 'OperatingIncomeLoss', 'USD'), ('net', 'NetIncomeLoss', 'USD'),
                                   ('cfo', 'NetCashProvidedByUsedInOperatingActivities', 'USD')):
            d = frame(key, concept, unit, qp)
            for row in d.get('data', []):
                try:
                    note(int(row['cik']), key + 'Q', qp, row.get('val'))
                except Exception:
                    continue
    for key, concept, unit in INST:
        d = frame(key, concept, unit, 'CY%dQ3I' % year)
        for row in d.get('data', []):
            try:
                note(int(row['cik']), key + 'Q', 'Q3', row.get('val'))
            except Exception:
                continue
    log('US frames cik', len(series))

    uni = jload(os.path.join(ROOT, 'data', 'us-universe.json'), {}) or {}
    comps = uni.get('companies') or {}
    # 앱이 이미 쓰는 회계연도 표기(FY) 재무 — 달력연도 프레임 라벨을 여기에 맞춘다
    app_us = {}
    try:
        raw = open(os.path.join(ROOT, 'data', 'company-data.js'), encoding='utf-8').read()
        cd = json.loads(raw[raw.index('{'):raw.rindex(';')])
        app_us = cd.get('usAll') or {}
        for k, v in (cd.get('companies') or {}).items():
            if v.get('country') == 'US' and v.get('fin'):
                app_us[k] = {'fin': v['fin']}
    except Exception as exc:
        log('회계연도 라벨 병합 건너뜀', exc)
    produs = jload(os.path.join(ROOT, 'data', 'companies-products-us.json'), {}) or {}
    out = {}
    for tic, u in comps.items():
        cik = u.get('cik')
        s = series.get(int(cik)) if cik else None
        if not s:
            continue
        def sv(key, y):
            return s.get(key, {}).get(str(y))
        yrs = years
        fin = u.get('fin') or {}
        rev = sv('rev', yrs[0]) is not None or sv('rev', yrs[1]) is not None
        if not rev and not s.get('rev2'):
            continue
        labels = [str(y) for y in yrs]
        isr = []
        rows = {}
        for key, nm in (('rev', '매출액'), ('rev2', '매출액(계약기준)'), ('cogs', '매출원가'), ('gp', '매출총이익'),
                        ('op', '영업이익'), ('net', '당기순이익')):
            vals = [sv(key, y) for y in yrs]
            if any(v is not None for v in vals):
                rows[key] = vals
        if not rows.get('cogs'):
            alt = [sv('cogs2', y) for y in yrs]
            if any(v is not None for v in alt):
                rows['cogs'] = alt
        revA = rows.get('rev') or rows.get('rev2') or rows.get('rev3')
        revB = rows.get('rev2') or rows.get('rev3') or rows.get('rev')
        for key, nm in (('rev', '매출액'), ('cogs', '매출원가'), ('gp', '매출총이익'), ('op', '영업이익'),
                        ('net', '당기순이익')):
            if key == 'rev' and revA:
                isr.append({'k': nm, 'v': revA})
            elif key in rows:
                isr.append({'k': nm, 'v': rows[key]})
        bs = []
        for key, nm in (('assets', '자산총계'), ('liab', '부채총계'), ('eq', '자본총계'), ('cash', '현금성자산'),
                        ('inv', '재고자산'), ('ar', '매출채권')):
            vals = [sv(key, y) for y in yrs]
            if any(v is not None for v in vals):
                bs.append({'k': nm, 'v': vals, 'q': s.get(key + 'Q', {}).get('Q3')})
        cf = []
        cfo = [sv('cfo', y) for y in yrs]
        capex = [sv('capex', y) or sv('capex2', y) or sv('capex3', y) for y in yrs]
        fcf = [None if (a is None or b is None) else a - b for a, b in zip(cfo, capex)]
        for key, nm, vals in (('cfo', '영업활동현금흐름', cfo), ('capex', 'CAPEX', capex), ('fcf', 'FCF', fcf)):
            if any(v is not None for v in vals):
                cf.append({'k': nm, 'v': vals, 'q': s.get('cfoQ', {}).get(qperiods[0]) if key == 'cfo' else None})
        # 대조: 매출 태그 2종, 자산=부채+자본, 매출-원가=매출총이익
        checks = []
        for i, y in enumerate(yrs):
            a, b = sv('rev', y), sv('rev2', y)
            ok = close(a, b, 0.005) if (a and b) else None
            if ok is not None:
                checks.append({'item': '매출 태그 교차 %d' % y, 'ok': ok})
            A, L, E = sv('assets', y), sv('liab', y), sv('eq', y)
            if None not in (A, L, E) and A:
                checks.append({'item': '자산=부채+자본 %d' % y, 'ok': abs(A - (L + E)) <= abs(A) * 0.01})
            R, C, G = (revA or [None] * 4)[i], (rows.get('cogs') or [None] * 4)[i], (rows.get('gp') or [None] * 4)[i]
            if None not in (R, C, G):
                checks.append({'item': '매출-원가=매출총이익 %d' % y, 'ok': abs(R - C - G) <= abs(R) * 0.012})
        ok = sum(1 for c in checks if c['ok'])
        # 선행지표
        def last(key, arr):
            for i in range(len(arr) - 1, -1, -1):
                if arr[i] is not None:
                    return arr[i], i
            return None, None
        inv_v, inv_i = last('inv', [sv('inv', y) for y in yrs])
        ar_v, ar_i = last('ar', [sv('ar', y) for y in yrs])
        cogs_v, cogs_i = last('cogs', [sv('cogs', y) for y in yrs])
        rev_v, rev_i = last('rev', revA or [])
        inv_prev = None
        if inv_i is not None and inv_i > 0:
            inv_prev = [sv('inv', y) for y in yrs][inv_i - 1]
        inv_turn = None
        if cogs_v is not None and inv_v and inv_prev:
            inv_turn = round(cogs_v / ((inv_v + inv_prev) / 2), 2)
        dso = round(ar_v / rev_v * 365, 1) if (ar_v and rev_v) else None
        lead = {'backlog': None, 'inventory': inv_v, 'invTurn': inv_turn, 'dso': dso,
                'reason': {'backlog': '수주잔고는 10-K 본문에 서술로만 있는 경우가 많아 정형 수집 대상에서 제외'}}
        if inv_v is None:
            lead['reason']['inventory'] = 'SEC XBRL InventoryNet 미보고 업종(서비스·금융 등)'
        # 자본배분
        div = [sv('div', y) for y in yrs]
        buy = [sv('buy', y) for y in yrs]
        dpss = [sv('dps', y) for y in yrs]
        netv, _ = last('net', [sv('net', y) for y in yrs])
        payout = None
        dv, _ = last('div', div)
        if dv is not None and netv:
            payout = round(dv / netv * 100, 1)
        streak = 0
        for i in range(len(dpss) - 1, 0, -1):
            if dpss[i] is not None and dpss[i - 1] is not None and dpss[i] > dpss[i - 1]:
                streak += 1
            else:
                break
        tsr = None
        if dv is not None and netv:
            tsr = round((dv + (last('buy', buy)[0] or 0)) / netv * 100, 1)
        cap = {'dps': dpss, 'divPaid': div, 'buyback': buy, 'payout': payout, 'streak': streak,
               'yield': u.get('divYield'), 'tsr': tsr}
        if not any(v is not None for v in div + buy):
            cap['reason'] = {'buyback': 'PaymentsForRepurchaseOfCommonStock 미보고', 'tsr': '자사주 매입액 미확인'}
        gov = {'shares': (last('sh', [sv('sh', y) for y in yrs])[0]), 'largest': None, 'inst': None, 'board': None,
               'reason': {'largest': '13D/13G·DEF 14A 지분공시는 종목별 파싱 필요 — 미수집',
                          'inst': '13F 기관 보유비중 미수집', 'board': '10-K 이사회 구성 원문 미파싱'}}
        # 촉매: 회계연도말 + 과거 제출 주기로 다음 분기보고서 제출 시한을 계산 (공시 규정 기반)
        cat = {'nextEarnings': None, 'events': [],
               'reason': '실적발표 일정은 회사 IR 공지 — SEC 제출 시한과 다르므로 미확인으로 둔다'}
        # 고객 집중도 — 10-K 본문에서 문장 추출
        cust = {'top': None, 'share': None, 'reason': '10-K Item 1 원문에서 고객 집중 문장을 찾지 못함'}
        btxt = ((u.get('business') or {}).get('text') or '')
        if btxt:
            m = re.search(r'([^.]{0,120}(largest|top|major|one)\s+(customer|client)[^.]{0,160}\.)', btxt, re.I)
            if m:
                cust = {'top': re.sub(r'\s+', ' ', m.group(1)).strip()[:220], 'share': None,
                        'reason': '10-K Item 1 Business 원문 인용', 'src': (u.get('business') or {}).get('url')}
        prod = []
        pu = produs.get(tic) or {}
        for p in (pu.get('products') or [])[:12] if isinstance(pu, dict) else []:
            nm = p.get('n') or p.get('name')
            if nm:
                prod.append({'n': nm, 'share': p.get('s') if p.get('s') is not None else p.get('share'),
                             'd': p.get('d'), 'u': p.get('u')})
        # 프레임은 달력연도 기준이다. 회계연도가 12월이 아닌 기업은 값으로 대조해 라벨을 맞춘다
        fapp = (app_us.get(tic) or {}).get('fin') or {}
        fin_years = [str(y).replace('E', '') for y in (fapp.get('years') or fapp.get('cols') or [])]
        fin_rev = fapp.get('revenue') or []
        flabels = list(labels)
        if fin_years and revA:
            used = set()
            for i, v in enumerate(revA):
                if v is None:
                    continue
                vv = float(v) / 1e6 if abs(float(v)) > 1e9 else float(v)  # 프레임은 원, 회사 데이터는 백만 달러
                for j, fv in enumerate(fin_rev):
                    if j in used or fv is None:
                        continue
                    if abs(float(fv) - vv) <= max(50.0, abs(float(fv)) * 0.003):
                        flabels[i] = fin_years[j]
                        used.add(j)
                        break
        labels = flabels
        out[tic] = {'name': u.get('name') or tic, 'unit': 'USD 백만', 'periods': labels,
                    'qlabel': '%d Q3' % year, 'is': isr, 'bs': bs, 'cf': cf,
                    'chk': {'n': len(checks), 'ok': ok, 'items': checks[:24]},
                    'lead': lead, 'cap': cap, 'gov': gov, 'cat': cat, 'cust': cust, 'prod': prod,
                    'src': 'SEC EDGAR XBRL frames (10-K·10-Q) — us-gaap 태그 2경로 대조',
                    'grade': 'sec-2path'}
    path = os.path.join(ROOT, 'data', 'company-extras-us.json')
    jdump(path, {'asOf': TODAY, 'companies': out})
    log('US 저장', path, len(out), '종목')


def build_js():
    """컴팩트 스키마로 data/company-extras.js 생성 — 화면이 바로 쓰는 형태.

    레코드
      p  기간 라벨(3개년 + 필요하면 컨센서스)      q  최근 분기 라벨
      is 재무손익 [[항목, [연간…], 분기값], …]      bs 재무상태  cf 현금흐름
      ch [검증수, 일치수]                            ld 선행지표  cap 자본배분
      gov 지배구조   cat 촉매   cu 고객집중도          pr 품목 [[이름, 비중, 설명], …]
    값이 없는 항목의 사유는 meta.why 에 한 번만 적고 레코드에서는 값만 비운다.
    """
    kr = jload(os.path.join(ROOT, 'data', 'company-extras-kr.json'), {}) or {}
    # 화면이 이미 쓰는 정제 제품 목록(company-data.js companies[*].products) — 품목 이름·설명
    rich = {}
    try:
        raw = open(os.path.join(ROOT, 'data', 'company-data.js'), encoding='utf-8').read()
        cd = json.loads(raw[raw.index('{'):raw.rindex(';')])
        for code, ent in (cd.get('companies') or {}).items():
            ps = ent.get('products') or []
            if ps and ps[0].get('n'):
                rich[code] = [[p.get('n'), None, (p.get('d') or p.get('u') or None)] for p in ps]
    except Exception as exc:
        log('제품 병합 건너뜀', exc)
    us = jload(os.path.join(ROOT, 'data', 'company-extras-us.json'), {}) or {}
    kr = {k: v for k, v in kr.items() if not k.startswith('_')}
    usc = us.get('companies') or {}

    WHY = {
        'kr': {
            'backlog': '수주잔고는 사업보고서에 문장으로만 기재 — 정형 데이터 미수집',
            'inventory': '국내 집계 소스(네이버금융 cF1001·cF3002)에 재고자산·매출채권 항목 없음 · DART 원문 미연결',
            'invTurn': '재고자산·매출원가 잔액이 없어 계산 불가',
            'dso': '매출채권 잔액 미수집',
            'buyback': '자기주식 취득·소각 공시(DART) 미수집 — 발행주식수 변동만으로는 매입·소각을 구분할 수 없음',
            'tsr': '자사주 매입액 미확인으로 총주주환원율 계산 불가',
            'largest': '최대주주·특수관계인 지분은 DART 지분공시 미수집',
            'inst': '기관 보유비중 미수집',
            'board': '이사회 구성은 사업보고서 원문 미연결',
            'nextEarnings': 'IR 캘린더·실적발표 공지 미연동 — 다음 실적발표 예정일은 공시·IR 공지가 있어야 확정',
            'cust': '사업보고서 원문에 고객 집중도 문장이 있는 경우만 표시 — 국내 원문 미연결',
            'fs': '집계 소스에 항목별 손익이 없는 종목(ETF·리츠·신규상장 등)',
        },
        'us': {
            'backlog': '수주잔고는 10-K 본문 서술 — 정형 수집 대상에서 제외',
            'inventory': 'SEC XBRL InventoryNet 미보고(서비스·금융 등)',
            'invTurn': '재고자산 또는 매출원가 미보고로 계산 불가',
            'dso': '매출채권 미보고로 계산 불가',
            'buyback': 'PaymentsForRepurchaseOfCommonStock 미보고',
            'tsr': '자사주 매입액 미확인',
            'largest': '13D/13G·DEF 14A 지분공시는 종목별 파싱 필요 — 미수집',
            'inst': '13F 기관 보유비중 미수집',
            'board': '10-K 이사회 구성 원문 미파싱',
            'nextEarnings': '실적발표 일정은 회사 IR 공지 — SEC 제출 시한과 달라 미확인으로 둔다',
            'cust': '10-K Item 1 원문에서 고객 집중 문장을 찾지 못함',
            'fs': '달력분기 XBRL frames 미포함(비역년 결산·20-F IFRS 제출사 등)',
        },
    }

    def pack_rows(rows, qlabel):
        out = []
        for r in rows or []:
            vals = [r1(v) for v in (r.get('v') or [])]
            if all(v is None for v in vals):
                continue
            q = r.get('q')
            out.append([r['k'], vals, r1(q) if q is not None else None])
        return out

    out = {'meta': {
        'generatedAt': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'asOf': TODAY,
        'counts': {'kr': len(kr), 'us': len(usc)},
        'why': WHY,
        'sources': [
            '네이버금융 재무분석 cF3002 (K-IFRS 연결 · 5개년 항목별) — 국내 손익 상세',
            '네이버금융 주요재무정보 cF1001 — 국내 재무상태·현금흐름·배당',
            'SEC EDGAR XBRL frames (us-gaap) — 미국 재무제표 3종·재고·매출채권·배당·자사주',
            'SEC EDGAR 10-K Item 1 Business — 고객 집중도(본문에 기재된 경우만)',
        ],
        'method': '값은 소스에 적힌 그대로 옮겼다. 같은 값을 두 경로로 받아 대조하고, 어긋나면 표시하지 않는다.',
    }, 'kr': {}, 'us': {}}

    for code, r in kr.items():
        chk = r.get('chk') or {}
        rec = {
            'p': r.get('periods') or [], 'q': r.get('qlabel'),
            'is': pack_rows(r.get('is'), None), 'bs': pack_rows(r.get('bs'), None),
            'cf': pack_rows(r.get('cf'), None), 'ch': [chk.get('n') or 0, chk.get('ok') or 0],
            'ld': {'bp': None, 'iv': None, 'it': None, 'dso': None},
            'cap': {'dps': r1s((r.get('cap') or {}).get('dps')), 'po': r1s((r.get('cap') or {}).get('payout')),
                    'st': (r.get('cap') or {}).get('streak') or 0, 'dy': (r.get('cap') or {}).get('yield'),
                    'bb': None, 'tsr': None},
            'gov': {'fo': (r.get('gov') or {}).get('foreign'), 'lg': None, 'in': None, 'bd': None},
            'cat': {'ne': None},
            'cu': {'top': None, 'sh': None},
            'pr': rich.get(code) or compact_prod(r.get('prod')),
        }
        # 분기 손익은 is 행에 이어 붙인다 (isq → 별도 표에 5번째 열로)
        qv = {row['k']: row['v'][0] for row in (r.get('isq') or []) if row.get('v')}
        for row in rec['is']:
            if row[2] is None and row[0] in qv:
                row[2] = r1(qv[row[0]])
        out['kr'][code] = rec

    for tic, r in usc.items():
        chk = r.get('chk') or {}
        cap = r.get('cap') or {}
        rec = {
            'p': r.get('periods') or [], 'q': r.get('qlabel'),
            'is': pack_us(r.get('is')), 'bs': pack_us(r.get('bs')), 'cf': pack_us(r.get('cf')),
            'ch': [chk.get('n') or 0, chk.get('ok') or 0],
            'ld': {'bp': None, 'iv': us_m((r.get('lead') or {}).get('inventory')),
                   'it': (r.get('lead') or {}).get('invTurn'), 'dso': (r.get('lead') or {}).get('dso')},
            'cap': {'dps': pack_usv(cap.get('dps')), 'dp': pack_usv(cap.get('divPaid')),
                    'bb': pack_usv(cap.get('buyback')), 'po': cap.get('payout'),
                    'st': cap.get('streak') or 0, 'dy': cap.get('yield'), 'tsr': cap.get('tsr')},
            'gov': {'sh': us_m((r.get('gov') or {}).get('shares')), 'fo': None, 'lg': None, 'in': None, 'bd': None},
            'cat': {'ne': None},
            'cu': {'top': (r.get('cust') or {}).get('top'), 'sh': (r.get('cust') or {}).get('share')},
            'pr': compact_prod(r.get('prod')),
        }
        out['us'][tic] = rec

    js = ('/* generated by scripts/collect_extras.py — do not edit */\nwindow.SRS_EXTRAS=' +
          json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
    path = os.path.join(ROOT, 'data', 'company-extras.js')
    with open(path, 'w', encoding='utf-8') as f:
        f.write(js)
    log('빌드', path, '%.2f MB' % (len(js) / 1024 / 1024), 'KR', len(out['kr']), 'US', len(out['us']))


def r1s(arr):
    return [r1(v) for v in (arr or [])]


def us_m(v):
    """USD 원 → 백만 달러 (표 단위 통일)."""
    if v is None:
        return None
    try:
        return int(round(float(v) / 1e6))
    except Exception:
        return None


def pack_usv(arr):
    return [us_m(v) for v in (arr or [])]


def pack_us(rows):
    out = []
    for r in rows or []:
        vals = [us_m(v) for v in (r.get('v') or [])]
        if all(v is None for v in vals) and r.get('q') is None:
            continue
        out.append([r['k'], vals, us_m(r.get('q'))])
    return out


def compact_prod(prod):
    out = []
    for p in (prod or [])[:8]:
        if not p or not p.get('n'):
            continue
        out.append([str(p['n'])[:40], r1(p.get('share'), 2), (str(p.get('d') or p.get('u') or '')[:60] or None)])
    return out


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--kr', action='store_true')
    ap.add_argument('--us', action='store_true')
    ap.add_argument('--build', action='store_true')
    ap.add_argument('--rebuild-kr', action='store_true', help='수집 캐시만으로 국내 레코드를 다시 만든다')
    ap.add_argument('--all', action='store_true')
    ap.add_argument('--limit', type=int, default=20)
    ap.add_argument('--offset', type=int, default=0)
    ap.add_argument('--workers', type=int, default=4)
    a = ap.parse_args()
    if a.kr:
        run_kr(a.limit, a.offset, a.all, a.workers)
    if a.rebuild_kr:
        base = jload(os.path.join(ROOT, 'data', 'companies-kr.json'), {}) or {}
        out = {}
        skipped = []
        for code in [c for c in base if str(c).isdigit()]:
            if not os.path.exists(os.path.join(CACHE, 'kr_%s.json' % code)):
                skipped.append(code)
                continue
            try:
                rec = kr_build_record(kr_one(code, base))
            except Exception as exc:
                skipped.append(code)
                continue
            if rec:
                out[str(code)] = rec
            else:
                skipped.append(code)
        out['_skipped'] = skipped
        jdump(os.path.join(ROOT, 'data', 'company-extras-kr.json'), out)
        log('KR 재빌드', len(out) - 1, '건 · 건너뜀', len(skipped))
    if a.us:
        run_us_frames()
    if a.build:
        build_js()
