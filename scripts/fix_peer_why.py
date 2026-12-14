#!/usr/bin/env python3
"""피어 사유(peerWhy) 재작성 — 자동 생성 상투어 제거.

기존 값은 '공통 사업 키워드: 헬스케어, 의약품, 있으며' 처럼 조사·서술어가 섞인
문장 조각이었다(2,591개사). 리포트 '동종업계 비교' 표·본문에 그대로 나가면
증권사 리포트로 쓸 수 없다.

새 값은 실제 데이터에서만 만든다.
  · 업종: 두 회사의 sector 문자열이 같으면 '동일 업종(반도체)'
  · 매출 규모: 최근 매출 비율 → '매출 규모 0.8배'
  · 수익성: 영업이익률 차이 → '영업이익률 2.1%p 높음'
  · 확인되는 근거가 없으면 '업종 분류 기준 비교 대상' (사실만)
사용: python3 scripts/fix_peer_why.py [--dry]
"""
import argparse
import json
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
P = os.path.join(ROOT, 'data', 'company-data.js')
BAD = ('공통 사업 키워드', '있으며', '설립된', '연결조정', '영위함', '보유한')


def load():
    raw = open(P, encoding='utf-8').read()
    head = raw[:raw.index('window.SRS_REAL=')]
    return head, json.loads(raw[raw.index('{'):raw.rindex(';')])


def last(arr):
    for v in reversed(arr or []):
        if v is not None:
            try:
                return float(v)
            except Exception:
                return None
    return None


def opm(e):
    f = (e or {}).get('fin') or {}
    r = last(f.get('revenue'))
    o = last(f.get('op'))
    if r and o is not None:
        return o / r * 100
    return None


def why_of(e, pe):
    if not pe:
        return ''
    parts = []
    s1, s2 = str(e.get('sector') or ''), str(pe.get('sector') or '')
    if s1 and s2 and s1 == s2:
        parts.append('동일 업종(' + s1 + ')')
    elif s1 and s2:
        parts.append('업종 ' + s2)
    r1 = last(((e.get('fin') or {}).get('revenue')))
    r2 = last(((pe.get('fin') or {}).get('revenue')))
    if r1 and r2 and r1 > 0:
        ratio = r2 / r1
        parts.append('매출 규모 ' + ('%.1f배' % ratio if ratio >= 0.1 else '0.1배 미만'))
    m1, m2 = opm(e), opm(pe)
    if m1 is not None and m2 is not None:
        d = m2 - m1
        if abs(d) >= 0.5:
            parts.append('영업이익률 %+.1f%%p' % d)
    if not parts:
        return '업종 분류 기준 비교 대상'
    return ' · '.join(parts)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dry', action='store_true')
    args = ap.parse_args()
    head, doc = load()
    comp = doc.get('companies') or {}
    us = doc.get('usAll') or {}
    pool = dict(us)
    pool.update(comp)
    n = 0
    removed = 0
    for code, e in comp.items():
        pw = e.get('peerWhy') or {}
        if not pw:
            continue
        newpw = {}
        for pid in list(pw.keys()):
            pe = comp.get(pid) or us.get(pid)
            if not pe:
                removed += 1
                continue
            w = why_of(e, pe)
            if w:
                newpw[pid] = w
                n += 1
        if newpw:
            e['peerWhy'] = newpw
        else:
            e.pop('peerWhy', None)
    print('peerWhy 재작성 %d개 · 근거 없어 제외 %d개' % (n, removed))
    if args.dry:
        k = next(iter(comp))
        print(code, json.dumps(comp[[c for c in comp if comp[c].get('peerWhy')][0]].get('peerWhy'), ensure_ascii=False)[:300])
        return
    with open(P, 'w', encoding='utf-8') as fh:
        fh.write(head + 'window.SRS_REAL=' + json.dumps(doc, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print('저장', P)


if __name__ == '__main__':
    main()
