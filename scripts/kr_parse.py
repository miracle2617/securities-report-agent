#!/usr/bin/env python3
"""Naver Finance(navercomp.wisereport.co.kr) 기업개요 페이지 파서.

소스(모두 공개·키 불필요)
  · c1010001.aspx : 기업개요(사업 설명 원문) · 시세·시가총액·투자지표(PER/PBR/EV·EBITDA 등)
  · ajax/cF1001.aspx : 주요재무정보 — 연간 3개년 + 최근 분기 재무제표(자산·부채·자본·현금흐름 포함)
  · m.stock.naver.com/api/stock/{code}/integration : 동일업종 피어 · 컨센서스 · 증권사 리포트 목록

값은 페이지에 적힌 그대로만 옮긴다. 없는 값은 None(미확인). 추정·보간 없음.
"""
import re
import json
from bs4 import BeautifulSoup

NA = {'', '-', 'N/A', 'n/a', '해당없음', '자료없음'}


def num(v):
    if v is None:
        return None
    if isinstance(v, (int, float)):
        return float(v)
    s = str(v).replace(',', '').replace('원', '').replace('배', '').replace('%', '').strip()
    s = s.replace('−', '-').replace('▲', '').replace('▼', '')
    if s in NA:
        return None
    s = re.sub(r'\s+', '', s)
    if s in NA:
        return None
    try:
        return float(s)
    except Exception:
        return None


def clean(v):
    if v is None:
        return None
    s = re.sub(r'\s+', ' ', str(v)).strip()
    return s if s and s not in NA else None


def _rows(table):
    """[[cell_text,...], ...] — rowspan/colspan은 무시하고 텍스트만."""
    out = []
    for tr in table.find_all('tr'):
        cells = [re.sub(r'\s+', ' ', c.get_text(' ', strip=True)).strip()
                 for c in tr.find_all(['th', 'td'])]
        if cells:
            out.append(cells)
    return out


def _kv_table(table):
    """rowheader → value 텍스트 (첫 두 칸 기준)."""
    out = {}
    for cells in _rows(table):
        if len(cells) >= 2 and cells[0] not in out:
            out[cells[0]] = cells[1]
    return out


def parse_overview(soup):
    """기업개요 제목 뒤의 목록(사업 설명 원문)."""
    h = None
    for tag in soup.find_all(['h5', 'h4', 'h3', 'strong']):
        if tag.get_text(strip=True) == '기업개요':
            h = tag
            break
    if h is None:
        return [], None
    node = h
    bullets = []
    basis = None
    for _ in range(40):
        node = node.find_next()
        if node is None:
            break
        t = node.get_text(strip=True)
        if node.name in ('h5', 'h4', 'h3') and t and t != '기업개요':
            break
        if node.name == 'p' and t.startswith('[기준'):
            basis = t.strip('[]')
        if node.name == 'li':
            s = clean(node.get_text(' ', strip=True))
            if s and len(s) > 8:
                bullets.append(s)
    return bullets[:8], basis


def parse_quote(soup):
    """시세정보 표 → 가격·시총·52주·외국인·주식수."""
    out = {}
    for t in soup.find_all('table'):
        cells = t.get_text(' ', strip=True)
        if '시가총액' in cells and '52Weeks' in cells:
            kv = _kv_table(t)
            price_txt = kv.get('주가/전일대비/수익률', '')
            m = re.search(r'([\d,]+)\s*원', price_txt)
            if m:
                out['price'] = num(m.group(1))
            hw = kv.get('52Weeks 최고/최저', '')
            m = re.findall(r'([\d,]+)\s*원', hw)
            if len(m) >= 2:
                out['high52'], out['low52'] = num(m[0]), num(m[1])
            cap = clean(kv.get('시가총액'))
            if cap:
                out['marketCap'] = cap.replace('원', '').strip()
            for key, field in [('외국인지분율', 'foreignRate'), ('발행주식수/유동비율', 'sharesRaw')]:
                v = kv.get(key)
                if v:
                    mm = re.match(r'([\d,]+)\s*주', v)
                    if field == 'sharesRaw' and mm:
                        out['shares'] = num(mm.group(1))
                    elif field == 'foreignRate':
                        out['foreignRate'] = v.split('/')[0].strip()
            out['beta'] = num(kv.get('52주베타'))
            ret = kv.get('수익률(1M/3M/6M/1Y)')
            if ret:
                out['returns'] = ret
            break
    return out


