#!/usr/bin/env python3
"""유니버스 전 종목 리포트 생성 스윕 — 단위·빈 항목·산술·상투어를 데이터 수준에서 전수 검사.

브라우저 한 번에 종목 200개씩 묶어 `SRS.buildReport` → `SRS.editorialFor`(문체 보강 포함)를
실제로 실행하고, 만들어진 리포트 객체를 아래 규칙으로 검사한다. 샘플이 아니라 유니버스 전체.

검사 규칙
  U1 비KRW 종목의 단위 문자열에 '원'/'억원'/'조원'이 붙으면 위반 (KPI·표·각주·차트 단위·본문)
  U2 금액 표에 보고 통화 단위 표기가 없으면 위반
  U3 세줄 요약 항목이 비어 있으면 위반
  U4 빈 표·빈 행·빈 셀('', None, NaN, undefined, 'null')
  U5 재무상태표 항등식(자산 = 부채 + 자본) 위반
  U6 차트 단위 없음/통화 불일치
  U7 상투어·말줄임('공통 사업 키워드', '…' 셀)
  U8 구성비 표 합계가 100±2%가 아니면 위반(합계 행이 있는 표만)

사용
  python3 scripts/qa_universe.py --market kr --batch 200 --offset 0
  python3 scripts/qa_universe.py --market us --batch 200 --offset 0 --tickers AAPL,MSFT
  python3 scripts/qa_universe.py --report           # 누적 결과 요약
"""
import argparse
import functools
import glob
import http.server
import json
import os
import socketserver
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'qa-universe')
os.makedirs(OUT, exist_ok=True)

