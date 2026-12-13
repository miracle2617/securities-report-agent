#!/usr/bin/env python3
"""배포 전 QA 게이트 — 종목별 리포트를 실제로 생성해 표/데이터 규칙을 검사한다.

사용:
  python3 scripts/qa_gate.py --port 8930 --all
  python3 scripts/qa_gate.py --tickers NVDA,005380

검사 항목
 1) 표: 헤더/본문 칸수 일치, 빈 칸('' / null / undefined / NaN), 첫·끝 열 짜부러짐(폭<14px), 페이지 경계 헤더 잘림
 2) 데이터: 비중 변화 합계 ≈ 0, 단위 혼입, 말줄임('…')
 3) 콘솔 오류 0
종료코드: 0 = 통과, 1 = 실패(배포 중단)
"""
import argparse, http.server, socketserver, threading, functools, json, os, sys
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

US = ['NVDA', 'AAPL', 'AVGO', 'MSFT', 'TSLA', 'GOOGL', 'AMZN', 'META', 'AMD', 'INTC', 'QCOM', 'ORCL']
KR = ['오뚜기(007310)', '삼성전자(005930)', '에이피알(278470)', 'NAVER(035420)', '삼성전기(009150)', '동진쎄미켐(005290)', '카카오(035720)']

PROBE = r"""() => {
  const bad = [], empty = [], trunc = [], narrow = [], unit = [], sum = [];
  const tables = [...document.querySelectorAll('.rp-table')];
  tables.forEach((t) => {
    const chunk = t.closest('.rp-chunk');
    const title = chunk && chunk.querySelector('.rp-tcap span') ? chunk.querySelector('.rp-tcap span').textContent.trim() : '';
    const heads = [...t.querySelectorAll('thead th')].map(x => x.textContent.trim());
    const rows = [...t.querySelectorAll('tbody tr')].map(r => [...r.children].map(c => c.textContent.trim()));
    rows.forEach((r, ri) => {
      if (r.length !== heads.length) bad.push(title + ':r' + ri + ' ' + r.length + '/' + heads.length);
      r.forEach((c, ci) => {
        if (['', 'null', 'undefined', 'NaN'].includes(c)) empty.push(title + ':r' + ri + 'c' + ci);
        if (/…$|\.\.\.$/.test(c)) trunc.push(title + ':' + c);
      });
    });
    const narrowCells = [...t.querySelectorAll('td,th')].filter(c => c.getBoundingClientRect().width < 14).length;
    if (narrowCells) narrow.push(title + ':' + narrowCells);
    if (rows.some(r => r.some(c => /\$/.test(c))) && rows.some(r => r.some(c => /억원|조원/.test(c)))) unit.push(title);
    if (/비중 변화/.test(heads.join(' '))) {
      const ci = heads.findIndex(h => /비중 변화/.test(h));
      const d = rows.reduce((a, r) => a + (parseFloat(String(r[ci] || '0').replace(/[^\d.+-]/g, '')) || 0), 0);
      if (Math.abs(d) > 0.6) sum.push(title + ':' + d.toFixed(1));
    }
  });
  const cut = [...document.querySelectorAll('.rp-page')].filter(p => {
    const t = p.querySelector('.rp-body > .rp-table-chunk');
    if (!t) return false;
    return (t.getBoundingClientRect().top - p.getBoundingClientRect().top) < 40;
  }).length;
  const mk = document.querySelector('.pipe-map canvas');
  return {tables: tables.length, bad, empty, trunc, narrow, unit, sum, cut,
          pages: document.querySelectorAll('.rp-page').length,
          pipeline: !!mk, overflow: [...document.querySelectorAll('.rp-page')].map(p => p.scrollWidth - p.clientWidth).filter(v => v > 2).length};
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


def run_case(browser, base, prompt, mobile, preset_label=None):
    ctx = browser.new_context(viewport={'width': 390, 'height': 844} if mobile else {'width': 1440, 'height': 900},
                              is_mobile=mobile, has_touch=mobile, locale='ko-KR')
    pg = ctx.new_page()
    errs = []
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errs.append('pageerror:' + str(e)))
    pg.goto(base + '/index.html', wait_until='networkidle')
    pg.wait_for_timeout(500)
    if preset_label:
        # 프리셋 칩이 없는 종목은 프롬프트 입력으로 대체한다(하네스 목록과 프리셋이 다를 때)
        try:
            pg.click(f'.preset-chip:has(b:text-is("{preset_label}"))', timeout=2500)
        except Exception:
            pg.fill('#prompt', prompt)
    else:
        pg.fill('#prompt', prompt)
    pg.click('#btnRun')
    pg.wait_for_selector('.rp-page', timeout=120000)
    pg.wait_for_timeout(3500)
    if mobile:
        pg.click('[data-view="report"]')
        pg.wait_for_timeout(1200)
    res = pg.evaluate(PROBE)
    res['errors'] = errs[:4]
    ctx.close()
    return res


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--port', type=int, default=8930)
    ap.add_argument('--all', action='store_true')
    ap.add_argument('--tickers', default='')
    ap.add_argument('--mobile', action='store_true', help='모바일 뷰포트까지 검사')
    args = ap.parse_args()
    serve(args.port)
    base = 'http://127.0.0.1:%d' % args.port
    cases = []
    if args.tickers:
        for t in args.tickers.split(','):
            cases.append((t, None))
    else:
        for t in KR:
            cases.append((t, t.split('(')[0]))
        for t in US:
            cases.append((t, None))
    rows, fails = [], 0
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox'])
        for prompt, preset in cases:
            for mobile in ([False, True] if args.mobile else [False]):
                try:
                    r = run_case(b, base, prompt, mobile, preset)
                except Exception as e:
                    r = {'error': str(e)[:120], 'bad': [], 'empty': [], 'trunc': [], 'narrow': [], 'unit': [], 'sum': [], 'cut': 0, 'errors': [str(e)[:80]]}
                ok = not (r.get('bad') or r.get('empty') or r.get('trunc') or r.get('narrow') or r.get('unit') or r.get('sum') or r.get('cut') or r.get('errors') or r.get('error'))
                if not ok:
                    fails += 1
                rows.append({'ticker': prompt, 'mobile': mobile, 'ok': ok, **r})
                print(('PASS' if ok else 'FAIL'), prompt, 'mobile' if mobile else 'desktop',
                      'tables=%s' % r.get('tables'), 'bad=%d' % len(r.get('bad') or []),
                      'empty=%d' % len(r.get('empty') or []), 'trunc=%d' % len(r.get('trunc') or []),
                      'narrow=%d' % len(r.get('narrow') or []), 'unit=%d' % len(r.get('unit') or []),
                      'sum=%d' % len(r.get('sum') or []), 'cut=%s' % r.get('cut'), flush=True)
        b.close()
    total = len(rows)
    print(json.dumps({'cases': total, 'pass': total - fails, 'fail': fails}, ensure_ascii=False))
    os.makedirs(os.path.join(ROOT, 'data'), exist_ok=True)
    json.dump(rows, open(os.path.join(ROOT, 'data', 'qa-gate-last.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    sys.exit(0 if fails == 0 else 1)


if __name__ == '__main__':
    main()
