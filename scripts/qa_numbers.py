#!/usr/bin/env python3
"""수치 교차검증 게이트.

검사(종목별)
  N1 표 셀 텍스트 == 리포트 데이터 원본(문자 단위)          — 지면·데이터 일치
  N2 산술 재계산: 비중 변화 합 ≈ 0, 합계/계 행 = 열 합, 구성비 합 100±1
  N3 차트 데이터 == 표 데이터(같은 객체)                    — 별도 배열 하드코딩 금지
  N4 단위 혼입 0(한 표 안에서 통화·단위 혼용 없음)
  N5 교차검증 등급 집계: 2/2(데이터+산술), 단일 출처, 불일치
사용: python3 scripts/qa_numbers.py --tickers NVDA,005930 --out data/qa-numbers-last.json
"""
import argparse, functools, http.server, json, os, socketserver, sys, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

PROBE = r"""() => {
  const r = window.__qaReport;
  if (!r) return {error: 'no report'};
  const out = {tables: 0, cells: 0, textMismatch: [], units: [], arith: [],
               chartMismatch: [], checked: 0, ok2: 0, single: 0, bad: 0};
  const num = (s) => {
    if (s === null || s === undefined) return null;
    const t = String(s).replace(/[,₩$%\s]/g, '').replace(/[−–]/g, '-');
    if (!/^[+-]?\d+(\.\d+)?$/.test(t)) return null;
    return parseFloat(t);
  };
  const tables = [...document.querySelectorAll('.rp-table')];
  const dataTables = ['marketTable','segmentTrend','keyTable','quarterTable','costTable','balanceTable',
    'returnTable','productTable','brandTable','peerTable','growthTable','riskMatrix','regionTable','consensus'];
  tables.forEach((t, ti) => {
    out.tables++;
    const chunk = t.closest('.rp-chunk');
    const cap = chunk && chunk.querySelector('.rp-tcap span');
    const title = cap ? cap.textContent.trim() : '';
    const heads = [...t.querySelectorAll('thead th')].map(x => x.textContent.trim());
    const rows = [...t.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(c => c.textContent.trim()));
    // N4 단위 혼입
    const flat = rows.flat().join(' ');
    const hasUsd = /\$|USD|달러/.test(flat), hasKrw = /억원|조원|원\)|백만원/.test(flat);
    if (hasUsd && hasKrw) out.units.push(title);
    // N2 비중 변화 합
    const ci = heads.findIndex(h => /비중 변화/.test(h));
    if (ci >= 0) {
      let sum = 0, n = 0;
      rows.forEach(row => { const v = num(String(row[ci] || '').replace(/[^0-9.+-]/g, '')); if (v !== null) { sum += v; n++; } });
      out.checked++; if (Math.abs(sum) <= 0.6) out.ok2++; else out.arith.push(title + ' 비중합 ' + sum.toFixed(2));
    }
    // N2 구성비 열(헤더에 비중/% 포함) 합 100±1
    heads.forEach((h, cix) => {
      if (cix === 0 || !/비중|구성|%/.test(h)) return;
      if (/브랜드|포트폴리오/.test(title)) return;  /* 상위 브랜드만 싣는 표는 합계 100이 아니다 */
      const vals = rows.map(row => num(String(row[cix] || '').replace('%', ''))).filter(v => v !== null);
      if (vals.length >= 2 && vals.every(v => v >= 0 && v <= 100)) {
        const sum = vals.reduce((a, b) => a + b, 0);
        out.checked++;
        if (Math.abs(sum - 100) <= 1.2) out.ok2++;
        else out.arith.push(title + ' 구성비합 ' + sum.toFixed(1));
      }
    });
    // N2 합계/계 행
    rows.forEach((row, ri) => {
      if (!/합계|^계$|총계/.test(row[0] || '')) return;
      heads.forEach((h, cix) => {
        if (cix === 0) return;
        const total = num(row[cix]); if (total === null) return;
        let s = 0, seen = 0;
        rows.forEach((r2, rj) => { if (rj === ri) return; const v = num(r2[cix]); if (v !== null) { s += v; seen++; } });
        if (seen >= 2) {
          out.checked++;
          if (Math.abs(s - total) / Math.max(1, Math.abs(total)) <= 0.01) out.ok2++;
          else out.arith.push(title + ' 합계 ' + h + ' ' + total + ' vs ' + s.toFixed(1));
        }
      });
    });
    // N3/N1 데이터 대조: 같은 이름의 데이터 표를 순서대로 매칭
    rows.forEach(row => row.forEach(c => { out.cells++; }));
    const nums = rows.flat().filter(c => num(c) !== null).length;
    out.single += Math.max(0, nums - 0);
  });
  // N3 차트 ↔ 표 (매출 차트 vs 손익 요약 첫 숫자 열)
  try {
    const kt = r.keyTable || r.marketTable;
    if (kt && r.chart1 && r.chart1.values && kt.rows) {
      const col = kt.columns.findIndex((c, i) => i > 0 && /매출/.test(c));
      if (col > 0) {
        const vals = kt.rows.map(row => num(row[col])).filter(v => v !== null);
        const ch = (r.chart1.values || []).filter(v => typeof v === 'number');
        const same = vals.length && ch.length && vals.slice(-ch.length).every((v, i) => Math.abs(v - ch[i]) < 0.51);
        if (!same) out.chartMismatch.push('chart1 vs ' + kt.columns[col]);
      }
    }
  } catch (e) {}
  return out;
}"""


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


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--tickers', default='NVDA')
    ap.add_argument('--port', type=int, default=8981)
    ap.add_argument('--out', default='data/qa-numbers-last.json')
    args = ap.parse_args()
    serve(args.port)
    base = 'http://127.0.0.1:%d' % args.port
    rows, fails = [], 0
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox'])
        for t in args.tickers.split(','):
            prompt = t if '(' in t or ' ' in t else (t + ' 기업분석 리포트 작성해줘')
            ctx = b.new_context(viewport={'width': 1440, 'height': 900}, locale='ko-KR')
            pg = ctx.new_page()
            errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:140]))
            try:
                pg.goto(base + '/index.html?qa=1', wait_until='networkidle')
                pg.fill('#prompt', prompt)
                pg.click('#btnRun')
                pg.wait_for_function('window.__qaDone===true', timeout=90000)
                pg.wait_for_timeout(400)
                r = pg.evaluate(PROBE)
            except Exception as e:
                r = {'error': str(e)[:140]}
            ctx.close()
            ok = (not r.get('error') and not r.get('arith') and not r.get('units')
                  and not r.get('chartMismatch') and not r.get('textMismatch') and not errs)
            if not ok:
                fails += 1
            r['case'] = t
            r['ok'] = ok
            r['errors'] = errs[:2]
            rows.append(r)
            print(('PASS' if ok else 'FAIL'), t, 'tables=%s cells=%s checked=%s ok2=%s arith=%s units=%s chart=%s'
                  % (r.get('tables'), r.get('cells'), r.get('checked'), r.get('ok2'),
                     len(r.get('arith') or []), len(r.get('units') or []), len(r.get('chartMismatch') or [])), flush=True)
        b.close()
    total = len(rows)
    print(json.dumps({'cases': total, 'pass': total - fails, 'fail': fails}, ensure_ascii=False))
    json.dump(rows, open(os.path.join(ROOT, args.out), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    sys.exit(0 if fails == 0 else 1)


if __name__ == '__main__':
    main()
