#!/usr/bin/env python3
"""전 종목 뉴스·외신·수시공시 실측 수집기 — 인텔리전스 섹션 보강용.

원칙
  - 실제 응답이 온 기사·공시만 저장한다. 본문 요약이 없으면 비워 둔다(추정·생성 금지).
  - 403·페이월로 막힌 사이트(예: Investing.com)는 우회하지 않고 meta에 차단 사실을 기록한다.
  - 종목당 3~6건. 단순 주가 등락 기사는 거르고 실적·수주·신제품·M&A·규제·밸류에이션 중심으로 고른다.

소스
  국내 : 네이버금융 종목뉴스(m.stock.naver.com/api/news/stock/{code}) — 본문 요약 + 원문 링크
         네이버금융 공시(m.stock.naver.com/api/stock/{code}/disclosure) — KOSCOM 공시 목록
         Google News RSS(hl=ko&gl=KR) — 매체·날짜·링크 보강
  해외 : Yahoo Finance RSS(2.0/headline?s=TICKER) — 요약 스니펫 + 원문 링크
         Google News RSS(hl=en-US&gl=US) — Bloomberg·Reuters·Investing.com·WSJ·FT 등 외신
         SEC EDGAR full-text search — 최근 8-K·6-K 수시공시 이벤트(항목 코드 포함)

결과
  data/intel/meta.json            수집 통계·소스 상태·차단 매체
  data/intel/kr/{bucket}.json     bucket = 종목코드 첫 글자(0-9, x)
  data/intel/us/{bucket}.json     bucket = 티커 첫 글자 + (글자코드합 % 2)
  .cache/intel/...                원응답 캐시(재실행 시 재사용, gitignore)

사용
  python3 scripts/collect_intel.py --market kr --limit 20 --verbose
  python3 scripts/collect_intel.py --market all --workers 6
"""
import argparse
import concurrent.futures as cf
import datetime as dt
import gzip
import hashlib
import html
import io
import json
import math
import os
import re
import socket
import ssl
import sys
import threading
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from difflib import SequenceMatcher

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data')
CACHE = os.path.join(ROOT, '.cache', 'intel')
OUT = os.path.join(DATA, 'intel')

UA_WEB = ('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
          '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36')
UA_SEC = 'PickleResearchAgent research@pickle.local'
CTX = ssl.create_default_context()

MAX_ITEMS = 6          # 종목당 저장 상한
MAX_PER_CAT = 2        # 같은 카테고리 과점 방지
TODAY = dt.date.today()

CATS = ['실적', '수주', '신제품', 'M&A', '규제·리스크', '밸류에이션·수급', '산업·정책', '기타']
CAT_W = {'실적': 6, '수주': 6, '규제·리스크': 6, '신제품': 5, 'M&A': 5,
         '밸류에이션·수급': 4, '산업·정책': 3, '기타': 1}

CAT_IMP = {
    '실적': '실적 관련 보도 — 매출·이익률 추정과 대조할 원문. 보도 수치는 이 리포트의 공시 기반 값과 별개다.',
    '수주': '수주·계약 관련 보도 — 매출 가시성(수주잔고) 판단에 참고. 계약 규모·기간·조건은 원문 확인 대상.',
    '신제품': '신제품·기술 관련 보도 — 제품 구성과 성장 축 판단에 참고. 출시 시점·판매 계획은 원문 확인 대상.',
    'M&A': '투자·M&A·자금조달 관련 보도 — 자본배분과 재무 부담 판단에 참고. 금액·조건은 원문 확인 대상.',
    '규제·리스크': '규제·소송 등 리스크 보도 — 리스크 섹션의 감시 항목. 확정 판결·제재 여부는 원문 확인 대상.',
    '밸류에이션·수급': '목표주가·수급 관련 보도 — 시장 참여자의 시각이며 회사 공시가 아니다. 본문 밸류에이션과 대조할 자료.',
    '산업·정책': '산업·정책 변수 보도 — 업종 수요·원가 가정에 영향을 줄 수 있는 외생 변수.',
    '기타': '참고 보도 — 원문에서 확인한 사실만 인용 대상으로 삼는다.'
}

# ---------------------------------------------------------------- 분류 사전
KR_KW = [
    ('규제·리스크', ['규제', '제재', '과징금', '소송', '피소', '조사', '압수수색', '리콜', '파업', '화재', '중단',
                  '위반', '벌금', '금지', '불공정', '담합', '영업정지', '거래정지', '관리종목', '상장폐지', '횡령', '배임',
                  '부도', '법정관리', '구속', '기소', '제소', '취소', '철회', '리퍼', '중재', '클레임', '안전성']),
    ('M&A', ['인수', '합병', '지분', '출자', '매각', '분할', '스핀오프', '유상증자', '무상증자', '전환사채', '신주인수권',
             '교환사채', '투자유치', 'IPO', '상장', '최대주주', '경영권', 'MOU', '합작']),
    ('수주', ['수주', '계약', '공급', '납품', '발주', '수주잔고', '협약', '선정', '파트너십', '공급계약', '구매계약',
             '위탁', '도급', '수탁', '낙찰']),
    ('실적', ['실적', '영업이익', '매출', '순이익', '어닝', '가이던스', '흑자', '적자', '손실', '분기보고서',
             '잠정실적', '실적발표', '컨센서스', '영업손실', '당기순이익']),
    ('신제품', ['출시', '신제품', '신기술', '개발', '공개', '양산', '인증', '특허', '로드맵', '신모델', '샘플',
             '기술', '플랫폼', '공장', '증설', '설비']),
    ('밸류에이션·수급', ['목표주가', '투자의견', '상향', '하향', '매수', '리포트', '커버리지', '공매도', '외국인',
                      '기관', '수급', '밸류에이션', 'PER', 'PBR', '저평가', '고평가', '리레이팅', '주주환원', '배당']),
    ('산업·정책', ['관세', '금리', '환율', '정책', '지원', '예산', '규제완화', '업황', '사이클', '수요', '공급과잉',
                 '가격', '시장', '전망', '통상', '수출', '입찰']),
]