SWEEP_JS = r"""
window.__sweepOne = function (ticker, promptOverride, expectCcy) {
  const SRS = window.SRS;
  const out = { ticker: ticker, v: [] };
  const add = (code, detail) => out.v.push(code + ': ' + detail);
  let rep = null, parsed = null;
  try {
    const prompt = promptOverride || (ticker + ' 기업분석 리포트 작성해줘');
    parsed = SRS.parsePrompt(prompt);
    const built = SRS.buildReport(prompt, 'smart', { files: [], text: '' });
    rep = built.report;
    try { if (SRS.editorialFor) SRS.editorialFor(rep); } catch (e) {}
    try { if (SRS.analystVoice) SRS.analystVoice(rep, true); } catch (e) {}
  } catch (e) {
    out.err = String(e && e.message ? e.message : e).slice(0, 140);
    return out;
  }
  const ccy = String((rep.company && rep.company.currency) || 'KRW').toUpperCase();
  out.ccy = ccy;
  out.name = (rep.company && rep.company.name) || '';
  /* U9 통화-티커 교차 검증: 샤드(그 CIK의 XBRL) 통화와 리포트 통화가 다르면 오염 */
  if (expectCcy && String(expectCcy).toUpperCase() !== ccy) {
    add('U9', '리포트 통화 ' + ccy + ' ≠ 공시 통화 ' + String(expectCcy).toUpperCase());
  }
  const KR = ccy === 'KRW';
  const wonRx = /[0-9][0-9,.]*\s*(억원|조원|백만원)|[0-9][0-9,.]*\s*원(?![A-Za-z])/;
  const unitTok = KR ? /억원|조원|백만원|원\)|단위\s*원|[\d,]\s*원/ : ccy === 'USD' ? /\$M|\$B|USD/ : new RegExp(ccy + '\\s*백만|' + ccy);
  const moneyCell = (s) => /[0-9]/.test(String(s)) && (/\$|억원|조원|원|백만|EUR|USD|DKK|TWD|CNY|JPY|GBP|CHF/.test(String(s)));
  const strings = [];
  /* 환율('1,450원')은 원화 표기가 정상인 맥락이라 U1 검사에서 제외한다 */
  const scrub = (s) => String(s).replace(/[^.。]*환율[^.。]*/g, ' ').replace(/원\/달러[^.。]*/g, ' ');
  const push = (s) => { if (s !== null && s !== undefined && String(s).trim()) strings.push(scrub(s)); };

  /* 표 */
  const KEYS = ['marketTable', 'segmentTrend', 'keyTable', 'quarterTable', 'costTable', 'balanceTable', 'returnTable',
    'consensus', 'productTable', 'brandTable', 'peerTable', 'growthTable', 'riskMatrix', 'regionTable', 'matrix',
    'orderTable', 'sectorKpiTable', 'backlogTable'];
  const tables = [];
  KEYS.forEach((k) => { const t = rep[k]; if (t && Array.isArray(t.rows)) tables.push([k, t]); });
  (rep.quarterDetail || []).forEach((t, i) => { if (t && t.rows) tables.push(['quarterDetail' + i, t]); });
  let moneyTables = 0, declared = 0;
  tables.forEach(([k, t]) => {
    const rows = (t.rows || []);
    if (!rows.length) { add('U4', k + ' 빈 표'); }
    const heads = (t.columns || []).map(String);
    const flatCells = [];
    rows.forEach((row, ri) => {
      const cells = Array.isArray(row) ? row : (row && row.values) || [];
      if (!cells.length) { add('U4', k + ' 빈 행 ' + ri); return; }
      cells.forEach((cell, ci) => {
        const s = String(cell === null || cell === undefined ? '' : cell).trim();
        flatCells.push(s);
        if (s === '' || s === 'null' || s === 'undefined' || s === 'NaN') { add('U4', k + ' 빈 셀 r' + ri + 'c' + ci); }
        if (/…$|\.\.\.$/.test(s)) add('U7', k + ' 말줄임 셀');
        if (moneyCell(s)) push(s);
      });
    });
    const flat = scrub(flatCells.join(' '));
    /* U1 통화 오염 — 금액 셀 단위로 본다(설명 문장 속 통화 언급은 제외) */
    if (!KR && wonRx.test(flat)) add('U1', k + ' 비KRW(' + ccy + ')에 원 표기 [' + (flat.match(wonRx) || [''])[0] + ']');
    if (KR) {
      const foreignCell = flatCells.filter((c) => /^(?:\$\s?[\d,.]+\s?[TBM]?|[\d,.]+\s*(?:USD|EUR|DKK|TWD|CNY|JPY|GBP|CHF)(?:\s*백만)?)$/.test(String(c).trim()));
      if (foreignCell.length && k !== 'backlogTable' && k !== 'orderTable') add('U1', k + ' KRW 표에 외화 금액 셀 [' + foreignCell[0] + ']');
    }
    /* U2 단위 선언 */
    const labels = rows.map((r) => (Array.isArray(r) ? r[0] : r && r.label) || '').join(' ');
    const digitCells = flatCells.filter((c) => /[0-9]/.test(c));
    const pctCells = digitCells.filter((c) => /%/.test(c));
    const pctOnly = digitCells.length > 0 && pctCells.length / digitCells.length > 0.8;
    const isMoney = !pctOnly && (unitTok.test(flat + ' ' + labels) ||
      (/매출|영업이익|자산|부채|자본|현금|시가총액|금액/.test(heads.join(' ')) && digitCells.length >= 2));
    if (isMoney && !/EPS|주당|DPS/.test(labels)) {
      moneyTables++;
      const note = String(t.note || '') + ' ' + String(t.unit || '') + ' ' + heads.join(' ') + ' ' + labels;
      if (unitTok.test(note)) declared++;
      else add('U2', k + ' 단위 표기 없음');
    }
    /* U5 재무상태표 항등식 */
    const find = (rx) => rows.filter((r) => Array.isArray(r) && rx.test(String(r[0] || '').trim()))[0];
    const A = find(/^자산\s*총계$/), L = find(/^부채\s*총계$/), E = find(/^자본\s*총계$/);
    const kToNum = (s) => {
      const t = String(s === null || s === undefined ? '' : s);
      let total = 0, hit = false;
      const jo = t.match(/([-−]?[\d,.]+)\s*조/), eok = t.match(/([-−]?[\d,.]+)\s*억/);
      if (jo) { total += parseFloat(jo[1].replace(/,/g, '')) * 10000; hit = true; }
      if (eok) { total += parseFloat(eok[1].replace(/,/g, '')); hit = true; }
      if (!hit && /^[-−]?[\d,.]+$/.test(t.trim())) { total = parseFloat(t.replace(/,/g, '')); hit = true; }
      return hit ? total : null;
    };
    if (A && L && E) {
      for (let ci = 1; ci < A.length; ci++) {
        const a = kToNum(A[ci]), l = kToNum(L[ci]), e = kToNum(E[ci]);
        if (a === null || l === null || e === null) continue;
        if (Math.abs(a - (l + e)) > Math.max(1.5, Math.abs(a) * 0.004)) {
          add('U5', k + ' 자산≠부채+자본 ' + (t.columns[ci] || ci));
        }
      }
    }
    /* U8 구성비 합 */
    const hasTotal = rows.some((r) => /^(합계|총계|계|소계)$/.test(String((Array.isArray(r) ? r[0] : r.label) || '').trim()));
    if (hasTotal) {
      heads.forEach((h, ci) => {
        if (ci === 0 || !/비중|구성|%/.test(h)) return;
        if (/률|마진|성장|변화|PER|PBR|배|ROE|ROA/.test(h)) return;
        const vals = rows.map((r) => parseFloat(String((Array.isArray(r) ? r[ci] : (r.values || [])[ci - 1]) || '').replace(/[^0-9.\-]/g, '')))
          .filter((v) => isFinite(v));
        if (vals.length >= 2 && vals.every((v) => v >= 0 && v <= 100)) {
          const sum = vals.reduce((x, y) => x + y, 0);
          if (Math.abs(sum - 100) > 2) add('U8', k + ' 구성비 합 ' + sum.toFixed(1) + ' (' + h + ')');
        }
      });
    }
  });

  /* U6 차트 단위 */
  ['chart1', 'quarterChart'].forEach((k) => {
    const ch = rep[k];
    if (!ch) return;
    const u = String(ch.unit || '');
    if (!u) { add('U6', k + ' 단위 없음'); return; }
    const ok = KR ? /억원|조원/.test(u) : ccy === 'USD' ? /\$M|\$B|USD/.test(u) : u.indexOf(ccy) >= 0;
    if (!ok) add('U6', k + ' 단위 ' + u + ' ≠ ' + ccy);
  });

  /* U3 세줄 요약 */
  const ed = rep.editorial || {};
  const three = (ed.exec && ed.exec.three) || [];
  if (three.length < 3) add('U3', '세줄 요약 ' + three.length + '개');
  three.forEach((t, i) => { if (!String(t || '').trim() || /^[0-9.\s]+$/.test(String(t).trim())) add('U3', '세줄 요약 ' + (i + 1) + ' 비어 있음'); });

  /* U1 본문·KPI·각주 문자열 */
  const collect = () => {
    ((rep.sections || [])).forEach((s) => {
      push(s.lead); push(s.title); push(s.kicker);
      (s.paragraphs || []).forEach(push);
      (s.bullets || []).forEach((b) => { push(b && b[0]); push(b && b[1]); });
    });
    (rep.summary || []).forEach((x) => { push(x.title); push(x.body); push(x.metric); });
    if (rep.conclusion) { push(rep.conclusion.title); push(rep.conclusion.body); }
    push(rep.headline); push(rep.subhead); push(rep.deck);
    const kp = (ed.exec && ed.exec.kpis) || [];
    kp.forEach((x) => { push(x.value); push(x.sub); push(x.label); });
    tables.forEach(([k, t]) => { push(t.note); push(t.title); });
    (rep.chart1 && push(rep.chart1.unit));
    (rep.quarterChart && push(rep.quarterChart.unit + ' ' + (rep.quarterChart.title || '')));
  };
  collect();
  if (!KR) {
    strings.forEach((s) => { const m = s.match(wonRx); if (m) add('U1', '본문/각주에 원 표기 [' + m[0] + '] ' + s.slice(0, 40)); });
  }
  strings.forEach((s) => { if (/공통 사업 키워드/.test(s)) add('U7', '상투어 ' + s.slice(0, 30)); });

  /* KPI 빈 값 */
  ((ed.exec && ed.exec.kpis) || []).forEach((k, i) => {
    if (!String(k.value || '').trim()) add('U4', 'KPI ' + (i + 1) + ' 값 비어 있음');
  });
  out.tables = tables.length;
  out.moneyTables = moneyTables;
  out.declared = declared;
  out.v = out.v.slice(0, 12);
  return out;
};
"""


