#!/usr/bin/env python3
"""오프라인 내보내기 하네스 — 브라우저 없이 app JS로 실제 DOCX/PPTX 바이트를 만든다.

quickjs 위에서 window/document/Blob/DOMParser 를 최소 스텁으로 올린 뒤
data/company-data.js → agents-data.js → self-improve.js → 패키지 빌더 순서로 로드한다.
만들어진 파일은 Python 쪽에서 엄격 스키마 검사(scripts/qa_ooxml_schema.py)로 넘긴다.

사용
  python3 scripts/export_offline.py "삼성전자 3분기 재무제표" --out tmp/out --fmt docx,pptx
"""
import argparse
import json
import os
import sys

import quickjs

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))

STUB = r"""
var window = globalThis;
var console = { log: function(){}, error: function(){}, warn: function(){} };
var navigator = { userAgent: 'harness' };
window.navigator = navigator;
function Blob(parts, opts) { this.parts = parts; this.type = (opts && opts.type) || ''; this.size = parts && parts[0] ? parts[0].length : 0; }
window.Blob = Blob;
window.URL = { createObjectURL: function(){ return 'blob:x'; }, revokeObjectURL: function(){} };
var document = {
  createElement: function(){ return { style: {}, click: function(){}, remove: function(){}, setAttribute: function(){} }; },
  body: { appendChild: function(){} },
  getElementsByTagName: function(){ return []; },
  addEventListener: function(){},
  querySelector: function(){ return null; }
};
window.document = document;
function DOMParser() {}
DOMParser.prototype.parseFromString = function (s) {
  /* 자기검사는 브라우저 DOM 기반이라 여기서는 통과시키고, 실제 검증은 XSD 검사기가 한다 */
  var empty = { length: 0 };
  return {
    getElementsByTagName: function () { return empty; },
    documentElement: null
  };
};
window.DOMParser = DOMParser;
function TextDecoder(){}
window.TextDecoder = TextDecoder;
"""


def load(ctx, rel):
    path = os.path.join(ROOT, rel)
    with open(path, encoding='utf-8') as f:
        src = f.read()
    ctx.eval(src)


B64 = r"""
function __b64(u) {
  var T = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  var out = '';
  var n = u.length;
  for (var i = 0; i < n; i += 3) {
    var b0 = u[i], b1 = i + 1 < n ? u[i + 1] : 0, b2 = i + 2 < n ? u[i + 2] : 0;
    out += T.charAt(b0 >> 2) + T.charAt(((b0 & 3) << 4) | (b1 >> 4)) +
      (i + 1 < n ? T.charAt(((b1 & 15) << 2) | (b2 >> 6)) : '=') +
      (i + 2 < n ? T.charAt(b2 & 63) : '=');
  }
  return out;
}
"""


def to_bytes(ctx, expr):
    """Uint8Array → base64 로 받아 Python bytes 로 (NUL 안전)."""
    s = ctx.eval(expr)
    if not isinstance(s, str):
        raise SystemExit('하네스: base64 문자열을 받지 못했습니다: %r' % (s,))
    import base64
    return base64.b64decode(s)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('prompt')
    ap.add_argument('--out', default='tmp/out')
    ap.add_argument('--fmt', default='docx,pptx')
    ap.add_argument('--preset', default='')
    ap.add_argument('--report-json', default='')
    args = ap.parse_args()
    os.makedirs(os.path.join(ROOT, args.out), exist_ok=True)

    ctx = quickjs.Context()
    ctx.eval(STUB)
    ctx.eval(B64)
    load(ctx, 'data/company-data.js')
    load(ctx, 'agents-data.js')
    load(ctx, 'self-improve.js')
    load(ctx, 'docx-exporter.js')
    load(ctx, 'pptx-exporter.js')

    ctx.eval("var __prompt = " + json.dumps(args.prompt) + ";")

    # 분기 샤드를 미리 주입 (브라우저의 fetch 대신)
    parsed = json.loads(ctx.eval("JSON.stringify(SRS.parsePrompt(__prompt))"))
    key = ''
    if parsed.get('matchedPreset'):
        c = (parsed.get('matchedPreset') or {}).get('company') or {}
        key = str(c.get('code') or c.get('ticker') or '')
    if not key:
        hit = json.loads(ctx.eval("JSON.stringify(SRS.realLookup(SRS.parsePrompt(__prompt)) || {})"))
        key = str(hit.get('id') or parsed.get('code') or parsed.get('ticker') or '')
    key = key.upper()
    if key:
        import string
        bucket = '%02d' % (sum(ord(ch) for ch in key) % 64)
        market = 'kr' if key.isdigit() and len(key) == 6 else 'us'
        qp = os.path.join(ROOT, 'data', 'quarters', market, bucket + '.json')
        if os.path.exists(qp):
            pay = json.load(open(qp, encoding='utf-8'))
            rec = (pay.get('c') or {}).get(key)
            if rec:
                ctx.eval("SRS.quarterData[" + json.dumps(key) + "] = " + json.dumps(rec, ensure_ascii=False) + ";")
                print('quarter shard:', market, bucket, key, len(rec.get('q') or {}), 'periods')
    if args.report_json:
        with open(args.report_json, encoding='utf-8') as f:
            rep = json.load(f)
        ctx.eval("var __report = " + json.dumps(rep, ensure_ascii=False) + ";")
    else:
        out = ctx.eval("JSON.stringify((function(){var b=SRS.buildReport(__prompt,'smart',null);return b.report;})())")
        rep = json.loads(out)
        ctx.eval("var __report = " + json.dumps(rep, ensure_ascii=False) + ";")
    name = rep.get('company', {}).get('name', 'report')
    code = rep.get('company', {}).get('ticker') or rep.get('company', {}).get('code') or 'X'
    print('report:', name, code, 'sections', len(rep.get('sections') or []),
          'quarterTable', bool(rep.get('quarterTable')))

    made = []
    if 'docx' in args.fmt:
        b64expr = ("(function(){var blob=SRS.docx.buildBlob(__report, {}, {});"
                   "return __b64(blob.parts[0]);})()")
        data = to_bytes(ctx, b64expr)
        p = os.path.join(ROOT, args.out, (name + '_' + str(code) + '_offline.docx'))
        open(p, 'wb').write(data)
        made.append(p)
    if 'pptx' in args.fmt:
        expr = ("(function(){var out=PPTX.buildBlob(__report, {});"
                "return __b64(out.bytes);})()")
        data = to_bytes(ctx, expr)
        p = os.path.join(ROOT, args.out, (name + '_' + str(code) + '_offline.pptx'))
        open(p, 'wb').write(data)
        made.append(p)
    for p in made:
        print('wrote', os.path.relpath(p, ROOT), os.path.getsize(p), 'bytes')


if __name__ == '__main__':
    sys.exit(main())