EN_KW = [
    ('규제·리스크', r'\b(lawsuit|litigation|probe|investigation|antitrust|regulator|regulatory|fine|penalt\w*|'
                 r'recall|strike|ban(ned|s)?|injunction|class action|fraud|charges|subpoena|default|bankrupt\w*|'
                 r'delist\w*|warning|halted|sanction\w*|violat\w*|settlement|crackdown|tariff|curb\w*|'
                 r'export control\w*|restriction\w*|blacklist|scrutiny|censure|hearing|testimony|'
                 r'account (banned|suspended)|lawsuit)\b'),
    ('M&A', r'\b(acquir\w*|acquisition|merger|takeover|buyout|stake|divest\w*|spin[- ]?off|joint venture|jv|'
            r'IPO|goes public|investment|invests?|funding round|tender offer|buyback|repurchas\w*|dividend)\b'),
    ('수주', r'\b(order|orders|contract|contracts|deal|deals|wins?|won|award\w*|backlog|supply agreement|'
            r'partnership|agreement|selected|purchase order|customer)\b'),
    ('실적', r'\b(earnings?|results?|revenue|revenues|profit|profits|guidance|quarter(ly)?|eps|sales|margin|'
            r'operating income|beat|beats|miss(es)?|forecast|outlook|fiscal)\b'),
    ('신제품', r'\b(launch\w*|unveil\w*|new product|next-gen\w*|chip|chips|platform|model|technology|r&d|'
             r'approval|patent|rollout|release|prototype|ai model|roadmap|factory|capacity)\b'),
    ('밸류에이션·수급', r'\b(price target|rating|upgrade\w*|downgrade\w*|analyst\w*|buy rating|outperform|'
                      r'undervalued|overvalued|short interest|institutional|hedge fund|valuation|'
                      r'initiates?|top pick|bull|bear|cheap|expensive|fair value)\b'),
    ('산업·정책', r'\b(demand|supply|industry|market|sector|cycle|inventory|pricing|policy|subsid\w*|'
                r'interest rate|rate cut|rate hike|economy|inflation|export|import)\b'),
]
EN_RE = [(c, re.compile(p, re.I)) for c, p in EN_KW]

KR_SPAM = re.compile(
    r'특징주|시황|마감|장초반|장중|급등주|급락주|상한가|하한가|주가\s?(급등|급락)|몇층이세요|주가동향|'
    r'데일리\s?체크|포토|화보|부고|동정|만화|카드뉴스|오늘의\s?증시|주간\s?증시|개장|종가|코스피|코스닥\s?지수|'
    r'투자주의\s?종목|매매거래\s?정지|시간외|공매도\s?잔고|기관\s?순매수|외국인\s?순매수')
EN_SPAM = re.compile(
    r"(stock movers?|why (is|are|did|has) [\w .&'-]{0,40}(stock|shares?)|"
    r"shares? (jump|jumped|fall|fell|plunge|plunged|surge|surged|rise|rose|drop|dropped|slip|slipped)|"
    r"stock (jumps?|jumped|falls?|fell|rises?|rose|gains?|slips?|drops?|surges?|tumbles?|climbs?|edges?|"
    r"outperforms?|underperforms?|soars?)|(crossed|moved) (above|below)|moving average|52[- ]week|"
    r"premarket|after[- ]hours|should you (buy|sell)|is it time to buy|here's why [\w .&'-]{0,30}(stock|shares)|"
    r"better buy|which stock|3 stocks|top stocks?|stocks? to (buy|watch)|what to expect|"
    r"stock (may be|is) (over|under)valued|reached its full year|market (wrap|update)|"
    r"stock market today|dow (jones)? (rises|falls|gains|slips)|subreddit|r/[a-z0-9_]+|"
    r"(reddit|twitter|x|facebook|instagram) (account|post|user|thread|comment)|opened (up|down)|"
    r"seasonal return|exceeds market|facts to consider|vs\. [\w .&-]{0,25}: which|which .{0,25}stock (has|is|to)|"
    r"what does .{0,30} risk from)", re.I)


def log(*a):
    print(*a, flush=True)


def clean(s):
    if not s:
        return ''
    s = html.unescape(str(s))
    s = re.sub(r'<[^>]+>', ' ', s)
    s = s.replace('\u200b', '').replace('\xa0', ' ')
    s = unicodedata.normalize('NFC', s)
    s = re.sub(r'\s+', ' ', s).strip()
    return s


def clip(s, n):
    s = clean(s)
    if len(s) <= n:
        return s
    cut = s[:n]
    # 문장 경계에서 자른다
    m = max(cut.rfind('. '), cut.rfind('다. '), cut.rfind('。'))
    if m > n * 0.55:
        return cut[:m + 1].strip()
    return cut.rsplit(' ', 1)[0].strip() + '…'


def ymd(d):
    return d.strftime('%Y-%m-%d')


def parse_date(s):
    s = str(s or '').strip()
    if not s:
        return None
    for fmt in ('%Y-%m-%d', '%Y%m%d', '%Y.%m.%d', '%Y-%m-%dT%H:%M:%S', '%Y%m%d%H%M'):
        try:
            return dt.datetime.strptime(s[:len(fmt) + 2].strip(), fmt).date()
        except Exception:
            pass
    m = re.match(r'(\d{4})-(\d{2})-(\d{2})', s)
    if m:
        try:
            return dt.date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        except Exception:
            return None
    return None


def parse_rfc822(s):
    try:
        from email.utils import parsedate_to_datetime
        d = parsedate_to_datetime(s)
        if d.tzinfo:
            d = d.astimezone(dt.timezone.utc)
        return d.date()
    except Exception:
        return None


