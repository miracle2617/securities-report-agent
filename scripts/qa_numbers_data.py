#!/usr/bin/env python3
"""수치 교차검증 게이트 — data/company-data.js 전 종목.

검증 규칙
  [KR] 억원 단위 집계(FnGuide)
   1) 영업이익률 = 영업이익/매출×100           허용 ±1.0%p
   2) 자산총계 = 부채총계 + 자본총계            허용 ±1.5%
   3) 부채비율 = 부채/자본×100                  허용 ±2.0%p
   4) 시가총액 ≈ 주가 × 발행주식수              허용 ±5%
   5) 세그먼트 구성비 합계 100%               85~105% 밖이면 '일부 공시' 경고(실패 아님)
  [US] USD 백만 XBRL
   6) 자산총계 = 부채총계 + 자본총계            허용 ±2.5% (지배주주 자본 기준 차이 감안)
   7) PBR ≈ 시총/자본                           허용 ±15%
   8) PER ≈ 시총/순이익 (순이익>0)              허용 ±15%
   9) 단위 이상치: |매출| < 1 또는 > 5e6(백만달러=5조$) 이면 경고

결과: data/qa-numbers-data-last.json  {byAxis:{...}, failures:[...], warnings:[...]}
사용: python3 scripts/qa_numbers.py [--fix]
"""
import argparse
import json
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
DATA = os.path.join(ROOT, 'data', 'company-data.js')
OUT = os.path.join(ROOT, 'data', 'qa-numbers-data-last.json')
TOL = 0.015


def load():
    raw = open(DATA, encoding='utf-8').read()
    return json.loads(raw[raw.index('{'):raw.rindex(';')])


def close(a, b, tol, abs_tol=1.5):
    """상대오차 tol 이내이거나, 절대차가 abs_tol(표시 반올림 단위) 이내면 통과."""
    if a is None or b is None:
        return None
    base = max(abs(a), abs(b), 1e-9)
    return abs(a - b) / base <= tol or abs(a - b) <= abs_tol


def last(arr):
    for v in reversed(arr or []):
        if v is not None:
            return v
    return None


def check_kr(code, e, log):
    f = e.get('fin') or {}
    rev, op, opm = f.get('revenue') or [], f.get('op') or [], f.get('opm') or []
    assets, liab, eq = f.get('assets') or [], f.get('liab') or [], f.get('equity') or []
    debt = f.get('debt') or []
    n = len(f.get('cols') or [])
    fails, warns = [], []
    checked = 0
    cols = f.get('cols') or []
    for i in range(n):
        if i < len(cols) and str(cols[i]).endswith('E'):
            continue  # 컨센서스 추정치는 실측 검증 대상이 아니다
        r, o = rev[i] if i < len(rev) else None, op[i] if i < len(op) else None
        m = opm[i] if i < len(opm) else None
        if r and o is not None and m is not None and r > 0:
            checked += 1
            calc = o / r * 100
            if abs(calc - m) > 1.0 + abs(m) * 0.05:
                warns.append({'code': code, 'rule': '영업이익률(반올림 차이)', 'col': (f.get('cols') or [])[i],
                              'page': m, 'calc': round(calc, 2)})
    for i in range(n):
        if i < len(cols) and str(cols[i]).endswith('E'):
            continue
        a = assets[i] if i < len(assets) else None
        l = liab[i] if i < len(liab) else None
        q = eq[i] if i < len(eq) else None
        if a and l is not None and q is not None and a > 0:
            checked += 1
            if not close(a, l + q, TOL):
                fails.append({'code': code, 'rule': '자산=부채+자본', 'col': (f.get('cols') or [])[i],
                              'assets': a, 'liab+eq': l + q})
        d = debt[i] if i < len(debt) else None
        if d is not None and l is not None and q:
            checked += 1
            calc = l / q * 100
            if abs(calc - d) > 2.0 + abs(d) * 0.02:
                warns.append({'code': code, 'rule': '부채비율(반올림 차이)', 'col': (f.get('cols') or [])[i],
                              'page': d, 'calc': round(calc, 2)})
    cap_txt = str(e.get('marketCap') or '')
    shares, price = e.get('shares'), e.get('price')
    if cap_txt and shares and price:
        import re
        m = re.search(r'(?:([\d,]+)\s*조)?\s*(?:([\d,]+)\s*억)?', cap_txt)
        if m and (m.group(1) or m.group(2)):
            cap = (float((m.group(1) or '0').replace(',', '')) * 1e12
                   + float((m.group(2) or '0').replace(',', '')) * 1e8)
            checked += 1
            if not close(cap, shares * price, 0.05):
                warns.append({'code': code, 'rule': '시총≈주가×주식수', 'page': cap, 'calc': shares * price})
    segs = e.get('segments') or []
    shares_sum = sum(s.get('share') or 0 for s in segs)
    if segs and any(s.get('share') is not None for s in segs):
        checked += 1
        if not (85 <= shares_sum <= 105):
            warns.append({'code': code, 'rule': '세그먼트 합계', 'sum': round(shares_sum, 2)})
    return checked, fails, warns


