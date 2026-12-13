#!/usr/bin/env python3
"""전 종목 증권사 리포트·애널리스트 컨센서스 실측 수집기.

원칙
  - 실제 응답이 온 리포트·컨센서스만 저장한다. 유료 원문·비공개 리포트를 만들지 않는다.
  - 리포트 제목·증권사·작성일·원문(PDF) 링크는 응답 그대로. 목표주가·투자의견은
    리포트 요약문(미리보기·본문 앞부분)에서 명시적으로 확인된 값만 파싱하고,
    파싱하지 못한 리포트는 그 값을 비워 둔다(=미확인).
  - 401·403·페이월로 막힌 소스는 우회하지 않고 meta.blocked 에 기록한다.
  - 커버리지가 없는 종목은 cov=0 / e=1 로 저장해 앱이 "증권사 리포트 미커버(0건)"로 표기한다.

소스
  국내 : 네이버금융 모바일 리서치 목록   m.stock.naver.com/api/research/stock/{code}
         네이버금융 리서치 상세(요약·PDF) m.stock.naver.com/api/research/company/{researchId}
         네이버금융 종목 통합(컨센서스)   m.stock.naver.com/api/stock/{code}/integration
  해외 : Nasdaq 공개 분석 API          api.nasdaq.com/api/analyst/{TICKER}/targetprice
         Nasdaq 투자의견 요약           api.nasdaq.com/api/analyst/{TICKER}/ratings
         Google News RSS(영문)          종목별 애널리스트 리포트·목표주가 보도 제목·매체·날짜·링크

결과
  data/research/meta.json
  data/research/kr/{00..63}.json   bucket = Σ문자코드 % 64 (intel·sectors 와 동일 규칙)
  data/research/us/{00..63}.json
  .cache/research/...              원응답 캐시(재실행 시 재사용, gitignore)

사용
  python3 scripts/collect_research.py --market kr --limit 12 --verbose
  python3 scripts/collect_research.py --market all --workers 6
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
import socket
import ssl
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data')
CACHE = os.path.join(ROOT, '.cache', 'research')
OUT = os.path.join(DATA, 'research')

UA_WEB = ('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
          '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36')
UA_MOBILE = ('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 '
             '(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1')
CTX = ssl.create_default_context()

MAX_REPORTS = 8          # 종목당 저장 리포트 상한
MAX_NEWS = 6             # 해외 종목당 애널리스트 보도 상한
DETAIL_TOP = 3           # 상세(투자의견·목표주가·PDF)를 받을 최근 리포트 수
REPORT_WINDOW_DAYS = 400  # 리포트 유효 기간
NEWS_WINDOW_DAYS = 45     # 해외 애널리스트 보도 기간
TODAY = dt.date.today()

US_NEWS_BAD = re.compile(
    r'(?i)\b(?:price target|target price|analyst|analysts|upgrade[sd]?|downgrade[sd]?|'
    r'initiat(?:e|es|ed|ing)|rating|overweight|underweight|outperform|underperform|'
    r'buy rating|sell rating|hold rating|raises?|cuts?|lowers?|boosts?)\b')
US_BAD_TITLE = re.compile(r'(?i)\b(?:podcast|webinar|how to|what is|crypto|betting|lottery)\b')
ANALYST_SOURCES = {
    'tipranks', 'marketbeat', 'investing.com', 'seeking alpha', 'benzinga', 'thefly', 'the fly',
    'zacks', 'barrons.com', "barron's", 'reuters', 'bloomberg', 'yahoo finance', 'nasdaq',
    'streetinsider', 'morningstar', 'insider monkey', 'gurufocus', 'wsj', 'financial times',
    'business wire', 'pr newswire', 'cnbc', 'marketwatch', 'barchart', 'simply wall st',
    'stocktitan', 'seekingalpha', 'schaeffers', 'stocknews', 'kiplinger', 'fool.com',
    'motley fool', 'american banking news', 'zacks investment research', 'dow jones',
}


def log(*a):
    print(*a, flush=True)


def clean(s):
    s = html.unescape(str(s or ''))
    s = re.sub(r'<[^>]+>', ' ', s)
    s = s.replace('\u00a0', ' ')
    return re.sub(r'\s+', ' ', s).strip()


def clip(s, n):
    s = clean(s)
    return s if len(s) <= n else s[:n - 1].rstrip() + '…'


def parse_date(s):
    s = str(s or '').strip()
    for f in ('%Y-%m-%d', '%Y%m%d', '%Y.%m.%d', '%m/%d/%Y'):
        try:
            return dt.datetime.strptime(s, f).date()
        except ValueError:
            pass
    m = re.match(r'(\d{4})[-./]?(\d{2})[-./]?(\d{2})', s)
    if m:
        try:
            return dt.date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        except ValueError:
            return None
    return None


def parse_rfc822(s):
    try:
        from email.utils import parsedate_to_datetime
        return parsedate_to_datetime(s).date()
    except Exception:
        return None


def bucket(key):
    k = str(key or '').upper()
    s = sum(ord(c) for c in k)
    return '%02d' % (s % 64)


def num(s):
    try:
        return float(str(s).replace(',', '').replace(' ', ''))
    except Exception:
        return None


# ------------------------------------------------------------------ fetch
class Fetcher:
    def __init__(self, workers=6, retries=3, verbose=False):
        self.workers = workers
        self.retries = retries
        self.verbose = verbose
        self.lock = threading.Lock()
        self.stats = {}
        self.blocked = {}
        self.pause_until = 0.0
        os.makedirs(os.path.join(CACHE, 'raw'), exist_ok=True)

    def bump(self, key, kind='ok'):
        with self.lock:
            d = self.stats.setdefault(key, {'ok': 0, 'fail': 0, 'empty': 0, 'cache': 0})
            d[kind] = d.get(kind, 0) + 1

    def _cache_path(self, url):
        h = hashlib.sha1(url.encode('utf-8')).hexdigest()[:20]
        return os.path.join(CACHE, 'raw', h + '.gz')

    def get(self, url, key, ua=UA_WEB, timeout=20, accept='*/*', use_cache=True):
        cpath = self._cache_path(url)
        if use_cache and os.path.exists(cpath):
            try:
                with gzip.open(cpath, 'rb') as f:
                    raw = f.read()
                self.bump(key, 'cache')
                return raw
            except Exception:
                pass
        for attempt in range(self.retries):
            now = time.time()
            if now < self.pause_until:
                time.sleep(min(10.0, self.pause_until - now))
            try:
                req = urllib.request.Request(url, headers={
                    'User-Agent': ua, 'Accept': accept,
                    'Accept-Encoding': 'gzip, deflate',
                    'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7'})
                with urllib.request.urlopen(req, timeout=timeout, context=CTX) as r:
                    buf = r.read()
                    if r.headers.get('Content-Encoding') == 'gzip':
                        buf = gzip.decompress(buf)
                    self.bump(key, 'ok')
                    try:
                        tmp = cpath + '.tmp%d' % threading.get_ident()
                        with gzip.open(tmp, 'wb') as f:
                            f.write(buf)
                        os.replace(tmp, cpath)
                    except Exception:
                        pass
                    return buf
            except urllib.error.HTTPError as e:
                code = e.code
                if code in (429, 503):
                    with self.lock:
                        self.pause_until = time.time() + 8 + attempt * 10
                    time.sleep(4 + attempt * 6)
                    continue
                if code in (401, 403):
                    with self.lock:
                        self.blocked[urllib.parse.urlparse(url).netloc] = 'HTTP %d (접근 차단·페이월)' % code
                    self.bump(key, 'fail')
                    return None
                if code == 404:
                    self.bump(key, 'fail')
                    return None
                time.sleep(1 + attempt)
            except (socket.timeout, TimeoutError, urllib.error.URLError, ssl.SSLError, ConnectionError):
                time.sleep(1.2 + attempt * 1.5)
            except Exception:
                time.sleep(1)
        self.bump(key, 'fail')
        if self.verbose:
            log('  ! fetch fail', key, url[:100])
        return None


F = None


# ------------------------------------------------------- 국내 리포트 파싱
KR_OPINION = [
    (re.compile(r'적극\s*매수|strong\s*buy|trading\s*buy', re.I), 'BUY'),
    (re.compile(r'비중\s*확대|overweight|outperform', re.I), 'BUY'),
    (re.compile(r'매수|(?<![a-z])buy(?![a-z])', re.I), 'BUY'),
    (re.compile(r'시장\s*수익률|market\s*perform|중립|neutral|(?<![a-z])hold(?![a-z])', re.I), 'HOLD'),
    (re.compile(r'비중\s*축소|underweight|underperform|reduce|매도|(?<![a-z])sell(?![a-z])', re.I), 'SELL'),
]
KR_OPINION_Q = re.compile(
    r'(?:투자의견|의견|rating)\s*[:：]?\s*(적극\s*매수|강력\s*매수|매수|중립|시장수익률|매도|'
    r'strong\s*buy|buy|hold|neutral|sell|trading\s*buy|overweight|underweight|outperform|underperform|marketperform)', re.I)


def kr_opinion(text):
    t = clean(text)
    if 0 < len(t) <= 12:
        for rx, val in KR_OPINION:
            if rx.fullmatch(t.replace(' ', '')) or rx.match(t):
                return val
    m = KR_OPINION_Q.search(t)
    if m:
        s = m.group(1)
        for rx, val in KR_OPINION:
            if rx.search(s):
                return val
    # 괄호 표기 (Buy) / [매수]
    m = re.search(r'[\(\[]\s*(Buy|매수|중립|Hold|Sell|매도|Strong Buy)\s*[\)\]]', t, re.I)
    if m:
        for rx, val in KR_OPINION:
            if rx.search(m.group(1)):
                return val
    return ''


KR_TP_PATTERNS = [
    re.compile(r'목표\s*주가[^0-9%]{0,20}?([0-9][0-9,\.]{1,12})\s*(만\s*원|원|천\s*원)'),
    re.compile(r'목표\s*가[^0-9%]{0,20}?([0-9][0-9,\.]{1,12})\s*(만\s*원|원|천\s*원)'),
    re.compile(r'\bTP\b[^0-9%]{0,14}?([0-9][0-9,\.]{1,12})\s*(만\s*원|원|천\s*원)'),
    re.compile(r'([0-9][0-9,\.]{1,12})\s*(만\s*원|원)\s*(?:으로|로)\s*(?:유지|상향|하향|제시|제시한다|개시)'),
]


def kr_target(text, price=None):
    t = clean(text)
    for rx in KR_TP_PATTERNS:
        for m in rx.finditer(t):
            v = num(m.group(1))
            if v is None:
                continue
            unit = m.group(2).replace(' ', '')
            if unit == '만원':
                v *= 10000
            elif unit == '천원':
                v *= 1000
            if v < 10:
                continue
            if price and price > 0:
                if not (price * 0.15 <= v <= price * 8):
                    continue
            return int(round(v))
    return None


def kr_research_list(code):
    url = 'https://m.stock.naver.com/api/research/stock/%s' % code
    raw = F.get(url, 'kr_list', ua=UA_MOBILE, accept='application/json')
    if not raw:
        return None
    try:
        j = json.loads(raw.decode('utf-8', 'replace'))
    except Exception:
        return None
    return j if isinstance(j, list) else None


def kr_detail(rid):
    """리서치 상세 페이지의 머리말에서 투자의견·목표주가·원문 PDF 링크를 읽는다.
    페이지에 값이 없으면(산업/전략 리포트 등) None 을 돌려주고 추정하지 않는다."""
    url = 'https://m.stock.naver.com/research/company/%s' % rid
    raw = F.get(url, 'kr_detail', ua=UA_WEB)
    if not raw:
        return None
    t = raw.decode('utf-8', 'replace')
    out = {}
    m = re.search(r'투자의견</div>\s*<div[^>]*>([^<]{1,40})<', t)
    if m:
        out['op'] = clean(m.group(1))
    m = re.search(r'목표주가</div>\s*<div[^>]*>\s*([0-9][0-9,\.]{2,12})', t)
    if m:
        out['tp'] = num(m.group(1))
    m = re.search(r'href="/pdf\?url=([^"&]+)', t)
    if m:
        pdf = urllib.parse.unquote(m.group(1))
        if pdf.startswith('http'):
            out['pdf'] = pdf
    return out or None


def kr_consensus(code):
    url = 'https://m.stock.naver.com/api/stock/%s/integration' % code
    raw = F.get(url, 'kr_integration', ua=UA_MOBILE, accept='application/json')
    if not raw:
        return None
    try:
        j = json.loads(raw.decode('utf-8', 'replace'))
    except Exception:
        return None
    ci = j.get('consensusInfo') or {}
    if not ci:
        return None
    return {
        'mean': num(ci.get('priceTargetMean')),
        'recomm': num(ci.get('recommMean')),
        'date': str(ci.get('createDate') or '')
    }


def gather_kr(code, name, price):
    rows = kr_research_list(code)
    cons = kr_consensus(code)
    rec = {'n': name, 'asOf': TODAY.isoformat()}
    reports = []
    if rows:
        seen = set()
        for x in rows:
            rid = x.get('researchId')
            if rid in seen:
                continue
            seen.add(rid)
            d = parse_date(x.get('writeDate'))
            if not d or (TODAY - d).days > REPORT_WINDOW_DAYS:
                continue
            reports.append({
                'id': rid,
                'd': d.isoformat(),
                'b': clean(x.get('brokerName') or ''),
                't': clean(x.get('title') or ''),
                'u': 'https://m.stock.naver.com/research/company/%s' % rid,
                '_preview': x.get('previewContent') or '',
                '_full': None
            })
    reports.sort(key=lambda r: r['d'], reverse=True)
    reports = reports[:MAX_REPORTS]

    parsed_tp, parsed_op = [], []
    for i, r in enumerate(reports):
        htp = hop = None
        if i < DETAIL_TOP:
            d = kr_detail(r['id'])
            if d:
                htp = d.get('tp')
                hop = d.get('op')
                if d.get('pdf'):
                    r['pdf'] = d['pdf']
        body = r['t'] + ' ' + clean(r.get('_preview'))
        tp = int(round(htp)) if htp else kr_target(body, price)
        op = kr_opinion(hop) if hop else kr_opinion(body)
        if tp:
            r['tp'] = tp
            parsed_tp.append(tp)
        if op:
            r['op'] = op
            parsed_op.append(op)
        sm = clean(r.get('_preview'))
        if sm:
            r['m'] = clip(sm, 280)
        r.pop('_preview', None)

    cov_cons = bool(cons and (cons.get('mean') or cons.get('recomm')))
    if cov_cons:
        c = {'mean': int(round(cons['mean'])) if cons.get('mean') else None,
             'recomm': cons.get('recomm'),
             'date': cons.get('date') or ''}
        if cons.get('mean'):
            c['src'] = '네이버금융 컨센서스'
        if parsed_tp:
            c['low'] = min(parsed_tp)
            c['high'] = max(parsed_tp)
            c['tpN'] = len(parsed_tp)
            c['tpSrc'] = '최근 리포트 요약문 목표주가'
        if parsed_op:
            c['buy'] = parsed_op.count('BUY')
            c['hold'] = parsed_op.count('HOLD')
            c['sell'] = parsed_op.count('SELL')
            c['opN'] = len(parsed_op)
            c['opSrc'] = '최근 리포트 요약문 투자의견'
        rec['c'] = c
    elif parsed_tp or parsed_op:
        c = {'src': '최근 리포트 요약문'}
        if parsed_tp:
            c.update({'mean': int(round(sum(parsed_tp) / len(parsed_tp))), 'low': min(parsed_tp),
                      'high': max(parsed_tp), 'tpN': len(parsed_tp), 'tpSrc': '최근 리포트 요약문 목표주가'})
        if parsed_op:
            c.update({'buy': parsed_op.count('BUY'), 'hold': parsed_op.count('HOLD'),
                      'sell': parsed_op.count('SELL'), 'opN': len(parsed_op), 'opSrc': '최근 리포트 요약문 투자의견'})
        rec['c'] = c

    if reports:
        rec['r'] = reports
        rec['cov'] = 1
    else:
        rec['e'] = 1
        rec['cov'] = 0
        if rows is not None:
            rec['z'] = '최근 %d일 내 증권사 리포트 0건' % REPORT_WINDOW_DAYS
    rec['src'] = '네이버금융 리서치'
    return rec


# ------------------------------------------------------- 해외 리포트 파싱
def us_targetprice(ticker):
    url = 'https://api.nasdaq.com/api/analyst/%s/targetprice' % ticker
    raw = F.get(url, 'us_target', accept='application/json')
    if not raw:
        return None
    try:
        j = json.loads(raw.decode('utf-8', 'replace'))
    except Exception:
        return None
    d = j.get('data')
    if not d:
        return None
    ov = d.get('consensusOverview') or {}
    hist = d.get('historicalConsensus') or []
    last = None
    if hist:
        try:
            last = hist[-1].get('z') or {}
        except Exception:
            last = None
    c = {}
    if ov.get('priceTarget'):
        c['mean'] = round(float(ov['priceTarget']), 2)
    if ov.get('lowPriceTarget'):
        c['low'] = round(float(ov['lowPriceTarget']), 2)
    if ov.get('highPriceTarget'):
        c['high'] = round(float(ov['highPriceTarget']), 2)
    z = last or {}
    if z:
        c['buy'] = z.get('buy')
        c['hold'] = z.get('hold')
        c['sell'] = z.get('sell')
        c['date'] = z.get('date') or ''
        c['consensus'] = z.get('consensus') or ''
    elif ov:
        c['buy'] = ov.get('buy')
        c['hold'] = ov.get('hold')
        c['sell'] = ov.get('sell')
    if c.get('buy') is not None or c.get('hold') is not None:
        c['opSrc'] = 'Nasdaq 애널리스트 투자의견 분포'
    if c.get('mean'):
        c['src'] = 'Nasdaq 애널리스트 컨센서스'
    return c or None


def google_news(query, days=30, lang='en'):
    hl = 'hl=en-US&gl=US&ceid=US:en' if lang == 'en' else 'hl=ko&gl=KR&ceid=KR:ko'
    url = ('https://news.google.com/rss/search?q=%s&%s'
           % (urllib.parse.quote(query, safe=''), hl))
    raw = F.get(url, 'news_' + lang)
    if not raw:
        return []
    out = []
    try:
        root = ET.fromstring(raw)
    except Exception:
        return []
    for it in root.iter('item'):
        title = clean((it.findtext('title') or ''))
        link = (it.findtext('link') or '').strip()
        src = (it.findtext('source') or '')
        pub = parse_rfc822(it.findtext('pubDate') or '')
        if not title or not link:
            continue
        if pub and (TODAY - pub).days > days:
            continue
        out.append({'t': title, 'u': link, 's': clean(src), 'd': pub.isoformat() if pub else ''})
    return out


def us_news(ticker, name):
    # 회사명의 첫 유의미 단어(Inc/Corp 등 제외)
    core = re.sub(r'\b(Inc|Corp|Corporation|Company|Co|Ltd|Limited|PLC|Holdings?|Group|Class [A-Z]|'
                  r'The|Technologies|Technology|International)\b\.?', ' ', name or '')
    core = re.sub(r'\s+', ' ', core).strip(' ,.')
    q1 = '%s analyst price target when:%dd' % (ticker, NEWS_WINDOW_DAYS)
    q2 = ('"%s" analyst rating when:%dd' % (core, NEWS_WINDOW_DAYS)) if core else None
    seen, items = set(), []
    for q in [q1, q2]:
        if not q:
            continue
        for it in google_news(q, days=NEWS_WINDOW_DAYS):
            key = re.sub(r'\W+', '', it['t'].lower())[:90]
            if key in seen:
                continue
            if US_BAD_TITLE.search(it['t']):
                continue
            if not US_NEWS_BAD.search(it['t']):
                continue
            low = (it['t'] + ' ' + it['s']).lower()
            if it['s'].lower() not in ANALYST_SOURCES and not US_NEWS_BAD.search(it['t']):
                continue
            if core and not re.search(re.escape(core.split(' ')[0]), it['t'], re.I) and ticker.lower() not in it['t'].lower():
                if not US_NEWS_BAD.search(it['t']):
                    continue
            seen.add(key)
            items.append(it)
        if len(items) >= MAX_NEWS:
            break
    items.sort(key=lambda x: x['d'], reverse=True)
    return items[:MAX_NEWS]


def gather_us(ticker, name, with_news=True):
    rec = {'n': name, 'asOf': TODAY.isoformat()}
    c = us_targetprice(ticker)
    if c:
        rec['c'] = c
        rec['cov'] = 1
    news = us_news(ticker, name) if with_news and c else []
    if news:
        rec['nws'] = news
        rec['cov'] = 1
    if not c and not news:
        rec['e'] = 1
        rec['cov'] = 0
        rec['z'] = 'Nasdaq 애널리스트 커버리지 0건 · 최근 %d일 애널리스트 보도 0건' % NEWS_WINDOW_DAYS
    rec['src'] = 'Nasdaq · Google News'
    return rec


# ------------------------------------------------------------- 저장/집계
def write_shards(rows, market, meta):
    d = os.path.join(OUT, market)
    os.makedirs(d, exist_ok=True)
    b = {}
    for key, rec in rows.items():
        b.setdefault(bucket(key), {})[str(key).upper()] = rec
    for f in os.listdir(d):
        if f.endswith('.json') and f[:-5] not in b:
            os.remove(os.path.join(d, f))
    total = 0
    for bk, obj in b.items():
        p = os.path.join(d, bk + '.json')
        body = json.dumps({'m': meta, 'c': obj}, ensure_ascii=False, separators=(',', ':'))
        with open(p, 'w', encoding='utf-8') as f:
            f.write(body)
        total += len(body.encode('utf-8'))
    return len(b), total


def summarizes(rows):
    cov = sum(1 for r in rows.values() if r.get('cov'))
    reps = sum(len(r.get('r') or []) for r in rows.values())
    tp = sum(1 for r in rows.values() if (r.get('c') or {}).get('mean'))
    news = sum(len(r.get('nws') or []) for r in rows.values())
    return {'companies': len(rows), 'covered': cov, 'uncovered': len(rows) - cov,
            'reports': reps, 'withConsensus': tp, 'news': news}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--market', default='all', choices=['kr', 'us', 'all'])
    ap.add_argument('--limit', type=int, default=0)
    ap.add_argument('--skip', type=int, default=0)
    ap.add_argument('--append', action='store_true', help='기존 샤드를 읽어 새 수집분과 합친다(분할 실행용)')
    ap.add_argument('--workers', type=int, default=6)
    ap.add_argument('--no-news', action='store_true')
    ap.add_argument('--no-cache', action='store_true')
    ap.add_argument('--verbose', action='store_true')
    ap.add_argument('--key', default='', help='쉼표로 구분한 종목코드/티커만 수집')
    args = ap.parse_args()

    global F
    F = Fetcher(workers=args.workers, verbose=args.verbose)
    if args.no_cache:
        import shutil
        shutil.rmtree(CACHE, ignore_errors=True)
        os.makedirs(os.path.join(CACHE, 'raw'), exist_ok=True)

    t0 = time.time()
    meta = {'generatedAt': dt.datetime.now().strftime('%Y-%m-%dT%H:%M:%S'), 'asOf': TODAY.isoformat(),
            'sources': [
                '네이버금융 모바일 리서치 목록(m.stock.naver.com/api/research/stock/{code}) — 증권사·작성일·제목·요약',
                '네이버금융 리서치 상세(m.stock.naver.com/api/research/company/{id}) — 요약 본문·PDF 링크',
                '네이버금융 종목 통합(m.stock.naver.com/api/stock/{code}/integration) — 컨센서스 평균 목표가·투자의견 평균',
                'Nasdaq 공개 분석 API(api.nasdaq.com/api/analyst/{ticker}/targetprice) — 목표가 최저/평균/최고·매수/중립/매도',
                'Google News RSS(hl=en-US&gl=US) — 애널리스트 리포트·목표주가·상향/하향 보도 제목·매체·날짜·링크'],
            'blocked': {
                'query1/query2.finance.yahoo.com': 'HTTP 401 — Yahoo quoteSummary(애널리스트 추천·목표가) 직접 호출 차단(crumb 필요). 대체: Nasdaq 공개 API·Google News RSS.',
                'marketbeat.com': 'HTTP 403 — MarketBeat 페이지 직접 수집 불가. Google News RSS에 색인된 제목·링크만 수록.',
                '유료 리포트 원문': '증권사 유료/비공개 리포트 본문은 수집하지 않습니다. 네이버금융에 공개된 요약문과 공개 PDF 링크만 수록합니다.',
                'bloomberg.com / wsj.com / ft.com / barrons.com / seekingalpha.com': '페이월 — 본문 수집 없음. Google News RSS의 제목·매체·날짜·링크만 수록.'},
            'rules': {'maxReportsPerCompany': MAX_REPORTS, 'detailTop': DETAIL_TOP,
                      'reportWindowDays': REPORT_WINDOW_DAYS, 'newsWindowDays': NEWS_WINDOW_DAYS,
                      'targetParse': '리포트 제목·요약문에 "목표주가 X만원/원"으로 명시된 값만. 파싱 실패는 미확인(값 없음).',
                      'opinionParse': '리포트 요약문의 투자의견 표기(Buy/매수/중립/Hold/Sell/매도 등)만 정규화.',
                      'implied': '컨센서스가 없는 종목은 미커버(0건)로 저장하며 추정 컨센서스를 만들지 않는다.'},
            'note': '실제 응답이 온 리포트·컨센서스만 저장했습니다. 접근이 막힌 소스는 blocked에 기록했습니다.'}

    targets = []
    if args.market in ('kr', 'all'):
        kr = json.load(open(os.path.join(DATA, 'companies-kr.json'), encoding='utf-8'))
        for code, e in kr.items():
            targets.append(('kr', str(code), e.get('name') or '', e.get('price') or None))
    if args.market in ('us', 'all'):
        us = json.load(open(os.path.join(DATA, 'companies-products-us.json'), encoding='utf-8'))['companies']
        for t, e in us.items():
            targets.append(('us', str(t).upper(), e.get('name') or '', None))
    if args.key:
        keys = {k.strip().upper() for k in args.key.split(',') if k.strip()}
        targets = [x for x in targets if x[1].upper() in keys]
    targets = targets[args.skip:]
    if args.limit:
        targets = targets[:args.limit]
    log('대상 %d종목 · workers=%d' % (len(targets), args.workers))

    rows = {'kr': {}, 'us': {}}
    if args.append:
        for mkt in ('kr', 'us'):
            d = os.path.join(OUT, mkt)
            if not os.path.isdir(d):
                continue
            for f in sorted(os.listdir(d)):
                if not f.endswith('.json'):
                    continue
                try:
                    j = json.load(open(os.path.join(d, f), encoding='utf-8'))
                    for k, v in (j.get('c') or {}).items():
                        rows[mkt][k] = v
                except Exception:
                    pass
        log('기존 샤드 병합 · kr %d · us %d' % (len(rows['kr']), len(rows['us'])))
    done = [0]
    lock = threading.Lock()

    def work(item):
        mkt, key, name, price = item
        try:
            rec = gather_kr(key, name, price) if mkt == 'kr' else gather_us(key, name, not args.no_news)
        except Exception as e:
            rec = {'n': name, 'asOf': TODAY.isoformat(), 'e': 1, 'cov': 0, 'err': str(e)[:120],
                   'src': '수집 오류'}
        with lock:
            rows[mkt][key] = rec
            done[0] += 1
            if args.verbose or done[0] % 250 == 0:
                st = summarizes(rows[mkt])
                log('  %s %5d/%d · 커버 %d · 리포트 %d · 컨센서스 %d · 보도 %d'
                    % (mkt, done[0], len(targets), st['covered'], st['reports'], st['withConsensus'], st['news']))
        return rec

    with cf.ThreadPoolExecutor(max_workers=args.workers) as ex:
        list(ex.map(work, targets))

    meta['coverage'] = {}
    for mkt in ('kr', 'us'):
        if not rows[mkt]:
            continue
        st = summarizes(rows[mkt])
        nsh, nbytes = write_shards(rows[mkt], mkt, meta)
        st['shards'] = nsh
        st['bytes'] = nbytes
        meta['coverage'][mkt] = st
    meta['total'] = {'companies': sum(v['companies'] for v in meta['coverage'].values()),
                     'covered': sum(v['covered'] for v in meta['coverage'].values()),
                     'reports': sum(v['reports'] for v in meta['coverage'].values()),
                     'news': sum(v['news'] for v in meta['coverage'].values())}
    meta['fetch'] = F.stats
    if F.blocked:
        meta['blocked'].update(F.blocked)
    meta['elapsedSec'] = round(time.time() - t0, 1)
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, 'meta.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    log(json.dumps(meta['coverage'], ensure_ascii=False, indent=1))
    log('완료 %ss → %s' % (meta['elapsedSec'], OUT))


if __name__ == '__main__':
    main()
