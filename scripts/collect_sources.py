#!/usr/bin/env python3
"""SEC EDGAR 공개 자료를 실제로 내려받아 수집 로그(JSON)+스크린샷을 만든다.

- data.sec.gov companyfacts JSON: 실제 HTTP 200 응답에서 값 추출 (스크린샷 없음, 값만)
- www.sec.gov 10-K 제출 목록/문서: 실제 HTML을 받아 브라우저에 렌더링해 스크린샷
- 접근 실패는 status=fail 로 남긴다. 없는 URL·가짜 화면은 만들지 않는다.
"""
import json, os, re, ssl, time, datetime, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data')
OUT = os.path.join(DATA, 'collect')
os.makedirs(OUT, exist_ok=True)
UA = 'PickleResearch research@pickle.local'
CTX = ssl.create_default_context()

def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')

def fetch(url, timeout=30):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Encoding': 'gzip, deflate', 'Host': url.split('/')[2]})
    t0 = time.time()
    with urllib.request.urlopen(req, timeout=timeout, context=CTX) as r:
        raw = r.read()
        if r.headers.get('Content-Encoding') == 'gzip':
            import gzip
            raw = gzip.decompress(raw)
        return r.status, raw.decode('utf-8', 'ignore'), round(time.time() - t0, 2)

snap = json.load(open(os.path.join(DATA, 'us-financials.json'), encoding='utf-8'))
items = snap.get('companies') or {}
log = {'generatedAt': now(), 'source': 'SEC EDGAR (data.sec.gov companyfacts, www.sec.gov EDGAR)', 'entries': []}

with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 860}, locale='en-US')
    for ticker in list(items.keys())[:8]:
        e = items[ticker]
        cik = str(e.get('cik', '')).zfill(10)
        name = e.get('entity') or ticker
        # 1) companyfacts JSON — 실제 값 추출
        url = 'https://data.sec.gov/api/xbrl/companyfacts/CIK%s.json' % cik
        rec = {'ticker': ticker, 'cik': cik, 'kind': 'companyfacts', 'url': url, 'fetchedAt': now(),
               'status': 'fail', 'title': name + ' XBRL companyfacts', 'screenshot': None, 'extract': None, 'note': ''}
        try:
            code, body, secs = fetch(url)
            rec['http'] = code
            rec['status'] = 'ok' if code == 200 else 'fail'
            rec['seconds'] = secs
            facts = json.loads(body)
            us = facts.get('facts', {}).get('us-gaap', {})
            rev = us.get('Revenues', {}).get('units', {}).get('USD', []) or us.get('RevenueFromContractWithCustomerExcludingAssessedTax', {}).get('units', {}).get('USD', [])
            tenk = [x for x in rev if x.get('form') == '10-K']
            if tenk:
                last = sorted(tenk, key=lambda x: (x.get('fy', 0), x.get('end', '')))[-1]
                rec['extract'] = 'FY%s 매출 %s USD' % (last.get('fy'), format(int(last.get('val', 0)), ','))
                rec['note'] = '10-K 원문(companyfacts) · ' + last.get('end', '')
            rec['bytes'] = len(body)
        except Exception as ex:
            rec['note'] = '수집 실패: ' + str(ex)[:100]
        log['entries'].append(rec)

        # 2) EDGAR 10-K 목록 → 최신 filing index HTML 렌더링 캡처
        list_url = 'https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=%s&type=10-K&dateb=&owner=include&count=10' % cik
        rec2 = {'ticker': ticker, 'cik': cik, 'kind': 'filings', 'url': list_url, 'fetchedAt': now(),
                'status': 'fail', 'title': name + ' 10-K filings', 'screenshot': None, 'extract': None, 'note': 'EDGAR 10-K 제출 목록'}
        try:
            code, html, secs = fetch(list_url)
            rec2['http'] = code; rec2['status'] = 'ok' if code == 200 else 'fail'; rec2['seconds'] = secs
            m = re.search(r'href="(/Archives/edgar/data/%s/\d+/[^"]+-index\.htm)"' % re.escape(cik.lstrip('0')), html)
            doc_url = 'https://www.sec.gov' + m.group(1) if m else None
            if doc_url:
                rec2['docUrl'] = doc_url
                code2, html2, _ = fetch(doc_url)
                if code2 == 200:
                    pg = ctx.new_page()
                    pg.set_content(html2)
                    pg.wait_for_timeout(600)
                    shot = os.path.join(OUT, '%s-filing.png' % ticker.lower())
                    pg.screenshot(path=shot, full_page=False)
                    rec2['screenshot'] = 'data/collect/%s-filing.png' % ticker.lower()
                    rec2['title'] = (pg.title() or name + ' 10-K')[:160]
                    rec2['note'] = 'EDGAR 10-K filing index (원문 HTML 렌더링)'
                    pg.close()
        except Exception as ex:
            rec2['note'] = '수집 실패: ' + str(ex)[:100]
        log['entries'].append(rec2)

        # 3) 표에 쓰는 실측 값 연결
        rev_arr = e.get('revenue') or []
        if rev_arr:
            log['entries'].append({'ticker': ticker, 'kind': 'value', 'url': 'data/us-financials.json',
                                   'title': name + ' 재무 스냅샷', 'status': 'ok', 'screenshot': None,
                                   'fetchedAt': log['generatedAt'],
                                   'extract': '매출( $M ) ' + ', '.join(format(int(v), ',') for v in rev_arr[-3:]),
                                   'note': 'companyfacts에서 추출해 손익 표·차트에 반영'})
    b.close()

json.dump(log, open(os.path.join(DATA, 'collect-log.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
ok = sum(1 for x in log['entries'] if x['status'] == 'ok')
shots = sum(1 for x in log['entries'] if x.get('screenshot'))
print('entries', len(log['entries']), 'ok', ok, 'screenshots', shots)
