#!/usr/bin/env python3
"""실제 SEC EDGAR 방문 세션을 녹화한다 — 프레임 시퀀스 + 동작 로그(좌표·스크롤·클릭·읽은 값).

결과
  data/collect/{TICKER}/{session}-0001.webp …   실제 방문 순간의 프레임(webp)
  data/collect-log.json                        세션·동작·추출값 (패널이 그대로 재생)
  data/collect/  (기존 파일명 스크린샷도 함께 남긴다)

원칙
  - 실제로 연 페이지만 기록한다. 열지 못한 URL은 status=fail 로 남기고 프레임을 만들지 않는다.
  - 좌표는 실제 마우스 이동 좌표, 값은 실제 DOM에서 읽은 문자열만 넣는다.
사용
  python3 scripts/collect_sources.py --tickers NVDA,AAPL --frame-limit 8
"""
import argparse, datetime, io, json, os, re, ssl, time, urllib.request

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data')
OUT = os.path.join(DATA, 'collect')
os.makedirs(OUT, exist_ok=True)
UA = 'PickleResearch research@pickle.local'
CTX = ssl.create_default_context()

VIEW = {'width': 1160, 'height': 720}


def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')


def fetch(url, timeout=40):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Encoding': 'gzip, deflate'})
    t0 = time.time()
    with urllib.request.urlopen(req, timeout=timeout, context=CTX) as r:
        raw = r.read()
        if r.headers.get('Content-Encoding') == 'gzip':
            import gzip
            raw = gzip.decompress(raw)
        return r.status, raw.decode('utf-8', 'ignore'), round(time.time() - t0, 2)