def bucket_files(market):
    return sorted(glob.glob(os.path.join(ROOT, 'data', 'quarters', market, '*.json')))


def load_tickers(market, limit=None):
    if market == 'kr':
        kr = json.load(open(os.path.join(ROOT, 'data', 'companies-kr.json'), encoding='utf-8'))
        return sorted(kr.keys())
    us = {}
    for p in glob.glob(os.path.join(ROOT, 'data', 'quarters', 'us', '*.json')):
        us.update(json.load(open(p)).get('c') or {})
    # 분기 샤드에 있는 티커 + usAll(회사 데이터) 티커
    raw = open(os.path.join(ROOT, 'data', 'company-data.js'), encoding='utf-8').read()
    doc = json.loads(raw[raw.index('{'):raw.rindex(';')])
    tick = set(us) | set((doc.get('usAll') or {}))
    tick = [t for t in tick if not str(t).endswith(('W', 'U', 'R')) or str(t).upper() in
            set((doc.get('usAll') or {}))]
    return sorted(tick)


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
    ap.add_argument('--market', default='kr', choices=['kr', 'us'])
    ap.add_argument('--batch', type=int, default=200)
    ap.add_argument('--offset', type=int, default=0)
    ap.add_argument('--tickers', default='')
    ap.add_argument('--port', type=int, default=8970)
    ap.add_argument('--report', action='store_true')
    args = ap.parse_args()

    if args.report:
        return report()

    tickers = args.tickers.split(',') if args.tickers else load_tickers(args.market)
    expect = {}
    if args.market == 'kr':
        expect = {t: 'KRW' for t in tickers}
    else:
        for p in glob.glob(os.path.join(ROOT, 'data', 'quarters', 'us', '*.json')):
            for tk, rec in (json.load(open(p, encoding='utf-8')).get('c') or {}).items():
                if rec.get('cur'):
                    expect[tk] = rec['cur']
    batch = tickers[args.offset:args.offset + args.batch]
    if not batch:
        print('no tickers at offset', args.offset)
        return
    serve(args.port)
    base = 'http://127.0.0.1:%d/index.html?qa=1' % args.port
    rows = []
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 1440, 'height': 900}, locale='ko-KR')
        pg = ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
        pg.goto(base, wait_until='networkidle')
        pg.evaluate(SWEEP_JS)
        for t in batch:
            try:
                r = pg.evaluate("([t, c]) => window.__sweepOne(t, null, c)", [t, expect.get(t)])
            except Exception as e:
                r = {'ticker': t, 'err': str(e)[:140], 'v': []}
            rows.append(r)
        ctx.close()
        b.close()
    path = os.path.join(OUT, '%s-%06d.json' % (args.market, args.offset))
    json.dump({'market': args.market, 'offset': args.offset, 'count': len(rows), 'rows': rows},
              open(path, 'w', encoding='utf-8'), ensure_ascii=False)
    bad = [r for r in rows if r.get('v') or r.get('err')]
    print('batched %d · clean %d · violation %d · err %d' % (len(rows), len(rows) - len(bad), len(bad) - sum(1 for r in bad if r.get('err')), sum(1 for r in bad if r.get('err'))))
    for r in bad[:8]:
        print(' ', r.get('ticker'), r.get('err') or '; '.join(r['v'][:4]))
    print('saved', path)


def report():
    files = sorted(glob.glob(os.path.join(OUT, '*.json')))
    seen = {}
    for f in files:
        d = json.load(open(f, encoding='utf-8'))
        for r in d['rows']:
            seen[r['ticker']] = r
    from collections import Counter
    codes = Counter()
    bad = []
    for t, r in seen.items():
        if r.get('v'):
            bad.append((t, r['v']))
            for v in r['v']:
                codes[v.split(':')[0]] += 1
        if r.get('err'):
            codes['ERR'] += 1
    print(json.dumps({'checked': len(seen), 'violating': len(bad), 'byRule': codes.most_common(),
                      'sample': bad[:10]}, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