# ------------------------------------------------------------------- HTTP
class Fetcher:
    def __init__(self, workers=6, retries=3, verbose=False):
        self.workers = workers
        self.retries = retries
        self.verbose = verbose
        self.lock = threading.Lock()
        self.stats = {}
        self.blocked = {}          # host -> 사유
        self.pause_until = 0.0

    def bump(self, key, ok=True):
        with self.lock:
            d = self.stats.setdefault(key, {'ok': 0, 'fail': 0, 'empty': 0})
            d['ok' if ok else 'fail'] += 1

    def _cache_path(self, url):
        h = hashlib.sha1(url.encode('utf-8')).hexdigest()[:20]
        return os.path.join(CACHE, 'raw', h + '.gz')

    def get(self, url, key, ua=UA_WEB, timeout=25, accept='*/*', use_cache=True):
        cpath = self._cache_path(url)
        if use_cache and os.path.exists(cpath):
            try:
                with gzip.open(cpath, 'rb') as f:
                    raw = f.read()
                self.bump(key + ':cache', True)
                return raw
            except Exception:
                pass
        raw = None
        for attempt in range(self.retries):
            now = time.time()
            if now < self.pause_until:
                time.sleep(min(8.0, self.pause_until - now))
            try:
                req = urllib.request.Request(url, headers={
                    'User-Agent': ua, 'Accept': accept, 'Accept-Encoding': 'gzip, deflate',
                    'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7'})
                with urllib.request.urlopen(req, timeout=timeout, context=CTX) as r:
                    buf = r.read()
                    if r.headers.get('Content-Encoding') == 'gzip':
                        buf = gzip.decompress(buf)
                    raw = buf
                    self.bump(key, True)
                    try:
                        os.makedirs(os.path.dirname(cpath), exist_ok=True)
                        tmp = cpath + '.tmp%d' % threading.get_ident()
                        with gzip.open(tmp, 'wb') as f:
                            f.write(raw)
                        os.replace(tmp, cpath)
                    except Exception:
                        pass
                    return raw
            except urllib.error.HTTPError as e:
                code = e.code
                if code in (429, 503):
                    with self.lock:
                        self.pause_until = time.time() + 6 + attempt * 8
                    time.sleep(3 + attempt * 4)
                    continue
                if code in (401, 403):
                    with self.lock:
                        self.blocked[urllib.parse.urlparse(url).netloc] = 'HTTP %d (접근 차단·페이월)' % code
                    self.bump(key, False)
                    return None
                if code == 404:
                    self.bump(key, False)
                    return None
                time.sleep(1 + attempt)
            except (socket.timeout, TimeoutError, urllib.error.URLError, ssl.SSLError, ConnectionError) as e:
                time.sleep(1.2 + attempt * 1.5)
            except Exception as e:
                time.sleep(1)
        self.bump(key, False)
        if self.verbose:
            log('  ! fetch fail', key, url[:90])
        return None


F = None  # 전역 fetcher (스레드 공유)


# --------------------------------------------------------------- 소스: 국내
def naver_news(code):
    url = 'https://m.stock.naver.com/api/news/stock/%s?pageSize=20&page=1' % code
    raw = F.get(url, 'naver_news')
    if not raw:
        return []
    try:
        data = json.loads(raw)
    except Exception:
        return []
    out, seen = [], set()
    groups = data if isinstance(data, list) else [data]
    for grp in groups:
        for it in (grp.get('items') or []):
            iid = it.get('id') or it.get('articleId')
            if not iid or iid in seen:
                continue
            seen.add(iid)
            d = parse_date(it.get('datetime'))
            link = it.get('mobileNewsUrl') or ''
            if not link.startswith('http'):
                continue
            out.append({
                'title': clip(it.get('titleFull') or it.get('title'), 150),
                'url': link,
                'source': clean(it.get('officeName')) or '네이버뉴스',
                'date': ymd(d) if d else '',
                'summary': clip(it.get('body'), 190),
                'kind': 'naver_news',
            })
    return out


def naver_disclosure(code):
    url = 'https://m.stock.naver.com/api/stock/%s/disclosure?pageSize=20' % code
    raw = F.get(url, 'naver_disclosure')
    if not raw:
        return []
    try:
        data = json.loads(raw)
    except Exception:
        return []
    page = 'https://m.stock.naver.com/domestic/stock/%s/disclosure' % code
    out = []
    for it in (data or []):
        title = clean(it.get('title'))
        if not title:
            continue
        d = parse_date(it.get('datetime'))
        out.append({
            'title': clip(title, 150),
            'url': page,
            'source': '네이버금융 공시',
            'date': ymd(d) if d else '',
            'summary': '',
            'kind': 'kr_disc',
        })
    return out


# --------------------------------------------------------------- 소스: 해외
def yahoo_rss(ticker):
    url = 'https://feeds.finance.yahoo.com/rss/2.0/headline?s=%s&region=US&lang=en-US' % urllib.parse.quote(ticker)
    raw = F.get(url, 'yahoo_rss')
    if not raw:
        return []
    try:
        root = ET.fromstring(raw)
    except Exception:
        return []
    out = []
    for it in root.findall('./channel/item'):
        title = clean(it.findtext('title'))
        link = (it.findtext('link') or '').strip()
        if not title or not link.startswith('http'):
            continue
        d = parse_rfc822(it.findtext('pubDate'))
        out.append({
            'title': clip(title, 150),
            'url': link,
            'source': publisher_from_url(link),
            'date': ymd(d) if d else '',
            'summary': clip(it.findtext('description'), 190),
            'kind': 'yahoo',
        })
    return out


def google_news(query, lang='en', days=21):
    if lang == 'ko':
        url = ('https://news.google.com/rss/search?q=' + urllib.parse.quote(query) +
               '&hl=ko&gl=KR&ceid=KR:ko')
        key = 'gnews_ko'
    else:
        url = ('https://news.google.com/rss/search?q=' + urllib.parse.quote(query) +
               '&hl=en-US&gl=US&ceid=US:en')
        key = 'gnews_en'
    raw = F.get(url, key)
    if not raw:
        return []
    try:
        root = ET.fromstring(raw)
    except Exception:
        return []
    out = []
    for it in root.findall('./channel/item'):
        title = clean(it.findtext('title'))
        link = (it.findtext('link') or '').strip()
        src = clean(it.findtext('source'))
        if not title or not link.startswith('http'):
            continue
        # "제목 - 매체" 형태의 꼬리를 제거
        if src and title.endswith(' - ' + src):
            title = title[:-len(src) - 3].strip()
        d = parse_rfc822(it.findtext('pubDate'))
        out.append({
            'title': clip(title, 150),
            'url': link,
            'source': src or 'Google News',
            'date': ymd(d) if d else '',
            'summary': '',
            'kind': 'gnews',
        })
    return out


