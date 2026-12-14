#!/usr/bin/env python3
"""통화-티커 교차 검증·교정 — 종목 간 통화·스케일 오염을 없앤다.

문제
  · 미국 유니버스 병합 시 통화 필드가 비어 있으면 다른 경로의 기본값(USD)을 물려받아,
    실제로는 CNY·EUR·DKK·TWD로 보고하는 회사가 USD로 표기됐다(예: BABA=CNY, ASML=EUR).
  · 통화가 틀리면 KPI·표·차트·내보내기의 단위 문자열이 통째로 틀어진다(사용자가 본 'EUR 32.7B원' 유형).

원칙
  · 통화는 **그 종목(SEC CIK)의 companyfacts 원문 단위**에서만 결정한다.
  · 값은 환산하지 않는다. 통화가 바뀌면 표시 단위만 바뀐다.
  · 이름·제품·평가(price/per/pbr)는 건드리지 않고, 재무(fin)·통화만 맞춘다.

사용
  python3 scripts/fix_currency_mismatch.py --audit      # 불일치 목록·건수
  python3 scripts/fix_currency_mismatch.py --fix        # 교정 후 company-data.js 저장
"""
import argparse
import glob
import json
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
import sec_facts as F  # noqa: E402

P = os.path.join(ROOT, 'data', 'company-data.js')
CACHE = F.CACHE


def load():
    raw = open(P, encoding='utf-8').read()
    return raw[:raw.index('window.SRS_REAL=')], json.loads(raw[raw.index('{'):raw.rindex(';')])


def facts_of(cik):
    if not cik:
        return None
    p = os.path.join(CACHE, '%010d.json' % int(cik))
    if not os.path.exists(p):
        return None
    try:
        d = json.load(open(p, encoding='utf-8'))
    except Exception:
        return None
    return d if d and not d.get('none') else None


def m(v):
    return None if v is None else round(float(v) / 1e6, 1)


