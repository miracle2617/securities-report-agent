#!/usr/bin/env python3
"""LUMI 홀로그램 기업분석 Q&A용 경량 조회 인덱스를 만든다.

  lumi/data/search-index.json   전 종목 이름·티커·별칭·한국어명 검색 인덱스 + 섹터 라벨
  lumi/data/us-fundamentals.json 해외 종목 연간 재무·밸류에이션 요약(보고 통화 그대로)

실데이터(data/companies-kr.json, data/us-universe.json, data/company-seed.json,
data/company-data.js, data/sectors/us/*.json, data/sectors/index.json)에서 그대로 추출만 하며
숫자를 새로 지어내지 않는다. 세부 데이터(분기·공시·뉴스·리서치)는 LUMI가 ../data/ 샤드를
실시간으로 읽으므로 이 파일은 '이름으로 빨리 찾기'와 해외 연간 요약에만 쓴다.

주간 갱신 뒤에는 이 스크립트를 다시 실행해 주세요.
"""
from __future__ import annotations

import glob
import json
import os
import gzip

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
DATA = os.path.join(ROOT, 'data')
OUT = os.path.join(ROOT, 'lumi', 'data')


def load(p: str):
    with open(os.path.join(DATA, p), encoding='utf-8') as f:
        return json.load(f)


def load_company_data():
    p = os.path.join(DATA, 'company-data.js')
    s = open(p, encoding='utf-8').read()
    body = s[s.index('=') + 1:].strip().rstrip(';')
    return json.loads(body)


def norm(s: str) -> str:
    return ' '.join((s or '').lower().replace('㈜', '').replace('(주)', '').replace('주식회사', '').split())