DOMAIN_PUB = [
    ('reuters.com', 'Reuters'), ('bloomberg.com', 'Bloomberg'), ('wsj.com', 'WSJ'),
    ('ft.com', 'Financial Times'), ('cnbc.com', 'CNBC'), ('investing.com', 'Investing.com'),
    ('marketwatch.com', 'MarketWatch'), ('barrons.com', "Barron's"), ('apnews.com', 'AP'),
    ('nikkei.com', 'Nikkei'), ('asia.nikkei.com', 'Nikkei Asia'), ('spglobal.com', 'S&P Global'),
    ('bloomberglaw.com', 'Bloomberg Law'), ('law360.com', 'Law360'), ('theinformation.com', 'The Information'),
    ('fortune.com', 'Fortune'), ('forbes.com', 'Forbes'), ('economist.com', 'The Economist'),
    ('yahoo.com', 'Yahoo Finance'), ('seekingalpha.com', 'Seeking Alpha'),
    ('businessinsider.com', 'Business Insider'), ('benzinga.com', 'Benzinga'), ('thestreet.com', 'TheStreet'),
    ('investorplace.com', 'InvestorPlace'), ('nasdaq.com', 'Nasdaq'), ('techcrunch.com', 'TechCrunch'),
    ('theverge.com', 'The Verge'), ('scmp.com', 'SCMP'), ('nytimes.com', 'NYT'),
    ('washingtonpost.com', 'Washington Post'), ('bbc.com', 'BBC'), ('bbc.co.uk', 'BBC'), ('cnn.com', 'CNN'),
    ('axios.com', 'Axios'), ('politico.com', 'Politico'), ('fool.com', 'Motley Fool'),
    ('simplywall.st', 'Simply Wall St'), ('insidermonkey.com', 'Insider Monkey'),
    ('gurufocus.com', 'GuruFocus'), ('zacks.com', 'Zacks'), ('marketbeat.com', 'MarketBeat'),
    ('tipranks.com', 'TipRanks'), ('barchart.com', 'Barchart'), ('stocktitan.net', 'StockTitan'),
    ('defenseworld.net', 'Defense World'), ('msn.com', 'MSN'), ('globalnews.ca', 'Global News'),
    ('theguardian.com', 'The Guardian'), ('telegraph.co.uk', 'The Telegraph'), ('kalkine.ca', 'Kalkine'),
    ('news4jax.com', 'News4JAX'), ('socialmediatoday.com', 'Social Media Today'),
]
TIER1 = {'Reuters', 'Bloomberg', 'WSJ', 'Financial Times', 'CNBC', 'Investing.com', 'MarketWatch',
         "Barron's", 'AP', 'Nikkei', 'Nikkei Asia', 'S&P Global', 'Bloomberg Law', 'Law360',
         'The Information', 'Fortune', 'The Economist', 'NYT', 'Washington Post', 'BBC', 'The Telegraph'}
TIER2 = {'Yahoo Finance', 'Seeking Alpha', 'Business Insider', 'Benzinga', 'TheStreet', 'InvestorPlace',
         'Nasdaq', 'TechCrunch', 'The Verge', 'SCMP', 'CNN', 'Axios', 'Politico', 'MSN', 'Global News',
         'Forbes', 'The Guardian'}
LOW = {'Motley Fool', 'Simply Wall St', 'Insider Monkey', 'GuruFocus', 'Zacks', 'MarketBeat',
       'TipRanks', 'Barchart', 'StockTitan', 'Defense World', 'Tikr', 'Stocktwits', 'Investing.com Korea',
       'Kalkine'}


def publisher_from_url(url):
    host = urllib.parse.urlparse(url).netloc.lower()
    host = host[4:] if host.startswith('www.') else host
    for dom, name in DOMAIN_PUB:
        if host == dom or host.endswith('.' + dom):
            return name or host
    parts = host.split('.')
    return parts[-2].capitalize() if len(parts) >= 2 else host


def src_tier(name):
    n = (name or '').strip()
    if n in TIER1:
        return 3
    if n in TIER2:
        return 1
    if n in LOW:
        return -3
    return 0


# ---------------------------------------------------------------- 분류·선별
def classify(title, market):
    t = title or ''
    if market == 'kr':
        for cat, kws in KR_KW:
            for kw in kws:
                if kw in t:
                    return cat
        return '기타'
    for cat, rx in EN_RE:
        if rx.search(t):
            return cat
    return '기타'


def is_spam(title, market):
    t = title or ''
    if len(t) < 14:
        return True
    if market == 'kr':
        return bool(KR_SPAM.search(t))
    return bool(EN_SPAM.search(t))


def norm_title(t):
    s = clean(t).lower()
    s = re.sub(r'\([^)]{0,24}\)', ' ', s)          # (NVDA) 같은 괄호 제거
    s = re.sub(r'[^0-9a-z가-힣 ]+', ' ', s)
    s = re.sub(r'\s+', ' ', s).strip()
    return s


def dup(a, b):
    if not a or not b:
        return False
    if a == b:
        return True
    if len(a) > 12 and (a in b or b in a):
        return True
    return SequenceMatcher(None, a, b).ratio() > 0.87


GENERIC_TOK = {'주식', '지분', '매수', '매도', '실적', '계약', '공시', '발표', '확대', '상승', '하락',
               '전망', '시장', '투자', '공급', '수주', '목표', '주가', '기업', '회사', '오늘', '내년',
               '올해', '관련', '대한', '위해', '통해', '따라', '라며', '한다', '있다', '없다', '가능',
               '이번', '지난', '최근', '대표', '사장', '예정', '결정', '나서', '계획', '추진'}


def title_tokens(t):
    s = clean(t).lower()
    s = re.sub(r'[^0-9a-z가-힣 ]+', ' ', s)
    return {w for w in s.split() if len(w) >= 2 and w not in GENERIC_TOK}


def story_dup(a, b):
    if dup(norm_title(a), norm_title(b)):
        return True
    ta, tb = title_tokens(a), title_tokens(b)
    if not ta or not tb:
        return False
    inter = ta & tb
    small = min(len(ta), len(tb))
    return len(inter) >= 3 and len(inter) / small >= 0.3


# KR 회사명 경계 검사 — '피노'가 '피노바이오'에 걸리는 오탐 방지
PARTICLES = set('은는이가을를의에도와과로만보다부터까지라고라는에서에게한테으로써야랑')


def kr_name_hit(title, name):
    if not name:
        return False
    i = title.find(name)
    while i >= 0:
        j = i + len(name)
        nxt = title[j] if j < len(title) else ''
        prv = title[i - 1] if i > 0 else ''
        # 앞 글자가 한글이면 더 긴 단어의 일부(예: 글로벌에스엠 ⊃ 에스엠)
        prev_ok = not prv or not ('가' <= prv <= '힣') or prv in PARTICLES
        nxt_ok = not nxt or not ('가' <= nxt <= '힣') or nxt in PARTICLES
        if prev_ok and nxt_ok:
            return True
        i = title.find(name, i + 1)
    return False


SUFFIX = re.compile(
    r'\b(inc|inc\.|corp|corp\.|corporation|company|co\.|co|ltd|ltd\.|limited|llc|plc|holdings?|'
    r'group|technologies|technology|systems|industries|international|enterprises|ventures|'
    r'n\.?v\.?|s\.?a\.?|a\.?g\.?|se|reit|trust|class [a-z]|common stock|ordinary shares)\b\.?', re.I)
