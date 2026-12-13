#!/usr/bin/env python3
"""증권사 리포트 → 전 종목 결손 데이터 보강 (교차검증 통과분만).

목적
  리포트를 리포트에 넣지 않는다. 리포트는 '빠진 데이터를 채우는 근거'로만 쓴다.
  국내·해외 전 종목에서 ① 품목 설명·용도, ② 재무 수치·수익성, ③ 경쟁력·성장 근거가
  비어 있는 종목을 골라, 증권사 리포트 원문(공개 PDF·요약)에서 해당 내용을 뽑는다.
  뽑은 값은 반드시 기존 공시·집계(SEC 10-K/20-F, 네이버금융 재무·사업개요,
  company-extras 손익·재무상태표)와 2경로로 대조한다.
  - 숫자가 공시와 어긋나면 버린다(불일치로 계상).
  - 한 곳의 리포트에만 있는 경쟁력 주장은 버린다(단일 출처).
  - 품목 설명은 공시 품목명과 리포트 문장이 함께 확인된 것만 채택한다.

결과
  data/enrichment/{kr,us}/{00..63}.json   bucket = Σ문자코드 % 64
  data/enrichment/meta.json               채택/기각 건수·사유·대상 종목
  .cache/research/pdf/...                 PDF 원문 캐시(gitignore)

사용
  python3 scripts/build_enrichment.py --probe 005930,267260,183300
  python3 scripts/build_enrichment.py --market kr --limit 300
  python3 scripts/build_enrichment.py --market all --workers 8
"""
import argparse
import concurrent.futures as cf
import datetime as dt
import gzip
import hashlib
import html
import json
import os
import re
import ssl
import sys
import threading
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data')
OUT = os.path.join(DATA, 'enrichment')
CACHE = os.path.join(ROOT, '.cache', 'research', 'pdf')
SEC_CACHE = os.path.join(ROOT, '.cache', 'sec-item1')
UA = ('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
      '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36')
UA_SEC = 'PickleResearchAgent research@pickle.local'
CTX = ssl.create_default_context()
TODAY = dt.date.today()

MIN_SENT = 12
MAX_SENT = 170
GENERIC = {'기타', '제품매출', '상품매출', '제품 및 상품', '상품 등', '부동산임대', '임대매출',
           '지주사업', '금융', '유통', '물류', '해운', '건설', '정보통신', '전산프로그램 운용',
           # 미국 10-K 제품 추출에서 시장·최종수요 단어가 품목명으로 잡힌 경우 — 설명 보강 대상에서 제외
           'education', 'pharmaceutical', 'infrastructure', 'communications', 'markets',
           'our products', 'across key areas', 'subscription offering', 'protocol design',
           'depends on economic', 'distribution networks', 'sales equipment', 'technology'}
US_MARKET_SENT = re.compile(r'end market|serve customers|markets include|sell our products to distributors|'
                            r'we offer|product offerings include', re.I)
FWD = re.compile(r'전망|예상|추정|목표주가|목표가|컨센서스|판단(?:한|된|하)|것으로 보|전망치|'
                 r'\bexpected|forecast|anticipat|outlook|guidance|estimate', re.I)
COMP_KW = re.compile(r'경쟁력|경쟁\s*우위|점유율|시장\s*1위|세계\s*1위|국내\s*1위|과점|독점|진입장벽|'
                     r'기술력|원가\s*경쟁력|브랜드\s*파워|압도적|'
                     r'market share|competitive advantage|industry leader|leading position|barrier to entry', re.I)
DESC_VERB = re.compile(r'이다|입니다|한다|하는|된다|공급|생산|제조|판매|제공|사용|적용|쓰인|쓰는|구성|납품|운영|서비스|개발|보유')
NUM_UNIT = re.compile(r'([0-9][0-9,\.]*)\s*(조\s*원?|억\s*원|만\s*원|원|%|퍼센트)')
DEF_PAT = re.compile(
    r'(?:제품|부품|서비스|장비|소재|기술|공정|솔루션|시스템|플랫폼|브랜드|사업|기기|모듈|칩|장치)'
    r'|생산|제조|공급|판매|제공|개발|운영|가공|세정|코팅|조립|납품')


def log(*a):
    print(*a, flush=True)


def clean(s):
    s = html.unescape(str(s or ''))
    s = re.sub(r'<[^>]+>', ' ', s)
    s = s.replace('\u00a0', ' ')
    return re.sub(r'\s+', ' ', s).strip()


def bucket(key):
    return '%02d' % (sum(ord(c) for c in str(key or '').upper()) % 64)


def sentences(text):
    t = clean(text)
    parts = re.split(r'(?<=[.!?。])\s+|\n+', t)
    out = []
    for p in parts:
        p = re.sub(r'^[\-\u2022·\s]+', '', p).strip()
        if MIN_SENT <= len(p) <= MAX_SENT:
            out.append(p)
    return out


