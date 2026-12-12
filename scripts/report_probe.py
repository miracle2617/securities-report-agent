#!/usr/bin/env python3
"""리포트 밀도 측정 — 브라우저 없이 agents-data.js를 quickjs로 실행.

측정 항목(종목별)
  sections : 섹션 수
  tables   : 표 개수(값이 있는 표만)
  cells    : 전체 셀 수
  filled   : 값이 있는 셀 수 (비율)
  unknown  : '미확인'·'—' 셀 수 (비율)
  chars    : 본문 글자 수(문단·불릿·요약·결론)
  pages    : 추정 지면 (본문 1,500자 + 표 1개당 0.4쪽, 최소 1)

사용
  python3 scripts/report_probe.py --data data/company-data.js --engine agents-data.js \
      --prompts "피노(033790),HB테크놀러지(078150),AAPL" --out data/report-probe.json
"""
import argparse
import json
import os
import sys

import quickjs

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))

FAKE_DOM = """
var window = {};
var document = {
  createElement: function(){ return {style:{}, classList:{add:function(){},remove:function(){}}, appendChild:function(){}, setAttribute:function(){}, innerHTML:''}; },
  querySelector: function(){ return null; },
  querySelectorAll: function(){ return []; },
  addEventListener: function(){},
  body: {appendChild:function(){}}
};
var navigator = {userAgent:'probe'};
var location = {href:'https://probe.local/'};
var localStorage = {getItem:function(){return null},setItem:function(){}};
"""

PROBE = r"""
(function(){
  function txt(v){ return (v===null||v===undefined)?'':String(v); }
  function cellsOfTable(t){
    var out=[];
    if(!t||!t.rows) return out;
    t.rows.forEach(function(r){
      if(Array.isArray(r)){ r.forEach(function(c){ out.push(txt(c)); }); }
      else if(r&&r.values){ r.values.forEach(function(c){ out.push(txt(c)); }); }
      else if(r&&r.cells){ r.cells.forEach(function(c){ out.push(txt(c)); }); }
    });
    return out;
  }
  var o = window.SRS.buildReport(PROMPT, 'smart', null);
  var r = o.report;
  var keys = ['keyTable','peerTable','productTable','growthTable','matrix','riskMatrix','balanceTable','quarterTable','marketTable','segmentTrend','costTable','returnTable','consensus','regionTable','flowTable','brandTable'];
  var tables=0, cells=[], filled=0, unknown=0;
  keys.forEach(function(k){
    var t=r[k];
    if(!t||!t.rows||!t.rows.length) return;
    var cs=cellsOfTable(t);
    if(!cs.length) return;
    var solid=cs.filter(function(c){return c.replace(/\s/g,'')!=='';});
    if(!solid.length) return;
    tables++; cells=cells.concat(cs);
  });
  // 세그먼트·피어 차트는 표가 아니므로 제외. 표로 렌더되는 productTable 등만 집계.
  cells.forEach(function(c){
    var v=c.replace(/\s/g,'');
    if(v===''||v==='—'||v==='-'||v==='null'||v==='undefined'||v==='NaN'){ unknown++; }
    else if(v.indexOf('미확인')>=0){ unknown++; filled++; }
    else filled++;
  });
  var chars=0;
  (r.sections||[]).forEach(function(s){
    chars += (s.lead||'').length;
    (s.paragraphs||[]).forEach(function(p){ chars+=txt(p).length; });
    (s.bullets||[]).forEach(function(b){ chars+=txt(b&&b[0]).length+txt(b&&b[1]).length; });
  });
  (r.summary||[]).forEach(function(s){ chars += txt(s.body).length + txt(s.title).length; });
  chars += txt(r.conclusion&&r.conclusion.body).length;
  var pages = Math.max(1, Math.ceil(chars/1500 + tables*0.4));
  return JSON.stringify({name:r.company&&r.company.name, key:r.key, preset:r.isPreset,
    sections:(r.sections||[]).length, tables:tables, cells:cells.length,
    filled:filled, unknown:unknown,
    fillRate: cells.length? +(filled/cells.length*100).toFixed(1) : 0,
    unknownRate: cells.length? +(unknown/cells.length*100).toFixed(1) : 0,
    chars:chars, pages:pages, badge:r.dataBadge,
    firstSection:(r.sections&&r.sections[0]&&r.sections[0].title)||'',
    tags:(r.sections||[]).map(function(s){return s.key+':'+(s.tag||'');})});
})()
"""


def probe(data, engine, prompt):
    ctx = quickjs.Context()
    ctx.eval(FAKE_DOM)
    ctx.eval(open(data, encoding='utf-8').read())
    ctx.eval(open(engine, encoding='utf-8').read())
    ctx.eval('var PROMPT=' + json.dumps(prompt, ensure_ascii=False) + ';')
    return json.loads(ctx.eval(PROBE))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--data', default='data/company-data.js')
    ap.add_argument('--engine', default='agents-data.js')
    ap.add_argument('--prompts', default='')
    ap.add_argument('--out', default='')
    args = ap.parse_args()
    prompts = [p.strip() for p in args.prompts.split('||') if p.strip()]
    rows = []
    for p in prompts:
        try:
            rows.append(probe(args.data, args.engine, p))
        except Exception as e:
            rows.append({'prompt': p, 'error': str(e)[:300]})
    print(json.dumps(rows, ensure_ascii=False, indent=1))
    if args.out:
        json.dump(rows, open(os.path.join(ROOT, args.out), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