def parse_indicators(soup):
    """주요지표 표 — PER·PBR·PCR·EV/EBITDA·EPS·BPS·EBITDA·DPS·배당수익률 (A열 우선)."""
    out = {}
    for t in soup.find_all('table'):
        head = t.get_text(' ', strip=True)[:20]
        if '주요지표' not in head:
            continue
        rows = _rows(t)
        for cells in rows:
            if len(cells) < 2:
                continue
            k = cells[0]
            v = cells[1]
            if k == 'PER':
                out['per'] = num(v)
            elif k == 'PBR':
                out['pbr'] = num(v)
            elif k == 'PCR':
                out['pcr'] = num(v)
            elif k == 'EV/EBITDA':
                out['evEbitda'] = num(v)
            elif k == 'EPS':
                out['eps'] = num(v)
            elif k == 'BPS':
                out['bps'] = num(v)
            elif k == 'EBITDA':
                out['ebitdaRaw'] = clean(v)
            elif k == '현금DPS':
                out['dps'] = num(v)
            elif k == '현금배당수익률':
                out['divYield'] = num(v)
        break
    return out


def parse_consensus(soup):
    """투자의견 컨센서스 표 — 목표주가·투자의견·추정기관수."""
    out = {}
    for t in soup.find_all('table'):
        txt = t.get_text(' ', strip=True)
        if '투자의견' in txt and '목표주가' in txt:
            rows = _rows(t)
            header, values = None, None
            for cells in rows:
                if '투자의견' in cells and '목표주가(원)' in cells:
                    header = cells
                elif header and any(c.replace(',', '').replace('.', '').isdigit() for c in cells):
                    values = cells
                    break
            if header and values:
                d = dict(zip(header, values))
                out['recommMean'] = clean(d.get('투자의견'))
                out['priceTargetMean'] = clean(d.get('목표주가(원)'))
                out['analystCount'] = num(d.get('추정기관수'))
            break
    return out


def parse_financials(html):
    """ajax/cF1001.aspx → 연간·분기 주요재무정보."""
    soup = BeautifulSoup(html, 'lxml')
    table = None
    for t in soup.find_all('table'):
        if '매출액' in t.get_text() and '자산총계' in t.get_text():
            table = t
            break
    if table is None:
        return None
    rows = _rows(table)
    # 헤더: 연도/월 (IFRS연결) — 두 번째 행이 실제 기간
    cols, col_kind = [], []
    for cells in rows[:4]:
        if any(re.match(r'^\d{4}/\d{2}', c) for c in cells):
            q_started = False
            for c in cells:
                m = re.match(r'^(\d{4})/(\d{2})', c)
                if not m:
                    continue
                y, mo = m.group(1), m.group(2)
                is_e = '(E)' in c
                if mo != '12':
                    q_started = True
                cols.append(y + ('E' if is_e else ''))
                col_kind.append('Q' if q_started else 'A')
            break
    if not cols:
        return None
    n = len(cols)
    data = {}
    for cells in rows:
        if len(cells) < 2:
            continue
        label = cells[0]
        if label in ('주요재무정보',) or label.startswith('20'):
            continue
        vals = [num(c) for c in cells[1:1 + n]]
        if len(vals) < n:
            vals += [None] * (n - len(vals))
        if label not in data:
            data[label] = vals
    def series(label):
        return data.get(label, [None] * n)
    annual_idx = [i for i, k in enumerate(col_kind) if k == 'A']
    q_idx = [i for i, k in enumerate(col_kind) if k == 'Q']
    def pick(label, idx):
        s = series(label)
        return [s[i] for i in idx]
    ann_cols = [cols[i] for i in annual_idx]
    q_cols = [cols[i] for i in q_idx]
    fin = {
        'cols': ann_cols,
        'consensus': [c.endswith('E') for c in ann_cols],
        'unit': '억원',
        'revenue': pick('매출액', annual_idx),
        'op': pick('영업이익', annual_idx),
        'net': pick('당기순이익', annual_idx),
        'opm': pick('영업이익률', annual_idx),
        'npm': pick('순이익률', annual_idx),
        'roe': pick('ROE(%)', annual_idx),
        'roa': pick('ROA(%)', annual_idx),
        'debt': pick('부채비율', annual_idx),
        'eps': pick('EPS(원)', annual_idx),
        'per': pick('PER(배)', annual_idx),
        'pbr': pick('PBR(배)', annual_idx),
        'bps': pick('BPS(원)', annual_idx),
        'div': pick('현금배당수익률', annual_idx),
        'dps': pick('현금DPS(원)', annual_idx),
        'equity': pick('자본총계', annual_idx),
        'assets': pick('자산총계', annual_idx),
        'liab': pick('부채총계', annual_idx),
        'cashOp': pick('영업활동현금흐름', annual_idx),
        'cashInv': pick('투자활동현금흐름', annual_idx),
        'cashFin': pick('재무활동현금흐름', annual_idx),
        'capex': pick('CAPEX', annual_idx),
        'fcf': pick('FCF', annual_idx),
        'source': '네이버금융 집계(FnGuide) · DART 미대조',
    }
    quarterly = None
    if q_idx:
        quarterly = {
            'cols': q_cols,
            'revenue': pick('매출액', q_idx), 'op': pick('영업이익', q_idx),
            'net': pick('당기순이익', q_idx), 'opm': pick('영업이익률', q_idx),
            'assets': pick('자산총계', q_idx), 'liab': pick('부채총계', q_idx),
            'equity': pick('자본총계', q_idx),
            'source': '네이버금융 집계(FnGuide) · 분기 순액기준',
        }
    return {'fin': fin, 'quarterly': quarterly}