def main():
    os.makedirs(OUT, exist_ok=True)
    kr = load('companies-kr.json')
    us_univ = load('us-universe.json')['companies']
    seed = load('company-seed.json')
    master = load_company_data()
    us_all = master.get('usAll', {})

    # 한국어 종목명 (US) — sectors/us 샤드의 n 필드
    ko_us: dict[str, str] = {}
    for f in glob.glob(os.path.join(DATA, 'sectors', 'us', '*.json')):
        for k, v in (json.load(open(f, encoding='utf-8')).get('c') or {}).items():
            if v.get('n'):
                ko_us[str(k).upper()] = v['n']

    # ── KR (2,671 종목) — 이름이 겹치는 우선주 등은 krIndex의 구분 이름(예: 삼성전자우)을 쓴다
    from collections import Counter
    name_count = Counter((c.get('name') or '') for c in kr.values())
    kr_index = master.get('krIndex') or {}
    kr_rows = []
    used_names = set()
    for code, c in kr.items():
        raw_name = c.get('name') or code
        disp = (kr_index.get(code) or {}).get('name') or raw_name
        dup = name_count[raw_name] > 1
        if norm(disp) in used_names:
            disp = f"{disp}({code})"
        used_names.add(norm(disp))
        aliases = set()
        sd = (seed.get('kr') or {}).get(code) or {}
        for a in sd.get('aliases') or []:
            aliases.add(norm(a))
        mc = (master.get('companies') or {}).get(code) or {}
        for a in (mc.get('aliases') or []):
            na = norm(a)
            if dup and na == norm(raw_name):
                continue  # 다른 종류(우선주)에 보통주 이름 별칭을 붙이지 않는다
            aliases.add(na)
        aliases.add(norm(disp))
        if not dup:
            aliases.add(norm(raw_name))
        aliases.discard('')
        kr_rows.append({
            'k': code, 'm': 'kr', 'n': disp,
            'mk': c.get('market') or '', 'ex': '', 'a': sorted(aliases),
        })

    # ── US/해외 (us-universe + usAll + extras + products + sectors 합집합)
    ex = load('company-extras-us.json')['companies']
    pu = load('companies-products-us.json')['companies']
    keys = set(us_univ) | set(us_all) | set(ex) | set(pu) | set(ko_us)
    us_rows = []
    for t in sorted(keys):
        u = us_univ.get(t) or {}
        m = us_all.get(t) or {}
        e = ex.get(t) or {}
        p = pu.get(t) or {}
        sd = (seed.get('world') or {}).get(t) or {}
        name_en = u.get('name') or m.get('name') or e.get('name') or p.get('name') or t
        ko = ko_us.get(t) or ''
        # 섹터 레코드의 한국어 이름이 영문 약어면(예: 'ASML') 영문명으로 대체하지 않고 그대로 둔다
        if ko and norm(ko) == norm(t) and ko.upper() == t:
            ko = ko if ko != t or not name_en else ko
        aliases = set()
        for a in sd.get('aliases') or []:
            aliases.add(norm(a))
        aliases.add(norm(name_en))
        aliases.add(norm(t))
        if ko:
            aliases.add(norm(ko))
        # 영문 법인 접미사 제거형 (NVIDIA CORP -> nvidia)
        for suf in (' corp', ' corp.', ' inc', ' inc.', ' incorporated', ' co', ' co.', ' ltd', ' ltd.', ' plc', ' nv', ' holdings', ' holding', ' company', ' se', ' ag', ' sa'):
            if name_en.lower().endswith(suf) and len(name_en) > len(suf) + 2:
                aliases.add(norm(name_en[: -len(suf)]))
        aliases.discard('')
        us_rows.append({
            'k': t, 'm': 'us', 'n': ko or name_en, 'en': name_en,
            'mk': m.get('exch') or u.get('exchange') or '', 'ex': t, 'a': sorted(aliases),
        })

    # ── 섹터 라벨
    si = load('sectors/index.json')
    sectors = []
    for s in si.get('sectors') or []:
        sectors.append({
            'id': s.get('id'), 'label': s.get('label'), 'en': s.get('en'), 'short': s.get('short'),
            'chain': s.get('chain'), 'kpis': s.get('kpis'), 'orderType': s.get('orderType'),
            'opm': s.get('opm'), 'per': s.get('per'), 'growth': s.get('growth'),
        })

    meta = {
        'asOf': master.get('meta', {}).get('asOf') or '',
        'generatedAt': master.get('meta', {}).get('generatedAt') or '',
        'builtAt': __import__('datetime').datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%SZ'),
        'counts': {'kr': len(kr_rows), 'us': len(us_rows)},
        'coverage': master.get('meta', {}).get('coverage'),
        'disclaimer': '이름 검색 인덱스입니다. 재무·공시·뉴스는 ../data/ 원본 샤드를 실시간으로 읽습니다.',
    }
    idx = {'meta': meta, 'sectors': sectors, 'kr': kr_rows, 'us': us_rows}
    with open(os.path.join(OUT, 'search-index.json'), 'w', encoding='utf-8') as f:
        json.dump(idx, f, ensure_ascii=False, separators=(',', ':'))

    # ── 해외 연간 요약 (company-data.js usAll에서 그대로 추출)
    fund = {}
    for t, m in us_all.items():
        fin = m.get('fin') or {}
        val = m.get('val') or {}
        bz = m.get('business') or {}
        unit = fin.get('unit') or ''
        cur = m.get('currency') or m.get('reportCcy') or (unit.split(' ')[0] if unit else 'USD')
        rec = {
            'name': m.get('name') or t, 'cik': m.get('cik'), 'exch': m.get('exch') or '',
            'sic': m.get('sic') or '', 'cur': cur,
        }
        if fin:
            rec['fin'] = {k: fin.get(k) for k in ('cols', 'unit', 'revenue', 'op', 'net', 'opm', 'eps', 'equity', 'assets', 'liab') if fin.get(k) is not None}
        if m.get('q'):
            rec['q'] = m['q']
        if val:
            rec['val'] = {k: val.get(k) for k in ('price', 'shares', 'marketCapUsd', 'per', 'perBasis', 'epsCalc', 'pbr', 'evEbitda') if val.get(k) is not None}
        if bz:
            rec['biz'] = {k: bz.get(k) for k in ('url', 'form', 'filed', 'sourceGrade', 'from') if bz.get(k)}
        if m.get('productUrl'):
            rec['prUrl'] = m['productUrl']
        if m.get('industryPeers'):
            rec['peers'] = m['industryPeers'][:8]
        if m.get('peerBasis'):
            rec['peerBasis'] = m['peerBasis']
        if m.get('src'):
            rec['src'] = m['src']
        if m.get('asOf'):
            rec['asOf'] = m['asOf']
        fund[t] = rec
    with open(os.path.join(OUT, 'us-fundamentals.json'), 'w', encoding='utf-8') as f:
        json.dump({'asOf': meta['asOf'], 'note': 'data/company-data.js usAll에서 추출. 회계연도 결산 연도 기준, 보고 통화 그대로(환산 없음). 원천: SEC EDGAR XBRL companyfacts (10-K/20-F/40-F).', 'companies': fund}, f, ensure_ascii=False, separators=(',', ':'))

    for fn in ('search-index.json', 'us-fundamentals.json'):
        p = os.path.join(OUT, fn)
        raw = os.path.getsize(p)
        gz = len(gzip.compress(open(p, 'rb').read(), 6))
        print(f'{fn}: raw={raw/1024:.0f}KB gzip={gz/1024:.0f}KB')
    print(f'KR {len(kr_rows)} · US/해외 {len(us_rows)} · 합계 {len(kr_rows)+len(us_rows)} · 섹터 {len(sectors)}')


if __name__ == '__main__':
    main()