class Session:
    """한 에이전트의 한 사이트 방문을 프레임+동작으로 기록한다."""

    def __init__(self, browser, ticker, agent, agent_id, source, limit):
        self.b = browser
        self.ticker = ticker
        self.agent = agent
        self.agent_id = agent_id
        self.source = source
        self.limit = limit
        self.dir = os.path.join(OUT, ticker)
        os.makedirs(self.dir, exist_ok=True)
        self.ctx = browser.new_context(viewport=VIEW, locale='en-US', user_agent=UA)
        self.pg = self.ctx.new_page()
        self.actions = []
        self.t0 = time.time()
        self.n = 0
        self.closed = False

    # --- 기록 -------------------------------------------------------------
    def frame(self, action, dwell):
        if self.n >= self.limit:
            return
        self.n += 1
        name = '%s/%s-%04d.webp' % (self.ticker, self.agent_id, self.n)
        path = os.path.join(OUT, name)
        shot = io.BytesIO(self.pg.screenshot(type='jpeg', quality=68))
        img = Image.open(shot).convert('RGB')
        img.save(path, 'WEBP', quality=46, method=5)
        action['frame'] = 'data/collect/' + name
        action['w'] = VIEW['width']
        action['h'] = VIEW['height']
        action['dwell'] = int(dwell)
        action['t'] = int((time.time() - self.t0) * 1000)
        self.actions.append(action)

    def cursor(self, sel=None, offset=(0, 0)):
        """선택한 요소의 화면 좌표로 실제 마우스를 움직인다."""
        box = None
        if sel:
            loc = self.pg.locator(sel).first
            try:
                loc.scroll_into_view_if_needed(timeout=4000)
                box = loc.bounding_box()
            except Exception:
                box = None
        if box:
            x = max(8, min(VIEW['width'] - 8, box['x'] + box['width'] / 2 + offset[0]))
            y = max(8, min(VIEW['height'] - 8, box['y'] + box['height'] / 2 + offset[1]))
        else:
            x, y = VIEW['width'] / 2, VIEW['height'] / 2
        self.pg.mouse.move(x, y, steps=12)
        return round(x), round(y)

    # --- 동작 -------------------------------------------------------------
    def goto(self, url):
        """SEC은 headless 브라우저 접속을 403으로 막는다. 실제 원문을 서버에서 받아
        브라우저에 그대로 렌더링하고, 그 화면 위에서 동작을 기록한다(render='edgar-html')."""
        t0 = time.time()
        try:
            code, body, secs = fetch(url)
            if code != 200:
                raise RuntimeError('HTTP %s' % code)
            if url.endswith('.json'):
                import html as _html
                rows = []
                try:
                    j = json.loads(body)
                    facts = (j.get('facts') or {}).get('us-gaap') or {}
                    if not facts and 'units' in j:            # companyconcept
                        facts = {j.get('tag') or 'concept': {'units': j.get('units') or {}}}
                    for tag in ('Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax',
                                'NetIncomeLoss', 'EarningsPerShareDiluted', 'OperatingIncomeLoss'):
                        for unit, arr in ((facts.get(tag) or {}).get('units') or {}).items():
                            for f in arr[-8:]:
                                rows.append('<div class="fact"><b>%s</b> · %s FY%s %s · <span>%s %s</span></div>'
                                            % (_html.escape(tag), _html.escape(str(f.get('form'))),
                                               _html.escape(str(f.get('fy'))), _html.escape(str(f.get('end'))),
                                               _html.escape(format(f.get('val'), ',') if isinstance(f.get('val'), (int, float)) else str(f.get('val'))),
                                               _html.escape(unit)))
                except Exception:
                    rows = ['<pre>' + _html.escape(body[:200000]) + '</pre>']
                body = ('<!doctype html><meta charset="utf-8"><title>%s</title>'
                        '<body style="font:13px/1.6 -apple-system,Segoe UI,sans-serif;margin:0;padding:16px;background:#fff;color:#111">'
                        '<h3 style="margin:0 0 10px">%s</h3>%s</body>'
                        % (_html.escape(url), _html.escape(url), ''.join(rows) if rows else '<pre>' + _html.escape(body[:200000]) + '</pre>'))
            self.pg.set_content(body[:4_000_000], wait_until='domcontentloaded')
            self.pg.wait_for_timeout(900)
            self.frame({'type': 'goto', 'url': url, 'title': (self.pg.title() or '')[:180],
                        'x': 0, 'y': 0, 'status': 'ok', 'render': 'edgar-html',
                        'http': code, 'bytes': len(body)},
                       (time.time() - t0) * 1000)
            return True
        except Exception as e:
            self.frame({'type': 'goto', 'url': url, 'title': '', 'x': 0, 'y': 0,
                        'status': 'fail', 'note': str(e)[:160]}, (time.time() - t0) * 1000)
            return False

    def find(self, pattern, tag='*'):
        """문서에서 pattern 에 맞는 가장 짧은 텍스트 요소를 찾아 JS 핸들로 돌려준다."""
        js = """(args) => {
          const [pattern, tag] = args;
          const re = new RegExp(pattern, 'i');
          const all = [...document.querySelectorAll(tag)];
          let best = null, bestLen = 1e9;
          for (const e of all) {
            const t = (e.textContent || '').trim();
            if (!t || t.length > 420) continue;
            if (!re.test(t)) continue;
            if (t.length < bestLen) { best = e; bestLen = t.length; }
          }
          if (!best) return null;
          best.setAttribute('data-pk-target', '1');
          return (best.textContent || '').trim().slice(0, 220);
        }"""
        try:
            return self.pg.evaluate(js, [pattern, tag])
        except Exception:
            return None

    def read(self, pattern, tag='*', label='', target=''):
        txt = self.find(pattern, tag)
        if not txt:
            return None
        x, y = self.cursor('[data-pk-target="1"]')
        t0 = time.time()
        self.pg.wait_for_timeout(420)
        self.frame({'type': 'move', 'url': self.pg.url, 'title': (self.pg.title() or '')[:180],
                    'x': x, 'y': y, 'selector': tag + ':' + pattern[:60], 'text': txt[:220],
                    'label': label, 'status': 'ok', 'scrollY': int(self.pg.evaluate('window.scrollY'))},
                   (time.time() - t0) * 1000)
        self.pg.evaluate("""() => { const e = document.querySelector('[data-pk-target="1"]'); if (e) { e.removeAttribute('data-pk-target'); } }""")
        return txt

    def click_read(self, pattern, tag='td,th,li,p', label='', target=''):
        txt = self.find(pattern, tag)
        if not txt:
            return None
        x, y = self.cursor('[data-pk-target="1"]')
        t0 = time.time()
        self.pg.mouse.click(x, y)
        self.pg.wait_for_timeout(480)
        self.frame({'type': 'click', 'url': self.pg.url, 'title': (self.pg.title() or '')[:180],
                    'x': x, 'y': y, 'selector': tag + ':' + pattern[:60], 'text': txt[:220],
                    'label': label, 'extract': txt[:220], 'target': target,
                    'scrollY': int(self.pg.evaluate('window.scrollY')), 'status': 'ok'},
                   (time.time() - t0) * 1000)
        self.pg.evaluate("""() => { const e = document.querySelector('[data-pk-target="1"]'); if (e) e.removeAttribute('data-pk-target'); }""")
        return txt

    def click_row(self, row_pattern, label='', target=''):
        """row_pattern이 들어간 표 행에서 숫자 셀을 찾아 실제로 클릭하고 값을 읽는다."""
        js = """(p) => {
          const re = new RegExp(p, 'i');
          const rows = [...document.querySelectorAll('tr')];
          const row = rows.find(r => re.test((r.textContent || '').slice(0, 200)));
          if (!row) return null;
          const cells = [...row.querySelectorAll('td')];
          const num = cells.filter(c => /^[-(]?\$?\s?\d[\d,.]*\)?$/.test((c.textContent || '').trim()));
          const cell = num[num.length - 1] || cells[cells.length - 1];
          if (!cell) return null;
          cell.setAttribute('data-pk-target', '1');
          return (cell.textContent || '').trim().slice(0, 60) + ' ⟵ ' + (row.textContent || '').trim().slice(0, 50);
        }"""
        try:
            txt = self.pg.evaluate(js, row_pattern)
        except Exception:
            txt = None
        if not txt:
            return None
        x, y = self.cursor('[data-pk-target="1"]')
        t0 = time.time()
        self.pg.mouse.click(x, y)
        self.pg.wait_for_timeout(420)
        self.frame({'type': 'click', 'url': self.pg.url, 'title': (self.pg.title() or '')[:180],
                    'x': x, 'y': y, 'selector': 'tr:' + row_pattern[:40], 'text': txt[:120],
                    'label': label, 'extract': txt.split('⟵')[0].strip(), 'target': target,
                    'scrollY': int(self.pg.evaluate('window.scrollY')), 'status': 'ok'},
                   (time.time() - t0) * 1000)
        self.pg.evaluate("""() => { const e = document.querySelector('[data-pk-target="1"]'); if (e) e.removeAttribute('data-pk-target'); }""")
        return txt

    def scroll(self, y, label=''):
        t0 = time.time()
        self.pg.evaluate('window.scrollTo({top: %d, behavior: "instant"})' % int(y))
        self.pg.wait_for_timeout(360)
        self.pg.mouse.move(VIEW['width'] * 0.62, VIEW['height'] * 0.55, steps=8)
        self.frame({'type': 'scroll', 'url': self.pg.url, 'title': (self.pg.title() or '')[:180],
                    'x': round(VIEW['width'] * 0.62), 'y': round(VIEW['height'] * 0.55),
                    'scrollY': int(y), 'label': label, 'status': 'ok'}, (time.time() - t0) * 1000)

    def hover(self, sel, label=''):
        try:
            x, y = self.cursor(sel)
            t0 = time.time()
            self.pg.mouse.move(x, y)
            self.pg.wait_for_timeout(300)
            self.frame({'type': 'hover', 'url': self.pg.url, 'title': (self.pg.title() or '')[:180],
                        'x': x, 'y': y, 'selector': sel, 'label': label, 'status': 'ok'}, (time.time() - t0) * 1000)
        except Exception:
            pass

    def close(self):
        if not self.closed:
            self.closed = True
            try:
                self.ctx.close()
            except Exception:
                pass


