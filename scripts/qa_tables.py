#!/usr/bin/env python3
"""표 렌더링 게이트 — 전 종목 리포트를 실제로 생성해 390/768/1024/1440px에서 표를 측정한다.

측정 항목(표마다)
  overflow : 가로 스크롤 컨테이너(.rp-tw) 밖으로 표가 넘친 폭(px)
  pageOver : 지면(.rp-page) 자체의 가로 넘침(px)
  splits   : 단어(글자) 중간에서 줄이 바뀐 횟수 — keep-all 위반
  spill    : 글자가 셀 내용 영역을 벗어난 횟수(찌그러짐·밀림)
  narrow   : 폭 28px 미만 열(찌그러진 열) 수
  mism     : 헤더/본문 칸수 불일치 행
  empty    : 빈칸·null·undefined·NaN
  middle   : 세로 중앙 정렬이 아닌 셀 수
사용:
  python3 scripts/qa_tables.py --tickers NVDA,005930
  python3 scripts/qa_tables.py --all
  python3 scripts/qa_tables.py --all --widths 390,768,1024,1440 --shots
종료코드 0 = 전 항목 0건
"""
import argparse, functools, http.server, json, os, socketserver, sys, threading

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

PROBE = r"""() => {
  const out = {tables: 0, overflow: [], clip: [], pageOver: [], splits: [], spill: [], narrow: [],
               mism: [], empty: [], middle: [], notTable: [], titles: []};
  const rep = document.querySelector('.report');
  const scale = rep ? (rep.offsetWidth ? rep.getBoundingClientRect().width / rep.offsetWidth : 1) : 1;
  const page = document.querySelector('.rp-page');
  document.querySelectorAll('.rp-page').forEach(p => {
    const d = p.scrollWidth - p.clientWidth;
    if (d > 2) out.pageOver.push(d);
  });
  document.querySelectorAll('.rp-table').forEach((t) => {
    out.tables++;
    if (getComputedStyle(t).display !== 'table') out.notTable.push(t.className);
    const chunk = t.closest('.rp-chunk');
    const cap = chunk && chunk.querySelector('.rp-tcap span');
    const title = (cap ? cap.textContent : '') + ' [' + (t.className || '') + ']';
    out.titles.push(title);
    const wrap = t.closest('.rp-tw');
    if (wrap && wrap.scrollWidth - wrap.clientWidth > 2) {
      out.overflow.push(title + ':' + (wrap.scrollWidth - wrap.clientWidth));
      if (!wrap.classList.contains('is-scroll')) out.clip.push(title + ':' + (wrap.scrollWidth - wrap.clientWidth));
    }
    const heads = [...t.querySelectorAll('thead th')];
    const rows = [...t.querySelectorAll('tbody tr')];
    rows.forEach((r, ri) => {
      const cells = [...r.children];
      if (cells.length !== heads.length) out.mism.push(title + ':r' + ri);
      cells.forEach((c, ci) => {
        const txt = c.textContent.trim();
        if (['', 'null', 'undefined', 'NaN'].includes(txt)) out.empty.push(title + ':r' + ri + 'c' + ci);
      });
    });
    const all = [...t.querySelectorAll('td,th')];
    all.forEach((cell) => {
      const cs = getComputedStyle(cell);
      if (cell.tagName === 'TD' && cs.verticalAlign !== 'middle') out.middle.push(title + ':' + cs.verticalAlign);
      const box = cell.getBoundingClientRect();
      const contentRight = box.right - parseFloat(cs.paddingRight || 0) * scale;
      const contentLeft = box.left + parseFloat(cs.paddingLeft || 0) * scale;
      if (box.width < 16) out.narrow.push(title + ':' + Math.round(box.width));
      const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const s = node.nodeValue;
        if (!s || !s.trim()) continue;
        const rng = document.createRange();
        let prevTop = null, prevCh = '';
        for (let i = 0; i < s.length; i++) {
          rng.setStart(node, i); rng.setEnd(node, i + 1);
          const rects = rng.getClientRects();
          if (!rects.length) continue;
          const rc = rects[0];
          if (rc.right > contentRight + 1.6 || rc.left < contentLeft - 1.6) out.spill.push(title + ':' + s.slice(Math.max(0, i - 12), i + 12));
          const top = Math.round(rc.top * 2) / 2;
          const ch = s[i];
          if (prevTop !== null && Math.abs(top - prevTop) > 1) {
            const space = /\s/.test(prevCh) || /\s/.test(ch) || /[.,;:)\]}"'·~+%&\/\-—(\[{]/.test(prevCh) || /[(\[{~·+%]/.test(ch);
            if (!space) out.splits.push(title + ':' + s.slice(Math.max(0, i - 10), i + 10));
          }
          prevTop = top; prevCh = ch;
        }
      }
    });
  });
  return out;
}"""


