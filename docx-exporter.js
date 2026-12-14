/* ==========================================================================
   기업분석 에이전트_박영준 · EQUITY RESEARCH STUDIO
   docx-exporter.js — 의존성 없는 OpenXML(.docx) 빌더 + ZIP(store) 라이터
   · 표지(다크) → 목차 → Executive Summary → 본문 → 부록: 화면·PDF와 같은 지면
   · 차트 3종은 Word 네이티브 차트(DrawingML chart part + 임베디드 워크북)
     → Word·한컴에서 '차트 데이터 편집'으로 수치·종류·색을 직접 고칠 수 있다
   · 사용자가 올린 그림은 인라인 그림 + 편집 가능한 캡션 문단으로 삽입
   ========================================================================== */
(function (global) {
  'use strict';

  const D = (global.SRS = global.SRS || {}).docx = {};
  const BRAND = '기업분석 에이전트_박영준';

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

  /* ---------------------------------------------------------------------------
     Word는 OOXML 자식 요소 순서에 엄격하다. pPr/rPr/tcPr/trPr/tblPr/sectPr/style 안의
     요소를 스키마 순서로 재정렬한다. (순서가 틀리면 열 때 '복구' 팝업이 뜬다)
     --------------------------------------------------------------------------- */
  const W_ORDER = {
    pPr: ['pStyle','keepNext','keepLines','pageBreakBefore','framePr','widowControl','numPr','suppressLineNumbers','pBdr','shd','tabs','suppressAutoHyphens','kinsoku','wordWrap','overflowPunct','topLinePunct','autoSpaceDE','autoSpaceDN','bidi','adjustRightInd','snapToGrid','spacing','ind','contextualSpacing','mirrorIndents','suppressOverlap','jc','textDirection','textAlignment','textboxTightWrap','outlineLvl','divId','cnfStyle','rPr','sectPr','pPrChange'],
    rPr: ['rStyle','rFonts','b','bCs','i','iCs','caps','smallCaps','strike','dstrike','outline','shadow','emboss','imprint','noProof','snapToGrid','vanish','webHidden','color','spacing','w','kern','position','sz','szCs','highlight','u','effect','bdr','shd','fitText','vertAlign','rtl','cs','em','lang','eastAsianLayout','specVanish','oMath','rPrChange'],
    tcPr: ['cnfStyle','tcW','gridSpan','hMerge','vMerge','tcBorders','shd','noWrap','tcMar','textDirection','tcFitText','vAlign','hideMark','headers','cellIns','cellDel','cellMerge','tcPrChange'],
    trPr: ['cnfStyle','divId','gridBefore','gridAfter','wBefore','wAfter','cantSplit','trHeight','tblHeader','tblCellSpacing','jc','hidden','ins','del','trPrChange'],
    tblPr: ['tblStyle','tblpPr','tblOverlap','bidiVisual','tblStyleRowBandSize','tblStyleColBandSize','tblW','jc','tblCellSpacing','tblInd','tblBorders','shd','tblLayout','tblCellMar','tblLook','tblCaption','tblDescription','tblPrChange'],
    sectPr: ['headerReference','footerReference','footnotePr','endnotePr','type','pgSz','pgMar','paperSrc','pgBorders','lnNumType','pgNumType','cols','formProt','vAlign','noEndnote','titlePg','textDirection','bidi','rtlGutter','docGrid','printerSettings','sectPrChange'],
    style: ['name','aliases','basedOn','next','link','autoRedefine','hidden','uiPriority','semiHidden','unhideWhenUsed','qFormat','locked','personal','personalCompose','personalReply','rsid','pPr','rPr','tblPr','trPr','tcPr','tblStylePr']
  };

  function normalizeOrder(xml) {
    try {
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      if (doc.getElementsByTagName('parsererror').length) return xml;
      Object.keys(W_ORDER).forEach(function (tag) {
        const seq = W_ORDER[tag];
        const els = doc.getElementsByTagName('w:' + tag);
        for (let i = 0; i < els.length; i++) {
          const el = els[i];
          const kids = Array.prototype.slice.call(el.childNodes);
          const keyed = kids.map(function (n, idx) {
            const ln = n.nodeType === 1 ? n.localName : '';
            const k = seq.indexOf(ln);
            return { n: n, i: idx, k: k < 0 ? 999 : k };
          });
          keyed.sort(function (a, b) { return a.k - b.k || a.i - b.i; });
          keyed.forEach(function (o) { el.appendChild(o.n); });
        }
      });
      return new XMLSerializer().serializeToString(doc);
    } catch (e) {
      console.warn('[docx] normalizeOrder 실패', e);
      return xml;
    }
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
        const sz = side === 'left' && o.accent ? 24 : (o.borderSize || 4);
        return v ? '<w:' + side + ' w:val="single" w:sz="' + sz + '" w:space="0" w:color="' + v + '"/>' : '<w:' + side + ' w:val="nil"/>';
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
    let widths = o.widths || [];
    /* 본문 폭(17cm)을 넘는 표는 Word·A4에서 여백을 침범하므로 비율을 유지해 줄인다 */
    const sumW = widths.reduce(function (a, b) { return a + b; }, 0);
    if (sumW > 17.05) widths = widths.map(function (w) { return (w * 17) / sumW; });
    let grid = widths.map(function (w) { return '<w:gridCol w:w="' + Math.round(w * TWIP_PER_CM) + '"/>'; }).join('');
    const tblW = function () { return '<w:tblW w:w="' + Math.round(widths.reduce(function (a, b) { return a + b; }, 0) * TWIP_PER_CM) + '" w:type="dxa"/>'; };
    const tblPrRest = [
      '<w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (s) {
        const v = o.border === null ? null : (o.border || 'D8DEE9');
        return v ? '<w:' + s + ' w:val="single" w:sz="4" w:space="0" w:color="' + v + '"/>' : '<w:' + s + ' w:val="nil"/>';
      }).join('') + '</w:tblBorders>',
      '<w:tblLayout w:type="fixed"/>',
      '<w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar>'
    ];
    const tblPr = function () { return tblW() + tblPrRest.join(''); };
    /* 격자 정합: 행의 칸(span 합)이 gridCol 수와 다르면 Word가 '복구' 팝업을 띄운다 */
    const body = rows.map(function (r, ri) {
      if (r.raw) return r.raw;
      const trPr = o.headerRow && ri === 0
        ? '<w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>'
        : (o.noSplit ? '<w:trPr><w:cantSplit/></w:trPr>' : '');
      const cells = (r.cells || []).slice();
      const spanOf = function (list) { return list.reduce(function (a, c) { return a + (c.span || 1); }, 0); };
      if (!widths.length) {
        const n = Math.max(1, cells.length);
        widths = cells.map(function () { return 17 / n; });
      }
      let used = spanOf(cells);
      if (used < widths.length) {
        cells.push({ content: '', span: widths.length - used });
      } else if (used > widths.length) {
        /* 초과분은 gridCol 을 늘려 맞춘다 */
        while (widths.length < used) widths.push(17 / Math.max(used, 1));
        grid = widths.map(function (w) { return '<w:gridCol w:w="' + Math.round(w * TWIP_PER_CM) + '"/>'; }).join('');
      }
      return '<w:tr>' + trPr + cells.map(function (c, i) {
        return cell(c.content, Object.assign({ w: widths[i] || 3 }, c));
      }).join('') + '</w:tr>';
    }).join('');
    return '<w:tbl><w:tblPr>' + tblPr() + '</w:tblPr><w:tblGrid>' + grid + '</w:tblGrid>' + body + '</w:tbl>';
  }

  let drawingId = 100;
  function image(rid, wCm, hCm, name) {
    const cx = Math.round(wCm * EMU_PER_CM);
    const cy = Math.round(hCm * EMU_PER_CM);
    const id = drawingId++;
    return '<w:p><w:pPr><w:spacing w:before="120" w:after="60"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing>' +
      '<wp:inline distT="0" distB="0" distL="0" distR="0">' +
      '<wp:extent cx="' + cx + '" cy="' + cy + '"/>' +
      '<wp:effectExtent l="0" t="0" r="0" b="0"/>' +
      '<wp:docPr id="' + id + '" name="' + esc(name || ('Image ' + id)) + '"/>' +
      '<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr>' +
      '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">' +
      '<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
      '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
      '<pic:nvPicPr><pic:cNvPr id="' + id + '" name="' + esc(name || 'image') + '"/><pic:cNvPicPr/></pic:nvPicPr>' +
      '<pic:blipFill><a:blip r:embed="' + rid + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
      '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm>' +
      '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>' +
      '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
  }

  /* Word 네이티브 차트 */
  function chartDrawing(rid, wCm, hCm, name) {
    const cx = Math.round(wCm * EMU_PER_CM);
    const cy = Math.round(hCm * EMU_PER_CM);
    const id = drawingId++;
    return '<w:p><w:pPr><w:spacing w:before="60" w:after="40"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing>' +
      '<wp:inline distT="0" distB="0" distL="0" distR="0">' +
      '<wp:extent cx="' + cx + '" cy="' + cy + '"/>' +
      '<wp:effectExtent l="0" t="0" r="0" b="0"/>' +
      '<wp:docPr id="' + id + '" name="' + esc(name) + '"/>' +
      '<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr>' +
      '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">' +
      '<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">' +
      '<c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="' + rid + '"/>' +
      '</a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
  }

  function heading(text, o) {
    o = o || {};
    if (o.h1) {
      return '<w:p><w:pPr><w:pStyle w:val="Heading1"/><w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="4" w:space="4" w:color="C8D0DA"/></w:pBdr><w:spacing w:before="' + Math.round((o.before || 10) * 20) + '" w:after="' + Math.round((o.after || 6) * 20) + '"/></w:pPr>' +
        run(text, { b: true, size: o.size || 14, color: '121721' }) + '</w:p>';
    }
    return '<w:p><w:pPr><w:pStyle w:val="Heading2"/><w:keepNext/><w:spacing w:before="' + Math.round((o.before || 9) * 20) + '" w:after="' + Math.round((o.after || 3) * 20) + '"/></w:pPr>' +
      run(text, { b: true, size: o.size || 10.5, color: '121721' }) + '</w:p>';
  }

  function bullet(text, o) {
    o = o || {};
    return para('·  ' + text, { size: o.size || 8.6, color: '4C5768', after: 1.5, indent: 0.25, line: 1.3 });
  }
  function caption(text) {
    return para(text, { size: 7, color: '8B95A3', after: 5, line: 1.25 });
  }
  function spacer(pt) {
    return '<w:p><w:pPr><w:spacing w:after="' + Math.round((pt || 6) * 20) + '"/></w:pPr></w:p>';
  }
  function pageBreak() {
    return '<w:p><w:pPr><w:pageBreakBefore/><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:p>';
  }
  function rule(color) {
    return '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="' + (color || '121721') + '"/></w:pBdr><w:spacing w:before="0" w:after="4"/></w:pPr></w:p>';
  }

  /* ------------------------------------------------------- native chart XML */
  const C_NS = 'http://schemas.openxmlformats.org/drawingml/2006/chart';
  const A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main';
  const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

  function cacheStr(list) {
    return '<c:ptCount val="' + list.length + '"/>' + list.map(function (v, i) {
      return '<c:pt idx="' + i + '"><c:v>' + esc(v) + '</c:v></c:pt>';
    }).join('');
  }
  function cacheNum(list) {
    return '<c:formatCode>General</c:formatCode><c:ptCount val="' + list.length + '"/>' + list.map(function (v, i) {
      const n = Number(v);
      return '<c:pt idx="' + i + '"><c:v>' + (isFinite(n) ? n : 0) + '</c:v></c:pt>';
    }).join('');
  }
  function strRef(ref, list) {
    return '<c:strRef><c:f>' + ref + '</c:f><c:strCache>' + cacheStr(list) + '</c:strCache></c:strRef>';
  }
  function numRef(ref, list) {
    return '<c:numRef><c:f>' + ref + '</c:f><c:numCache>' + cacheNum(list) + '</c:numCache></c:numRef>';
  }
  /* srgbClr 은 반드시 6자리 RRGGBB 만 받는다. AARRGGBB·#RRGGBB·3자리 축약이
     들어오면 규격 위반(Word '복구' 팡업)이 되므로 여기서 정규화한다. */
  function hex(color) {
    let s = String(color === null || color === undefined ? '' : color).trim().replace(/^#/, '').toUpperCase();
    if (/^[0-9A-F]{8}$/.test(s)) s = s.slice(2);
    else if (/^[0-9A-F]{3}$/.test(s)) s = s.split('').map(function (c) { return c + c; }).join('');
    return /^[0-9A-F]{6}$/.test(s) ? s : '000000';
  }
  function solid(color) {
    return '<a:solidFill><a:srgbClr val="' + hex(color) + '"/></a:solidFill>';
  }
  function lineOf(color, w) {
    return '<a:ln w="' + (w || 19050) + '">' + solid(color) + '</a:ln>';
  }

  let axSeq = 500000000;
  function axesRight() { axSeq += 10; return { a: axSeq, b: axSeq + 1 }; }

  function catAx(axId, cross, o) {
    o = o || {};
    return '<c:catAx><c:axId val="' + axId + '"/><c:scaling><c:orientation val="minMax"/></c:scaling>' +
      '<c:delete val="' + (o.hidden ? 1 : 0) + '"/><c:axPos val="' + (o.pos || 'b') + '"/>' +
      '<c:numFmt formatCode="General" sourceLinked="1"/>' +
      '<c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="' + (o.hidden ? 'none' : 'nextTo') + '"/>' +
      '<c:spPr>' + lineOf('D8DEE9', 6350) + '</c:spPr>' +
      '<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="700"><a:solidFill><a:srgbClr val="8B95A3"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="ko-KR"/></a:p></c:txPr>' +
      '<c:crossAx val="' + cross + '"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>';
  }
  function valAx(axId, cross, o) {
    o = o || {};
    return '<c:valAx><c:axId val="' + axId + '"/><c:scaling><c:orientation val="' + (o.reversed ? 'maxMin' : 'minMax') + '"/></c:scaling>' +
      '<c:delete val="' + (o.hidden ? 1 : 0) + '"/><c:axPos val="' + (o.pos || 'l') + '"/>' +
      (o.grid ? '<c:majorGridlines><c:spPr><a:ln w="6350">' + solid('EDF1F6') + '</a:ln></c:spPr></c:majorGridlines>' : '') +
      '<c:numFmt formatCode="' + esc(o.fmt || 'General') + '" sourceLinked="0"/>' +
      '<c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>' +
      '<c:spPr>' + lineOf('D8DEE9', 6350) + '</c:spPr>' +
      '<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="700"><a:solidFill><a:srgbClr val="8B95A3"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="ko-KR"/></a:p></c:txPr>' +
      '<c:crossAx val="' + cross + '"/><c:crosses val="autoZero"/><c:crossBetween val="between"/>' +
      (o.max ? '<c:max val="' + o.max + '"/>' : '') + '</c:valAx>';
  }

  function barSer(idx, name, cats, vals, color, o) {
    o = o || {};
    const dPts = (o.pointColors || []).map(function (c, i) {
      return '<c:dPt><c:idx val="' + i + '"/><c:bubble3D val="0"/><c:spPr>' + solid(c) + '</c:spPr></c:dPt>';
    }).join('');
    return '<c:ser><c:idx val="' + idx + '"/><c:order val="' + idx + '"/>' +
      '<c:tx>' + strRef('Sheet1!$B$1', [name]) + '</c:tx>' +
      '<c:spPr>' + solid(color) + '<a:ln>' + solid(color) + '</a:ln></c:spPr>' +
      '<c:invertIfNegative val="0"/>' +
      dPts +
      (o.labels === false ? '' : '<c:dLbls><c:numFmt formatCode="General" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr><c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="700" b="1"><a:solidFill><a:srgbClr val="121721"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="ko-KR"/></a:p></c:txPr><c:dLblPos val="outEnd"/><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>') +
      '<c:cat>' + strRef('Sheet1!$A$2:$A$' + (cats.length + 1), cats) + '</c:cat>' +
      '<c:val>' + numRef('Sheet1!$B$2:$B$' + (vals.length + 1), vals) + '</c:val></c:ser>';
  }

  function lineSer(idx, name, cats, vals, color, ref) {
    return '<c:ser><c:idx val="' + idx + '"/><c:order val="' + idx + '"/>' +
      '<c:tx>' + strRef('Sheet1!$C$1', [name]) + '</c:tx>' +
      '<c:spPr><a:ln w="22225">' + solid(color) + '<a:round/></a:ln></c:spPr>' +
      '<c:marker><c:symbol val="circle"/><c:size val="5"/><c:spPr>' + solid('FFFFFF') + '<a:ln w="15875">' + solid(color) + '</a:ln></c:spPr></c:marker>' +
      '<c:dLbls><c:numFmt formatCode="0.0&quot;%&quot;" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr><c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="700" b="1"><a:solidFill><a:srgbClr val="A9812F"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="ko-KR"/></a:p></c:txPr><c:dLblPos val="t"/><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>' +
      '<c:cat>' + strRef('Sheet1!$A$2:$A$' + (cats.length + 1), cats) + '</c:cat>' +
      '<c:val>' + numRef('Sheet1!$C$2:$C$' + (vals.length + 1), vals) + '</c:val>' +
      '<c:smooth val="0"/></c:ser>';
  }

  function chartSpace(inner, o) {
    o = o || {};
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<c:chartSpace xmlns:c="' + C_NS + '" xmlns:a="' + A_NS + '" xmlns:r="' + R_NS + '">' +
      '<c:roundedCorners val="0"/>' +
      '<c:chart>' +
      '<c:autoTitleDeleted val="1"/>' +
      '<c:plotArea><c:layout/>' + inner + '</c:plotArea>' +
      (o.legend === false ? '<c:legend><c:legendPos val="t"/><c:overlay val="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr><c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="700"><a:solidFill><a:srgbClr val="4C5768"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="ko-KR"/></a:p></c:txPr></c:legend>' : '<c:legend><c:legendPos val="t"/><c:overlay val="0"/></c:legend>') +
      '<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/>' +
      '</c:chart>' +
      '<c:externalData r:id="rId1"><c:autoUpdate val="0"/></c:externalData>' +
      '</c:chartSpace>';
  }

  /* 콤보 차트(막대+선) 축 배선 — 각 차트 그룹 axId 는 [분류축, 값축] 순이고,
     값축·분류축은 서로를 crossAx 로 가리켜야 한다. 보조축을 쓰는 그룹은
     보조 분류축·보조 값축을 따로 내보내고 그 두 축을 참조한다. */
  function comboAxes(ax, o) {
    o = o || {};
    return catAx(ax.a, ax.b, { pos: 'b' }) +
      valAx(ax.b, ax.a, { pos: o.valPos || 'l', grid: o.grid !== false, fmt: o.fmt }) +
      (o.secondary ? catAx(ax.a + 5, ax.b + 5, { pos: 'b', hidden: true }) +
        valAx(ax.b + 5, ax.a + 5, { pos: o.secondPos || 'r', fmt: o.secondFmt }) : '');
  }

  function chartAnnual(r) {
    const ax = axesRight();
    const bars = barSer(0, '매출액', r.chart1.years, r.chart1.revenue, '1F3350', { pointColors: null });
    const line = lineSer(1, '영업이익률(%)', r.chart1.years, r.chart1.opm, 'A9812F');
    const inner =
      '<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>' + bars +
      '<c:gapWidth val="55"/><c:axId val="' + ax.a + '"/><c:axId val="' + ax.b + '"/></c:barChart>' +
      '<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>' + line +
      '<c:marker val="1"/><c:axId val="' + (ax.a + 5) + '"/><c:axId val="' + (ax.b + 5) + '"/></c:lineChart>' +
      comboAxes(ax, { secondary: true, secondFmt: '0"%"' });
    return chartSpace(inner);
  }

  /* 분기 콤보 차트 — 매출 막대 + 영업이익률 선 (분기 실측) */
  function chartQuarter(r) {
    const ax = axesRight();
    const q = r.quarterChart || {};
    const years = q.years || [];
    const rev = (q.revenue || []).map(function (v) { return v === null || v === undefined || !isFinite(v) ? 0 : Number(v); });
    const opm = (q.opm || []).map(function (v) { return v === null || v === undefined || !isFinite(v) ? 0 : Number(v); });
    const bars = barSer(0, '매출액', years, rev, '1F3350', { pointColors: null });
    const line = lineSer(1, '영업이익률(%)', years, opm, 'A9812F');
    const inner =
      '<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>' + bars +
      '<c:gapWidth val="45"/><c:axId val="' + ax.a + '"/><c:axId val="' + ax.b + '"/></c:barChart>' +
      '<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>' + line +
      '<c:marker val="1"/><c:axId val="' + (ax.a + 5) + '"/><c:axId val="' + (ax.b + 5) + '"/></c:lineChart>' +
      comboAxes(ax, { secondary: true, secondFmt: '0"%"' });
    return { xml: chartSpace(inner), rows: [['분기', '매출액(' + (q.unit || '') + ')', '영업이익률(%)']].concat(
      years.map(function (y, i) { return [String(y), rev[i], opm[i]]; })) };
  }

  function chartSegments(r) {
    const ax = axesRight();
    const colors = ['A9812F', '1F3350', '8FA0B8', 'C7D0DC', 'E7C6D2', 'B9C4D2'];
    const dPts = (r.segments.labels || []).map(function (_, i) {
      return '<c:dPt><c:idx val="' + i + '"/><c:invertIfNegative val="0"/><c:spPr>' + solid(colors[i % colors.length]) + '</c:spPr></c:dPt>';
    }).join('');
    const ser = '<c:ser><c:idx val="0"/><c:order val="0"/>' +
      '<c:tx>' + strRef('Sheet1!$B$1', ['매출']) + '</c:tx>' +
      '<c:spPr>' + solid('8FA0B8') + '<a:ln>' + solid('8FA0B8') + '</a:ln></c:spPr>' +
      '<c:invertIfNegative val="0"/>' + dPts +
      '<c:dLbls><c:numFmt formatCode="#,##0" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr><c:dLblPos val="outEnd"/><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>' +
      '<c:cat>' + strRef('Sheet1!$A$2:$A$' + ((r.segments.labels || []).length + 1), r.segments.labels) + '</c:cat>' +
      '<c:val>' + numRef('Sheet1!$B$2:$B$' + ((r.segments.values || []).length + 1), r.segments.values) + '</c:val></c:ser>';
    const inner = '<c:barChart><c:barDir val="bar"/><c:grouping val="clustered"/><c:varyColors val="1"/>' + ser +
      '<c:gapWidth val="45"/><c:axId val="' + ax.a + '"/><c:axId val="' + ax.b + '"/></c:barChart>' +
      catAx(ax.a, ax.b, { pos: 'l' }) +
      valAx(ax.b, ax.a, { pos: 'b', grid: true });
    return chartSpace(inner);
  }

  function chartPeers(r) {
    const ax = axesRight();
    const labels = r.peers.labels || [];
    const vals = r.peers.per || [];
    const hi = typeof r.peers.highlight === 'number' ? r.peers.highlight : 0;
    const dPts = labels.map(function (_, i) {
      return '<c:dPt><c:idx val="' + i + '"/><c:invertIfNegative val="0"/><c:spPr>' + solid(i === hi ? 'A9812F' : '8FA0B8') + '</c:spPr></c:dPt>';
    }).join('');
    const ser = '<c:ser><c:idx val="0"/><c:order val="0"/>' +
      '<c:tx>' + strRef('Sheet1!$B$1', ['PER(배)']) + '</c:tx>' +
      '<c:spPr>' + solid('8FA0B8') + '<a:ln>' + solid('8FA0B8') + '</a:ln></c:spPr>' +
      '<c:invertIfNegative val="0"/>' + dPts +
      '<c:dLbls><c:numFmt formatCode="0.0" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr><c:dLblPos val="outEnd"/><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>' +
      '<c:cat>' + strRef('Sheet1!$A$2:$A$' + (labels.length + 1), labels) + '</c:cat>' +
      '<c:val>' + numRef('Sheet1!$B$2:$B$' + (vals.length + 1), vals) + '</c:val></c:ser>';
    const inner = '<c:barChart><c:barDir val="bar"/><c:grouping val="clustered"/><c:varyColors val="1"/>' + ser +
      '<c:gapWidth val="50"/><c:axId val="' + ax.a + '"/><c:axId val="' + ax.b + '"/></c:barChart>' +
      catAx(ax.a, ax.b, { pos: 'l' }) +
      valAx(ax.b, ax.a, { pos: 'b', grid: true });
    return chartSpace(inner);
  }


  /* ------------------------------------------------ v4 확장 네이티브 차트 */
  const PAL4 = ['1F3350', '8FA0B8', 'C7D0DC', 'A9812F', '4C5768', 'B9C4D2'];

  function refCol(i) {
    // 0=A, 1=B, ... 25=Z, 26=AA
    let s = '';
    let n = i;
    do { s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26) - 1; } while (n >= 0);
    return s;
  }

  function serBar4(idx, name, cats, vals, color, o) {
    o = o || {};
    const col = refCol(idx + 1);
    const dPts = (o.pointColors || []).map(function (c, i) {
      return '<c:dPt><c:idx val="' + i + '"/><c:bubble3D val="0"/><c:spPr>' + solid(c) + '</c:spPr></c:dPt>';
    }).join('');
    return '<c:ser><c:idx val="' + idx + '"/><c:order val="' + idx + '"/>' +
      '<c:tx>' + strRef('Sheet1!$' + col + '$1', [name]) + '</c:tx>' +
      '<c:spPr>' + solid(color) + '<a:ln>' + solid(color) + '</a:ln></c:spPr>' +
      '<c:invertIfNegative val="0"/>' + dPts +
      (o.labels === false ? '<c:dLbls><c:delete val="1"/></c:dLbls>' :
        '<c:dLbls><c:numFmt formatCode="General" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>' +
        '<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="650" b="1"><a:solidFill><a:srgbClr val="' + hex(o.labelColor || '121721') + '"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="ko-KR"/></a:p></c:txPr>' +
        '<c:dLblPos val="' + (o.pos || 'outEnd') + '"/><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>') +
      '<c:cat>' + strRef('Sheet1!$A$2:$A$' + (cats.length + 1), cats) + '</c:cat>' +
      '<c:val>' + numRef('Sheet1!$' + col + '$2:$' + col + '$' + (vals.length + 1), vals) + '</c:val></c:ser>';
  }

  function serLine4(idx, name, cats, vals, color, o) {
    o = o || {};
    const col = refCol(idx + 1);
    const axis = o.second ? '1' : '0';
    return '<c:ser><c:idx val="' + idx + '"/><c:order val="' + idx + '"/>' +
      '<c:tx>' + strRef('Sheet1!$' + col + '$1', [name]) + '</c:tx>' +
      '<c:spPr><a:ln w="22225">' + solid(color) + '<a:round/></a:ln></c:spPr>' +
      '<c:marker><c:symbol val="circle"/><c:size val="5"/><c:spPr>' + solid('FFFFFF') + '<a:ln w="15875">' + solid(color) + '</a:ln></c:spPr></c:marker>' +
      '<c:dLbls><c:numFmt formatCode="General" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>' +
      '<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="650" b="1"><a:solidFill><a:srgbClr val="' + hex(color) + '"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="ko-KR"/></a:p></c:txPr>' +
      '<c:dLblPos val="t"/><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>' +
      '<c:cat>' + strRef('Sheet1!$A$2:$A$' + (cats.length + 1), cats) + '</c:cat>' +
      '<c:val>' + numRef('Sheet1!$' + col + '$2:$' + col + '$' + (vals.length + 1), vals) + '</c:val>' +
      '<c:smooth val="0"/></c:ser>';
  }

  function chartMarket(r) {
    const ax = axesRight();
    const d = r.market;
    const cats = d.years || [];
    const bar = serBar4(0, '시장 규모', cats, d.series || [], 'C7D0DC', { labels: false });
    const line = serLine4(1, '당사 매출', cats, d.company || [], 'A9812F', {});
    /* 시장 규모와 당사 매출은 같은 단위이므로 보조축 없이 주축을 함께 쓴다 */
    const inner = '<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>' + bar +
      '<c:gapWidth val="70"/><c:axId val="' + ax.a + '"/><c:axId val="' + ax.b + '"/></c:barChart>' +
      '<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>' + line + '<c:marker val="1"/>' +
      '<c:axId val="' + ax.a + '"/><c:axId val="' + ax.b + '"/></c:lineChart>' +
      catAx(ax.a, ax.b, { pos: 'b' }) + valAx(ax.b, ax.a, { pos: 'l', grid: true });
    return { xml: chartSpace(inner), rows: [['연도', '시장 규모', '당사 매출']].concat(cats.map(function (y, i) {
      return [String(y), Number(d.series[i]) || 0, Number(d.company[i]) || 0];
    })) };
  }

  function chartRegion(r) {
    const ax = axesRight();
    const d = r.region || { labels: [], values: [] };
    const ser = serBar4(0, '비중(%)', d.labels || [], d.values || [], '1F3350', { pointColors: (d.labels || []).map(function (_, i) { return PAL4[i % 4]; }), pos: 'outEnd' });
    const inner = '<c:barChart><c:barDir val="bar"/><c:grouping val="clustered"/><c:varyColors val="1"/>' + ser +
      '<c:gapWidth val="50"/><c:axId val="' + ax.a + '"/><c:axId val="' + ax.b + '"/></c:barChart>' +
      catAx(ax.a, ax.b, { pos: 'l' }) + valAx(ax.b, ax.a, { pos: 'b', grid: true, fmt: '0"%"' });
    return { xml: chartSpace(inner), rows: [['지역', '비중(%)']].concat((d.labels || []).map(function (l, i) {
      return [l, Number(d.values[i]) || 0];
    })) };
  }

  function chartCash(r) {
    const ax = axesRight();
    const d = r.cashflow;
    const cats = d.years || [];
    const s0 = serBar4(0, '영업이익', cats, d.op || [], '1F3350', {});
    const s1 = serBar4(1, '영업활동현금흐름', cats, d.ocf || [], '8FA0B8', {});
    const s2 = serBar4(2, 'FCF', cats, d.fcf || [], 'A9812F', {});
    const inner = '<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>' + s0 + s1 + s2 +
      '<c:gapWidth val="60"/><c:overlap val="-10"/><c:axId val="' + ax.a + '"/><c:axId val="' + ax.b + '"/></c:barChart>' +
      catAx(ax.a, ax.b, { pos: 'b' }) + valAx(ax.b, ax.a, { pos: 'l', grid: true });
    return { xml: chartSpace(inner), rows: [['연도', '영업이익', '영업활동현금흐름', 'FCF']].concat(cats.map(function (y, i) {
      return [String(y), Number(d.op[i]) || 0, Number(d.ocf[i]) || 0, Number(d.fcf[i]) || 0];
    })) };
  }

  function chartPrice(r) {
    const ax = axesRight();
    const d = r.priceMap || { labels: [], ours: [], rivals: [] };
    const s0 = serBar4(0, '실판매가', d.labels || [], d.ours || [], '1F3350', {});
    const s1 = serBar4(1, '정가', d.labels || [], d.rivals || [], 'C7D0DC', {});
    const inner = '<c:barChart><c:barDir val="bar"/><c:grouping val="clustered"/><c:varyColors val="0"/>' + s0 + s1 +
      '<c:gapWidth val="55"/><c:axId val="' + ax.a + '"/><c:axId val="' + ax.b + '"/></c:barChart>' +
      catAx(ax.a, ax.b, { pos: 'l' }) + valAx(ax.b, ax.a, { pos: 'b', grid: true });
    return { xml: chartSpace(inner), rows: [['제품', '실판매가', '정가']].concat((d.labels || []).map(function (l, i) {
      return [l, Number(d.ours[i]) || 0, Number(d.rivals[i]) || 0];
    })) };
  }

  function chartScatter(r) {
    const ax = axesRight();
    const d = r.scatter || { points: [] };
    const pts = (d.points || []).filter(function (p) { return isFinite(p.x) && isFinite(p.y); });
    const xs = pts.map(function (p) { return Number(p.x) || 0; });
    const ys = pts.map(function (p) { return Number(p.y) || 0; });
    const ser = '<c:ser><c:idx val="0"/><c:order val="0"/>' +
      '<c:tx>' + strRef('Sheet1!$B$1', [d.yLabel || '영업이익률']) + '</c:tx>' +
      '<c:spPr><a:ln w="0"><a:noFill/></a:ln></c:spPr>' +
      '<c:marker><c:symbol val="circle"/><c:size val="7"/><c:spPr>' + solid('1F3350') + '<a:ln w="9525">' + solid('FFFFFF') + '</a:ln></c:spPr></c:marker>' +
      '<c:xVal>' + numRef('Sheet1!$A$2:$A$' + (pts.length + 1), xs) + '</c:xVal>' +
      '<c:yVal>' + numRef('Sheet1!$B$2:$B$' + (pts.length + 1), ys) + '</c:yVal>' +
      '<c:smooth val="0"/></c:ser>';
    const inner = '<c:scatterChart><c:scatterStyle val="lineMarker"/><c:varyColors val="0"/>' + ser +
      '<c:axId val="' + ax.a + '"/><c:axId val="' + ax.b + '"/></c:scatterChart>' +
      catAx(ax.a, ax.b, { pos: 'b' }) + valAx(ax.b, ax.a, { pos: 'l', grid: true });
    const rows = [['x', 'y']].concat(pts.map(function (p) { return [Number(p.x) || 0, Number(p.y) || 0]; }));
    return { xml: chartSpace(inner), rows: rows };
  }

  const CHART_FOR = {
    annual: function (r) { return { xml: chartAnnual(r), rows: annualRows(r) }; },
    segments: function (r) { return { xml: chartSegments(r), rows: segmentRows(r) }; },
    peers: function (r) { return { xml: chartPeers(r), rows: peerRows(r) }; },
    market: chartMarket,
    region: chartRegion,
    cash: chartCash,
    price: chartPrice,
    scatter: chartScatter,
    quarter: chartQuarter
  };

  function chartAvailable(key, r) {
    if (key === 'annual') return !!(r.chart1 && (r.chart1.revenue || []).length);
    if (key === 'segments') return !!(r.segments && (r.segments.values || []).length);
    if (key === 'peers') return !!(r.peers && (r.peers.per || []).length);
    if (key === 'market') return !!(r.market && (r.market.series || []).length);
    if (key === 'region') return !!(r.region && (r.region.values || []).length);
    if (key === 'cash') return !!(r.cashflow && (r.cashflow.op || []).length);
    if (key === 'price') return !!(r.priceMap && (r.priceMap.ours || []).length);
    if (key === 'scatter') return !!(r.scatter && (r.scatter.points || []).length);
    if (key === 'quarter') return !!(r.quarterChart && (r.quarterChart.revenue || []).some(function (v) { return v !== null && v !== undefined && isFinite(v); }));
    return false;
  }

  /* 임베디드 워크북 (xlsx) — Word '차트 데이터 편집'용 */
  function sheetXml(rows) {
    const body = rows.map(function (row, ri) {
      const cells = row.map(function (v, ci) {
        const ref = String.fromCharCode(65 + ci) + (ri + 1);
        if (typeof v === 'number' && isFinite(v)) {
          return '<c r="' + ref + '"><v>' + v + '</v></c>';
        }
        return '<c r="' + ref + '" t="inlineStr"><is><t>' + esc(v) + '</t></is></c>';
      }).join('');
      return '<row r="' + (ri + 1) + '">' + cells + '</row>';
    }).join('');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<dimension ref="A1:C' + Math.max(1, rows.length) + '"/>' +
      '<sheetViews><sheetView workbookViewId="0"/></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="15"/>' +
      '<sheetData>' + body + '</sheetData></worksheet>';
  }

  function workbookBytes(rows) {
    return zip([
      {
        name: '[Content_Types].xml',
        data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
          '<Default Extension="xml" ContentType="application/xml"/>' +
          '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
          '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
          '</Types>'
      },
      {
        name: '_rels/.rels',
        data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
          '</Relationships>'
      },
      {
        name: 'xl/workbook.xml',
        data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
          'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
          '<sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>'
      },
      {
        name: 'xl/_rels/workbook.xml.rels',
        data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
          '</Relationships>'
      },
      { name: 'xl/worksheets/sheet1.xml', data: sheetXml(rows) }
    ]);
  }

  function annualRows(r) {
    const rows = [['연도', '매출액(' + (r.chart1.unit || '') + ')', '영업이익률(%)']];
    (r.chart1.years || []).forEach(function (y, i) {
      rows.push([String(y), Number(r.chart1.revenue[i]) || 0, Number(r.chart1.opm[i]) || 0]);
    });
    return rows;
  }
  function segmentRows(r) {
    const rows = [['부문', '매출']];
    (r.segments.labels || []).forEach(function (l, i) {
      rows.push([l, Number(r.segments.values[i]) || 0]);
    });
    return rows;
  }
  function peerRows(r) {
    const rows = [['기업', 'PER(배)']];
    (r.peers.labels || []).forEach(function (l, i) {
      rows.push([l, Number(r.peers.per[i]) || 0]);
    });
    return rows;
  }

  /* -------------------------------------------------------------- document */
  function fmtUnit(v) {
    const n = Number(v);
    if (!isFinite(n)) return '—';
    return n.toLocaleString('ko-KR', { maximumFractionDigits: 2 });
  }

  function buildDocument(report, images, opts) {
    const c = report.company;
    const H = (global.SRS && global.SRS.helpers) || {};
    const ccy = c.currency || 'KRW';
    const E = report.editorial || (global.SRS && global.SRS.editorialFor ? global.SRS.editorialFor(report) : null) || {};
    const price = function (v) { return H.price ? H.price(v, ccy) : (Number(v).toLocaleString('ko-KR') + (ccy === 'USD' ? '' : '원')); };
    const TODAY = opts && opts.dateLabel ? opts.dateLabel : formatDate(new Date());
    const W = 17;
    const R = [];
    let figNo = 1;
    const charts = (opts && opts.charts) || {};
    let bookmarkId = 20;

    function bm(name) {
      const id = bookmarkId++;
      return '<w:bookmarkStart w:id="' + id + '" w:name="' + name + '"/>';
    }
    function bmEnd(name) {
      return '<w:bookmarkEnd w:id="' + (bookmarkId - 1) + '"/>';
    }

    /* ======================================================= 1. 표지 */
    const cover = E.cover || {};
    const coverLines = [];
    coverLines.push(para('■  INDUSTRY & EQUITY RESEARCH' + ' '.repeat(6) + String(new Date().getFullYear()), { size: 7, b: true, color: 'E7DCE1', after: 9, spacing: 20 }));
    coverLines.push(para(cover.kicker || ('기업분석 보고서 · ' + (c.market || '') + ' ' + (c.ticker || c.code)), { size: 8, b: true, color: 'A9812F', after: 2, spacing: 6 }));
    coverLines.push(para(cover.dateLine || TODAY, { size: 7.6, color: '9C97A3', after: 16 }));
    coverLines.push(para(c.name, { size: 34, b: true, color: 'FFFFFF', after: 6 }));
    coverLines.push(table([{ cells: [{ content: ' ', shade: 'A9812F', borders: {}, padTop: 0, padBottom: 0, padLeft: 0, padRight: 0, size: 2 }] }], { widths: [2.2], border: null }));
    coverLines.push(spacer(6));
    (cover.title || [report.headline]).forEach(function (line) {
      coverLines.push(para(line, { size: 15.5, b: true, color: 'FFFFFF', after: 2, line: 1.2 }));
    });
    coverLines.push(spacer(4));
    coverLines.push(para(cover.deck || report.subhead, { size: 8.6, color: 'C6C1CC', after: 10, line: 1.5 }));
    R.push(table([{ cells: [{ content: coverLines, borders: {}, padTop: 420, padBottom: 300, padLeft: 380, padRight: 380, shade: '13141D' }] }],
      { widths: [W], border: null }));
    /* KPI 스트립 (다크) */
    const ck = (cover.kpis || []).slice(0, 4);
    if (ck.length) {
      R.push(table([{ cells: ck.map(function (k) {
        return {
          content: [
            para(k.value, { size: 14, b: true, color: 'FFFFFF', after: 1 }),
            para(k.label, { size: 6.6, color: 'A9A4B0', after: 2 }),
            para(k.sub, { size: 6.4, color: 'A9812F', after: 0 })
          ],
          shade: '13141D', borders: { top: '3A3742', left: '3A3742', bottom: '3A3742', right: '3A3742' },
          padTop: 140, padBottom: 120, valign: 'top', align: 'left'
        };
      }) }], { widths: [W / 4, W / 4, W / 4, W / 4], border: null }));
    }
    R.push(para('작성 ' + (report.analyst || '박영준') + '   ·   데이터 기준 ' + (cover.dateLine || TODAY) + '   ·   ' + (cover.brand || BRAND),
      { size: 7.4, color: '8B95A3', after: 0, before: 4 }));

    /* ================================================ 2. 한눈 요약(대시보드) */
    const DD = E.deep || report.deep || null;
    if (DD && DD.dash) {
      const d = DD.dash;
      R.push(pageBreak());
      R.push(para('EXECUTIVE DASHBOARD', { size: 7.2, b: true, color: 'A9812F', after: 2, spacing: 26 }));
      R.push(para(c.name + ', 한눈 브리핑', { size: 20, b: true, color: '121721', after: 2 }));
      R.push(para((c.market || '') + ' ' + (c.ticker || c.code || '') + ' · ' + (cover.dateLine || TODAY) + ' · 12-에이전트 검증',
        { size: 7.2, color: '8B95A3', after: 8 }));
      const kp2 = (d.kpis || []).slice(0, 6);
      const kcell = function (k) {
        return {
          content: [para(k.v, { size: 15, b: true, color: '121721', after: 1 }),
            para(k.l, { size: 7, b: true, color: '4C5768', after: 1 }),
            para(k.s || '', { size: 6.6, color: '8B95A3', after: 0 })],
          borders: { top: 'E3E7EC', left: 'E3E7EC', bottom: 'E3E7EC', right: 'E3E7EC' },
          padTop: 120, padBottom: 110, valign: 'top'
        };
      };
      if (kp2.length) {
        R.push(table([{ cells: kp2.slice(0, 3).map(kcell) }, { cells: kp2.slice(3, 6).map(kcell) }],
          { widths: [W / 3, W / 3, W / 3], border: null }));
      }
      R.push(spacer(6));
      const vd = d.verdict || {};
      R.push(table([{ cells: [{
        content: [para('종합 판단', { size: 6.8, b: true, color: 'A9812F', after: 2 }),
          para(vd.thesis || '', { size: 11, b: true, color: '121721', after: 2 }),
          para((vd.rating || '') + '   목표주가 ' + (vd.target || '—'), { size: 7.4, color: '4C5768', after: 0 })],
        shade: 'F5F7F9', borders: { left: 'A9812F', top: 'F5F7F9', bottom: 'F5F7F9', right: 'F5F7F9' },
        padTop: 140, padBottom: 130, padLeft: 200
      }] }], { widths: [W], border: null }));
      R.push(spacer(6));
      R.push(para('한 줄 코멘트', { size: 7, b: true, color: 'A9812F', after: 3, border: 'C8D0DA' }));
      (d.notes || []).slice(0, 4).forEach(function (t) { R.push(bullet(t, { size: 8 })); });
      R.push(spacer(6));
      R.push(para('01 한눈 요약   ·   02 핵심 분석(사업·재무·제품·밸류에이션)   ·   03 디테일 부록(재무제표 3종·선행지표·자본배분)',
        { size: 7, color: '8B95A3', after: 0 }));
    }

    /* ======================================================= 3. 목차 */
    R.push(pageBreak());
    R.push(para('CONTENTS   목차', { size: 11, b: true, color: 'A9812F', after: 4, border: '121721' }));
    const tocRows = (E.contents && E.contents.rows || []).map(function (row, i) {
      const bname = '_Sec' + String(i + 1).padStart(2, '0');
      return {
        cells: [
          { content: para(row.no, { size: 9, b: true, color: 'A9812F', after: 0 }), w: 1.2, borders: { bottom: 'E3E7EC' }, valign: 'top' },
          { content: para(row.tag, { size: 7, b: true, color: '8B95A3', after: 0 }), w: 3.0, borders: { bottom: 'E3E7EC' }, valign: 'top' },
          {
            content: [para(row.title, { size: 11, b: true, color: '121721', after: 1 }), para(row.desc || '', { size: 7.6, color: '4C5768', after: 0 })],
            w: 11.2, borders: { bottom: 'E3E7EC' }, valign: 'top'
          },
          {
            content: '<w:p><w:pPr><w:spacing w:after="0"/><w:jc w:val="right"/></w:pPr><w:fldSimple w:instr=" PAGEREF ' + bname + ' \\h "><w:r><w:rPr><w:b/><w:color w:val="4C5768"/><w:sz w:val="18"/></w:rPr><w:t>' + (row.pageNo || (i + 1)) + '</w:t></w:r></w:fldSimple></w:p>',
            w: 1.6, borders: { bottom: 'E3E7EC' }, valign: 'top'
          }
        ]
      };
    });
    tocRows.push({
      cells: [
        { content: para('—', { size: 9, b: true, color: 'A9812F', after: 0 }), w: 1.2, borders: { bottom: 'E3E7EC' } },
        { content: para('부록', { size: 7, b: true, color: '8B95A3', after: 0 }), w: 3.0, borders: { bottom: 'E3E7EC' } },
        { content: [para('데이터 노트와 출처', { size: 11, b: true, color: '121721', after: 1 }), para('기준·회계·인용 자료·용어', { size: 7.6, color: '4C5768', after: 0 })], w: 11.2, borders: { bottom: 'E3E7EC' } },
        {
          content: '<w:p><w:pPr><w:spacing w:after="0"/><w:jc w:val="right"/></w:pPr><w:fldSimple w:instr=" PAGEREF _Appendix \\h "><w:r><w:rPr><w:b/><w:color w:val="4C5768"/><w:sz w:val="18"/></w:rPr><w:t>' + ((E.contents && E.contents.appendixPage) || tocRows.length + 2) + '</w:t></w:r></w:fldSimple></w:p>',
          w: 1.6, borders: { bottom: 'E3E7EC' }
        }
      ]
    });
    R.push(table(tocRows, { widths: [1.2, 3.0, 11.2, 1.6], border: null }));

    R.push(spacer(8));
    const aboutLines = [para('이 보고서에 대하여', { size: 9, b: true, color: '121721', after: 4 })].concat(
      ((E.contents && E.contents.about) || []).map(function (t) { return bullet(t, { size: 7.2 }); })
    );
    R.push(table([{ cells: [{
      content: aboutLines, shade: 'F5F7F9',
      borders: { left: 'A9812F', top: 'F5F7F9', bottom: 'F5F7F9', right: 'F5F7F9' }, accent: true,
      padTop: 160, padBottom: 160, padLeft: 200
    }] }], { widths: [W], border: null }));

    R.push(spacer(6));
    R.push(table([{ cells: [{
      content: [
        para('한 문장 요약', { size: 7.2, b: true, color: 'A9812F', after: 4 }),
        para((E.contents && E.contents.oneLiner) || '', { size: 10.5, b: true, color: 'FFFFFF', after: 0, line: 1.5 })
      ], shade: '121721', borders: {}, padTop: 180, padBottom: 180, padLeft: 240
    }] }], { widths: [W], border: null }));

    /* ================================================ 3. Executive Summary */
    R.push(pageBreak());
    const ex = E.exec || {};
    R.push(para('EXECUTIVE SUMMARY', { size: 7.2, b: true, color: 'A9812F', after: 4, spacing: 30 }));
    (ex.headline || [report.headline]).forEach(function (line) {
      R.push(para(line, { size: 18, b: true, color: '121721', after: 1, line: 1.24 }));
    });
    R.push(para(ex.lead || report.deck, { size: 9, color: '4C5768', after: 8, line: 1.5 }));
    /* 세 줄 요약 */
    R.push(table([{
      cells: [{
        content: [para('세 줄 요약', { size: 7.2, b: true, color: 'A9812F', after: 5 })].concat(
          (ex.three || []).map(function (t, i) {
            return para(String(i + 1).padStart(2, '0') + '   ' + t, { size: 8.6, b: true, color: '121721', after: 3, line: 1.32 });
          })
        ),
        shade: 'FFFFFF', borders: { left: 'E3E7EC', top: 'FFFFFF', bottom: 'FFFFFF', right: 'FFFFFF' },
        padTop: 60, padBottom: 60, padLeft: 200, valign: 'top'
      }]
    }], { widths: [W], border: null }));
    R.push(spacer(6));
    /* KPI 3×2 */
    const kp = (ex.kpis || []).slice(0, 6);
    const kpiCell = function (k) {
      return {
        content: [
          para(k.value, { size: 15, b: true, color: '121721', after: 2 }),
          para(k.label, { size: 7.4, b: true, color: '4C5768', after: 2 }),
          para(k.sub, { size: 6.8, color: '8B95A3', after: 3 }),
          para(k.src || '', { size: 6, color: 'AEB6C1', after: 0 })
        ],
        shade: 'F5F7F9', borders: { top: '121721', left: 'F5F7F9', right: 'F5F7F9', bottom: 'F5F7F9' },
        padTop: 160, padBottom: 120, valign: 'top'
      };
    };
    if (kp.length) {
      R.push(table([
        { cells: kp.slice(0, 3).map(kpiCell) },
        { cells: kp.slice(3, 6).map(kpiCell) }
      ], { widths: [W / 3, W / 3, W / 3], border: null }));
    }
    R.push(spacer(8));
    /* 세 가지 전환 */
    R.push(para('세 가지 전환', { size: 7.8, b: true, color: 'A9812F', after: 4, border: '121721' }));
    const tr = (ex.transitions || []).slice(0, 3);
    if (tr.length) {
      R.push(table([{
        cells: tr.map(function (t, i) {
          return {
            content: [
              para(t.no, { size: 7.2, b: true, color: 'A9812F', after: 2 }),
              para(t.title, { size: 10, b: true, color: '121721', after: 3, line: 1.3 }),
              para(t.body, { size: 7.4, color: '4C5768', after: 0, line: 1.45 })
            ],
            borders: { left: i ? 'E3E7EC' : 'FFFFFF', top: 'FFFFFF', bottom: 'FFFFFF', right: 'FFFFFF' },
            padLeft: i ? 160 : 0, padRight: 120, valign: 'top'
          };
        })
      }], { widths: [W / 3, W / 3, W / 3], border: null }));
    }
    R.push(spacer(6));
    const q = ex.question || {};
    R.push(table([{ cells: [{
      content: [
        para(q.label || '질문', { size: 7, b: true, color: '7A5A1C', after: 1 }),
        para(q.head || '', { size: 9, b: true, color: '121721', after: 2 }),
        para(q.note || '', { size: 7.2, color: '4C5768', after: 0 })
      ], shade: 'F7EFDF', borders: {}, padTop: 120, padBottom: 120, padLeft: 180
    }] }], { widths: [W], border: null }));

    /* ========================================================= 본문 섹션 */
    function displayTable(tbl, o) {
      o = o || {};
      if (!tbl) return;
      R.push(spacer(3));
      R.push(para(o.title || '표', { size: 8.4, b: true, color: '121721', after: 2, keepNext: true, border: 'C8D0DA' }));
      /* 열 정의와 행 길이가 어긋나도 Word에서 어긋난 표가 나오지 않게 정규화한다 */
      let dataRows = (tbl.rows || []).map(function (row) { return Array.isArray(row) ? row.slice() : [row]; });
      let colNames = (tbl.columns || []).slice();
      /* 값이 전부 빈 열은 내보내지 않는다 */
      const drop = [];
      colNames.forEach(function (_, ci) {
        const allEmpty = dataRows.length > 0 && dataRows.every(function (r) {
          const v = r[ci];
          return v === undefined || String(v).trim() === '' || String(v).trim() === 'null';
        });
        if (allEmpty) drop.push(ci);
      });
      if (drop.length) {
        colNames = colNames.filter(function (_, ci) { return drop.indexOf(ci) < 0; });
        dataRows = dataRows.map(function (r) { return r.filter(function (_, ci) { return drop.indexOf(ci) < 0; }); });
        if (o.widths) o.widths = o.widths.filter(function (_, ci) { return drop.indexOf(ci) < 0; });
      }
      const ncol = Math.max(colNames.length, 1, dataRows.reduce(function (a, r) { return Math.max(a, r.length); }, 0));
      while (colNames.length < ncol) colNames.push('');
      dataRows.forEach(function (r) { while (r.length < ncol) r.push(''); });
      let widths = (o.widths || []).slice(0, ncol);
      if (widths.length < ncol) {
        while (widths.length < ncol) widths.push(2.4);
      }
      const sumW = widths.reduce(function (a, b) { return a + b; }, 0);
      if (sumW > W + 0.05 && sumW > 0) widths = widths.map(function (w) { return (w * W) / sumW; });
      const alignAt = function (i) {
        if (o.align && o.align[i]) return o.align[i];
        return (o.allLeft ? 'left' : (i < (o.leftCols || 1) ? 'left' : 'right'));
      };
      const head = colNames.map(function (col, i) {
        return { content: col, color: '3A4351', b: true, shade: 'FAFBFC', align: alignAt(i), size: 6.8,
          borders: { bottom: 'C8D0DA', top: 'FFFFFF', left: 'FFFFFF', right: 'FFFFFF' } };
      });
      const rows = dataRows.map(function (row, ri) {
        return {
          cells: row.map(function (v, i) {
            const left = alignAt(i) === 'left';
            return {
              content: (String(v === null || v === undefined ? '' : v).trim() === '' ? '미확인' : String(v)), align: left ? 'left' : 'right', size: 7.1,
              b: ri === 0 && o.emphFirst, shade: ri === 0 && o.emphFirst ? 'F5F7F9' : null,
              borders: { bottom: 'E3E7EC', top: 'FFFFFF', left: 'FFFFFF', right: 'FFFFFF' }
            };
          })
        };
      });
      R.push(table([{ cells: head }].concat(rows), { widths: widths, border: null, headerRow: true }));
      if (tbl.note) R.push(caption(tbl.note));
    }

    function calloutBox(title, body) {
      if (!title) return;
      R.push(spacer(5));
      R.push(table([{ cells: [{
        content: [
          para(title, { size: 8.2, b: true, color: 'A9812F', after: 3 }),
          para(body, { size: 8, color: '4C5768', after: 0, line: 1.45 })
        ],
        shade: 'F5F7F9', borders: { left: 'A9812F', top: 'F5F7F9', bottom: 'F5F7F9', right: 'F5F7F9' },
        accent: true, padTop: 140, padBottom: 140, padLeft: 190
      }] }], { widths: [W], border: null }));
    }

    function drawChart(key, title, source, wCm, hCm) {
      if (!charts[key]) return;
      R.push(para('그림 ' + (figNo++) + '. ' + title, { size: 8, b: true, color: '121721', after: 1, before: 6, keepNext: true, border: 'C8D0DA' }));
      R.push(chartDrawing(charts[key], wCm || 16, hCm || 7.4, title));
      if (source) R.push(caption(source));
    }

    (report.sections || []).forEach(function (sec, si) {
      R.push(pageBreak());
      const bname = '_Sec' + String(si + 1).padStart(2, '0');
      R.push(para(sec.no + '   ' + (sec.tag || ''), { size: 7, b: true, color: 'A9812F', after: 3, spacing: 20 }));
      R.push(heading(sec.headline || sec.title, { h1: true, before: 0, after: 6, size: 15.5 }));
      R.push('<w:p><w:pPr><w:spacing w:after="0"/></w:pPr>' + bm(bname) + bmEnd(bname) + '</w:p>');
      if (sec.lead) R.push(para(sec.lead, { size: 9, b: true, color: '1E293B', after: 6, line: 1.45 }));
      (sec.paragraphs || []).forEach(function (p) {
        R.push(para(p, { size: 8.4, color: '334155', after: 5, line: 1.52 }));
      });
      (sec.bullets || []).forEach(function (b) {
        R.push(para(b[0] + '   ', { size: 8.4, b: true, color: '121721', after: 0, before: 3 }));
        R.push(bullet(b[1], { size: 8.2 }));
      });

      (sec.blocks || []).forEach(function (b) {
        if (b.chart === 'annual' && charts.annual) {
          drawChart('annual', report.chart1.title + (report.chart1.unit ? ' (' + report.chart1.unit + ')' : ''), report.chart1.source || '', 16, 8.6);
        } else if (b.chart === 'quarter' && charts.quarter) {
          drawChart('quarter', report.quarterChart.title + (report.quarterChart.unit ? ' (' + report.quarterChart.unit + ')' : ''), report.quarterChart.source || '', 16, 8.2);
        } else if (b.table === 'quarter' && report.quarterTable) {
          const qt = report.quarterTable;
          displayTable({
            columns: qt.columns,
            rows: qt.rows,
            note: qt.note
          }, { title: '분기 손익 (3개월 단독)', emphFirst: true, unit: qt.unit,
               align: ['left'].concat(qt.columns.slice(1).map(function () { return 'right'; })),
               widths: [3.6].concat(new Array(Math.max(1, qt.columns.length - 1)).fill((W - 3.6) / Math.max(1, qt.columns.length - 1))) });
        } else if (b.quarterDetail && (report.quarterDetail || []).length) {
          report.quarterDetail.forEach(function (t) {
            if (!t || !t.columns || !(t.rows || []).length) return;
            displayTable({
              columns: t.columns, rows: t.rows, note: t.note
            }, { title: t.title, emphFirst: true, unit: (report.quarterTable && report.quarterTable.unit) || '',
                 align: ['left'].concat(t.columns.slice(1).map(function () { return 'right'; })),
                 widths: [3.8].concat(new Array(Math.max(1, t.columns.length - 1)).fill((W - 3.8) / Math.max(1, t.columns.length - 1))) });
          });
        } else if (b.chart === 'segments' && charts.segments) {
          drawChart('segments', (report.segments.title || '사업부문별 매출 비중') + (report.segments.unit ? ' (' + report.segments.unit + ')' : ''), report.segments.source || report.segments.note || '', 16, 7.2);
        } else if (b.chart === 'peers' && charts.peers) {
          drawChart('peers', report.peers.title, report.peers.source || '', 16, 7.4);
        } else if (b.chart === 'region' && charts.region) {
          drawChart('region', report.region.title, report.region.source || '', 15.5, 6.4);
        } else if (b.chart === 'cash' && charts.cash) {
          drawChart('cash', report.cashflow.title, report.cashflow.source || '', 16, 7.4);
        } else if (b.chart === 'price' && charts.price) {
          drawChart('price', report.priceMap.title, report.priceMap.source || '', 16, 7.6);
        } else if (b.scatter && charts.scatter) {
          drawChart('scatter', report.scatter.title, report.scatter.source || '', 16, 8.2);
        } else if (b.market && report.marketTable) {
          displayTable({
            columns: report.marketTable.columns, rows: report.marketTable.rows, note: report.marketTable.note
          }, { title: '시장 규모 추정', align: ['left', 'right', 'right', 'right', 'right', 'left'], widths: [3.0, 2.8, 1.8, 3.2, 1.8, 4.4] });
          if (charts.market) drawChart('market', report.market.title, report.market.source || '', 16, 7.2);
        } else if (b.segmentTrend && report.segmentTrend) {
          displayTable(report.segmentTrend, { title: '사업부문별 매출 추이', align: ['left', 'right', 'right', 'right', 'right'], widths: [4.6, 3.1, 3.1, 3.1, 3.1] });
        } else if (b.cost && report.costTable) {
          displayTable(report.costTable, { title: '원가 · 판관비 구조', align: ['left', 'right', 'right', 'right', 'left'], widths: [3.0, 2.4, 2.4, 2.4, 6.8] });
        } else if (b.balance && report.balanceTable) {
          displayTable(report.balanceTable, { title: '재무상태표 요약', widths: [4.6, 4.1, 4.1, 4.2] });
        } else if (b.kpis && report.kpiStrip) {
          R.push(para('재무 KPI', { size: 8.4, b: true, color: '121721', after: 2, border: 'C8D0DA' }));
          R.push(table([{
            cells: report.kpiStrip.map(function (k) {
              return {
                content: [para(k.label, { size: 6.8, b: true, color: '8B95A3', after: 2 }),
                  para(k.value, { size: 13, b: true, color: '121721', after: 1 }),
                  para(k.sub || '', { size: 6.4, color: '4C5768', after: 0 })],
                shade: 'F5F7F9', borders: { top: '121721', left: 'F5F7F9', bottom: 'F5F7F9', right: 'F5F7F9' },
                padTop: 120, padBottom: 100, valign: 'top'
              };
            })
          }], { widths: [W / 4, W / 4, W / 4, W / 4], border: null }));
        } else if (b.returnTable && report.returnTable) {
          displayTable(report.returnTable, { title: '주주환원', widths: [4.6, 4.1, 4.1, 4.2] });
        } else if (b.consensus && report.consensus) {
          displayTable({ columns: report.consensus.columns, rows: report.consensus.rows, note: report.consensus.note },
            { title: '추정 범위 (자체 시나리오)', align: ['left', 'left', 'right', 'right', 'right'], widths: [2.0, 6.4, 2.9, 2.9, 2.8] });
        } else if (b.brand && report.brandTable) {
          displayTable(report.brandTable, { title: '브랜드 · 카테고리 포트폴리오', align: ['left', 'left', 'left', 'right', 'right'], widths: [3.4, 3.4, 5.6, 2.0, 2.6] });
        } else if (b.lineage && report.lineage) {
          R.push(spacer(4));
          R.push(para(report.lineage.title, { size: 8.2, b: true, color: '121721', after: 3, keepNext: true, border: 'C8D0DA' }));
          const steps = report.lineage.steps || [];
          R.push(table([{
            cells: steps.map(function (st) {
              return {
                content: [
                  para(st[0] + '   ' + st[1], { size: 6.4, b: true, color: 'A9812F', after: 2 }),
                  para(st[2], { size: 8.4, b: true, color: '121721', after: 2 }),
                  para(st[3], { size: 6.6, color: '4C5768', after: 0 })
                ],
                borders: { top: '121721', left: 'F5F7F9', bottom: 'F5F7F9', right: 'F5F7F9' },
                padTop: 90, padBottom: 90, padLeft: 100, valign: 'top'
              };
            })
          }], { widths: new Array(Math.max(1, steps.length)).fill(W / Math.max(1, steps.length)), border: null }));
        } else if (b.group === 1 && sec.groups && sec.groups[1]) {
          const g = sec.groups[1];
          R.push(spacer(6));
          R.push(para((g.kicker ? g.kicker + '   ' : '') + (g.title || ''), { size: 12, b: true, color: '121721', after: 4, border: '121721' }));
          if (g.lead) R.push(para(g.lead, { size: 8.6, b: true, color: '1E293B', after: 4 }));
          (g.paragraphs || []).forEach(function (pp) { R.push(para(pp, { size: 8.6, color: '334155', after: 5, line: 1.46 })); });
        } else if (b.orders && report.orderTable) {
          const ot = report.orderTable;
          if ((ot.rows || []).length) {
            displayTable({ columns: ot.columns, rows: ot.rows, note: ot.note },
              { title: '수주 · 공급계약 실측', allLeft: true, widths: [2.2, 2.3, 7.4, 3.6] });
            const links = (ot.links || []).filter(function (l) { return l && l.u; });
            if (links.length) {
              R.push(para('원문 링크', { size: 6.6, b: true, color: '8B95A3', before: 4, after: 1 }));
              links.slice(0, 5).forEach(function (l, i) {
                R.push(para((i + 1) + ') ' + (l.t || '') + ' — ' + l.u, { size: 6.2, color: '1D4ED8', after: 1, line: 1.25 }));
              });
            }
          } else {
            calloutBox('확인된 개별 수주·공급계약 없음', ot.note || '공시·보도된 수주 내역이 확인되지 않았습니다.');
            const ct = ot.contracts || [];
            if (ct.length) R.push(para('계약·협력 보도(수주 아님) ' + ct.length + '건: ' + ct.slice(0, 3).map(function (c) { return c.t || ''; }).join(' · '), { size: 6.6, color: '4C5768', after: 3 }));
          }
        } else if (b.table === 'sectorKpi' && report.sectorKpiTable) {
          displayTable(report.sectorKpiTable, { title: '섹터 모니터링 지표', allLeft: true, widths: [4.2, 5.2, 6.2] });
        } else if (b.pull2 && sec.pull2) {
          calloutBox(sec.pull2.title, sec.pull2.body);
        } else if (b.watchlist && report.watchlist) {
          displayTable({ columns: report.watchlist.columns, rows: report.watchlist.rows, note: report.watchlist.note },
            { title: '다음 분기 체크리스트', allLeft: true, widths: [2.8, 5.2, 5.4, 3.6] });
        } else if (b.table === 'key' && report.keyTable) {
          const kt = report.keyTable;
          displayTable({
            columns: ['구분'].concat(kt.columns),
            rows: kt.rows.map(function (row) {
              return [row.label].concat(row.values.map(function (v) { return typeof v === 'number' ? fmtUnit(v) : String(v); }));
            }),
            note: kt.note
          }, { title: '손익 요약', emphFirst: true, align: ['left'].concat(kt.columns.map(function () { return 'right'; })), widths: [4.2].concat(new Array(kt.columns.length).fill((W - 4.2) / kt.columns.length)) });
        } else if (b.table === 'product' && report.productTable) {
          displayTable(report.productTable, { title: '제품·사업 포트폴리오', leftCols: 2, widths: [2.6, 4.2, 2.4, 2.6, 2.8, 2.4] });
        } else if (b.table === 'peers' && report.peerTable) {
          displayTable({
            columns: report.peerTable.columns, rows: report.peerTable.rows, note: report.peerTable.note
          }, { title: '동종업계 비교', emphFirst: true, align: ['left', 'right', 'right', 'right', 'right', 'left'], widths: [2.8, 3.0, 2.2, 2.0, 2.2, 4.8] });
        } else if (b.table === 'region' && report.regionTable) {
          displayTable(report.regionTable, { title: '지역별 매출 구성', widths: [3.8, 2.4, 4.2, 2.4, 4.2] });
        } else if (b.region && report.regionTable) {
          displayTable(report.regionTable, { title: '지역별 매출 구성', widths: [3.8, 2.4, 4.2, 2.4, 4.2] });
          if (charts.region) drawChart('region', report.region.title || '지역별 매출 비중', report.region.source || report.region.note || '', 15.5, 6.2);
        } else if (b.table === 'growth') {
          const gt = report.growthTable || { columns: ['성장 동력', '근거', '시점', '기여도'], rows: (report.growthDrivers || []).map(function (g) { return [g[0], g[1], g[2], g[3]]; }), note: '자료: 사업보고서·실적발표, 내장 추정.' };
          displayTable(gt, { title: '성장 동력', leftCols: 2, widths: [3.4, 7.2, 2.8, 3.6] });
        } else if (b.table === 'matrix' && report.matrix) {
          displayTable(report.matrix, { title: '경쟁력 매트릭스', allLeft: true, widths: [4.2, 2.5, 2.5, 2.5, 3.0, 2.3] });
        } else if (b.table === 'material' && report.materialTable) {
          displayTable(report.materialTable, { title: '첨부 자료 요약', leftCols: 2 });
        } else if (b.valuation && report.valuation) {
          const v = report.valuation;
          R.push(spacer(4));
          R.push(para(v.title, { size: 8.6, b: true, color: '121721', after: 1, before: 3, keepNext: true, border: 'C8D0DA' }));
          R.push(para(v.method, { size: 7.6, b: true, color: '7A5A1C', after: 3 }));
          const vRows = v.rows.map(function (row) {
            return {
              cells: [
                { content: row[0], align: 'left', size: 7.4, borders: { bottom: 'E3E7EC', top: 'FFFFFF', left: 'FFFFFF', right: 'FFFFFF' } },
                { content: row[1], align: 'right', size: 7.4, b: true, borders: { bottom: 'E3E7EC', top: 'FFFFFF', left: 'FFFFFF', right: 'FFFFFF' } }
              ]
            };
          });
          R.push(table(vRows, { widths: [8.4, 8.6], border: null }));
          if (v.note) R.push(caption(v.note));
        } else if (b.flow && report.flowTable) {
          displayTable(report.flowTable, { title: '수급 · 주주구조 · 거버넌스', leftCols: 3, widths: [4.4, 8.2, 4.4] });
        } else if (b.chain && sec.chain) {
          R.push(spacer(4));
          R.push(para(sec.chain.title, { size: 8.4, b: true, color: '121721', after: 3, keepNext: true, border: '121721' }));
          const cards = sec.chain.steps.map(function (s) {
            return {
              cells: [{
                content: [
                  para(s.no + '   ' + (s.tag || ''), { size: 7, b: true, color: 'A9812F', after: 2 }),
                  para(s.title, { size: 9.2, b: true, color: '121721', after: 2 }),
                  para(s.body, { size: 7, color: '4C5768', after: 3, line: 1.4 }),
                  para((s.foot || []).join('   ·   '), { size: 6.8, b: true, color: '121721', after: 0 })
                ], shade: 'F5F7F9', borders: {}, padTop: 120, padBottom: 120, padLeft: 140, valign: 'top'
              }]
            };
          });
          const rowCells = [];
          cards.forEach(function (cd, i) {
            rowCells.push(cd);
            if (i < cards.length - 1) {
              rowCells.push({ cells: [{ content: '→', align: 'center', color: 'A9812F', size: 10, borders: {} }], widths: [0.0] });
            }
          });
          R.push(table([{ cells: cards }], { widths: [W / 3, W / 3, W / 3], border: null }));
        } else if (b.scenarios && sec.scenarios) {
          R.push(spacer(4));
          R.push(para('시나리오', { size: 8.2, b: true, color: '121721', after: 3, border: 'C8D0DA' }));
          R.push(table([{
            cells: sec.scenarios.map(function (s) {
              return {
                content: [
                  para(s.tag, { size: 7, b: true, color: 'A9812F', after: 2 }),
                  para(s.value, { size: 13, b: true, color: '121721', after: 1 }),
                  para(s.label, { size: 7.2, color: '4C5768', after: 2 }),
                  para(s.note, { size: 6.4, color: '8B95A3', after: 0 })
                ],
                shade: s.tone === 'base' ? 'F7EFDF' : 'F5F7F9', borders: {}, padTop: 120, padBottom: 100, padLeft: 140, valign: 'top'
              };
            })
          }], { widths: [W / 3, W / 3, W / 3], border: null }));
        } else if (b.riskMatrix && sec.riskMatrix) {
          displayTable(sec.riskMatrix, { title: '리스크 매트릭스', allLeft: true, widths: [3.0, 8.6, 5.4] });
        } else if (b.pull && sec.pull) {
          calloutBox(sec.pull.title, sec.pull.body);
        } else if (b.intel) {
          const items = (report.intel && report.intel.items) || [];
          if (report.intel && report.intel.analysis) {
            const an = report.intel.analysis;
            const ct = an.ct || {};
            const dist = ['실적', '수주', '신제품', 'M&A', '규제·리스크', '밸류에이션·수급', '산업·정책', '기타']
              .filter(function (c) { return ct[c]; }).map(function (c) { return c + ' ' + ct[c]; }).join(' · ');
            R.push(para('이슈 분포   ' + dist + (an.latest ? '   ·   최근 ' + an.latest : ''), { size: 7.2, b: true, color: '1E293B', after: 3, before: 2 }));
          }
          items.forEach(function (it) {
            const head = '[' + (it.type || '자료') + (it.cat ? ' · ' + it.cat : '') + ']  ' + (it.source || '') + '  ·  ' + (it.date || '') + (it.real ? '  ·  실측' : '');
            R.push(para(head, { size: 7, b: true, color: 'A9812F', after: 1, before: 5 }));
            R.push(para(it.title, { size: 8.6, b: true, color: '121721', after: 1, line: 1.3 }));
            if (it.summary) R.push(para(it.summary, { size: 8, color: '334155', after: 1, line: 1.4 }));
            if (it.implication) R.push(para('시사점  ' + it.implication, { size: 7.8, color: '7A5A1C', after: 1, line: 1.35 }));
            if (it.url) R.push(para('원문  ' + it.url, { size: 6.6, color: '1D4ED8', after: 2 }));
          });
          const cat = (report.intel && report.intel.catalysts) || [];
          const rk = (report.intel && report.intel.riskItems) || [];
          if (cat.length) {
            R.push(para('촉매 후보 (수집 보도 기준)', { size: 7.6, b: true, color: '121721', after: 1, before: 6, border: 'C8D0DA' }));
            cat.forEach(function (it) {
              R.push(para('· ' + it.title + '   (' + (it.source || '') + ' · ' + (it.date || '') + ')', { size: 7.2, color: '334155', after: 1 }));
            });
          }
          if (rk.length) {
            R.push(para('리스크 후보 (리스크 섹션에 반영)', { size: 7.6, b: true, color: '121721', after: 1, before: 4 }));
            rk.forEach(function (it) {
              R.push(para('· ' + it.title + '   (' + (it.source || '') + ' · ' + (it.date || '') + ')', { size: 7.2, color: '334155', after: 1 }));
            });
          }
        } else if (b.risks && (report.risks || []).length) {
          R.push(para('주요 리스크', { size: 8.6, b: true, color: '121721', after: 2, border: 'C8D0DA' }));
          report.risks.forEach(function (rk) {
            R.push(para('R  ' + rk.title, { size: 8.2, b: true, color: '121721', after: 0, before: 2 }));
            R.push(para(rk.body, { size: 7.8, color: '4C5768', after: 3 }));
          });
        }
      });

      /* 사용자 그림 (인라인 이미지 + 편집 가능한 캡션) */
      (report.figures || []).forEach(function (f, idx) {
        if ((f.sectionKey || 'company') !== sec.key) return;
        const img = images['fig' + idx];
        if (!img) return;
        const wCm = (f.width || 100) >= 100 ? 15.5 : (f.width === 75 ? 12 : 8.5);
        R.push(image(img.rid, wCm, wCm * img.ratio, 'figure-' + (idx + 1)));
        R.push(para('그림 ' + (figNo++) + '. ' + (f.caption || ''), { size: 7, color: '8B95A3', after: 6 }));
      });
    });

    /* ============================================== 부록 A · 재무제표 3종 */
    if (DD && DD.fs) {
      const F = DD.fs;
      R.push(pageBreak());
      R.push(para('부록 A   FINANCIAL STATEMENTS', { size: 7.2, b: true, color: 'A9812F', after: 3, spacing: 20 }));
      R.push(heading('재무제표 3종 — ' + (F.periods || []).length + '개년 + 최근 분기', { h1: true, before: 0, after: 3, size: 15 }));
      R.push(para('단위 ' + F.unit + ' · ' + (String(c.currency) === 'USD' ? 'SEC XBRL(10-K·10-Q)' : 'K-IFRS 연결(네이버금융 재무분석·주요재무정보)') +
        ' · 2경로 대조 ' + ((F.chk && F.chk[1]) || 0) + '/' + ((F.chk && F.chk[0]) || 0),
        { size: 7.2, color: '8B95A3', after: 8 }));
      const cols = ['항목'].concat(F.periods || []).concat([F.qlabel || '최근 분기']);
      [F.is, F.bs, F.cf].forEach(function (t) {
        if (!t || !(t.rows || []).length) return;
        const keep = cols.map(function (_, ci) {
          return ci === 0 || t.rows.some(function (r) { return r[ci] !== undefined && r[ci] !== '—'; });
        });
        const head = { cells: cols.map(function (v, ci) {
          return keep[ci] ? { content: v, b: true, size: 7, align: ci ? 'right' : 'left', shade: 'F5F7F9', borders: { bottom: 'C8D0DA' } } : null;
        }).filter(Boolean) };
        const body = t.rows.map(function (r) {
          return { cells: r.map(function (cell, ci) {
            return keep[ci] ? { content: cell, size: 7.2, align: ci ? 'right' : 'left', b: ci === 0, borders: { bottom: 'EDF1F6' } } : null;
          }).filter(Boolean) };
        });
        R.push(para(t.title, { size: 8.4, b: true, color: '121721', after: 2, keepNext: true }));
        const nKeep = keep.filter(Boolean).length;
        const firstW = 4.2;
        const restW = (17 - firstW) / Math.max(1, nKeep - 1);
        const widths = [firstW].concat(Array.apply(null, { length: nKeep - 1 }).map(function () { return restW; }));
        R.push(table([head].concat(body), { widths: widths }));
      });
      R.push(para('빈 칸(—)은 소스에 값이 없는 항목입니다. 표시된 값은 두 경로로 대조해 일치한 것만 남겼습니다.', { size: 6.8, color: '8B95A3', after: 0 }));
    }

    /* ================================ 부록 B · 선행지표 · 자본배분 · 지배구조 */
    if (DD && (DD.detail || []).length) {
      R.push(pageBreak());
      R.push(para('부록 B   FUNDAMENTALS & GOVERNANCE', { size: 7.2, b: true, color: 'A9812F', after: 3, spacing: 20 }));
      R.push(heading('선행지표 · 자본배분 · 지배구조 · 촉매 · 고객', { h1: true, before: 0, after: 3, size: 15 }));
      R.push(para('확인되지 않은 항목은 숫자를 만들지 않고 사유를 남겼습니다.', { size: 7.2, color: '8B95A3', after: 6 }));
      DD.detail.forEach(function (t) {
        R.push(para(t.title + (t.src ? '   · ' + t.src : ''), { size: 8.4, b: true, color: '121721', after: 2, keepNext: true, border: 'C8D0DA' }));
        R.push(table((t.rows || []).map(function (r) {
          return { cells: [
            { content: r[0], w: 5.0, size: 7.4, align: 'left', borders: { bottom: 'EDF1F6' } },
            { content: r[1], w: 12.0, size: 7.4, align: 'right', b: true, borders: { bottom: 'EDF1F6' } }
          ] };
        }), { widths: [5.0, 12.0], border: null }));
        if (t.note) R.push(para(t.note, { size: 6.4, color: '8B95A3', after: 6 }));
        else R.push(spacer(4));
      });
    }

    /* ============================================================ 부록 */
    R.push(pageBreak());
    const A = E.appendix || {};
    R.push(para('부록', { size: 7, b: true, color: 'A9812F', after: 3, spacing: 20 }));
    R.push(heading('데이터 노트와 출처', { h1: true, before: 0, after: 6, size: 15 }));
    R.push('<w:p><w:pPr><w:spacing w:after="0"/></w:pPr>' + bm('_Appendix') + bmEnd('_Appendix') + '</w:p>');

    R.push(para('1. 기준과 회계', { size: 9, b: true, color: '121721', after: 2, keepNext: true, border: '121721' }));
    (A.standards || []).forEach(function (row) {
      R.push(table([{
        cells: [
          { content: row[0], w: 3.0, b: true, align: 'left', size: 7.4, borders: { bottom: 'E3E7EC', top: 'FFFFFF', left: 'FFFFFF', right: 'FFFFFF' } },
          { content: row[1], w: 14.0, align: 'left', size: 7.2, borders: { bottom: 'E3E7EC', top: 'FFFFFF', left: 'FFFFFF', right: 'FFFFFF' } }
        ]
      }], { widths: [3.0, 14.0], border: null }));
    });

    R.push(spacer(6));
    R.push(para('2. 인용 자료', { size: 9, b: true, color: '121721', after: 2, border: '121721' }));
    const sources = A.sources || [[], []];
    const maxRows = Math.max(sources[0] ? sources[0].length : 0, sources[1] ? sources[1].length : 0);
    const srcRows = [];
    for (let i = 0; i < maxRows; i++) {
      srcRows.push({
        cells: [
          { content: sources[0] && sources[0][i] ? '· ' + sources[0][i] : '', w: 8.5, align: 'left', size: 6.8, borders: { bottom: 'FFFFFF', top: 'FFFFFF', left: 'FFFFFF', right: 'FFFFFF' } },
          { content: sources[1] && sources[1][i] ? '· ' + sources[1][i] : '', w: 8.5, align: 'left', size: 6.8, borders: { bottom: 'FFFFFF', top: 'FFFFFF', left: 'FFFFFF', right: 'FFFFFF' } }
        ]
      });
    }
    R.push(table(srcRows, { widths: [8.5, 8.5], border: null }));

    R.push(spacer(6));
    R.push(para('3. 주요 지표 요약', { size: 9, b: true, color: '121721', after: 2, border: '121721' }));
    const ms = A.metricSummary || { columns: [], rows: [] };
    displayTable({ columns: ms.columns, rows: ms.rows, note: ms.note }, {
      title: '', widths: [4.0].concat(new Array(Math.max(0, (ms.columns || []).length - 1)).fill((W - 4.0) / Math.max(1, (ms.columns || []).length - 1)))
    });

    R.push(spacer(6));
    R.push(para('4. 용어', { size: 9, b: true, color: '121721', after: 2, border: '121721' }));
    const gl = A.glossary || [];
    const glRows = [];
    for (let i = 0; i < gl.length; i += 2) {
      const a = gl[i], b2 = gl[i + 1];
      glRows.push({
        cells: [
          { content: a ? [para(a[0], { size: 7.2, b: true, color: '121721', after: 0 }), para(a[1], { size: 6.8, color: '4C5768', after: 0 })] : '', w: 8.5, align: 'left', borders: { bottom: 'E3E7EC', top: 'FFFFFF', left: 'FFFFFF', right: 'FFFFFF' }, valign: 'top' },
          { content: b2 ? [para(b2[0], { size: 7.2, b: true, color: '121721', after: 0 }), para(b2[1], { size: 6.8, color: '4C5768', after: 0 })] : '', w: 8.5, align: 'left', borders: { bottom: 'E3E7EC', top: 'FFFFFF', left: 'FFFFFF', right: 'FFFFFF' }, valign: 'top' }
        ]
      });
    }
    R.push(table(glRows, { widths: [8.5, 8.5], border: null }));

    R.push(spacer(6));
    R.push(table([{ cells: [{
      content: [
        para('면책', { size: 7, b: true, color: '8B95A3', after: 2 }),
        para(A.disclaimer || '', { size: 6.6, color: '8B95A3', after: 0, line: 1.4 })
      ], shade: 'F5F7F9', borders: {}, padTop: 100, padBottom: 100, padLeft: 160
    }] }], { widths: [W], border: null }));

    /* 검증 에이전트 결과 */
    const vr = report.verify || { checks: [], pass: 0, warn: 0, tables: 0 };
    R.push(spacer(6));
    R.push(para('5. 데이터 검증 결과', { size: 9, b: true, color: '121721', after: 2, border: 'C8D0DA' }));
    R.push(para('검증 에이전트 · 표 ' + (vr.tables || 0) + '개 · 통과 ' + (vr.pass || 0) + ' · 경고 ' + (vr.warn || 0), { size: 7.4, b: true, color: '334155', after: 3 }));
    (vr.checks || []).forEach(function (c) {
      R.push(para((c.ok ? '✓ ' : '! ') + c.name + (c.detail ? ' · ' + c.detail : ''), { size: 6.8, color: c.ok ? '4C5768' : '9A3412', after: 1 }));
    });

    R.push(spacer(4));
    R.push(para('© 2026 ' + BRAND + '. 본 자료는 참고용이며 투자 권유가 아닙니다.', { size: 6.4, color: 'AEB6C1', after: 0 }));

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
      '<w:sz w:val="18"/><w:szCs w:val="18"/><w:lang w:val="ko-KR" w:eastAsia="ko-KR"/>' +
      '</w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="60" w:line="252" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>' +
      '<w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="0"/></w:pPr>' +
      '<w:rPr><w:b/><w:color w:val="121721"/><w:sz w:val="34"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>' +
      '<w:pPr><w:keepNext/><w:spacing w:before="180" w:after="60"/><w:outlineLvl w:val="1"/></w:pPr>' +
      '<w:rPr><w:b/><w:color w:val="121721"/><w:sz w:val="22"/></w:rPr></w:style>' +
      '<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:tblPr><w:tblBorders>' +
      ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (s) { return '<w:' + s + ' w:val="single" w:sz="4" w:space="0" w:color="D8DEE9"/>'; }).join('') +
      '</w:tblBorders></w:tblPr></w:style>' +
      '</w:styles>';
  }

  function buildSettings() {
    /* Word에서 목차(PAGEREF)·페이지 필드를 열 때 새로고침하도록 updateFields를 켠다 */
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      '<w:zoom w:percent="100"/>' +
      '<w:defaultTabStop w:val="720"/>' +
      '<w:characterSpacingControl w:val="doNotCompress"/>' +
      '<w:updateFields w:val="true"/>' +
      '<w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat>' +
      '</w:settings>';
  }

  function buildFooter(report) {
    const H = (global.SRS && global.SRS.helpers) || {};
    const ccy = (report.company && report.company.currency) || 'KRW';
    const price = H.price ? H.price(report.company.target, ccy) : String(report.company.target);
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<w:p><w:pPr><w:pBdr><w:top w:val="single" w:sz="4" w:space="4" w:color="E3E7EC"/></w:pBdr><w:jc w:val="center"/></w:pPr>' +
      run(BRAND + '  ·  ' + report.company.name + ' (' + (report.company.ticker || report.company.code) + ')  ·  ' +
        report.company.rating + ' / 목표주가 ' + price + '  ·  ', { size: 7, color: '8B95A3' }) +
      '<w:r><w:rPr><w:color w:val="8B95A3"/><w:sz w:val="14"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r>' +
      '<w:r><w:rPr><w:color w:val="8B95A3"/><w:sz w:val="14"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>' +
      '<w:r><w:rPr><w:color w:val="8B95A3"/><w:sz w:val="14"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r>' +
      '</w:p></w:ftr>';
  }

  /* ------------------------------------------------------------- package */
  D.buildBlob = function (report, images, opts) {
    images = images || {};
    opts = opts || {};
    const H = (global.SRS && global.SRS.helpers) || {};
    const chartKeys = Object.keys(CHART_FOR).filter(function (k) { return chartAvailable(k, report); });
    const charts = {};
    chartKeys.forEach(function (k, i) { charts[k] = 'rIdChart' + (i + 1); });

    const docXml = buildDocument(report, images, { charts: charts, dateLabel: opts.dateLabel });
    const files = [];

    const overrides = [
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>',
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>',
      '<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>',
      '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>',
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>',
      '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>'
    ];
    Object.keys(charts).forEach(function (k, i) {
      overrides.push('<Override PartName="/word/charts/chart' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>');
    });

    files.push({
      name: '[Content_Types].xml',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Default Extension="png" ContentType="image/png"/>' +
        '<Default Extension="jpg" ContentType="image/jpeg"/>' +
        '<Default Extension="jpeg" ContentType="image/jpeg"/>' +
        '<Default Extension="xlsx" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"/>' +
        overrides.join('') +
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
      '<Relationship Id="rIdSettings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>',
      '<Relationship Id="rIdFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>'
    ];
    const chartFiles = [];
    const chartRelFiles = [];
    const embedFiles = [];
    chartKeys.forEach(function (key, i) {
      const idx = i + 1;
      rels.push('<Relationship Id="' + charts[key] + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="charts/chart' + idx + '.xml"/>');
      const pack = CHART_FOR[key](report);
      chartFiles.push({ name: 'word/charts/chart' + idx + '.xml', data: pack.xml });
      chartRelFiles.push({
        name: 'word/charts/_rels/chart' + idx + '.xml.rels',
        data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/package" Target="../embeddings/Microsoft_Excel_Worksheet' + idx + '.xlsx"/>' +
          '</Relationships>'
      });
      embedFiles.push({ name: 'word/embeddings/Microsoft_Excel_Worksheet' + idx + '.xlsx', data: workbookBytes(pack.rows) });
    });
    Object.keys(images).forEach(function (key) {
      rels.push('<Relationship Id="' + images[key].rid + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/' + images[key].file + '"/>');
    });
    files.push({
      name: 'word/_rels/document.xml.rels',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rels.join('') + '</Relationships>'
    });

    files.push({ name: 'word/document.xml', data: normalizeOrder(docXml) });
    files.push({ name: 'word/styles.xml', data: normalizeOrder(buildStyles()) });
    files.push({ name: 'word/settings.xml', data: normalizeOrder(buildSettings()) });
    files.push({ name: 'word/footer1.xml', data: normalizeOrder(buildFooter(report)) });
    chartFiles.forEach(function (f) { files.push(f); });
    chartRelFiles.forEach(function (f) { files.push(f); });
    embedFiles.forEach(function (f) { files.push(f); });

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
        '<dc:creator>' + esc(BRAND) + '</dc:creator>' +
        '<cp:lastModifiedBy>' + esc(BRAND) + '</cp:lastModifiedBy>' +
        '<dcterms:created xsi:type="dcterms:W3CDTF">' + iso + '</dcterms:created>' +
        '<dcterms:modified xsi:type="dcterms:W3CDTF">' + iso + '</dcterms:modified>' +
        '<cp:keywords>equity research, ' + esc(report.company.name) + ', ' + esc(report.company.ticker || report.company.code) + '</cp:keywords>' +
        '</cp:coreProperties>'
    });
    files.push({
      name: 'docProps/app.xml',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">' +
        '<Application>' + esc(BRAND + ' EQUITY RESEARCH STUDIO') + '</Application>' +
        '<Company>' + esc(BRAND) + '</Company></Properties>'
    });

    const check = selfCheck(files);
    if (!check.ok) throw new Error('DOCX 규격 자기검사 실패(' + check.issues.length + '건): ' + check.issues.slice(0, 3).join(' / '));
    const bytes = zip(files);
    return new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  };

  /* ---------------------------------------------------------------------------
     내보내기 전 규격 자기검사 — 통과하지 못하면 파일을 만들지 않는다(부분 손상 파일 방지).
     --------------------------------------------------------------------------- */
  const CTRL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/;

  function selfCheck(files) {
    const issues = [];
    const xmlParts = {};
    files.forEach(function (f) {
      if (typeof f.data !== 'string') return;
      if (/\.(xml|rels)$/.test(f.name)) {
        const doc = new DOMParser().parseFromString(f.data, 'application/xml');
        if (doc.getElementsByTagName('parsererror').length) { issues.push(f.name + ' XML 파싱 실패'); return; }
        xmlParts[f.name] = doc;
        const texts = doc.getElementsByTagName('w:t');
        for (let i = 0; i < texts.length; i++) {
          if (CTRL_CHARS.test(texts[i].textContent || '')) { issues.push(f.name + ' 제어문자'); break; }
        }
        Object.keys(W_ORDER).forEach(function (tag) {
          const els = doc.getElementsByTagName('w:' + tag);
          for (let i = 0; i < els.length; i++) {
            const seq = W_ORDER[tag];
            let last = -1;
            for (let k = 0; k < els[i].childNodes.length; k++) {
              const n = els[i].childNodes[k];
              if (n.nodeType !== 1) continue;
              const idx = seq.indexOf(n.localName);
              const v = idx < 0 ? 999 : idx;
              if (v < last) { issues.push(f.name + ' ' + tag + ' 순서 위반'); k = els[i].childNodes.length; break; }
              last = v;
            }
          }
        });
      }
    });
    const doc = xmlParts['word/document.xml'];
    if (doc) {
      const ids = Array.prototype.map.call(doc.getElementsByTagName('wp:docPr'), function (e) { return e.getAttribute('id'); });
      const seen = {};
      ids.forEach(function (id) { if (seen[id]) issues.push('docPr id 중복 ' + id); seen[id] = 1; });
      /* 중첩 표의 행까지 세지 않도록 직계 자식만 본다 */
      const kids = function (el, name) {
        const out = [];
        for (let i = 0; i < el.childNodes.length; i++) {
          const n = el.childNodes[i];
          if (n.nodeType === 1 && n.localName === name) out.push(n);
        }
        return out;
      };
      const tbls = doc.getElementsByTagName('w:tbl');
      for (let i = 0; i < tbls.length; i++) {
        const gridEl = kids(tbls[i], 'tblGrid')[0];
        const grid = gridEl ? kids(gridEl, 'gridCol').length : 0;
        const rows = kids(tbls[i], 'tr');
        for (let r = 0; r < rows.length; r++) {
          let span = 0;
          const tcs = kids(rows[r], 'tc');
          for (let c = 0; c < tcs.length; c++) {
            const pr = kids(tcs[c], 'tcPr')[0];
            const gs = pr ? kids(pr, 'gridSpan')[0] : null;
            span += gs ? parseInt(gs.getAttribute('w:val'), 10) || 1 : 1;
          }
          if (span !== grid) { issues.push('표 격자 불일치 tbl' + i + ' r' + r + ' ' + span + '/' + grid); break; }
        }
      }
      const relsDoc = xmlParts['word/_rels/document.xml.rels'];
      if (relsDoc) {
        const relIds = {};
        const rels = relsDoc.getElementsByTagName('Relationship');
        for (let i = 0; i < rels.length; i++) relIds[rels[i].getAttribute('Id')] = 1;
        const all = doc.getElementsByTagName('*');
        for (let i = 0; i < all.length; i++) {
          const el = all[i];
          for (let k = 0; k < el.attributes.length; k++) {
            const a = el.attributes[k];
            if (/}id$|embed$|link$/.test(a.name) && a.name.indexOf(':') > 0 && !relIds[a.value]) {
              issues.push('관계 미해결 ' + a.value);
            }
          }
        }
      }
    }
    return { ok: issues.length === 0, issues: issues };
  }

  /* canvas → PNG bytes */
  D.canvasToPng = function (canvas) {
    const dataUrl = canvas.toDataURL('image/png');
    const b64 = dataUrl.split(',')[1];
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { bytes: bytes, dataUrl: dataUrl, width: canvas.width, height: canvas.height, ratio: canvas.height / canvas.width };
  };

  /* 파일 저장: 블롭 URL은 다운로드가 끝날 때까지 살려 둔다.
     (모바일·느린 기기에서 1.5초 뒤 revoke로 다운로드가 중단되는 문제를 막는다) */
  /* 파일명에 OS·모바일에서 거부하는 문자를 남기면 저장이 실패하거나 잘린다 */
  function safeName(name) {
    const s = String(name || 'report').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/\s+/g, ' ').trim();
    return (s.length > 120 ? s.slice(0, 117) + (s.slice(-4).indexOf('.') === 0 ? s.slice(-4) : '') : s) || 'report';
  }
  D.safeName = safeName;

  function saveBlob(blob, filename) {
    filename = safeName(filename);
    const nav = global.navigator || {};
    if (nav.msSaveOrOpenBlob) {
      try { nav.msSaveOrOpenBlob(blob, filename); return { url: null, filename: filename, size: blob.size }; } catch (e) { /* fall through */ }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.style.position = 'fixed';
    a.style.left = '-9999px';
    a.style.top = '0';
    a.textContent = filename;
    document.body.appendChild(a);
    try { a.click(); } catch (e) { if (global.console) console.error('download click failed', e); }
    setTimeout(function () { try { a.remove(); } catch (e) {} }, 8000);
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 300000);
    return { url: url, filename: filename, size: blob.size };
  }
  D.saveBlob = saveBlob;
  global.SRS.saveBlob = saveBlob;

  D.download = function (report, images, filename) {
    const blob = D.buildBlob(report, images);
    const name = filename || (report.company.name + '_' + (report.company.ticker || report.company.code) + '_기업분석_리포트.docx');
    return saveBlob(blob, name);
  };

  D.zip = zip;
  D.crc32 = crc32;
  D.workbookBytes = workbookBytes;
  D.chartXml = { annual: chartAnnual, segments: chartSegments, peers: chartPeers };
  D.chartFor = CHART_FOR;
  D.chartAvailable = chartAvailable;
})(window);