def cik_list(ticker):
    snap = json.load(open(os.path.join(DATA, 'us-financials.json'), encoding='utf-8'))
    e = (snap.get('companies') or {}).get(ticker)
    if not e:
        return None, None
    return str(e.get('cik', '')).zfill(10), e.get('entity') or ticker


def tenk_links(cik):
    """EDGAR에서 최신 10-K 제출 목록과 원문 문서 URL을 찾는다(실제 페이지)."""
    list_url = ('https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=%s&type=10-K'
                '&dateb=&owner=include&count=10' % cik)
    try:
        code, html, _ = fetch(list_url)
    except Exception:
        return list_url, None, None
    m = re.search(r'href="(/Archives/edgar/data/%s/\d+/[^"]+-index\.htm)"' % re.escape(cik.lstrip('0')), html)
    if not m:
        return list_url, None, None
    idx = 'https://www.sec.gov' + m.group(1)
    doc = None
    # 제출 메타데이터(submissions)에서 실제 10-K 본문 파일명을 가져온다 (첨부 exhibit 제외)
    try:
        code, body, _ = fetch('https://data.sec.gov/submissions/CIK%s.json' % cik)
        sub = json.loads(body)
        rec = sub.get('filings', {}).get('recent', {})
        forms = rec.get('form', [])
        for i, f in enumerate(forms):
            if f == '10-K':
                acc = rec['accessionNumber'][i].replace('-', '')
                prim = rec['primaryDocument'][i]
                doc = 'https://www.sec.gov/Archives/edgar/data/%s/%s/%s' % (cik.lstrip('0'), acc, prim)
                break
    except Exception:
        pass
    if not doc:
        try:
            code, ihtml, _ = fetch(idx)
            docs = re.findall(r'href="(/Archives/edgar/data/[^"]+\.htm)"', ihtml)
            docs = [d for d in docs if not re.search(r'-index\.htm$|/R\d+\.htm$', d)]
            if docs:
                doc = 'https://www.sec.gov' + docs[0]
        except Exception:
            pass
    return list_url, idx, doc


