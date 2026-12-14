#!/usr/bin/env python3
"""국내 전 종목 1Q·2Q·3Q·4Q 분기 재무제표 수집 → data/quarters/kr/{00..63}.json

원칙
  · 인증키는 환경변수 DART_API_KEY / DART_KEY 로만 읽는다. 파일·로그에 남기지 않는다.
  · 원문(fnlttMultiAcnt·fnlttSinglAcntAll)에 있는 값만 쓴다. 없는 칸은 null.
  · 3개월 단독/누적을 섞지 않는다:
      분기보고서(11013·11012·11014)의 thstrm_amount = 당기 3개월
                                       thstrm_add_amount = 연초부터 누적
      사업보고서(11011)의 thstrm_amount = 12개월
      4Q 단독 = 사업보고서 12개월 − 3분기 누적 (같은 연결/별도 기준일 때만)
  · 재무상태표(자산·부채·자본)는 시점 잔액이므로 분기말 값 그대로.
  · 영업활동현금흐름은 현금흐름표라 누적만 공시된다 → 누적 보고서를 빼서 단독 분기를 만든다.

산출
  data/quarters/kr/{bucket}.json   {"m":{...}, "c":{종목코드:{fs,cur,u,q:{2025Q1:{...}}}}}
  data/quarters/quota-kr.json      호출 사용량

사용
  export DART_API_KEY=...            (셸에서 $DART_API_KEY 로 읽힘)
  python3 scripts/collect_quarters_kr.py --step multi
  python3 scripts/collect_quarters_kr.py --step cash --cash-limit 300
"""
import argparse
import json
import os
import re
import sys
import time
import concurrent.futures as cf

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import collect_dart as D  # fetch·quota·파싱 유틸 재사용 (키는 환경변수만)

ROOT = D.ROOT
DATA = D.DATA
OUT = os.path.join(DATA, 'quarters', 'kr')
os.makedirs(OUT, exist_ok=True)

REPORTS = [
    ('2025', '11013', '2025Q1'),
    ('2025', '11012', '2025Q2'),
    ('2025', '11014', '2025Q3'),
    ('2025', '11011', '2025FY'),
    ('2026', '11013', '2026Q1'),
    ('2026', '11012', '2026Q2'),
    ('2026', '11014', '2026Q3'),
]

ACC = {
    'rev': re.compile(r'^(매출액|영업수익|수익\(매출액\)|순영업수익|보험수익|이자수익|매출|영업수입)$'),
    'op': re.compile(r'^(영업이익|영업이익\(손실\)|영업손익)$'),
    'net': re.compile(r'^(당기순이익|당기순이익\(손실\)|당기순손익|분기순이익|반기순이익|분기순이익\(손실\)|반기순이익\(손실\))$'),
    'assets': re.compile(r'^자산총계$'),
    'liab': re.compile(r'^부채총계$'),
    'equity': re.compile(r'^자본총계$'),
}


def log(*a):
    print(*a, flush=True)


def num(v):
    """'1,234,567' / '△1,234' → float(원). 없으면 None."""
    return D.parse_amount(v)


def eok(v):
    return None if v is None else round(v / 1e8, 1)


def rows_by_corp(rows):
    out = {}
    for r in rows:
        out.setdefault(str(r.get('corp_code')), []).append(r)
    return out


def pick_rows(rows):
    """CFS 우선, 없으면 OFS. 한 보고서는 한 기준으로만 읽는다."""
    by = {}
    for r in rows:
        by.setdefault(r.get('fs_div') or '', []).append(r)
    for pref in ('CFS', 'OFS'):
        if by.get(pref):
            return pref, by[pref]
    return '', []


def accounts(sel):
    """주요계정 rows → 계정 dict (3개월·누적·전년동기)."""
    got = {}
    for r in sel:
        nm = re.sub(r'\s+', '', str(r.get('account_nm') or ''))
        key = None
        for k, rx in ACC.items():
            if rx.match(nm):
                key = k
                break
        if not key:
            continue
        cur = num(r.get('thstrm_amount'))
        add = num(r.get('thstrm_add_amount'))
        prev = num(r.get('frmtrm_amount'))
        slot = got.setdefault(key, {})
        if slot.get('v') is None and cur is not None:
            slot['v'] = cur
            slot['a'] = add
            slot['p'] = prev
    return got