def parse_amounts(s):
    """문장에서 금액(억원 환산)·비율을 뽑는다. "1조 1,799억원"은 합산한다."""
    out = {'rev': None, 'op': None, 'opm': None}
    s = re.sub(r'\s+', ' ', s)
    s = re.sub(r'20\d{2}\s*[.\-/]\s*\d{1,2}(?:\s*[.\-/]\s*\d{1,2})?', ' ', s)
    hits = []
    for m in re.finditer(r'([0-9][0-9,\.]*)\s*조(?:\s*([0-9][0-9,\.]*)\s*억)?\s*원?', s):
        try:
            v = float(m.group(1).replace(',', '')) * 10000
            if m.group(2):
                v += float(m.group(2).replace(',', ''))
        except ValueError:
            continue
        hits.append((m.start(), v))
    for m in re.finditer(r'([0-9][0-9,\.]*)\s*억\s*원', s):
        # "1조 1,799억"의 억 부분은 위에서 이미 합산됐다
        pre = s[max(0, m.start() - 12):m.start()]
        if re.search(r'조\s*$', pre):
            continue
        hits.append((m.start(), float(m.group(1).replace(',', ''))))
    for m in re.finditer(r'영업이익률?\s*([0-9][0-9\.]*)\s*%', s):
        v = float(m.group(1))
        if 0 < v < 100:
            out['opm'] = v
            break
    hits.sort()
    for pos, v in hits:
        head = s[max(0, pos - 40):pos]
        if re.search(r'영업이익', head) and out['op'] is None:
            out['op'] = v
        elif re.search(r'매출', head) and out['rev'] is None:
            out['rev'] = v
    return out


def period_of(s):
    m = re.search(r'([1-4])\s*Q\s*(\d{2})', s, re.I)
    if m:
        return '%sQ%s' % (m.group(1), m.group(2))
    m = re.search(r'(20\d{2})\s*년?\s*([1-4])\s*분기', s)
    if m:
        return '%sQ%s' % (m.group(2), m.group(1)[2:])
    m = re.search(r'(20\d{2})\s*년', s)
    if m:
        return m.group(1)
    return ''


def norm_period(p):
    """3Q26 → (2026, 3) / 2026 → (2026, None)"""
    m = re.match(r'([1-4])Q(\d{2})$', p)
    if m:
        return (2000 + int(m.group(2)), int(m.group(1)))
    m = re.match(r'(20\d{2})$', p)
    if m:
        return (int(m.group(1)), None)
    return (None, None)


def prod_tokens(name):
    s = str(name or '')
    s = re.sub(r'\(주\)|㈜', '', s)
    s = re.sub(r'\([^)]*\)', lambda m: ' ' + m.group(0).strip('()') + ' ', s)
    toks = re.split(r'[·,/|+]| 및 | 와 | 과 ', s)
    out = []
    for t in toks:
        t = re.sub(r'\s+', ' ', t).strip(' .-')
        if len(t) >= 2 and t not in GENERIC and re.search(r'[가-힣A-Za-z]', t):
            out.append(t)
    return out


# ---------------------------------------------------------------- data load
def load_real():
    t = open(os.path.join(DATA, 'company-data.js'), encoding='utf-8').read()
    t = t[t.index('window.SRS_REAL=') + len('window.SRS_REAL='):].strip().rstrip(';')
    return json.loads(t)


def load_extras():
    t = open(os.path.join(DATA, 'company-extras.js'), encoding='utf-8').read()
    t = t[t.index('window.SRS_EXTRAS=') + len('window.SRS_EXTRAS='):].strip().rstrip(';')
    return json.loads(t)


def load_research():
    out = {'kr': {}, 'us': {}}
    for mkt in ('kr', 'us'):
        d = os.path.join(DATA, 'research', mkt)
        if not os.path.isdir(d):
            continue
        for f in os.listdir(d):
            if f.endswith('.json'):
                j = json.load(open(os.path.join(d, f), encoding='utf-8'))
                out[mkt].update(j.get('c') or {})
    return out


# ---------------------------------------------------------------- pdf text
def sec_item1_text(url):
    """SEC 10-K/20-F Item 1(Business) 본문을 받아 텍스트로 캐시한다 (1순위 공시)."""
    if not url:
        return ''
    os.makedirs(SEC_CACHE, exist_ok=True)
    p = os.path.join(SEC_CACHE, hashlib.sha1(url.encode()).hexdigest()[:20] + '.gz')
    if os.path.exists(p):
        try:
            with gzip.open(p, 'rb') as f:
                return f.read().decode('utf-8', 'replace')
        except Exception:
            pass
    try:
        req = urllib.request.Request(url, headers={'User-Agent': UA_SEC})
        with urllib.request.urlopen(req, timeout=60, context=CTX) as r:
            raw = r.read()
        t = raw.decode('utf-8', 'replace')
        t = re.sub(r'(?is)<(script|style)[^>]*>.*?</\1>', ' ', t)
        t = re.sub(r'(?s)<[^>]+>', ' ', t)
        t = clean(t)
        m = re.search(r'Item\s*1\.?\s*Business', t, re.I)
        if m:
            t = t[m.start():]
        m2 = re.search(r'Item\s*1A\.?\s*Risk Factors', t, re.I)
        if m2 and m2.start() > 500:
            t = t[:m2.start()]
        t = t[:30000]
        if len(t) < 500:
            return ''
        with gzip.open(p, 'wb') as f:
            f.write(t.encode('utf-8'))
        return t
    except Exception:
        return ''


