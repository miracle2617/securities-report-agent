/* ==========================================================================
   PICKLE SECURITIES · EQUITY RESEARCH STUDIO
   docx-exporter.js — 의존성 없는 OpenXML(.docx) 빌더 + ZIP(store) 라이터
   CDN/JSZip 없이 브라우저에서 바로 진짜 Word 문서를 만든다.
   - 네이티브 Word 표(음영·테두리·정렬), 스타일, 이미지(word/media/*)
   - 국내(KRW)·해외(USD) 통화 표기, 6섹션 블록(차트·표·밸류에이션·리스크·인텔·그림)
   ========================================================================== */
(function (global) {
  'use strict';

  const D = (global.SRS = global.SRS || {}).docx = {};

  /* ------------------------------------------------------------------ utils */
  const EMU_PER_CM = 360000;
  const TWIP_PER_CM = 567;

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }
  function utf8(str) {
    if (global.TextEncoder) return new TextEncoder().encode(str);
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return new Uint8Array(out);
  }
  function crc32(bytes) {
    let c;
    const table = crc32.table || (crc32.table = (function () {
      const t = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        t[n] = c >>> 0;
      }
      return t;
    })());
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) crc = table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  }
  function dosDateTime(d) {
    const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
    return { date: date & 0xffff, time: time & 0xffff };
  }

  /* ZIP (store method) */
  function zip(files) {
    const now = new Date();
    const dt = dosDateTime(now);
    const chunks = [];
    const central = [];
    let offset = 0;

    files.forEach(function (f) {
      const nameBytes = utf8(f.name);
      const data = typeof f.data === 'string' ? utf8(f.data) : f.data;
      const crc = crc32(data);
      const local = new Uint8Array(30 + nameBytes.length);
      const dv = new DataView(local.buffer);
      dv.setUint32(0, 0x04034b50, true);
      dv.setUint16(4, 20, true);
      dv.setUint16(6, 0x0800, true);
      dv.setUint16(8, 0, true);
      dv.setUint16(10, dt.time, true);
      dv.setUint16(12, dt.date, true);
      dv.setUint32(14, crc, true);
      dv.setUint32(18, data.length, true);
      dv.setUint32(22, data.length, true);
      dv.setUint16(26, nameBytes.length, true);
      dv.setUint16(28, 0, true);
      local.set(nameBytes, 30);

      chunks.push(local, data);

      const cd = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(cd.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dt.time, true);
      cv.setUint16(14, dt.date, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      cd.set(nameBytes, 46);
      central.push(cd);

      offset += local.length + data.length;
    });

    const centralSize = central.reduce(function (a, b) { return a + b.length; }, 0);
    const end = new Uint8Array(22);
    const ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);

    const total = offset + centralSize + 22;
    const out = new Uint8Array(total);
    let pos = 0;
    chunks.forEach(function (c) { out.set(c, pos); pos += c.length; });
    central.forEach(function (c) { out.set(c, pos); pos += c.length; });
    out.set(end, pos);
    return out;
  }

  /* --------------------------------------------------------------- xml parts */
  function run(text, o) {
    o = o || {};
    const props = [];
    if (o.font) props.push('<w:rFonts w:ascii="' + o.font + '" w:hAnsi="' + o.font + '" w:eastAsia="' + o.font + '"/>');
    if (o.b) props.push('<w:b/><w:bCs/>');
    if (o.i) props.push('<w:i/>');
    if (o.caps) props.push('<w:caps/>');
    if (o.color) props.push('<w:color w:val="' + o.color + '"/>');
    if (o.spacing) props.push('<w:spacing w:val="' + o.spacing + '"/>');
    if (o.size) props.push('<w:sz w:val="' + Math.round(o.size * 2) + '"/><w:szCs w:val="' + Math.round(o.size * 2) + '"/>');
    const rPr = props.length ? '<w:rPr>' + props.join('') + '</w:rPr>' : '';
    return '<w:r>' + rPr + '<w:t xml:space="preserve">' + esc(text) + '</w:t></w:r>';
  }

  function para(text, o) {
    o = o || {};
    const pPr = [];
    if (o.style) pPr.push('<w:pStyle w:val="' + o.style + '"/>');
    if (o.keepNext) pPr.push('<w:keepNext/>');
    if (o.pageBreakBefore) pPr.push('<w:pageBreakBefore/>');
    if (o.border) pPr.push('<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="2" w:color="' + o.border + '"/></w:pBdr>');
    if (o.shade) pPr.push('<w:shd w:val="clear" w:color="auto" w:fill="' + o.shade + '"/>');
    const spacing = [];
    if (o.before !== undefined) spacing.push('w:before="' + Math.round(o.before * 20) + '"');
    if (o.after !== undefined) spacing.push('w:after="' + Math.round(o.after * 20) + '"');
    if (o.line) spacing.push('w:line="' + Math.round(o.line * 240) + '" w:lineRule="auto"');
    if (spacing.length) pPr.push('<w:spacing ' + spacing.join(' ') + '/>');
    if (o.indent) pPr.push('<w:ind w:left="' + Math.round(o.indent * TWIP_PER_CM) + '"/>');
    if (o.align) pPr.push('<w:jc w:val="' + o.align + '"/>');
    const props = pPr.length ? '<w:pPr>' + pPr.join('') + '</w:pPr>' : '';
    let runs = '';
    const lines = String(text === null || text === undefined ? '' : text).split('\n');
    lines.forEach(function (line, i) {
      if (i > 0) runs += '<w:r><w:br/></w:r>';
      runs += run(line, o);
    });
    return '<w:p>' + props + runs + '</w:p>';
  }

  function cell(content, o) {
    o = o || {};
    const tcPr = ['<w:tcW w:w="' + Math.round((o.w || 4) * (o.span || 1) * TWIP_PER_CM) + '" w:type="dxa"/>'];
    if (o.span) tcPr.push('<w:gridSpan w:val="' + o.span + '"/>');
    if (o.vmerge) tcPr.push('<w:vMerge w:val="' + o.vmerge + '"/>');
    const b = o.borders || { top: 'D8DEE9', bottom: 'D8DEE9', left: 'D8DEE9', right: 'D8DEE9' };
    tcPr.push('<w:tcBorders>' +
      ['top', 'left', 'bottom', 'right'].map(function (side) {
        const v = b[side];
        return v ? '<w:' + side + ' w:val="single" w:sz="' + (o.borderSize || 4) + '" w:space="0" w:color="' + v + '"/>' : '<w:' + side + ' w:val="nil"/>';
      }).join('') + '</w:tcBorders>');
    if (o.shade) tcPr.push('<w:shd w:val="clear" w:color="auto" w:fill="' + o.shade + '"/>');
    tcPr.push('<w:tcMar><w:top w:w="' + (o.padTop || 60) + '" w:type="dxa"/><w:left w:w="' + (o.padLeft || 90) + '" w:type="dxa"/><w:bottom w:w="' + (o.padBottom || 60) + '" w:type="dxa"/><w:right w:w="' + (o.padRight || 90) + '" w:type="dxa"/></w:tcMar>');
    tcPr.push('<w:vAlign w:val="' + (o.valign || 'center') + '"/>');
    const ps = (Array.isArray(content) ? content : [content]).map(function (c) {
      if (typeof c !== 'string') return c;
      if (c.indexOf('<w:') === 0) return c;
      return para(c, {
        size: o.size || 8.5, b: o.b, color: o.color, align: o.align,
        before: 0, after: 0, line: o.line || 1.12
      });
    }).join('');
    return '<w:tc><w:tcPr>' + tcPr.join('') + '</w:tcPr>' + ps + '</w:tc>';
  }

  function table(rows, o) {
    o = o || {};
    const widths = o.widths || [];
    const grid = widths.map(function (w) { return '<w:gridCol w:w="' + Math.round(w * TWIP_PER_CM) + '"/>'; }).join('');
    const tblPr = [
      '<w:tblW w:w="' + Math.round(widths.reduce(function (a, b) { return a + b; }, 0) * TWIP_PER_CM) + '" w:type="dxa"/>',
      '<w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (s) {
        return '<w:' + s + ' w:val="single" w:sz="4" w:space="0" w:color="' + (o.border || 'D8DEE9') + '"/>';
      }).join('') + '</w:tblBorders>',
      '<w:tblLayout w:type="fixed"/>',
      '<w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar>'
    ].join('');
    const body = rows.map(function (r) {
      if (r.raw) return r.raw;
      return '<w:tr>' + r.cells.map(function (c, i) {
        return cell(c.content, Object.assign({ w: widths[i] || 3 }, c));
      }).join('') + '</w:tr>';
    }).join('');
    return '<w:tbl><w:tblPr>' + tblPr + '</w:tblPr><w:tblGrid>' + grid + '</w:tblGrid>' + body + '</w:tbl>';
  }

  let drawingId = 100;
  function image(rid, wCm, hCm, name) {
    const cx = Math.round(wCm * EMU_PER_CM);
    const cy = Math.round(hCm * EMU_PER_CM);
    const id = drawingId++;
    return '<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="120" w:after="60"/></w:pPr><w:r><w:drawing>' +
      '<wp:inline distT="0" distB="0" distL="0" distR="0">' +
      '<wp:extent cx="' + cx + '" cy="' + cy + '"/>' +
      '<wp:effectExtent l="0" t="0" r="0" b="0"/>' +
      '<wp:docPr id="' + id + '" name="' + esc(name || ('Chart ' + id)) + '"/>' +
      '<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr>' +
      '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">' +
      '<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
      '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
      '<pic:nvPicPr><pic:cNvPr id="' + id + '" name="' + esc(name || 'chart') + '"/><pic:cNvPicPr/></pic:nvPicPr>' +
      '<pic:blipFill><a:blip r:embed="' + rid + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
      '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm>' +
      '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>' +
      '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
  }

  function heading(text, o) {
    o = o || {};
    if (o.h1) {
      return '<w:p><w:pPr><w:pStyle w:val="Heading1"/><w:spacing w:before="' + Math.round((o.before || 10) * 20) + '" w:after="' + Math.round((o.after || 6) * 20) + '"/><w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="8" w:space="4" w:color="0F172A"/></w:pBdr></w:pPr>' +
        run(text, { b: true, size: o.size || 13, color: '0F172A' }) + '</w:p>';
    }
    return '<w:p><w:pPr><w:pStyle w:val="Heading2"/><w:spacing w:before="' + Math.round((o.before || 9) * 20) + '" w:after="' + Math.round((o.after || 3) * 20) + '"/><w:keepNext/></w:pPr>' +
      run(text, { b: true, size: o.size || 10.5, color: '1E293B' }) + '</w:p>';
  }

  function bullet(text, o) {
    return para('•  ' + text, { size: (o && o.size) || 9, color: '334155', after: 2, indent: 0.3, line: 1.25 });
  }

  function caption(text) {
    return para(text, { size: 7.5, color: '6B7280', after: 6 });
  }

  function spacer(pt) {
    return '<w:p><w:pPr><w:spacing w:after="' + Math.round((pt || 6) * 20) + '"/></w:pPr></w:p>';
  }

  /* -------------------------------------------------------------- document */
  function buildDocument(report, images, opts) {
    const c = report.company;
    const H = (global.SRS && global.SRS.helpers) || {};
    const ccy = c.currency || 'KRW';
    const price = function (v) { return H.price ? H.price(v, ccy) : (Number(v).toLocaleString('ko-KR') + (ccy === 'USD' ? '' : '원')); };
    const TODAY = opts && opts.dateLabel ? opts.dateLabel : formatDate(new Date());
    const W = 17; // usable width cm
    const R = [];
    let figNo = 1;

    /* ---- 1면 : 증권사 헤더 + 타이틀 */
    const cover = [];
    cover.push(para('PICKLE SECURITIES RESEARCH', { size: 8, b: true, color: 'C9A24A', spacing: 40, after: 2 }));
    cover.push(para('EQUITY RESEARCH REPORT  ·  ' + ((c.market && c.market !== '—') ? c.market + ' ' : '') + (c.ticker || c.code), { size: 8, color: 'AEBBD0', after: 16, spacing: 20 }));
    cover.push(para('기업분석  |  ' + (c.sector || ''), { size: 8.5, color: 'C9A24A', b: true, after: 6 }));
    cover.push(para(c.name + ' (' + (c.ticker || c.code) + ')', { size: 30, b: true, color: 'FFFFFF', after: 4 }));
    cover.push(para(report.headline, { size: 16, b: true, color: 'FFFFFF', after: 8, line: 1.18 }));
    cover.push(para(report.subhead, { size: 9, color: 'C8D2E0', after: 10, line: 1.4 }));
    cover.push(para(TODAY + '  ·  ' + report.analyst + '  ·  ' + (report.intentLabel || '풀 리포트') + '  ·  PICKLE SECURITIES', { size: 7.5, color: '91A1B8', after: 2 }));
    R.push(table([{ cells: [{ content: cover, borders: {}, padTop: 420, padBottom: 380, padLeft: 380, padRight: 380, shade: '0F172A' }] }],
      { widths: [W], border: '0F172A' }));
    R.push(spacer(10));

    /* ---- 투자의견 / 목표주가 박스 */
    const ratingCells = [
      { content: [para('투자의견', { size: 7.5, color: '64748B', after: 1 }), para(c.rating, { size: 20, b: true, color: c.rating === 'BUY' ? '1D4ED8' : 'B45309', after: 0 })], shade: 'EEF3FB' },
      { content: [para('목표주가', { size: 7.5, color: '64748B', after: 1 }), para(price(c.target), { size: 15, b: true, color: '0F172A', after: 0 })] },
      { content: [para('현재주가', { size: 7.5, color: '64748B', after: 1 }), para(price(c.price), { size: 13, b: true, color: '0F172A', after: 0 })] },
      { content: [para('상승여력', { size: 7.5, color: '64748B', after: 1 }), para('+' + Number(c.upside).toFixed(1) + '%', { size: 15, b: true, color: 'B45309', after: 0 })] }
    ];
    R.push(table([{ cells: ratingCells.map(function (x) { return Object.assign({ align: 'center', borders: { top: 'D8DEE9', bottom: 'D8DEE9', left: 'D8DEE9', right: 'D8DEE9' } }, x); }) }],
      { widths: [4.25, 4.25, 4.25, 4.25], border: 'D8DEE9' }));
    R.push(spacer(4));

    const metaCells = [
      ['시가총액', c.marketCap || '—'], ['PER (E)', (c.per || '—') + '배'],
      ['PBR', (c.pbr || '—') + '배'], ['EV/EBITDA', (c.evEbitda || '—') + '배'],
      ['배당수익률', c.dividend || '—'], ['52주 최고/최저', (c.high52 || '—') + ' / ' + (c.low52 || '—')]
    ];
    R.push(table([
      { cells: metaCells.slice(0, 3).map(function (m) { return { content: [para(m[0], { size: 6.8, color: '94A3B8', after: 0 }), para(m[1], { size: 9, b: true, color: '1E293B', after: 0 })], align: 'center' }; }) },
      { cells: metaCells.slice(3, 6).map(function (m) { return { content: [para(m[0], { size: 6.8, color: '94A3B8', after: 0 }), para(m[1], { size: 9, b: true, color: '1E293B', after: 0 })], align: 'center' }; }) }
    ], { widths: [5.667, 5.667, 5.666], border: 'E2E8F0' }));

    /* ---- 출처 고지 */
    if (report.sourceNotice && report.sourceNotice.text) {
      R.push(spacer(6));
      const kindTag = report.sourceNotice.kind === 'live' ? 'LIVE AI' : report.sourceNotice.kind === 'material' ? 'REFERENCE' : 'DATA NOTICE';
      R.push(para('[' + kindTag + '] ' + report.sourceNotice.text, { size: 7.2, color: '64748B', after: 2, line: 1.35, shade: 'F8FAFC' }));
    }

    R.push('<w:p><w:pPr><w:pageBreakBefore/><w:spacing w:after="0"/></w:pPr></w:p>');

    /* ---- Investment Summary */
    R.push(heading('Investment Summary', { h1: true, before: 0 }));
    R.push(caption('본 리포트의 핵심 투자포인트 3가지'));
    const sumRows = [{ cells: report.summary.map(function (s) {
      return {
        content: [
          para('POINT ' + s.no, { size: 7, b: true, color: 'B45309', after: 2, spacing: 20 }),
          para(s.title, { size: 10, b: true, color: '0F172A', after: 3, line: 1.15 }),
          para(s.metric, { size: 16, b: true, color: '1D4ED8', after: 0 }),
          para(s.metricLabel, { size: 6.8, color: '64748B', after: 4 }),
          para(s.body, { size: 8, color: '334155', after: 0, line: 1.35 })
        ],
        valign: 'top', padTop: 140, padBottom: 140
      };
    }) }];
    R.push(table(sumRows, { widths: [5.667, 5.667, 5.666], border: 'E2E8F0' }));
    R.push(spacer(8));

    /* ---- 핵심 재무지표 */
    R.push(heading('핵심 재무지표', { h1: true }));
    const firstLabel = String(report.keyTable.rows[0].label);
    const unitLabel = firstLabel.indexOf('조원') >= 0 ? '조원' : firstLabel.indexOf('$M') >= 0 ? 'USD $M' : '억원';
    R.push(caption('연결 기준 · 단위: ' + unitLabel + ' / % / 배'));
    const kt = report.keyTable;
    const ktWidths = [4.2].concat(kt.columns.map(function () { return (W - 4.2) / kt.columns.length; }));
    const ktRows = [{
      cells: [{ content: '구분', shade: '0F172A', color: 'FFFFFF', b: true, align: 'left' }].concat(kt.columns.map(function (col) {
        return { content: col, shade: '0F172A', color: 'FFFFFF', b: true, align: 'center' };
      }))
    }];
    kt.rows.forEach(function (row) {
      ktRows.push({
        cells: [{ content: row.emphasis ? [para(row.label, { size: 8.3, b: true, color: '0F172A', after: 0 })] : row.label, b: row.emphasis, align: 'left' }].concat(row.values.map(function (v) {
          return { content: Number(v).toLocaleString('ko-KR', { maximumFractionDigits: 2 }), align: 'right', b: row.emphasis };
        }))
      });
    });
    R.push(table(ktRows, { widths: ktWidths, border: 'D8DEE9' }));
    R.push(caption(kt.note));
    R.push(spacer(6));

    /* ---- 메인 차트 */
    if (images.annual) {
      R.push(image(images.annual.rid, W, W * images.annual.ratio, 'annual-chart'));
      R.push(caption('그림 ' + (figNo++) + '. ' + report.chart1.title + ' (' + report.chart1.unit + ') · ' + (report.chart1.source || '')));
    }

    /* ---- 본문 섹션 (블록 기반) */
    function tableBlock(tbl, captionText, widths, alignRightFrom) {
      if (!tbl) return;
      R.push(spacer(3));
      R.push(para(captionText, { size: 8.5, b: true, color: '1E293B', after: 2, keepNext: true }));
      const cols = tbl.columns.length;
      const pw = widths || [4.2].concat(new Array(cols - 1).fill((W - 4.2) / (cols - 1)));
      R.push(table([{ cells: tbl.columns.map(function (col) { return { content: col, shade: '0F172A', color: 'FFFFFF', b: true, align: 'center' }; }) }]
        .concat(tbl.rows.map(function (row, ri) {
          return { cells: row.map(function (v, i) {
            const right = alignRightFrom !== undefined ? i >= alignRightFrom : i > 0;
            return { content: String(v), align: right ? 'right' : 'left', b: ri === 0 && tbl.columns[0] === '기업', shade: ri === 0 && tbl.columns[0] === '기업' ? 'EEF3FB' : null };
          }) };
        })), { widths: pw, border: 'D8DEE9' }));
      R.push(caption(tbl.note || ''));
    }

    function intelBlock() {
      const intel = report.intel || { items: [] };
      if (!intel.items || !intel.items.length) return;
      R.push(spacer(3));
      intel.items.forEach(function (it, i) {
        const typeColor = it.type === '외신' ? '1D4ED8' : it.type === '공시' ? '0F172A' : it.type === '컨퍼런스콜' ? 'A9761F' : it.type === '자료' ? '047857' : '0E7490';
        R.push(para('[' + (it.type || '뉴스') + ']  ' + (it.source || '') + '  ·  ' + (it.date || '') + (it.demo ? '  (예시)' : ''), { size: 7.4, b: true, color: typeColor, after: 1, before: i === 0 ? 2 : 6 }));
        R.push(para(it.title, { size: 9, b: true, color: '0F172A', after: 1, line: 1.25 }));
        R.push(para(it.summary || '', { size: 8.2, color: '334155', after: 1, line: 1.35 }));
        if (it.implication) R.push(para('→ ' + it.implication, { size: 8, color: '1D4ED8', after: 2, line: 1.3 }));
      });

    }

    function riskBlock() {
      if (!report.risks || !report.risks.length) return;
      R.push(spacer(4));
      R.push(para('주요 리스크', { size: 9.5, b: true, color: '0F172A', after: 2, keepNext: true }));
      report.risks.forEach(function (r) {
        R.push(para(r.title, { size: 9, b: true, color: 'B91C1C', after: 1 }));
        R.push(para(r.body, { size: 8.5, color: '334155', after: 4, line: 1.35 }));
      });
    }

    function figureBlock(secKey) {
      const figs = report.figures || [];
      figs.forEach(function (f, idx) {
        if ((f.sectionKey || 'company') !== secKey) return;
        const img = images['fig' + idx];
        if (!img) return;
        const wCm = (f.width || 100) >= 100 ? 15.5 : (f.width === 75 ? 12 : 8.5);
        R.push(image(img.rid, wCm, wCm * img.ratio, 'figure-' + (idx + 1)));
        R.push(caption('그림 ' + (figNo++) + '. ' + (f.caption || '')));
      });
    }

    (report.sections || []).forEach(function (sec) {
      R.push(heading(sec.no + '. ' + sec.title, { h1: true, before: 14 }));
      if (sec.kicker) R.push(para(sec.kicker + (sec.emphasis ? '   · FOCUS' : ''), { size: 9.5, b: true, color: 'B45309', after: 2, keepNext: true }));
      if (sec.lead) R.push(para(sec.lead, { size: 10, b: true, color: '1E293B', after: 6, line: 1.3 }));
      (sec.paragraphs || []).forEach(function (p) {
        R.push(para(p, { size: 9, color: '273244', after: 6, line: 1.42 }));
      });
      (sec.bullets || []).forEach(function (b) {
        R.push(para(b[0] + '  ', { size: 8.6, b: true, color: '1D4ED8', after: 1 }));
        R.push(bullet(b[1]));
      });

      (sec.blocks || []).forEach(function (block) {
        if (block.chart === 'segments' && images.segments) {
          R.push(image(images.segments.rid, 12.5, 12.5 * images.segments.ratio, 'segment-chart'));
          R.push(caption('그림 ' + (figNo++) + '. ' + (report.segments.title || '사업부문별 매출 비중') + ' · ' + (report.segments.source || report.segments.note || '')));
        } else if (block.chart === 'peers' && images.peers) {
          R.push(image(images.peers.rid, 15.5, 15.5 * images.peers.ratio, 'peer-chart'));
          R.push(caption('그림 ' + (figNo++) + '. ' + report.peers.title + ' · ' + (report.peers.source || '')));
        } else if (block.table === 'product') {
          tableBlock(report.productTable, '표. 제품·사업 포트폴리오', [3.4, 5.6, 3.4, 4.6], 2);
        } else if (block.table === 'peers') {
          tableBlock(report.peerTable, '표. 동종업계 비교');
        } else if (block.table === 'matrix') {
          tableBlock(report.matrix, '표. 경쟁력 매트릭스', [4.2, 2.5, 2.5, 2.5, 3.0, 2.3], 1);
        } else if (block.table === 'growth') {
          tableBlock(report.growthTable, '표. 성장 동력', [4.4, 7.2, 2.4, 3.0], 3);
        } else if (block.table === 'material' && report.materialTable) {
          tableBlock(report.materialTable, '표. 첨부 자료 요약');
        } else if (block.valuation && report.valuation) {
          R.push(spacer(4));
          const v = report.valuation;
          const vRows = [{ cells: [{ content: para(v.title, { size: 9.5, b: true, color: 'FFFFFF', after: 0 }), shade: '1E293B', span: 2, align: 'left' }] }];
          v.rows.forEach(function (r) {
            vRows.push({ cells: [
              { content: r[0], align: 'left', shade: 'F8FAFC' },
              { content: [para(r[1], { size: 8.5, b: true, color: '0F172A', after: 0, align: 'right' })], align: 'right' }
            ] });
          });
          R.push(table(vRows, { widths: [8.5, 8.5], border: 'D8DEE9' }));
          R.push(caption(v.note));
        } else if (block.risks) {
          riskBlock();
        } else if (block.intel) {
          intelBlock();
        }
      });

      figureBlock(sec.key);
    });

    /* ---- 결론 */
    if (report.conclusion) {
      R.push(heading(report.conclusion.title, { h1: true, before: 12 }));
      R.push(para(report.conclusion.body, { size: 9, color: '273244', after: 8, line: 1.42 }));
    }

    /* ---- 고지 */
    R.push(spacer(10));
    R.push(para('Compliance Notice', { size: 8, b: true, color: '0F172A', after: 2, border: '0F172A' }));
    R.push(para('본 자료는 PICKLE SECURITIES EQUITY RESEARCH STUDIO가 생성한 참고 자료이며, 특정 종목의 매수·매도를 권유하는 투자자문이 아닙니다. ' +
      '표시된 재무 수치와 목표주가는 내장 데이터 및 추정치로 실제 공시·컨센서스와 다를 수 있습니다. 투자 판단과 그 결과에 대한 책임은 투자자 본인에게 있습니다. ' +
      '자료의 무단 복제·배포를 금합니다.', { size: 7.2, color: '64748B', after: 4, line: 1.35 }));
    R.push(para('© 2026 PICKLE SECURITIES RESEARCH. All rights reserved.', { size: 7, color: '94A3B8', after: 0 }));

    const body = R.join('');
    const sectPr = '<w:sectPr><w:footerReference w:type="default" r:id="rIdFooter"/>' +
      '<w:pgSz w:w="11906" w:h="16838"/>' +
      '<w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>';

    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
      'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" ' +
      'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
      'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" ' +
      'xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006">' +
      '<w:body>' + body + sectPr + '</w:body></w:document>';
  }

  function formatDate(d) {
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  }

  function buildStyles() {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      '<w:docDefaults><w:rPrDefault><w:rPr>' +
      '<w:rFonts w:ascii="Pretendard" w:hAnsi="Pretendard" w:eastAsia="맑은 고딕" w:cs="맑은 고딕"/>' +
      '<w:sz w:val="19"/><w:szCs w:val="19"/><w:lang w:val="ko-KR" w:eastAsia="ko-KR"/>' +
      '</w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="80" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>' +
      '<w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="0"/></w:pPr>' +
      '<w:rPr><w:b/><w:color w:val="0F172A"/><w:sz w:val="28"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>' +
      '<w:pPr><w:keepNext/><w:spacing w:before="180" w:after="60"/><w:outlineLvl w:val="1"/></w:pPr>' +
      '<w:rPr><w:b/><w:color w:val="1E293B"/><w:sz w:val="22"/></w:rPr></w:style>' +
      '<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:tblPr><w:tblBorders>' +
      ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (s) { return '<w:' + s + ' w:val="single" w:sz="4" w:space="0" w:color="D8DEE9"/>'; }).join('') +
      '</w:tblBorders></w:tblPr></w:style>' +
      '</w:styles>';
  }

  function buildFooter(report) {
    const H = (global.SRS && global.SRS.helpers) || {};
    const ccy = (report.company && report.company.currency) || 'KRW';
    const price = H.price ? H.price(report.company.target, ccy) : String(report.company.target);
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<w:p><w:pPr><w:pBdr><w:top w:val="single" w:sz="4" w:space="4" w:color="D8DEE9"/></w:pBdr><w:jc w:val="center"/></w:pPr>' +
      run('PICKLE SECURITIES RESEARCH  ·  ' + report.company.name + ' (' + (report.company.ticker || report.company.code) + ')  ·  ' +
        report.company.rating + ' / 목표주가 ' + price + '  ·  ', { size: 7, color: '94A3B8' }) +
      '<w:r><w:rPr><w:sz w:val="14"/><w:color w:val="94A3B8"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r>' +
      '<w:r><w:rPr><w:sz w:val="14"/><w:color w:val="94A3B8"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>' +
      '<w:r><w:rPr><w:sz w:val="14"/><w:color w:val="94A3B8"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r>' +
      '</w:p></w:ftr>';
  }

  D.buildBlob = function (report, images) {
    images = images || {};
    const docXml = buildDocument(report, images);
    const files = [];

    files.push({
      name: '[Content_Types].xml',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Default Extension="png" ContentType="image/png"/>' +
        '<Default Extension="jpg" ContentType="image/jpeg"/>' +
        '<Default Extension="jpeg" ContentType="image/jpeg"/>' +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
        '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
        '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' +
        '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
        '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
        '</Types>'
    });

    files.push({
      name: '_rels/.rels',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
        '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>' +
        '</Relationships>'
    });

    const rels = [
      '<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>',
      '<Relationship Id="rIdFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>'
    ];
    Object.keys(images).forEach(function (key) {
      rels.push('<Relationship Id="' + images[key].rid + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/' + images[key].file + '"/>');
    });
    files.push({
      name: 'word/_rels/document.xml.rels',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rels.join('') + '</Relationships>'
    });

    files.push({ name: 'word/document.xml', data: docXml });
    files.push({ name: 'word/styles.xml', data: buildStyles() });
    files.push({ name: 'word/footer1.xml', data: buildFooter(report) });

    Object.keys(images).forEach(function (key) {
      files.push({ name: 'word/media/' + images[key].file, data: images[key].bytes });
    });

    const iso = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    files.push({
      name: 'docProps/core.xml',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
        'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" ' +
        'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
        '<dc:title>' + esc(report.company.name + ' 기업분석 리포트') + '</dc:title>' +
        '<dc:creator>PICKLE SECURITIES EQUITY RESEARCH</dc:creator>' +
        '<cp:lastModifiedBy>PICKLE SECURITIES</cp:lastModifiedBy>' +
        '<dcterms:created xsi:type="dcterms:W3CDTF">' + iso + '</dcterms:created>' +
        '<dcterms:modified xsi:type="dcterms:W3CDTF">' + iso + '</dcterms:modified>' +
        '<cp:keywords>equity research, ' + esc(report.company.name) + ', ' + esc(report.company.ticker || report.company.code) + '</cp:keywords>' +
        '</cp:coreProperties>'
    });
    files.push({
      name: 'docProps/app.xml',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">' +
        '<Application>PICKLE SECURITIES EQUITY RESEARCH STUDIO</Application>' +
        '<Company>PICKLE SECURITIES</Company></Properties>'
    });

    const bytes = zip(files);
    return new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  };

  /* canvas → PNG bytes */
  D.canvasToPng = function (canvas) {
    const dataUrl = canvas.toDataURL('image/png');
    const b64 = dataUrl.split(',')[1];
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { bytes: bytes, dataUrl: dataUrl, width: canvas.width, height: canvas.height, ratio: canvas.height / canvas.width };
  };

  D.download = function (report, images, filename) {
    const blob = D.buildBlob(report, images);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || (report.company.name + '_' + (report.company.ticker || report.company.code) + '_기업분석_리포트.docx');
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
    return blob.size;
  };

  D.zip = zip;
  D.crc32 = crc32;
})(window);