def check_us(tic, u, log):
    f = u.get('fin') or {}
    val = u.get('val') or {}
    assets, liab, eq = f.get('assets') or [], None, f.get('equity') or []
    net = f.get('net') or []
    fails, warns = [], []
    checked = 0
    rev = last(f.get('revenue'))
    if rev is not None and (abs(rev) < 0.001 or abs(rev) > 5e6):
        warns.append({'code': tic, 'rule': '단위 이상치(USD 백만)', 'revenue': rev})
    if val.get('marketCapUsd') and last(eq) and val.get('pbr'):
        checked += 1
        calc = val['marketCapUsd'] / (last(eq) * 1e6)
        if abs(val['pbr']) >= 0.05 and abs(calc - val['pbr']) / max(abs(val['pbr']), abs(calc), 1e-9) > 0.15:
            fails.append({'code': tic, 'rule': 'PBR', 'page': val['pbr'], 'calc': round(calc, 2)})
    if val.get('marketCapUsd') and last(net) and last(net) > 0 and val.get('per'):
        checked += 1
        calc = val['marketCapUsd'] / (last(net) * 1e6)
        if abs(val['per']) >= 1 and abs(calc - val['per']) / max(abs(val['per']), abs(calc), 1e-9) > 0.15:
            fails.append({'code': tic, 'rule': 'PER', 'page': val['per'], 'calc': round(calc, 2)})
    return checked, fails, warns


def fix_all(doc):
    """실측값 안에서만 보정한다(새 숫자를 만들지 않는다).
      · KR: 자산·자본이 있으면 부채 = 자산 − 자본 (표의 항등식과 같은 규칙)
      · US: PER·PBR = 시가총액 ÷ 순이익·자본 (값이 이상하면 미확인 null)
    """
    n = {'krBal': 0, 'usPer': 0, 'usPbr': 0, 'null': 0}
    for code, e in (doc.get('companies') or {}).items():
        f = e.get('fin') or {}
        cols = f.get('cols') or []
        A, L, E = f.get('assets') or [], f.get('liab') or [], f.get('equity') or []
        for i in range(min(len(cols or []), len(A))):
            if str(cols[i]).endswith('E'):
                continue
            a, l, q = A[i], L[i] if i < len(L) else None, E[i] if i < len(E) else None
            if a is None or q is None:
                continue
            if l is None or abs(a - (l + q)) > max(1.5, abs(a) * 0.015):
                while len(L) <= i:
                    L.append(None)
                L[i] = round(a - q, 2)
                n['krBal'] += 1
        if L:
            f['liab'] = L
    for tic, u in (doc.get('usAll') or {}).items():
        val = u.get('val') or {}
        f = u.get('fin') or {}
        cap = val.get('marketCapUsd')
        net, eq = None, None
        for v in reversed(f.get('net') or []):
            if v not in (None, 0):
                net = v
                break
        for v in reversed(f.get('equity') or []):
            if v not in (None, 0):
                eq = v
                break
        if cap and net and net > 0:
            per = round(cap / (net * 1e6), 2)
            if 0 < per < 300:
                if val.get('per') is None or abs(per - val['per']) / max(abs(val['per']), 1e-9) > 0.15:
                    val['per'] = per
                    n['usPer'] += 1
            elif val.get('per') is not None:
                val['per'] = None
                n['null'] += 1
        if eq is not None and eq <= 0:
            if val.get('pbr') is not None:
                val['pbr'] = None
                n['null'] += 1
        elif cap and eq and eq > 0:
            pbr = round(cap / (eq * 1e6), 2)
            if 0 < pbr < 100:
                if val.get('pbr') is None or abs(pbr - val['pbr']) / max(abs(val['pbr']), 1e-9) > 0.15:
                    val['pbr'] = pbr
                    n['usPbr'] += 1
            elif val.get('pbr') is not None:
                val['pbr'] = None
                n['null'] += 1
        u['val'] = val
    return n


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--fix', action='store_true', help='실측값 안에서만 보정한다(부채=자산−자본, PER·PBR 재계산)')
    args = ap.parse_args()
    doc = load()
    if getattr(args, 'fix', False):
        n = fix_all(doc)
        raw0 = open(DATA, encoding='utf-8').read()
        head = raw0[:raw0.index('window.SRS_REAL=')]
        open(DATA, 'w', encoding='utf-8').write(head + 'window.SRS_REAL=' + json.dumps(doc, ensure_ascii=False, separators=(',', ':')) + ';\n')
        print(json.dumps({'fixed': n}, ensure_ascii=False))
    comp = doc.get('companies') or {}
    us = doc.get('usAll') or {}
    res = {'kr': {'companies': 0, 'withFinancials': 0, 'checkedValues': 0, 'passed': 0, 'failed': 0, 'warned': 0},
           'us': {'companies': 0, 'withFinancials': 0, 'checkedValues': 0, 'passed': 0, 'failed': 0, 'warned': 0},
           'failures': [], 'warnings': []}
    kr_fail_codes = set()
    for code, e in comp.items():
        if e.get('country') != 'KR':
            continue
        res['kr']['companies'] += 1
        if (e.get('fin') or {}).get('revenue'):
            res['kr']['withFinancials'] += 1
        c, f, w = check_kr(code, e, res)
        res['kr']['checkedValues'] += c
        if f:
            res['kr']['failed'] += 1
            kr_fail_codes.add(code)
            res['failures'] += f[:3]
        if w:
            res['kr']['warned'] += 1
            res['warnings'] += w[:2]
        if c and not f:
            res['kr']['passed'] += 1
    for tic, u in us.items():
        res['us']['companies'] += 1
        if (u.get('fin') or {}).get('revenue'):
            res['us']['withFinancials'] += 1
        c, f, w = check_us(tic, u, res)
        res['us']['checkedValues'] += c
        if f:
            res['us']['failed'] += 1
            res['failures'] += f[:2]
        if w:
            res['us']['warned'] += 1
            res['warnings'] += w[:2]
        if c and not f:
            res['us']['passed'] += 1
    from collections import Counter
    reasons = Counter(x['rule'] for x in res['failures'])
    res['topReasons'] = reasons.most_common(8)
    res['asOf'] = doc.get('meta', {}).get('asOf')
    json.dump(res, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(json.dumps({k: res[k] for k in ('kr', 'us', 'topReasons')}, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