def fin_from(facts):
    a = facts.get('a') or {}
    years = sorted({int(y) for k in ('rev', 'op', 'net', 'assets', 'equity') for y in (a.get(k) or {}) if str(y).isdigit()})
    years = [y for y in years if y >= 2021][-4:]
    if not years:
        return None
    def gv(k, y):
        d2 = a.get(k, {}) or {}
        v = d2.get(str(y)) if str(y) in d2 else d2.get(y)
        return v

    def arr(k):
        return [m(gv(k, y)) if gv(k, y) is not None else None for y in years]
    rev, op, net, assets, eq = arr('rev'), arr('op'), arr('net'), arr('assets'), arr('equity')
    if not any(v is not None for v in rev):
        return None
    liab = [None if (x is None or e is None) else round(x - e, 1) for x, e in zip(assets, eq)]
    opm = [None if not (r and o is not None) else round(o / r * 100, 2) for r, o in zip(rev, op)]
    roe = [None if not (n is not None and e) else round(n / e * 100, 2) for n, e in zip(net, eq)]
    debt = [None if not (l is not None and e) else round(l / e * 100, 2) for l, e in zip(liab, eq)]
    return {'cols': [str(y) for y in years], 'consensus': [False] * len(years),
            'unit': facts['cur'] + ' 백만', 'revenue': rev, 'op': op, 'net': net, 'opm': opm,
            'eps': [None] * len(years), 'equity': eq, 'assets': assets, 'liab': liab, 'roe': roe,
            'debt': debt, 'per': [], 'pbr': [],
            'source': 'SEC EDGAR XBRL companyfacts (10-K/20-F) · 회계연도 종료 연도 기준'}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--audit', action='store_true')
    ap.add_argument('--fix', action='store_true')
    args = ap.parse_args()
    head, doc = load()
    us = doc.get('usAll') or {}
    # 분기 샤드의 통화(교차 확인용)
    shard = {}
    for p in glob.glob(os.path.join(ROOT, 'data', 'quarters', 'us', '*.json')):
        for tk, rec in (json.load(open(p, encoding='utf-8')).get('c') or {}).items():
            shard[tk] = rec.get('cur')
    bad = []
    fixed = 0
    implicit_set = 0
    for tk, e in us.items():
        f = e.get('fin') or {}
        unit = str(f.get('unit') or '')
        cur_entry = str(e.get('currency') or '').upper() or None
        cur_unit = None
        if len(unit) >= 3 and unit[:3].isalpha() and unit[:3].isupper():
            cur_unit = unit[:3]
        cur_facts = facts_of(e.get('cik'))
        cur_fact = (cur_facts or {}).get('cur')
        cur_shard = shard.get(tk)
        expect = cur_fact or cur_unit or cur_shard
        mismatch = []
        if expect and cur_entry and cur_entry != expect:
            mismatch.append('entry %s ≠ %s' % (cur_entry, expect))
        if cur_entry and cur_shard and cur_entry != cur_shard:
            mismatch.append('entry %s ≠ shard %s' % (cur_entry, cur_shard))
        if cur_unit and cur_fact and cur_unit != cur_fact:
            mismatch.append('unit %s ≠ facts %s' % (cur_unit, cur_fact))
        if cur_unit and cur_shard and cur_unit != cur_shard:
            mismatch.append('unit %s ≠ shard %s' % (cur_unit, cur_shard))
        if cur_fact and cur_shard and cur_fact != cur_shard:
            mismatch.append('facts %s ≠ shard %s' % (cur_fact, cur_shard))
        implicit = (not cur_entry)
        if mismatch or (implicit and expect and args.fix):
            pass
        if mismatch:
            bad.append({'ticker': tk, 'cik': e.get('cik'), 'currency': cur_entry,
                        'unitCcy': cur_unit, 'factsCcy': cur_fact, 'shardCcy': cur_shard,
                        'why': '; '.join(mismatch)})
            if args.fix:
                target = expect
                if target:
                    e['currency'] = target
                    if implicit:
                        implicit_set += 1
                    newfin = fin_from(cur_facts) if cur_facts else None
                    if newfin and (not f.get('cols') or cur_unit != target):
                        # 기존 값이 다른 통화 스케일이면 facts 시계열로 교체(환산 아님)
                        e['fin'] = newfin
                        fixed += 1
                    elif not newfin:
                        e.pop('fin', None)   # 통화를 확정할 수 없는 값은 싣지 않는다(미확인)
    # 재무 자체가 비어 있는 종목은 facts 연간 시계열로 채운다(통화도 facts 기준)
    empty_fix = 0
    if args.fix:
        for tk, e in us.items():
            f = e.get('fin') or {}
            if f.get('cols') and any(v not in (None, 0) for v in (f.get('revenue') or [])):
                continue
            fr = facts_of(e.get('cik'))
            nf = fin_from(fr) if fr else None
            if nf:
                e['fin'] = nf
                e['currency'] = fr['cur']
                empty_fix += 1
    # null 로 남은 유니버스 항목 정리 + 큐레이션 회사(companies)의 통화·재무 교정
    dropped_null = 0
    if args.fix:
        for tk in [k for k, v in list(us.items()) if v is None]:
            us.pop(tk, None)
            dropped_null += 1
        comp = doc.get('companies') or {}
        tgt = {}
        tp = os.path.join(ROOT, 'data', 'quarters', 'facts-targets.json')
        if os.path.exists(tp):
            tgt = json.load(open(tp, encoding='utf-8')).get('rows') or {}
        for tk, e in comp.items():
            cik = e.get('cik') or (tgt.get(tk) or {}).get('cik')
            fr = facts_of(cik)
            if not fr:
                continue
            nf = fin_from(fr)
            cur_unit = str((e.get('fin') or {}).get('unit') or '')[:3].upper()
            if fr['cur'] != (e.get('currency') or '').upper() or (cur_unit and cur_unit != fr['cur']) or not (e.get('fin') or {}).get('cols'):
                if nf:
                    e['cik'] = e.get('cik') or int(cik)
                    e['currency'] = fr['cur']
                    e['fin'] = dict(e.get('fin') or {}, **{k2: nf[k2] for k2 in ('cols', 'consensus', 'unit', 'revenue', 'op', 'net', 'opm', 'equity', 'assets', 'liab', 'roe', 'debt', 'source')})
                    fixed += 1
        added = 0
        # 분기 샤드에만 있는 티커도 usAll 에 넣는다(리포트가 '알 수 없는 종목'으로 떨어지지 않게)
        names = {}
        ex = os.path.join(ROOT, '.cache', 'sec-tickers-exchange.json')
        if os.path.exists(ex):
            try:
                for row in json.load(open(ex, encoding='utf-8')):
                    if row.get('ticker'):
                        names[str(row['ticker']).upper()] = {'name': row.get('name'), 'cik': row.get('cik'), 'exchange': row.get('exchange')}
            except Exception:
                pass
        tgt2 = tgt
        shard_rev = {}
        for p2 in glob.glob(os.path.join(ROOT, 'data', 'quarters', 'us', '*.json')):
            for tk2, rec2 in (json.load(open(p2, encoding='utf-8')).get('c') or {}).items():
                if any((v or {}).get('rev') is not None for v in (rec2.get('q') or {}).values()):
                    shard_rev[tk2] = True
        for tk, cur in shard.items():
            if us.get(tk) or not cur or not shard_rev.get(tk):
                continue
            info = names.get(tk) or tgt2.get(tk) or {}
            cik = info.get('cik')
            fr = facts_of(cik) if cik else None
            nf = fin_from(fr) if fr else None
            if not nf:
                continue
            us[tk] = {'name': info.get('name') or tk, 'nameEn': info.get('name') or tk,
                      'market': info.get('exchange') or 'US', 'currency': fr['cur'], 'country': 'US',
                      'code': tk, 'ticker': tk, 'cik': int(cik), 'sector': '', 'partial': True, 'secOnly': True,
                      'fin': nf, 'val': {'price': None}, 'price': None, 'asOf': '',
                      'src': 'SEC EDGAR XBRL companyfacts'}
            added += 1
        for tk, e in comp.items():
            if us.get(tk):
                continue
            fr = facts_of(e.get('cik'))
            nf = fin_from(fr) if fr else None
            if not nf:
                continue
            us[tk] = {'name': e.get('name') or tk, 'nameEn': e.get('nameEn') or e.get('name') or tk,
                      'market': e.get('market') or 'NYSE', 'currency': fr['cur'], 'country': 'US',
                      'code': tk, 'ticker': tk, 'cik': int(e.get('cik')), 'sector': e.get('sector') or '',
                      'partial': True, 'secOnly': True, 'fin': nf,
                      'val': e.get('val') or {'price': e.get('price')},
                      'price': e.get('price'), 'marketValueLocal': e.get('marketValueLocal'),
                      'asOf': e.get('asOf') or '', 'src': 'SEC 20-F/40-F XBRL companyfacts'}
            added += 1
        with open(P, 'w', encoding='utf-8') as fh:
            fh.write(head + 'window.SRS_REAL=' + json.dumps(doc, ensure_ascii=False, separators=(',', ':')) + ';\n')
        print('빈 재무 보강 %d · null 정리 %d · 큐레이션 통화교정 %d · usAll 추가 %d 저장' % (empty_fix, dropped_null, fixed, added))
    print('통화 불일치 %d종목 / usAll %d' % (len(bad), len(us)))
    from collections import Counter
    print('유형:', Counter(x['why'].split(' ')[0] for x in bad).most_common(8))
    for x in bad[:20]:
        print(' ', x['ticker'], x['currency'], '|', x['why'])
    if args.fix:
        with open(P, 'w', encoding='utf-8') as fh:
            fh.write(head + 'window.SRS_REAL=' + json.dumps(doc, ensure_ascii=False, separators=(',', ':')) + ';\n')
        print('재무 교체 %d종목 · 통화 명시 %d종목 저장' % (fixed, implicit_set))


if __name__ == '__main__':
    main()
