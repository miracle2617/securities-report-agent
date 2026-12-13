#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""전 종목 섹터 분류 · 2경로 교차검증 · 수주/품목/개요 샤드 생성.

경로 A: 업종 분류 코드 — 국내 네이버금융 업종(WICS), 해외 SEC SIC
경로 B: 사업·품목·공시 내용 — 기업개요/사업설명 + 품목 + 수집된 뉴스·공시 키워드

산출물
  data/sector-profiles.js         24개 섹터 분석 프레임(리포트 엔진이 읽는 JS)
  data/sectors/kr/{00~63}.json    국내 종목 샤드(리포트 생성 시 1개만 지연 로드)
  data/sectors/us/{00~63}.json    해외 종목 샤드
  data/sectors/index.json         섹터 지도용 색인(섹터 요약 + 종목 목록)
  data/sectors/verify-report.json 분류 검증 리포트(일치/단일출처/복합/미분류 집계)

사용:
  python3 scripts/classify_sectors.py            # 전체
  python3 scripts/classify_sectors.py --limit 50 # 표본 점검
"""
import argparse, json, os, re, statistics, sys, time
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
from sector_taxonomy import (SECTORS, OTHER, BY_ID, ALL, ORDERED_IDS, NAVER_MAP,
                             GENERIC_NAVER, SIC_MAP, SIC_RANGES, KEYWORDS, KNOWN)

OUT = os.path.join(ROOT, 'data', 'sectors')
GENERIC_SIC = {'3679', '3690', '3640', '3641', '3699', '3829', '7389', '8742', '7363', '8999',
               '6199', '6719', '6770', '9995', '3716', '3569', '3990', '5099', '5199', '5961'}
GENERIC_SECTORS = {'other'}          # 경로 A가 여기로만 떨어지면 경로 B를 우선
# 경로 A가 '상위(넓은) 섹터'일 때, 경로 B가 더 좁은 하위 섹터를 가리키면 B를 주력으로 채택한다
NARROW = {
    'software': {'security', 'ai_infra'},
    'it_hw': {'semi', 'ai_infra', 'telecom', 'robot'},
    'robot': {'semi', 'ai_infra'},
    'power': {'ai_infra'},
    'chem': {'battery'},
    'auto': {'battery'},
    'aerospace': {'defense'},
    'defense': {'aerospace'},
    'util': {'nuclear'},
    'holding': {'other'},
}
TOC_RE = re.compile(r'(?:\b\d{1,3}\s+)?ITEM\s+\d+[A-C]?\.?|PART\s+I{1,3}\b|TABLE OF CONTENTS', re.I)


BOSS = re.compile(r'^(overview|our company|who we are|the company|business)\b[:\s]*', re.I)


def clean_biz(text):
    """10-K 발췌에 섞인 목차·페이지 표기를 걷어내고 사업 설명 문장만 남긴다."""
    if not text:
        return ''
    t = re.sub(r'\s+', ' ', str(text)).strip()
    parts = re.split(r'(?<=[.!?])\s+', t)
    keep = []
    for p in parts:
        p = p.strip(' |')
        if len(p) < 30:
            continue
        if re.search(r'\bItem\s+\d|PART\s+I|Table of Contents', p, re.I):
            continue
        if re.match(r'^[\d\s]+[a-z]', p) or p.startswith('("') or p.startswith('(“'):
            continue
        digits = sum(c.isdigit() for c in p)
        if digits > len(p) * 0.2:
            continue
        if p.count(' | ') >= 2:
            continue
        keep.append(BOSS.sub('', p))
        if sum(len(x) for x in keep) > 800:
            break
    return ' '.join(keep)[:900]


# ── 한국어 조사 ──────────────────────────────────────────────────────────────
def _has_batchim(word):
    w = str(word).strip()
    if not w:
        return False
    ch = w[-1]
    code = ord(ch)
    if 0xAC00 <= code <= 0xD7A3:
        return (code - 0xAC00) % 28 != 0
    # 영문·숫자로 끝나는 경우: 발음 기준 근사
    if ch.isdigit():
        return ch in '0136780'
    if ch.isalpha():
        return ch.lower() not in 'aeioulnrmw'
    return True


def josa(word, pair):
    """pair = '은는', '이가', '을를', '과와', '으로로'"""
    a, b = pair[0], pair[1]
    if pair == '으로':
        return '으로' if (_has_batchim(word) and not str(word).endswith('ㄹ')) else '로'
    return a if _has_batchim(word) else b


def j(word, pair):
    return str(word) + josa(word, pair)


# ── 숫자·통화 ────────────────────────────────────────────────────────────────
def has(v):
    return v is not None and v != '' and (not isinstance(v, float) or v == v)


def fmt(v, d=0):
    if not has(v):
        return '—'
    return f'{float(v):,.{d}f}'


def won(v):
    if not has(v):
        return '—'
    v = float(v)
    if v >= 1e12:
        return f'{v/1e12:,.2f}조원'
    if v >= 1e8:
        return f'{v/1e8:,.0f}억원'
    return f'{v:,.0f}원'


def usd(v):
    if not has(v):
        return '—'
    v = float(v)
    if v >= 1e9:
        return f'${v/1e9:,.1f}B'
    if v >= 1e6:
        return f'${v/1e6:,.0f}M'
    return f'${v:,.0f}'


# ── 경로 A ───────────────────────────────────────────────────────────────────
def sic_to_sector(code):
    code = str(code or '').strip()
    if not code:
        return None, ''
    if code in SIC_MAP:
        return SIC_MAP[code]
    try:
        n = int(code)
    except ValueError:
        return None, ''
    for lo, hi, sec, sub in SIC_RANGES:
        if lo <= n <= hi:
            return sec, sub
    return None, ''


# ── 경로 B ───────────────────────────────────────────────────────────────────
def _norm(text):
    return (text or '').lower()


_ASCII_RE_CACHE = {}


def _kw_hit(kw, text, t):
    """영문 키워드는 단어 경계로, 한글 키워드는 부분 문자열로 찾는다.
    'ess'·'ups'·'ev' 같은 짧은 영문이 business·groups에 걸리는 오탐을 막는다."""
    if re.fullmatch(r'[\x00-\x7f]+', kw):
        if len(kw) < 3 and ' ' not in kw:
            return False
        rx = _ASCII_RE_CACHE.get(kw)
        if rx is None:
            rx = re.compile(r'(?<![a-z0-9])' + re.escape(kw) + r'(?![a-z0-9])')
            _ASCII_RE_CACHE[kw] = rx
        return bool(rx.search(t))
    return kw in text


def score_sectors(text, products=''):
    t = _norm(text)
    tp = _norm(products)
    scores, hits = {}, {}
    for sec, groups in KEYWORDS.items():
        total, seen = 0, []
        for weight, words in groups:
            for w in words:
                if _kw_hit(w.lower(), t, t):
                    total += weight
                    seen.append(w)
                elif tp and _kw_hit(w.lower(), tp, tp):
                    total += weight + 1          # 품목명에 직접 나오면 더 강한 신호
                    seen.append(w)
        if total:
            scores[sec] = total
            hits[sec] = list(dict.fromkeys(seen))[:6]
    return scores, hits


def pick_b(scores, hits):
    if not scores:
        return None, 0, []
    ranked = sorted(scores.items(), key=lambda x: -x[1])
    top, topv = ranked[0]
    second = ranked[1][1] if len(ranked) > 1 else 0
    strong = sum(1 for w in hits.get(top, []) if len(w) > 2)
    if topv >= 4 and topv >= second * 1.5:
        return top, topv, hits.get(top, [])
    if topv >= 3 and second == 0:
        return top, topv, hits.get(top, [])
    if topv >= 3 and topv >= second + 3:
        return top, topv, hits.get(top, [])
    return None, topv, hits.get(top, [])


# ── 수주·계약 필터 ───────────────────────────────────────────────────────────
ORDER_RE = re.compile(r'수주|공급\s*계약|계약\s*체결|계약체결|납품|발주|수주잔고|단일판매|공급\s*확정|'
                      r'규모\s*계약|계약\s*규모|awarded|award\b|contract\b|wins?\b|order\b|backlog', re.I)
ORDER_BAD = ['신탁계약', '담보계약', '자사주', '풋옵션', '콜옵션', '임금', '단체협약', '해지', '공급망',
             '선정', '수상', '우수기업', '지배구조', '과제', '투자협약', '업무협약', '양해각서', 'mou',
             '인수 계약', '매매계약', '지분', '대출', '차입', '사채', '유상증자', '감자', '합병',
             '증권가 콜', '리포트 브리핑', '목표주가', '투자의견', '시황', '특징주', '급등', '급락',
             '핫종목', '매수', '매도', '주가', '실적 전망', '모닝 리포트', '주간', '결산']
CONTRACT_RE = re.compile(r'업무협약|파트너십|협약|라이선스|기술수출|license|partnership|collaboration|agreement', re.I)
DART_RE = re.compile(r'단일판매|공급계약')
AMOUNT_RE = re.compile(r'([\d][\d,\.]*)\s*(억\s*원|조\s*원|백만\s*달러|억\s*달러|만\s*달러|달러|million|billion|\$)')
SEC_8K_RE = re.compile(r'8-K\s*1\.01')


def order_items(rec, is_kr):
    items = (rec or {}).get('items') or []
    orders, contracts = [], []
    for it in items:
        title = (it.get('t') or '').strip()
        if not title:
            continue
        cat = it.get('c') or ''
        low = title.lower()
        if cat != '수주':
            continue
        # 공시: DART 단일판매·공급계약 / SEC 8-K 중요 계약
        if it.get('y') == '공시':
            if DART_RE.search(title):
                amount = AMOUNT_RE.search(title)
                orders.append([it.get('d') or '', '공급계약 공시', title, it.get('s') or '', it.get('u') or '',
                               amount.group(0) if amount else ''])
                continue
            if SEC_8K_RE.search(title):
                fin = '2.03' in title or '2.04' in title
                item = [it.get('d') or '', '8-K 1.01', title + (' (금융약정 동반)' if fin else ''),
                        it.get('s') or '', it.get('u') or '', '']
                (contracts if fin else orders).append(item)
                continue
            if '기타' in title or '경영사항' in title:
                continue
        if any(b in title for b in ORDER_BAD):
            continue
        if ORDER_RE.search(title):
            amount = AMOUNT_RE.search(title)
            orders.append([it.get('d') or '', '수주·공급 보도', title, it.get('s') or '', it.get('u') or '',
                           amount.group(0) if amount else ''])
        elif CONTRACT_RE.search(low):
            contracts.append([it.get('d') or '', '계약·협력 보도', title, it.get('s') or '', it.get('u') or '', ''])
    orders.sort(key=lambda x: x[0], reverse=True)
    contracts.sort(key=lambda x: x[0], reverse=True)
    return orders, contracts


# ── 품목 용어 설명 ───────────────────────────────────────────────────────────
def term_lookup(sector_id):
    terms = {}
    for sec in ALL:
        if sec['id'] == sector_id:
            for t, d in sec.get('terms', []):
                terms[t.lower()] = (t, d)
    return terms


BAD_PROD = re.compile(r'(\bour\b|\bwe\b|\btheir\b|\bit’s\b|\bcustomers?\b|\bproducts?\b|\bservices?\b|'
                      r'\bsolutions?\b|\btechnolog(y|ies)\b|\bplatforms?\b|\btrends?\b|\bopportunit(y|ies)\b|'
                      r'\bstudies\b|\btrials?\b|\bcommercialization\b|\bwhether\b|\baffect\b|\blead to\b|'
                      r'\binclude[sd]?\b|\bbased on\b|\bexpertise\b|\bcapabilit(y|ies)\b|\bclients?\b|\bneeds?\b)', re.I)


def product_rows(products, segments, sector_id, biz=''):
    terms = term_lookup(sector_id)
    rows = []
    seg_share = {}
    for sg in segments or []:
        if sg and sg.get('n'):
            seg_share[str(sg['n']).replace(' ', '')] = sg.get('share')
    low_biz = (biz or '').lower()
    for p in (products or [])[:8]:
        name = str(p.get('n') or p.get('name') or '').strip().strip('.')
        if not name or len(name) < 3 or len(name) > 44:
            continue
        words = name.split()
        if len(words) > 4 or BAD_PROD.search(name):
            continue
        if re.match(r'^[a-z]', name) and low_biz.count(name.lower()) < 2:
            continue          # 소문자로 시작하고 원문에 한 번만 나오면 문장 조각으로 본다
        if re.match(r'^\d', name):
            continue
        share = p.get('s', p.get('sharePct'))
        if share is None:
            share = seg_share.get(str(name).replace(' ', ''))
        use = p.get('u') or p.get('use') or p.get('d') or p.get('description') or ''
        note = ''
        low = name.lower()
        for k, (t, d) in terms.items():
            if k in low:
                note = d
                break
        rows.append([name, (f'{float(share):.1f}%' if has(share) else '미확인'), use or '—', note or '—'])
        if len(rows) >= 6:
            break
    return rows


# ── 기업 레코드 빌드 ─────────────────────────────────────────────────────────
def load_real():
    path = os.path.join(ROOT, 'data', 'company-data.js')
    s = open(path, encoding='utf-8').read()
    body = s[s.index('window.SRS_REAL=') + len('window.SRS_REAL='):].strip()
    return json.loads(body.rstrip(';'))


def load_intel(market):
    d = {}
    folder = os.path.join(ROOT, 'data', 'intel', market)
    for name in sorted(os.listdir(folder)):
        if not name.endswith('.json'):
            continue
        try:
            j = json.load(open(os.path.join(folder, name), encoding='utf-8'))
        except Exception:
            continue
        for k, v in (j.get('c') or {}).items():
            d[str(k).upper()] = v
    return d


KO_SUB = {
    'data center': '데이터센터', 'ai infrastructure': 'AI 인프라', 'liquid cooling': '액체냉각',
    'power distribution': '배전·전력', 'lithography': '노광장비', 'chipmaker': '반도체',
    'semiconductor': '반도체', 'software': '소프트웨어', 'cloud': '클라우드', 'security': '보안',
    'cybersecurity': '보안', 'zero trust': '제로트러스트', 'endpoint': '엔드포인트 보안',
    'pharma': '제약', 'biotech': '바이오', 'clinical': '임상', 'medical device': '의료기기',
    'battery': '배터리', 'solar': '태양광', 'nuclear': '원전', 'renewable': '재생에너지',
    'shipbuilding': '조선', 'shipping': '해운', 'logistics': '물류', 'airline': '항공운송',
    'transformer': '변압기', 'power grid': '전력망', 'defense': '방산', 'missile': '유도무기',
    'aerospace': '항공우주', 'satellite': '위성', 'launch vehicle': '발사체', 'rocket': '발사체',
    'bank': '은행', 'insurance': '보험', 'financial': '금융', 'asset management': '자산운용',
    'automotive': '자동차', 'auto parts': '자동차 부품', 'steel': '철강', 'aluminum': '알루미늄',
    'copper': '구리', 'mining': '광업', 'chemical': '화학', 'refining': '정유',
    'petrochemical': '석유화학', 'construction': '건설', 'engineering': '엔지니어링',
    'reit': '리츠', 'real estate': '부동산', 'food': '식품', 'beverage': '음료',
    'cosmetic': '화장품', 'retail': '유통·소매', 'restaurant': '외식', 'apparel': '의류',
    'game': '게임', 'entertainment': '엔터테인먼트', 'advertising': '광고', 'content': '콘텐츠',
    'humanoid': '휴머노이드', 'robotics': '로보틱스', 'automation': '자동화',
    'electric utility': '전력 유틸리티', 'gas utility': '가스 유틸리티',
    'holding company': '지주회사', 'venture capital': '벤처캐피탈',
}


def korean_sub(hits, sector_id):
    """경로 B 키워드 중 한국어로 옮길 수 있는 것만 골라 부문 라벨로 쓴다."""
    out = []
    for h in hits:
        if h in KO_SUB:
            out.append(KO_SUB[h])
        elif re.search('[가-힣]', h):
            out.append(h)
    if out:
        uniq = list(dict.fromkeys(out))[:2]
        txt = ' · '.join(uniq)
        return txt[:20] if len(txt) > 20 else txt
    prof = BY_ID.get(sector_id) or OTHER
    return prof['short']


def bucket(key):
    s = sum(ord(c) for c in str(key).upper())
    return f'{s % 64:02d}'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--limit', type=int, default=0)
    args = ap.parse_args()

    REAL = load_real()
    kr_raw = json.load(open(os.path.join(ROOT, 'data', 'companies-kr.json'), encoding='utf-8'))
    kr_prod = json.load(open(os.path.join(ROOT, 'data', 'companies-products.json'), encoding='utf-8'))['companies']
    us_prod = json.load(open(os.path.join(ROOT, 'data', 'companies-products-us.json'), encoding='utf-8'))['companies']
    ind = json.load(open(os.path.join(ROOT, 'data', 'collect', 'kr-industry-members.json'), encoding='utf-8'))
    ind_names = ind['names']
    code2ind = {}
    for no, codes in ind['members'].items():
        for c in codes:
            code2ind.setdefault(str(c), no)
    intel_kr = load_intel('kr')
    intel_us = load_intel('us')
    sic_fill = {}
    sic_path = os.path.join(ROOT, 'data', 'collect', 'us-sic.json')
    if os.path.exists(sic_path):
        sic_fill = json.load(open(sic_path, encoding='utf-8'))
    sic_desc = dict(REAL.get('sicNames') or {})
    for v in sic_fill.values():
        if v.get('sic') and v.get('desc'):
            sic_desc.setdefault(str(v['sic']), v['desc'])

    # 환율(데이터에서 역산): 국내 표시를 위해 미국 시총을 원화로 환산
    fx = []
    for k, v in REAL['companies'].items():
        if str(k).isdigit():
            continue
        loc, krw = v.get('marketValueLocal'), v.get('marketValueKrw')
        if has(loc) and has(krw) and float(loc) > 0:
            fx.append(float(krw) / float(loc))
    FX = statistics.median(fx) if fx else 1350.0

    rows = []   # 공통 레코드

    # ---------- 국내 ----------
    # 우선주·종류주는 보통주와 이름이 겹쳐 섹터 지도에서 중복으로 보이므로 제외한다
    def kr_is_pref(code, name):
        if re.search(r'(우|우B|2우B|3우B|1우B)$', str(name).strip()):
            return True
        if str(code)[-1] in '579' and (str(code)[:-1] + '0') in kr_raw:
            return True
        return False
    kr_codes = [k for k, v in kr_raw.items() if not kr_is_pref(k, v.get('name') or '')]
    print(f'국내 보통주 정리: 우선주·종류주 {len(kr_raw) - len(kr_codes)}건 제외 → {len(kr_codes)}종목')
    for code in kr_codes:
        c = kr_raw[code]
        code = str(code)
        name = c.get('name') or code
        ov = [x for x in (c.get('overview') or []) if x]
        desc = ' '.join(ov)
        segs = c.get('segments') or []
        prod = (kr_prod.get(code) or {}).get('products') or []
        pnames = [p.get('name') for p in prod if p.get('name')]
        prod_text = ' '.join(pnames)
        intel = intel_kr.get(code) or {}
        titles = ' '.join((it.get('t') or '') for it in (intel.get('items') or [])[:8])
        b_text = ' '.join([desc, ' '.join(str(s.get('n') or '') for s in segs), titles])

        no = code2ind.get(code)
        a_sec, a_sub, a_label = None, '', ''
        if no and ind_names.get(no):
            a_label = ind_names[no]
            entry = NAVER_MAP.get(a_label)
            if entry:
                a_sec, a_sub = entry
        generic_a = (a_label in GENERIC_NAVER) or (a_sec in GENERIC_SECTORS)
        scores, hits = score_sectors(b_text, prod_text)
        b_sec, b_score, b_hits = pick_b(scores, hits)
        score_a = scores.get(a_sec, 0) if a_sec else 0

        sector, sub, verify, secondary = None, '', '', ''
        if a_sec and b_sec and a_sec == b_sec:
            sector, sub, verify = a_sec, a_sub or b_sec, '2경로 일치'
        elif a_sec and b_sec:
            if ((generic_a and b_score >= 6) or (b_sec in NARROW.get(a_sec, set()) and b_score >= 6 and b_score > score_a) or (score_a == 0 and b_score >= 12)):
                sector, sub, verify, secondary = b_sec, a_sub or '', '복합사업(주력+부수)', a_sec
                sub = korean_sub(hits.get(b_sec) or [], b_sec)
            else:
                sector, sub, verify, secondary = a_sec, a_sub, '복합사업(주력+부수)', b_sec
        elif a_sec:
            sector, sub, verify = a_sec, a_sub, '단일 출처(업종코드)'
        elif b_sec:
            sector, sub, verify = b_sec, korean_sub(hits.get(b_sec) or [], b_sec), '단일 출처(사업내용)'
        else:
            sector, sub, verify = 'other', '', '분류 근거 부족'

        if code in KNOWN:
            k_sec, k_sub = KNOWN[code]
            verify = '2경로 일치(수동 확인)' if b_sec == k_sec else ('수동 검증(업종·사업내용 대조)')
            sector, sub, secondary = k_sec, k_sub, secondary or (a_sec if a_sec != k_sec else '')

        # 시총(원화)
        shares, price = c.get('shares'), c.get('price')
        cap_krw = float(shares) * float(price) if has(shares) and has(price) else None
        if cap_krw is None and c.get('marketCap'):
            cap_krw = parse_cap_str(c['marketCap'])

        fin = c.get('fin') or {}
        cols = fin.get('cols') or []
        rev = fin.get('revenue') or []
        opm = fin.get('opm') or []
        last = max([i for i, v in enumerate(rev) if has(v)] or [-1])
        rows.append({
            'key': code, 'kind': 'kr', 'name': name, 'market': c.get('market') or 'KRX',
            'sector': sector, 'sub': sub, 'verify': verify, 'secondary': secondary,
            'pathA': a_label, 'pathB': ', '.join(hits.get(b_sec, [])[:3]) if b_sec else '',
            'cap': cap_krw, 'capStr': won(cap_krw),
            'opm': opm[last] if last >= 0 and has(opm[last]) else None,
            'per': c.get('per'), 'pbr': c.get('pbr'),
            'roe': (fin.get('roe') or [None])[last] if last >= 0 else None,
            'growth': ((rev[last] / rev[last - 1] - 1) * 100) if last > 0 and has(rev[last - 1]) and float(rev[last - 1]) else None,
            'revStr': won(rev[last]) if last >= 0 else '—',
            'period': cols[last] if last >= 0 else '',
            'overview': ov, 'segments': segs, 'products': prod, 'biz': desc[:1500],
            'peers': c.get('industryPeers') or [],
            'intel': intel, 'currency': 'KRW',
            'source': c.get('source') or '네이버금융 기업개요·사업보고서 요약',
            'asOf': c.get('asOf') or REAL['meta'].get('asOf'),
        })

    # ---------- 해외 ----------
    curated = REAL['companies']
    uni = {}
    try:
        uni = json.load(open(os.path.join(ROOT, 'data', 'us-universe.json'), encoding='utf-8')).get('companies') or {}
    except Exception:
        pass
    us_all = REAL['usAll']
    # 우선주·시리즈·중복 상장 티커 정리 — 보통주만 섹터 지도에 올린다
    def is_pref(k):
        if re.search(r'-P[A-Z]$', k):
            return True
        if len(k) >= 4 and k.endswith('P') and k[:-1] in us_all:
            return True
        return False
    cand = [k for k in us_all if not is_pref(k)]
    by_name = defaultdict(list)
    for k in cand:
        nm = re.sub(r'\s+', ' ', str((us_all[k].get('name') or k)).upper()).strip()
        by_name[nm].append(k)
    keep = set()
    for nm, ks in by_name.items():
        def prio(k):
            cap = ((us_all[k].get('val') or {}).get('marketCapUsd') or 0)
            return (0 if k in uni else 1, 1 if '-' in k else 0, 0 if cap else 1, -cap)
        keep.add(sorted(ks, key=prio)[0])
    dropped_pref = len(us_all) - len(cand)
    dropped_dup = len(cand) - len(keep)
    print(f'해외 보통주 정리: 우선주·시리즈 {dropped_pref}건, 중복 티커 {dropped_dup}건 제외 → {len(keep)}종목')

    for key, u in [(k, us_all[k]) for k in us_all if k in keep]:
        key = str(key)
        name_en = u.get('name') or key
        cur = curated.get(key) or {}
        name = (cur.get('name') or '').strip() or name_en
        biz_raw = (u.get('business') or {}).get('text') or ''
        biz = clean_biz(biz_raw)
        prod = u.get('products') or []
        prod2 = (us_prod.get(key) or {}).get('products') or []
        pnames = [p.get('n') for p in prod if p.get('n')] + [p.get('name') for p in prod2 if p.get('name')]
        intel = intel_us.get(key) or {}
        titles = ' '.join((it.get('t') or '') for it in (intel.get('items') or [])[:8])
        b_text = ' '.join([(biz or biz_raw)[:6000], titles])

        sic = u.get('sic') or (sic_fill.get(key) or {}).get('sic') or ''
        a_sec, a_sub = sic_to_sector(sic)
        a_label = (f"SIC {sic}" + (' · ' + sic_desc[sic] if sic and sic in sic_desc else '')) if sic else ''
        generic_a = (str(u.get('sic')) in GENERIC_SIC) or (a_sec in GENERIC_SECTORS)
        scores, hits = score_sectors(b_text, prod_text)
        b_sec, b_score, b_hits = pick_b(scores, hits)
        score_a = scores.get(a_sec, 0) if a_sec else 0

        sector, sub, verify, secondary = None, '', '', ''
        if a_sec and b_sec and a_sec == b_sec:
            sector, sub, verify = a_sec, a_sub or '', '2경로 일치'
        elif a_sec and b_sec:
            if ((generic_a and b_score >= 6) or (b_sec in NARROW.get(a_sec, set()) and b_score >= 6 and b_score > score_a) or (score_a == 0 and b_score >= 12)):
                sector, sub, verify, secondary = b_sec, korean_sub(hits.get(b_sec) or [], b_sec), '복합사업(주력+부수)', a_sec
            else:
                sector, sub, verify, secondary = a_sec, a_sub, '복합사업(주력+부수)', b_sec
        elif a_sec:
            sector, sub, verify = a_sec, a_sub, '단일 출처(SIC)'
        elif b_sec:
            sector, sub, verify = b_sec, korean_sub(hits.get(b_sec) or [], b_sec), '단일 출처(사업내용)'
        else:
            sector, sub, verify = 'other', '', '분류 근거 부족'

        if key in KNOWN:
            k_sec, k_sub = KNOWN[key]
            verify = '2경로 일치(수동 확인)' if b_sec == k_sec else ('수동 검증(업종·사업내용 대조)')
            sector, sub, secondary = k_sec, k_sub, secondary or (a_sec if a_sec != k_sec else '')

        val = u.get('val') or {}
        cap_usd = val.get('marketCapUsd')
        _rev = (u.get('fin') or {}).get('revenue') or []
        _maxrev = max([x for x in _rev if x] or [0])
        if cap_usd and float(cap_usd) > 1e12 and (_maxrev or 0) < 5000:
            cap_usd = None      # 시총·주식수 데이터 불일치로 판단(순위에서 제외)
        if cap_usd and float(cap_usd) > 1e11 and 0 < (_maxrev or 0) < 1000:
            cap_usd = None      # 매출 대비 시총이 비정상(1000배 초과)

        fin = u.get('fin') or {}
        years = fin.get('years') or []
        rev = fin.get('revenue') or []
        op = fin.get('op') or []
        net = fin.get('net') or []
        last = max([i for i, v in enumerate(rev) if has(v)] or [-1])
        opm = (float(op[last]) / float(rev[last]) * 100) if last >= 0 and has(op[last]) and has(rev[last]) and float(rev[last]) else None
        growth = ((float(rev[last]) / float(rev[last - 1]) - 1) * 100) if last > 0 and has(rev[last - 1]) and float(rev[last - 1]) else None
        rows.append({
            'key': key, 'kind': 'us', 'name': name, 'nameEn': name_en, 'market': u.get('exch') or 'US',
            'sector': sector, 'sub': sub, 'verify': verify, 'secondary': secondary,
            'pathA': a_label, 'pathB': ', '.join(hits.get(b_sec, [])[:3]) if b_sec else '',
            'cap': (float(cap_usd) * FX) if has(cap_usd) else None,
            'capStr': usd(cap_usd),
            'opm': opm, 'per': val.get('per'), 'pbr': val.get('pbr'),
            'roe': None, 'growth': growth,
            'revStr': usd(float(rev[last]) * 1e6) if last >= 0 else '—',
            'period': str(years[last]) if last >= 0 and years else '',
            'overview': [biz[:400]] if biz else [],
            'segments': [], 'products': prod or prod2,
            'peers': u.get('industryPeers') or [],
            'intel': intel, 'currency': 'USD',
            'source': 'SEC EDGAR 10-K/10-Q · 8-K' + (' · 회사 IR 대조' if (u.get('productSource') or '').find('IR') >= 0 else ''),
            'asOf': REAL['meta'].get('asOf'),
            'biz': biz[:1200],
        })

    # ---------- 섹터 내 순위·중위값 ----------
    by_sector = defaultdict(list)
    for r in rows:
        by_sector[r['sector']].append(r)
    stats = {}
    for sid, lst in by_sector.items():
        caps = [r['cap'] for r in lst if r['cap']]
        lst.sort(key=lambda x: -(x['cap'] or 0))
        for i, r in enumerate(lst):
            r['rank'] = (i + 1) if r.get('cap') else 0
        opms = [r['opm'] for r in lst if has(r['opm'])]
        pers = [float(r['per']) for r in lst if has(r['per']) and 0 < float(r['per']) < 200]
        grows = [r['growth'] for r in lst if has(r['growth']) and abs(float(r['growth'])) < 300]
        stats[sid] = {
            'count': len(lst), 'kr': sum(1 for r in lst if r['kind'] == 'kr'), 'us': sum(1 for r in lst if r['kind'] == 'us'),
            'capKrw': sum(caps), 'opm': statistics.median(opms) if opms else None,
            'per': statistics.median(pers) if pers else None,
            'growth': statistics.median(grows) if grows else None,
            'withOrders': sum(1 for r in lst if (r.get('intel') or {}).get('items')),
        }

    # 같은 섹터 안에서 시총 상위 기업을 비교 대상으로 붙인다(이름 표기)
    for sid, lst in by_sector.items():
        tops = [x for x in lst if x.get('cap')][:12]
        for r in lst:
            names = [t['name'] for t in tops if t['key'] != r['key']][:3]
            r['peerNames'] = names

    # ---------- 레코드 → 샤드 ----------
    for m in ('kr', 'us'):
        os.makedirs(os.path.join(OUT, m), exist_ok=True)
    shards = {'kr': defaultdict(dict), 'us': defaultdict(dict)}
    index_companies = defaultdict(list)
    limit = args.limit or 10 ** 9

    for n, r in enumerate(rows[:limit]):
        sid = r['sector']
        prof = BY_ID.get(sid) or OTHER
        orders, contracts = order_items(r.get('intel'), r['kind'] == 'kr')
        pr = product_rows(r.get('products'), r.get('segments'), sid, r.get('biz') or (r.get('overview') or [''])[0])
        st = stats.get(sid) or {}
        ov = build_overview(r, prof, orders, st)
        kpi = build_kpi(r, prof, st, orders)
        rec = {
            'n': r['name'], 'm': r['market'], 's': sid, 'sub': r.get('sub') or prof['short'],
            'v': r['verify'], 'sec': r.get('secondary') or '',
            'a': r.get('pathA') or '', 'b': r.get('pathB') or '',
            'rank': [r.get('rank') or 0, st.get('count') or 0],
            'cap': r.get('capStr'), 'cur': r['currency'],
            'ov': ov, 'pr': pr,
            'od': [[o[0], o[1], o[2], o[3], o[4]] for o in orders[:5]],
            'ct': [[c[0], c[1], c[2], c[3], c[4]] for c in contracts[:4]],
            'amt': [o[5] for o in orders[:5]],
            'kpi': kpi,
            'med': {'opm': round(st['opm'], 1) if has(st.get('opm')) else None,
                    'per': round(st['per'], 1) if has(st.get('per')) else None,
                    'growth': round(st['growth'], 1) if has(st.get('growth')) else None},
            'peers': [p for p in (r.get('peers') or [])][:5],
            'src': r.get('source') or '', 'asOf': r.get('asOf') or '',
        }
        shards[r['kind']][bucket(r['key'])][r['key'].upper()] = rec
        if len(index_companies[sid]) < 4000:
            index_companies[sid].append([r['key'], r['name'], r.get('capStr') or '—',
                                         r['verify'][:2], (r.get('sub') or '')[:24]])

    for m in ('kr', 'us'):
        for b, data in shards[m].items():
            with open(os.path.join(OUT, m, f'{b}.json'), 'w', encoding='utf-8') as f:
                json.dump({'m': {'asOf': time.strftime('%Y-%m-%d'), 'market': m.upper(),
                                 'src': ['네이버금융 업종·기업개요' if m == 'kr' else 'SEC EDGAR SIC·10-K',
                                         '수집 뉴스·공시(data/intel)']},
                           'c': data}, f, ensure_ascii=False, separators=(',', ':'))

    # ---------- 섹터 지도 색인 ----------
    sectors_out = []
    for sid in ORDERED_IDS:
        prof = BY_ID.get(sid) or OTHER
        st = stats.get(sid) or {'count': 0, 'kr': 0, 'us': 0, 'capKrw': 0}
        lst = by_sector.get(sid, [])
        ver = Counter(r['verify'] for r in lst)
        sectors_out.append({
            'id': sid, 'label': prof['label'], 'en': prof['en'], 'short': prof['short'],
            'count': st.get('count', 0), 'kr': st.get('kr', 0), 'us': st.get('us', 0),
            'cap': won(st.get('capKrw') or 0),
            'opm': round(st['opm'], 1) if has(st.get('opm')) else None,
            'per': round(st['per'], 1) if has(st.get('per')) else None,
            'growth': round(st['growth'], 1) if has(st.get('growth')) else None,
            'verify': dict(ver),
            'top': [[r['key'], r['name'], r.get('capStr') or '—'] for r in lst[:8]],
            'chain': [c['title'] for c in prof['chain']],
            'kpis': [k[0] for k in prof['kpis']],
            'orderType': prof['order']['type'],
        })
    total = len(rows)
    index = {
        'm': {'asOf': time.strftime('%Y-%m-%d'), 'total': total,
              'kr': sum(1 for r in rows if r['kind'] == 'kr'), 'us': sum(1 for r in rows if r['kind'] == 'us'),
              'fx': round(FX, 2),
              'src': ['네이버금융 업종(WICS)·기업개요', 'SEC EDGAR SIC·10-K Item 1', 'data/intel 뉴스·수시공시'],
              'note': '2경로 교차검증 = 업종코드(경로 A) + 사업·품목·공시 키워드(경로 B)'},
        'sectors': sectors_out,
        'companies': {k: v for k, v in index_companies.items()},
    }
    with open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8') as f:
        json.dump(index, f, ensure_ascii=False, separators=(',', ':'))

    # ---------- 섹터 프로필 JS ----------
    prof_js = {}
    for sec in ALL:
        prof_js[sec['id']] = {
            'label': sec['label'], 'en': sec['en'], 'short': sec['short'], 'segs': sec['segs'],
            'chain': sec['chain'], 'drivers': sec['drivers'],
            'kpis': [{'k': k[0], 'why': k[1]} for k in sec['kpis']],
            'order': sec['order'], 'demand': sec['demand'], 'risks': sec['risks'],
            'terms': [{'t': t, 'd': d} for t, d in sec['terms']],
            'examples': {'kr': [], 'us': []},
            'stat': ({'count': stats.get(sec['id'], {}).get('count', 0),
                      'opm': round(stats[sec['id']]['opm'], 1) if has(stats.get(sec['id'], {}).get('opm')) else None,
                      'per': round(stats[sec['id']]['per'], 1) if has(stats[sec['id']].get('per')) else None}
                     if sec['id'] in stats else {}),
        }
    # 대표 기업은 데이터에서 뽑는다(시총 상위)
    for sid, lst in by_sector.items():
        if sid not in prof_js:
            continue
        prof_js[sid]['examples'] = {
            'kr': [r['name'] for r in lst if r['kind'] == 'kr'][:4],
            'us': [r['name'] for r in lst if r['kind'] == 'us'][:4],
        }
    with open(os.path.join(ROOT, 'data', 'sector-profiles.js'), 'w', encoding='utf-8') as f:
        f.write('/* generated by scripts/classify_sectors.py — 24개 섹터 분석 프레임. 직접 수정하지 마세요 */\n')
        f.write('window.SRS_SECTOR_PROFILES=' + json.dumps(prof_js, ensure_ascii=False, separators=(',', ':')) + ';\n')

    # ---------- 검증 리포트 ----------
    ver_all = Counter(r['verify'] for r in rows)
    conflicts = [r for r in rows if r['verify'] == '복합사업(주력+부수)']
    rep = {
        'asOf': time.strftime('%Y-%m-%d %H:%M'),
        'total': total,
        'coverage': {
            'kr': sum(1 for r in rows if r['kind'] == 'kr'), 'us': sum(1 for r in rows if r['kind'] == 'us'),
            'withPathA': sum(1 for r in rows if r.get('pathA')),
            'withPathB': sum(1 for r in rows if r.get('pathB') or r['sector'] != 'other'),
            'withOverview': sum(1 for r in rows if r.get('overview')),
            'withProducts': sum(1 for r in rows if (r.get('products') or [])),
            'withOrders': sum(1 for r in rows if order_items(r.get('intel'), r['kind'] == 'kr')[0]),
        },
        'verify': dict(ver_all),
        'sectors': {s['id']: {'label': s['label'], 'count': s['count'], 'kr': s['kr'], 'us': s['us']} for s in sectors_out},
        'conflictsSample': [{'k': r['key'], 'n': r['name'], 'a': r.get('pathA'), 'sector': r['sector'], 'secondary': r.get('secondary')}
                            for r in conflicts[:40]],
    }
    with open(os.path.join(OUT, 'verify-report.json'), 'w', encoding='utf-8') as f:
        json.dump(rep, f, ensure_ascii=False, indent=1)

    print(json.dumps({'total': total, 'verify': dict(ver_all), 'coverage': rep['coverage']}, ensure_ascii=False, indent=1))
    print('sectors:', ', '.join(f"{s['id']}={s['count']}" for s in sectors_out))


def parse_cap_str(s):
    s = str(s).replace(',', '')
    m = re.search(r'([\d\.]+)\s*조', s)
    e = re.search(r'([\d\.]+)\s*억', s)
    v = 0.0
    if m:
        v += float(m.group(1)) * 1e12
    if e:
        v += float(e.group(1)) * 1e8
    return v or None


def build_overview(r, prof, orders, st):
    name = r['name']
    sec_label = prof['label']
    sub = r.get('sub') or prof['short']
    ov = r.get('overview') or []
    segs = [s for s in (r.get('segments') or []) if s.get('n')]
    prods = [p for p in (r.get('products') or []) if (p.get('n') or p.get('name'))]

    # ① 사업 모델·주력 수익원
    p1 = f"{name}{josa(name,'은는')} {sec_label} 섹터의 {sub} 기업이다. "
    if ov:
        p1 += ' '.join(ov[:2]).strip() + ' '
    elif r.get('biz'):
        p1 += r['biz'].split('. ')[0][:220].strip() + '. '
    if segs:
        top = [s for s in sorted(segs, key=lambda x: -(x.get('share') or -99))][:3]
        parts = [f"{s['n']} {float(s['share']):.1f}%" for s in top if has(s.get('share'))]
        if parts:
            p1 += '매출 기준 부문 구성은 ' + ', '.join(parts) + '다.'
    elif r.get('revStr') and r['revStr'] != '—':
        p1 += f"최근 매출은 {r['revStr']}다({r.get('period') or ''})."

    # ② 품목·부문 구성
    terms = term_lookup(prof['id'])
    explanations = []
    for p in prods[:3]:
        nm = p.get('n') or p.get('name') or ''
        for k, (t, d) in terms.items():
            if k in nm.lower():
                explanations.append(f'{nm}{josa(nm,"은는")} {d}')
                break
    pnames = [p.get('n') or p.get('name') for p in prods[:5]]
    p2 = ''
    if pnames:
        p2 += '주요 품목은 ' + ', '.join(pnames) + josa(pnames[-1], '이다') if False else '주요 품목은 ' + ', '.join(pnames) + '다. '
    else:
        p2 += '개별 품목명은 공시 요약에서 확인되지 않았다. '
    if explanations:
        p2 += ' '.join(explanations[:2]) + ' '
    if prof['id'] != 'other':
        p2 += f"{sec_label} 섹터의 밸류체인은 " + ' → '.join(c['title'] for c in prof['chain']) + ' 순서다.'

    # ③ 전방산업·고객 구조·수주 특성
    p3 = prof['demand'] + ' '
    p3 += prof['order']['body'].split('. ')[0] + '. '
    if orders:
        withamt = [o for o in orders if o[5]]
        p3 += f"최근 공시·보도에서 확인된 수주·공급계약은 {len(orders)}건" + (f"(금액이 제목에 명시된 건 {len(withamt)}건)" if withamt else '') + '이다.'
    elif prof['order']['type'] == '수주형':
        p3 += '이 종목은 공시·보도로 확인된 개별 수주 내역이 없다(수주형 업종이므로 미확인은 자료 부족을 뜻한다).'
    elif prof['order']['type'] == '비수주형':
        p3 += '수주형 사업이 아니라 개별 수주 공시가 없다.'
    else:
        p3 += '개별 수주·계약 공시는 확인되지 않았다.'

    # ④ 동종업계 포지셔닝
    med_opm, med_per = st.get('opm'), st.get('per')
    p4 = ''
    rank, total_c = (r.get('rank') or 0), (st.get('count') or 0)
    if rank and total_c:
        _cap = r.get('capStr') or '미확인'
        p4 += f"시가총액 {_cap}{josa(_cap,'으로')} {sec_label} 섹터 {total_c}개사 중 {rank}위다. "
    if has(r.get('opm')):
        p4 += f"영업이익률 {float(r['opm']):.1f}%"
        if has(med_opm):
            p4 += f"는 섹터 중위 {float(med_opm):.1f}% 대비 {'높다' if float(r['opm']) > float(med_opm) else '낮다'}"
        p4 += '. '
    if has(r.get('per')):
        p4 += f"PER {float(r['per']):.1f}배"
        if has(med_per):
            p4 += f"는 섹터 중위 {float(med_per):.1f}배보다 {'낮다' if float(r['per']) < float(med_per) else '높다'}"
        p4 += '. '
    peers = [p for p in (r.get('peerNames') or []) if p][:3]
    if peers:
        p4 += '같은 섹터의 비교 대상에는 ' + ', '.join(peers) + '가 있다.'
    if not p4:
        p4 = '동종업계 비교에 필요한 시총·이익률 자료가 확인되지 않았다.'
    return [p1.strip(), p2.strip(), p3.strip(), p4.strip()]


def build_kpi(r, prof, st, orders):
    out = []
    metric_map = {
        'per': ('PER', lambda: f"{float(r['per']):.1f}배" if has(r.get('per')) else '미확인'),
        'pbr': ('PBR', lambda: f"{float(r['pbr']):.1f}배" if has(r.get('pbr')) else '미확인'),
        '영업이익률': ('영업이익률', lambda: f"{float(r['opm']):.1f}%" if has(r.get('opm')) else '미확인'),
        '매출 성장률': ('매출 성장률', lambda: f"{float(r['growth']):+.1f}%" if has(r.get('growth')) else '미확인'),
        'roe': ('ROE', lambda: f"{float(r['roe']):.1f}%" if has(r.get('roe')) else '미확인'),
    }
    for k in prof['kpis']:
        label, why = k[0], k[1]
        val = None
        if '수주' in label or '북투빌' in label or '잔고' in label:
            val = (f"공시·보도 {len(orders)}건 확인 · 잔고 총액 미확인" if orders else '확인된 계약 없음 · 잔고 미확인')
        elif 'PER' in label:
            val = metric_map['per'][1]()
        elif '판가' in label or 'ASP' in label or '리드타임' in label or '가동률' in label:
            val = '미확인(개별 공시·IR 필요)'
        elif '매출' in label:
            val = metric_map['매출 성장률'][1]()
        elif '영업이익률' in label:
            val = metric_map['영업이익률'][1]()
        else:
            val = '미확인'
        out.append([label, val, why])
    return out


if __name__ == '__main__':
    main()
