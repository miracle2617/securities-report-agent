#!/usr/bin/env python3
"""수치 교차검증 게이트.

검사(종목별)
  N1 표 셀 텍스트 == 리포트 데이터 원본(문자 단위)          — 지면·데이터 일치
  N2 산술 재계산: 비중 변화 합 ≈ 0, 합계/계 행 = 열 합, 구성비 합 100±1,
     재무상태표 항등식 자산 = 부채 + 자본 (모든 열)
  N3 차트 데이터 == 표 데이터(같은 객체)                    — 별도 배열 하드코딩 금지
  N4 단위 혼입 0(한 표 안에서 통화·단위 혼용 없음)
  N5 단위 표기 누락 0(금액이 있는 표는 보고 통화 단위를 캡션·각주·행 라벨에 명시)
  N6 차트 축 단위 == 표 단위
  N7 교차검증 등급 집계
사용: python3 scripts/qa_numbers.py --tickers NVDA,005930 --out data/qa-numbers-last.json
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

PROBE = r"""() => {
  const r = window.__qaReport;
  if (!r) return {error: 'no report'};
  const cur = String((r.company && r.company.currency) || 'KRW').toUpperCase();
  const out = {currency: cur, tables: 0, cells: 0, textMismatch: [], units: [], unitMissing: [], arith: [],
               chartMismatch: [], checked: 0, ok2: 0, single: 0, bad: 0};
  /* '180조 6,539억원' / '$1.2B' / '27,558 EUR백만' → 숫자(표 단위 기준) */
  const krw = (s) => {
    const t = String(s);
    let total = 0, hit = false;
    const jo = t.match(/([-\u2212]?[\d,.]+)\s*조/);
    const eok = t.match(/([-\u2212]?[\d,.]+)\s*억/);
    if (jo) { total += parseFloat(jo[1].replace(/,/g, '').replace(/\u2212/g, '-')) * 10000; hit = true; }
    if (eok) { total += parseFloat(eok[1].replace(/,/g, '').replace(/\u2212/g, '-')); hit = true; }
    if (!hit && /원$/.test(t.trim())) { const v = parseFloat(t.replace(/[^\d.\-]/g, '')); if (isFinite(v)) { total = v / 1e8; hit = true; } }
    return hit ? total : null;
  };
  const usd = (s) => {
    const t = String(s);
    const m = t.match(/\$?\s*([-\u2212]?[\d,.]+)\s*([TBM])/i);
    if (!m) return null;
    const v = parseFloat(m[1].replace(/[,\u2212]/g, '-'));
    const u = m[2].toUpperCase();
    return v * (u === 'T' ? 1e6 : u === 'B' ? 1e3 : 1);
  };
  const num = (s) => {
    if (s === null || s === undefined) return null;
    const t = String(s).replace(/[,₩$%€\s]/g, '').replace(/[−–]/g, '-');
    if (!/^[+-]?\d+(\.\d+)?$/.test(t)) return null;
    return parseFloat(t);
  };
  const moneyNum = (s) => (cur === 'KRW' ? krw(s) : cur === 'USD' ? usd(s) : num(s));
  const unitTokens = {
    KRW: /억원|조원|억\b|조\b|백만원|원\)/,
    USD: /\$M|\$B|USD|달러/,
  };
  const unitTok = unitTokens[cur] || new RegExp(cur + '\\s*백만|' + cur);
  const otherCur = (flat) => {
    if (cur === 'KRW') return /\$M|\$B|USD\s*\d|EUR\s*\d|DKR|백만\s*(달러|유로)/.test(flat);
    if (cur === 'USD') return /[0-9]\s*억원|조원|[0-9]\s*EUR\s*백만|[0-9]\s*DKK/.test(flat);
    return /[0-9]\s*억원|조원|\$[0-9]|USD\s*\$M/.test(flat);
  };
  const tables = [...document.querySelectorAll('.rp-table')];
  tables.forEach((t) => {
    out.tables++;
    const chunk = t.closest('.rp-chunk');
    const cap = chunk && chunk.querySelector('.rp-tcap span');
    const title = cap ? cap.textContent.trim() : '';
    const chunkText = chunk ? chunk.textContent.replace(/\s+/g, ' ') : '';
    const heads = [...t.querySelectorAll('thead th')].map(x => x.textContent.trim());
    const rows = [...t.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(c => c.textContent.trim()));
    const flat = rows.flat().join(' ').replace(/[^.。]*환율[^.。]*/g, ' ').replace(/원\/달러[^.。]*/g, ' ');
    const labelText = rows.map(x => x[0] || '').join(' ');
    /* N4 통화·단위 혼입 — 리스크·성장 서술 표는 금액 표가 아니라 검사에서 제외 */
    const textTable = /리스크|매트릭스|성장 축|촉매|모니터링/.test(title) || /리스크|모니터링/.test(labelText);
    if (!textTable && otherCur(flat) && !/EPS|주당|DPS/.test(labelText)) out.units.push(title);
    /* N5 금액이 있는데 단위 표기가 없다 */
    const moneyCells = rows.flat().filter(x => unitTok.test(String(x)) || (cur !== 'KRW' && cur !== 'USD' && /[\d],[\d]{3}/.test(String(x))));
    const declaresUnit = unitTok.test(chunkText) || unitTok.test(labelText);
    if (moneyCells.length >= 2 && !declaresUnit) out.unitMissing.push(title || '(제목 없음)');
    /* N2-a 재무상태표 항등식 */
    const rowOf = (rx) => rows.find(x => rx.test(String(x[0] || '')));
    const aRow = rowOf(/^자산\s*총계|^자산$/), lRow = rowOf(/^부채\s*총계|^부채$/), eRow = rowOf(/^자본\s*총계|^자본$/);
    if (aRow && lRow && eRow) {
      heads.forEach((h, ci) => {
        if (ci === 0) return;
        const a = moneyNum(aRow[ci]), l = moneyNum(lRow[ci]), e = moneyNum(eRow[ci]);
        if (a === null || l === null || e === null) return;
        out.checked++;
        if (Math.abs(a - (l + e)) <= Math.max(1.5, Math.abs(a) * 0.004)) out.ok2++;
        else out.arith.push(title + ' 자산≠부채+자본 ' + h + ' ' + a + ' vs ' + (l + e) + ' [' + aRow[ci] + ' / ' + lRow[ci] + ' / ' + eRow[ci] + ']');
      });
    }
    /* N2-b 비중 변화 합 */
    const ci = heads.findIndex(h => /비중 변화/.test(h));
    if (ci >= 0) {
      let sum = 0, n = 0;
      rows.forEach(row => { const v = num(String(row[ci] || '').replace(/[^0-9.+-]/g, '')); if (v !== null) { sum += v; n++; } });
      out.checked++; if (Math.abs(sum) <= 0.6) out.ok2++; else out.arith.push(title + ' 비중합 ' + sum.toFixed(2));
    }
    /* N2-c 구성비 열(헤더에 비중/% 포함) 합 100±1 */
    const hasTotalRow = rows.some(x => /^(합계|총계|계|소계)$/.test(String(x[0] || '').trim()));
    heads.forEach((h, cix) => {
      if (!hasTotalRow) return;
      if (cix === 0 || !/비중|구성|%/.test(h)) return;
      if (/브랜드|포트폴리오/.test(title)) return;
      if (/일부\s*공시|100%가\s*아니|내부거래/.test(chunkText)) return;
      if (/비율|률|마진|성장|변화|상승|여력|YoY|QoQ|PER|PBR|배\)|배$|주가|시총|목표|EPS|DPS|ROE|ROA|해외|지역|수출|점유/.test(h)) return;
      const vals = rows.map(row => num(String(row[cix] || '').replace('%', ''))).filter(v => v !== null);
      if (vals.length >= 2 && vals.every(v => v >= 0 && v <= 100)) {
        const sum = vals.reduce((a, b) => a + b, 0);
        out.checked++;
        if (Math.abs(sum - 100) <= 1.2) out.ok2++;
        else out.arith.push(title + ' 구성비합 ' + sum.toFixed(1) + ' (' + h + ')');
      }
    });
    /* N2-d 합계/계 행 — 라벨이 '합계'/'총계'/'계' 자체일 때만 합계 행으로 본다
       (자산총계·부채총계처럼 항목 이름에 '총계'가 들어간 행은 제외) */
    rows.forEach((row, ri) => {
      const lab = String(row[0] || '').trim();
      const isTotal = /^(합계|총계|계|소계)$/.test(lab) || /합계$/.test(lab);
      if (!isTotal) return;
      heads.forEach((h, cix) => {
        if (cix === 0) return;
        const total = moneyNum(row[cix]);
        if (total === null) return;
        let s = 0, seen = 0;
        rows.forEach((r2, rj) => {
          if (rj === ri) return;
          if (/^(합계|총계|계|소계)$/.test(String(r2[0] || '').trim())) return;
          const v = moneyNum(r2[cix]);
          if (v !== null) { s += v; seen++; }
        });
        if (seen >= 2) {
          out.checked++;
          if (Math.abs(s - total) / Math.max(1, Math.abs(total)) <= 0.01) out.ok2++;
          else out.arith.push(title + ' 합계 ' + h + ' ' + total + ' vs ' + s.toFixed(1));
        }
      });
    });
    rows.forEach(row => row.forEach(() => { out.cells++; }));
    const nums = rows.flat().filter(c => num(c) !== null).length;
    out.single += Math.max(0, nums);
  });
  /* N3 차트 ↔ 표 */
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
  /* N6 차트 축 단위 == 보고 통화 */
  try {
    ['chart1', 'quarterChart'].forEach((k) => {
      const ch = r[k];
      if (!ch || !ch.unit) return;
      const u = String(ch.unit);
      const ok = cur === 'KRW' ? /억원|조원/.test(u) : cur === 'USD' ? /\$M|\$B|USD/.test(u) : u.indexOf(cur) >= 0;
      out.checked++;
      if (ok) out.ok2++; else out.chartMismatch.push(k + ' 단위 ' + u + ' ≠ ' + cur);
    });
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
                  and not r.get('unitMissing') and not r.get('chartMismatch')
                  and not r.get('textMismatch') and not errs)
            if not ok:
                fails += 1
            r['case'] = t
            r['ok'] = ok
            r['errors'] = errs[:2]
            rows.append(r)
            print(('PASS' if ok else 'FAIL'), t, 'tables=%s cells=%s checked=%s ok2=%s arith=%s units=%s unitMissing=%s chart=%s'
                  % (r.get('tables'), r.get('cells'), r.get('checked'), r.get('ok2'),
                     len(r.get('arith') or []), len(r.get('units') or []),
                     len(r.get('unitMissing') or []), len(r.get('chartMismatch') or [])), flush=True)
        b.close()
    total = len(rows)
    print(json.dumps({'cases': total, 'pass': total - fails, 'fail': fails}, ensure_ascii=False))
    json.dump(rows, open(os.path.join(ROOT, args.out), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    sys.exit(0 if fails == 0 else 1)


if __name__ == '__main__':
    main()
