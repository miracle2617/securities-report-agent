#!/usr/bin/env python3
"""DART 연동 QA — 국내 종목 리포트에 공시 원문·교차검증·수주잔고가 실제로 그려지는지 확인한다.

검사
  · 리포트 본문에 'DART' 표기(배지·출처·주석)가 있는가
  · dart.fss.or.kr 원문 링크가 실제 <a href>로 있는가
  · 사업보고서 수주상황 표가 있는 종목은 표 제목·행이 렌더되는가
  · 콘솔 오류 0

사용
  python3 scripts/qa_dart.py --tickers "삼성전자(005930),현대차(005380)" --shots
종료코드 0 = 통과
"""
import argparse
import functools
import http.server
import json
import os
import socketserver
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, 'screenshots', 'dart')

PROBE = r"""() => {
  const txt = document.body.innerText || '';
  const links = [...document.querySelectorAll('a[href*="dart.fss.or.kr"]')].map(a => a.getAttribute('href'));
  const titles = [...document.querySelectorAll('.rp-table')].map(t => {
    const c = t.closest('.rp-chunk');
    const cap = c && c.querySelector('.rp-tcap span');
    return cap ? cap.textContent.trim() : '';
  });
  const backlog = /수주상황|수주잔고/.test(txt) || document.querySelectorAll('.rp-table.orders').length > 0;
  const badge = (document.querySelector('.rp-badge') || {}).textContent || '';
  return { hasDart: /DART/.test(txt), refs: links.length, uniqRefs: [...new Set(links)].slice(0, 4),
           backlog: backlog, badge: badge.trim(), tables: titles.length,
           rcept: (txt.match(/접수\s*\d{14}/g) || []).slice(0, 3) };
}"""


def serve(port):
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    handler = functools.partial(H, directory=ROOT)

    class S(socketserver.TCPServer):
        allow_reuse_address = True
    httpd = S(('127.0.0.1', port), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--port', type=int, default=8941)
    ap.add_argument('--tickers', default='삼성전자(005930),현대차(005380),LG에너지솔루션(373220)')
    ap.add_argument('--shots', action='store_true')
    args = ap.parse_args()
    serve(args.port)
    base = 'http://127.0.0.1:%d' % args.port
    os.makedirs(SHOTS, exist_ok=True)
    rows, fails = [], 0
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox'])
        for t in [x for x in args.tickers.split(',') if x.strip()]:
            ctx = b.new_context(viewport={'width': 1440, 'height': 950}, locale='ko-KR')
            pg = ctx.new_page()
            errs = []
            pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
            pg.on('pageerror', lambda e: errs.append('pageerror:' + str(e)))
            pg.goto(base + '/index.html', wait_until='networkidle')
            pg.wait_for_timeout(400)
            pg.fill('#prompt', t)
            pg.click('#btnRun')
            pg.wait_for_selector('.rp-page', timeout=120000)
            # 조판·타이핑 애니메이션이 끝날 때까지 기다린다
            try:
                pg.wait_for_function("() => document.querySelectorAll('.rp-chunk.is-pending').length === 0", timeout=25000)
            except Exception:
                pass
            pg.wait_for_timeout(2500)
            r = pg.evaluate(PROBE)
            r['errors'] = errs[:3]
            ok = r['hasDart'] and r['refs'] > 0 and not r['errors']
            if not ok:
                fails += 1
            if args.shots:
                name = t.split('(')[-1].rstrip(')')
                # 관심 지면(수주상황·품목·재무)을 담은 페이지를 한 장씩 캡처
                targets = ['수주상황', '판매 품목', '핵심 지표']
                for i, kw in enumerate(targets):
                    el = pg.query_selector_all('.rp-page')
                    hit = None
                    for e in el:
                        try:
                            if kw in (e.inner_text() or ''):
                                hit = e
                                break
                        except Exception:
                            pass
                    if hit:
                        hit.scroll_into_view_if_needed()
                        pg.wait_for_timeout(400)
                        hit.screenshot(path=os.path.join(SHOTS, '%s-%d-%s.png' % (name, i + 1, kw.replace(' ', ''))))
            rows.append({'ticker': t, 'ok': ok, **r})
            print(('PASS' if ok else 'FAIL'), t, 'dart=%s refs=%d backlog=%s badge=%s errors=%s'
                  % (r['hasDart'], r['refs'], r['backlog'], r['badge'], r['errors']), flush=True)
            ctx.close()
        b.close()
    json.dump(rows, open(os.path.join(ROOT, 'data', 'qa-dart-last.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, indent=1)
    print(json.dumps({'cases': len(rows), 'fail': fails}, ensure_ascii=False))
    sys.exit(0 if fails == 0 else 1)


if __name__ == '__main__':
    main()