COMMON_WORD_NAMES = {'here', 'now', 'one', 'all', 'it', 'on', 'a', 'us', 'go', 'up', 'sail', 'zoom',
                     'next', 'open', 'core', 'arm', 'meta', 'gap', 'unit', 'life', 'real', 'true', 'wise'}


def us_name_phrase(name):
    s = clean(name)
    s = re.sub(r'\s*\(.*?\)\s*', ' ', s)
    s = re.sub(r',\s*(Inc|Corp|LLC|Ltd)\.?.*$', '', s, flags=re.I)
    s = SUFFIX.sub(' ', s)
    s = re.sub(r'\s+', ' ', s).strip(' ,.')
    toks = [t for t in s.split() if len(t) > 1]
    if not toks:
        return ''
    if len(toks) == 1:
        return toks[0]
    return ' '.join(toks[:3])


def us_relevant(title, ticker, phrase):
    t = ' ' + clean(title) + ' '
    if re.search(r'(?<![A-Za-z0-9])' + re.escape(ticker) + r'(?![A-Za-z0-9])', t):
        return True
    if phrase and len(phrase) >= 4:
        low_t, low_p = t.lower(), phrase.lower()
        if low_p in low_t:
            return True
        # 이름 첫 단어가 너무 흔한 단어면 통과시키지 않는다
        first = low_p.split()[0]
        if len(low_p.split()) == 1 and (first in COMMON_WORD_NAMES or len(first) < 5):
            return False
    return False


def recency_bonus(d):
    if not d:
        return 0
    days = (TODAY - d).days
    if days < 0:
        return 2
    if days <= 2:
        return 5
    if days <= 5:
        return 4
    if days <= 10:
        return 3
    if days <= 21:
        return 2
    if days <= 45:
        return 1
    return 0


SEC_ITEM = {
    '1.01': ('중요 계약 체결', '수주'), '1.02': ('중요 계약 종료', '수주'),
    '1.03': ('파산·법정관리', '규제·리스크'),
    '2.01': ('자산 취득·처분 완료', 'M&A'), '2.02': ('분기·연간 실적 발표', '실적'),
    '2.03': ('신규 채무 발생', 'M&A'), '2.04': ('채무 불이행', '규제·리스크'),
    '2.05': ('구조조정 비용', '규제·리스크'), '2.06': ('자산 손상', '규제·리스크'),
    '3.01': ('상장 유지 요건 미달 통지', '규제·리스크'), '3.02': ('미등록 주식 매도', 'M&A'),
    '4.01': ('회계법인 변경', '규제·리스크'), '4.02': ('재무제표 신뢰 불가', '규제·리스크'),
    '5.01': ('지배권 변경', 'M&A'), '5.02': ('임원·이사 선임·사임', '기타'),
    '5.03': ('정관·회계연도 변경', '기타'), '5.07': ('주주총회 표결 결과', '기타'),
    '7.01': ('Reg FD 공시', '기타'), '8.01': ('기타 중요 사건', '기타'),
    '9.01': ('재무제표·첨부 문서', '기타'),
}
SEC_PRIORITY = ['2.02', '1.01', '2.01', '1.03', '2.04', '2.05', '2.06', '4.02', '3.01',
                '5.01', '1.02', '2.03', '5.02', '8.01', '7.01', '5.03', '5.07', '3.02', '4.01', '9.01']


def sec_events():
    """EDGAR full-text search로 최근 8-K·6-K를 한 번에 받아 CIK별로 묶는다."""
    cache = os.path.join(CACHE, 'sec_events.json')
    if os.path.exists(cache) and (time.time() - os.path.getmtime(cache)) < 86400 * 0.5:
        try:
            with open(cache) as f:
                return json.load(f)
        except Exception:
            pass
    windows = []
    for form, span, nwin in (('8-K', 30, 3), ('6-K', 45, 2)):
        for k in range(nwin):
            end = TODAY - dt.timedelta(days=k * span)
            start = end - dt.timedelta(days=span - 1)
            windows.append((form, start, end))
    by_cik = {}
    for form, start, end in windows:
        base = ('https://efts.sec.gov/LATEST/search-index?forms=%s&dateRange=custom'
                '&startdt=%s&enddt=%s&size=100' % (form, ymd(start), ymd(end)))
        got, total = 0, None
        for page in range(0, 100):
            raw = F.get(base + '&from=%d' % (page * 100), 'sec_fts', ua=UA_SEC)
            if not raw:
                break
            try:
                d = json.loads(raw)
            except Exception:
                break
            hits = d.get('hits', {}).get('hits', [])
            tot = d.get('hits', {}).get('total', {})
            if total is None:
                total = tot.get('value', 0)
            if not hits:
                break
            for h in hits:
                src = h.get('_source') or {}
                ciks = src.get('ciks') or []
                if not ciks:
                    continue
                adsh = src.get('adsh') or ''
                _id = h.get('_id') or ''
                doc = _id.split(':', 1)[1] if ':' in _id else ''
                items = src.get('items') or []
                by_cik.setdefault(str(int(ciks[0])), []).append({
                    'form': form, 'date': src.get('file_date') or '', 'items': items,
                    'adsh': adsh, 'doc': doc,
                })
            got += len(hits)
            if total and got >= total:
                break
            time.sleep(0.08)
        if F.verbose:
            log('   SEC %s %s~%s : %s건' % (form, ymd(start), ymd(end), got))
    os.makedirs(CACHE, exist_ok=True)
    with open(cache, 'w') as f:
        json.dump(by_cik, f)
    return by_cik


