#!/usr/bin/env python3
"""국내 종목 피어 재선정 — 업종코드 단독에서 제품·규모 기반으로.

규칙
  1) 사업 키워드: 세그먼트(제품 구성) 이름 + 기업개요 원문에서 추출. 흔한 단어(사업·제품·생산…)는 가중치 0.
  2) 후보는 키워드가 1개 이상 겹쳐야 한다. 겹치는 키워드가 없으면 피어로 넣지 않는다.
  3) 규모: 최근 매출 기준 0.1~10배 밖이면 제외(0.3~3배는 가점). 매출 미확인 회사는 업종+키워드만.
  4) 점수 = 키워드 가중치 합(희소 키워드 가중) + 규모 근접 + 업종코드 일치(보조).
  5) peerWhy 는 실제로 겹친 키워드로만 쓴다. 못 쓰면 피어 제외.
결과: data/companies-kr.json 의 industryPeers / peerWhy / peerBasis 갱신.
사용: python3 scripts/peers_kr.py --pilot 50   /   --all
"""
import argparse
import json
import math
import os
import re
from collections import Counter, defaultdict

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
KR = os.path.join(ROOT, 'data', 'companies-kr.json')
STOP = set('''회사 기업 당사 동사 사업 제품 서비스 생산 판매 제조 공급 개발 기타 국내 해외
그룹 계열 주요 중심 부분 부문 사업부문 매출 영업 이익 증가 감소 확대 신규 고객 시장
등록 기반 활용 운영 하고 있음 및 또는 위한 통해 대한 관련 다양한 전사 연결 기준
기타 연결대상 종속회사 전환함 신설된 설립되어 상장하였음 제공함 합병하였음 당반기 인적분할해
경영자문수익 상표사용수익 글로벌 확대됨 편입하여 수행하며 현재 사업으로 상호 변경하였으며
확대하고 추가 설립하고 지분을 사업부문을 주식회사 전세계 바탕으로 역량을 혁신을 제공하고
종합무역상사로 법인영업을 금융서비스를'''.split())
MIN_SCORE = 2.0


def tokens(text):
    out = []
    for t in re.split(r'[^0-9A-Za-z가-힣]+', text or ''):
        t = t.strip()
        if len(t) < 2 or t in STOP:
            continue
        out.append(t)
    return out


PARTICLE = re.compile(r'(을|를|의|으로|로|하며|하고|하여|됨|년|월|일|등|및|과|와|은|는|이|가|에|에서|부터|까지)$')


def company_tokens(e):
    parts = []
    for s in e.get('segments') or []:
        n = s.get('n') or ''
        if n in ('기타', '합계', '계'):
            continue
        parts.append(n)
    # 개요 문장은 3글자 이상이고 조사로 끝나지 않는 단어만 (문장 잡음 차단)
    for line in (e.get('overview') or []):
        for t in tokens(line):
            if len(t) >= 3 and not PARTICLE.search(t) and not re.search(r'\d', t):
                parts.append(t)
    return set(parts)


def preferred(e, code):
    nm = (e.get('name') or '')
    if re.search(r'(우|우B|2우B)$', nm):
        return True
    return code[-1] in '579' and code not in ('005930',)


def rev(e):
    f = e.get('fin') or {}
    for v in reversed(f.get('revenue') or []):
        if v:
            return abs(float(v))
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--pilot', type=int, default=0)
    ap.add_argument('--all', action='store_true')
    args = ap.parse_args()
    kr = json.load(open(KR, encoding='utf-8'))
    codes = [c for c, e in kr.items() if e.get('country') == 'KR' and e.get('kind', 'stock') == 'stock']
    tok = {c: company_tokens(kr[c]) for c in codes}
    revs = {c: rev(kr[c]) for c in codes}
    df = Counter()
    for c in codes:
        for t in tok[c]:
            df[t] += 1
    N = max(1, len(codes))
    weight = {t: math.log(N / (1 + df[t])) + 0.5 for t in df}
    by_code = {c: kr[c].get('industryCode') for c in codes}

    def pick(c, k=5):
        mine = tok[c]
        r0 = revs.get(c)
        scored = []
        for o in codes:
            if o == c or preferred(kr[o], o):
                continue
            shared = mine & tok[o]
            shared = {t for t in shared if t not in (kr[c].get('name') or '')}
            if not shared:
                continue
            score = sum(weight.get(t, 0.5) for t in shared)
            if by_code.get(o) and by_code.get(o) == by_code.get(c):
                score += 0.3
            r1 = revs.get(o)
            if r0 and r1:
                ratio = r1 / r0
                if ratio < 0.1 or ratio > 10:
                    continue
                if 0.3 <= ratio <= 3:
                    score += 0.6
            scored.append((score, o, shared))
        scored.sort(key=lambda x: -x[0])
        out = []
        for score, o, shared in scored[:k]:
            if score < MIN_SCORE:
                continue
            words = sorted(shared, key=lambda t: -weight.get(t, 0))[:3]
            out.append({'code': o, 'score': round(score, 2), 'why': '공통 사업 키워드: ' + ', '.join(words),
                        'shared': words})
        return out

    if args.pilot:
        # 코미코 + 매출 상위/중위/하위 표본
        sample = ['183300']
        ranked = sorted([c for c in codes if revs.get(c)], key=lambda c: -revs[c])
        step = max(1, len(ranked) // (args.pilot - 1))
        sample += ranked[::step][:args.pilot - 1]
        picks = {c: pick(c) for c in sample}
        for c in sample[:10]:
            print(c, kr[c].get('name'), revs.get(c), '→', [(p['code'], p['why']) for p in picks[c]])
        if '183300' in picks:
            print('\n코미코:')
            for p in picks['183300']:
                print(' ', p['code'], kr[p['code']].get('name'), p['why'], p['score'])
        json.dump(picks, open(os.path.join(ROOT, 'data', 'peers-pilot.json'), 'w', encoding='utf-8'),
                  ensure_ascii=False, indent=1)
        return

    changed = no_peer = 0
    for c in codes:
        if kr[c].get('curated') or (kr[c].get('peers') or []):
            continue
        picks = pick(c)
        if not picks:
            kr[c]['industryPeers'] = []
            kr[c]['peerWhy'] = {}
            kr[c]['peerBasis'] = 'none'
            no_peer += 1
            continue
        kr[c]['industryPeers'] = [p['code'] for p in picks]
        kr[c]['peerWhy'] = {p['code']: p['why'] for p in picks}
        kr[c]['peerBasis'] = 'product-keyword+size'
        changed += 1
    json.dump(kr, open(KR, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(json.dumps({'peersAssigned': changed, 'noComparablePeer': no_peer,
                      'total': len(codes)}, ensure_ascii=False))


if __name__ == '__main__':
    main()