def pdf_text(url):
    os.makedirs(CACHE, exist_ok=True)
    p = os.path.join(CACHE, hashlib.sha1(url.encode()).hexdigest()[:20] + '.gz')
    if os.path.exists(p):
        try:
            with gzip.open(p, 'rb') as f:
                return f.read().decode('utf-8', 'replace')
        except Exception:
            pass
    try:
        req = urllib.request.Request(url, headers={'User-Agent': UA})
        with urllib.request.urlopen(req, timeout=45, context=CTX) as r:
            raw = r.read()
        if not raw[:4] == b'%PDF':
            return ''
        import pymupdf
        doc = pymupdf.open(stream=raw, filetype='pdf')
        txt = '\n'.join(pg.get_text() for pg in doc)
        if len(txt) < 200:
            return ''
        with gzip.open(p, 'wb') as f:
            f.write(txt.encode('utf-8'))
        return txt
    except Exception:
        return ''


# ------------------------------------------------------------ disclosed map
def disclosed_fin(entry, extras):
    """공시·집계 재무에서 검증 기준값을 만든다 (단위: 억원)."""
    out = {'annual': {}, 'quarter': {}}
    f = (entry or {}).get('fin') or {}
    cols = f.get('cols') or []
    for i, c in enumerate(cols):
        y = re.match(r'(20\d{2})', str(c))
        if not y:
            continue
        rev = (f.get('revenue') or [None] * len(cols))[i] if i < len(f.get('revenue') or []) else None
        op = (f.get('op') or [None] * len(cols))[i] if i < len(f.get('op') or []) else None
        opm = (f.get('opm') or [None] * len(cols))[i] if i < len(f.get('opm') or []) else None
        rec = {'rev': rev, 'op': op, 'opm': opm}
        if rev or op:
            out['annual'][int(y.group(1))] = rec
    if extras:
        q = str(extras.get('q') or '')
        m = re.match(r'(20\d{2})[.\s-]*(\d{1,2})', q)
        if m:
            qi = (int(m.group(2)) - 1) // 3 + 1
            rows = {r[0]: r for r in (extras.get('is') or [])}
            def qv(name):
                r = rows.get(name)
                return r[2] if r and len(r) > 2 else None
            rec = {'rev': qv('매출액'), 'op': qv('영업이익'), 'opm': None}
            if rec['rev'] and rec['op']:
                rec['opm'] = rec['op'] / rec['rev'] * 100
            out['quarter'][(int(m.group(1)), qi)] = rec
    return out


def approx(a, b, tol):
    if a is None or b is None or b == 0:
        return False
    return abs(a - b) / abs(b) <= tol


# ------------------------------------------------------------- extraction
def prod_desc_ok(sn, tk):
    if FWD.search(sn):
        return False
    if re.match(r'^[\u2460-\u2469\d\-]', sn):
        return False
    # 표 행·숫자 나열 문장 제외
    if len(re.findall(r'[0-9]', sn)) >= 6 or re.search(r'싱억원|백만원|천원|G x|H J|\[표|\[그림', sn):
        return False
    if re.search(r'매출이?\s*(?:증가|감소|상승|하락|만회)|실적\s*(?:부진|개선|호조)', sn):
        return False
    i = sn.lower().find(tk.lower())
    if i < 0:
        return False
    e = tk
    if re.search(r'[가-힣]', sn) is None:
        v = (r'is|are|includes|include|provides|offers|designs|manufactures|markets|sells|develops|'
             r'used|serves|consists')
        return bool(re.search(r'\b%s\b[^.]{0,90}?\b(?:%s)\b' % (re.escape(e), v), sn, re.I)
                    or re.search(r'\b(?:%s)\b[^.]{0,90}?\b%s\b' % (v, re.escape(e)), sn, re.I))
    pats = [
        r'%s\s*(?:은|는|이|가|를|을|의)?\s*[^.\n]{0,26}?(?:제품|부품|서비스|장비|소재|기술|공정|솔루션|시스템|플랫폼|기기|모듈|칩|장치|브랜드)(?:이다|입니다|를|을|로|에|와|과|이며)' % re.escape(e),
        r'%s\s*(?:을|를)?\s*(?:생산|제조|공급|판매|제공|개발|운영|가공|세정|코팅|조립|납품)(?:한다|하는|하고|한|하며|합니다)' % re.escape(e),
        r'(?:생산|제조|공급|판매|제공|개발|운영)\s*[^.\n]{0,18}%s' % re.escape(e),
        r'%s\s*(?:은|는|이|가)\s*[^.\n]{0,24}?(?:쓰인|사용|적용|들어간)' % re.escape(e),
    ]
    return any(re.search(p, sn) for p in pats)