def step_multi(only=None):
    key = D.dart_key()
    cmap = D.load_corp_map()['map']
    kr = json.load(open(os.path.join(DATA, 'companies-kr.json'), encoding='utf-8'))
    code_of = {}
    for code in kr:
        cc = (cmap.get(code) or {}).get('corp_code')
        if cc:
            code_of.setdefault(cc, []).append(code)
    corps = sorted(code_of)
    batches = [corps[i:i + 90] for i in range(0, len(corps), 90)]
    if only:
        batches = batches[:only]
    log('multi: %d사 / %d배치' % (len(corps), len(batches)))

    # corp_code → {period: {…}}
    store = {}
    jobs = []
    for bi, batch in enumerate(batches):
        for year, reprt, label in REPORTS:
            jobs.append((bi, batch, year, reprt, label))
    log('multi: 요청 %d건 (동시 6)' % len(jobs))

    def work(job):
        bi, batch, year, reprt, label = job
        if not D.quota_ok():
            return label, None, 'quota'
        d = D.api_json('fnlttMultiAcnt.json',
                       {'crtfc_key': key, 'corp_code': ','.join(batch),
                        'bsns_year': year, 'reprt_code': reprt},
                       cache_name='qmulti-%s-%s-%s-%s' % (year, reprt, batch[0], batch[-1]))
        st = D.status_of(d)
        if st in ('020', '021'):
            time.sleep(1.2)
            d = D.api_json('fnlttMultiAcnt.json',
                           {'crtfc_key': key, 'corp_code': ','.join(batch),
                            'bsns_year': year, 'reprt_code': reprt},
                           cache_name='qmulti-%s-%s-%s-%s-r' % (year, reprt, batch[0], batch[-1]))
            st = D.status_of(d)
        return label, (d, st), None

    n = 0
    with cf.ThreadPoolExecutor(max_workers=6) as ex:
        for label, got, err in ex.map(work, jobs):
            n += 1
            if err:
                continue
            d, st = got
            rows = (d or {}).get('list') or []
            if st not in (None, '000', '013') and st != '020':
                log('  ! %s status %s' % (label, st))
            for corp, rs in rows_by_corp(rows).items():
                fs, sel = pick_rows(rs)
                acc = accounts(sel)
                if not acc:
                    continue
                rcp = next((x.get('rcept_no') for x in sel if x.get('rcept_no')), '')
                rec = {'fs': fs}
                for k, slot in acc.items():
                    if slot.get('v') is None:
                        continue
                    rec[k] = eok(slot['v'])
                    if slot.get('a') is not None:
                        rec[k + 'Y'] = eok(slot['a'])
                    if slot.get('p') is not None:
                        rec[k + 'P'] = eok(slot['p'])
                rec['rcp'] = rcp
                rec['reprt'] = reprt
                store.setdefault(corp, {})[label] = rec
            if n % 20 == 0:
                log('  · %d/%d (누적 %d사)' % (n, len(jobs), len(store)))
                D.quota_save()
    D.quota_save()
    log('  · 수집 완료 %d사 · 오늘 호출 %d/%d' % (len(store), D.QUOTA['used'], D.QUOTA['limit']))

    # ---- 4Q 단독 = 연간 − 3Q 누적 (같은 기준·둘 다 실측일 때만)
    derived = 0
    for corp, per in store.items():
        fy = per.get('2025FY')
        q3 = per.get('2025Q3')
        if not fy or not q3:
            continue
        if fy.get('fs') != q3.get('fs'):
            continue
        q4 = {'fs': fy.get('fs'), 'rcp': fy.get('rcp'), 'reprt': '11011', 'derived': 'FY-9M'}
        ok = False
        for k in ('rev', 'op', 'net'):
            a, b = fy.get(k), q3.get(k + 'Y')
            if a is None or b is None:
                continue
            # 3개월 값이 누적보다 클 수 없고, 누적이 연간을 크게 넘으면 표본이 어긋난 것으로 본다
            if abs(b) > abs(a) * 1.02 + 1:
                continue
            q4[k] = round(a - b, 1)
            ok = True
        for k in ('assets', 'liab', 'equity'):
            if fy.get(k) is not None:
                q4[k] = fy[k]
        if ok:
            per['2025Q4'] = q4
            derived += 1
    log('4Q 파생(FY−9M): %d사' % derived)

    # ---- 샤드 저장
    shards = {}
    stats = {p: 0 for p in ('2025Q1', '2025Q2', '2025Q3', '2025Q4', '2026Q1', '2026Q2', '2026Q3')}
    out = {}
    for corp, per in store.items():
        codes = code_of.get(corp) or []
        if not codes:
            continue
        codes = sorted(codes)
        q = {}
        for label in ('2025Q1', '2025Q2', '2025Q3', '2025Q4', '2026Q1', '2026Q2', '2026Q3'):
            rec = per.get(label)
            if not rec:
                continue
            row = {}
            for k in ('rev', 'op', 'net', 'assets', 'liab', 'equity'):
                if rec.get(k) is not None:
                    row[k] = rec[k]
            for k in ('revY', 'opY', 'netY', 'revP', 'opP', 'netP'):
                if rec.get(k) is not None:
                    row[k] = rec[k]
            if rec.get('rcp'):
                row['r'] = rec['rcp']
            if rec.get('derived'):
                row['d'] = rec['derived']
            if row:
                q[label] = row
                stats[label] += 1
        if q:
            fs = per.get('2025Q3', per.get('2025FY', {})).get('fs') or ''
            for code in codes:
                out[code] = {'fs': fs, 'cur': 'KRW', 'u': '억원', 'q': q}
    for code, rec in out.items():
        b = bucket(code)
        shards.setdefault(b, {})[code] = rec
    meta = {'asOf': time.strftime('%Y-%m-%d'),
            'src': 'OpenDART fnlttMultiAcnt (분기·반기·사업보고서 주요계정)',
            'unit': '억원', 'periods': ['2025Q1', '2025Q2', '2025Q3', '2025Q4', '2026Q1', '2026Q2', '2026Q3'],
            'coverage': stats, 'companies': len(out)}
    for b in range(64):
        name = '%02d' % b
        payload = {'m': meta, 'c': shards.get(name, {})}
        json.dump(payload, open(os.path.join(OUT, name + '.json'), 'w', encoding='utf-8'),
                  ensure_ascii=False, separators=(',', ':'))
    json.dump(meta, open(os.path.join(DATA, 'quarters', 'kr-meta.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, indent=1)
    log('저장: %d사 · %s' % (len(out), stats))
    log('오늘 호출 %d/%d' % (D.QUOTA['used'], D.QUOTA['limit']))


def bucket(code):
    s = sum(ord(c) for c in str(code).upper())
    return '%02d' % (s % 64)


# ------------------------------------------------------------------ 현금흐름
CF_OP = ('ifrs-full_CashFlowsFromUsedInOperatingActivities',)
CF_INV = ('ifrs-full_CashFlowsFromUsedInInvestingActivities',)
CF_FIN = ('ifrs-full_CashFlowsFromUsedInFinancingActivities',)
CAPEX = ('ifrs-full_PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities',
         'ifrs-full_AcquisitionOfPropertyPlantAndEquipment')


def cf_of(rows):
    got = {}
    for r in rows:
        aid = str(r.get('account_id') or '')
        nm = re.sub(r'\s+', '', str(r.get('account_nm') or ''))
        if str(r.get('sj_div')) != 'CF' and not nm.startswith(('영업활동', '투자활동', '재무활동')):
            continue
        v = num(r.get('thstrm_amount'))
        if v is None:
            continue
        if aid in CF_OP or re.match(r'^영업활동(으로인한|에의한)?(현금)?흐름$', nm):
            got.setdefault('ocf', v)
        elif aid in CF_INV or re.match(r'^투자활동(으로인한|에의한)?(현금)?흐름$', nm):
            got.setdefault('icf', v)
        elif aid in CF_FIN or re.match(r'^재무활동(으로인한|에의한)?(현금)?흐름$', nm):
            got.setdefault('fcf', v)
        elif aid in CAPEX or nm.startswith('유형자산의취득'):
            got.setdefault('capex', v)
    return got


def priority(kr, limit):
    def cap(c):
        s = str(c.get('marketCap') or '')
        m = re.match(r'([\d,.]+)\s*조', s)
        if m:
            return float(m.group(1).replace(',', '')) * 10000
        m = re.match(r'([\d,.]+)\s*억', s)
        if m:
            return float(m.group(1).replace(',', ''))
        return 0
    rows = sorted(kr.values(), key=cap, reverse=True)
    return [r['code'] for r in rows[:limit]]


def cache_only(name):
    """API 호출 없이 캐시된 원응답만 읽는다(중단 후 재개용)."""
    cp = D._cache_path(name)
    if not os.path.exists(cp):
        return None
    try:
        return json.loads(open(cp, encoding='utf-8').read())
    except Exception:
        return None


def step_cash(limit=300, workers=6, merge_only=False):
    key = D.dart_key()
    cmap = D.load_corp_map()['map']
    kr = json.load(open(os.path.join(DATA, 'companies-kr.json'), encoding='utf-8'))
    codes = priority(kr, limit)
    log('cash: %d종목 (2025·2026 분기 누적 CFO)' % len(codes))
    qmeta = json.load(open(os.path.join(DATA, 'quarters', 'kr-meta.json'), encoding='utf-8'))
    shards = {}
    for b in range(64):
        p = os.path.join(OUT, '%02d.json' % b)
        if os.path.exists(p):
            shards[b] = json.load(open(p, encoding='utf-8'))
    by_code = {}
    for b, pay in shards.items():
        for code, rec in pay.get('c', {}).items():
            by_code[code] = (b, rec)

    jobs = []
    for code in codes:
        corp = (cmap.get(code) or {}).get('corp_code')
        if not corp:
            continue
        fs = (by_code.get(code, (None, {}))[1] or {}).get('fs') or 'CFS'
        for year, reprt in (('2025', '11013'), ('2025', '11012'), ('2025', '11014'),
                            ('2026', '11013'), ('2026', '11012'), ('2026', '11014')):
            jobs.append((code, corp, fs, year, reprt))

    got = {}

    def work(job):
        code, corp, fs, year, reprt = job
        for f in ([fs] if fs else []) + ['CFS', 'OFS']:
            if merge_only:
                d = cache_only('qcf-%s-%s-%s-%s' % (year, reprt, corp, f))
                rows = (d or {}).get('list') or []
                if rows:
                    return code, (year, reprt), cf_of(rows)
                continue
            d = D.api_json('fnlttSinglAcntAll.json',
                           {'crtfc_key': key, 'corp_code': corp, 'bsns_year': year,
                            'reprt_code': reprt, 'fs_div': f},
                           cache_name='qcf-%s-%s-%s-%s' % (year, reprt, corp, f))
            rows = (d or {}).get('list') or []
            if rows:
                return code, (year, reprt), cf_of(rows)
        return code, (year, reprt), {}

    n = 0
    with cf.ThreadPoolExecutor(max_workers=workers) as ex:
        for code, (year, reprt), vals in ex.map(work, jobs):
            got.setdefault(code, {})[(year, reprt)] = vals
            n += 1
            if n % 120 == 0:
                log('  · %d/%d' % (n, len(jobs)))
    D.quota_save()

    # 누적 → 단독 분기
    cash = {}
    annual = {}
    p = os.path.join(DATA, 'dart', 'kr-cash.json')
    if os.path.exists(p):
        annual = json.load(open(p, encoding='utf-8'))
    for code, year_fs in got.items():
        c = {}
        for year, qs in (('2025', [('11013', 'Q1'), ('11012', 'Q2'), ('11014', 'Q3')]),
                         ('2026', [('11013', 'Q1'), ('11012', 'Q2'), ('11014', 'Q3')])):
            cum = [year_fs.get((year, r), {}) for r, _ in qs]
            prev = 0.0
            for i, (r, q) in enumerate(qs):
                cur = cum[i].get('ocf')
                if cur is None:
                    continue
                c['%s%s%s' % (year, q, 'ocf')] = eok(cur - prev) if i else eok(cur)
                if cum[i].get('capex') is not None:
                    c['%s%s%s' % (year, q, 'capex')] = eok(cum[i]['capex'] - (cum[i - 1].get('capex') or 0) if i else cum[i]['capex'])
                prev = cur
        # 2025 4Q = 연간 CFO − 9M 누적
        ann = (annual.get((cmap.get(code) or {}).get('corp_code')) or {}).get('cfo')
        q3 = year_fs.get(('2025', '11014'), {}).get('ocf')
        if ann is not None and q3 is not None:
            c['2025Q4ocf'] = round(float(ann) - eok(q3), 1)
        if c:
            cash[code] = c

    # 기존 분기 레코드에 ocf만 병합
    merged = 0
    for code, c in cash.items():
        if code not in by_code:
            continue
        b, rec = by_code[code]
        q = rec.get('q') or {}
        for label in list(q):
            v = c.get(label + 'ocf')
            if v is not None:
                q[label]['ocf'] = v
                merged += 1
        if rec:
            shards[b]['c'][code] = rec
    for b, pay in shards.items():
        json.dump(pay, open(os.path.join(OUT, '%02d.json' % b), 'w', encoding='utf-8'),
                  ensure_ascii=False, separators=(',', ':'))
    log('cash: %d종목 병합 · ocf 칸 %d개' % (len(cash), merged))
    log('오늘 호출 %d/%d' % (D.QUOTA['used'], D.QUOTA['limit']))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--step', default='multi', choices=['multi', 'cash', 'all'])
    ap.add_argument('--batches', type=int, default=0)
    ap.add_argument('--cash-limit', type=int, default=300)
    ap.add_argument('--merge-only', action='store_true')
    ap.add_argument('--max-calls', type=int, default=0)
    args = ap.parse_args()
    if args.max_calls:
        D.QUOTA['limit'] = args.max_calls
    if args.step in ('multi', 'all'):
        step_multi(args.batches or None)
    if args.step in ('cash', 'all'):
        step_cash(args.cash_limit, merge_only=args.merge_only)


if __name__ == '__main__':
    main()