def sec_items_for(name, cik, events, limit=2):
    if not cik or not events:
        return []
    lst = events.get(str(int(cik))) or []
    if not lst:
        return []
    out, seen = [], set()
    def rank(e):
        its = e.get('items') or []
        best = min([SEC_PRIORITY.index(i) for i in its if i in SEC_PRIORITY] or [99])
        return (best, -int((parse_date(e.get('date')) or TODAY).toordinal()))
    for e in sorted(lst, key=rank):
        its = [i for i in (e.get('items') or []) if i in SEC_ITEM]
        if e.get('form') == '8-K':
            if not its:
                continue
            prim = sorted(its, key=lambda i: SEC_PRIORITY.index(i) if i in SEC_PRIORITY else 99)[0]
            label, cat = SEC_ITEM[prim]
            title = '8-K %s — %s' % (prim, label)
            if len(its) > 1:
                title += ' (항목 ' + ', '.join(its) + ')'
        else:
            label, cat = '해외사업자 수시공시', '기타'
            title = '6-K — ' + label
        d = parse_date(e.get('date'))
        key = (title, ymd(d) if d else '')
        if key in seen:
            continue
        seen.add(key)
        cik_i = int(cik)
        url = 'https://www.sec.gov/Archives/edgar/data/%d/%s/%s' % (
            cik_i, (e.get('adsh') or '').replace('-', ''), e.get('doc') or '')
        if not e.get('doc'):
            url = 'https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=%010d&type=%s' % (cik_i, e.get('form'))
        summ = 'EDGAR 접수 %s' % (ymd(d) if d else '—')
        if e.get('items'):
            summ += ' · 보고 항목 ' + ', '.join(e['items'])
        summ += ' · 원문 %s' % (e.get('doc') or 'EDGAR 제출 문서')
        # 8-K 항목의 중요도(2.02 실적 > 1.01 계약 > 5.02 인사)를 점수에 반영
        pr = SEC_PRIORITY.index(prim) if e.get('form') == '8-K' and prim in SEC_PRIORITY else 9
        bonus = {0: 4, 1: 3, 2: 3, 3: 2, 4: 2, 5: 2, 6: 2, 7: 2}.get(pr, 0)
        out.append({'title': title, 'url': url, 'source': 'SEC EDGAR', 'date': ymd(d) if d else '',
                    'summary': summ, 'kind': 'sec', 'type': '공시', 'cat': cat,
                    'score': 6 + recency_bonus(d) + bonus})
        if len(out) >= limit:
            break
    return out


# ---------------------------------------------------------------- 종목별 수집
def gather_kr(code, name):
    cands = []
    for it in naver_news(code):
        if not (kr_name_hit(it['title'], name) or kr_name_hit(it.get('summary') or '', name)):
            continue
        cands.append(_cand(it, 'kr', name=name, code=code, boost_name=True, base=2))
    for it in naver_disclosure(code):
        cands.append(_cand(it, 'kr', name=name, code=code, boost_name=False, base=0, force_type='공시'))
    for it in google_news('"%s" when:90d' % name.replace('"', ''), 'ko', 90):
        if not kr_name_hit(it['title'], name):
            continue
        cands.append(_cand(it, 'kr', name=name, code=code, boost_name=True, base=0))
    return finalize(cands, name, 'kr')


def gather_us(ticker, name, cik, events):
    cands = []
    phrase = us_name_phrase(name)
    for it in yahoo_rss(ticker):
        if not us_relevant(it['title'], ticker, phrase):
            continue
        cands.append(_cand(it, 'us', name=name, code=ticker, boost_name=True, base=2))
    q = '"%s" when:21d' % (phrase or ticker)
    for it in google_news(q, 'en', 21):
        if not us_relevant(it['title'], ticker, phrase):
            continue
        cands.append(_cand(it, 'us', name=name, code=ticker, boost_name=True, base=0))
    for it in sec_items_for(name, cik, events):
        it['type'] = '공시'
        it['cat'] = it.get('cat') or '기타'
        it['score'] = it.get('score', 6)
        cands.append(it)
    return finalize(cands, name, 'us')


def _cand(it, market, name, code, boost_name=True, base=0, force_type=None):
    title = it['title']
    d = parse_date(it['date'])
    cat = classify(title, market)
    typ = force_type or ('공시' if it.get('kind') == 'kr_disc' else None)
    if not typ:
        src = it.get('source') or ''
        if market == 'us' and src in TIER1:
            typ = '외신'
        elif market == 'us' and it.get('kind') == 'gnews':
            typ = '외신' if src_tier(src) >= 3 else '뉴스'
        else:
            typ = '뉴스'
    score = CAT_W.get(cat, 1) + base + src_tier(it.get('source')) + recency_bonus(d)
    if force_type == '공시':
        score += 1
    if boost_name:
        nm = name
        if market == 'kr':
            if kr_name_hit(title, nm):
                score += 1
        else:
            if re.search(r'(?<![A-Za-z0-9])' + re.escape(code) + r'(?![A-Za-z0-9])', title):
                score += 1
    # 국내 공시는 정형 잡음(지분 변동 보고 등)을 낮춘다
    if it.get('kind') == 'kr_disc':
        if re.search(r'소유상황|임원·주요주주|주식등의대량보유|의결권|사업보고서|반기보고서|분기보고서|감사보고서|'
                     r'가격제한폭|주식선물|신용거래|주식처분|주식취득|주주총회소집|대표이사변경|'
                     r'본점소재지|정관변경|공시의무|조회공시|지분율', title):
            score -= 4
        if re.search(r'잠정|공급계약|단일판매|수주|소송|횡령|배임|합병|분할|영업정지|회생|감자', title):
            score += 2
        if '종속회사' in title:
            score -= 2
    return {'type': typ, 'cat': cat, 'title': title, 'url': it.get('url') or '',
            'source': it.get('source') or '', 'date': it.get('date') or '',
            'summary': it.get('summary') or '', 'score': score}


def finalize(cands, name, market):
    max_news = 150 if market == 'kr' else 120
    max_disc = 300 if market == 'kr' else 210
    pool = []
    for c in cands:
        if not c.get('title') or not c.get('url'):
            continue
        if c.get('type') != '공시' and is_spam(c['title'], market):
            continue
        d = parse_date(c.get('date'))
        if not d:
            continue
        age = (TODAY - d).days
        limit = max_disc if c.get('type') == '공시' else max_news
        if age > limit or age < -2:
            continue
        pool.append(c)
    # 중복 제거(점수 높은 것 유지)
    pool.sort(key=lambda c: (-c['score'], c.get('date') or ''), reverse=False)
    kept = []
    for c in pool:
        if any(story_dup(c['title'], k['title']) for k in kept):
            continue
        kept.append(c)
    # 카테고리·유형 과점 제한
    picked, catn, typen = [], {}, {}
    for c in kept:
        if len(picked) >= MAX_ITEMS:
            break
        n = catn.get(c['cat'], 0)
        if n >= MAX_PER_CAT:
            continue
        m = typen.get(c['type'], 0)
        if c['type'] == '공시' and m >= 2:
            continue
        catn[c['cat']] = n + 1
        typen[c['type']] = m + 1
        picked.append(c)
    # 표시 순서: 점수 → 날짜
    picked.sort(key=lambda c: (-c['score'], c.get('date') or ''))
    # 수시공시가 있으면 최소 1건은 남긴다(뉴스에 밀리지 않도록)
    if picked and not any(c['type'] == '공시' for c in picked):
        best_disc = next((c for c in kept if c['type'] == '공시' and c['score'] >= 7), None)
        if best_disc and best_disc not in picked:
            picked[-1] = best_disc
            picked.sort(key=lambda c: (-c['score'], c.get('date') or ''))
    items = []
    for c in picked:
        item = {'y': c['type'], 'c': c['cat'], 'd': c['date'], 's': c['source'],
                't': c['title'], 'u': c['url'], 'm': c['summary']}
        items.append({k: v for k, v in item.items() if v not in ('', None)})
    return items