def comp_claim_ok(sn, name):
    if FWD.search(sn) or re.search(r'목표주가|투자의견|주가|PER|PBR|밸류에이션', sn):
        return False
    if re.match(r'^[\u2460-\u2469\d\-\[\u2022\u00b7]', sn):
        return False
    if re.search(r'\[HS\]|\[\uad6d\uc81c\]|\[\uad6d\ub0b4\]|\[\uc2e0\uaddc\uc0ac\uc5c5\]', sn):
        return False
    if not re.search(r'(?:다|요|음|함|임|됨)$', sn.strip().rstrip('.!?。"\'”’')):
        return False
    short = re.sub(r'\s*(Inc|Corp|Corporation|Co|Ltd|Holdings?|Group|Class [A-Z])\b\.?', '', name or '').strip()
    first = short.split(' ')[0] if short else ''
    ref = bool((first and len(first) >= 2 and first in sn) or re.search(r'동사|당사|이 회사|회사는|회사의', sn))
    # 경쟁사만 언급한 문장은 이 회사의 경쟁력 근거가 아니다
    if not ref and re.search(r'경쟁사|업계\s*1위|시장\s*1위', sn):
        return False
    return True


def tier1_for(entry, prod_names, texts):
    """1순위(공시·IR·집계) 안에서 먼저 채울 수 있는 품목 설명·경쟁력 문장을 찾는다."""
    pd, cp = {}, []
    sents = []
    for t in texts:
        sents.extend(sentences(t))
    for pn in prod_names:
        if str(pn).lower() in GENERIC or pn in GENERIC:
            continue
        toks = prod_tokens(pn)
        for sn in sents:
            if US_MARKET_SENT.search(sn):
                continue
            if not any(len(tk) >= 2 and re.search(re.escape(tk), sn, re.I) for tk in toks):
                continue
            if not prod_desc_ok(sn, next(tk for tk in toks if re.search(re.escape(tk), sn, re.I))):
                continue
            pd[pn] = {'d': sn, 'u': '', 't': 1, 'srcN': 1,
                      'src': ['공시·사업개요']}
            break
    for sn in sents:
        if len(cp) >= 2 or not COMP_KW.search(sn):
            continue
        if not re.search(r'[0-9][0-9,\.]*\s*(?:%|위|개사|곳)', sn):
            continue
        if FWD.search(sn) or re.search(r'목표주가|투자의견|주가|PER|PBR', sn):
            continue
        cp.append({'t': sn, 'theme': '경쟁력', 'tier': 1, 'srcN': 1, 'src': ['공시·사업개요']})
    return pd, cp


