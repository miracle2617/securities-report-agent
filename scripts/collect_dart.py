#!/usr/bin/env python3
"""OpenDART 실측 수집 — 국내 전 종목 공시·재무·품목·수주 교차검증.

원칙
  · 인증키는 환경변수(DART_KEY / DART_API_KEY)로만 읽는다. 코드·데이터·로그에 남기지 않는다.
  · 응답 원문에 있는 값만 저장한다. 없는 칸은 비운다(추정·생성 금지).
  · 일일 호출 한도(기본 10,000)를 스스로 세고, 넘으면 안전하게 멈춘 뒤 현황을 남긴다.
  · 같은 요청은 .cache/dart/api 에 캐시해 재실행 시 호출을 다시 쓰지 않는다(gitignore).

산출
  data/dart/corp-map.json          종목코드(6) ↔ DART 고유번호(8) + 상호 + 최종변경일
  data/dart/kr-fin.json            종목코드 → 사업보고서 주요계정(2023~2025) + 최신 분기 + rcept_no
  data/dart/kr-docs.json           종목코드 → 사업보고서 원문에서 뽑은 매출구성·수주상황·연구개발·가동률
  data/dart/kr-filings/{xx}.json   종목코드 → 최근 공시 목록(정기보고서·수주·증자·자사주 등) + rcept_no
  data/dart/quota.json             호출 사용량·한도·중단 사유
  data/dart/report.json            교차검증 집계(2경로 일치·불일치·미확보)

사용
  export DART_KEY=...
  python3 scripts/collect_dart.py --step map
  python3 scripts/collect_dart.py --step fin
  python3 scripts/collect_dart.py --step filings
  python3 scripts/collect_dart.py --step docs --docs-limit 500
  python3 scripts/collect_dart.py --step verify
  python3 scripts/collect_dart.py --step all
"""
import argparse
import datetime as dt
import hashlib
import html
import io
import json
import os
import re
import ssl
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
import concurrent.futures as cf
import threading

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
DATA = os.path.join(ROOT, 'data')
OUT = os.path.join(DATA, 'dart')
CACHE = os.path.join(ROOT, '.cache', 'dart')
API = 'https://opendart.fss.or.kr/api'
VIEWER = 'https://dart.fss.or.kr/dsaf001/main.do?rcpNo='
CORP_VIEWER = 'https://dart.fss.or.kr/html/search/SearchCompany_M2.html?textCrpNm='
CTX = ssl.create_default_context()
TODAY = dt.date.today()
LIMIT_DEFAULT = 10000
UA = 'Mozilla/5.0 (compatible; PickleResearchAgent/1.0)'

for d in (OUT, CACHE, os.path.join(CACHE, 'api'), os.path.join(CACHE, 'doc'), os.path.join(OUT, 'kr-filings')):
    os.makedirs(d, exist_ok=True)


def log(*a):
    print(*a, flush=True)


# --------------------------------------------------------------- key & quota
def dart_key():
    k = os.environ.get('DART_KEY') or os.environ.get('DART_API_KEY')
    if not k:
        sys.exit('DART_KEY(또는 DART_API_KEY) 환경변수가 필요합니다. 셸에서만 전달하세요.')
    return k.strip()


QUOTA_PATH = os.path.join(OUT, 'quota.json')


def quota_load():
    q = {'date': str(TODAY), 'used': 0, 'limit': LIMIT_DEFAULT, 'stopped': None}
    if os.path.exists(QUOTA_PATH):
        try:
            prev = json.load(open(QUOTA_PATH, encoding='utf-8'))
            if prev.get('date') == str(TODAY):
                q.update({k: prev[k] for k in ('used', 'limit', 'stopped') if k in prev})
        except Exception:
            pass
    return q


QUOTA = quota_load()