def analyze(items):
    if not items:
        return None
    by_type, by_cat, srcs, dates = {}, {}, {}, []
    for it in items:
        by_type[it['y']] = by_type.get(it['y'], 0) + 1
        by_cat[it['c']] = by_cat.get(it['c'], 0) + 1
        s = it.get('s') or ''
        if s:
            srcs[s] = srcs.get(s, 0) + 1
        if it.get('d'):
            dates.append(it['d'])
    top_src = [k for k, _ in sorted(srcs.items(), key=lambda kv: (-kv[1], kv[0]))[:4]]
    cx = [i for i, it in enumerate(items) if it['c'] in ('수주', '신제품', 'M&A')][:2]
    rk = [i for i, it in enumerate(items) if it['c'] == '규제·리스크'][:2]
    return {
        'n': len(items),
        'ty': by_type,
        'ct': by_cat,
        'src': top_src,
        'latest': max(dates) if dates else '',
        'oldest': min(dates) if dates else '',
        'cx': cx,
        'rk': rk,
    }


# ---------------------------------------------------------------- 샤딩·출력
BUCKETS = 64


def bucket(key, market):
    """티커 글자코드 합 % 64 — 두 시장 모두 고른 크기(≈100~250KB)의 샤드로 나눈다."""
    k = str(key).upper()
    return '%02d' % (sum(ord(ch) for ch in k) % BUCKETS)


def company_key(ticker, market):
    return str(ticker).upper()


def load_kr():
    with open(os.path.join(DATA, 'companies-kr.json')) as f:
        d = json.load(f)
    out = []
    for code, v in d.items():
        name = clean(v.get('name'))
        if name:
            out.append((code, name))
    return out


def sec_ticker_ciks():
    """SEC company_tickers.json — 티커→CIK 보조 색인(ADR 등 큐레이션 종목 보충)."""
    cache = os.path.join(CACHE, 'sec_tickers.json')
    if os.path.exists(cache) and (time.time() - os.path.getmtime(cache)) < 86400 * 7:
        try:
            with open(cache, encoding='utf-8') as f:
                return json.load(f)
        except Exception:
            pass
    raw = F.get('https://www.sec.gov/files/company_tickers.json', 'sec_tickers', ua=UA_SEC)
    out = {}
    if raw:
        try:
            d = json.loads(raw)
            for v in d.values():
                t = str(v.get('ticker') or '').upper()
                if t:
                    out[t] = int(v.get('cik_str') or 0)
        except Exception:
            out = {}
    os.makedirs(CACHE, exist_ok=True)
    with open(cache, 'w', encoding='utf-8') as f:
        json.dump(out, f)
    return out


def load_us(cikmap):
    """company-data.js의 usAll(SPAC·유닛·워런트·라이트·트러스트 제외) + 큐레이션 ADR."""
    path = os.path.join(DATA, 'company-data.js')
    with open(path, encoding='utf-8') as f:
        s = f.read()
    head = 'window.SRS_REAL='
    j = s.index(head) + len(head)
    obj, _ = json.JSONDecoder().raw_decode(s[j:])
    skip = {'spac', 'unit', 'warrant', 'right', 'trust'}
    et = obj['meta'].get('entityTypes', {})
    seen, out = set(), []
    for t, v in obj['usAll'].items():
        e = et.get(t) or {}
        if e.get('type') in skip:
            continue
        nm = clean(v.get('name') or '')
        if not nm:
            continue
        cik = v.get('cik') or cikmap.get(t.upper()) or 0
        out.append((t, nm, cik))
        seen.add(t.upper())
    # 큐레이션 ADR(TSM·SAP·NVO 등) — usAll에 없어도 뉴스는 수집한다
    for t, v in (obj.get('companies') or {}).items():
        if str(t).isdigit() or t.upper() in seen:
            continue
        nm = clean(v.get('nameEn') or v.get('name') or '')
        if not nm:
            continue
        out.append((t, nm, cikmap.get(t.upper()) or 0))
        seen.add(t.upper())
    return out