def extract_for_stock(code, market, entry, extras, res, disclosed, prod_names, pdfs):
    """PDF 텍스트 목록에서 보강 후보를 뽑고 교차검증한다."""
    result = {'pd': {}, 'cp': [], 'fq': [], 'numOk': 0,
              'rej': {'num': 0, 'numList': [], 'single': 0, 'prodMiss': 0, 'noProd': 0}, 'src': []}
    # 1순위(공시·IR) 텍스트 — 이미 채워진 품목은 2순위 대상에서 뺀다
    t1_texts = [' '.join((entry.get('overview') or [])), entry.get('description') or '',
                entry.get('oneLiner') or '', ((entry.get('business') or {}).get('text') or ''),
                entry.get('excerpt') or '']
    t1pd, t1cp = tier1_for(entry, prod_names, t1_texts)
    result['pd'].update(t1pd)
    result['cp'].extend(t1cp)
    filled = {p for p, v in t1pd.items() if v.get('d')}
    prod_names = [p for p in prod_names if p not in filled]
    need_comp = not t1cp
    if not prod_names and not need_comp:
        return result
    # 리포트별 추출
    per_prod = {}      # prod -> list of (broker, date, d, u)
    comp_claims = {}   # theme -> list of (broker, date, sentence, anchored)
    fin_obs = []       # (broker, date, period, rev, op)
    for rep, text in pdfs:
        if not text:
            continue
        sents = sentences(text)
        broker = rep.get('b') or ''
        date = rep.get('d') or ''
        for sn in sents:
            # 금액·수익성
            am = parse_amounts(sn)
            per = period_of(sn)
            if (am['rev'] or am['op']) and per:
                fin_obs.append((broker, date, per, am['rev'], am['op'], am['opm']))
            # 품목 설명
            for pn in prod_names:
                toks = prod_tokens(pn)
                hit = None
                for tk in toks:
                    if len(tk) >= 2 and re.search(re.escape(tk), sn, re.I):
                        hit = tk
                        break
                if not hit:
                    continue
                d = sn if prod_desc_ok(sn, hit) else ''
                u = ''
                if not FWD.search(sn) and re.search(r'고객|적용처|사용처|납품|공급처|최종\s*수요|\S+향\b|\S+向', sn):
                    if re.search(r'\S+향\s|\S+향$|向', sn):
                        m = re.search(r'([가-힣A-Za-z0-9\s·]{2,18}(?:향|向))', sn)
                        u = m.group(1).strip() if m else ''
                    else:
                        u = re.sub(r'^.*?(?:고객|적용처|사용처|납품|공급처|최종\s*수요)', '', sn).strip(' ,.:')[:60]
                if not d and not u:
                    continue
                per_prod.setdefault(pn, []).append((broker, date, hit, d, u))
            # 경쟁력
            if need_comp and COMP_KW.search(sn) and comp_claim_ok(sn, entry.get('name') or ''):
                anchored = bool(re.search(r'[0-9][0-9,\.]*\s*(?:%|위|개사|곳)', sn))
                short = re.sub(r'\s*(Inc|Corp|Corporation|Co|Ltd|Holdings?|Group|Class [A-Z])\b\.?', '', entry.get('name') or '').strip()
                first = short.split(' ')[0] if short else ''
                ref = bool((first and len(first) >= 2 and first in sn) or re.search(r'동사|당사|이 회사|회사는|회사의', sn))
                theme = None
                for kw in ['점유율', '경쟁력', '기술력', '원가', '진입장벽', '과점', '독점', '브랜드', '선두', '1위']:
                    if kw in sn:
                        theme = kw
                        break
                # 품목명이 함께 나오면 품목을 테마에 붙여 주제를 좁힌다
                for pn in prod_names:
                    for tk in prod_tokens(pn):
                        if len(tk) >= 2 and re.search(re.escape(tk), sn):
                            theme = (theme or '경쟁') + ':' + tk
                            break
                    if theme and ':' in theme:
                        break
                comp_claims.setdefault(theme or '경쟁', []).append((broker, date, sn, anchored, ref))
        # PDF에 실린 리포트 머리말(목표주가·투자의견)은 보강 대상이 아니므로 저장하지 않는다

    # ---- 품목: 공시 품목명과 리포트 서술이 함께 확인된 것만
    for pn, obs in per_prod.items():
        brokers = {o[0] for o in obs}
        # 2곳 이상 일치 서술 우선, 없으면 단일 서술(전망·의견 문장 제외)도 채택
        obs.sort(key=lambda o: ((0 if o[3] else 1), len(o[3] or o[4]), o[0]))
        d = next((o[3] for o in obs if o[3]), '')
        u = next((o[4] for o in obs if o[4]), '')
        if not d and not u:
            continue
        if pn in result['pd']:
            continue
        result['pd'][pn] = {
            'd': d, 'u': u, 't': 2, 'srcN': len(brokers),
            'src': sorted({o[0] + ' ' + o[1] for o in obs})[:3]
        }
    # ---- 경쟁력: 2곳 이상이 같은 주제를 말했거나, 공시 수치로 뒷받침된 1곳
    for theme, obs in comp_claims.items():
        brokers = {o[0] for o in obs}
        anchored = any(o[3] and o[4] for o in obs)
        if len(brokers) < 2 and not (len(brokers) == 1 and anchored):
            result['rej']['single'] += 1
            continue
        obs.sort(key=lambda o: len(o[2]))
        result['cp'].append({'t': obs[0][2], 'theme': theme, 'tier': 2, 'srcN': len(brokers),
                             'src': sorted({o[0] + ' ' + o[1] for o in obs})[:3]})
    # ---- 재무: 공시와 일치하면 '검증', 불일치면 '기각', 공시에 없고 2곳이 일치하면 '보강'
    fills = {}
    for broker, date, per, rev, op, opm in fin_obs:
        y, q = norm_period(per)
        if not y:
            continue
        base = None
        if q:
            base = disclosed['quarter'].get((y, q))
        else:
            base = disclosed['annual'].get(y)
        # 당해 연도·미래 연도는 확정 실적이 아니므로 불일치로 계상하지 않는다
        is_future = (q is None and y >= TODAY.year) or (q is not None and (y, q) > (TODAY.year, (TODAY.month - 1) // 3 + 1))
        if base:
            checks = []
            for key, val in (('rev', rev), ('op', op)):
                if val is None:
                    continue
                if base.get(key):
                    ratio = val / base[key] if base[key] else 0
                    if approx(val, base[key], 0.005):
                        checks.append(True)
                    elif 0.5 <= ratio <= 2 and not is_future:
                        checks.append(False)
                        if len(result['rej']['numList']) < 6:
                            result['rej']['numList'].append(
                                {'p': per, 'k': key, 'r': val, 'd': base[key], 'b': broker})
            if checks and all(checks):
                result['numOk'] += 1
            elif checks:
                result['rej']['num'] += 1
            continue
        # 공시에 없는 기간 → 2곳 이상 일치해야 채택
        key = (y, q, 'rev' if rev else 'op')
        val = rev if rev else op
        if val is None or is_future:
            continue
        fills.setdefault((y, q), []).append((broker, date, rev, op, val))
    for (y, q), obs in fills.items():
        brokers = {o[0] for o in obs}
        if len(brokers) < 2:
            continue
        revs = [o[2] for o in obs if o[2]]
        ops = [o[3] for o in obs if o[3]]
        rec = {'p': ('%dQ%d' % (q, y % 100)) if q else str(y)}
        if revs and max(revs) / min(revs) - 1 <= 0.01:
            rec['rev'] = round(sum(revs) / len(revs), 1)
        if ops and max(ops) / min(ops) - 1 <= 0.01:
            rec['op'] = round(sum(ops) / len(ops), 1)
        if len(rec) > 1:
            rec['srcN'] = len(brokers)
            rec['src'] = sorted({o[0] + ' ' + o[1] for o in obs})[:3]
            rec['v'] = '복수 리포트 일치 · 공시에 없는 기간'
            result['fq'].append(rec)
    return result


# ---------------------------------------------------------------- selection
def deficit_of(entry, extras, prod_rec, market):
    d = {}
    prods = (entry or {}).get('products') or []
    if not prods and prod_rec:
        prods = [{'n': p.get('name')} for p in (prod_rec.get('products') or []) if p.get('name')]
    d['products'] = 0 if not prods else sum(1 for p in prods if not p.get('d'))
    f = (entry or {}).get('fin') or {}
    op = f.get('op') or []
    rev = f.get('revenue') or []
    d['fin'] = (1 if not rev else 0) + (1 if any(x is None for x in op) else 0) + (0 if extras else 1)
    txt = ' '.join(((entry or {}).get('overview') or []) + [((entry or {}).get('description') or ''),
                    ((entry or {}).get('oneLiner') or '')])
    d['comp'] = 0 if COMP_KW.search(txt) else 1
    return d


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--market', default='all', choices=['kr', 'us', 'all'])
    ap.add_argument('--limit', type=int, default=0)
    ap.add_argument('--skip', type=int, default=0)
    ap.add_argument('--max-reports', type=int, default=2)
    ap.add_argument('--workers', type=int, default=6)
    ap.add_argument('--probe', default='', help='쉼표 구분 코드/티커 — 추출 결과만 출력하고 저장하지 않는다')
    ap.add_argument('--key', default='', help='쉼표로 구분한 종목코드/티커만 처리')
    ap.add_argument('--sec-item1', type=int, default=0, help='미국 종목 중 상위 N개는 SEC 10-K Item 1 본문을 받아 1순위 텍스트로 쓴다')
    ap.add_argument('--append', action='store_true')
    args = ap.parse_args()

    real = load_real()
    extras = load_extras()
    research = load_research()
    krp = json.load(open(os.path.join(DATA, 'companies-products.json'), encoding='utf-8'))['companies']
    krp = {k: v for k, v in krp.items() if isinstance(v, dict)}
    usp = json.load(open(os.path.join(DATA, 'companies-products-us.json'), encoding='utf-8'))['companies']
    sectors = {'kr': {}, 'us': {}}
    for mkt in ('kr', 'us'):
        sd = os.path.join(DATA, 'sectors', mkt)
        if os.path.isdir(sd):
            for f in os.listdir(sd):
                if f.endswith('.json'):
                    try:
                        sectors[mkt].update(json.load(open(os.path.join(sd, f), encoding='utf-8')).get('c') or {})
                    except Exception:
                        pass

    tasks = []
    for mkt, store in (('kr', real['companies']), ('us', real['usAll'])):
        if args.market not in (mkt, 'all'):
            continue
        for key, entry in store.items():
            rec = research[mkt].get(str(key).upper()) or research[mkt].get(key)
            if not rec or not rec.get('cov'):
                continue
            if mkt == 'kr':
                prod_rec = krp.get(key) or {}
                e2 = dict(entry)
                if not (entry.get('products') or prod_rec.get('products')):
                    e2['products'] = [{'n': p['name']} for p in (prod_rec.get('products') or [])]
                sec = sectors['kr'].get(key) or {}
                e2['overview'] = (entry.get('overview') or []) + (sec.get('ov') or [])
            else:
                e2 = dict(entry)
                e2['excerpt'] = (usp.get(key) or {}).get('excerpt') or ''
                sec = sectors['us'].get(str(key).upper()) or {}
                e2['overview'] = (sec.get('ov') or [])
            d = deficit_of(e2, extras['kr'].get(key) if mkt == 'kr' else extras['us'].get(key), krp.get(key), mkt)
            if not any(d.values()):
                continue
            tasks.append((mkt, key, e2, rec, d))
    if args.key:
        keys = {k.strip().upper() for k in args.key.split(',') if k.strip()}
        tasks = [t for t in tasks if str(t[1]).upper() in keys]
    if args.probe:
        keys = {k.strip().upper() for k in args.probe.split(',') if k.strip()}
        tasks = [t for t in tasks if str(t[1]).upper() in keys]
    tasks = tasks[args.skip:]
    if args.limit:
        tasks = tasks[:args.limit]
    sec_keys = set()
    if args.sec_item1 > 0:
        us_tasks = [t for t in tasks if t[0] == 'us' and (usp.get(t[1]) or {}).get('item1_url')]
        us_tasks.sort(key=lambda t: -(((t[2].get('val') or {}).get('marketCapUsd') or 0)))
        sec_keys = {t[1] for t in us_tasks[:args.sec_item1]}
    log('보강 대상 %d종목 (품목 결손 %d · 재무 결손 %d · 경쟁력 결손 %d · SEC Item1 %d)'
        % (len(tasks), sum(1 for t in tasks if t[4]['products']),
           sum(1 for t in tasks if t[4]['fin']), sum(1 for t in tasks if t[4]['comp']), len(sec_keys)))

    rows = {'kr': {}, 'us': {}}
    if args.append:
        for mkt in ('kr', 'us'):
            d = os.path.join(OUT, mkt)
            if os.path.isdir(d):
                for f in os.listdir(d):
                    if f.endswith('.json'):
                        j = json.load(open(os.path.join(d, f), encoding='utf-8'))
                        rows[mkt].update(j.get('c') or {})

    stats = {'selected': len(tasks), 'stocks': 0, 'prod': 0, 'comp': 0, 'fin': 0,
             'rejNum': 0, 'rejSingle': 0, 'noPdf': 0, 'pdf': 0, 'byMarket': {}}
    lock = threading.Lock()

    def work(t):
        mkt, key, entry, rec, d = t
        if mkt == 'us' and key in sec_keys:
            st = sec_item1_text((usp.get(key) or {}).get('item1_url') or '')
            if st:
                entry = dict(entry)
                entry['excerpt'] = (entry.get('excerpt') or '') + ' ' + st
        prod_names = []
        if mkt == 'kr':
            base_prods = entry.get('products') or []
            if not base_prods:
                base_prods = [{'n': p.get('name')} for p in (krp.get(key, {}).get('products') or [])]
            prod_names = [p.get('n') for p in base_prods if p.get('n')]
        else:
            prod_names = [p.get('n') for p in (entry.get('products') or []) if p.get('n')]
        prod_names = [p for p in prod_names if p and p not in GENERIC][:10]
        reports = sorted(rec.get('r') or [], key=lambda x: x.get('d') or '', reverse=True)
        pdfs = []
        for rep in reports:
            if len(pdfs) >= args.max_reports:
                break
            if not rep.get('pdf'):
                continue
            txt = pdf_text(rep['pdf'])
            if txt:
                pdfs.append((rep, txt))
        if not pdfs and mkt == 'kr' and reports:
            pass
        if not prod_names or not pdfs:
            ex = extras['kr'].get(key) if mkt == 'kr' else extras['us'].get(key)
            out = extract_for_stock(key, mkt, entry, ex, rec, disclosed_fin(entry, ex), prod_names, pdfs)
        else:
            ex = extras['kr'].get(key) if mkt == 'kr' else extras['us'].get(key)
            out = extract_for_stock(key, mkt, entry, ex, rec, disclosed_fin(entry, ex), prod_names, pdfs)
        rec_out = {'n': entry.get('name') or rec.get('n') or key, 'mk': mkt, 'asOf': TODAY.isoformat()}
        if out['pd']:
            rec_out['pd'] = out['pd']
        if out['cp']:
            rec_out['cp'] = out['cp'][:4]
        if out['fq']:
            rec_out['fq'] = out['fq'][:4]
        rec_out['r'] = {'pd': len(out['pd']), 'cp': len(out['cp']), 'fq': len(out['fq']),
                        'numOk': out['numOk'], 'num': out['rej']['num'], 'single': out['rej']['single'],
                        'numList': out['rej']['numList']}
        rec_out['src'] = ['증권사 리포트 PDF(네이버금융 리서치) × 공시 재무·사업개요 교차검증']
        if args.probe:
            log('\n[%s] %s %s — 결손 %s' % (mkt, key, rec_out['n'], d))
            log('  PDF %d건 · 품목 보강 %d · 경쟁력 %d · 재무 %d · 숫자불일치 %d · 단일출처 %d'
                % (len(pdfs), len(out['pd']), len(out['cp']), len(out['fq']),
                   out['rej']['num'], out['rej']['single']))
            for nl in out['rej']['numList'][:3]:
                log('   × 숫자불일치 %s %s 리포트 %s vs 공시 %s (%s)'
                    % (nl['p'], nl['k'], nl['r'], nl['d'], nl['b']))
            for pn, v in list(out['pd'].items())[:3]:
                log('   · 품목 %s → %s (출처 %d)' % (pn, v['d'][:90], v['srcN']))
            for c in out['cp'][:2]:
                log('   · 경쟁력 %s → %s (출처 %d)' % (c['theme'], c['t'][:90], c['srcN']))
            for f in out['fq'][:2]:
                log('   · 재무 %s' % json.dumps(f, ensure_ascii=False))
        with lock:
            rows[mkt][key] = rec_out
            st = stats.setdefault('byMarket', {}).setdefault(mkt, {'stocks': 0, 'prod': 0, 'comp': 0, 'fin': 0})
            st['prod'] += len(out['pd'])
            st['comp'] += len(out['cp'])
            st['fin'] += len(out['fq'])
            if out['pd'] or out['cp'] or out['fq']:
                st['stocks'] += 1
            stats['prod'] += len(out['pd'])
            stats['comp'] += len(out['cp'])
            stats['fin'] += len(out['fq'])
            stats['rejNum'] += out['rej']['num']
            stats['rejSingle'] += out['rej']['single']
            stats.setdefault('numOk', 0)
            stats['numOk'] += out['numOk']
            stats['pdf'] += len(pdfs)
            if not pdfs:
                stats['noPdf'] += 1

    if args.probe:
        for t in tasks:
            work(t)
        return

    with cf.ThreadPoolExecutor(max_workers=args.workers) as ex:
        list(ex.map(work, tasks))

    # 전체 샤드 기준 재집계(분할 실행 누적)
    tot = {'stocks': 0, 'prod': 0, 'prodT1': 0, 'prodT2': 0, 'comp': 0, 'compT1': 0, 'compT2': 0,
           'fin': 0, 'numOk': 0, 'rejNum': 0, 'rejSingle': 0}
    for mkt in ('kr', 'us'):
        for rec in rows[mkt].values():
            r = rec.get('r') or {}
            tot['numOk'] += r.get('numOk') or 0
            tot['rejNum'] += r.get('num') or 0
            tot['rejSingle'] += r.get('single') or 0
            if not (rec.get('pd') or rec.get('cp') or rec.get('fq')):
                continue
            tot['stocks'] += 1
            for v in (rec.get('pd') or {}).values():
                tot['prod'] += 1
                tot['prodT1' if v.get('t') == 1 else 'prodT2'] += 1
            for v in (rec.get('cp') or []):
                tot['comp'] += 1
                tot['compT1' if v.get('tier') == 1 else 'compT2'] += 1
            tot['fin'] += len(rec.get('fq') or [])
    stats['totals'] = tot
    stats['selectedRun'] = len(tasks)
    meta = {'generatedAt': dt.datetime.now().strftime('%Y-%m-%dT%H:%M:%S'), 'asOf': TODAY.isoformat(),
            'stats': stats,
            'rules': {
                'product': '공시·집계에 있는 품목명 + 리포트 원문 서술이 함께 확인된 것만. 전망·추정 문장 제외.',
                'finance': '공시 재무와 0.5% 이내 일치 → 검증. 불일치 → 기각. 공시에 없는 기간은 2개 증권사가 1% 이내로 일치할 때만 채택.',
                'competition': '2개 이상 증권사가 같은 주제를 말하거나, 1개 리포트 + 숫자 근거(점유율·%·순위)가 있을 때만 채택.',
                'reject': '숫자 불일치·단일 출처·품목 미확인은 저장하지 않고 건수만 기록.'},
            'note': '증권사 리포트는 리포트 지면에 싣지 않고, 결손 데이터 보강 근거로만 사용했습니다.'}
    for mkt in ('kr', 'us'):
        d = os.path.join(OUT, mkt)
        os.makedirs(d, exist_ok=True)
        b = {}
        for key, rec in rows[mkt].items():
            b.setdefault(bucket(key), {})[str(key).upper()] = rec
        for f in os.listdir(d):
            if f.endswith('.json') and f[:-5] not in b:
                os.remove(os.path.join(d, f))
        total = 0
        for bk, obj in b.items():
            body = json.dumps({'c': obj}, ensure_ascii=False, separators=(',', ':'))
            open(os.path.join(d, bk + '.json'), 'w', encoding='utf-8').write(body)
            total += len(body.encode())
        meta.setdefault('written', {})[mkt] = {'stocks': len(rows[mkt]), 'shards': len(b), 'bytes': total}
    os.makedirs(OUT, exist_ok=True)
    json.dump(meta, open(os.path.join(OUT, 'meta.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    log(json.dumps(stats, ensure_ascii=False, indent=1))
    log('완료 → %s' % OUT)


if __name__ == '__main__':
    main()
