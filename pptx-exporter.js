/* ==========================================================================
   기업분석 에이전트_박영준 · EQUITY RESEARCH STUDIO
   pptx-exporter.js — 편집 가능한 PowerPoint(.pptx) 내보내기
   · 표지 · 목차 · Executive Summary · 4대 목차 · 부록을 슬라이드로 구성
   · 차트는 PowerPoint 네이티브 차트(임베디드 xlsx로 데이터 편집 가능)
   · 표는 네이티브 표(셀·행·열 직접 편집) — 그림이 아니다
   ========================================================================== */
(function (global) {
  'use strict';
  const D = (global.SRS = global.SRS || {}).docx || {};
  if (!D.zip) console.warn('pptx: docx exporter not loaded');
  const P = (global.PPTX = {});
  const BRAND = '기업분석 에이전트_박영준';

  const EMU = 914400;
  const SW = 12192000;   // 13.333in
  const SH = 6858000;    // 7.5in
  const inch = function (v) { return Math.round(v * EMU); };

  const FONT = 'Arial';
  const FONT_EA = '맑은 고딕';
  const NAVY = '1F3350';
  const INK = '121721';
  const ROSE = 'A9812F';
  const SLATE = '4C5768';
  const MUTED = '8B95A3';
  const LINE = 'D8DEE9';
  const MIST = 'F5F7F9';
  const DARK = '13141D';

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }

  /* srgbClr 은 6자리 RRGGBB 만 허용된다(8자리·#·3자리는 PowerPoint '복구' 원인) */
  function hex(color) {
    let s = String(color === null || color === undefined ? '' : color).trim().replace(/^#/, '').toUpperCase();
    if (/^[0-9A-F]{8}$/.test(s)) s = s.slice(2);
    else if (/^[0-9A-F]{3}$/.test(s)) s = s.split('').map(function (c) { return c + c; }).join('');
    return /^[0-9A-F]{6}$/.test(s) ? s : '000000';
  }
  /* DrawingML 정렬값은 l·ctr·r·just… 만 받는다('c' 는 규격 위반) */
  function algnOf(v) {
    const s = String(v || '').toLowerCase();
    if (s === 'c' || s === 'center' || s === 'ctr') return 'ctr';
    if (s === 'r' || s === 'right') return 'r';
    if (s === 'just' || s === 'justify') return 'just';
    return 'l';
  }

  function run(text, o) {
    o = o || {};
    const sz = Math.round((o.size || 10) * 100);
    return '<a:r><a:rPr lang="ko-KR" sz="' + sz + '"' + (o.bold ? ' b="1"' : '') + ' dirty="0">' +
      '<a:solidFill><a:srgbClr val="' + hex(o.color || INK) + '"/></a:solidFill>' +
      '<a:latin typeface="' + FONT + '"/><a:ea typeface="' + FONT_EA + '"/></a:rPr>' +
      '<a:t>' + esc(text) + '</a:t></a:r>';
  }

  function para(text, o) {
    o = o || {};
    const algn = algnOf(o.align || 'l');
    return '<a:p><a:pPr algn="' + algn + '"><a:lnSpc><a:spcPct val="' + Math.round((o.line || 1.12) * 100000) + '"/></a:lnSpc>' +
      '<a:spcBef><a:spcPts val="' + Math.round((o.before || 0) * 100) + '"/></a:spcBef>' +
      '<a:spcAft><a:spcPts val="' + Math.round((o.after || 2) * 100) + '"/></a:spcAft>' +
      (o.bullet ? '' : '<a:buNone/>') + '</a:pPr>' + run(text, o) + '</a:p>';
  }

  function textBox(id, x, y, w, h, paras, o) {
    o = o || {};
    paras = Array.isArray(paras) ? paras : [paras];
    return '<p:sp><p:nvSpPr><p:cNvPr id="' + id + '" name="TextBox ' + id + '"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>' +
      '<p:spPr><a:xfrm><a:off x="' + x + '" y="' + y + '"/><a:ext cx="' + w + '" cy="' + h + '"/></a:xfrm>' +
      '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>' + (o.fill ? '<a:solidFill><a:srgbClr val="' + hex(o.fill) + '"/></a:solidFill>' : '<a:noFill/>') +
      '<a:ln>' + (o.line ? '<a:solidFill><a:srgbClr val="' + hex(o.line) + '"/></a:solidFill>' : '<a:noFill/>') + '</a:ln></p:spPr>' +
      '<p:txBody><a:bodyPr wrap="square" anchor="' + (o.anchor || 't') + '" lIns="0" tIns="0" rIns="0" bIns="0"><a:noAutofit/></a:bodyPr><a:lstStyle/>' +
      /* a:p 는 1개 이상 필수 — 빈 텍스트상자도 빈 문단을 반드시 넣는다 */
      ((function(){var body='';for(var i=0;i<paras.length;i++){if(String(paras[i]).indexOf('<a:p')===0)body+=paras[i];}return body||'<a:p><a:endParaRPr lang="ko-KR"/></a:p>';})()) + '</p:txBody></p:sp>';
  }

  function rect(id, x, y, w, h, fill) {
    return '<p:sp><p:nvSpPr><p:cNvPr id="' + id + '" name="Rect ' + id + '"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>' +
      '<p:spPr><a:xfrm><a:off x="' + x + '" y="' + y + '"/><a:ext cx="' + w + '" cy="' + h + '"/></a:xfrm>' +
      '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="' + hex(fill) + '"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr>' +
      '<p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="ko-KR"/></a:p></p:txBody></p:sp>';
  }

  function tableFrame(id, x, y, w, rows, o) {
    o = o || {};
    const nCols = Math.max.apply(null, rows.map(function (r) { return r.length; }));
    const widths = o.widths && o.widths.length === nCols ? o.widths : new Array(nCols).fill(w / nCols);
    const total = widths.reduce(function (a, b) { return a + b; }, 0) || w;
    const cols = widths.map(function (ww) { return Math.round((ww / total) * w); });
    const rowH = Math.round(inch(o.rowH || 0.28));
    const headH = Math.round(inch(o.headH || 0.3));
    const h = o.height || (headH + rowH * (rows.length - 1));
    const grid = '<a:tblGrid>' + cols.map(function (cw) { return '<a:gridCol w="' + cw + '"/>'; }).join('') + '</a:tblGrid>';
    const trs = rows.map(function (r, ri) {
      const isHead = ri === 0 && o.header !== false;
      const cells = [];
      for (let ci = 0; ci < nCols; ci++) {
        const val = r[ci] === undefined || r[ci] === null ? '' : String(r[ci]);
        const align = isHead ? (ci === 0 ? 'l' : 'r') : (o.align && o.align[ci] ? o.align[ci] : (ci === 0 ? 'l' : 'r'));
        const sz = isHead ? (o.headSize || 7.2) : (o.size || 7.6);
        const color = isHead ? '3A4351' : INK;
        cells.push('<a:tc><a:txBody><a:bodyPr/><a:lstStyle/>' +
          '<a:p><a:pPr algn="' + algnOf(align) + '"><a:buNone/></a:pPr>' +
          run(val, { size: sz, bold: isHead, color: color }) + '</a:p></a:txBody>' +
          '<a:tcPr marL="' + inch(0.05) + '" marR="' + inch(0.05) + '" marT="' + inch(0.02) + '" marB="' + inch(0.02) + '" anchor="ctr">' +
          '<a:lnB w="6350"><a:solidFill><a:srgbClr val="' + (isHead ? 'C8D0DA' : LINE) + '"/></a:solidFill></a:lnB>' +
          '<a:solidFill><a:srgbClr val="' + (isHead ? 'FAFBFC' : (ri % 2 === 0 ? 'FFFFFF' : 'FBFCFD')) + '"/></a:solidFill>' +
          '</a:tcPr></a:tc>');
      }
      return '<a:tr h="' + (isHead ? headH : rowH) + '">' + cells.join('') + '</a:tr>';
    }).join('');
    return '<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="' + id + '" name="Table ' + id + '"/>' +
      '<p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>' +
      '<p:xfrm><a:off x="' + x + '" y="' + y + '"/><a:ext cx="' + w + '" cy="' + h + '"/></p:xfrm>' +
      '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">' +
      '<a:tbl><a:tblPr firstRow="1" bandRow="1"/>' + grid + trs + '</a:tbl></a:graphicData></a:graphic></p:graphicFrame>';
  }

  function chartFrame(id, x, y, w, h, rid) {
    return '<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="' + id + '" name="Chart ' + id + '"/>' +
      '<p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>' +
      '<p:xfrm><a:off x="' + x + '" y="' + y + '"/><a:ext cx="' + w + '" cy="' + h + '"/></p:xfrm>' +
      '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">' +
      '<c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="' + rid + '"/>' +
      '</a:graphicData></a:graphic></p:graphicFrame>';
  }

  function slideXml(shapes) {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
      'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">' +
      '<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
      '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>' +
      shapes.join('') + '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>';
  }

  const THEME = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="기업분석 에이전트_박영준">' +
    '<a:themeElements><a:clrScheme name="Research"><a:dk1><a:srgbClr val="121721"/></a:dk1>' +
    '<a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="1F3350"/></a:dk2>' +
    '<a:lt2><a:srgbClr val="F5F7F9"/></a:lt2><a:accent1><a:srgbClr val="A9812F"/></a:accent1>' +
    '<a:accent2><a:srgbClr val="1F3350"/></a:accent2><a:accent3><a:srgbClr val="8FA0B8"/></a:accent3>' +
    '<a:accent4><a:srgbClr val="C7D0DC"/></a:accent4><a:accent5><a:srgbClr val="4C5768"/></a:accent5>' +
    '<a:accent6><a:srgbClr val="7A5A1C"/></a:accent6><a:hlink><a:srgbClr val="1F3350"/></a:hlink>' +
    '<a:folHlink><a:srgbClr val="7A5A1C"/></a:folHlink></a:clrScheme>' +
    '<a:fontScheme name="Research"><a:majorFont><a:latin typeface="Arial"/><a:ea typeface="맑은 고딕"/><a:cs typeface=""/></a:majorFont>' +
    '<a:minorFont><a:latin typeface="Arial"/><a:ea typeface="맑은 고딕"/><a:cs typeface=""/></a:minorFont></a:fontScheme>' +
    '<a:fmtScheme name="Research"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill>' +
    '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>' +
    '<a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>' +
    '<a:ln w="12700"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>' +
    '<a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>' +
    '<a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle>' +
    '<a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>' +
    '<a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill>' +
    '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements>' +
    '<a:objectDefaults/><a:extraClrSchemeLst/></a:theme>';

  const MASTER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
    'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">' +
    '<p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg><p:spTree>' +
    '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
    '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>' +
    '</p:spTree></p:cSld>' +
    '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>' +
    '<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>' +
    '<p:txStyles><p:titleStyle><a:lvl1pPr algn="l"><a:defRPr sz="2400" b="1"/></a:lvl1pPr></p:titleStyle>' +
    '<p:bodyStyle><a:lvl1pPr algn="l"><a:defRPr sz="1400"/></a:lvl1pPr></p:bodyStyle>' +
    '<p:otherStyle><a:lvl1pPr algn="l"><a:defRPr sz="1200"/></a:lvl1pPr></p:otherStyle></p:txStyles></p:sldMaster>';

  const LAYOUT = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
    'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1">' +
    '<p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
    '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>' +
    '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>';

  /* ------------------------------------------------------------- builder */
  P.buildBlob = function (report, opts) {
    opts = opts || {};
    const E = report.editorial || (global.SRS && global.SRS.editorialFor ? global.SRS.editorialFor(report) : {}) || {};
    const c = report.company || {};
    const ccy = c.currency || 'KRW';
    const H = (global.SRS && global.SRS.helpers) || {};
    const price = function (v) { return H.price ? H.price(v, ccy) : String(v); };
    const slides = [];
    const chartParts = [];
    let uid = 2;

    const today = new Date();
    const dateLabel = today.getFullYear() + '년 ' + (today.getMonth() + 1) + '월 ' + today.getDate() + '일';

    function newSlide() { return { shapes: [], charts: [] }; }
    function addText(sl, x, y, w, h, paras, o) { sl.shapes.push(textBox(uid++, x, y, w, h, paras, o)); }
    function addRect(sl, x, y, w, h, fill) { sl.shapes.push(rect(uid++, x, y, w, h, fill)); }
    function addTable(sl, x, y, w, rows, o) { sl.shapes.push(tableFrame(uid++, x, y, w, rows, o)); }

    function header(sl, label, dark) {
      if (!dark) {
        addRect(sl, 0, 0, SW, inch(0.06), ROSE);
        addText(sl, inch(0.55), inch(0.3), inch(9), inch(0.3), [para(label, { size: 8, bold: true, color: ROSE })]);
        addText(sl, inch(9.6), inch(0.3), inch(3.1), inch(0.3), [para((c.name || '') + ' · ' + dateLabel, { size: 7, color: MUTED, align: 'r' })]);
      }
    }
    function foot(sl, num) {
      addText(sl, inch(0.55), inch(7.08), inch(9), inch(0.24), [para(BRAND + ' · ' + c.name + ' (' + (c.ticker || c.code) + ') · ' + (c.rating || '') + ' / 목표주가 ' + price(c.target), { size: 6.2, color: MUTED })]);
      addText(sl, inch(11.9), inch(7.04), inch(0.9), inch(0.28), [para(String(num), { size: 8, bold: true, color: INK, align: 'r' })]);
    }
    function title(sl, text, sub) {
      addText(sl, inch(0.55), inch(0.72), inch(12.2), inch(0.7), [para(text, { size: 20, bold: true, color: INK, line: 1.08 })]);
      if (sub) addText(sl, inch(0.55), inch(1.42), inch(12.2), inch(0.4), [para(sub, { size: 9, color: SLATE })]);
    }
    function addChart(sl, key, x, y, w, h) {
      if (!D.chartFor || !D.chartFor[key] || (D.chartAvailable && !D.chartAvailable(key, report))) return false;
      const rid = 'rIdC' + (chartParts.length + 1);
      const num = chartParts.length + 1;
      chartParts.push({ key: key, num: num });
      sl.charts.push({ rid: rid, num: num });
      sl.shapes.push(chartFrame(uid++, x, y, w, h, rid));
      return true;
    }

    /* ---------------------------------------------------------- 1. 표지 */
    (function cover() {
      const sl = newSlide();
      addRect(sl, 0, 0, SW, SH, DARK);
      addRect(sl, inch(0.6), inch(0.55), inch(0.1), inch(0.1), ROSE);
      addText(sl, inch(0.85), inch(0.5), inch(8), inch(0.3), [para('INDUSTRY & EQUITY RESEARCH', { size: 8.5, bold: true, color: 'E7DCE1' })]);
      addText(sl, inch(11.2), inch(0.5), inch(1.5), inch(0.3), [para(String(today.getFullYear()), { size: 8.5, color: '8E8B96', align: 'r' })]);
      addText(sl, inch(0.6), inch(1.55), inch(6.5), inch(0.3), [para((E.cover && E.cover.kicker) || ('기업분석 보고서 · ' + (c.market || '')), { size: 9, bold: true, color: ROSE })]);
      addText(sl, inch(0.6), inch(1.85), inch(6.5), inch(0.3), [para((E.cover && E.cover.dateLine) || dateLabel, { size: 8.5, color: '9C97A3' })]);
      addText(sl, inch(0.6), inch(2.3), inch(10), inch(1.0), [para(c.name, { size: 38, bold: true, color: 'FFFFFF' })]);
      addRect(sl, inch(0.62), inch(3.32), inch(0.75), inch(0.05), ROSE);
      const tl = (E.cover && E.cover.title) || [report.headline];
      addText(sl, inch(0.6), inch(3.6), inch(11), inch(1.1), tl.map(function (t) { return para(t, { size: 20, bold: true, color: 'FFFFFF', line: 1.18 }); }));
      addText(sl, inch(0.6), inch(4.85), inch(10.5), inch(0.9), [para((E.cover && E.cover.deck) || report.subhead || '', { size: 9.4, color: 'C6C1CC', line: 1.4 })]);
      const kpis = (E.cover && E.cover.kpis) || [];
      if (kpis.length) {
        addRect(sl, inch(0.6), inch(5.75), inch(12.1), inch(0.012), '3A3742');
        kpis.slice(0, 4).forEach(function (k, i) {
          const x = inch(0.6 + i * 3.03);
          if (i) addRect(sl, x - inch(0.12), inch(5.9), inch(0.008), inch(0.95), '3A3742');
          addText(sl, x, inch(5.9), inch(2.8), inch(0.5), [para(String(k.value), { size: 15, bold: true, color: 'FFFFFF' })]);
          addText(sl, x, inch(6.35), inch(2.8), inch(0.26), [para(String(k.label), { size: 7.5, color: 'A9A4B0' })]);
          addText(sl, x, inch(6.6), inch(2.8), inch(0.26), [para(String(k.sub || ''), { size: 7, color: ROSE })]);
        });
      }
      addText(sl, inch(0.6), inch(7.0), inch(12), inch(0.25), [para('작성 ' + (report.analyst || '박영준') + '   ·   데이터 기준 ' + ((E.cover && E.cover.dateLine) || dateLabel) + '   ·   CONFIDENTIAL', { size: 7, color: '8E8B96' })]);
      slides.push(sl);
    })();

    /* ---------------------------------------------------------- 2. 목차 */
    (function contents() {
      const sl = newSlide();
      header(sl, 'CONTENTS');
      addText(sl, inch(0.55), inch(0.62), inch(6), inch(0.45), [para('CONTENTS   목차', { size: 18, bold: true, color: INK })]);
      const rows = [['No', '구분', '제목', '설명', 'P']];
      ((E.contents && E.contents.rows) || []).forEach(function (row, i) {
        rows.push([row.no, row.tag, row.title, row.desc || '', String(i + 1)]);
      });
      addTable(sl, inch(0.55), inch(1.25), inch(12.2), rows, { widths: [0.6, 1.9, 4.6, 4.6, 0.5], align: ['l', 'l', 'l', 'l', 'r'], size: 8.2, rowH: 0.55, headSize: 7.5 });
      addText(sl, inch(0.55), inch(5.05), inch(5.9), inch(1.5),
        [para('이 보고서에 대하여', { size: 10, bold: true, color: INK, after: 4 })].concat(
          ((E.contents && E.contents.about) || []).map(function (t) { return para('· ' + t, { size: 8, color: SLATE, line: 1.3, after: 3 }); })
        ), { fill: MIST });
      addText(sl, inch(6.65), inch(5.05), inch(6.1), inch(1.5),
        [para('한 문장 요약', { size: 8, bold: true, color: ROSE, after: 6 }), para((E.contents && E.contents.oneLiner) || '', { size: 13, bold: true, color: 'FFFFFF', line: 1.25 })], { fill: INK });
      const ds = global.SRS && global.SRS.dataStatusFor ? global.SRS.dataStatusFor(report) : null;
      if (ds) addText(sl, inch(0.55), inch(6.62), inch(12.2), inch(0.34), [para((ds.kind === 'sec' ? 'SEC 실측 · ' : '추정 · ') + ds.text, { size: 6.8, color: ds.kind === 'sec' ? '2F7D52' : ROSE })]);
      foot(sl, 2);
      slides.push(sl);
    })();

    /* -------------------------------------------------- 3. Executive Summary */
    (function exec() {
      const sl = newSlide();
      header(sl, 'EXECUTIVE SUMMARY');
      const ex = E.exec || {};
      addText(sl, inch(0.55), inch(0.65), inch(0.9), inch(0.3), [para('EXECUTIVE SUMMARY', { size: 7.5, bold: true, color: ROSE })]);
      addText(sl, inch(0.55), inch(0.95), inch(12.1), inch(0.9), ((ex.headline) || [report.headline]).map(function (t) { return para(t, { size: 24, bold: true, color: INK, line: 1.05 }); }));
      addText(sl, inch(0.55), inch(1.9), inch(12.1), inch(0.62), [para(ex.lead || report.deck || '', { size: 9, color: SLATE, line: 1.3 })]);
      const kp = (ex.kpis || []).slice(0, 6);
      kp.forEach(function (k, i) {
        const col = i % 3, row = Math.floor(i / 3);
        const x = inch(0.55 + col * 4.07), y = inch(2.6 + row * 1.28);
        addText(sl, x, y, inch(3.85), inch(1.12),
          [para(String(k.value), { size: 17, bold: true, color: INK, after: 2 }),
            para(String(k.label), { size: 7.4, bold: true, color: SLATE, after: 1 }),
            para(String(k.sub || ''), { size: 6.8, color: MUTED, after: 0 })], { fill: MIST });
      });
      addText(sl, inch(0.55), inch(5.2), inch(6), inch(0.25), [para('세 가지 전환', { size: 8, bold: true, color: ROSE })]);
      ((ex.transitions) || []).slice(0, 3).forEach(function (t, i) {
        const x = inch(0.55 + i * 4.07);
        addText(sl, x, inch(5.5), inch(3.8), inch(1.25),
          [para(t.no, { size: 7, bold: true, color: ROSE, after: 2 }),
            para(String(t.title).replace(/\n/g, ' '), { size: 11, bold: true, color: INK, after: 3 }),
            para(t.body, { size: 7.4, color: SLATE, line: 1.3 })]);
      });
      const q = ex.question || {};
      addText(sl, inch(0.55), inch(6.55), inch(12.2), inch(0.5), [para((q.label || '질문') + '   ' + (q.head || ''), { size: 9, bold: true, color: '7A5A1C' })], { fill: 'F7EFDF' });
      foot(sl, 3);
      slides.push(sl);
    })();

    /* -------------------------------------------- 3. 한눈 요약(대시보드) */
    const DD = E.deep || report.deep || null;
    if (DD && DD.dash) {
      const d = DD.dash;
      const sl = newSlide();
      header(sl, 'EXECUTIVE DASHBOARD');
      addText(sl, inch(0.55), inch(0.7), inch(9), inch(0.32), [para('EXECUTIVE DASHBOARD', { size: 7.5, bold: true, color: ROSE })]);
      addText(sl, inch(0.55), inch(1.0), inch(12.1), inch(0.55), [para(c.name + ', 한눈 브리핑', { size: 24, bold: true, color: INK })]);
      addText(sl, inch(0.55), inch(1.62), inch(12.1), inch(0.3),
        [para((c.market || '') + ' ' + (c.ticker || c.code || '') + ' · ' + ((E.cover && E.cover.dateLine) || new Date().getFullYear() + '년 ' + (new Date().getMonth() + 1) + '월 ' + new Date().getDate() + '일 기준') + ' · 12-에이전트 검증', { size: 8, color: MUTED })]);
      (d.kpis || []).slice(0, 6).forEach(function (k, i) {
        const col = i % 3, row = Math.floor(i / 3);
        addText(sl, inch(0.55 + col * 4.07), inch(2.05 + row * 1.15), inch(3.85), inch(1.02),
          [para(String(k.v), { size: 16, bold: true, color: INK, after: 2 }),
            para(String(k.l), { size: 7.2, bold: true, color: SLATE, after: 1 }),
            para(String(k.s || ''), { size: 6.6, color: MUTED, after: 0 })], { fill: MIST });
      });
      const vd = d.verdict || {};
      addText(sl, inch(0.55), inch(4.45), inch(7.6), inch(1.05),
        [para('종합 판단', { size: 6.8, bold: true, color: ROSE, after: 2 }),
          para(vd.thesis || '', { size: 12, bold: true, color: INK, after: 2 }),
          para((vd.rating || '') + '   목표주가 ' + (vd.target || '—'), { size: 7.6, color: SLATE })], { fill: 'F5F7F9' });
      addText(sl, inch(8.4), inch(4.45), inch(4.35), inch(1.9),
        [para('한 줄 코멘트', { size: 7, bold: true, color: ROSE, after: 3 })].concat(
          (d.notes || []).slice(0, 4).map(function (t) { return para('· ' + t, { size: 7.6, color: SLATE, line: 1.3 }); })));
      addText(sl, inch(0.55), inch(6.5), inch(12.2), inch(0.34),
        [para('01 한눈 요약 · 02 핵심 분석 · 03 디테일 부록(재무제표 3종·선행지표·자본배분)', { size: 7, color: MUTED })], { fill: 'F5F7F9' });
      foot(sl, 3);
      slides.push(sl);
    }

    /* ------------------------------------------------------- 본문 섹션 */
    let pageNo = 4;
    function tableSlide(label, headingText, tbl, o) {
      const sl = newSlide();
      header(sl, label);
      title(sl, headingText, o && o.sub);
      const maxCols = Math.max((tbl.columns || []).length, 1, (tbl.rows || []).reduce(function (a, r) { return Math.max(a, r.length); }, 0));
      const cols = (tbl.columns || []).slice();
      while (cols.length < maxCols) cols.push('');
      const rows = [cols].concat((tbl.rows || []).map(function (r) {
        const c = r.slice();
        while (c.length < maxCols) c.push('');
        return c;
      }));
      addTable(sl, inch(0.55), inch(1.85), inch(12.2), rows, {
        widths: o && o.widths, align: o && o.align, size: o && o.size || 8,
        rowH: Math.min(0.42, 3.9 / Math.max(1, rows.length)), headSize: 7.2
      });
      if (tbl.note) addText(sl, inch(0.55), inch(6.55), inch(12.1), inch(0.4), [para(tbl.note, { size: 6.6, color: MUTED, line: 1.2 })]);
      foot(sl, pageNo++);
      slides.push(sl);
    }
    function chartSlide(label, headingText, key, source) {
      const sl = newSlide();
      header(sl, label);
      title(sl, headingText);
      const ok = addChart(sl, key, inch(0.55), inch(1.7), inch(12.2), inch(4.75));
      if (!ok) return false;
      if (source) addText(sl, inch(0.55), inch(6.6), inch(12.1), inch(0.3), [para(source, { size: 6.8, color: MUTED })]);
      foot(sl, pageNo++);
      slides.push(sl);
      return true;
    }

    (report.sections || []).forEach(function (sec, si) {
      const label = sec.no + '  ' + (sec.tag || '');
      /* 섹션 표지 겸 본문 */
      const sl = newSlide();
      header(sl, label);
      addRect(sl, inch(0.55), inch(0.95), inch(0.55), inch(0.035), ROSE);
      addText(sl, inch(0.55), inch(1.1), inch(12), inch(0.85), [para(sec.headline || sec.title, { size: 26, bold: true, color: INK, line: 1.05 })]);
      let y = 2.05;
      if (sec.lead) {
        addText(sl, inch(0.55), inch(y), inch(12.1), inch(0.55), [para(sec.lead, { size: 11, bold: true, color: '1E293B', line: 1.25 })]);
        y += 0.7;
      }
      const ps = (sec.groups && sec.groups[0] && sec.groups[0].paragraphs) || sec.paragraphs || [];
      const colW = 5.95;
      ps.slice(0, 4).forEach(function (pp, i) {
        const col = i % 2, row = Math.floor(i / 2);
        addText(sl, inch(0.55 + col * 6.25), inch(y + row * 1.85), inch(colW), inch(1.75), [para(pp, { size: 8, color: SLATE, line: 1.33 })]);
      });
      foot(sl, pageNo++);
      slides.push(sl);

      const hasChart = function (k) { return !!(D.chartFor && D.chartFor[k] && (!D.chartAvailable || D.chartAvailable(k, report))); };
      (sec.blocks || []).forEach(function (b) {
        if (b.market && report.marketTable) {
          tableSlide(label, '시장 규모 추정', report.marketTable, { align: ['l', 'r', 'r', 'r', 'r', 'l'], widths: [2.6, 2.2, 1.4, 2.6, 1.4, 4.0] });
          chartSlide(label, report.market.title, 'market', report.market.source);
        } else if (b.chart === 'segments' && hasChart('segments')) {
          chartSlide(label, (report.segments.title || '사업부문별 매출 비중'), 'segments', report.segments.source || report.segments.note);
        } else if (b.segmentTrend && report.segmentTrend) {
          tableSlide(label, '사업부문별 매출 추이', report.segmentTrend, { widths: [3.6, 2.6, 2.6, 2.6, 2.6] });
        } else if (b.flow && report.flowTable) {
          tableSlide(label, '수급 · 주주구조 · 거버넌스', report.flowTable, { size: 7.6, align: ['l', 'l', 'l'] });
        } else if (b.region && report.regionTable) {
          tableSlide(label, '지역별 매출 구성', report.regionTable, { size: 7.6 });
        } else if (b.chain && (report.chain || sec.chain)) {
          const ch = report.chain || sec.chain;
          const csl = newSlide();
          header(csl, label);
          title(csl, ch.title);
          ch.steps.forEach(function (st, i) {
            const x = inch(0.55 + i * 4.1);
            addText(csl, x, inch(2.0), inch(3.8), inch(2.2),
              [para(st.no + '   ' + (st.tag || ''), { size: 7.5, bold: true, color: ROSE, after: 3 }),
                para(st.title, { size: 14, bold: true, color: INK, after: 4 }),
                para(st.body, { size: 8.4, color: SLATE, line: 1.3 }),
                para((st.foot || []).join('  ·  '), { size: 7.2, bold: true, color: INK, before: 6 })], { fill: MIST });
            if (i < ch.steps.length - 1) addText(csl, x + inch(3.82), inch(2.9), inch(0.3), inch(0.4), [para('→', { size: 14, color: ROSE, align: 'c' })]);
          });
          foot(csl, pageNo++);
          slides.push(csl);
        } else if (b.orders && report.orderTable) {
          const ot = report.orderTable;
          if ((ot.rows || []).length) {
            tableSlide(label, '수주 · 공급계약 실측', { columns: ot.columns, rows: ot.rows, note: ot.note }, { size: 7.4, align: ['l', 'l', 'l', 'l'], widths: [2.2, 2.4, 7.0, 2.8] });
          } else {
            const csl = newSlide();
            header(csl, label);
            title(csl, '확인된 개별 수주·공급계약 없음');
            addText(csl, inch(0.55), inch(2.1), inch(12.1), inch(1.5), [para(ot.note || '', { size: 12, color: INK, line: 1.35 })], { fill: MIST });
            foot(csl, pageNo++);
            slides.push(csl);
          }
        } else if (b.table === 'sectorKpi' && report.sectorKpiTable) {
          tableSlide(label, '섹터 모니터링 지표', report.sectorKpiTable, { size: 8, align: ['l', 'l', 'l'], widths: [3.6, 4.6, 6.0] });
        } else if (b.pull && sec.pull) {
          const psl = newSlide();
          header(psl, label);
          title(psl, sec.pull.title);
          addText(psl, inch(0.55), inch(2.2), inch(12.1), inch(1.6), [para(sec.pull.body, { size: 13, color: INK, line: 1.35 })], { fill: MIST });
          foot(psl, pageNo++);
          slides.push(psl);
        } else if (b.chart === 'annual' && hasChart('annual')) {
          chartSlide(label, report.chart1.title + (report.chart1.unit ? ' (' + report.chart1.unit + ')' : ''), 'annual', report.chart1.source);
        } else if (b.table === 'key' && report.keyTable) {
          tableSlide(label, '손익 요약', { columns: ['구분'].concat(report.keyTable.columns), rows: report.keyTable.rows.map(function (r) { return [r.label].concat(r.values); }), note: report.keyTable.note }, { widths: [3.6, 2.1, 2.1, 2.1, 2.1, 2.1], size: 7.8 });
        } else if (b.chart === 'quarter' && hasChart('quarter')) {
          chartSlide(label, report.quarterChart.title + (report.quarterChart.unit ? ' (' + report.quarterChart.unit + ')' : ''), 'quarter', report.quarterChart.source);
        } else if (b.table === 'quarter' && report.quarterTable) {
          tableSlide(label, '분기 손익 (3개월 단독)', report.quarterTable, { size: 8 });
        } else if (b.quarterDetail && (report.quarterDetail || []).length) {
          report.quarterDetail.forEach(function (t) {
            if (!t || !t.columns || !(t.rows || []).length) return;
            tableSlide(label, t.title, { columns: t.columns, rows: t.rows, note: t.note }, { size: 7.6 });
          });
        } else if (b.cost && report.costTable) {
          tableSlide(label, '원가 · 판관비 구조', report.costTable, { align: ['l', 'r', 'r', 'r', 'l'], widths: [2.6, 2.0, 2.0, 2.0, 5.6] });
        } else if (b.balance && report.balanceTable) {
          tableSlide(label, '재무상태표 요약', report.balanceTable, { widths: [3.8, 2.8, 2.8, 2.8] });
        } else if (b.kpis && report.kpiStrip) {
          const ksl = newSlide();
          header(ksl, label);
          title(ksl, '재무 KPI');
          report.kpiStrip.forEach(function (k, i) {
            const x = inch(0.55 + i * 3.05);
            addText(ksl, x, inch(2.0), inch(2.9), inch(1.4),
              [para(k.label, { size: 8, bold: true, color: MUTED, after: 4 }),
                para(k.value, { size: 26, bold: true, color: INK, after: 3 }),
                para(k.sub || '', { size: 7.4, color: SLATE })], { fill: MIST });
          });
          foot(ksl, pageNo++);
          slides.push(ksl);
        } else if (b.chart === 'cash' && report.cashflow) {
          chartSlide(label, report.cashflow.title, 'cash', report.cashflow.source);
        } else if (b.returnTable && report.returnTable) {
          tableSlide(label, '주주환원', report.returnTable, { widths: [3.8, 2.8, 2.8, 2.8] });
        } else if (b.valuation && report.valuation) {
          const v = report.valuation;
          const vrows = [['구분', '내용']].concat(v.rows);
          tableSlide(label, v.title, { columns: vrows[0], rows: vrows.slice(1), note: (v.method || '') + ' · ' + (v.note || '') }, { align: ['l', 'r'], widths: [5.0, 7.2] });
        } else if (b.consensus && report.consensus) {
          tableSlide(label, '추정 범위 (자체 시나리오)', report.consensus, { align: ['l', 'l', 'r', 'r', 'r'], widths: [1.8, 5.6, 2.4, 2.4, 2.4] });
        } else if (b.table === 'product' && report.productTable) {
          tableSlide(label, '제품 라인업', report.productTable, { align: ['l', 'l', 'r', 'r', 'l', 'l'], widths: [2.2, 3.2, 1.8, 1.8, 3.0, 2.4], size: 7.4 });
        } else if (b.chart === 'price' && report.priceMap) {
          chartSlide(label, report.priceMap.title, 'price', report.priceMap.source);
        } else if (b.brand && report.brandTable) {
          tableSlide(label, '브랜드 · 카테고리 포트폴리오', report.brandTable, { align: ['l', 'l', 'l', 'r', 'r'], widths: [2.6, 2.6, 4.4, 1.6, 2.0] });
        } else if (b.lineage && report.lineage) {
          const lsl = newSlide();
          header(lsl, label);
          title(lsl, report.lineage.title);
          report.lineage.steps.forEach(function (st, i) {
            const x = inch(0.55 + i * 3.05);
            addText(lsl, x, inch(2.0), inch(2.85), inch(2.0),
              [para(st[0] + '   ' + st[1], { size: 7.2, bold: true, color: ROSE, after: 4 }),
                para(st[2], { size: 13, bold: true, color: INK, after: 4 }),
                para(st[3], { size: 7.8, color: SLATE, line: 1.3 })]);
            addRect(lsl, x, inch(1.95), inch(2.85), inch(0.03), i === 0 ? ROSE : INK);
          });
          foot(lsl, pageNo++);
          slides.push(lsl);
        } else if (b.chart === 'peers' && hasChart('peers')) {
          chartSlide(label, report.peers.title, 'peers', report.peers.source);
        } else if (b.table === 'peers' && report.peerTable) {
          tableSlide(label, '동종업계 비교', report.peerTable, { align: ['l', 'r', 'r', 'r', 'r', 'l'], widths: [2.2, 2.2, 1.6, 1.6, 1.8, 3.6], size: 7.6 });
        } else if (b.scatter && report.scatter) {
          chartSlide(label, report.scatter.title, 'scatter', report.scatter.source);
        } else if (b.group === 1 && sec.groups && sec.groups[1]) {
          const g = sec.groups[1];
          const gsl = newSlide();
          header(gsl, label);
          addText(gsl, inch(0.55), inch(0.95), inch(0.5), inch(0.035), ROSE);
          title(gsl, g.title || '');
          let gy = 1.5;
          if (g.lead) { addText(gsl, inch(0.55), inch(gy), inch(12.1), inch(0.5), [para(g.lead, { size: 11, bold: true, color: '1E293B' })]); gy += 0.62; }
          (g.paragraphs || []).forEach(function (pp, i) {
            const col = i % 2, row = Math.floor(i / 2);
            addText(gsl, inch(0.55 + col * 6.25), inch(gy + row * 1.9), inch(5.95), inch(1.8), [para(pp, { size: 8.2, color: SLATE, line: 1.33 })]);
          });
          foot(gsl, pageNo++);
          slides.push(gsl);
        } else if (b.table === 'growth' && (report.growthTable || report.growthDrivers)) {
          const gt = report.growthTable || { columns: ['성장 동력', '근거', '시점', '기여도'], rows: (report.growthDrivers || []).map(function (g) { return [g[0], g[1], g[2], g[3]]; }), note: '' };
          tableSlide(label, '성장 동력', gt, { align: ['l', 'l', 'r', 'r'], widths: [2.4, 6.4, 1.6, 2.0], size: 7.8 });
        } else if (b.scenarios && sec.scenarios) {
          const ssl = newSlide();
          header(ssl, label);
          title(ssl, '시나리오');
          sec.scenarios.forEach(function (sc, i) {
            const x = inch(0.55 + i * 4.07);
            addText(ssl, x, inch(2.0), inch(3.85), inch(1.9),
              [para(sc.tag, { size: 8, bold: true, color: ROSE, after: 4 }),
                para(sc.value, { size: 20, bold: true, color: INK, after: 3 }),
                para(sc.label, { size: 8, color: SLATE, after: 3 }),
                para(sc.note, { size: 7, color: MUTED })], { fill: sc.tone === 'base' ? 'F7EFDF' : MIST });
          });
          foot(ssl, pageNo++);
          slides.push(ssl);
        } else if (b.riskMatrix && sec.riskMatrix) {
          tableSlide(label, '리스크 매트릭스', sec.riskMatrix, { align: ['l', 'l', 'l'], widths: [2.6, 6.4, 3.2], size: 7.4 });
        } else if (b.table === 'matrix' && report.matrix) {
          tableSlide(label, '경쟁력 매트릭스', report.matrix, { align: ['l', 'r', 'r', 'r', 'r', 'r'], size: 7.6 });
        } else if (b.intel) {
          const items = (report.intel && report.intel.items) || [];
          for (let gi = 0; gi < items.length; gi += 4) {
            const isl = newSlide();
            header(isl, label);
            title(isl, gi === 0 ? (report.intel.title || '인텔리전스') : (report.intel.title + ' (계속)'), gi === 0 ? report.intel.lead : '');
            items.slice(gi, gi + 4).forEach(function (it, k) {
              const col = k % 2, row = Math.floor(k / 2);
              const x = inch(0.55 + col * 6.25), y = inch(2.15 + row * 2.15);
              addText(isl, x, y, inch(5.95), inch(1.95),
                [para('[' + (it.type || '자료') + (it.cat ? ' · ' + it.cat : '') + ']  ' + (it.source || '') + '  ·  ' + (it.date || ''), { size: 6.8, bold: true, color: ROSE, after: 2 }),
                  para(it.title || '', { size: 10.5, bold: true, color: INK, after: 3 }),
                  para(it.summary || (it.url ? '' : '요약 미수집 — 원문 확인'), { size: 7.8, color: SLATE, line: 1.3, after: 3 }),
                  para('시사점  ' + (it.implication || ''), { size: 7.4, color: '7A5A1C', line: 1.25 })] , { fill: k % 2 === 0 ? 'FFFFFF' : 'FFFFFF' });
            });
            foot(isl, pageNo++);
            slides.push(isl);
          }
        } else if (b.watchlist && report.watchlist) {
          tableSlide(label, '다음 분기 체크리스트', report.watchlist, { align: ['l', 'l', 'l', 'l'], widths: [2.2, 4.2, 4.2, 2.6], size: 7.8 });
        } else if (b.table === 'region' && report.regionTable) {
          tableSlide(label, '지역별 매출 구성', report.regionTable, { size: 7.6 });
        } else if (b.pull2 && sec.pull2) {
          const psl2 = newSlide();
          header(psl2, label);
          title(psl2, sec.pull2.title);
          addText(psl2, inch(0.55), inch(2.2), inch(12.1), inch(1.5), [para(sec.pull2.body, { size: 13, color: INK, line: 1.35 })], { fill: MIST });
          foot(psl2, pageNo++);
          slides.push(psl2);
        }
      });
    });

    /* ------------------------------------------ 부록 A · 재무제표 3종 */
    if (DD && DD.fs) {
      const F = DD.fs;
      const sl = newSlide();
      header(sl, 'APPENDIX A');
      title(sl, '재무제표 3종', (F.periods || []).join(' · ') + ' + ' + (F.qlabel || '최근 분기') + '   단위 ' + F.unit);
      const cols = ['항목'].concat(F.periods || []).concat([F.qlabel || '최근 분기']);
      const allRows = [cols].concat((F.is || { rows: [] }).rows || []);
      addTable(sl, inch(0.55), inch(1.75), inch(12.2), allRows, { size: 6.4, rowH: 0.24, headSize: 6.6 });
      addText(sl, inch(0.55), inch(6.9), inch(12.2), inch(0.3),
        [para('2경로 대조 ' + ((F.chk && F.chk[1]) || 0) + '/' + ((F.chk && F.chk[0]) || 0) + ' · 빈 칸(—)은 소스에 값이 없는 항목', { size: 6.6, color: MUTED })]);
      foot(sl, pageNo++);
      slides.push(sl);
      const bsl = newSlide();
      header(bsl, 'APPENDIX A');
      title(bsl, '재무상태표 · 현금흐름표', '단위 ' + F.unit);
      addTable(bsl, inch(0.55), inch(1.75), inch(6.0), [cols].concat((F.bs || { rows: [] }).rows || []), { size: 6.6, rowH: 0.26, headSize: 6.8 });
      addTable(bsl, inch(6.75), inch(1.75), inch(6.0), [cols].concat((F.cf || { rows: [] }).rows || []), { size: 6.6, rowH: 0.26, headSize: 6.8 });
      foot(bsl, pageNo++);
      slides.push(bsl);
    }

    /* ------------------------------ 부록 B · 선행지표 · 자본배분 · 지배구조 */
    if (DD && (DD.detail || []).length) {
      const sl = newSlide();
      header(sl, 'APPENDIX B');
      title(sl, '선행지표 · 자본배분 · 지배구조 · 촉매 · 고객', '확인되지 않은 항목은 사유를 남겼습니다');
      (DD.detail || []).slice(0, 6).forEach(function (t, i) {
        const col = i % 2, row = Math.floor(i / 2);
        const rows = [['항목', '값']].concat(t.rows || []);
        addTable(sl, inch(0.55 + col * 6.2), inch(1.7 + row * 1.72), inch(5.9), rows, { widths: [3.2, 2.7], size: 6.4, rowH: 0.24, headSize: 6.6 });
      });
      foot(sl, pageNo++);
      slides.push(sl);
    }

    /* ---------------------------------------------------------- 부록 */
    (function appendix() {
      const A = E.appendix || {};
      const sl = newSlide();
      header(sl, 'APPENDIX');
      title(sl, '데이터 노트와 출처', '기준·회계·인용 자료·용어·면책');
      const stRows = [['구분', '내용']].concat(A.standards || []);
      addTable(sl, inch(0.55), inch(1.8), inch(6.0), stRows, { widths: [1.4, 4.6], size: 7, rowH: 0.42, headSize: 7 });
      const src = A.sources || [[], []];
      const srcRows = [['인용 자료', '']];
      const maxN = Math.max(src[0] ? src[0].length : 0, src[1] ? src[1].length : 0);
      for (let i = 0; i < maxN; i++) srcRows.push([(src[0] && src[0][i]) || '', (src[1] && src[1][i]) || '']);
      addTable(sl, inch(6.75), inch(1.8), inch(6.0), [['인용 자료 1', '인용 자료 2']].concat(srcRows.slice(1)), { widths: [3.0, 3.0], size: 6.4, rowH: 0.38, headSize: 7 });
      addText(sl, inch(0.55), inch(6.55), inch(12.2), inch(0.4), [para(A.disclaimer || '', { size: 6.4, color: MUTED, line: 1.2 })]);
      foot(sl, pageNo++);
      slides.push(sl);
      const ms = A.metricSummary;
      if (ms && (ms.rows || []).length) {
        const msl = newSlide();
        header(msl, 'APPENDIX');
        title(msl, '주요 지표 요약');
        addTable(msl, inch(0.55), inch(1.75), inch(12.2), [ms.columns].concat(ms.rows), { size: 7.4, rowH: 0.38 });
        foot(msl, pageNo++);
        slides.push(msl);
      }
      const gl = (A.glossary || []);
      if (gl.length) {
        const gsl = newSlide();
        header(gsl, 'APPENDIX');
        title(gsl, '용어');
        const rows = [['용어', '설명']].concat(gl);
        addTable(gsl, inch(0.55), inch(1.75), inch(12.2), rows, { widths: [2.4, 9.8], align: ['l', 'l'], size: 7.6, rowH: 0.42 });
        foot(gsl, pageNo++);
        slides.push(gsl);
      }
    })();

    /* ------------------------------------------------------- package */
    const files = [];
    const overrides = [
      '<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>',
      '<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>',
      '<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>',
      '<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>',
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>',
      '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>'
    ];
    slides.forEach(function (_, i) {
      overrides.push('<Override PartName="/ppt/slides/slide' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>');
    });
    chartParts.forEach(function (cp) {
      overrides.push('<Override PartName="/ppt/charts/chart' + cp.num + '.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>');
    });
    files.push({
      name: '[Content_Types].xml',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Default Extension="xlsx" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"/>' +
        overrides.join('') + '</Types>'
    });
    files.push({
      name: '_rels/.rels',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
        '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>' +
        '</Relationships>'
    });
    const presRels = ['<Relationship Id="rIdMaster" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>'];
    slides.forEach(function (_, i) {
      presRels.push('<Relationship Id="rIdS' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide' + (i + 1) + '.xml"/>');
    });
    presRels.push('<Relationship Id="rIdTheme" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>');
    files.push({
      name: 'ppt/_rels/presentation.xml.rels',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + presRels.join('') + '</Relationships>'
    });
    files.push({
      name: 'ppt/presentation.xml',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
        'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" saveSubsetFonts="1">' +
        '<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rIdMaster"/></p:sldMasterIdLst>' +
        '<p:sldIdLst>' + slides.map(function (_, i) { return '<p:sldId id="' + (256 + i) + '" r:id="rIdS' + (i + 1) + '"/>'; }).join('') + '</p:sldIdLst>' +
        '<p:sldSz cx="' + SW + '" cy="' + SH + '"/><p:notesSz cx="6858000" cy="9144000"/>' +
        '<p:defaultTextStyle><a:defPPr><a:defRPr lang="ko-KR"/></a:defPPr></p:defaultTextStyle>' +
        '</p:presentation>'
    });
    files.push({ name: 'ppt/theme/theme1.xml', data: THEME });
    files.push({ name: 'ppt/slideMasters/slideMaster1.xml', data: MASTER });
    files.push({
      name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>' +
        '</Relationships>'
    });
    files.push({ name: 'ppt/slideLayouts/slideLayout1.xml', data: LAYOUT });
    files.push({
      name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>' +
        '</Relationships>'
    });

    slides.forEach(function (sl, i) {
      const rels = ['<Relationship Id="rIdL" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>'];
      sl.charts.forEach(function (ch) {
        rels.push('<Relationship Id="' + ch.rid + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart' + ch.num + '.xml"/>');
      });
      files.push({
        name: 'ppt/slides/_rels/slide' + (i + 1) + '.xml.rels',
        data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rels.join('') + '</Relationships>'
      });
      files.push({ name: 'ppt/slides/slide' + (i + 1) + '.xml', data: slideXml(sl.shapes) });
    });

    chartParts.forEach(function (cp) {
      const pack = D.chartFor[cp.key](report);
      files.push({ name: 'ppt/charts/chart' + cp.num + '.xml', data: pack.xml });
      files.push({
        name: 'ppt/charts/_rels/chart' + cp.num + '.xml.rels',
        data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/package" Target="../embeddings/Microsoft_Excel_Worksheet' + cp.num + '.xlsx"/>' +
          '</Relationships>'
      });
      files.push({ name: 'ppt/embeddings/Microsoft_Excel_Worksheet' + cp.num + '.xlsx', data: D.workbookBytes(pack.rows) });
    });

    const iso = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    files.push({
      name: 'docProps/core.xml',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
        'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
        '<dc:title>' + esc(c.name + ' 기업분석 프레젠테이션') + '</dc:title>' +
        '<dc:creator>' + esc(BRAND) + '</dc:creator>' +
        '<cp:lastModifiedBy>' + esc(BRAND) + '</cp:lastModifiedBy>' +
        '<dcterms:created xsi:type="dcterms:W3CDTF">' + iso + '</dcterms:created>' +
        '<dcterms:modified xsi:type="dcterms:W3CDTF">' + iso + '</dcterms:modified>' +
        '</cp:coreProperties>'
    });
    files.push({
      name: 'docProps/app.xml',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">' +
        '<Application>' + esc(BRAND + ' EQUITY RESEARCH STUDIO') + '</Application><Slides>' + slides.length + '</Slides>' +
        '</Properties>'
    });

    const bytes = D.zip(files);
    return { bytes: bytes, slides: slides.length, charts: chartParts.length };
  };

  P.download = function (report, opts, filename) {
    const out = P.buildBlob(report, opts);
    const blob = new Blob([out.bytes], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
    const name = filename || (report.company.name + '_' + (report.company.ticker || report.company.code) + '_기업분석.pptx');
    const file = (D.saveBlob ? D.saveBlob(blob, name) : null);
    return { bytes: out.bytes, slides: out.slides, charts: out.charts,
             size: blob.size, url: file && file.url, filename: name };
  };
})(window);