def write_shards(rows, market, meta):
    """rows: list of (key, record). bucket 단위로 파일을 쓴다."""
    os.makedirs(os.path.join(OUT, market), exist_ok=True)
    groups = {}
    for key, rec in rows:
        groups.setdefault(bucket(key, market), {})[company_key(key, market)] = rec
    written = []
    for b, obj in sorted(groups.items()):
        path = os.path.join(OUT, market, b + '.json')
        payload = {'m': meta, 'c': obj}
        with open(path, 'w', encoding='utf-8') as f:
            json.dump(payload, f, ensure_ascii=False, separators=(',', ':'))
        written.append((path, len(obj), os.path.getsize(path)))
    return written


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--market', default='all', choices=['kr', 'us', 'all'])
    ap.add_argument('--workers', type=int, default=6)
    ap.add_argument('--limit', type=int, default=0)
    ap.add_argument('--offset', type=int, default=0)
    ap.add_argument('--budget', type=int, default=0, help='이번 실행의 처리 시간 상한(초). 0=제한 없음')
    ap.add_argument('--only', default='', help='쉼표로 구분한 종목코드/티커 (디버그)')
    ap.add_argument('--verbose', action='store_true')
    ap.add_argument('--no-sec', action='store_true')
    ap.add_argument('--fresh', action='store_true', help='원응답 캐시 무시')
    args = ap.parse_args()

    global F
    F = Fetcher(workers=args.workers, verbose=args.verbose)
    if args.fresh and os.path.isdir(CACHE):
        import shutil
        shutil.rmtree(CACHE, ignore_errors=True)
    os.makedirs(CACHE, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    started = dt.datetime.now()

    events = {}
    cikmap = {}
    if args.market in ('us', 'all'):
        try:
            cikmap = sec_ticker_ciks()
            log('· SEC 티커 색인 %d개' % len(cikmap))
        except Exception as e:
            log('  SEC 티커 색인 실패:', e)
    if args.market in ('us', 'all') and not args.no_sec:
        log('· SEC EDGAR 8-K/6-K 색인 수집 …')
        try:
            events = sec_events()
            log('  CIK %d개 · 수시공시 %d건' % (len(events), sum(len(v) for v in events.values())))
        except Exception as e:
            log('  SEC 색인 실패:', e)
            F.blocked['efts.sec.gov'] = 'SEC FTS 오류: %s' % e

    meta = {'g': started.strftime('%Y-%m-%dT%H:%M'), 'src': [
        '네이버금융 종목뉴스', '네이버금융 공시(KOSCOM)', 'Google News RSS(ko)', 'Yahoo Finance RSS',
        'Google News RSS(en)', 'SEC EDGAR full-text(8-K·6-K)']}
    cov = {}

    for market in (['kr'] if args.market == 'kr' else ['us'] if args.market == 'us' else ['kr', 'us']):
        if market == 'kr':
            targets = load_kr()
        else:
            targets = load_us(cikmap)
        if args.only:
            want = set(x.strip().upper() for x in args.only.split(',') if x.strip())
            targets = [t for t in targets if str(t[0]).upper() in want]
        if args.offset:
            targets = targets[args.offset:]
        if args.limit:
            targets = targets[:args.limit]
        # 이어받기: 이미 처리한 종목은 건너뛴다(원응답도 캐시되어 재실행이 빠름)
        state_path = os.path.join(CACHE, 'state_%s.json' % market)
        state = {'rows': {}}
        if os.path.exists(state_path) and not args.fresh:
            try:
                with open(state_path, encoding='utf-8') as f:
                    state = json.load(f)
            except Exception:
                state = {'rows': {}}
        rows_map = state.get('rows') or {}
        todo = [t for t in targets if str(t[0]).upper() not in rows_map]
        log('· %s 대상 %d종목 (이미 처리 %d · 남은 %d, workers=%d)' %
            (market, len(targets), len(targets) - len(todo), len(todo), args.workers))
        if args.budget and todo:
            per = 0.75 / max(1, args.workers) * 3.0
            cap = int(args.budget / max(per, 0.2)) + 5
            todo = todo[:cap]
            log('  시간 예산 %ds → 이번 실행 %d종목' % (args.budget, len(todo)))

        rows, done, with_items, item_total = [], 0, 0, 0
        lock = threading.Lock()

        def work(t):
            if market == 'kr':
                code, name = t
                key = code
                try:
                    items = gather_kr(code, name)
                except Exception as e:
                    if args.verbose:
                        log('  !', code, name, e)
                    items = []
                rec_name = name
                cik = 0
            else:
                ticker, name, cik = t
                key = ticker
                try:
                    items = gather_us(ticker, name, cik, events)
                except Exception as e:
                    if args.verbose:
                        log('  !', ticker, name, e)
                    items = []
                rec_name = name
            a = analyze(items)
            rec = {'n': rec_name, 'items': items}
            if a:
                rec['a'] = a
            else:
                rec['e'] = 1
            return key, rec

        t0 = time.time()
        budget_hit = False
        with cf.ThreadPoolExecutor(max_workers=args.workers) as ex:
            futs = {ex.submit(work, t): t for t in todo}
            for fut in cf.as_completed(futs):
                try:
                    key, rec = fut.result()
                except Exception as e:
                    continue
                with lock:
                    rows.append((key, rec))
                    rows_map[key] = rec
                    done += 1
                    if rec['items']:
                        with_items += 1
                        item_total += len(rec['items'])
                    if done % 200 == 0 or done == len(todo):
                        el = time.time() - t0
                        rate = done / max(el, 1e-6)
                        log('  %s %d/%d · 보유 %d종목/%d건 · %.1f/s' %
                            (market, done, len(todo), with_items, item_total, rate))
                if args.budget and (time.time() - t0) > args.budget:
                    budget_hit = True
                    for f in futs:
                        f.cancel()
                    break
        log('  %s 진행: 이번 %d종목 중 %d종목에 자료(%d건)%s' %
            (market, len(todo), with_items, item_total, ' · 시간 예산 도달, 다음 실행에서 이어짐' if budget_hit else ''))
        state = {'rows': rows_map, 'updated': dt.datetime.now().strftime('%Y-%m-%dT%H:%M')}
        tmp_state = state_path + '.tmp'
        with open(tmp_state, 'w', encoding='utf-8') as f:
            json.dump(state, f, ensure_ascii=False)
        os.replace(tmp_state, state_path)
        ordered = [(str(t[0]).upper(), rows_map[str(t[0]).upper()]) for t in targets
                   if str(t[0]).upper() in rows_map]
        with_items = sum(1 for _, rec in ordered if rec.get('items'))
        item_total = sum(len(rec.get('items') or []) for _, rec in ordered)
        written = write_shards(ordered, market, meta)
        log('  샤드 %d개 기록 (%.1fMB)' % (len(written), sum(w[2] for w in written) / 1e6))
        cov[market] = {
            'targets': len(targets), 'processed': len(ordered), 'withItems': with_items, 'items': item_total,
            'empty': len(targets) - with_items,
            'shards': {os.path.basename(w[0]): w[1] for w in written},
            'bytes': sum(w[2] for w in written),
        }

    meta_out = {
        'generatedAt': started.strftime('%Y-%m-%dT%H:%M:%S'),
        'sources': meta['src'],
        'stats': F.stats,
        'blocked': F.blocked,
        'coverage': cov,
        'note': '실제 응답이 온 기사·공시만 저장했습니다. 요약이 없는 항목은 요약 없이(원문 링크만) 저장했습니다.',
    }
    with open(os.path.join(OUT, 'meta.json'), 'w', encoding='utf-8') as f:
        json.dump(meta_out, f, ensure_ascii=False, indent=1)
    log('\n=== 수집 통계 ===')
    for k, v in sorted(F.stats.items()):
        log('  %-16s ok %-6d fail %-4d' % (k, v['ok'], v['fail']))
    if F.blocked:
        log('  차단·불가:')
        for k, v in F.blocked.items():
            log('    %s — %s' % (k, v))
    for m, c in cov.items():
        log('  %s: %d/%d 종목 · %d건 · %.1fMB' % (m, c['withItems'], c['targets'], c['items'], c['bytes'] / 1e6))
    log('  소요 %.1f분' % ((dt.datetime.now() - started).total_seconds() / 60))


if __name__ == '__main__':
    main()