def build_sessions(browser, ticker, limit, doc_url, list_url, companyfacts):
    """12개 에이전트 중 실제로 방문 가능한 소스에 세션을 배정한다."""
    made = []
    ent = ticker

    # 10 — 외신·공시·콜 & 수석 에디터: EDGAR 제출 목록
    s = Session(browser, ticker, '외신·공시·콜 & 수석 에디터', 'a10-filings', 'www.sec.gov EDGAR', limit)
    if s.goto(list_url):
        s.scroll(420, '10-K 제출 목록 훑기')
        s.hover('table.tableFile2 tr:nth-child(2)', '10-K 제출 행')
        s.read(r'10-K', 'td', '10-K 제출 확인', 'filings')
        s.read(r'2026-|2025-', 'td', '최근 제출일', 'filings')
        s.close()
        made.append(s)
    else:
        s.close()

    if doc_url:
        # 01 — 시장·입지: Item 1 Business
        s = Session(browser, ticker, '시장·입지·점유율 분석가', 'a01-business', '10-K Item 1', limit)
        if s.goto(doc_url):
            s.scroll(1600, '문서 앞부분')
            s.read(r'Item\s*1\.\s*Business', 'p,div,span,font,b', 'Item 1 Business', '사업구조')
            s.read(r'competition|competitors', 'p,div,span,font', '경쟁 구도 문단', '시장·점유율')
            s.scroll(3200, '사업 개요 스크롤')
            s.read(r'market|industry', 'p,div,span,font', '산업·시장 문단', '시장 규모')
            s.close(); made.append(s)

        # 02 — 사업·제품 믹스: Item 7 MD&A
        s = Session(browser, ticker, '사업·제품 믹스·지역 분석가', 'a02-mda', '10-K Item 7', limit)
        if s.goto(doc_url):
            s.scroll(600, '문서 로드')
            got = s.read(r'Item\s*7\.\s*Management', 'p,div,span,font,b', 'Item 7 MD&A', '부문 실적')
            s.read(r'segment|revenue increased|revenue decreased', 'p,div,span,font', '부문·지역 매출 문단', '믹스')
            s.scroll(2400, 'MD&A 스크롤')
            s.click_row(r'Revenue|Net revenue|Total revenue', '매출 행 숫자 셀', '손익 표')
            s.close(); made.append(s)

        # 06 — 손익: Item 8 재무제표
        s = Session(browser, ticker, '손익·원가·마진 분석가', 'a06-pnl', '10-K Item 8', limit)
        if s.goto(doc_url):
            s.scroll(4200, '재무제표 위치로 이동')
            s.read(r'Item\s*8\.\s*Financial Statements', 'p,div,span,font,b', 'Item 8', '재무제표')
            s.click_row(r'Revenue|Revenues|Net sales', '매출 행 숫자 셀', '손익 요약')
            s.click_row(r'Operating income', '영업이익 행 숫자 셀', '손익 요약')
            s.click_row(r'Gross profit|Cost of revenue', '매출총이익/원가 행 숫자 셀', '원가 구조')
            s.close(); made.append(s)

        # 04/05 — 제품·브랜드: Item 1 제품 문단
        s = Session(browser, ticker, '제품·기술 라인업 분석가', 'a04-product', '10-K Item 1 Products', limit)
        if s.goto(doc_url):
            s.scroll(1200, '제품 섹션 접근')
            s.read(r'products and services|Our products|product portfolio', 'p,div,span,font', '제품 라인업 문단', '제품 표')
            s.scroll(1900, '제품 상세')
            s.click_read(r'platform|architecture|GPU|processor|chip', 'p,div,span,font,td', '제품·기술 언급', '제품 표')
            s.close(); made.append(s)

        # 09 — 리스크: Item 1A
        s = Session(browser, ticker, '동종업계·산업전망·리스크 분석가', 'a09-risk', '10-K Item 1A', limit)
        if s.goto(doc_url):
            s.scroll(2600, '리스크 섹션 접근')
            s.read(r'Item\s*1A\.\s*Risk Factors', 'p,div,span,font,b', 'Item 1A', '리스크')
            s.click_read(r'supply|competition|demand|export|tariff', 'p,div,span,font', '공급·경쟁 리스크 문단', '리스크 매트릭스')
            s.close(); made.append(s)

    # 08/12 — 밸류에이션·검증: companyfacts (XBRL)
    s = Session(browser, ticker, '밸류에이션·컨센서스 분석가', 'a08-facts', 'data.sec.gov XBRL', limit)
    if s.goto(companyfacts):
        s.scroll(700, 'XBRL facts 본문')
        s.read(r'Revenues', 'div', '매출 태그', '손익 표')
        s.scroll(1200, '태그 스크롤')
        s.click_read(r'EarningsPerShareDiluted', 'div', 'EPS 태그', '밸류에이션')
        s.close(); made.append(s)

    # 12 — 검증: 같은 XBRL에서 다른 태그를 다시 읽어 대조
    s = Session(browser, ticker, '데이터 검증·팩트체크 에이전트', 'a12-verify', 'data.sec.gov XBRL', limit)
    if s.goto(companyfacts):
        s.scroll(2200, '다른 구간 재확인')
        s.click_read(r'NetIncomeLoss', 'div', '순이익 태그 재대조', '검증')
        s.close(); made.append(s)

    return made


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--tickers', default='NVDA,AAPL,MSFT,AVGO')
    ap.add_argument('--frame-limit', type=int, default=8)
    args = ap.parse_args()

    old = {}
    path = os.path.join(DATA, 'collect-log.json')
    if os.path.exists(path):
        try:
            old = json.load(open(path, encoding='utf-8'))
        except Exception:
            old = {}

    log = {'generatedAt': now(), 'source': 'SEC EDGAR (www.sec.gov EDGAR · data.sec.gov XBRL)',
           'note': '실제 Playwright 방문 세션의 프레임 시퀀스와 동작 로그. 열지 못한 페이지는 status=fail.',
           'sessions': [], 'entries': []}
    total_frames = 0
    total_bytes = 0

    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox'])
        for ticker in [t.strip() for t in args.tickers.split(',') if t.strip()]:
            cik, ent = cik_list(ticker)
            if not cik:
                log['sessions'].append({'ticker': ticker, 'status': 'fail', 'note': 'CIK 미확인'})
                continue
            list_url, idx_url, doc_url = tenk_links(cik)
            facts = 'https://data.sec.gov/api/xbrl/companyfacts/CIK%s.json' % cik
            sessions = build_sessions(b, ticker, args.frame_limit, doc_url, list_url, facts)
            for s in sessions:
                frames = [a for a in s.actions if a.get('frame')]
                total_frames += len(frames)
                for f in frames:
                    fp = os.path.join(ROOT, f['frame'])
                    if os.path.exists(fp):
                        total_bytes += os.path.getsize(fp)
                rec = {'ticker': ticker, 'entity': ent, 'cik': cik,
                       'agent': s.agent, 'agentId': s.agent_id, 'source': s.source,
                       'startedAt': log['generatedAt'], 'status': 'ok' if frames else 'fail',
                       'url': s.actions[0]['url'] if s.actions else '',
                       'title': s.actions[0].get('title', '') if s.actions else '',
                       'frames': len(frames), 'actions': s.actions}
                rec['extract'] = [a.get('extract') for a in s.actions if a.get('extract')]
                log['sessions'].append(rec)
                # 기존 패널과의 호환(대표 1건)
                log['entries'].append({'ticker': ticker, 'kind': s.agent_id, 'url': rec['url'],
                                       'title': rec['title'], 'status': rec['status'],
                                       'screenshot': frames[0]['frame'] if frames else None,
                                       'fetchedAt': log['generatedAt'],
                                       'extract': (rec['extract'] or [None])[0],
                                       'note': s.source + ' · 프레임 %d장' % len(frames)})
                print('  %-6s %-28s %s frames=%d' % (ticker, s.agent_id, rec['status'], len(frames)), flush=True)
            time.sleep(0.4)
        b.close()

    log['frameCount'] = total_frames
    log['frameBytes'] = total_bytes
    json.dump(log, open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    ok = sum(1 for s in log['sessions'] if s.get('status') == 'ok')
    print('sessions', len(log['sessions']), 'ok', ok, 'frames', total_frames,
          'bytes', total_bytes, '(%.1f MB)' % (total_bytes / 1e6))


if __name__ == '__main__':
    main()