PRODUCT_STOP = ('개발·생산', '개발, 생산', '생산·판매', '생산 및 판매', '제조·판매', '제조 및 판매')
LEAD = re.compile(r'주요\s*(사업|제품|서비스|매출)\s*(은|는|으로는|으로서는|에는)\s*')


def extract_products(bullets):
    """기업개요 원문에서 '주요 사업은 A, B, C이며' 형태만 뽑는다.

    문장에 명시된 명사만 옮긴다. 목록이 확인되지 않으면 빈 배열.
    """
    out = []
    for b in bullets:
        m = LEAD.search(b)
        if not m:
            continue
        tail = b[m.end():]
        tail = re.split(r'(이며|이고|이며,|으로|이다|임\.|\.|하며|하고)', tail)[0]
        parts = re.split(r'\s*(?:,|·|및|와|과)\s*', tail)
        for p in parts:
            p = p.strip(' .·')
            for stop in PRODUCT_STOP:
                if p.endswith(stop):
                    p = p[:-len(stop)].strip()
            if p in ('생산', '판매', '개발', '제조', '서비스', '사업'):
                continue
            if 1 < len(p) <= 40 and not p.startswith('(') and p not in out:
                out.append(p)
        if len(out) >= 2:
            break
    return out[:6]


LIST_TAIL = re.compile(r'([가-힣A-Za-z0-9()\s·,.&/+\-]{2,120}?)\s*(?:등을|등의|등)\s*(?:생산|판매|제조|공급|수출)')


def extract_from_print_sentence(bullets):
    """'A, B, C 등을 생산·판매' 문장에서 품목 목록만 뽑는다 (원문 표기 유지)."""
    for b in bullets:
        m = LIST_TAIL.search(b)
        if not m:
            continue
        head = m.group(1)
        head = re.sub(r'^(동사는|당사는|회사는|이 회사는)\s*', '', head)
        head = re.split(r'(생산|판매|제조|공급)(하고|하며|하는|함)', head)[0]
        parts = [p.strip(' .·') for p in re.split(r'\s*(?:,|·|및|와|과)\s*', head)]
        parts = [p for p in parts if 1 < len(p) <= 40 and p not in ('생산', '판매')]
        if len(parts) >= 2:
            return parts[:6]
    return []
    return out[:6]


def products_from_overview(bullets):
    got = extract_products(bullets)
    if got:
        return got
    return extract_from_print_sentence(bullets)


def parse_page(html, code):
    soup = BeautifulSoup(html, 'lxml')
    title = soup.title.get_text(strip=True) if soup.title else ''
    name = None
    m = re.search(r'기업개요\(([^)]+)\)', title)
    if m:
        name = m.group(1).strip()
    if not name:
        h1 = soup.find(['h1', 'h2'])
        if h1:
            name = h1.get_text(strip=True)
    bullets, basis = parse_overview(soup)
    quote = parse_quote(soup)
    ind = parse_indicators(soup)
    cons = parse_consensus(soup)
    return {
        'name': name, 'title': title, 'overview': bullets, 'overviewBasis': basis,
        'quote': quote, 'indicators': ind, 'consensus': cons,
        'isEtf': ('ETF' in title or 'ETN' in title) and '기업개요' not in html,
    }