def quota_save():
    QUOTA['date'] = str(TODAY)
    QUOTA['remaining'] = max(0, QUOTA['limit'] - QUOTA['used'])
    json.dump(QUOTA, open(QUOTA_PATH, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


def quota_ok(n=1):
    if QUOTA['used'] + n > QUOTA['limit']:
        if not QUOTA.get('stopped'):
            QUOTA['stopped'] = 'daily-limit: %s' % TODAY
        quota_save()
        return False
    return True


# ------------------------------------------------------------------ http
def _cache_path(name):
    h = hashlib.sha1(name.encode('utf-8')).hexdigest()[:20]
    return os.path.join(CACHE, 'api', h + '.bin')


def fetch(url, cache_name=None, timeout=90, tries=4, binary=False):
    """원응답을 캐시한다. 캐시에 있으면 호출 한도를 쓰지 않는다."""
    cp = _cache_path(cache_name or url)
    if os.path.exists(cp):
        raw = open(cp, 'rb').read()
        return raw if binary else raw.decode('utf-8', 'ignore')
    if not quota_ok():
        return None
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Encoding': 'gzip'})
            with urllib.request.urlopen(req, timeout=timeout, context=CTX) as r:
                raw = r.read()
            if raw[:2] == b'\x1f\x8b':
                import gzip
                raw = gzip.decompress(raw)
            QUOTA['used'] += 1
            if i == 0 and QUOTA['used'] % 25 == 0:
                quota_save()
            open(cp, 'wb').write(raw)
            return raw if binary else raw.decode('utf-8', 'ignore')
        except urllib.error.HTTPError as e:
            last = e
            time.sleep(1.2 * (i + 1))
        except Exception as e:
            last = e
            time.sleep(1.2 * (i + 1))
    log('  ! fetch fail', url.split('?')[0].split('/')[-1], last)
    return None


def api_json(path, params, cache_name=None):
    qs = urllib.parse.urlencode(params)
    url = '%s/%s?%s' % (API, path, qs)
    txt = fetch(url, cache_name=cache_name)
    if not txt:
        return None
    try:
        return json.loads(txt)
    except Exception:
        return None


def status_of(d):
    return (d or {}).get('status')


RATE_HINTS = {'020': '요청 제한(초당)', '021': '조회 회사 수 초과', '010': '등록되지 않은 키',
              '011': '사용할 수 없는 키', '012': '접근할 수 없는 IP', '901': '계정 이슈'}


# --------------------------------------------------------------- corp map
def step_map():
    key = dart_key()
    txt = fetch('%s/corpCode.xml?crtfc_key=%s' % (API, key), cache_name='corpCode.xml', binary=True, timeout=180)
    if not txt or txt[:2] != b'PK':
        sys.exit('corpCode.xml 수신 실패 — 키/네트워크를 확인하세요')
    z = zipfile.ZipFile(io.BytesIO(txt))
    name = [n for n in z.namelist() if n.upper().endswith('.XML')][0]
    xml = z.read(name).decode('utf-8', 'ignore')
    rows = re.findall(r'<list>(.*?)</list>', xml, re.S)
    out = {}
    dup = 0
    for r in rows:
        def g(tag):
            m = re.search(r'<%s>(.*?)</%s>' % (tag, tag), r, re.S)
            return html.unescape(m.group(1)).strip() if m else ''
        code = g('stock_code').strip()
        if not re.fullmatch(r'\d{6}', code):
            continue
        corp = g('corp_code')
        if not re.fullmatch(r'\d{8}', corp):
            continue
        rec = {'corp_code': corp, 'corp_name': g('corp_name'),
               'corp_eng_name': g('corp_eng_name'), 'modify_date': g('modify_date')}
        prev = out.get(code)
        if prev and prev.get('modify_date', '') > rec['modify_date']:
            dup += 1
            continue
        if prev:
            dup += 1
        out[code] = rec
    doc = {'asOf': str(TODAY), 'source': 'OpenDART corpCode.xml',
           'url': 'https://opendart.fss.or.kr/api/corpCode.xml',
           'totalRows': len(rows), 'listed': len(out), 'replaced': dup, 'map': out}
    # 우선주·구주 코드는 DART에 별도 고유번호가 없다 → 보통주 고유번호로 잇는다(원문은 동일 법인)
    krp = os.path.join(DATA, 'companies-kr.json')
    alias = 0
    if os.path.exists(krp):
        kr = json.load(open(krp, encoding='utf-8'))
        for code, e in kr.items():
            if code in out:
                continue
            base = code[:5] + '0'
            hit = out.get(base)
            if not hit:
                nm = re.sub(r'(우|우B|우C|\d+우B?|우선주)$', '', str(e.get('name') or '')).strip()
                for c2, r2 in out.items():
                    if r2['corp_name'] == nm and c2[:5] == code[:5]:
                        hit = r2
                        break
            if hit:
                out[code] = dict(hit, preferred=True, base_code=base if base in out else code)
                alias += 1
        doc['preferredAlias'] = alias
        doc['universeMapped'] = sum(1 for c in kr if c in out)
    json.dump(doc, open(os.path.join(OUT, 'corp-map.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    log('corp-map: 상장 종목코드 %d개 매핑 (전체 %d행) · 우선주 연결 %d' % (len(out), len(rows), alias))
    return doc


def load_corp_map():
    p = os.path.join(OUT, 'corp-map.json')
    return json.load(open(p, encoding='utf-8')) if os.path.exists(p) else None


# --------------------------------------------------------------- accounts
ACC_REV = re.compile(r'^(매출액|영업수익|수익\(매출액\)|순영업수익|보험수익|이자수익|매출)$')
ACC_OP = re.compile(r'^(영업이익|영업이익\(손실\)|영업손익|영업이익\(손실\))$')
ACC_NET = re.compile(r'^(당기순이익|당기순이익\(손실\)|당기순이익\(손실\)|분기순이익|반기순이익|당기순손익)$')
ACC_ASSET = re.compile(r'^자산총계$')
ACC_LIAB = re.compile(r'^부채총계$')
ACC_EQ = re.compile(r'^자본총계$')


def won_to_eok(v):
    if v is None:
        return None
    return round(v / 1e8, 1)


def parse_amount(s):
    s = str(s or '').strip()
    if not s or s in ('-', '—', '–', ''):
        return None
    neg = s.startswith(('△', '▲', '(', '-'))
    s = re.sub(r'[△▲(),%\s]', '', s).replace('-', '')
    m = re.search(r'\d+(?:\.\d+)?', s)
    if not m:
        return None
    v = float(m.group(0))
    return -v if neg else v


def pick_fs(rows, corp):
    """CFS(연결) 우선, 없으면 OFS(별도)."""
    by = {}
    for r in rows:
        if str(r.get('corp_code')) != str(corp):
            continue
        by.setdefault(r.get('fs_div') or '', []).append(r)
    for pref in ('CFS', 'OFS'):
        if by.get(pref):
            return pref, by[pref]
    return '', []


def accounts_from_rows(rows):
    """주요계정 rows → {revenue, op, net, assets, liab, equity} (당기·전기·전전기)."""
    out = {'cur': {}, 'prev': {}, 'prev2': {}}
    for r in rows:
        nm = re.sub(r'\s+', '', str(r.get('account_nm') or ''))
        keys = []
        if ACC_REV.match(nm):
            keys.append('revenue')
        if ACC_OP.match(nm):
            keys.append('op')
        if ACC_NET.match(nm):
            keys.append('net')
        if ACC_ASSET.match(nm):
            keys.append('assets')
        if ACC_LIAB.match(nm):
            keys.append('liab')
        if ACC_EQ.match(nm):
            keys.append('equity')
        if not keys:
            continue
        for k in keys:
            for slot, field in (('cur', 'thstrm_amount'), ('prev', 'frmtrm_amount'), ('prev2', 'bfefrmtrm_amount')):
                v = parse_amount(r.get(field))
                if v is not None and out[slot].get(k) is None:
                    out[slot][k] = won_to_eok(v)
    return out


def step_fin(workers=6):
    key = dart_key()
    cmap = load_corp_map() or step_map()
    m = cmap['map']
    kr = json.load(open(os.path.join(DATA, 'companies-kr.json'), encoding='utf-8'))
    codes = [c for c in kr.keys() if c in m]
    log('fin: 대상 %d종목 (매핑 누락 %d)' % (len(codes), len(kr) - len(codes)))

    fin = {}
    if os.path.exists(os.path.join(OUT, 'kr-fin.json')):
        fin = json.load(open(os.path.join(OUT, 'kr-fin.json'), encoding='utf-8'))
    corps = sorted({m[c]['corp_code'] for c in codes if m[c]['corp_code']})
    batches = [corps[i:i + 90] for i in range(0, len(corps), 90)]
    log('fin: 배치 %d개 (90사씩)' % len(batches))

    # 사업보고서(11011) 2025: 당기 2025 / 전기 2024 / 전전기 2023을 한 번에 준다
    for bi, batch in enumerate(batches):
        if not quota_ok():
            log('fin: 일일 한도 도달 — %d/%d 배치까지 저장' % (bi, len(batches)))
            break
        d = api_json('fnlttMultiAcnt.json', {'crtfc_key': key, 'corp_code': ','.join(batch),
                                             'bsns_year': '2025', 'reprt_code': '11011'},
                     cache_name='multi-2025-%s' % (batch[0] + '-' + batch[-1]))
        st = status_of(d)
        if st in ('020', '021'):
            time.sleep(2.0)
            d = api_json('fnlttMultiAcnt.json', {'crtfc_key': key, 'corp_code': ','.join(batch),
                                                 'bsns_year': '2025', 'reprt_code': '11011'},
                         cache_name=None)
            st = status_of(d)
        rows = (d or {}).get('list') or []
        if st not in (None, '000', '013'):
            log('  ! batch %d status %s %s' % (bi, st, RATE_HINTS.get(st, '')))
        by_corp = {}
        for r in rows:
            by_corp.setdefault(str(r.get('corp_code')), []).append(r)
        for corp, rs in by_corp.items():
            fs, sel = pick_fs(rs, corp)
            if not sel:
                continue
            acc = accounts_from_rows(sel)
            rcp = next((x.get('rcept_no') for x in sel if x.get('rcept_no')), '')
            rec = fin.setdefault(corp, {})
            rec.update({'corp_code': corp, 'fsDiv': fs, 'fsName': (sel[0].get('fs_nm') or ''),
                        'annualRceptNo': rcp, 'annualReprt': '사업보고서(2025)',
                        'unit': '억원'})
            years = rec.setdefault('years', {})
            years['2025'] = dict(acc['cur'], rcept_no=rcp, reprt='11011')
            years['2024'] = dict(acc['prev'], rcept_no=rcp, reprt='11011')
            years['2023'] = dict(acc['prev2'], rcept_no=rcp, reprt='11011')
        log('  · 배치 %d/%d → 누적 %d사' % (bi + 1, len(batches), len(fin)))
        if (bi + 1) % 3 == 0:
            json.dump(fin, open(os.path.join(OUT, 'kr-fin.json'), 'w', encoding='utf-8'), ensure_ascii=False)
            quota_save()
        time.sleep(0.12)

    # 최신 분기(2026 3분기) — 당해 누적 실적과 직전 사업연도 말 잔액
    if quota_ok():
        for bi, batch in enumerate(batches):
            if not quota_ok():
                log('fin: 분기 수집 중 한도 도달 (%d/%d)' % (bi, len(batches)))
                break
            d = api_json('fnlttMultiAcnt.json', {'crtfc_key': key, 'corp_code': ','.join(batch),
                                                 'bsns_year': '2026', 'reprt_code': '11014'},
                         cache_name='multi-2026q3-%s' % (batch[0] + '-' + batch[-1]))
            rows = (d or {}).get('list') or []
            by_corp = {}
            for r in rows:
                by_corp.setdefault(str(r.get('corp_code')), []).append(r)
            for corp, rs in by_corp.items():
                fs, sel = pick_fs(rs, corp)
                if not sel:
                    continue
                acc = accounts_from_rows(sel)
                rcp = next((x.get('rcept_no') for x in sel if x.get('rcept_no')), '')
                fin.setdefault(corp, {})['latest'] = dict(acc['cur'], period='2026Q3',
                                                          periodName=(sel[0].get('thstrm_nm') or ''),
                                                          rcept_no=rcp, reprt='분기보고서(2026.09)')
            log('  · 분기 배치 %d/%d' % (bi + 1, len(batches)))
            if (bi + 1) % 5 == 0:
                json.dump(fin, open(os.path.join(OUT, 'kr-fin.json'), 'w', encoding='utf-8'), ensure_ascii=False)
            time.sleep(0.12)

    json.dump(fin, open(os.path.join(OUT, 'kr-fin.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    quota_save()
    filled = sum(1 for v in fin.values() if (v.get('years') or {}).get('2025', {}).get('revenue') is not None)
    log('kr-fin: %d사 저장 · 2025 매출 확인 %d사 · 오늘 호출 %d/%d'
        % (len(fin), filled, QUOTA['used'], QUOTA['limit']))


# ----------------------------------------------------------- cash flow (CFO)
def step_cash(limit=800, workers=6):
    """우선순위 종목의 영업활동현금흐름을 단건 전체 재무제표에서 받아온다."""
    key = dart_key()
    cmap = load_corp_map() or step_map()
    m = cmap['map']
    kr = json.load(open(os.path.join(DATA, 'companies-kr.json'), encoding='utf-8'))
    p = os.path.join(OUT, 'kr-cash.json')
    out = json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}
    targets = [c for c in priority_codes(kr)[:limit] if (m.get(c) or {}).get('corp_code')]
    todo = [c for c in targets if m[c]['corp_code'] not in out]
    log('cash: 남은 %d종목' % len(todo))

    def work(code):
        corp = m[code]['corp_code']
        for fs in ('CFS', 'OFS'):
            d = api_json('fnlttSinglAcntAll.json', {'crtfc_key': key, 'corp_code': corp,
                                                    'bsns_year': '2025', 'reprt_code': '11011', 'fs_div': fs},
                         cache_name='single-2025-%s-%s' % (corp, fs))
            rows = (d or {}).get('list') or []
            if not rows:
                continue
            pick = {}
            for r in rows:
                aid = str(r.get('account_id') or '')
                nm = str(r.get('account_nm') or '')
                if aid == 'ifrs-full_CashFlowsFromUsedInOperatingActivities' or \
                        re.match(r'^영업활동(으로 인한|에 의한)?\s*(현금)?흐름$', nm):
                    pick.setdefault('cfo', parse_amount(r.get('thstrm_amount')))
                if aid in ('ifrs-full_PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities',
                           'ifrs-full_AcquisitionOfPropertyPlantAndEquipment') or nm == '유형자산의 취득':
                    pick.setdefault('capex', parse_amount(r.get('thstrm_amount')))
                if aid == 'ifrs-full_DepreciationAndAmortization' or nm.startswith('감가상각비'):
                    pick.setdefault('da', parse_amount(r.get('thstrm_amount')))
                if nm == '연구개발비' or aid == 'ifrs-full_ResearchAndDevelopmentExpense':
                    pick.setdefault('rd', parse_amount(r.get('thstrm_amount')))
            if pick:
                rcp = next((r.get('rcept_no') for r in rows if r.get('rcept_no')), '')
                got = {k: (won_to_eok(v) if v is not None else None) for k, v in pick.items()}
                got.update({'fsDiv': fs, 'rcept_no': rcp})
                return corp, got
        return corp, {'missing': True}

    n = 0
    with cf.ThreadPoolExecutor(max_workers=workers) as ex:
        for corp, got in ex.map(work, todo):
            out[corp] = got
            n += 1
            if n % 100 == 0:
                json.dump(out, open(p, 'w', encoding='utf-8'), ensure_ascii=False)
                quota_save()
                log('  · cash %d/%d' % (n, len(todo)))
    json.dump(out, open(p, 'w', encoding='utf-8'), ensure_ascii=False)
    quota_save()
    ok = sum(1 for v in out.values() if isinstance(v, dict) and v.get('cfo') is not None)
    log('kr-cash: %d사 저장 (CFO 확인 %d) · 오늘 호출 %d/%d' % (len(out), ok, QUOTA['used'], QUOTA['limit']))


# ------------------------------------------------------------------ filings
KEEP_RE = re.compile(r'사업보고서|반기보고서|분기보고서|단일판매|공급계약|수주|신규시설투자|'
                     r'자기주식|자사주|유상증자|무상증자|전환사채|신주인수권|교환사채|'
                     r'합병|분할|영업양수|영업양도|타법인주식|주요사항|잠정|공정공시|실적|'
                     r'최대주주|소송|상장폐지|불성실|감사의견|증권신고서|투자설명서|'
                     r'풍문|조회공시|해명|배당|주주총회|임원|대표이사|본점|상호변경|'
                     r'사업보고서|지배구조|의결권|공개매수|주식매수선택권')
MAX_ITEMS = 14


def step_filings(months=18, max_pages=1, workers=6):
    key = dart_key()
    cmap = load_corp_map() or step_map()
    m = cmap['map']
    kr = json.load(open(os.path.join(DATA, 'companies-kr.json'), encoding='utf-8'))
    codes = [c for c in kr.keys() if c in m]
    bgn = (TODAY - dt.timedelta(days=months * 31)).strftime('%Y%m%d')
    end = TODAY.strftime('%Y%m%d')
    buckets = {}
    for code in codes:
        buckets.setdefault(srs_bucket(code), {})
    # 기존 샤드 로드(재실행 시 이어서)
    for b in list(buckets.keys()):
        p = os.path.join(OUT, 'kr-filings', b + '.json')
        if os.path.exists(p):
            try:
                buckets[b] = json.load(open(p, encoding='utf-8')).get('c') or {}
            except Exception:
                buckets[b] = {}
    todo = [c for c in codes if c not in buckets.get(srs_bucket(c), {})]
    log('filings: 남은 %d종목 (전체 %d)' % (len(todo), len(codes)))
    lock = threading.Lock()
    state = {'done': 0, 'stop': False}

    def work(code):
        if state['stop']:
            return code, None
        with lock:
            if QUOTA['used'] >= QUOTA['limit']:
                state['stop'] = True
                return code, None
        corp = m[code]['corp_code']
        items = []
        annual = None
        page = 1
        while page <= max_pages:
            d = api_json('list.json', {'crtfc_key': key, 'corp_code': corp, 'bgn_de': bgn, 'end_de': end,
                                       'page_no': str(page), 'page_count': '100'},
                         cache_name='list-%s-%s-%s-%s' % (corp, bgn, end, page))
            st = status_of(d)
            rows = (d or {}).get('list') or []
            if st == '013':
                break
            if st not in (None, '000'):
                if st in ('020', '021'):
                    time.sleep(1.5)
                break
            for r in rows:
                nm = re.sub(r'\s+', ' ', str(r.get('report_nm') or '')).strip()
                rcp = str(r.get('rcept_no') or '')
                date = str(r.get('rcept_dt') or '')
                if not rcp or not date:
                    continue
                rm = str(r.get('rm') or '')
                if '사업보고서' in nm and annual is None and rcp[:4] >= '2026':
                    annual = {'rcept_no': rcp, 'date': date, 'name': nm}
                if KEEP_RE.search(nm):
                    items.append({'d': '%s-%s-%s' % (date[:4], date[4:6], date[6:8]), 't': nm,
                                  'r': rcp, 'k': kind_of(nm), 'rm': rm})
            total_page = int((d or {}).get('total_page') or 1)
            if page >= total_page:
                break
            page += 1
        seen = set()
        uniq = []
        for it in sorted(items, key=lambda x: x['d'], reverse=True):
            if it['r'] in seen:
                continue
            seen.add(it['r'])
            uniq.append(it)
        if annual is None:
            for it in uniq:
                if it['k'] == '정기보고서' and '사업보고서' in it['t']:
                    annual = {'rcept_no': it['r'], 'date': it['d'], 'name': it['t']}
                    break
        return code, {'n': kr[code]['name'], 'items': uniq[:MAX_ITEMS],
                      'total': len(uniq), 'annual': annual, 'u': VIEWER}

    collected = {}
    with cf.ThreadPoolExecutor(max_workers=workers) as ex:
        for code, rec in ex.map(work, todo):
            if rec:
                collected.setdefault(srs_bucket(code), {})[code] = rec
            state['done'] += 1
            if state['done'] % 200 == 0:
                for b, comp in collected.items():
                    buckets.setdefault(b, {}).update(comp)
                collected = {}
                flush_filings(buckets)
                quota_save()
                log('  · filings %d/%d (오늘 호출 %d)' % (state['done'], len(todo), QUOTA['used']))
    for b, comp in collected.items():
        buckets.setdefault(b, {}).update(comp)
    flush_filings(buckets)
    quota_save()
    n = sum(len(v) for v in buckets.values())
    log('kr-filings: %d종목 저장 · 오늘 호출 %d/%d' % (n, QUOTA['used'], QUOTA['limit']))
    write_filings_meta(buckets)


def kind_of(nm):
    if '단일판매' in nm or '공급계약' in nm or '수주' in nm:
        return '수주'
    if '사업보고서' in nm or '분기보고서' in nm or '반기보고서' in nm:
        return '정기보고서'
    if '증자' in nm or '사채' in nm or '증권신고서' in nm or '투자설명서' in nm:
        return '자금조달'
    if '자기주식' in nm or '자사주' in nm or '배당' in nm:
        return '주주환원'
    if '합병' in nm or '분할' in nm or '영업양수' in nm or '타법인' in nm:
        return 'M&A·구조조정'
    if '잠정' in nm or '실적' in nm or '공정공시' in nm:
        return '실적'
    if '소송' in nm or '상장폐지' in nm or '불성실' in nm or '감사의견' in nm or '풍문' in nm:
        return '리스크'
    return '기타'


def flush_filings(buckets):
    for b, comp in buckets.items():
        p = os.path.join(OUT, 'kr-filings', b + '.json')
        json.dump({'m': {'generatedAt': dt.datetime.now().strftime('%Y-%m-%dT%H:%M'), 'source': 'OpenDART list.json',
                         'viewer': VIEWER, 'bucket': b}, 'c': comp},
                  open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


def write_filings_meta(buckets):
    tot = sum(len(v) for v in buckets.values())
    items = sum(len(c.get('items') or []) for v in buckets.values() for c in v.values())
    by_kind = {}
    for v in buckets.values():
        for c in v.values():
            for it in c.get('items') or []:
                by_kind[it['k']] = by_kind.get(it['k'], 0) + 1
    json.dump({'generatedAt': dt.datetime.now().strftime('%Y-%m-%dT%H:%M'), 'companies': tot, 'items': items,
               'byKind': by_kind, 'source': 'OpenDART list.json(최근 18개월)'},
              open(os.path.join(OUT, 'filings-meta.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


def srs_bucket(key):
    k = str(key or '').upper()
    s = sum(ord(ch) for ch in k)
    return ('0' + str(s % 64))[-2:]


# ------------------------------------------------------------------ document
def clean_text(s):
    s = re.sub(r'<[^>]+>', ' ', s)
    s = html.unescape(s)
    s = s.replace('\u00a0', ' ').replace('\u3000', ' ')
    s = re.sub(r'\s+', ' ', s)
    return s.strip()


def num_cell(s):
    s = clean_text(s)
    if not s:
        return None
    neg = s.startswith(('△', '▲', '(')) or re.match(r'^-\s*\d', s)
    body = re.sub(r'[△▲(),%\s]', '', s).replace('—', '')
    m = re.search(r'-?\d+(?:\.\d+)?', body.replace('-', '') if neg else body)
    if not m:
        return None
    v = float(m.group(0))
    return -v if neg else v


def grid_rows(body):
    """ROWSPAN·COLSPAN을 반영해 표를 격자로 펼친다(병합 헤더 대응)."""
    grid = {}
    r = 0
    for tr in re.findall(r'<TR\b.*?</TR>', body, re.S):
        c = 0
        for attrs, txt in re.findall(r'<T[HD]\b([^>]*)>(.*?)</T[HD]>', tr, re.S):
            while (r, c) in grid:
                c += 1
            mc = re.search(r'COLSPAN\s*=\s*"?(\d+)', attrs, re.I)
            mr = re.search(r'ROWSPAN\s*=\s*"?(\d+)', attrs, re.I)
            cs = max(1, int(mc.group(1))) if mc else 1
            rs = max(1, int(mr.group(1))) if mr else 1
            t = clean_text(txt)
            for dr in range(rs):
                for dc in range(cs):
                    grid[(r + dr, c + dc)] = t
            c += cs
        r += 1
    if not grid:
        return []
    rows = []
    maxc = max(c for (_, c) in grid)
    for rr in range(r):
        row = [grid.get((rr, cc), '') for cc in range(maxc + 1)]
        while row and row[-1] == '':
            row.pop()
        if row:
            rows.append(row)
    return rows


def merge_header(rows, i):
    """2단 헤더(상위 항목 + 매출액/비율)를 한 줄로 합친다. 데이터 시작 행도 돌려준다."""
    if i + 1 >= len(rows):
        return rows[i], i + 1
    a, b = rows[i], rows[i + 1]
    if not any(re.search(r'매출|비율|비중|금액|수량|제\s*\d+\s*기|20\d\d', x) for x in b):
        return a, i + 1
    if any(re.fullmatch(r'[\d,.△▲()\-%]+', x.strip()) for x in b if x.strip()):
        return a, i + 1
    n = max(len(a), len(b))
    merged = [((a[j] if j < len(a) else '') + ' ' + (b[j] if j < len(b) else '')).strip() for j in range(n)]
    return merged, i + 2


def parse_tables(xml):
    """문서 XML → 표 목록. DART 표는 중첩되므로 스택으로 범위를 잡고,
    바깥 표는 안쪽 표 내용을 지운 뒤 행을 읽는다."""
    titles = [(m.start(), clean_text(m.group(1))) for m in re.finditer(r'<TITLE[^>]*>(.*?)</TITLE>', xml, re.S)]
    toks = [(m.start(), '<') for m in re.finditer(r'<TABLE(?=[\s>/])', xml)]
    toks += [(m.start(), '>') for m in re.finditer(r'</TABLE\s*>', xml)]
    toks.sort()
    stack = []
    ranges = []
    for pos, kind in toks:
        if kind == '<':
            stack.append(pos)
        elif stack:
            st = stack.pop()
            if not stack:  # 가장 바깥 표만 대상으로 삼는다(중첩 표는 바깥에 포함됨)
                ranges.append((st, pos))
    out = []
    for st, en in ranges:
        body = xml[st:en]
        # 안쪽 표 제거 → 바깥 표 고유 행만 남긴다
        prev = None
        while prev != body:
            prev = body
            body = re.sub(r'<TABLE(?=[\s>/])(?:(?!<TABLE(?=[\s>/])).)*?</TABLE\s*>', ' ', body, flags=re.S)
        title = ''
        for pos, t in titles:
            if pos < st:
                title = t
            else:
                break
        ctx = clean_text(xml[max(0, st - 600):st])[-160:]
        unit = ''
        mu = re.search(r'단위\s*[:：]?\s*\(?\s*([^)<]{0,40})', body)
        if mu:
            unit = clean_text(mu.group(1))
        rows = grid_rows(body)
        if rows:
            out.append({'title': title, 'ctx': ctx, 'unit': unit, 'rows': rows[:60]})
    return out


def header_idx(header, pats):
    """pats 순서가 곧 우선순위: 앞 패턴에 먼저 맞는 열을 쓴다."""
    for p in pats:
        for i, h in enumerate(header):
            hh = re.sub(r'\s+', '', h)
            if re.search(p, hh):
                return i
    return -1


NAME_PATS = [r'^부문$', r'^사업부문$', r'사업부문', r'^품목$', r'품목', r'주요제품', r'^제품', r'매출유형',
             r'^구분$', r'구분', r'^사업$', r'^서비스', r'^상품', r'^제품명', r'^품명$']
REV_PATS = [r'^매출액$', r'^매출$', r'매출액', r'^금액$', r'금액', r'^수익$']
SHARE_PATS = [r'^비중', r'비중', r'비율', r'^%$', r'점유']
USE_PATS = [r'용도', r'^내용$', r'^비고$']
YEAR_PATS = [r'(20\d\d)\s*년', r'제\s*\d+\s*기']


def cell_rev_share(s):
    """'97,146,675(100%)' 처럼 금액과 비율이 한 셀에 붙은 경우를 나눈다."""
    s = clean_text(s)
    m = re.match(r'^([△▲()\-\d,.]+)\s*\(\s*([\d.]+)\s*%?\s*\)$', s)
    if m:
        return num_cell(m.group(1)), (float(m.group(2)) if m.group(2) else None)
    return num_cell(s), None


def extract_products(tables):
    """'주요 제품 및 서비스' 매출구성·매출실적 표 → [{n, share, revenue, use}]"""
    GOOD_TITLE = re.compile(r'주요\s*제품|제품\s*및\s*서비스|매출\s*및\s*수주|매출\s*실적|매출\s*구성')
    GOOD_CTX = re.compile(r'주요\s*제품|매출\s*실적')
    BAD = re.compile(r'재무|손익|포괄손익|현금흐름|주석|생산\s*및\s*설비|설비의\s*현황|'
                     r'재고자산|원재료\s*및|연구개발|주요\s*계약|위험관리|종속기업|관계기업|'
                     r'요약\s*재무|배당|주주')
    best = None
    for t in tables:
        blob = t['title'] + ' ' + t['ctx']
        if BAD.search(t['title']):
            continue
        if not (GOOD_TITLE.search(t['title']) or GOOD_CTX.search(t['ctx'][-120:])):
            continue
        rows = t['rows']
        if len(rows) < 2:
            continue
        flat = ' '.join(' '.join(r) for r in rows)
        # 수주·계약 표는 품목 구성이 아니라 수주잔고 표다 (extract_orders 담당)
        if re.search(r'수주\s*(총액|잔고|금액)|기납품액|발주처', flat):
            continue
        hdr_i = None
        cols = {}
        for i in range(min(4, len(rows))):
            hdr, data_i = merge_header(rows, i)
            ci_name = header_idx(hdr, NAME_PATS)
            ci_rev = header_idx(hdr, REV_PATS)
            ci_share = header_idx(hdr, SHARE_PATS)
            ci_combo = -1
            for j, h in enumerate(hdr):
                hh = re.sub(r'\s+', '', h)
                if re.search(r'매출|금액', hh) and re.search(r'비율|비중|%', hh):
                    ci_combo = j
                    break
            ci_year = -1
            if ci_name >= 0 and (GOOD_TITLE.search(t['title']) or
                                re.search(r'매출\s*실적|부문별', blob)) \
                    and not re.search(r'재무|재고', t['title']):
                best_year = -1
                for j, h in enumerate(hdr):
                    m = re.search(r'(20\d\d)\s*년', h)
                    y = int(m.group(1)) if m else (2099 if re.search(r'제\s*\d+\s*기', h) else -1)
                    if y > best_year:
                        best_year, ci_year = y, j
            if ci_name >= 0 and (ci_combo >= 0 or ci_rev >= 0 or ci_share >= 0 or ci_year >= 0):
                hdr_i = data_i - 1   # 데이터는 merged 헤더 다음 행부터
                cols = {'name': ci_name, 'rev': ci_rev, 'share': ci_share, 'combo': ci_combo,
                        'year': ci_year, 'use': header_idx(hdr, USE_PATS)}
                break
        if hdr_i is None:
            continue
        # 이름 옆에 '매출액/영업이익/총자산' 같은 행 구분 열이 있으면 그 열을 기억한다
        ci_type = -1
        probe = rows[hdr_i + 1:]
        for j in range(len(rows[hdr_i]) if hdr_i < len(rows) else 0):
            if j == cols['name']:
                continue
            vals = [r[j] for r in probe if j < len(r)]
            if sum(1 for v in vals if re.fullmatch(r'매출액|매출|영업이익|당기순이익|총자산|자산총계|부채총계', v.strip())) >= 2:
                ci_type = j
                break
        items = []
        for r in rows[hdr_i + 1:]:
            ci = cols['name']
            if ci >= len(r):
                continue
            nm = r[ci].strip()
            if not nm or re.search(r'합\s*계|총\s*계|^계$|소\s*계', nm):
                continue
            if len(nm) > 60 or re.fullmatch(r'[\d,.%△▲()-]+', nm):
                continue
            share = rev = None
            if cols['combo'] >= 0 and cols['combo'] < len(r):
                rev, share = cell_rev_share(r[cols['combo']])
            if rev is None and 0 <= cols['rev'] < len(r) and cols['rev'] != ci:
                rev, _ = cell_rev_share(r[cols['rev']])
            if share is None and 0 <= cols['share'] < len(r) and cols['share'] != ci:
                share = num_cell(r[cols['share']])
            if rev is None and 0 <= cols['year'] < len(r) and cols['year'] != ci:
                rev, _ = cell_rev_share(r[cols['year']])
            if share is None:
                for cell in r:
                    ms = re.search(r'\(\s*([\d.]+)\s*%\)', cell)
                    if ms:
                        share = float(ms.group(1))
                        break
            if share is None and rev is None:
                continue
            item = {'n': nm, 'share': share, 'revenue': rev}
            if ci_type >= 0 and ci_type < len(r):
                item['t'] = r[ci_type].strip()
            if 0 <= cols['use'] < len(r) and cols['use'] != ci:
                u = r[cols['use']].strip()
                if u and len(u) <= 40 and u not in ('-', '—'):
                    item['use'] = u
            items.append(item)
        if not items:
            continue
        # 같은 이름이 여러 줄(매출액·비율·수량)로 나뉜 표는 금액이 가장 큰 줄만 남긴다
        if any(it.get('t', '').startswith('매출') for it in items):
            items = [it for it in items if it.get('t', '').startswith('매출')]
        dedup = {}
        for it in items:
            k = it['n']
            if k not in dedup or abs(it.get('revenue') or 0) > abs(dedup[k].get('revenue') or 0):
                dedup[k] = it
        items = list(dedup.values())
        score = len(items) * 2 + (30 if re.search(r'주요\s*제품', t['title']) else 0) + \
            (5 if any(x.get('share') is not None for x in items) else 0) + \
            (-6 if re.search(r'재무|재고', t['title']) else 0)
        if os.environ.get('DART_DEBUG'):
            log('   cand %-40s items=%d score=%d %s' % (t['title'][:40], len(items), score,
                                                        [i['n'] for i in items[:3]]))
        if best is None or score > best[0]:
            unit_guess = t['unit']
            if not re.search(r'억원|백만원|천원|단위', unit_guess or ''):
                mu = re.search(r'단위\s*[:：]?\s*\(?\s*([^)<]{0,30})', t['ctx'] or '')
                if mu:
                    unit_guess = clean_text(mu.group(1))
            best = (score, {'items': items[:12], 'header': rows[hdr_i], 'unit': unit_guess,
                            'title': t['title'], 'ctx': t['ctx']})
    return best[1] if best else None


def dedup_tokens(h):
    return [re.sub(r'^(\S+)\s+\1$', r'\1', str(x)) for x in h]


def extract_orders(tables):
    """수주상황 표 → 원문 셀 그대로(수주총액·기납품액·수주잔고)."""
    hits = []
    for t in tables:
        rows = t['rows']
        flat = ' '.join(' '.join(r) for r in rows)
        if not re.search(r'수주\s*(총액|잔고|금액)|기납품액|발주처', flat):
            continue
        hdr_i = None
        for i, r in enumerate(rows[:4]):
            if re.search(r'수주|발주처|납품|계약', ' '.join(r)):
                hdr_i = i
                break
        if hdr_i is None:
            hdr_i = 0
        hdr, data_i = merge_header(rows, hdr_i)
        body = []
        for r in rows[data_i:]:
            if not any(x.strip() for x in r):
                continue
            body.append(r[:9])
            if len(body) >= 12:
                break
        hits.append({'title': t['title'], 'ctx': t['ctx'], 'unit': t['unit'], 'header': dedup_tokens(hdr)[:9], 'rows': body})
    return hits[:2] if hits else None


def extract_rd(tables):
    for t in tables:
        flat = ' '.join(' '.join(r) for r in t['rows'])
        if '연구개발비' in flat and ('매출액' in flat or '매출' in flat):
            return {'title': t['title'], 'unit': t['unit'], 'rows': t['rows'][:8]}
    return None


def extract_util(tables):
    for t in tables:
        flat = ' '.join(' '.join(r) for r in t['rows'])
        if '가동률' in flat and len(t['rows']) >= 2:
            return {'title': t['title'], 'unit': t['unit'], 'rows': t['rows'][:8]}
    return None


def norm_units(items, unit):
    """표 단위를 억원으로 맞춘다(원문 값은 유지, 배율만 표기)."""
    u = re.sub(r'\s', '', unit or '')
    div, out = 1.0, '억원'
    if '백만원' in u:
        div, out = 100.0, '억원'
    elif '천원' in u:
        div, out = 10000.0, '억원'
    elif u.startswith('원') or '단위:원' in u:
        div, out = 1e8, '억원'
    elif '억원' in u:
        div, out = 1.0, '억원'
    fixed = []
    for it in items:
        d = {'n': it['n']}
        if it.get('share') is not None:
            d['share'] = it['share']
        if it.get('revenue') is not None and div != 1.0:
            d['revenue'] = round(it['revenue'] / div, 1)
        elif it.get('revenue') is not None:
            d['revenue'] = it['revenue']
        if it.get('use'):
            d['use'] = it['use']
        fixed.append(d)
    return fixed, out


def annual_rcept(key, corp, fin_rec):
    """사업보고서 접수번호 — 주요계정 응답에 없으면 공시목록에서 찾는다."""
    rcp = (fin_rec or {}).get('annualRceptNo')
    if rcp:
        return rcp
    d = api_json('list.json', {'crtfc_key': key, 'corp_code': corp, 'bgn_de': '20250101',
                               'end_de': TODAY.strftime('%Y%m%d'), 'pblntf_ty': 'A',
                               'page_no': '1', 'page_count': '100'},
                 cache_name='listA-%s' % corp)
    rows = (d or {}).get('list') or []
    best = None
    for r in rows:
        nm = re.sub(r'\s+', '', str(r.get('report_nm') or ''))
        if '사업보고서' in nm:
            best = str(r.get('rcept_no'))
            break
    return best or ''


def parse_doc_cached(rcp, raw):
    """접수번호 단위로 파싱 결과를 캐시한다(우선주·중복 요청 대비)."""
    cp = os.path.join(CACHE, 'parsed', 'v5', rcp + '.json')
    if os.path.exists(cp):
        try:
            return json.load(open(cp, encoding='utf-8'))
        except Exception:
            pass
    os.makedirs(os.path.dirname(cp), exist_ok=True)
    z = zipfile.ZipFile(io.BytesIO(raw))
    main = [x for x in z.namelist() if re.fullmatch(re.escape(rcp) + r'\.xml', x)]
    if not main:
        main = [x for x in z.namelist() if x.lower().endswith('.xml')]
    xml = z.read(main[0]).decode('utf-8', 'ignore')
    tables = parse_tables(xml)
    mt = re.search(r'<DOCUMENT-NAME[^>]*>(.*?)</DOCUMENT-NAME>', xml)
    out = {'docName': clean_text(mt.group(1)) if mt else '', 'tables': len(tables),
           'productMix': extract_products(tables), 'orders': extract_orders(tables),
           'rd': extract_rd(tables), 'util': extract_util(tables)}
    json.dump(out, open(cp, 'w', encoding='utf-8'), ensure_ascii=False)
    return out


def step_docs(limit=500):
    key = dart_key()
    cmap = load_corp_map() or step_map()
    m = cmap['map']
    kr = json.load(open(os.path.join(DATA, 'companies-kr.json'), encoding='utf-8'))
    p = os.path.join(OUT, 'kr-docs.json')
    docs = json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}
    targets = priority_codes(kr)
    if limit:
        targets = targets[:limit]
    finp = os.path.join(OUT, 'kr-fin.json')
    fin = json.load(open(finp, encoding='utf-8')) if os.path.exists(finp) else {}
    log('docs: 대상 %d종목' % len(targets))
    n = 0
    for code in targets:
        if code in docs and not docs[code].get('retry'):
            continue
        corp = (m.get(code) or {}).get('corp_code')
        if not corp:
            continue
        rcp = annual_rcept(key, corp, fin.get(corp) or {})
        if not rcp:
            docs[code] = {'missing': 'no-annual-report', 'name': kr[code]['name']}
            continue
        if not quota_ok():
            log('docs: 한도 도달 — %d종목 저장' % len(docs))
            break
        raw = fetch('%s/document.xml?crtfc_key=%s&rcept_no=%s' % (API, key, rcp),
                    cache_name='doc-%s' % rcp, binary=True, timeout=120)
        if not raw or raw[:2] != b'PK':
            docs[code] = {'missing': 'document-fetch-fail', 'rcept_no': rcp, 'name': kr[code]['name']}
            continue
        try:
            parsed = parse_doc_cached(rcp, raw)
        except Exception as e:
            docs[code] = {'missing': 'parse-error: %s' % e, 'rcept_no': rcp, 'name': kr[code]['name']}
            continue
        prod, orders, rd, util = parsed['productMix'], parsed['orders'], parsed['rd'], parsed['util']
        rec = {'name': kr[code]['name'], 'rcept_no': rcp, 'docName': parsed.get('docName') or '',
               'url': VIEWER + rcp, 'tables': parsed.get('tables') or 0,
               'fetchedAt': dt.datetime.now().strftime('%Y-%m-%d')}
        if prod:
            items, unit = norm_units(prod['items'], prod.get('unit') or '')
            rec['productMix'] = items
            rec['productUnit'] = unit
            rec['productTitle'] = prod.get('title') or ''
        if orders:
            rec['orders'] = orders
        if rd:
            rec['rd'] = rd
        if util:
            rec['util'] = util
        if not prod and not orders:
            rec['missing'] = 'tables-not-found'
        docs[code] = rec
        n += 1
        if n % 25 == 0:
            json.dump(docs, open(p, 'w', encoding='utf-8'), ensure_ascii=False)
            log('  · docs %d/%d (%s %s)' % (len(docs), len(targets), code, kr[code]['name']))
        time.sleep(0.1)
    json.dump(docs, open(p, 'w', encoding='utf-8'), ensure_ascii=False)
    quota_save()
    ok = sum(1 for v in docs.values() if v.get('productMix') or v.get('orders'))
    log('kr-docs: %d종목 저장 (매출구성/수주 추출 %d) · 오늘 호출 %d/%d'
        % (len(docs), ok, QUOTA['used'], QUOTA['limit']))


# --------------------------------------------------------------- 우선순위
def cap_eok(s):
    """'9,598억' / '1조 2,345억' → 억원 숫자."""
    s = str(s or '')
    jo = re.search(r'([\d,.]+)\s*조', s)
    eok = re.search(r'([\d,]+)\s*억', s)
    v = 0.0
    if jo:
        v += float(jo.group(1).replace(',', '')) * 10000
    if eok:
        v += float(eok.group(1).replace(',', ''))
    return v


def priority_codes(kr):
    """시총 상위 + 품목/재무 결손 + 수주·제조 업종을 앞세운 문서 추출 순서."""
    prod = {}
    pp = os.path.join(DATA, 'companies-products.json')
    if os.path.exists(pp):
        prod = (json.load(open(pp, encoding='utf-8')).get('companies') or {})
    rows = []
    for code, e in kr.items():
        cap = cap_eok(e.get('marketCap'))
        fin_ok = bool((e.get('fin') or {}).get('revenue') and any(v is not None for v in (e.get('fin') or {}).get('revenue') or []))
        has_prod = bool((prod.get(code) or {}).get('products'))
        ind = str(e.get('industryCode') or '')
        # 수주·제조 비중이 큰 업종(건설·기계·전기전자·조선·방산·화학·철강)
        heavy = ind[:2] in ('28', '29', '30', '31', '24', '25', '26', '20', '21', '22', '23', '33', '41', '42')
        score = cap / 100.0
        if not fin_ok:
            score += 4000
        if not has_prod:
            score += 600
        if heavy:
            score += 200
        rows.append((score, code))
    rows.sort(reverse=True)
    return [c for _, c in rows]


# --------------------------------------------------------- intel 병합
KIND_CAT = {'수주': '수주', '실적': '실적', '정기보고서': '실적', '자금조달': 'M&A',
            '주주환원': '밸류에이션·수급', 'M&A·구조조정': 'M&A', '리스크': '규제·리스크', '기타': '기타'}


def step_intel(max_items=8):
    """DART 공시 목록을 data/intel/kr 샤드의 '공시' 항목으로 병합한다.
    기존 KOSCOM 공시(접수번호 없음)는 DART 원문이 있는 종목에서 대체한다."""
    intel_dir = os.path.join(DATA, 'intel', 'kr')
    if not os.path.isdir(intel_dir):
        log('intel: data/intel/kr 없음 — 건너뜀')
        return
    filings = {}
    for fn in os.listdir(os.path.join(OUT, 'kr-filings')):
        if not fn.endswith('.json'):
            continue
        d = json.load(open(os.path.join(OUT, 'kr-filings', fn), encoding='utf-8'))
        for code, rec in (d.get('c') or {}).items():
            filings[code] = rec
    n_add = n_drop = 0
    for fn in sorted(os.listdir(intel_dir)):
        if not fn.endswith('.json'):
            continue
        path = os.path.join(intel_dir, fn)
        doc = json.load(open(path, encoding='utf-8'))
        comp = doc.get('c') or {}
        changed = False
        for code, rec in comp.items():
            fr = filings.get(code)
            if not fr:
                continue
            items = list(rec.get('items') or [])
            dart_items_key = {(i.get('t'), i.get('d')) for i in items if i.get('s') == 'DART 전자공시'}
            # 중복 KOSCOM 공시 제거 (같은 제목·날짜의 DART 원문이 있거나, DART 목록에 항목이 있을 때)
            keep = []
            for it in items:
                if it.get('s') == '네이버금융 공시' and fr.get('items'):
                    n_drop += 1
                    continue
                keep.append(it)
            items = keep
            for it in (fr.get('items') or []):
                if (it['t'], it['d']) in dart_items_key:
                    continue
                items.append({'y': '공시', 'c': KIND_CAT.get(it.get('k'), '기타'), 'd': it['d'],
                              's': 'DART 전자공시', 't': re.sub(r'(\s*(…|\.\.\.))\s*$', '', it['t']).strip(),
                              'u': VIEWER + it['r'], 'r': it['r']})
                n_add += 1
            items.sort(key=lambda x: str(x.get('d') or ''), reverse=True)
            # 뉴스는 남기고 공시는 최신 몇 건만
            out, ccount = [], 0
            for it in items:
                if it.get('y') == '공시':
                    if ccount >= 4:
                        continue
                    ccount += 1
                out.append(it)
            rec['items'] = out[:max_items + 4]
            ty = {}
            ct = {}
            srcs = []
            for it in rec['items']:
                ty[it.get('y')] = ty.get(it.get('y'), 0) + 1
                ct[it.get('c')] = ct.get(it.get('c'), 0) + 1
                if it.get('s') and it['s'] not in srcs:
                    srcs.append(it['s'])
            dates = [str(it.get('d')) for it in rec['items'] if it.get('d')]
            rec['a'] = {'n': len(rec['items']), 'ty': ty, 'ct': ct, 'src': srcs,
                        'latest': max(dates) if dates else '', 'oldest': min(dates) if dates else ''}
            changed = True
        if changed:
            doc['m'] = doc.get('m') or {}
            doc['m']['dartMergedAt'] = dt.datetime.now().strftime('%Y-%m-%dT%H:%M')
            json.dump(doc, open(path, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    log('intel: DART 공시 %d건 반영, KOSCOM 중복 공시 %d건 대체' % (n_add, n_drop))


# ------------------------------------------------------------------ verify
def step_verify():
    cmap = load_corp_map() or {}
    m = (cmap or {}).get('map') or {}
    finp = os.path.join(OUT, 'kr-fin.json')
    fin = json.load(open(finp, encoding='utf-8')) if os.path.exists(finp) else {}
    cashp = os.path.join(OUT, 'kr-cash.json')
    cash = json.load(open(cashp, encoding='utf-8')) if os.path.exists(cashp) else {}
    docsp = os.path.join(OUT, 'kr-docs.json')
    docs = json.load(open(docsp, encoding='utf-8')) if os.path.exists(docsp) else {}
    kr = json.load(open(os.path.join(DATA, 'companies-kr.json'), encoding='utf-8'))

    def cmp(a, b):
        if a is None or b is None:
            return None
        if abs(a - b) <= 1.0:
            return True
        denom = max(abs(a), abs(b), 1.0)
        return abs(a - b) / denom <= 0.01

    checks = {}
    stat = {'both': 0, 'match': 0, 'diff': 0, 'dartOnly': 0, 'naverOnly': 0, 'none': 0}
    field_stat = {'revenue': [0, 0, 0], 'op': [0, 0, 0], 'net': [0, 0, 0], 'assets': [0, 0, 0], 'equity': [0, 0, 0]}
    diffs = []
    for code, e in kr.items():
        corp = (m.get(code) or {}).get('corp_code')
        d = fin.get(corp) if corp else None
        f = e.get('fin') or {}
        cols = f.get('cols') or []
        idx = {str(c)[:4]: i for i, c in enumerate(cols)}
        dcmp = {}
        any_compared = False
        any_match = False
        any_diff = False
        for year in ('2023', '2024', '2025'):
            dy = ((d or {}).get('years') or {}).get(year) or {}
            if not dy:
                continue
            i = idx.get(year)
            if i is None:
                continue
            for key in ('revenue', 'op', 'net'):
                dv = dy.get(key)
                nv = None
                arr = f.get(key) or []
                if i < len(arr):
                    nv = arr[i]
                r = cmp(dv, nv)
                if r is None:
                    continue
                any_compared = True
                field_stat[key][0] += 1
                if r:
                    field_stat[key][1] += 1
                    any_match = True
                else:
                    field_stat[key][2] += 1
                    any_diff = True
                    diffs.append({'code': code, 'name': e.get('name'), 'year': year, 'field': key,
                                  'dart': dv, 'naver': nv, 'rcept_no': dy.get('rcept_no', '')})
        if any_diff:
            status = 'diff'
        elif any_match:
            status = 'match'
        elif d and ((d.get('years') or {}).get('2025', {}).get('revenue') is not None):
            status = 'dartOnly'
        elif f.get('cols'):
            status = 'naverOnly'
        else:
            status = 'none'
        stat['both' if (any_compared) else status] = stat.get('both' if any_compared else status, 0) + 1
        checks[code] = {'corp_code': corp, 'status': status,
                        'fsDiv': (d or {}).get('fsDiv'),
                        'annualRceptNo': (d or {}).get('annualRceptNo'),
                        'annualUrl': (VIEWER + (d or {}).get('annualRceptNo', '')) if (d or {}).get('annualRceptNo') else '',
                        'latest': (d or {}).get('latest'),
                        'cash': cash.get(corp),
                        'products': len((docs.get(code) or {}).get('productMix') or []),
                        'orders': len((docs.get(code) or {}).get('orders') or [])}
    for k, v in field_stat.items():
        if v[0]:
            log('  %-8s 비교 %d · 일치 %d · 불일치 %d' % (k, v[0], v[1], v[2]))
    n_match = sum(1 for v in checks.values() if v['status'] == 'match')
    n_diff = sum(1 for v in checks.values() if v['status'] == 'diff')
    log('verify: 2경로 일치 %d · 불일치 %d · DART만 %d · 네이버만 %d · 없음 %d'
        % (n_match, n_diff, sum(1 for v in checks.values() if v['status'] == 'dartOnly'),
           sum(1 for v in checks.values() if v['status'] == 'naverOnly'),
           sum(1 for v in checks.values() if v['status'] == 'none')))
    report = {
        'generatedAt': dt.datetime.now().strftime('%Y-%m-%dT%H:%M'),
        'corpMap': len(m),
        'dartFin': len(fin),
        'compared': stat['both'],
        'match': n_match, 'diff': n_diff,
        'dartOnly': sum(1 for v in checks.values() if v['status'] == 'dartOnly'),
        'naverOnly': sum(1 for v in checks.values() if v['status'] == 'naverOnly'),
        'none': sum(1 for v in checks.values() if v['status'] == 'none'),
        'fields': {k: {'compared': v[0], 'match': v[1], 'diff': v[2]} for k, v in field_stat.items()},
        'docs': {'companies': len(docs),
                 'withProductMix': sum(1 for v in docs.values() if v.get('productMix')),
                 'withOrders': sum(1 for v in docs.values() if v.get('orders')),
                 'withRd': sum(1 for v in docs.values() if v.get('rd')),
                 'withUtil': sum(1 for v in docs.values() if v.get('util'))},
        'cash': {'companies': len(cash), 'withCfo': sum(1 for v in cash.values() if isinstance(v, dict) and v.get('cfo') is not None)},
        'quota': {'date': QUOTA.get('date'), 'used': QUOTA.get('used'), 'limit': QUOTA.get('limit')},
        'diffSample': diffs[:40],
        'diffCount': len(diffs),
        'checks': checks,
    }
    json.dump(report, open(os.path.join(OUT, 'verify.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    log('verify.json 저장')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--step', default='all',
                    choices=['map', 'fin', 'cash', 'filings', 'docs', 'intel', 'verify', 'all'])
    ap.add_argument('--docs-limit', type=int, default=500)
    ap.add_argument('--cash-limit', type=int, default=800)
    ap.add_argument('--max-calls', type=int, default=LIMIT_DEFAULT)
    args = ap.parse_args()
    if args.max_calls:
        QUOTA['limit'] = args.max_calls
    steps = ['map', 'fin', 'cash', 'filings', 'docs', 'intel', 'verify'] if args.step == 'all' else [args.step]
    for s in steps:
        log('== %s ==' % s)
        if s == 'map':
            step_map()
        elif s == 'fin':
            step_fin()
        elif s == 'cash':
            step_cash(args.cash_limit)
        elif s == 'filings':
            step_filings()
        elif s == 'docs':
            step_docs(args.docs_limit)
        elif s == 'intel':
            step_intel()
        elif s == 'verify':
            step_verify()
        quota_save()
    log('오늘 호출 %d/%d (잔여 %d)' % (QUOTA['used'], QUOTA['limit'], max(0, QUOTA['limit'] - QUOTA['used'])))
