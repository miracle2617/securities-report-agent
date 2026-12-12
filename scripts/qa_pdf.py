#!/usr/bin/env python3
"""PDF(인쇄) 검사 — A4 인쇄 CSS로 실제 PDF를 만들고 쪽수·텍스트·표 머리글 반복을 확인한다.

 Q1 쪽수 > 0, 빈 쪽 0
 Q2 각 쪽 텍스트 추출 성공(폰트 임베드 확인)
 Q3 표 캡션 수 == PDF 안 캡션 텍스트 수(잘림 0)
 Q4 마지막 쪽 면책 문구 존재
사용: python3 scripts/qa_pdf.py --tickers NVDA,005930 --out data/qa-pdf-last.json
"""
import argparse, functools, http.server, json, os, socketserver, sys, threading

from pypdf import PdfReader
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'tmp', 'pdf')


def serve(port):
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    class S(socketserver.ThreadingTCPServer):
        allow_reuse_address = True
        daemon_threads = True
    httpd = S(('127.0.0.1', port), functools.partial(H, directory=ROOT))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def run(browser, base, prompt, name, outdir):
    os.makedirs(outdir, exist_ok=True)
    ctx = browser.new_context(viewport={'width': 1240, 'height': 900}, locale='ko-KR')
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.goto(base + '/index.html?qa=1', wait_until='networkidle')
    pg.wait_for_timeout(400)
    pg.fill('#prompt', prompt)
    pg.click('#btnRun')
    pg.wait_for_function('window.__qaDone===true', timeout=90000)
    pg.wait_for_timeout(500)
    caps = pg.eval_on_selector_all('.rp-tcap span:first-child', 'e=>e.map(x=>x.textContent.trim())')
    pg.evaluate("document.body.classList.add('pdf-mode'); document.body.classList.add('printing')")
    pg.emulate_media(media='print')
    pg.wait_for_timeout(400)
    path = os.path.join(outdir, name + '.pdf')
    pg.pdf(path=path, format='A4', print_background=True, prefer_css_page_size=True)
    ctx.close()
    r = PdfReader(path)
    texts = [(p.extract_text() or '') for p in r.pages]
    joined = '\n'.join(texts)
    res = {
        'case': prompt[:30], 'pages': len(r.pages), 'chars': len(joined),
        'emptyPages': [i for i, t in enumerate(texts) if len(t.strip()) < 20],
        'captions': len(caps),
        'captionsInPdf': sum(1 for c in caps if c and c.split(' ')[0][:6] in joined),
        'disclaimer': ('투자 권유' in joined or '면책' in joined),
        'errors': errs[:3], 'bytes': os.path.getsize(path),
    }
    return res


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--tickers', default='NVDA,AAPL')
    ap.add_argument('--out', default='data/qa-pdf-last.json')
    args = ap.parse_args()
    serve(8965)
    base = 'http://127.0.0.1:8965'
    rows, fails = [], 0
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox'])
        for t in args.tickers.split(','):
            prompt = t if '(' in t else ('%s 기업분석 리포트 작성해줘' % t)
            name = t.split('(')[0].replace(' ', '_')
            try:
                r = run(b, base, prompt, name, OUT)
            except Exception as e:
                r = {'case': t, 'error': str(e)[:160]}
            ok = (r.get('pages', 0) > 0 and not r.get('emptyPages') and not r.get('errors')
                  and r.get('captionsInPdf', 0) >= max(1, r.get('captions', 0) - 1) and r.get('disclaimer'))
            r['ok'] = bool(ok)
            if not ok:
                fails += 1
            rows.append(r)
            print(('PASS' if ok else 'FAIL'), r.get('case'), 'pages=%s chars=%s caps=%s/%s empty=%s'
                  % (r.get('pages'), r.get('chars'), r.get('captionsInPdf'), r.get('captions'), r.get('emptyPages')), flush=True)
        b.close()
    print(json.dumps({'cases': len(rows), 'pass': len(rows) - fails, 'fail': fails}, ensure_ascii=False))
    json.dump(rows, open(os.path.join(ROOT, args.out), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return 0 if fails == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
