/* ==========================================================================
   PICKLE SECURITIES · EQUITY RESEARCH STUDIO
   app.js — UI · 4-agent pipeline · Canvas charts · inline editing · export
   ========================================================================== */
(function () {
  'use strict';

  const SRS = window.SRS;
  const H = SRS.helpers;

  /* ------------------------------------------------------------------ utils */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));
  const esc = (s) => String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function sleep(ms) { return new Promise((res) => setTimeout(res, ms)); }
  function debounce(fn, ms) {
    let t;
    return function () {
      const args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(() => fn.apply(self, args), ms);
    };
  }
  function save(key, obj) {
    try { localStorage.setItem(key, JSON.stringify(obj)); } catch (e) { /* quota */ }
  }
  function load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function pad(n) { return String(n).padStart(2, '0'); }
  function dateStamp(d) { return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()); }
  function fileStamp(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }

  function toast(message, kind, ms) {
    const wrap = $('#toasts');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.innerHTML = '<span class="toast-dot"></span><span class="toast-text">' + esc(message) + '</span>';
    wrap.appendChild(el);
    requestAnimationFrame(() => el.classList.add('in'));
    setTimeout(() => {
      el.classList.remove('in');
      setTimeout(() => el.remove(), 320);
    }, ms || 3600);
  }

  /* ------------------------------------------------------------------ state */
  const LS = {
    report: 'ers:report:v1',
    base: 'ers:base:v1',
    state: 'ers:state:v1',
    api: 'ers:api:v1'
  };

  const state = {
    prompt: '',
    mode: 'smart',
    editing: false,
    zoom: 1,
    running: false,
    report: null,
    baseReport: null,
    log: [],
    api: { key: '', base: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
    agentStatus: ['idle', 'idle', 'idle', 'idle'],
    agentStep: [0, 0, 0, 0],
    timer: null,
    startedAt: 0
  };

  /* --------------------------------------------------------------- elements */
  let reportEl, stageScroll, promptEl, logEl, agentsEl, progressEl, pipeStatusEl;
  let emptyEl;

  /* ================================================================ CHARTS */
  const COL = {
    navy: '#0F172A', ink: '#101828', cobalt: '#2563EB', gold: '#C08A2E',
    slate: '#64748B', muted: '#94A3B8', grid: '#E6EAF1', light: '#F3F6FA',
    mid: '#8FA3BD', pale: '#C3CEDE', red: '#B91C1C'
  };

  const Charts = {
    dpr: 2,
    palette: ['#0F172A', '#26405F', '#3F5B7D', '#5C7796', '#C08A2E', '#D8B26B', '#93A5BA'],

    setup(canvas) {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(240, Math.round(rect.width));
      const h = Math.max(140, Math.round(rect.height));
      canvas.width = Math.round(w * Charts.dpr);
      canvas.height = Math.round(h * Charts.dpr);
      const ctx = canvas.getContext('2d');
      ctx.setTransform(Charts.dpr, 0, 0, Charts.dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.textBaseline = 'middle';
      return { ctx, w, h };
    },

    niceMax(v) {
      if (!isFinite(v) || v <= 0) return 10;
      const exp = Math.floor(Math.log10(v));
      const base = Math.pow(10, exp);
      const n = v / base;
      let m;
      if (n <= 1) m = 1; else if (n <= 1.2) m = 1.2; else if (n <= 1.5) m = 1.5;
      else if (n <= 2) m = 2; else if (n <= 2.5) m = 2.5; else if (n <= 3) m = 3;
      else if (n <= 4) m = 4; else if (n <= 5) m = 5; else if (n <= 6) m = 6;
      else if (n <= 8) m = 8; else m = 10;
      return m * base;
    },

    money(v, unit) {
      if (unit === '조원') return (Math.round(v * 10) / 10).toLocaleString('ko-KR', { maximumFractionDigits: 1 });
      return Math.round(v).toLocaleString('ko-KR');
    },
    axis(v, unit) {
      if (unit === '조원') return (Math.round(v * 10) / 10) + '조';
      return Math.round(v).toLocaleString('ko-KR');
    },
    font(size, weight) { return (weight || 600) + ' ' + size + 'px Pretendard, "Noto Sans KR", system-ui, sans-serif'; },

    hatch(ctx, x, y, w, h, color) {
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      ctx.strokeStyle = color; ctx.lineWidth = 1;
      for (let i = -h; i < w; i += 7) {
        ctx.beginPath(); ctx.moveTo(x + i, y + h); ctx.lineTo(x + i + h, y); ctx.stroke();
      }
      ctx.restore();
    },

    draw(canvas, type, data) {
      const { ctx, w, h } = Charts.setup(canvas);
      if (type === 'annual') Charts.annual(ctx, w, h, data);
      else if (type === 'segments') Charts.segments(ctx, w, h, data);
      else if (type === 'peers') Charts.peers(ctx, w, h, data);
    },

    /* ---------- ① 연간 매출 + 영업이익률 복합 ---------- */
    annual(ctx, w, h, d) {
      const pad = { l: w < 420 ? 40 : 54, r: w < 420 ? 40 : 50, t: 34, b: 30 };
      const pw = w - pad.l - pad.r;
      const ph = h - pad.t - pad.b;
      const rev = d.revenue || [];
      const opm = d.opm || [];
      const n = rev.length || 5;
      const max = Charts.niceMax(Math.max.apply(null, rev.concat([1])) * 1.14);
      const maxOpm = Charts.niceMax(Math.max.apply(null, opm.concat([1])) * 1.25);

      // grid + left axis
      ctx.strokeStyle = COL.grid; ctx.lineWidth = 1;
      ctx.fillStyle = COL.muted; ctx.font = Charts.font(9.5, 500); ctx.textAlign = 'right';
      for (let i = 0; i <= 4; i++) {
        const y = pad.t + (ph * i) / 4;
        ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
        ctx.fillText(Charts.axis(max - (max * i) / 4, d.unit), pad.l - 7, y);
      }

      // bars
      const band = pw / n;
      const bw = Math.min(52, band * 0.42);
      rev.forEach((v, i) => {
        const bh = (v / max) * ph;
        const x = pad.l + band * i + band / 2 - bw / 2;
        const y = pad.t + ph - bh;
        const forecast = i >= n - 2;
        if (forecast) {
          ctx.fillStyle = '#E7EDF6';
          ctx.fillRect(x, y, bw, bh);
          Charts.hatch(ctx, x, y, bw, bh, '#B4C4D8');
          ctx.strokeStyle = '#96A9C1'; ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1);
        } else {
          ctx.fillStyle = i === n - 3 ? COL.navy : '#26405F';
          ctx.fillRect(x, y, bw, bh);
        }
        const tall = bh > 30;
        ctx.fillStyle = forecast ? '#34506F' : '#FFFFFF';
        ctx.font = Charts.font(w < 420 ? 9 : 10.5, 700); ctx.textAlign = 'center';
        ctx.fillText(Charts.money(v, d.unit), x + bw / 2, tall ? y + bh - 13 : y - 10);
      });

      // x labels
      ctx.fillStyle = COL.slate; ctx.font = Charts.font(9.5, 600); ctx.textAlign = 'center';
      (d.years || []).forEach((label, i) => {
        ctx.fillText(label, pad.l + band * i + band / 2, pad.t + ph + 16);
      });

      // opm line (right axis)
      const xAt = (i) => pad.l + band * i + band / 2;
      const yAt = (v) => pad.t + ph - (v / maxOpm) * ph;
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 1.8; ctx.lineJoin = 'round';
      ctx.beginPath();
      opm.forEach((v, i) => { i ? ctx.lineTo(xAt(i), yAt(v)) : ctx.moveTo(xAt(i), yAt(v)); });
      ctx.stroke();
      opm.forEach((v, i) => {
        ctx.beginPath(); ctx.arc(xAt(i), yAt(v), 3.4, 0, Math.PI * 2);
        ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; ctx.stroke();
        const pct = (Math.round(v * 10) / 10) + '%';
        ctx.font = Charts.font(w < 420 ? 9 : 10, 700); ctx.textAlign = 'center';
        const tw = ctx.measureText(pct).width;
        ctx.fillStyle = 'rgba(255,255,255,.86)';
        ctx.fillRect(xAt(i) - tw / 2 - 3, yAt(v) - 21, tw + 6, 14);
        ctx.fillStyle = COL.gold;
        ctx.fillText(pct, xAt(i), yAt(v) - 12);
      });

      // right axis label
      ctx.save();
      ctx.translate(w - 12, pad.t + ph / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = COL.gold; ctx.font = Charts.font(8.5, 600); ctx.textAlign = 'center';
      ctx.fillText('영업이익률(%)', 0, 0);
      ctx.restore();

      // legend
      const lx = pad.l, ly = 14;
      ctx.fillStyle = COL.navy; ctx.fillRect(lx, ly - 4, 10, 8);
      ctx.fillStyle = COL.slate; ctx.font = Charts.font(9, 600); ctx.textAlign = 'left';
      ctx.fillText('매출액', lx + 15, ly);
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(lx + 66, ly); ctx.lineTo(lx + 84, ly); ctx.stroke();
      ctx.fillStyle = COL.gold;
      ctx.fillText('영업이익률', lx + 89, ly);
      ctx.fillStyle = '#E7EDF6';
      ctx.fillRect(lx + 154, ly - 5, 12, 9);
      Charts.hatch(ctx, lx + 154, ly - 5, 12, 9, '#9FB3CB');
      ctx.strokeStyle = '#9FB3CB'; ctx.lineWidth = 0.8;
      ctx.strokeRect(lx + 154.5, ly - 4.5, 11, 8);
      ctx.fillStyle = COL.slate;
      ctx.fillText('추정', lx + 171, ly);
    },

    /* ---------- ② 사업부문 도넛 ---------- */
    segments(ctx, w, h, d) {
      const values = d.values || [];
      const labels = d.labels || [];
      const total = values.reduce((a, b) => a + b, 0) || 1;
      const wide = w >= 520;
      const cx = wide ? Math.min(w * 0.3, h * 0.62 + 30) : w / 2;
      const cy = wide ? h / 2 : Math.max(58, Math.min(h * 0.33, w * 0.30));
      const r = wide ? Math.min(h / 2 - 18, w * 0.22) : Math.max(38, Math.min(w * 0.24, h * 0.28));
      const inner = r * 0.62;

      let angle = -Math.PI / 2;
      values.forEach((v, i) => {
        const a = (v / total) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, angle, angle + a);
        ctx.closePath();
        ctx.fillStyle = Charts.palette[i % Charts.palette.length];
        ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
        angle += a;
      });
      ctx.beginPath();
      ctx.arc(cx, cy, inner, 0, Math.PI * 2);
      ctx.fillStyle = '#fff'; ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = COL.ink; ctx.font = Charts.font(wide ? 15 : 14, 800);
      ctx.fillText(d.total || '', cx, cy - 7);
      ctx.fillStyle = COL.muted; ctx.font = Charts.font(8.8, 500);
      ctx.fillText(d.totalLabel || '', cx, cy + 10);

      // legend
      const items = labels.map((l, i) => ({ label: l, value: values[i], pct: (values[i] / total) * 100, color: Charts.palette[i % Charts.palette.length] }));
      if (wide) {
        const lx = Math.max(cx + r + 26, w * 0.55);
        const startY = h / 2 - (items.length * 22) / 2 + 11;
        items.forEach((it, i) => {
          const y = startY + i * 22;
          ctx.fillStyle = it.color;
          ctx.beginPath(); ctx.roundRect ? ctx.roundRect(lx, y - 4, 8, 8, 2) : ctx.rect(lx, y - 4, 8, 8);
          ctx.fill();
          ctx.textAlign = 'left';
          ctx.fillStyle = COL.ink; ctx.font = Charts.font(9.5, 600);
          ctx.fillText(it.label, lx + 14, y);
          ctx.textAlign = 'right';
          ctx.fillStyle = COL.slate; ctx.font = Charts.font(9.5, 700);
          ctx.fillText(it.pct.toFixed(1) + '%', w - 6, y);
        });
      } else {
        const cols = labels.length > 3 ? 2 : 1;
        const startY = cy + r + 20;
        const colW = w / cols;
        items.forEach((it, i) => {
          const col = i % cols;
          const row = Math.floor(i / cols);
          const x = 6 + col * colW;
          const y = startY + row * 17;
          ctx.fillStyle = it.color;
          ctx.fillRect(x, y - 4, 7, 7);
          ctx.textAlign = 'left';
          ctx.fillStyle = COL.ink; ctx.font = Charts.font(8.8, 600);
          let label = it.label;
          if (label.length > 9) label = label.slice(0, 9) + '…';
          ctx.fillText(label + ' ' + it.pct.toFixed(0) + '%', x + 11, y);
        });
      }
    },

    /* ---------- ③ 동종업계 PER·PBR ---------- */
    peers(ctx, w, h, d) {
      const labels = d.labels || [];
      const rows = labels.length || 5;
      const pad = { l: w < 430 ? 70 : 88, r: 12, t: 34, b: 28 };
      const gap = 16;
      const panels = [d.per || [], d.pbr || []];
      const titles = ['PER (배)', 'PBR (배)'];
      const pw = (w - pad.l - pad.r - gap) / 2;
      const ph = h - pad.t - pad.b;
      const rowH = ph / rows;

      const highlight = typeof d.highlight === 'number' ? d.highlight : 0;
      // highlight band
      ctx.fillStyle = '#FBF4E4';
      ctx.fillRect(0, pad.t + rowH * highlight + rowH * 0.06, w, rowH * 0.88);

      // row labels
      labels.forEach((l, i) => {
        const y = pad.t + rowH * i + rowH / 2;
        ctx.textAlign = 'left';
        ctx.fillStyle = i === highlight ? COL.ink : COL.slate;
        ctx.font = Charts.font(w < 430 ? 8.6 : 9.5, i === highlight ? 800 : 600);
        let label = l;
        if (label.length > 10) label = label.slice(0, 10) + '…';
        ctx.fillText(label, 4, y);
      });

      panels.forEach((vals, p) => {
        const x0 = pad.l + p * (pw + gap);
        const max = Charts.niceMax(Math.max.apply(null, vals.concat([1])) * 1.16);
        // title
        ctx.textAlign = 'left';
        ctx.fillStyle = COL.slate; ctx.font = Charts.font(9, 700);
        ctx.fillText(titles[p], x0, 16);
        // axis
        ctx.strokeStyle = COL.grid; ctx.lineWidth = 1;
        for (let k = 0; k <= 2; k++) {
          const x = x0 + (pw * k) / 2;
          ctx.beginPath(); ctx.moveTo(x, pad.t - 4); ctx.lineTo(x, pad.t + ph); ctx.stroke();
          ctx.fillStyle = COL.muted; ctx.font = Charts.font(8, 500); ctx.textAlign = 'center';
          ctx.fillText((Math.round((max * k) / 2 * 10) / 10).toString(), x, pad.t + ph + 14);
        }
        // bars
        vals.forEach((v, i) => {
          const bh = Math.min(16, rowH * 0.42);
          const y = pad.t + rowH * i + (rowH - bh) / 2;
          const bw = Math.max(2, (v / max) * pw);
          ctx.fillStyle = i === highlight ? COL.gold : '#B7C4D6';
          ctx.fillRect(x0, y, bw, bh);
          ctx.fillStyle = i === highlight ? COL.gold : '#7B8CA3';
          ctx.font = Charts.font(9, i === highlight ? 800 : 600);
          ctx.textAlign = 'left';
          ctx.fillText((p === 0 ? v.toFixed(1) : v.toFixed(2)), Math.min(x0 + bw + 4, x0 + pw - 22), y + bh / 2);
        });
      });
    }
  };
  SRS.Charts = Charts;

  /* =============================================================== REPORT */
  function ed(path, text, tag, cls, extra) {
    const t = tag || 'span';
    return '<' + t + ' class="editable ' + (cls || '') + '" data-edit-id="' + path + '"' + (extra || '') + '>' + esc(text) + '</' + t + '>';
  }

  function decimalsFor(label) {
    if (/PBR/.test(label)) return 2;
    if (/PER|률|ROE|비율|배당/.test(label)) return label.indexOf('배당') === 0 ? 1 : 1;
    return 0;
  }

  function renderReport() {
    const r = state.report;
    if (!r) return;
    const c = r.company;
    const unitBadge = r.mode === 'live'
      ? '<span class="data-badge live">LIVE AI · ' + esc((r.model || 'API')) + '</span>'
      : r.isPreset
        ? '<span class="data-badge">프리셋 검증 데이터</span>'
        : '<span class="data-badge sim">내장 시뮬레이션 데이터</span>';

    const metrics = [
      ['목표주가', H.fmt(c.target) + '원', 'company.target'],
      ['현재가', H.fmt(c.price) + '원', 'company.price'],
      ['상승여력', '+' + H.fmt(c.upside, 1) + '%', 'company.upside'],
      ['시가총액', c.marketCap, 'company.marketCap'],
      ['PER (26E)', H.fmt(c.per, 1) + '배', 'company.per'],
      ['PBR', H.fmt(c.pbr, 2) + '배', 'company.pbr'],
      ['EV/EBITDA', H.fmt(c.evEbitda, 1) + '배', 'company.evEbitda'],
      ['배당수익률', c.dividend, 'company.dividend']
    ];

    const points = (r.summary || []).map((s, i) => (
      '<article class="r-point">' +
        '<div class="r-point-top"><span class="r-point-no">' + ed('summary.' + i + '.no', s.no || ('0' + (i + 1))) + '</span>' +
        '<span class="r-point-label">INVESTMENT POINT</span></div>' +
        '<h3>' + ed('summary.' + i + '.title', s.title, 'span') + '</h3>' +
        '<div class="r-point-metric">' + ed('summary.' + i + '.metric', s.metric) + '</div>' +
        '<div class="r-point-metric-label">' + ed('summary.' + i + '.metricLabel', s.metricLabel || '') + '</div>' +
        '<p>' + ed('summary.' + i + '.body', s.body, 'span') + '</p>' +
      '</article>'
    )).join('');

    const kt = r.keyTable;
    const ktHead = kt.columns.map((col) => '<th>' + esc(col) + '</th>').join('');
    const ktRows = kt.rows.map((row, ri) => (
      '<tr' + (row.emphasis ? ' class="emphasis"' : '') + '><th scope="row">' + esc(row.label) + '</th>' +
      row.values.map((v, ci) => {
        const dec = decimalsFor(row.label);
        const text = typeof v === 'number' ? H.fmt(v, dec) : v;
        return '<td>' + ed('keyTable.rows.' + ri + '.values.' + ci, text) + '</td>';
      }).join('') + '</tr>'
    )).join('');

    function chartFig(key, no, title, source) {
      return '<figure class="r-fig" data-fig="' + key + '">' +
        '<div class="r-fig-head"><span class="r-fig-no">그림 ' + no + '</span><strong>' + esc(title) + '</strong>' +
        '<span class="r-fig-unit">' + esc(source || '') + '</span></div>' +
        '<div class="chart-wrap chart-' + key + '"><canvas data-chart="' + key + '" aria-label="' + esc(title) + '"></canvas></div>' +
        '</figure>';
    }

    function tableBlock(tbl, kind, caption) {
      if (!tbl) return '';
      const head = tbl.columns.map((col) => '<th>' + esc(col) + '</th>').join('');
      const body = tbl.rows.map((row, ri) => (
        '<tr' + (ri === 0 && kind === 'peer' ? ' class="emphasis"' : '') + '>' +
        row.map((v, ci) => '<td' + (ci === 0 ? ' class="name"' : '') + '>' +
          ed(kind + 'Table.rows.' + ri + '.' + ci, v) + '</td>').join('') + '</tr>'
      )).join('');
      return '<div class="r-tableblock">' +
        '<div class="r-tablecap"><span>' + esc(caption) + '</span><span>' + (kind === 'peer' ? '단위: 원·배·%' : '2026E 기준') + '</span></div>' +
        '<div class="r-table-scroll"><table class="r-table ' + kind + '"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>' +
        '<div class="r-tablenote">' + esc(tbl.note || '') + '</div></div>';
    }

    function valuationBlock(v) {
      if (!v) return '';
      const rows = v.rows.map((row, i) => (
        '<tr><th scope="row">' + ed('valuation.rows.' + i + '.0', row[0]) + '</th>' +
        '<td>' + ed('valuation.rows.' + i + '.1', row[1]) + '</td></tr>'
      )).join('');
      return '<div class="r-valuation">' +
        '<div class="r-val-head"><span class="r-val-tag">VALUATION</span><strong>' + esc(v.title) + '</strong></div>' +
        '<div class="r-val-method">' + esc(v.method) + '</div>' +
        '<table class="r-val-table"><tbody>' + rows + '</tbody></table>' +
        '<p class="r-val-note">' + esc(v.note) + '</p></div>';
    }

    const sections = (r.sections || []).map((sec, si) => {
      const paras = (sec.paragraphs || []).map((p, pi) => (
        '<p class="r-p">' + ed('sections.' + si + '.paragraphs.' + pi, p) + '</p>'
      )).join('');
      const bullets = (sec.bullets || []).map((b, bi) => (
        '<li><span class="r-bullet-k">' + ed('sections.' + si + '.bullets.' + bi + '.0', b[0]) + '</span>' +
        '<span class="r-bullet-v">' + ed('sections.' + si + '.bullets.' + bi + '.1', b[1]) + '</span></li>'
      )).join('');
      let block = '';
      if (sec.chart === 'segments') block += chartFig('segments', '2', '사업부문별 매출 비중 (' + r.segments.totalLabel + ')', r.segments.note);
      if (sec.valuation) block += valuationBlock(r.valuation);
      if (sec.table === 'product') block += tableBlock(r.productTable, 'product', '표 1 · 제품·사업 포트폴리오');
      if (sec.chart === 'peers') block += chartFig('peers', '3', r.peers.title, r.peers.source);
      if (sec.table === 'peers') block += tableBlock(r.peerTable, 'peer', '표 2 · 동종업계 비교');

      return '<section class="r-section" data-sec="' + si + '">' +
        '<div class="r-sec-head"><span class="r-sec-no">' + ed('sections.' + si + '.no', sec.no) + '</span>' +
        '<div><span class="r-sec-kicker">' + ed('sections.' + si + '.kicker', sec.kicker || '') + '</span>' +
        '<h2>' + ed('sections.' + si + '.title', sec.title, 'span') + '</h2></div></div>' +
        '<p class="r-lead">' + ed('sections.' + si + '.lead', sec.lead || '') + '</p>' +
        (paras ? '<div class="r-cols">' + paras + '</div>' : '') +
        (bullets ? '<ul class="r-bullets">' + bullets + '</ul>' : '') +
        block +
        '</section>';
    }).join('');

    const risks = (r.risks || []).map((k, i) => (
      '<div class="r-risk"><span class="r-risk-no">R' + (i + 1) + '</span><div>' +
      '<strong>' + ed('risks.' + i + '.title', k.title) + '</strong>' +
      '<p>' + ed('risks.' + i + '.body', k.body) + '</p></div></div>'
    )).join('');

    const html =
      '<div class="r-sheet">' +
        '<div class="r-toprule"></div>' +
        '<header class="r-head">' +
          '<div class="r-brand"><span class="r-mark">P</span><div><strong>PICKLE SECURITIES</strong><span>RESEARCH · EQUITY RESEARCH STUDIO</span></div></div>' +
          '<div class="r-head-right"><span>EQUITY RESEARCH REPORT</span><strong>' + dateStamp(new Date()) + '</strong></div>' +
        '</header>' +
        '<div class="r-title">' +
          '<div class="r-title-top">' +
            '<div class="r-co"><span class="r-co-name">' + ed('company.name', c.name) + '</span>' +
            '<span class="r-co-code">' + ed('company.code', c.code) + '</span>' +
            '<span class="r-co-market">' + (c.market && c.market !== '—' ? esc(c.market) + ' · ' : '') + esc(c.sector) + '</span>' + unitBadge + '</div>' +
            '<div class="r-rating"><span class="r-rating-label">투자의견</span>' +
            '<span class="r-rating-badge ' + (String(c.rating).toUpperCase() === 'BUY' ? 'buy' : 'hold') + '">' + ed('company.rating', c.rating) + '</span></div>' +
          '</div>' +
          '<h1 class="r-headline">' + ed('headline', r.headline) + '</h1>' +
          '<p class="r-subhead">' + ed('subhead', r.subhead) + '</p>' +
        '</div>' +
        '<div class="r-strip">' + metrics.map((m) => (
          '<div class="r-strip-cell"><span>' + esc(m[0]) + '</span><strong>' + ed(m[2], m[1]) + '</strong></div>'
        )).join('') + '</div>' +
        '<div class="r-deck">' + ed('deck', r.deck) + '</div>' +
        '<section class="r-invest">' +
          '<div class="r-invest-head"><span class="r-eyebrow">INVESTMENT SUMMARY</span><span class="r-invest-sub">' + esc(r.analyst) + '</span></div>' +
          '<div class="r-points">' + points + '</div>' +
        '</section>' +
        '<section class="r-keyblock">' +
          '<div class="r-block-head"><h2>핵심 재무지표</h2><span>연결 기준 · 2026F~2027F 추정</span></div>' +
          '<div class="r-table-scroll"><table class="r-table key"><thead><tr><th class="corner">구분</th>' + ktHead + '</tr></thead><tbody>' + ktRows + '</tbody></table></div>' +
          '<div class="r-tablenote">' + esc(kt.note) + '</div>' +
        '</section>' +
        chartFig('annual', '1', r.chart1.title + ' (' + r.chart1.unit + ')', r.chart1.source) +
        sections +
        '<section class="r-riskblock"><div class="r-block-head"><h2>주요 리스크</h2><span>Key Risks</span></div><div class="r-risks">' + risks + '</div></section>' +
        '<section class="r-conclusion"><span class="r-eyebrow">CONCLUSION</span>' +
          '<h2>' + ed('conclusion.title', r.conclusion.title) + '</h2>' +
          '<p>' + ed('conclusion.body', r.conclusion.body) + '</p></section>' +
        '<footer class="r-footer">' +
          '<div class="r-disc"><strong>Compliance Notice</strong>' +
          '<p>본 자료는 PICKLE SECURITIES EQUITY RESEARCH STUDIO가 생성한 참고 자료이며, 특정 종목의 매수·매도를 권유하는 투자자문이 아닙니다. ' +
          '표시된 재무 수치와 목표주가는 내장 데이터 및 추정치로 실제 공시·컨센서스와 다를 수 있습니다. 투자 판단과 그 결과에 대한 책임은 투자자 본인에게 있습니다.</p>' +
          '<div class="r-foot-line"><span>© 2026 PICKLE SECURITIES RESEARCH</span><span>' + esc(c.name) + ' (' + esc(c.code) + ') · ' + c.rating + ' · 목표주가 ' + H.fmt(c.target) + '원</span><span>1 / 1</span></div></div>' +
        '</footer>' +
      '</div>';

    reportEl.innerHTML = html;
    reportEl.hidden = false;
    emptyEl.hidden = true;
    applyEditMode();
    requestAnimationFrame(() => {
      reportEl.classList.add('reveal');
      drawAllCharts();
    });
    $('#reportMeta').textContent = c.name + ' (' + c.code + ') · ' + dateStamp(new Date()) + ' · ' + c.rating;
    applyZoom();
    $('#reportMeta').hidden = false;
    $('#stageTools').hidden = false;
  }

  function drawAllCharts() {
    if (!state.report) return;
    const r = state.report;
    $$('canvas[data-chart]', reportEl).forEach((cv) => {
      const key = cv.getAttribute('data-chart');
      const data = key === 'annual' ? r.chart1 : key === 'segments' ? r.segments : r.peers;
      try { Charts.draw(cv, key, data); } catch (e) { console.warn('chart failed', key, e); }
    });
  }

  const redrawCharts = debounce(drawAllCharts, 180);

  /* ----------------------------------------------------------- edit model */
  function setByPath(path, text) {
    const parts = path.split('.');
    let obj = state.report;
    for (let i = 0; i < parts.length - 1; i++) {
      const k = /^\d+$/.test(parts[i]) ? Number(parts[i]) : parts[i];
      obj = obj[k];
      if (!obj) return;
    }
    const lastKey = /^\d+$/.test(parts[parts.length - 1]) ? Number(parts[parts.length - 1]) : parts[parts.length - 1];
    const old = obj[lastKey];
    if (typeof old === 'number') {
      const num = Number(String(text).replace(/[^0-9.\-]/g, ''));
      obj[lastKey] = isNaN(num) ? old : num;
    } else {
      obj[lastKey] = text;
    }
  }

  function syncMetricDerived() {
    const c = state.report && state.report.company;
    if (!c) return;
    if (c.price && c.target) c.upside = +H.upside(c.price, c.target).toFixed(1);
  }

  const persistReport = debounce(() => {
    if (state.report) {
      syncMetricDerived();
      save(LS.report, state.report);
    }
  }, 400);

  function applyEditMode() {
    if (!reportEl) return;
    reportEl.classList.toggle('editing', state.editing);
    $$('[data-edit-id]', reportEl).forEach((el) => {
      if (state.editing) {
        el.setAttribute('contenteditable', 'true');
        el.setAttribute('spellcheck', 'false');
      } else {
        el.removeAttribute('contenteditable');
      }
    });
    $('#btnEdit').classList.toggle('active', state.editing);
    const tgl = $('#btnEditToggle');
    if (tgl) tgl.classList.toggle('active', state.editing);
    $('#btnEdit').setAttribute('aria-pressed', state.editing ? 'true' : 'false');
    document.body.classList.toggle('editing-on', state.editing);
  }

  function toggleEdit(force) {
    if (!state.report) { toast('먼저 리포트를 생성해 주세요.'); return; }
    state.editing = typeof force === 'boolean' ? force : !state.editing;
    applyEditMode();
    save(LS.state, { prompt: promptEl.value, mode: state.mode, editing: state.editing, zoom: state.zoom });
    toast(state.editing ? '편집 모드를 켰습니다. 제목·본문·표 숫자를 눌러 고치세요.' : '편집 모드를 껐습니다. 수정 내용은 자동 저장됩니다.', '', 3200);
  }

  /* ============================================================== PIPELINE */
  function buildAgentCards() {
    agentsEl.innerHTML = SRS.AGENTS.map((a, i) => (
      '<article class="agent" id="agent-' + i + '" data-state="idle">' +
        '<div class="agent-head">' +
          '<span class="agent-no">' + a.no + '</span>' +
          '<div class="agent-id"><strong>' + a.name + '</strong><span>' + a.en + '</span></div>' +
          '<span class="agent-state" data-state="idle">대기</span>' +
        '</div>' +
        '<p class="agent-desc">' + a.desc + '</p>' +
        '<ol class="agent-steps">' + a.steps.map((s, j) => (
          '<li data-step="' + j + '"><i></i><span>' + s + '</span></li>'
        )).join('') + '</ol>' +
        '<div class="agent-foot"><span class="agent-artifacts">' + a.artifacts.join(' · ') + '</span><span class="agent-time" data-time>-</span></div>' +
      '</article>'
    )).join('');
  }

  function setAgent(i, status) {
    state.agentStatus[i] = status;
    const el = $('#agent-' + i);
    if (!el) return;
    el.setAttribute('data-state', status);
    const badge = $('.agent-state', el);
    badge.setAttribute('data-state', status);
    badge.textContent = status === 'running' ? '실행 중' : status === 'done' ? '완료' : status === 'error' ? '오류' : '대기';
  }

  function setStep(i, j, done) {
    const el = $('#agent-' + i);
    if (!el) return;
    const li = $('li[data-step="' + j + '"]', el);
    if (li) li.classList.toggle('done', !!done);
    const doneCount = $$('li.done', el).length;
    state.agentStep[i] = doneCount;
    updateProgress();
  }

  function updateProgress() {
    const total = SRS.AGENTS.length * 4;
    const done = state.agentStep.reduce((a, b) => a + b, 0);
    const pct = Math.round((done / total) * 100);
    progressEl.style.width = pct + '%';
    progressEl.parentElement.setAttribute('aria-valuenow', String(pct));
    if (state.running) pipeStatusEl.textContent = pct + '%';
  }

  function logLine(who, text, kind) {
    const t = new Date();
    const time = pad(t.getHours()) + ':' + pad(t.getMinutes()) + ':' + pad(t.getSeconds());
    state.log.push({ time, who, text, kind });
    if (state.log.length > 300) state.log.shift();
    renderLog();
  }

  function renderLog() {
    if (!logEl) return;
    logEl.innerHTML = state.log.map((l) => (
      '<div class="log-line ' + (l.kind || '') + '">' +
      '<span class="log-t">' + l.time + '</span>' +
      '<span class="log-who">' + esc(l.who) + '</span>' +
      '<span class="log-msg">' + esc(l.text) + '</span></div>'
    )).join('');
    logEl.scrollTop = logEl.scrollHeight;
  }

  function resetPipeline() {
    state.agentStatus = ['idle', 'idle', 'idle', 'idle'];
    state.agentStep = [0, 0, 0, 0];
    SRS.AGENTS.forEach((a, i) => {
      setAgent(i, 'idle');
      const el = $('#agent-' + i);
      if (el) {
        $$('li', el).forEach((li) => li.classList.remove('done', 'active'));
        $('[data-time]', el).textContent = '-';
      }
    });
    updateProgress();
  }

  const AGENT_LINES = [
    [
      '프롬프트 수신 · 기업/종목/초점 토큰 파싱',
      '기업 개요·지배구조·사업부문 구조 정리',
      '제품 포트폴리오와 채널 맵 구성',
      '산업 트렌드 및 리스크 시나리오 도출'
    ],
    [
      '손익계산서 5개년 정규화 (연결)',
      '수익성·안정성 비율 산출 (OPM·ROE·부채비율)',
      '멀티플 산출 (PER·PBR·EV/EBITDA)',
      '동종업계 피어 비교표 생성'
    ],
    [
      '차트 3종 스펙·축·범례 설계',
      '매출·이익률 복합 차트 렌더링 (2x DPI)',
      '부문 비중·피어 멀티플 차트 렌더링',
      '표 정렬·음영·각주 조판'
    ],
    [
      'Investment Summary 3 포인트 조판',
      'A4 그리드 · 섹션 페이지 나눔 점검',
      '수치 정합성·표기 교정',
      '최종 리포트 조립 및 검수 완료'
    ]
  ];

  async function runPipeline() {
    if (state.running) return;
    const prompt = promptEl.value.trim();
    if (!prompt) {
      toast('프롬프트를 입력해 주세요. 예: "오뚜기(007310) 2026년 기업분석 리포트"', 'warn');
      promptEl.focus();
      return;
    }
    state.mode = $('#modeSelect').value;
    if (state.mode === 'live' && !state.api.key) {
      openSettings();
      toast('Live AI 모드는 API 키가 필요합니다. 설정에서 입력해 주세요.', 'warn', 4200);
      return;
    }

    state.running = true;
    state.startedAt = Date.now();
    state.prompt = prompt;
    save(LS.state, { prompt, mode: state.mode, editing: state.editing, zoom: state.zoom });

    const runBtn = $('#btnRun');
    runBtn.disabled = true;
    runBtn.classList.add('running');
    runBtn.querySelector('.run-label').textContent = '에이전트 실행 중…';
    resetPipeline();
    pipeStatusEl.textContent = '실행 중';
    logLine('SYSTEM', '리포트 생성 세션 시작 · mode=' + (state.mode === 'live' ? 'LIVE AI' : 'SMART ENGINE'), 'sys');
    logLine('PROMPT', prompt, 'prompt');

    const parsed = SRS.parsePrompt(prompt);
    logLine('SYSTEM', '파싱 결과 · 기업=' + parsed.name + (parsed.code ? ' / 코드=' + parsed.code : '') + ' / 업종=' + parsed.sector + (parsed.focus.length ? ' / 초점=' + parsed.focus.join(',') : ''), 'sys');
    toast('4개 에이전트가 역할을 나눠 리포트를 만들고 있습니다.', '', 2600);

    let built = null;
    try {
      if (state.mode === 'live') {
        built = await runLive(prompt, parsed);
      } else {
        built = { report: SRS.buildReport(prompt, 'smart').report };
      }
    } catch (err) {
      state.running = false;
      runBtn.disabled = false;
      runBtn.classList.remove('running');
      runBtn.querySelector('.run-label').textContent = '리포트 생성 실행';
      pipeStatusEl.textContent = '중단';
      logLine('SYSTEM', '중단: ' + (err && err.message ? err.message : String(err)), 'error');
      toast('Live AI 호출에 실패했습니다. API 키·Base URL·CORS 설정을 확인해 주세요.', 'error', 5200);
      return;
    }

    // Agent 1~4 시뮬레이션 스텝 연출
    if (state.mode !== 'live') {
      for (let i = 0; i < SRS.AGENTS.length; i++) {
        setAgent(i, 'running');
        const t0 = Date.now();
        for (let j = 0; j < 4; j++) {
          const li = $('#agent-' + i + ' li[data-step="' + j + '"]');
          if (li) li.classList.add('active');
          logLine(SRS.AGENTS[i].no + ' ' + SRS.AGENTS[i].name, AGENT_LINES[i][j] + ' …', '');
          await sleep(210 + Math.random() * 190);
          setStep(i, j, true);
          if (li) li.classList.remove('active');
          if (i === 2 && j === 0) {
            // 차트 렌더 전에 리포트 데이터 준비 완료 상태로 1차 렌더
            state.report = built.report;
            state.baseReport = JSON.parse(JSON.stringify(built.report));
            renderReport();
          }
        }
        setAgent(i, 'done');
        const el = $('#agent-' + i);
        if (el) $('[data-time]', el).textContent = ((Date.now() - t0) / 1000).toFixed(1) + 's';
        logLine(SRS.AGENTS[i].no, '산출물 ' + SRS.AGENTS[i].artifacts.length + '종 생성 완료', 'ok');
        await sleep(140);
      }
    } else {
      // Live 모드는 runLive 안에서 각 에이전트 상태/로그를 갱신
      state.report = built.report;
      state.baseReport = JSON.parse(JSON.stringify(built.report));
    }

    finalizeRun(built.report);
  }

  function finalizeRun(report) {
    state.report = report;
    if (!state.baseReport) state.baseReport = JSON.parse(JSON.stringify(report));
    save(LS.base, state.baseReport);
    state.running = false;
    const runBtn = $('#btnRun');
    runBtn.disabled = false;
    runBtn.classList.remove('running');
    runBtn.querySelector('.run-label').textContent = '리포트 생성 실행';
    pipeStatusEl.textContent = '완료';
    updateProgress();
    renderReport();
    persistReport();
    const secs = ((Date.now() - state.startedAt) / 1000).toFixed(1);
    logLine('SYSTEM', '리포트 완성 · ' + report.company.name + ' (' + report.company.code + ') · ' + secs + 's', 'ok');
    toast('리포트가 완성됐습니다. 미리보기에서 확인하고 DOCX·PDF로 저장하세요.', 'ok', 4200);
    $('#btnEdit').disabled = false;
    $('#btnDocx').disabled = false;
    $('#btnPdf').disabled = false;
    if (window.innerWidth < 900) setMobileView('report');
    if (stageScroll) stageScroll.scrollTop = 0;
  }

  /* ================================================================ LIVE AI */
  const LIVE_SYSTEM = {
    analyst:
      '당신은 한국 증권사 리서치센터의 수석 애널리스트입니다. 주어진 기업에 대해 사실에 기반한 기업·산업 분석을 작성합니다. ' +
      '반드시 JSON만 출력하고, 모르는 수치는 추정임을 명시하세요. 한국어로 작성합니다.',
    financial:
      '당신은 증권사 재무·밸류에이션 애널리스트입니다. 5개년 재무 추정과 멀티플, 피어 비교를 JSON으로 작성합니다. ' +
      '수치는 숫자형으로만 표기하고 단위는 억원 또는 조원으로 통일합니다.',
    designer:
      '당신은 금융 리포트 차트·표 디자이너입니다. 차트에 들어갈 데이터 라벨과 시리즈를 JSON으로 정리합니다.',
    editor:
      '당신은 증권사 수석 에디터입니다. 애널리스트들의 분석을 통합해 4개 섹션의 완성된 본문과 결론을 JSON으로 작성합니다.'
  };

  function agentPrompt(kind, ctx) {
    const schemas = {
      analyst: '{"company":{"name":"","code":"","market":"KOSPI","sector":"","price":0,"target":0,"rating":"BUY","marketCap":"","per":0,"pbr":0,"evEbitda":0,"dividend":"0.0%"},"headline":"","subhead":"","deck":"","summary":[{"title":"","metric":"","metricLabel":"","body":""},{"title":"","metric":"","metricLabel":"","body":""},{"title":"","metric":"","metricLabel":"","body":""}],"section1":{"paragraphs":["",""],"bullets":[["",""]]},"risks":[{"title":"","body":""}]}',
      financial: '{"financials":{"years":["2023","2024","2025E","2026F","2027F"],"revenue":[],"op":[],"opm":[],"net":[],"roe":[],"debt":[],"per":[],"pbr":[]},"peers":[{"name":"","per":0,"pbr":0,"opm":0}],"valuation":{"method":"","rows":[["",""]],"note":""}}',
      designer: '{"segments":{"labels":[],"values":[],"total":"","totalLabel":""},"chart1":{"title":""},"peersTitle":"","tableNote":""}',
      editor: '{"sections":{"s2":{"paragraphs":["",""]},"s3":{"paragraphs":["",""]},"s4":{"paragraphs":["",""]}},"conclusion":{"title":"","body":""}}'
    };
    return ctx + '\n\n아래 JSON 스키마와 동일한 구조로만 응답하세요. 설명 문장, 코드블록 표시 없이 JSON만 출력합니다.\n' + schemas[kind];
  }

  async function apiCall(kind, ctx) {
    const base = (state.api.base || '').replace(/\/+$/, '');
    const url = base + '/chat/completions';
    let payload = {
      model: state.api.model || 'gpt-4o-mini',
      temperature: 0.45,
      messages: [
        { role: 'system', content: LIVE_SYSTEM[kind] },
        { role: 'user', content: agentPrompt(kind, ctx) }
      ]
    };
    const send = async (body) => {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + state.api.key },
        body: JSON.stringify(body)
      });
      if (!res.ok) {
        const t = await res.text();
        const err = new Error('HTTP ' + res.status + ' · ' + t.slice(0, 160));
        err.status = res.status;
        throw err;
      }
      return res.json();
    };
    let json;
    try {
      json = await send(Object.assign({}, payload, { response_format: { type: 'json_object' } }));
    } catch (e) {
      if (e.status === 400 || e.status === 422) json = await send(payload);
      else throw e;
    }
    const content = json && json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.content;
    if (!content) throw new Error('응답에 content가 없습니다.');
    return parseJson(content);
  }

  function parseJson(text) {
    let s = String(text).trim();
    s = s.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    const a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a >= 0 && b > a) s = s.slice(a, b + 1);
    return JSON.parse(s);
  }

  async function runLive(prompt, parsed) {
    const report = SRS.buildReport(prompt, 'smart').report;
    const ctxBase = '기업: ' + parsed.name + (parsed.code ? ' (' + parsed.code + ')' : '') +
      '\n사용자 요청: ' + prompt + '\n업종 추정: ' + parsed.sector + '\n초점: ' + (parsed.focus.join(', ') || '전반') +
      '\n기준일: ' + dateStamp(new Date()) + '\n모든 재무 수치는 억원 단위, 비율은 %로 표기.';

    const steps = [
      ['analyst', 0],
      ['financial', 1],
      ['designer', 2],
      ['editor', 3]
    ];
    const results = {};

    for (let k = 0; k < steps.length; k++) {
      const kind = steps[k][0];
      const idx = steps[k][1];
      const agent = SRS.AGENTS[idx];
      setAgent(idx, 'running');
      const t0 = Date.now();
      for (let j = 0; j < 3; j++) {
        const li = $('#agent-' + idx + ' li[data-step="' + j + '"]');
        if (li) li.classList.add('active');
        logLine(agent.no + ' ' + agent.name, (j === 0 ? 'API 요청 → ' + state.api.model : j === 1 ? '응답 스트림 수신 중 …' : 'JSON 구조 검증 중 …'), '');
        if (j === 0) {
          try {
            results[kind] = await apiCall(kind, ctxBase);
          } catch (e) {
            setAgent(idx, 'error');
            if (li) li.classList.remove('active');
            logLine(agent.no, 'API 오류 · ' + e.message, 'error');
            throw e;
          }
        } else {
          await sleep(260);
        }
        setStep(idx, j, true);
        if (li) li.classList.remove('active');
      }
      setStep(idx, 3, true);
      setAgent(idx, 'done');
      const el = $('#agent-' + idx);
      if (el) $('[data-time]', el).textContent = ((Date.now() - t0) / 1000).toFixed(1) + 's';
      logLine(agent.no, 'JSON 산출물 수신 완료', 'ok');
    }

    applyLive(report, results);
    setStep(3, 3, true);
    return { report };
  }

  function applyLive(report, res) {
    const safe = (v, d) => (v === undefined || v === null || v === '' ? d : v);
    const a = res.analyst || {};
    if (a.company) {
      ['name', 'code', 'market', 'sector', 'marketCap', 'rating', 'dividend'].forEach((k) => {
        if (a.company[k]) report.company[k] = a.company[k];
      });
      ['price', 'target', 'per', 'pbr', 'evEbitda'].forEach((k) => {
        const n = Number(a.company[k]);
        if (isFinite(n) && n > 0) report.company[k] = n;
      });
      report.company.upside = +H.upside(report.company.price, report.company.target).toFixed(1);
    }
    if (a.headline) report.headline = a.headline;
    if (a.subhead) report.subhead = a.subhead;
    if (a.deck) report.deck = a.deck;
    if (Array.isArray(a.summary) && a.summary.length) {
      report.summary = a.summary.slice(0, 3).map((s, i) => ({
        no: s.no || ('0' + (i + 1)), title: safe(s.title, report.summary[i] ? report.summary[i].title : ''),
        metric: safe(s.metric, ''), metricLabel: safe(s.metricLabel, ''), body: safe(s.body, '')
      }));
    }
    if (a.section1 && Array.isArray(a.section1.paragraphs)) {
      report.sections[0].paragraphs = a.section1.paragraphs;
    }
    if (a.section1 && Array.isArray(a.section1.bullets)) {
      report.sections[0].bullets = a.section1.bullets;
    }
    if (Array.isArray(a.risks) && a.risks.length) report.risks = a.risks;

    const f = res.financial || {};
    if (f.financials) {
      const fin = f.financials;
      const map = [
        ['revenue', '매출액 (억원)', 0], ['op', '영업이익 (억원)', 0], ['opm', '영업이익률 (%)', 1],
        ['net', '순이익 (억원)', 0], ['roe', 'ROE (%)', 1], ['debt', '부채비율 (%)', 0],
        ['per', 'PER (배)', 1], ['pbr', 'PBR (배)', 2]
      ];
      map.forEach((m) => {
        if (Array.isArray(fin[m[0]]) && fin[m[0]].length >= 5) {
          const row = report.keyTable.rows.find((r) => r.label.indexOf(m[1].split(' ')[0]) === 0);
          if (row) row.values = fin[m[0]].slice(0, 5).map(Number);
        }
      });
      if (Array.isArray(fin.years)) report.keyTable.columns = fin.years.slice(0, 5);
      if (Array.isArray(fin.revenue) && Array.isArray(fin.opm)) {
        report.chart1.revenue = fin.revenue.slice(0, 5).map((v, i) => (Math.max.apply(null, fin.revenue) >= 50000 ? +(v / 10000).toFixed(1) : Number(v)));
        report.chart1.unit = Math.max.apply(null, fin.revenue) >= 50000 ? '조원' : '억원';
        report.chart1.opm = fin.opm.slice(0, 5).map(Number);
        if (Array.isArray(fin.years)) report.chart1.years = fin.years.slice(0, 5);
      }
    }
    if (Array.isArray(f.peers) && f.peers.length) {
      const top = f.peers.slice(0, 5);
      report.peers.labels = [report.company.name].concat(top.map((p) => p.name));
      report.peers.per = [report.company.per].concat(top.map((p) => Number(p.per) || 0));
      report.peers.pbr = [report.company.pbr].concat(top.map((p) => Number(p.pbr) || 0));
      report.peers.opm = [Number(f.financials && f.financials.opm ? f.financials.opm[3] : 0)].concat(top.map((p) => Number(p.opm) || 0));
      report.peerTable.rows = report.peers.labels.map((l, i) => [
        l, i === 0 ? report.company.marketCap : '—',
        H.fmt(report.peers.per[i], 1), H.fmt(report.peers.pbr[i], 2), H.fmt(report.peers.opm[i], 1) + '%',
        i === 0 ? report.company.dividend : '—'
      ]);
    }
    if (f.valuation) {
      if (f.valuation.method) report.valuation.method = f.valuation.method;
      if (Array.isArray(f.valuation.rows) && f.valuation.rows.length) report.valuation.rows = f.valuation.rows;
      if (f.valuation.note) report.valuation.note = f.valuation.note;
      report.valuation.title = '목표주가 ' + H.fmt(report.company.target) + '원 산정 근거';
    }

    const d = res.designer || {};
    if (d.segments && Array.isArray(d.segments.labels) && Array.isArray(d.segments.values)) {
      report.segments.labels = d.segments.labels;
      report.segments.values = d.segments.values.map(Number);
      report.segments.total = d.segments.total || report.segments.total;
      report.segments.totalLabel = d.segments.totalLabel || report.segments.totalLabel;
    }
    if (d.chart1 && d.chart1.title) report.chart1.title = d.chart1.title;
    if (d.peersTitle) report.peers.title = d.peersTitle;

    const e = res.editor || {};
    if (e.sections) {
      [['s2', 1], ['s3', 2], ['s4', 3]].forEach((pair) => {
        const s = e.sections[pair[0]];
        if (s && Array.isArray(s.paragraphs) && s.paragraphs.length) {
          report.sections[pair[1]].paragraphs = s.paragraphs;
        }
      });
    }
    if (e.conclusion && e.conclusion.body) {
      report.conclusion.title = e.conclusion.title || report.conclusion.title;
      report.conclusion.body = e.conclusion.body;
    }
    report.mode = 'live';
    report.model = state.api.model;
    report.dataBadge = 'LIVE AI';
    report.notes = ['LIVE AI(' + state.api.model + ')가 생성한 초안입니다. 수치는 모델 추정치이므로 공시 자료로 검증해야 합니다.'];
  }

  /* ================================================================ EXPORT */
  function collectImages() {
    const out = {};
    const map = { annual: 'chart-annual.png', segments: 'chart-segments.png', peers: 'chart-peers.png' };
    let idx = 1;
    $$('canvas[data-chart]', reportEl).forEach((cv) => {
      const key = cv.getAttribute('data-chart');
      if (!map[key]) return;
      if (!cv.width || !cv.height) return;
      const png = SRS.docx.canvasToPng(cv);
      out[key] = { rid: 'rIdImg' + (idx++), file: map[key], bytes: png.bytes, ratio: png.ratio, width: png.width, height: png.height };
    });
    return out;
  }

  function exportDocx() {
    if (!state.report) { toast('먼저 리포트를 생성해 주세요.'); return; }
    try {
      const images = collectImages();
      const r = state.report;
      const codeTag = r.company.code && r.company.code !== '—' ? r.company.code : 'CUSTOM';
      const name = (r.company.name + '_' + codeTag + '_기업분석리포트_' + fileStamp(new Date()) + '.docx').replace(/[\\/:*?"<>|]/g, '');
      const btn = $('#btnDocx');
      btn.classList.add('busy');
      const size = SRS.docx.download(r, images, name);
      setTimeout(() => btn.classList.remove('busy'), 1200);
      logLine('SYSTEM', 'DOCX 내보내기 · ' + name + ' · ' + (size / 1024).toFixed(1) + 'KB · 이미지 ' + Object.keys(images).length + '종', 'ok');
      toast('Word 문서를 저장했습니다 · ' + (size / 1024).toFixed(0) + 'KB (편집 가능)', 'ok', 4200);
    } catch (e) {
      console.error(e);
      toast('DOCX 생성에 실패했습니다: ' + e.message, 'error', 5000);
    }
  }

  function exportPdf() {
    if (!state.report) { toast('먼저 리포트를 생성해 주세요.'); return; }
    toast('인쇄 대화상자에서 “PDF로 저장”을 선택하세요.', '', 3800);
    setTimeout(() => window.print(), 350);
  }

  /* ================================================================ MODALS */
  function openSettings() {
    $('#apiKey').value = state.api.key || '';
    $('#apiBase').value = state.api.base || 'https://api.openai.com/v1';
    $('#apiModel').value = state.api.model || 'gpt-4o-mini';
    $('#settingsModal').classList.add('open');
    $('#settingsModal').setAttribute('aria-hidden', 'false');
    setTimeout(() => $('#apiKey').focus(), 120);
  }
  function closeSettings() {
    $('#settingsModal').classList.remove('open');
    $('#settingsModal').setAttribute('aria-hidden', 'true');
  }
  function saveSettings() {
    state.api = {
      key: $('#apiKey').value.trim(),
      base: $('#apiBase').value.trim() || 'https://api.openai.com/v1',
      model: $('#apiModel').value.trim() || 'gpt-4o-mini'
    };
    save(LS.api, state.api);
    closeSettings();
    updateEngineBadge();
    toast(state.api.key ? 'API 설정을 저장했습니다. 실행 모드에서 Live AI를 선택하세요.' : 'API 키를 비웠습니다. 스마트 엔진만 사용합니다.', state.api.key ? 'ok' : '', 3600);
  }

  async function testConnection() {
    const key = $('#apiKey').value.trim();
    const base = ($('#apiBase').value.trim() || '').replace(/\/+$/, '');
    const out = $('#apiTestResult');
    if (!key) { out.textContent = 'API 키를 입력해 주세요.'; out.className = 'test-result error'; return; }
    out.textContent = '연결 확인 중…'; out.className = 'test-result';
    try {
      const res = await fetch(base + '/models', { headers: { Authorization: 'Bearer ' + key } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json();
      const n = json && json.data ? json.data.length : 0;
      out.textContent = '연결 성공 · 모델 ' + n + '개 확인'; out.className = 'test-result ok';
    } catch (e) {
      out.textContent = '연결 실패 · ' + e.message + ' (CORS·키·Base URL 확인)';
      out.className = 'test-result error';
    }
  }

  function openChartModal() {
    if (!state.report) { toast('먼저 리포트를 생성해 주세요.'); return; }
    const r = state.report;
    const rows = (vals, key) => vals.map((v, i) => (
      '<label class="chart-field"><span>' + (r.chart1.years[i] || '') + '</span>' +
      '<input type="number" step="any" data-chart-key="' + key + '" data-idx="' + i + '" value="' + v + '"></label>'
    )).join('');
    $('#chartForm').innerHTML =
      '<div class="chart-group"><h4>① 연간 매출액 <small>(' + esc(r.chart1.unit) + ')</small></h4><div class="chart-fields">' + rows(r.chart1.revenue, 'revenue') + '</div></div>' +
      '<div class="chart-group"><h4>① 영업이익률 <small>(%)</small></h4><div class="chart-fields">' + rows(r.chart1.opm, 'opm') + '</div></div>' +
      '<div class="chart-group"><h4>② 사업부문별 매출 <small>(' + esc(r.segments.unit) + ')</small></h4>' +
      r.segments.labels.map((l, i) => '<label class="chart-field wide"><span>' + esc(l) + '</span><input type="number" step="any" data-chart-key="seg" data-idx="' + i + '" value="' + r.segments.values[i] + '"></label>').join('') + '</div>' +
      '<div class="chart-group"><h4>③ 동종업계 PER <small>(배)</small></h4><div class="chart-fields">' +
      r.peers.labels.map((l, i) => '<label class="chart-field wide"><span>' + esc(l) + '</span><input type="number" step="any" data-chart-key="per" data-idx="' + i + '" value="' + r.peers.per[i] + '"></label>').join('') + '</div></div>' +
      '<div class="chart-group"><h4>③ 동종업계 PBR <small>(배)</small></h4><div class="chart-fields">' +
      r.peers.labels.map((l, i) => '<label class="chart-field wide"><span>' + esc(l) + '</span><input type="number" step="any" data-chart-key="pbr" data-idx="' + i + '" value="' + r.peers.pbr[i] + '"></label>').join('') + '</div></div>' +
      '<p class="chart-hint">수치를 바꾸면 차트·표가 즉시 다시 그려지고 자동 저장됩니다. 재무 요약표의 매출·영업이익률 행도 함께 갱신됩니다.</p>';
    $('#chartModal').classList.add('open');
    $('#chartModal').setAttribute('aria-hidden', 'false');
  }
  function closeChartModal() {
    $('#chartModal').classList.remove('open');
    $('#chartModal').setAttribute('aria-hidden', 'true');
  }
  function applyChartEdits() {
    const r = state.report;
    $$('#chartForm input[data-chart-key]').forEach((inp) => {
      const key = inp.getAttribute('data-chart-key');
      const i = Number(inp.getAttribute('data-idx'));
      const val = Number(inp.value);
      if (!isFinite(val)) return;
      if (key === 'revenue') r.chart1.revenue[i] = val;
      else if (key === 'opm') r.chart1.opm[i] = val;
      else if (key === 'seg') r.segments.values[i] = val;
      else if (key === 'per') r.peers.per[i] = val;
      else if (key === 'pbr') r.peers.pbr[i] = val;
    });
    const revRow = r.keyTable.rows.find((x) => /매출액/.test(x.label));
    if (revRow) {
      revRow.values = r.chart1.revenue.map((v) => (r.chart1.unit === '조원' ? v : v));
    }
    const opmRow = r.keyTable.rows.find((x) => /영업이익률/.test(x.label));
    if (opmRow) opmRow.values = r.chart1.opm.slice();
    const total = r.segments.values.reduce((a, b) => a + b, 0);
    r.segments.total = r.segments.unit === '조원'
      ? (Math.round(total * 10) / 10).toLocaleString('ko-KR') + '조원'
      : H.fmt(total) + '억원';
    persistReport();
    renderReport();
    closeChartModal();
    toast('차트 수치를 반영했습니다.', 'ok', 2600);
  }

  function addSection() {
    if (!state.report) return;
    const idx = state.report.sections.length;
    state.report.sections.push({
      no: String(idx + 1).padStart(2, '0'),
      title: '새 섹션 제목',
      kicker: '추가 섹션',
      lead: '이 섹션의 핵심 메시지를 한 줄로 적어 보세요.',
      paragraphs: ['여기에 본문을 입력하세요. 편집 모드에서 바로 고칠 수 있습니다.'],
      bullets: []
    });
    persistReport();
    renderReport();
    state.editing = true;
    applyEditMode();
    document.body.classList.add('editing-on');
    const el = $('[data-edit-id="sections.' + idx + '.title"]', reportEl);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus();
      const range = document.createRange();
      range.selectNodeContents(el);
      const sel = window.getSelection();
      sel.removeAllRanges(); sel.addRange(range);
    }
    toast('새 섹션을 추가했습니다. 제목과 본문을 바로 수정하세요.', 'ok');
  }

  function restoreOriginal() {
    if (!state.baseReport) { toast('복원할 원본이 없습니다.'); return; }
    state.report = JSON.parse(JSON.stringify(state.baseReport));
    persistReport();
    renderReport();
    toast('원본 리포트로 복원했습니다. 편집 내용은 사라졌습니다.', 'ok');
  }

  /* ================================================================ LAYOUT */
  function updateEngineBadge() {
    const badge = $('#engineBadge');
    const mode = $('#modeSelect').value;
    badge.textContent = mode === 'live' ? 'LIVE AI' : 'SMART ENGINE';
    badge.classList.toggle('live', mode === 'live');
  }

  function setMobileView(view) {
    document.body.classList.toggle('view-report', view === 'report');
    document.body.classList.toggle('view-panel', view !== 'report');
    $$('.mobile-tab').forEach((b) => b.classList.toggle('active', b.getAttribute('data-view') === view));
  }

  function fitFactor() {
    if (window.innerWidth <= 980) return 1;
    const avail = (stageScroll ? stageScroll.clientWidth : 900) - 56;
    return Math.min(1, Math.max(0.55, avail / 794));
  }

  function applyZoom() {
    const eff = state.zoom * fitFactor();
    document.documentElement.style.setProperty('--zoom', eff.toFixed(3));
    const el = $('#zoomVal');
    if (el) el.textContent = Math.round(eff * 100) + '%';
    redrawCharts();
  }

  function setZoom(z) {
    state.zoom = Math.min(1.4, Math.max(0.6, z));
    applyZoom();
    save(LS.state, { prompt: promptEl.value, mode: state.mode, editing: state.editing, zoom: state.zoom });
  }

  /* ================================================================= INIT */
  function init() {
    reportEl = $('#report');
    stageScroll = $('#stageScroll');
    promptEl = $('#prompt');
    logEl = $('#log');
    agentsEl = $('#agents');
    progressEl = $('#progressBar');
    pipeStatusEl = $('#pipeStatus');
    emptyEl = $('#emptyState');

    buildAgentCards();

    const savedState = load(LS.state, {});
    const savedApi = load(LS.api, null);
    if (savedApi) state.api = savedApi;
    if (savedState.prompt) promptEl.value = savedState.prompt;
    if (savedState.mode && (savedState.mode === 'smart' || savedState.mode === 'live')) $('#modeSelect').value = savedState.mode;
    state.mode = $('#modeSelect').value;
    state.editing = !!savedState.editing;
    updateEngineBadge();
    if (savedState.zoom) setZoom(savedState.zoom);

    const last = load(LS.report, null);
    const base = load(LS.base, null);
    if (last && last.company) {
      state.report = last;
      state.baseReport = JSON.parse(JSON.stringify(base && base.company ? base : last));
      state.prompt = last.prompt || promptEl.value;
      renderReport();
      if (state.editing) applyEditMode();
      logLine('SYSTEM', '마지막 리포트를 불러왔습니다 · ' + last.company.name + ' (' + last.company.code + ')', 'sys');
      $('#btnEdit').disabled = false;
      $('#btnDocx').disabled = false;
      $('#btnPdf').disabled = false;
    } else {
      $('#btnEdit').disabled = true;
      $('#btnDocx').disabled = true;
      $('#btnPdf').disabled = true;
    }

    // events
    $('#btnRun').addEventListener('click', runPipeline);
    promptEl.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); runPipeline(); }
    });
    promptEl.addEventListener('input', debounce(() => {
      save(LS.state, { prompt: promptEl.value, mode: $('#modeSelect').value, editing: state.editing, zoom: state.zoom });
    }, 300));

    $('#modeSelect').addEventListener('change', () => {
      updateEngineBadge();
      if ($('#modeSelect').value === 'live' && !state.api.key) openSettings();
      save(LS.state, { prompt: promptEl.value, mode: $('#modeSelect').value, editing: state.editing, zoom: state.zoom });
    });

    $$('.preset-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        promptEl.value = chip.getAttribute('data-prompt');
        promptEl.focus();
        promptEl.setSelectionRange(promptEl.value.length, promptEl.value.length);
        save(LS.state, { prompt: promptEl.value, mode: $('#modeSelect').value, editing: state.editing, zoom: state.zoom });
        toast('프리셋 프롬프트를 넣었습니다. “리포트 생성 실행”을 누르세요.', '', 2600);
      });
    });

    $('#btnEdit').addEventListener('click', () => toggleEdit());
    $('#btnEditToggle').addEventListener('click', () => toggleEdit());
    $('#btnRestore').addEventListener('click', restoreOriginal);
    $('#btnAddSection').addEventListener('click', addSection);
    $('#btnChartEdit').addEventListener('click', openChartModal);
    $('#btnPdf').addEventListener('click', exportPdf);
    $('#btnDocx').addEventListener('click', exportDocx);
    $('#btnSettings').addEventListener('click', openSettings);
    $('#btnSettingsSave').addEventListener('click', saveSettings);
    $('#btnSettingsClose').addEventListener('click', closeSettings);
    $('#btnTestConn').addEventListener('click', testConnection);
    $('#btnChartApply').addEventListener('click', applyChartEdits);
    $('#btnChartClose').addEventListener('click', closeChartModal);
    $('#btnClearLog').addEventListener('click', () => { state.log = []; renderLog(); });
    $$('[data-zoom]').forEach((b) => b.addEventListener('click', () => {
      setZoom(state.zoom + (b.getAttribute('data-zoom') === '+' ? 0.1 : -0.1));
    }));
    $$('.mobile-tab').forEach((b) => b.addEventListener('click', () => setMobileView(b.getAttribute('data-view'))));
    $$('[data-sample]').forEach((b) => b.addEventListener('click', () => {
      promptEl.value = b.getAttribute('data-sample');
      promptEl.focus();
      if (window.innerWidth < 900) setMobileView('panel');
    }));

    // modal backdrop / esc
    $$('.modal').forEach((m) => m.addEventListener('click', (e) => {
      if (e.target === m) {
        m.classList.remove('open');
        m.setAttribute('aria-hidden', 'true');
      }
    }));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        $$('.modal.open').forEach((m) => { m.classList.remove('open'); m.setAttribute('aria-hidden', 'true'); });
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') {
        e.preventDefault(); toggleEdit();
      }
    });

    // inline edit persistence
    reportEl.addEventListener('input', (e) => {
      const target = e.target.closest('[data-edit-id]');
      if (!target || !state.editing) return;
      setByPath(target.getAttribute('data-edit-id'), target.innerText.replace(/\u00a0/g, ' ').trim());
      persistReport();
    });
    reportEl.addEventListener('paste', (e) => {
      if (!state.editing) return;
      e.preventDefault();
      const text = (e.clipboardData || window.clipboardData).getData('text/plain');
      document.execCommand('insertText', false, text);
    });

    window.addEventListener('resize', debounce(() => { applyZoom(); drawAllCharts(); }, 160));
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { if (state.report) drawAllCharts(); });
    }
    window.addEventListener('beforeprint', () => { if (state.report) drawAllCharts(); });

    logLine('SYSTEM', 'EQUITY RESEARCH STUDIO 준비 완료 · 스마트 내장 엔진 + Live AI', 'sys');
    if (window.innerWidth < 900) setMobileView('panel');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  // 테스트/디버그용 핸들
  window.__ERS = { state, runPipeline, renderReport, drawAllCharts, exportDocx, setByPath, setEditing: toggleEdit };
})();