def serve(port):
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    handler = functools.partial(H, directory=ROOT)

    class S(socketserver.ThreadingTCPServer):
        allow_reuse_address = True
        daemon_threads = True
    httpd = S(('127.0.0.1', port), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def run_one(browser, base, prompt, preset, widths, shots, shot_dir):
    ctx = browser.new_context(viewport={'width': widths[-1], 'height': 900}, locale='ko-KR')
    pg = ctx.new_page()
    errs = []
    pg.on('console', lambda m: errs.append(m.text[:160]) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errs.append('pageerror:' + str(e)[:160]))
    pg.goto(base + '/index.html?qa=1', wait_until='networkidle')
    pg.wait_for_timeout(400)
    if preset:
        pg.click('.preset-chip:has(b:text-is("%s"))' % preset)
    else:
        pg.fill('#prompt', prompt)
    pg.click('#btnRun')
    try:
        pg.wait_for_function('window.__qaDone===true', timeout=120000)
    except Exception:
        pg.wait_for_selector('.rp-page', timeout=120000)
    pg.wait_for_timeout(500)
    try:
        pg.click('#btnSkipWrite', timeout=1200)
    except Exception:
        pass
    results = {}
    for w in widths:
        pg.set_viewport_size({'width': w, 'height': 900})
        if w <= 980:
            try:
                pg.click('[data-view="report"]', timeout=800)
            except Exception:
                pass
        pg.wait_for_timeout(700)
        r = pg.evaluate(PROBE)
        results[w] = r
        if shots:
            name = (preset or prompt.split('(')[0].split()[0]).replace(' ', '_')
            pg.screenshot(path=os.path.join(shot_dir, 'w%d-%s.png' % (w, name)), full_page=False)
    results['errors'] = errs[:4]
    ctx.close()
    return results


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--port', type=int, default=8941)
    ap.add_argument('--tickers', default='')
    ap.add_argument('--all', action='store_true')
    ap.add_argument('--group', default='', help='presets | us | kr | all')
    ap.add_argument('--widths', default='390,768,1024,1440')
    ap.add_argument('--shots', action='store_true')
    ap.add_argument('--out', default='data/qa-tables-last.json')
    args = ap.parse_args()
    widths = [int(x) for x in args.widths.split(',')]
    serve(args.port)
    base = 'http://127.0.0.1:%d' % args.port

    presets = [('오뚜기(007310) 2026년 기업분석 및 밸류에이션 리포트 작성해줘', '오뚜기'),
               ('삼성전자(005930) HBM4와 메모리 사이클 중심으로 기업분석 리포트 작성해줘', '삼성전자'),
               ('에이피알(278470) 신사업과 해외 성장 중심으로 기업분석 리포트 작성해줘', '에이피알'),
               ('NAVER(035420) 2026년 실적 전망과 밸류에이션 리포트 작성해줘', 'NAVER')]
    us = ['NVDA', 'AAPL', 'AVGO', 'MSFT', 'TSLA', 'GOOGL', 'AMZN', 'META', 'AMD', 'INTC', 'QCOM', 'ORCL']
    kr_fallback = ['삼성전기(009150)', '동진쎄미켐(005290)', '카카오(035720)', '두산에너빌리티(034020)', '셀트리온(068270)']
    cases = []
    if args.tickers:
        for t in args.tickers.split(','):
            cases.append((t, None))
    elif args.all or args.group:
        g = args.group or 'all'
        if g in ('presets', 'all'):
            cases += presets
        if g in ('us', 'all'):
            cases += [(t + ' 기업분석 리포트 작성해줘', None) for t in us]
        if g in ('kr', 'all'):
            cases += [(t + ' 2026년 기업분석 리포트 작성해줘', None) for t in kr_fallback]
    else:
        cases = presets[:2]

    shot_dir = os.path.join(ROOT, 'screenshots', 'qa-tables')
    os.makedirs(shot_dir, exist_ok=True)
    rows, fails = [], 0
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox'])
        for prompt, preset in cases:
            try:
                res = run_one(b, base, prompt, preset, widths, args.shots, shot_dir)
            except Exception as e:
                res = {'error': str(e)[:200]}
            agg = {'tables': 0, 'overflow': 0, 'clip': 0, 'pageOver': 0, 'splits': 0, 'spill': 0,
                   'narrow': 0, 'mism': 0, 'empty': 0, 'middle': 0, 'notTable': 0, 'errors': 0}
            detail = {}
            for w in widths:
                r = res.get(w) or {}
                for k in agg:
                    if k == 'errors':
                        agg[k] += len(r.get('errors') or [])
                    elif k == 'tables':
                        agg[k] = max(agg[k], len(r.get('titles') or []))
                    else:
                        agg[k] += len(r.get(k) or [])
                detail[w] = {k: (len(r.get(k) or []) if k != 'tables' else len(r.get('titles') or [])) for k in agg if k != 'errors'}
            ok = not any(agg[k] for k in ('clip', 'pageOver', 'splits', 'spill', 'narrow', 'mism', 'empty', 'middle', 'notTable', 'errors'))
            if not ok:
                fails += 1
            label = preset or prompt
            samples = {}
            for w in widths:
                r = res.get(w) or {}
                for k in ('clip', 'overflow', 'splits', 'spill', 'narrow', 'mism', 'empty', 'middle', 'notTable'):
                    if (r.get(k) or []) and k not in samples:
                        samples[k] = [str(x)[:90] for x in (r.get(k) or [])[:4]]
            rows.append({'case': label, 'ok': ok, 'agg': agg, 'byWidth': detail,
                         'samples': samples, 'error': res.get('error')})
            print(('PASS' if ok else 'FAIL'), label, 'tables=%d' % agg['tables'],
                  'scroll=%d clip=%d pageOver=%d splits=%d spill=%d narrow=%d mism=%d empty=%d middle=%d notTable=%d err=%d'
                  % (agg['overflow'], agg['clip'], agg['pageOver'], agg['splits'], agg['spill'], agg['narrow'],
                     agg['mism'], agg['empty'], agg['middle'], agg['notTable'], agg['errors']), flush=True)
        b.close()
    total = len(rows)
    print(json.dumps({'cases': total, 'pass': total - fails, 'fail': fails}, ensure_ascii=False))
    path = os.path.join(ROOT, args.out)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    json.dump(rows, open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    sys.exit(0 if fails == 0 else 1)


if __name__ == '__main__':
    main()
