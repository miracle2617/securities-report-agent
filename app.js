/* ==========================================================================
   PICKLE SECURITIES · EQUITY RESEARCH STUDIO
   app.js — UI · 4-agent pipeline · Canvas charts · graph & image studio
   · 국내/해외(통화·단위) 자동 표시 · 6섹션 리포트 · 인텔리전스 카드
   · 참고 자료(붙여넣기/파일) 반영 · 차트·그림 편집 → DOCX/PDF 반영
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
    try { localStorage.setItem(key, JSON.stringify(obj)); return true; }
    catch (e) { return false; }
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
    report: 'ers:report:v2',
    base: 'ers:base:v2',
    state: 'ers:state:v2',
    api: 'ers:api:v2',
    material: 'ers:material:v2'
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
    api: { key: '', base: 'https://api.openai.com/v1', model: 'gpt-4o-mini', webSearch: false },
    material: { text: '', files: [], chars: 0 },
    agentStatus: ['idle', 'idle', 'idle', 'idle'],
    agentStep: [0, 0, 0, 0],
    startedAt: 0
  };

  /* --------------------------------------------------------------- elements */
  let reportEl, stageScroll, promptEl, logEl, agentsEl, progressEl, pipeStatusEl, emptyEl;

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
      const w = Math.max(240, Math.round(rect.width || canvas.parentElement.clientWidth || 600));
      const h = Math.max(140, Math.round(rect.height || w * 0.34));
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
      if (!canvas || !data) return;
      const { ctx, w, h } = Charts.setup(canvas);
      const st = data.style || {};
      if (type === 'annual') Charts.annual(ctx, w, h, data, st);
      else if (type === 'segments') Charts.segments(ctx, w, h, data, st);
      else if (type === 'peers') Charts.peers(ctx, w, h, data, st);
    },

    /* ---------- ① 연간 매출 + 영업이익률 (combo / bar / line) ---------- */
    annual(ctx, w, h, d, st) {
      const type = st.type || 'combo';
      const barColor = st.barColor || '#26405F';
      const barColor2 = st.barColor2 || '#0F172A';
      const lineColor = st.lineColor || COL.gold;
      const usdAxis = String(d.unit || '').charAt(0) === '$';
      const pad = { l: w < 420 ? (usdAxis ? 46 : 40) : (usdAxis ? 66 : 54), r: w < 420 ? 40 : 50, t: 34, b: 30 };
      const pw = w - pad.l - pad.r;
      const ph = h - pad.t - pad.b;
      const rev = d.revenue || [];
      const opm = d.opm || [];
      const n = rev.length || 5;
      const max = Charts.niceMax(Math.max.apply(null, rev.concat([1])) * 1.14);
      const maxOpm = Charts.niceMax(Math.max.apply(null, opm.concat([1])) * 1.25);

      ctx.strokeStyle = COL.grid; ctx.lineWidth = 1;
      ctx.fillStyle = COL.muted; ctx.font = Charts.font(9.5, 500); ctx.textAlign = 'right';
      for (let i = 0; i <= 4; i++) {
        const y = pad.t + (ph * i) / 4;
        ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
        ctx.fillText(H.chartMoney(max - (max * i) / 4, d.unit), pad.l - 7, y);
      }

      const band = pw / n;
      const bw = Math.min(52, band * 0.42);

      if (type !== 'line') {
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
            ctx.fillStyle = i === n - 3 ? barColor2 : barColor;
            ctx.fillRect(x, y, bw, bh);
          }
          if (st.showValues !== false) {
            const tall = bh > 30;
            ctx.fillStyle = forecast ? '#34506F' : '#FFFFFF';
            ctx.font = Charts.font(w < 420 ? 9 : 10.5, 700); ctx.textAlign = 'center';
            ctx.fillText(H.chartMoney(v, d.unit), x + bw / 2, tall ? y + bh - 13 : y - 10);
          }
        });
      }

      ctx.fillStyle = COL.slate; ctx.font = Charts.font(9.5, 600); ctx.textAlign = 'center';
      (d.years || []).forEach((label, i) => {
        ctx.fillText(label, pad.l + band * i + band / 2, pad.t + ph + 16);
      });

      const xAt = (i) => pad.l + band * i + band / 2;
      const yAt = (v) => pad.t + ph - (v / maxOpm) * ph;

      if (type === 'line') {
        ctx.strokeStyle = barColor2; ctx.lineWidth = 1.8;
        ctx.beginPath();
        rev.forEach((v, i) => { i ? ctx.lineTo(xAt(i), pad.t + ph - (v / max) * ph) : ctx.moveTo(xAt(i), pad.t + ph - (v / max) * ph); });
        ctx.stroke();
        rev.forEach((v, i) => {
          const x = xAt(i), y = pad.t + ph - (v / max) * ph;
          ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = '#fff'; ctx.fill();
          ctx.strokeStyle = barColor2; ctx.lineWidth = 2; ctx.stroke();
          if (st.showValues !== false) {
            ctx.fillStyle = barColor2; ctx.font = Charts.font(w < 420 ? 8.5 : 9.5, 700); ctx.textAlign = 'center';
            ctx.fillText(H.chartMoney(v, d.unit), x, y + 15);
          }
        });
      }

      if (type !== 'bar') {
        ctx.strokeStyle = lineColor; ctx.lineWidth = 1.8; ctx.lineJoin = 'round';
        ctx.beginPath();
        opm.forEach((v, i) => { i ? ctx.lineTo(xAt(i), yAt(v)) : ctx.moveTo(xAt(i), yAt(v)); });
        ctx.stroke();
        opm.forEach((v, i) => {
          ctx.beginPath(); ctx.arc(xAt(i), yAt(v), 3.4, 0, Math.PI * 2);
          ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = lineColor; ctx.lineWidth = 2; ctx.stroke();
          if (st.showValues !== false) {
            const pct = (Math.round(v * 10) / 10) + '%';
            ctx.font = Charts.font(w < 420 ? 9 : 10, 700); ctx.textAlign = 'center';
            const tw = ctx.measureText(pct).width;
            ctx.fillStyle = 'rgba(255,255,255,.86)';
            ctx.fillRect(xAt(i) - tw / 2 - 3, yAt(v) - 21, tw + 6, 14);
            ctx.fillStyle = lineColor;
            ctx.fillText(pct, xAt(i), yAt(v) - 12);
          }
        });
      }

      ctx.save();
      ctx.translate(w - 12, pad.t + ph / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = type === 'bar' ? COL.muted : lineColor;
      ctx.font = Charts.font(8.5, 600); ctx.textAlign = 'center';
      ctx.fillText('영업이익률(%)', 0, 0);
      ctx.restore();

      /* legend */
      const lx = pad.l, ly = 14;
      ctx.textAlign = 'left';
      if (type !== 'line') {
        ctx.fillStyle = barColor; ctx.fillRect(lx, ly - 4, 10, 8);
        ctx.fillStyle = COL.slate; ctx.font = Charts.font(9, 600);
        ctx.fillText('매출액', lx + 15, ly);
      } else {
        ctx.strokeStyle = barColor2; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 14, ly); ctx.stroke();
        ctx.fillStyle = COL.slate; ctx.font = Charts.font(9, 600);
        ctx.fillText('매출액', lx + 19, ly);
      }
      if (type !== 'bar') {
        const off = type === 'line' ? 84 : 66;
        ctx.strokeStyle = lineColor; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(lx + off, ly); ctx.lineTo(lx + off + 18, ly); ctx.stroke();
        ctx.fillStyle = lineColor;
        ctx.fillText('영업이익률', lx + off + 23, ly);
      }
      if (type !== 'line') {
        const off = type === 'bar' ? 84 : 154;
        ctx.fillStyle = '#E7EDF6';
        ctx.fillRect(lx + off, ly - 5, 12, 9);
        Charts.hatch(ctx, lx + off, ly - 5, 12, 9, '#9FB3CB');
        ctx.strokeStyle = '#9FB3CB'; ctx.lineWidth = 0.8;
        ctx.strokeRect(lx + off + 0.5, ly - 4.5, 11, 8);
        ctx.fillStyle = COL.slate;
        ctx.fillText('추정', lx + off + 17, ly);
      }
    },

    /* ---------- ② 부문 비중 (donut / pie / bar) ---------- */
    segments(ctx, w, h, d, st) {
      const type = st.type || 'donut';
      const pal = (st.palette && st.palette.length ? st.palette : Charts.palette);
      const values = d.values || [];
      const labels = d.labels || [];
      const total = values.reduce((a, b) => a + b, 0) || 1;

      if (type === 'bar') {
        const rows = labels.length || 1;
        const pad = { l: w < 420 ? 96 : 120, r: w < 420 ? 46 : 64, t: 12, b: 12 };
        const pw = w - pad.l - pad.r;
        const rowH = (h - pad.t - pad.b) / rows;
        const max = Charts.niceMax(Math.max.apply(null, values.concat([1])) * 1.05);
        labels.forEach((l, i) => {
          const bh = Math.min(20, rowH * 0.56);
          const y = pad.t + rowH * i + (rowH - bh) / 2;
          const bw = Math.max(2, (values[i] / max) * pw);
          ctx.fillStyle = pal[i % pal.length];
          ctx.fillRect(pad.l, y, bw, bh);
          ctx.fillStyle = COL.ink; ctx.font = Charts.font(9.2, 600); ctx.textAlign = 'right';
          const label = l.length > 12 ? l.slice(0, 12) + '…' : l;
          ctx.fillText(label, pad.l - 8, y + bh / 2);
          const pct = ((values[i] / total) * 100).toFixed(1) + '%';
          ctx.font = Charts.font(9.2, 700);
          if (pad.l + bw + 44 > w) {
            ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,.92)';
            ctx.fillText(pct, pad.l + bw - 6, y + bh / 2);
          } else {
            ctx.textAlign = 'left'; ctx.fillStyle = COL.slate;
            ctx.fillText(pct, pad.l + bw + 6, y + bh / 2);
          }
        });
        return;
      }

      const wide = w >= 520;
      const cx = wide ? Math.min(w * 0.3, h * 0.62 + 30) : w / 2;
      const cy = wide ? h / 2 : Math.max(58, Math.min(h * 0.33, w * 0.30));
      const r = wide ? Math.min(h / 2 - 18, w * 0.22) : Math.max(38, Math.min(w * 0.24, h * 0.28));
      const inner = type === 'pie' ? 0 : r * 0.62;

      let angle = -Math.PI / 2;
      values.forEach((v, i) => {
        const a = (v / total) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, angle, angle + a);
        ctx.closePath();
        ctx.fillStyle = pal[i % pal.length];
        ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
        angle += a;
      });
      if (inner > 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, inner, 0, Math.PI * 2);
        ctx.fillStyle = '#fff'; ctx.fill();
        ctx.textAlign = 'center';
        ctx.fillStyle = COL.ink; ctx.font = Charts.font(wide ? 15 : 14, 800);
        ctx.fillText(d.total || '', cx, cy - 7);
        ctx.fillStyle = COL.muted; ctx.font = Charts.font(8.8, 500);
        ctx.fillText(d.totalLabel || '', cx, cy + 10);
      }

      const items = labels.map((l, i) => ({ label: l, value: values[i], pct: (values[i] / total) * 100, color: pal[i % pal.length] }));
      if (wide) {
        const lx = Math.max(cx + r + 26, w * 0.55);
        const startY = h / 2 - (items.length * 22) / 2 + 11;
        items.forEach((it, i) => {
          const y = startY + i * 22;
          ctx.fillStyle = it.color;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(lx, y - 4, 8, 8, 2); else ctx.rect(lx, y - 4, 8, 8);
          ctx.fill();
          ctx.textAlign = 'left';
          ctx.fillStyle = COL.ink; ctx.font = Charts.font(9.5, 600);
          ctx.fillText(it.label, lx + 14, y);
          if (st.showPct !== false) {
            ctx.textAlign = 'right';
            ctx.fillStyle = COL.slate; ctx.font = Charts.font(9.5, 700);
            ctx.fillText(it.pct.toFixed(1) + '%', w - 6, y);
          }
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

    /* ---------- ③ 동종업계 PER·PBR (dual / per / pbr) ---------- */
    peers(ctx, w, h, d, st) {
      const type = st.type || 'dual';
      const labels = d.labels || [];
      const rows = labels.length || 5;
      const barColor = st.barColor || '#B7C4D6';
      const hiColor = st.highlightColor || COL.gold;
      const pad = { l: w < 430 ? 70 : 96, r: 14, t: 34, b: 28 };
      const gap = 16;
      const both = type === 'dual';
      const panels = both ? [d.per || [], d.pbr || []] : [type === 'pbr' ? (d.pbr || []) : (d.per || [])];
      const titles = both ? ['PER (배)', 'PBR (배)'] : [type === 'pbr' ? 'PBR (배)' : 'PER (배)'];
      const pw = (w - pad.l - pad.r - (both ? gap : 0)) / panels.length;
      const ph = h - pad.t - pad.b;
      const rowH = ph / rows;
      const highlight = typeof d.highlight === 'number' ? d.highlight : 0;

      ctx.fillStyle = '#FBF4E4';
      ctx.fillRect(0, pad.t + rowH * highlight + rowH * 0.06, w, rowH * 0.88);

      labels.forEach((l, i) => {
        const y = pad.t + rowH * i + rowH / 2;
        ctx.textAlign = 'left';
        ctx.fillStyle = i === highlight ? COL.ink : COL.slate;
        ctx.font = Charts.font(w < 430 ? 8.6 : 9.5, i === highlight ? 800 : 600);
        let label = l;
        if (label.length > 11) label = label.slice(0, 11) + '…';
        ctx.fillText(label, 4, y);
      });

      panels.forEach((vals, p) => {
        const x0 = pad.l + p * (pw + gap);
        const max = Charts.niceMax(Math.max.apply(null, vals.concat([1])) * 1.16);
        ctx.textAlign = 'left';
        ctx.fillStyle = COL.slate; ctx.font = Charts.font(9, 700);
        ctx.fillText(titles[p], x0, 16);
        ctx.strokeStyle = COL.grid; ctx.lineWidth = 1;
        for (let k = 0; k <= 2; k++) {
          const x = x0 + (pw * k) / 2;
          ctx.beginPath(); ctx.moveTo(x, pad.t - 4); ctx.lineTo(x, pad.t + ph); ctx.stroke();
          ctx.fillStyle = COL.muted; ctx.font = Charts.font(8, 500); ctx.textAlign = 'center';
          ctx.fillText((Math.round((max * k) / 2 * 10) / 10).toString(), x, pad.t + ph + 14);
        }
        vals.forEach((v, i) => {
          const bh = Math.min(16, rowH * 0.42);
          const y = pad.t + rowH * i + (rowH - bh) / 2;
          const bw = Math.max(2, (v / max) * pw);
          ctx.fillStyle = i === highlight ? hiColor : barColor;
          ctx.fillRect(x0, y, bw, bh);
          if (st.showValues !== false) {
            ctx.fillStyle = i === highlight ? hiColor : '#5A6A80';
            ctx.font = Charts.font(9, i === highlight ? 800 : 600);
            ctx.textAlign = 'left';
            const txt = both ? (p === 0 ? v.toFixed(1) : v.toFixed(2)) : (type === 'pbr' ? v.toFixed(2) : v.toFixed(1));
            ctx.fillText(txt, Math.min(x0 + bw + 4, x0 + pw - 22), y + bh / 2);
          }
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

  const ccyOf = (r) => (r && r.company && r.company.currency) || 'KRW';

  function badgeFor(r) {
    if (r.mode === 'live') return '<span class="data-badge live">LIVE AI · ' + esc(r.model || 'API') + '</span>';
    if (r.material) return '<span class="data-badge mat">' + esc(r.dataBadge || '참고 자료 반영') + '</span>';
    if (r.isPreset) return '<span class="data-badge">프리셋 검증 데이터</span>';
    return '<span class="data-badge sim">내장 시뮬레이션 데이터</span>';
  }

  const TYPE_CLASS = { '외신': 'g', '공시': 'f', '뉴스': 'n', '컨퍼런스콜': 'c', '자료': 's' };

  function renderReport(preserveScroll) {
    const r = state.report;
    if (!r) return;
    const c = r.company;
    const ccy = ccyOf(r);
    const scrollTop = preserveScroll && stageScroll ? stageScroll.scrollTop : 0;

    const metrics = [
      ['목표주가', H.price(c.target, ccy), 'company.target'],
      ['현재가', H.price(c.price, ccy), 'company.price'],
      ['상승여력', '+' + H.fmt(c.upside, 1) + '%', 'company.upside'],
      ['시가총액', c.marketCap || '—', 'company.marketCap'],
      ['PER (E)', H.fmt(c.per, 1) + '배', 'company.per'],
      ['PBR', H.fmt(c.pbr, 2) + '배', 'company.pbr'],
      ['EV/EBITDA', H.fmt(c.evEbitda, 1) + '배', 'company.evEbitda'],
      ['배당수익률', c.dividend || '—', 'company.dividend']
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

    const figState = { no: 1 };
    function chartFig(key, title, source, pathTitle, pathSource) {
      const no = figState.no++;
      return '<figure class="r-fig" data-fig="' + key + '">' +
        '<div class="r-fig-head"><span class="r-fig-no">그림 ' + no + '</span>' +
        '<strong>' + ed(pathTitle, title, 'span') + '</strong>' +
        '<span class="r-fig-unit">' + ed(pathSource, source || '', 'span') + '</span></div>' +
        '<div class="chart-wrap chart-' + key + '"><canvas data-chart="' + key + '" aria-label="' + esc(title) + '"></canvas></div>' +
        '</figure>';
    }

    /* 그림 1(매출 차트)은 섹션보다 먼저 번호를 잡아야 순서가 맞는다 */
    const annualFig = chartFig('annual', r.chart1.title, (r.chart1.unit ? r.chart1.unit + ' · ' : '') + (r.chart1.source || ''), 'chart1.title', 'chart1.source');

    function tableBlock(tbl, kind, caption, unitLabel) {
      if (!tbl) return '';
      const head = tbl.columns.map((col) => '<th>' + esc(col) + '</th>').join('');
      const body = tbl.rows.map((row, ri) => (
        '<tr' + (ri === 0 && kind === 'peer' ? ' class="emphasis"' : '') + '>' +
        row.map((v, ci) => '<td' + (ci === 0 ? ' class="name"' : '') + '>' +
          ed(kind + 'Table.rows.' + ri + '.' + ci, v) + '</td>').join('') + '</tr>'
      )).join('');
      return '<div class="r-tableblock">' +
        '<div class="r-tablecap"><span>' + esc(caption) + '</span><span>' + esc(unitLabel || '2026E 기준') + '</span></div>' +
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

    function risksBlock() {
      if (!r.risks || !r.risks.length) return '';
      const risks = r.risks.map((k, i) => (
        '<div class="r-risk"><span class="r-risk-no">R' + (i + 1) + '</span><div>' +
        '<strong>' + ed('risks.' + i + '.title', k.title) + '</strong>' +
        '<p>' + ed('risks.' + i + '.body', k.body) + '</p></div></div>'
      )).join('');
      return '<div class="r-riskblock in-section"><div class="r-block-head"><h2>주요 리스크</h2><span>Key Risks</span></div>' +
        '<div class="r-risks">' + risks + '</div></div>';
    }

    function intelBlock() {
      const intel = r.intel || { items: [] };
      if (!intel.items || !intel.items.length) return '';
      const cards = intel.items.map((it, i) => {
        const cls = TYPE_CLASS[it.type] || 'n';
        return '<article class="r-intel t-' + cls + '">' +
          '<div class="r-intel-top">' +
            '<span class="r-intel-badge">' + esc(it.type) + '</span>' +
            '<span class="r-intel-src">' + ed('intel.items.' + i + '.source', it.source || '') + '</span>' +
            '<span class="r-intel-date">' + ed('intel.items.' + i + '.date', it.date || '') + '</span>' +
            (it.demo ? '<span class="r-intel-demo">예시</span>' : '') +
          '</div>' +
          '<h3>' + ed('intel.items.' + i + '.title', it.title) + '</h3>' +
          '<p class="r-intel-sum">' + ed('intel.items.' + i + '.summary', it.summary) + '</p>' +
          '<p class="r-intel-imp"><b>시사점</b> ' + ed('intel.items.' + i + '.implication', it.implication || '') + '</p>' +
        '</article>';
      }).join('');
      return '<div class="r-intel-grid">' + cards + '</div>';
    }

    function matrixBlock() {
      const m = r.matrix;
      if (!m) return '';
      const head = m.columns.map((col) => '<th>' + esc(col) + '</th>').join('');
      const body = m.rows.map((row, ri) => '<tr>' + row.map((v, ci) => '<td' +
        (ci === 0 ? ' class="name"' : '') + '>' + esc(v) + '</td>').join('') + '</tr>').join('');
      return '<div class="r-tableblock"><div class="r-tablecap"><span>표. 경쟁력 매트릭스</span><span>순위 기반 5점 척도</span></div>' +
        '<div class="r-table-scroll"><table class="r-table matrix"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>' +
        '<div class="r-tablenote">' + esc(m.note || '') + '</div></div>';
    }

    function figuresFor(key) {
      const list = (r.figures || []).map((f, idx) => ({ f, idx })).filter((x) => (x.f.sectionKey || 'company') === key);
      return list.map((x) => {
        const no = figState.no++;
        const width = x.f.width || 100;
        return '<figure class="r-fig r-userfig" data-fig="user-' + x.idx + '" style="width:' + width + '%">' +
          '<img src="' + esc(x.f.dataUrl) + '" alt="' + esc(x.f.caption || '첨부 그림') + '">' +
          '<figcaption><span class="r-fig-no">그림 ' + no + '</span> ' + ed('figures.' + x.idx + '.caption', x.f.caption || '') + '</figcaption>' +
          '</figure>';
      }).join('');
    }

    function blockHTML(block, sec) {
      if (block.chart === 'segments') return chartFig('segments', r.segments.title || '사업부문별 매출 비중', r.segments.source || r.segments.note || '', 'segments.title', 'segments.source');
      if (block.chart === 'peers') return chartFig('peers', r.peers.title, r.peers.source, 'peers.title', 'peers.source');
      if (block.table === 'product') return tableBlock(r.productTable, 'product', '표 1 · 제품·사업 포트폴리오', ccy === 'USD' ? '단위: USD' : '2026E 기준');
      if (block.table === 'peers') return tableBlock(r.peerTable, 'peer', '표 2 · 동종업계 비교', ccy === 'USD' ? '단위: USD·배·%' : '단위: 원·배·%');
      if (block.table === 'matrix') return matrixBlock();
      if (block.table === 'growth') return tableBlock(r.growthTable, 'growth', '표 3 · 성장 동력', '기여도 추정');
      if (block.table === 'material') return r.materialTable ? tableBlock(r.materialTable, 'material', '표 4 · 첨부 자료 요약', '원문 추출') : '';
      if (block.valuation) return valuationBlock(r.valuation);
      if (block.risks) return risksBlock();
      if (block.intel) return intelBlock();
      return '';
    }

    const sections = (r.sections || []).map((sec) => {
      const paras = (sec.paragraphs || []).map((p, pi) => {
        const si = r.sections.indexOf(sec);
        return '<p class="r-p">' + ed('sections.' + si + '.paragraphs.' + pi, p) + '</p>';
      }).join('');
      const si = r.sections.indexOf(sec);
      const bullets = (sec.bullets || []).map((b, bi) => (
        '<li><span class="r-bullet-k">' + ed('sections.' + si + '.bullets.' + bi + '.0', b[0]) + '</span>' +
        '<span class="r-bullet-v">' + ed('sections.' + si + '.bullets.' + bi + '.1', b[1]) + '</span></li>'
      )).join('');
      const blocks = (sec.blocks || []).map((b) => blockHTML(b, sec)).join('') + figuresFor(sec.key);

      return '<section class="r-section' + (sec.emphasis ? ' emphasis' : '') + '" data-sec="' + si + '" data-key="' + sec.key + '">' +
        '<div class="r-sec-head"><span class="r-sec-no">' + ed('sections.' + si + '.no', sec.no) + '</span>' +
        '<div><span class="r-sec-kicker">' + ed('sections.' + si + '.kicker', sec.kicker || '') + '</span>' +
        '<h2>' + ed('sections.' + si + '.title', sec.title, 'span') + '</h2></div>' +
        (sec.emphasis ? '<span class="r-sec-focus">FOCUS</span>' : '') + '</div>' +
        '<p class="r-lead">' + ed('sections.' + si + '.lead', sec.lead || '') + '</p>' +
        (paras ? '<div class="r-cols">' + paras + '</div>' : '') +
        (bullets ? '<ul class="r-bullets">' + bullets + '</ul>' : '') +
        blocks +
        '</section>';
    }).join('');

    const notice = r.sourceNotice ? (
      '<div class="r-notice ' + esc(r.sourceNotice.kind || 'sim') + '">' +
        '<span class="r-notice-tag">' + (r.sourceNotice.kind === 'live' ? 'LIVE AI' : r.sourceNotice.kind === 'material' ? '자료 반영' : 'DATA NOTICE') + '</span>' +
        '<p>' + ed('sourceNotice.text', r.sourceNotice.text) + '</p>' +
      '</div>'
    ) : '';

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
            '<span class="r-co-code">' + ed('company.ticker', c.ticker || c.code) + '</span>' +
            '<span class="r-co-market">' + (c.market && c.market !== '—' ? esc(c.market) + ' · ' : '') + esc(c.sector) + '</span>' +
            '<span class="r-co-ccy">' + (ccy === 'USD' ? 'USD' : 'KRW') + '</span>' + badgeFor(r) +
            (r.intentLabel ? '<span class="r-intent-chip">' + esc(r.intentLabel) + '</span>' : '') + '</div>' +
            '<div class="r-rating"><span class="r-rating-label">투자의견</span>' +
            '<span class="r-rating-badge ' + (String(c.rating).toUpperCase() === 'BUY' ? 'buy' : 'hold') + '">' + ed('company.rating', c.rating) + '</span></div>' +
          '</div>' +
          '<h1 class="r-headline">' + ed('headline', r.headline) + '</h1>' +
          '<p class="r-subhead">' + ed('subhead', r.subhead) + '</p>' +
        '</div>' +
        '<div class="r-strip">' + metrics.map((m) => (
          '<div class="r-strip-cell"><span>' + esc(m[0]) + '</span><strong>' + ed(m[2], m[1]) + '</strong></div>'
        )).join('') + '</div>' +
        notice +
        '<div class="r-deck">' + ed('deck', r.deck) + '</div>' +
        '<section class="r-invest">' +
          '<div class="r-invest-head"><span class="r-eyebrow">INVESTMENT SUMMARY</span><span class="r-invest-sub">' + esc(r.analyst) + '</span></div>' +
          '<div class="r-points">' + points + '</div>' +
        '</section>' +
        '<section class="r-keyblock">' +
          '<div class="r-block-head"><h2>핵심 재무지표</h2><span>' + (ccy === 'USD' ? 'USD · FY 기준' : '연결 기준 · 2026F~2027F 추정') + '</span></div>' +
          '<div class="r-table-scroll"><table class="r-table key"><thead><tr><th class="corner">구분</th>' + ktHead + '</tr></thead><tbody>' + ktRows + '</tbody></table></div>' +
          '<div class="r-tablenote">' + esc(kt.note) + '</div>' +
        '</section>' +
        annualFig +
        sections +
        '<section class="r-conclusion"><span class="r-eyebrow">CONCLUSION</span>' +
          '<h2>' + ed('conclusion.title', r.conclusion.title) + '</h2>' +
          '<p>' + ed('conclusion.body', r.conclusion.body) + '</p></section>' +
        '<footer class="r-footer">' +
          '<div class="r-disc"><strong>Compliance Notice</strong>' +
          '<p>본 자료는 PICKLE SECURITIES EQUITY RESEARCH STUDIO가 생성한 참고 자료이며, 특정 종목의 매수·매도를 권유하는 투자자문이 아닙니다. ' +
          '표시된 재무 수치와 목표주가는 내장 데이터 및 추정치로 실제 공시·컨센서스와 다를 수 있습니다. 투자 판단과 그 결과에 대한 책임은 투자자 본인에게 있습니다.</p>' +
          '<div class="r-foot-line"><span>© 2026 PICKLE SECURITIES RESEARCH</span><span>' + esc(c.name) + ' (' + esc(c.ticker || c.code) + ') · ' + c.rating + ' · 목표주가 ' + H.price(c.target, ccy) + '</span><span>1 / 1</span></div></div>' +
        '</footer>' +
      '</div>';

    reportEl.innerHTML = html;
    reportEl.hidden = false;
    emptyEl.hidden = true;
    applyEditMode();
    requestAnimationFrame(() => {
      reportEl.classList.add('reveal');
      drawAllCharts();
      if (preserveScroll && stageScroll) stageScroll.scrollTop = scrollTop;
    });
    $('#reportMeta').textContent = c.name + ' (' + (c.ticker || c.code) + ') · ' + (r.intentLabel || '') + ' · ' + c.rating;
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

  const redrawCharts = debounce(drawAllCharts, 160);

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
      const ok = save(LS.report, state.report);
      if (!ok) toast('편집 내용이 커서 자동 저장이 되지 않았습니다. DOCX로 내보내 보관하세요.', 'warn', 4200);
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
    saveState();
    toast(state.editing ? '편집 모드를 켰습니다. 제목·본문·표 숫자·인텔 카드를 눌러 고치세요.' : '편집 모드를 껐습니다. 수정 내용은 자동 저장됩니다.', '', 3200);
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
    state.agentStep[i] = $$('li.done', el).length;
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
    if (state.log.length > 320) state.log.shift();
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
      '프롬프트 수신 · 기업/티커/시장(KRX·US)/의도 파싱',
      '기업 개요 · 사업부문 · 제품 라인업 구조화',
      '외신 · 공시 · 뉴스 · 컨퍼런스 콜 추출',
      '산업 전망 및 리스크 4종 도출'
    ],
    [
      '손익계산서 5개년 정규화 (통화 단위 자동)',
      '수익성·안정성 비율 산출 (OPM·ROE·부채비율)',
      '멀티플 산출 (PER·PBR·EV/EBITDA)',
      '국내·글로벌 피어 경쟁력 매트릭스'
    ],
    [
      '차트 3종 스펙·축·범례 설계',
      '매출·이익률 복합 차트 렌더링 (2x DPI)',
      '부문 비중·피어 멀티플 차트 렌더링',
      '표 정렬·음영·각주 조판'
    ],
    [
      '의도별 섹션 구성·순서·강조점 설계',
      'Investment Summary · A4 그리드 점검',
      '출처 고지 · 데이터 배지 검수',
      '최종 리포트 조립 및 검수 완료'
    ]
  ];

  function materialPayload() {
    if (!state.material.text.trim()) return null;
    return {
      text: state.material.text,
      files: state.material.files,
      chars: state.material.text.length
    };
  }

  async function runPipeline() {
    if (state.running) return;
    const prompt = promptEl.value.trim();
    if (!prompt) {
      toast('프롬프트를 입력해 주세요. 예: "NVIDIA(NVDA) 밸류에이션 리포트"', 'warn');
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
    saveState();

    const runBtn = $('#btnRun');
    runBtn.disabled = true;
    runBtn.classList.add('running');
    runBtn.querySelector('.run-label').textContent = '에이전트 실행 중…';
    resetPipeline();
    pipeStatusEl.textContent = '실행 중';
    logLine('SYSTEM', '리포트 생성 세션 시작 · mode=' + (state.mode === 'live' ? 'LIVE AI(' + state.api.model + ')' : 'SMART ENGINE'), 'sys');
    logLine('PROMPT', prompt, 'prompt');
    if (state.material.text.trim()) {
      logLine('REFERENCE', '참고 자료 ' + (state.material.files.length || 0) + '건 · ' + H.fmt(state.material.text.length) + '자 로드', 'ok');
    }

    const parsed = SRS.parsePrompt(prompt);
    logLine('SYSTEM', '파싱 결과 · 기업=' + parsed.name + (parsed.ticker ? ' / 티커=' + parsed.ticker : parsed.code ? ' / 코드=' + parsed.code : '') +
      ' / 시장=' + (parsed.market || (parsed.isForeign ? 'US' : 'KRX')) + ' / 통화=' + parsed.currency +
      ' / 의도=' + (SRS.INTENTS[parsed.intent] || SRS.INTENTS.full).label + (parsed.focus.length ? ' / 초점=' + parsed.focus.join(',') : ''), 'sys');
    toast('4개 에이전트가 역할을 나눠 리포트를 만들고 있습니다.', '', 2600);

    const material = materialPayload();
    let built = null;
    try {
      if (state.mode === 'live') {
        built = await runLive(prompt, parsed, material);
      } else {
        built = { report: SRS.buildReport(prompt, 'smart', material).report };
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

    if (state.mode !== 'live') {
      for (let i = 0; i < SRS.AGENTS.length; i++) {
        setAgent(i, 'running');
        const t0 = Date.now();
        for (let j = 0; j < 4; j++) {
          const li = $('#agent-' + i + ' li[data-step="' + j + '"]');
          if (li) li.classList.add('active');
          logLine(SRS.AGENTS[i].no + ' ' + SRS.AGENTS[i].name, AGENT_LINES[i][j] + ' …', '');
          await sleep(180 + Math.random() * 170);
          setStep(i, j, true);
          if (li) li.classList.remove('active');
          if (i === 2 && j === 0) {
            state.report = built.report;
            state.baseReport = JSON.parse(JSON.stringify(built.report));
            renderReport();
          }
        }
        setAgent(i, 'done');
        const el = $('#agent-' + i);
        if (el) $('[data-time]', el).textContent = ((Date.now() - t0) / 1000).toFixed(1) + 's';
        logLine(SRS.AGENTS[i].no, '산출물 ' + SRS.AGENTS[i].artifacts.length + '종 생성 완료', 'ok');
        await sleep(120);
      }
    } else {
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
    logLine('SYSTEM', '리포트 완성 · ' + report.company.name + ' (' + (report.company.ticker || report.company.code) + ') · ' +
      report.sections.length + '섹션 · 인텔 ' + (report.intel ? report.intel.items.length : 0) + '건 · ' + secs + 's', 'ok');
    toast('리포트가 완성됐습니다. 섹션 순서·차트·그림을 편집하고 DOCX·PDF로 저장하세요.', 'ok', 4200);
    $('#btnEdit').disabled = false;
    $('#btnDocx').disabled = false;
    $('#btnPdf').disabled = false;
    $('#btnStudio').disabled = false;
    if (window.innerWidth < 900) setMobileView('report');
    if (stageScroll) stageScroll.scrollTop = 0;
  }

  /* ================================================================ LIVE AI */
  const LIVE_SYSTEM = {
    analyst:
      '당신은 한국 증권사 리서치센터의 수석 애널리스트입니다. 기업·산업·제품을 분석하고, 외신 기사·기업 공시(DART/SEC)·뉴스 이슈·컨퍼런스 콜 발언을 수집해 인텔리전스 목록을 만듭니다. ' +
      '웹검색이 가능하면 실제 기사·공시를 근거로 삼고, 불확실한 수치는 추정이라고 표시하세요. 반드시 JSON만 출력하고 한국어로 작성합니다.',
    financial:
      '당신은 증권사 재무·밸류에이션 애널리스트입니다. 5개년 재무 추정, 수익성·안정성, 멀티플, 국내·글로벌 피어 비교를 JSON으로 작성합니다. ' +
      '주어진 통화 단위(예: 억원, $M)를 절대 바꾸지 말고 숫자형으로만 표기하세요.',
    designer:
      '당신은 금융 리포트 차트·표 디자이너입니다. 차트 제목·부제·시리즈·라벨을 JSON으로 정리합니다. 수치는 입력된 값을 그대로 사용합니다.',
    editor:
      '당신은 증권사 수석 에디터입니다. 애널리스트들의 분석을 통합해 6개 섹션(기업·제품·재무·피어·전망·인텔)의 완성된 본문과 결론을 JSON으로 작성합니다.'
  };

  function agentPrompt(kind, ctx) {
    const schemas = {
      analyst: '{"company":{"name":"","ticker":"","market":"","sector":"","price_num":0,"target_num":0,"rating":"BUY","marketCap":"","per":0,"pbr":0,"evEbitda":0,"dividend":""},"headline":"","subhead":"","deck":"","summary":[{"title":"","metric":"","metricLabel":"","body":""}],"company_section":{"paragraphs":["",""],"bullets":[["",""]]},"products_section":{"paragraphs":["",""]},"risks":[{"title":"","body":""}],"intel":[{"type":"외신|공시|뉴스|컨퍼런스콜","date":"YYYY-MM-DD","source":"매체/문서명","title":"","summary":"","implication":""}]}',
      financial: '{"financials":{"years":[],"revenue":[],"op":[],"opm":[],"net":[],"roe":[],"debt":[],"per":[],"pbr":[]},"peers":[{"name":"","per":0,"pbr":0,"opm":0,"marketCap":""}],"valuation":{"method":"","rows":[],"note":""},"growth":[{"driver":"","evidence":"","timing":"","contribution":""}]}',
      designer: '{"segments":{"labels":[],"values":[],"total":"","totalLabel":""},"chart1":{"title":"","subtitle":""},"peersTitle":"","peerSubtitle":""}',
      editor: '{"sections":{"products":{"paragraphs":["",""]},"financial":{"paragraphs":["",""]},"peers":{"paragraphs":["",""]},"outlook":{"paragraphs":["",""]}},"conclusion":{"title":"","body":""},"intel":[{"type":"","date":"","source":"","title":"","summary":"","implication":""}]}'
    };
    return ctx + '\n\n아래 JSON 스키마와 동일한 구조로만 응답하세요. 설명 문장, 코드블록 표시 없이 JSON만 출력합니다.\n' + schemas[kind];
  }

  function parseJson(text) {
    let s = String(text).trim();
    s = s.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    const a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a >= 0 && b > a) s = s.slice(a, b + 1);
    return JSON.parse(s);
  }

  async function chatCall(system, user, payloadExtra) {
    const base = (state.api.base || '').replace(/\/+$/, '');
    const url = base + '/chat/completions';
    const payload = Object.assign({
      model: state.api.model || 'gpt-4o-mini',
      temperature: 0.4,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user }
      ]
    }, payloadExtra || {});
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

  /* OpenAI Responses API (web_search 도구) — 실패하면 chat/completions로 폴백 */
  async function responsesCall(system, user) {
    const base = (state.api.base || '').replace(/\/+$/, '');
    const res = await fetch(base + '/responses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + state.api.key },
      body: JSON.stringify({
        model: state.api.model,
        tools: [{ type: 'web_search' }],
        input: system + '\n\n' + user
      })
    });
    if (!res.ok) throw new Error('Responses HTTP ' + res.status);
    const json = await res.json();
    let text = json.output_text;
    if (!text && Array.isArray(json.output)) {
      text = json.output.map((o) => (o.content || []).map((c) => c.text || '').join('')).join('');
    }
    if (!text) throw new Error('Responses 응답에 텍스트가 없습니다.');
    return parseJson(text);
  }

  async function apiCall(kind, ctx) {
    const model = state.api.model || '';
    const searchy = /search|sonar|online|perplex/i.test(model);
    const system = LIVE_SYSTEM[kind] + (searchy || state.api.webSearch
      ? ' 필요하면 웹을 검색해 최신 기사·공시를 확인하고, source에 매체명과 날짜를 적으세요.'
      : '');
    if (state.api.webSearch && /api\.openai\.com/.test(state.api.base || '')) {
      try {
        const out = await responsesCall(system, agentPrompt(kind, ctx));
        logLine('SYSTEM', '웹검색(Responses API) 응답 수신', 'ok');
        return out;
      } catch (e) {
        logLine('SYSTEM', '웹검색 호출 실패 → chat/completions 폴백: ' + e.message, 'error');
      }
    }
    return chatCall(system, agentPrompt(kind, ctx));
  }

  async function runLive(prompt, parsed, material) {
    const smart = SRS.buildReport(prompt, 'smart', material).report;
    const ccy = smart.company.currency;
    const ctxBase = '기업: ' + parsed.name + (parsed.ticker ? ' (' + parsed.ticker + ')' : parsed.code ? ' (' + parsed.code + ')' : '') +
      '\n시장: ' + (parsed.market || (parsed.isForeign ? 'US' : 'KRX')) + ' / 통화: ' + ccy +
      '\n사용자 요청: ' + prompt +
      '\n리포트 의도: ' + (SRS.INTENTS[parsed.intent] || SRS.INTENTS.full).label +
      '\n업종 추정: ' + parsed.sector +
      '\n초점: ' + (parsed.focus.join(', ') || '전반') +
      '\n기준일: ' + dateStamp(new Date()) +
      '\n재무 단위: ' + (ccy === 'USD' ? 'USD $M' : 'KRW 억원') + ' / 비율은 %' +
      (material ? '\n\n[사용자 첨부 자료 — 이 원문의 사실을 최우선 근거로 사용]\n' + material.text.slice(0, 6000) : '');

    const steps = [['analyst', 0], ['financial', 1], ['designer', 2], ['editor', 3]];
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
        logLine(agent.no + ' ' + agent.name, (j === 0 ? 'API 요청 → ' + state.api.model : j === 1 ? '응답 수신 중 …' : 'JSON 구조 검증 중 …'), '');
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
          await sleep(220);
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

    applyLive(smart, results);
    setStep(3, 3, true);
    return { report: smart };
  }

  function applyLive(report, res) {
    const safe = (v, d) => (v === undefined || v === null || v === '' ? d : v);
    const a = res.analyst || {};
    if (a.company) {
      ['name', 'ticker', 'market', 'sector', 'marketCap', 'rating', 'dividend'].forEach((k) => {
        if (a.company[k]) report.company[k] = a.company[k];
      });
      ['price_num', 'target_num', 'per', 'pbr', 'evEbitda'].forEach((k) => {
        const n = Number(a.company[k]);
        if (isFinite(n) && n > 0) report.company[k === 'price_num' ? 'price' : k === 'target_num' ? 'target' : k] = n;
      });
      report.company.upside = +H.upside(report.company.price, report.company.target).toFixed(1);
    }
    if (a.headline) report.headline = a.headline;
    if (a.subhead) report.subhead = a.subhead;
    if (a.deck) report.deck = a.deck;
    if (Array.isArray(a.summary) && a.summary.length) {
      report.summary = a.summary.slice(0, 3).map((s, i) => ({
        no: s.no || ('0' + (i + 1)),
        title: safe(s.title, report.summary[i] ? report.summary[i].title : ''),
        metric: safe(s.metric, ''), metricLabel: safe(s.metricLabel, ''), body: safe(s.body, '')
      }));
    }
    const secByKey = {};
    (report.sections || []).forEach((s) => { secByKey[s.key] = s; });
    if (a.company_section) {
      if (Array.isArray(a.company_section.paragraphs) && secByKey.company) secByKey.company.paragraphs = a.company_section.paragraphs;
      if (Array.isArray(a.company_section.bullets) && secByKey.company) secByKey.company.bullets = a.company_section.bullets;
    }
    if (a.products_section && Array.isArray(a.products_section.paragraphs) && secByKey.products) {
      secByKey.products.paragraphs = a.products_section.paragraphs;
    }
    if (Array.isArray(a.risks) && a.risks.length) report.risks = a.risks;

    const f = res.financial || {};
    if (f.financials) {
      const fin = f.financials;
      const unitLabel = report.company.currency === 'USD' ? '$M' : '억원';
      const map = [
        ['revenue', '매출액 ' + unitLabel, 0], ['op', '영업이익 ' + unitLabel, 0], ['opm', '영업이익률', 1],
        ['net', '순이익 ' + unitLabel, 0], ['roe', 'ROE', 1], ['debt', '부채비율', 0],
        ['per', 'PER', 1], ['pbr', 'PBR', 2]
      ];
      map.forEach((m) => {
        if (Array.isArray(fin[m[0]]) && fin[m[0]].length >= 5) {
          const row = report.keyTable.rows.find((r) => r.label.indexOf(m[1].split(' ')[0]) === 0);
          if (row) row.values = fin[m[0]].slice(0, 5).map(Number);
        }
      });
      if (Array.isArray(fin.years)) {
        report.keyTable.columns = fin.years.slice(0, 5);
        report.chart1.years = fin.years.slice(0, 5);
      }
      if (Array.isArray(fin.revenue) && Array.isArray(fin.opm)) {
        const max = Math.max.apply(null, fin.revenue);
        const unit = H.autoUnit(max, report.company.currency);
        report.chart1.unit = unit;
        report.chart1.revenue = fin.revenue.slice(0, 5).map((v) => H.toDisplay(Number(v), unit, report.company.currency));
        report.chart1.opm = fin.opm.slice(0, 5).map(Number);
      }
    }
    if (Array.isArray(f.peers) && f.peers.length) {
      const top = f.peers.slice(0, 4);
      report.peers.labels = [report.company.name].concat(top.map((p) => p.name));
      report.peers.per = [report.company.per].concat(top.map((p) => Number(p.per) || 0));
      report.peers.pbr = [report.company.pbr].concat(top.map((p) => Number(p.pbr) || 0));
      report.peers.opm = [Number(f.financials && f.financials.opm ? f.financials.opm[3] : 0)].concat(top.map((p) => Number(p.opm) || 0));
      report.peerTable.rows = report.peers.labels.map((l, i) => [
        l, i === 0 ? report.company.marketCap : (top[i - 1].marketCap || '—'),
        H.fmt(report.peers.per[i], 1), H.fmt(report.peers.pbr[i], 2), H.fmt(report.peers.opm[i], 1) + '%',
        i === 0 ? report.company.dividend : '—'
      ]);
      report.matrix = SRS.buildMatrix(report.peers.labels, report.peers.per, report.peers.pbr, report.peers.opm,
        report.peerTable.rows.map((r2) => r2[1]));
    }
    if (f.valuation) {
      if (f.valuation.method) report.valuation.method = f.valuation.method;
      if (Array.isArray(f.valuation.rows) && f.valuation.rows.length) report.valuation.rows = f.valuation.rows;
      if (f.valuation.note) report.valuation.note = f.valuation.note;
      report.valuation.title = '목표주가 ' + H.price(report.company.target, report.company.currency) + ' 산정 근거';
    }
    if (Array.isArray(f.growth) && f.growth.length) {
      report.growthTable.rows = f.growth.map((g) => [g.driver || '', g.evidence || '', g.timing || '', g.contribution || '']);
    }

    const d = res.designer || {};
    if (d.segments && Array.isArray(d.segments.labels) && Array.isArray(d.segments.values)) {
      report.segments.labels = d.segments.labels;
      report.segments.values = d.segments.values.map(Number);
      report.segments.total = d.segments.total || report.segments.total;
      report.segments.totalLabel = d.segments.totalLabel || report.segments.totalLabel;
    }
    if (d.chart1) {
      if (d.chart1.title) report.chart1.title = d.chart1.title;
      if (d.chart1.subtitle) report.chart1.source = d.chart1.subtitle;
    }
    if (d.peersTitle) report.peers.title = d.peersTitle;
    if (d.peerSubtitle) report.peers.source = d.peerSubtitle;

    const e = res.editor || {};
    if (e.sections) {
      ['products', 'financial', 'peers', 'outlook'].forEach((key) => {
        const s = e.sections[key];
        if (s && Array.isArray(s.paragraphs) && s.paragraphs.length && secByKey[key]) {
          secByKey[key].paragraphs = s.paragraphs;
        }
      });
    }
    if (e.conclusion && e.conclusion.body) {
      report.conclusion.title = e.conclusion.title || report.conclusion.title;
      report.conclusion.body = e.conclusion.body;
    }
    const liveIntel = [].concat(a.intel || [], e.intel || []).filter((x) => x && x.title);
    if (liveIntel.length) {
      report.intel.items = liveIntel.slice(0, 8).map((it) => ({
        type: ['외신', '공시', '뉴스', '컨퍼런스콜', '자료'].indexOf(it.type) >= 0 ? it.type : '뉴스',
        date: it.date || dateStamp(new Date()),
        source: it.source || state.api.model,
        title: it.title,
        summary: it.summary || '',
        implication: it.implication || '',
        demo: false
      }));
    }
    report.mode = 'live';
    report.model = state.api.model;
    report.dataBadge = 'LIVE AI';
    report.sourceNotice = {
      kind: 'live',
      text: 'LIVE AI(' + state.api.model + (state.api.webSearch ? ' · 웹검색' : '') + ')가 생성한 초안입니다. 수치와 인용은 공시·원문으로 검증해야 합니다.'
    };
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
      out[key] = { rid: 'rIdImg' + (idx++), file: map[key], bytes: png.bytes, ratio: png.height / png.width, width: png.width, height: png.height };
    });
    (state.report.figures || []).forEach((f, i) => {
      if (!f.dataUrl) return;
      out['fig' + i] = {
        rid: 'rIdFig' + (i + 1), file: 'figure-' + (i + 1) + (/\.png|image\/png/.test(f.dataUrl.slice(0, 30)) ? '.png' : '.jpg'),
        bytes: dataUrlBytes(f.dataUrl), ratio: (f.h || 1) / (f.w || 1), width: f.w || 1000, height: f.h || 600
      };
    });
    return out;
  }

  function dataUrlBytes(dataUrl) {
    const b64 = String(dataUrl).split(',')[1] || '';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function exportDocx() {
    if (!state.report) { toast('먼저 리포트를 생성해 주세요.'); return; }
    try {
      const images = collectImages();
      const r = state.report;
      const tag = (r.company.ticker || r.company.code || 'CUSTOM').replace(/[\\/:*?"<>|]/g, '');
      const name = (r.company.name + '_' + tag + '_기업분석리포트_' + fileStamp(new Date()) + '.docx').replace(/[\\/:*?"<>|]/g, '');
      const btn = $('#btnDocx');
      btn.classList.add('busy');
      const size = SRS.docx.download(r, images, name);
      setTimeout(() => btn.classList.remove('busy'), 1200);
      logLine('SYSTEM', 'DOCX 내보내기 · ' + name + ' · ' + (size / 1024).toFixed(1) + 'KB · 이미지 ' + Object.keys(images).length + '종', 'ok');
      toast('Word 문서를 저장했습니다 · ' + (size / 1024).toFixed(0) + 'KB (차트·그림 포함)', 'ok', 4200);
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
    $('#apiWebSearch').checked = !!state.api.webSearch;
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
      model: $('#apiModel').value.trim() || 'gpt-4o-mini',
      webSearch: $('#apiWebSearch').checked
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

  /* ------------------------------------------- graph & image studio ----- */
  let studioDraft = null;
  function openStudio() {
    if (!state.report) { toast('먼저 리포트를 생성해 주세요.'); return; }
    studioDraft = {
      chart1: JSON.parse(JSON.stringify(state.report.chart1)),
      segments: JSON.parse(JSON.stringify(state.report.segments)),
      peers: JSON.parse(JSON.stringify(state.report.peers)),
      figures: JSON.parse(JSON.stringify(state.report.figures || []))
    };
    setStudioTab(state.studioTab || 'charts', state.studioChart || 'annual');
    $('#studioModal').classList.add('open');
    $('#studioModal').setAttribute('aria-hidden', 'false');
  }
  function closeStudio() {
    $('#studioModal').classList.remove('open');
    $('#studioModal').setAttribute('aria-hidden', 'true');
  }

  function setStudioTab(tab, chart) {
    state.studioTab = tab;
    if (chart) state.studioChart = chart;
    $$('#studioTabs button').forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === tab));
    $$('#studioChartTabs button').forEach((b) => b.classList.toggle('active', b.getAttribute('data-chart-tab') === state.studioChart));
    $('#studioChartTabs').hidden = tab !== 'charts';
    renderStudio();
  }

  function colorField(label, key, value, data) {
    return '<label class="studio-field color"><span>' + label + '</span>' +
      '<span class="color-wrap"><input type="color" data-skey="' + data + '" data-sfield="' + key + '" value="' + (value || '#26405F') + '">' +
      '<em>' + (value || '') + '</em></span></label>';
  }

  function draftKey(which) { return which === 'annual' ? 'chart1' : which; }

  function renderStudio() {
    if (!studioDraft) return;
    const body = $('#studioBody');
    const tab = state.studioTab || 'charts';

    if (tab === 'figures') {
      body.innerHTML =
        '<div class="studio-hint">PNG · JPG · WebP 이미지를 리포트에 삽입합니다. 캡션과 위치(섹션), 폭을 정하면 미리보기와 DOCX·PDF에 바로 반영됩니다.</div>' +
        '<div class="studio-upload"><input type="file" id="figInput" accept="image/png,image/jpeg,image/webp" multiple>' +
        '<button class="tool-btn" type="button" id="figPick">이미지 선택</button><span id="figMsg" class="studio-msg"></span></div>' +
        '<div class="studio-figs">' + (studioDraft.figures.length ? studioDraft.figures.map((f, i) => (
          '<div class="studio-fig-row" data-fig-idx="' + i + '">' +
            '<img src="' + esc(f.dataUrl) + '" alt="">' +
            '<div class="sfr-body">' +
              '<label class="studio-field"><span>캡션</span><input type="text" data-figfield="caption" data-idx="' + i + '" value="' + esc(f.caption || '') + '"></label>' +
              '<div class="sfr-line">' +
                '<label class="studio-field"><span>위치(섹션)</span><select data-figfield="sectionKey" data-idx="' + i + '">' +
                  ['company', 'products', 'financial', 'peers', 'outlook', 'intel'].map((k) =>
                    '<option value="' + k + '"' + ((f.sectionKey || 'company') === k ? ' selected' : '') + '>' + (SRS.SECTIONS[k] ? SRS.SECTIONS[k].label : k) + '</option>').join('') +
                '</select></label>' +
                '<label class="studio-field"><span>폭</span><select data-figfield="width" data-idx="' + i + '">' +
                  [50, 75, 100].map((w) => '<option value="' + w + '"' + ((f.width || 100) === w ? ' selected' : '') + '>' + w + '%</option>').join('') +
                '</select></label>' +
                '<button type="button" class="mini-btn danger" data-figdel="' + i + '">삭제</button>' +
              '</div>' +
            '</div>' +
          '</div>'
        )).join('') : '<p class="studio-empty">아직 추가한 그림이 없습니다. 이미지를 선택해 삽입하세요.</p>') + '</div>';
      return;
    }

    const which = state.studioChart || 'annual';
    const d = studioDraft[draftKey(which)];
    const st = (d && d.style) || (which === 'annual' ? SRS.chartStyle.annual : which === 'segments' ? SRS.chartStyle.segments : SRS.chartStyle.peers);
    let fields = '';

    if (which === 'annual') {
      fields =
        '<div class="studio-grid">' +
          '<label class="studio-field wide"><span>차트 제목</span><input type="text" data-cfield="title" value="' + esc(d.title) + '"></label>' +
          '<label class="studio-field wide"><span>부제 / 출처</span><input type="text" data-cfield="source" value="' + esc(d.source || '') + '"></label>' +
          '<label class="studio-field"><span>차트 유형</span><select data-sfield="type">' +
            [['combo', '막대 + 선 (복합)'], ['bar', '막대 비교 (매출만)'], ['line', '선 그래프 (매출·이익률)']].map((o) =>
              '<option value="' + o[0] + '"' + ((st.type || 'combo') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') +
          '</select></label>' +
          colorField('막대 색', 'barColor', st.barColor, 'chart1') +
          colorField('강조 막대', 'barColor2', st.barColor2, 'chart1') +
          colorField('선 색', 'lineColor', st.lineColor, 'chart1') +
          '<label class="studio-field"><span>수치 라벨</span><select data-sfield="showValues">' +
            '<option value="true"' + (st.showValues !== false ? ' selected' : '') + '>표시</option>' +
            '<option value="false"' + (st.showValues === false ? ' selected' : '') + '>숨김</option></select></label>' +
        '</div>' +
        '<div class="studio-group"><h4>연도별 매출 <small>(' + esc(d.unit) + ')</small></h4><div class="studio-grid years">' +
          (d.years || []).map((y, i) =>
            '<label class="studio-field"><span>' + esc(y) + '</span><input type="number" step="any" data-akey="revenue" data-idx="' + i + '" value="' + d.revenue[i] + '"></label>').join('') +
        '</div></div>' +
        '<div class="studio-group"><h4>연도별 영업이익률 <small>(%)</small></h4><div class="studio-grid years">' +
          (d.years || []).map((y, i) =>
            '<label class="studio-field"><span>' + esc(y) + '</span><input type="number" step="any" data-akey="opm" data-idx="' + i + '" value="' + d.opm[i] + '"></label>').join('') +
        '</div></div>';
    } else if (which === 'segments') {
      fields =
        '<div class="studio-grid">' +
          '<label class="studio-field wide"><span>차트 제목</span><input type="text" data-cfield="title" value="' + esc(d.title || '') + '"></label>' +
          '<label class="studio-field wide"><span>부제 / 출처</span><input type="text" data-cfield="source" value="' + esc(d.source || '') + '"></label>' +
          '<label class="studio-field"><span>차트 유형</span><select data-sfield="type">' +
            [['donut', '도넛'], ['pie', '원형'], ['bar', '가로 막대']].map((o) =>
              '<option value="' + o[0] + '"' + ((st.type || 'donut') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') +
          '</select></label>' +
          '<label class="studio-field"><span>비율 라벨</span><select data-sfield="showPct">' +
            '<option value="true"' + (st.showPct !== false ? ' selected' : '') + '>표시</option>' +
            '<option value="false"' + (st.showPct === false ? ' selected' : '') + '>숨김</option></select></label>' +
        '</div>' +
        '<div class="studio-group"><h4>팔레트</h4><div class="palette-row">' +
          [['#0F172A|#26405F|#3F5B7D|#5C7796|#C08A2E|#D8B26B', '네이비'], ['#1D4ED8|#3B82F6|#60A5FA|#93C5FD|#C08A2E|#E0B368', '코발트'], ['#0F172A|#475569|#64748B|#94A3B8|#C08A2E|#CBD5E1', '그레이']].map((p, i) =>
            '<button type="button" class="palette-btn" data-palette="' + p[0] + '">' + p[1] + '</button>').join('') +
        '</div></div>' +
        '<div class="studio-group"><h4>부문별 매출 <small>(' + esc(d.unit) + ')</small></h4>' +
          d.labels.map((l, i) =>
            '<div class="studio-row"><input type="text" data-slabel data-idx="' + i + '" value="' + esc(l) + '">' +
            '<input type="number" step="any" data-sval data-idx="' + i + '" value="' + d.values[i] + '"></div>').join('') +
        '</div>';
    } else {
      fields =
        '<div class="studio-grid">' +
          '<label class="studio-field wide"><span>차트 제목</span><input type="text" data-cfield="title" value="' + esc(d.title || '') + '"></label>' +
          '<label class="studio-field wide"><span>부제 / 출처</span><input type="text" data-cfield="source" value="' + esc(d.source || '') + '"></label>' +
          '<label class="studio-field"><span>차트 유형</span><select data-sfield="type">' +
            [['dual', 'PER + PBR 듀얼'], ['per', 'PER 단일'], ['pbr', 'PBR 단일']].map((o) =>
              '<option value="' + o[0] + '"' + ((st.type || 'dual') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') +
          '</select></label>' +
          colorField('막대 색', 'barColor', st.barColor, 'peers') +
          colorField('강조 색', 'highlightColor', st.highlightColor, 'peers') +
          '<label class="studio-field"><span>수치 라벨</span><select data-sfield="showValues">' +
            '<option value="true"' + (st.showValues !== false ? ' selected' : '') + '>표시</option>' +
            '<option value="false"' + (st.showValues === false ? ' selected' : '') + '>숨김</option></select></label>' +
        '</div>' +
        '<div class="studio-group"><h4>피어별 멀티플 <small>(배)</small></h4>' +
          '<div class="studio-row head"><span>기업</span><span>PER</span><span>PBR</span></div>' +
          d.labels.map((l, i) =>
            '<div class="studio-row"><input type="text" data-plabel data-idx="' + i + '" value="' + esc(l) + '">' +
            '<input type="number" step="any" data-pval="per" data-idx="' + i + '" value="' + d.per[i] + '">' +
            '<input type="number" step="any" data-pval="pbr" data-idx="' + i + '" value="' + d.pbr[i] + '"></div>').join('') +
        '</div>';
    }

    body.innerHTML =
      '<div class="studio-preview"><canvas id="studioPreview"></canvas><div class="studio-preview-note">실시간 미리보기 · 적용하면 리포트와 DOCX·PDF에 반영됩니다</div></div>' +
      fields +
      '<div class="studio-actions-inline"><button class="tool-btn" type="button" id="studioReset">이 차트 기본값으로</button></div>';

    const cv = $('#studioPreview');
    if (cv) {
      const rect = cv.parentElement.getBoundingClientRect();
      cv.style.height = Math.round(Math.max(180, Math.min(320, (rect.width || 620) * 0.34))) + 'px';
      drawStudioPreview();
    }
    bindStudioFields();
  }

  function drawStudioPreview() {
    const cv = $('#studioPreview');
    if (!cv || !studioDraft) return;
    const which = state.studioChart || 'annual';
    try { Charts.draw(cv, which, studioDraft[draftKey(which)]); } catch (e) { console.warn(e); }
  }
  const previewDebounced = debounce(drawStudioPreview, 90);

  function bindStudioFields() {
    const body = $('#studioBody');
    if (!body || body.dataset.bound === '1') return;
    body.dataset.bound = '1';

    body.addEventListener('input', (e) => {
      const t = e.target;
      const which = state.studioChart || 'annual';
      const d = studioDraft[draftKey(which)];
      if (!d) return;
      if (t.dataset.cfield) {
        d[t.dataset.cfield] = t.value;
        previewDebounced();
      } else if (t.dataset.sfield) {
        d.style = d.style || {};
        d.style[t.dataset.sfield] = t.dataset.sfield === 'showValues' || t.dataset.sfield === 'showPct' ? t.value === 'true' : t.value;
        previewDebounced();
        if (t.tagName === 'SELECT') renderStudio();
      } else if (t.dataset.akey) {
        const i = Number(t.dataset.idx);
        const v = Number(t.value);
        if (isFinite(v)) d[t.dataset.akey][i] = v;
        previewDebounced();
      } else if (t.hasAttribute('data-slabel')) {
        d.labels[Number(t.dataset.idx)] = t.value;
        previewDebounced();
      } else if (t.hasAttribute('data-sval')) {
        const i = Number(t.dataset.idx);
        const v = Number(t.value);
        if (isFinite(v)) d.values[i] = v;
        previewDebounced();
      } else if (t.hasAttribute('data-plabel')) {
        d.labels[Number(t.dataset.idx)] = t.value;
        previewDebounced();
      } else if (t.dataset.pval) {
        const i = Number(t.dataset.idx);
        const v = Number(t.value);
        if (isFinite(v)) d[t.dataset.pval][i] = v;
        previewDebounced();
      } else if (t.dataset.figfield) {
        const f = studioDraft.figures[Number(t.dataset.idx)];
        if (!f) return;
        f[t.dataset.figfield] = t.dataset.figfield === 'width' ? Number(t.value) : t.value;
      }
    });

    body.addEventListener('change', (e) => {
      const t = e.target;
      const which = state.studioChart || 'annual';
      const d = studioDraft[draftKey(which)];
      if (t.dataset.sfield && t.tagName === 'SELECT') {
        if (!d) return;
        d.style = d.style || {};
        d.style[t.dataset.sfield] = t.value;
        renderStudio();
      } else if (t.dataset.figfield) {
        const f = studioDraft.figures[Number(t.dataset.idx)];
        if (!f) return;
        f[t.dataset.figfield] = t.dataset.figfield === 'width' ? Number(t.value) : t.value;
      } else if (t.id === 'figInput') {
        handleFigureFiles(t.files);
      }
    });

    body.addEventListener('click', (e) => {
      const pal = e.target.closest('[data-palette]');
      if (pal) {
        const which = state.studioChart || 'annual';
        const d = studioDraft[draftKey(which)];
        if (d) {
          d.style = d.style || {};
          d.style.palette = pal.getAttribute('data-palette').split('|');
        }
        renderStudio();
        return;
      }
      const del = e.target.closest('[data-figdel]');
      if (del) {
        studioDraft.figures.splice(Number(del.getAttribute('data-figdel')), 1);
        renderStudio();
        return;
      }
      if (e.target.id === 'figPick') { const inp = $('#figInput'); if (inp) inp.click(); return; }
      if (e.target.id === 'studioReset') {
        const which = state.studioChart || 'annual';
        const r = state.report;
        studioDraft[draftKey(which)] = JSON.parse(JSON.stringify(r[draftKey(which)]));
        renderStudio();
      }
    });
  }

  function handleFigureFiles(files) {
    if (!files || !files.length) return;
    const msg = $('#figMsg');
    let pending = files.length;
    Array.prototype.forEach.call(files, (file) => {
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
        pending--;
        if (msg) msg.textContent = 'PNG·JPG·WebP만 지원합니다.';
        return;
      }
      readImage(file).then((img) => {
        studioDraft.figures.push({
          id: 'fig' + Date.now() + Math.floor(Math.random() * 1000),
          name: file.name,
          dataUrl: img.dataUrl,
          w: img.w, h: img.h,
          caption: file.name.replace(/\.[a-z]+$/i, ''),
          sectionKey: 'company',
          width: 100
        });
        if (msg) msg.textContent = file.name + ' 추가됨';
      }).catch(() => {
        if (msg) msg.textContent = '이미지를 읽지 못했습니다: ' + file.name;
      }).then(() => {
        pending--;
        if (pending <= 0) renderStudio();
      });
    });
  }

  function readImage(file) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxW = 1400;
          const scale = Math.min(1, maxW / img.width);
          const w = Math.round(img.width * scale);
          const h = Math.round(img.height * scale);
          const cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          cv.getContext('2d').drawImage(img, 0, 0, w, h);
          const isPng = /png/i.test(file.type);
          const dataUrl = isPng ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.86);
          const b64 = dataUrl.split(',')[1];
          const bin = atob(b64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          resolve({ dataUrl, bytes, w, h });
        };
        img.onerror = reject;
        img.src = fr.result;
      };
      fr.onerror = reject;
      fr.readAsDataURL(file);
    });
  }

  function applyStudio() {
    if (!studioDraft || !state.report) return;
    const r = state.report;
    r.chart1 = studioDraft.chart1;
    r.segments = studioDraft.segments;
    r.peers = studioDraft.peers;
    r.figures = studioDraft.figures;
    persistReport();
    renderReport(true);
    closeStudio();
    toast('차트·그림 편집을 리포트에 반영했습니다. DOCX·PDF에도 함께 저장됩니다.', 'ok', 3200);
  }

  /* --------------------------------------------------------- charts modal */
  function addSection() {
    if (!state.report) return;
    const idx = state.report.sections.length;
    state.report.sections.push({
      key: 'custom' + idx,
      no: String(idx + 1).padStart(2, '0'),
      title: '새 섹션 제목',
      kicker: '추가 섹션',
      lead: '이 섹션의 핵심 메시지를 한 줄로 적어 보세요.',
      paragraphs: ['여기에 본문을 입력하세요. 편집 모드에서 바로 고칠 수 있습니다.'],
      bullets: [],
      blocks: [],
      emphasis: false
    });
    persistReport();
    renderReport(true);
    state.editing = true;
    applyEditMode();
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

  /* ------------------------------------------------------------- material */
  function syncMaterialUI() {
    const ta = $('#materialText');
    if (ta && ta.value !== state.material.text) ta.value = state.material.text;
    const stats = $('#materialStats');
    if (stats) {
      const chars = state.material.text.length;
      stats.textContent = chars ? (H.fmt(chars) + '자 · 파일 ' + state.material.files.length + '건') : '자료 없음';
      stats.className = 'material-stats' + (chars ? ' on' : '');
    }
    const list = $('#materialList');
    if (list) {
      list.innerHTML = state.material.files.map((f, i) =>
        '<span class="material-chip">' + esc(f.name) + '<button type="button" data-matdel="' + i + '" aria-label="삭제">×</button></span>').join('');
    }
    const badge = $('#materialBadge');
    if (badge) {
      badge.textContent = state.material.text.length ? 'ON' : 'OFF';
      badge.classList.toggle('on', !!state.material.text.length);
    }
  }

  function saveState() {
    save(LS.state, { prompt: promptEl.value, mode: state.mode, editing: state.editing, zoom: state.zoom });
    save(LS.material, state.material);
  }

  function readMaterialFiles(files) {
    if (!files || !files.length) return;
    Array.prototype.forEach.call(files, (file) => {
      if (!/\.(txt|md|csv|tsv)$/i.test(file.name)) {
        toast('텍스트 자료(.txt/.md/.csv)만 읽을 수 있습니다: ' + file.name, 'warn', 3600);
        return;
      }
      const fr = new FileReader();
      fr.onload = () => {
        const text = String(fr.result || '');
        state.material.text = (state.material.text ? state.material.text + '\n\n' : '') + '[첨부: ' + file.name + ']\n' + text.trim();
        if (!state.material.files.some((f) => f.name === file.name)) {
          state.material.files.push({ name: file.name, size: file.size });
        }
        state.material.chars = state.material.text.length;
        syncMaterialUI();
        saveState();
        logLine('REFERENCE', '자료 파일 추가 · ' + file.name + ' (' + H.fmt(text.length) + '자)', 'ok');
        toast(file.name + ' 자료를 추가했습니다. 실행하면 리포트에 반영됩니다.', 'ok', 3200);
      };
      fr.readAsText(file);
    });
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
    saveState();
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
    const savedMat = load(LS.material, null);
    if (savedApi) state.api = Object.assign(state.api, savedApi);
    if (savedMat) state.material = Object.assign(state.material, savedMat);
    if (savedState.prompt) promptEl.value = savedState.prompt;
    if (savedState.mode && (savedState.mode === 'smart' || savedState.mode === 'live')) $('#modeSelect').value = savedState.mode;
    state.mode = $('#modeSelect').value;
    state.editing = !!savedState.editing;
    updateEngineBadge();
    syncMaterialUI();
    if (savedState.zoom) setZoom(savedState.zoom);

    const last = load(LS.report, null);
    const base = load(LS.base, null);
    if (last && last.company && last.schema === 'ers-report-v2') {
      state.report = last;
      state.baseReport = JSON.parse(JSON.stringify(base && base.company ? base : last));
      state.prompt = last.prompt || promptEl.value;
      renderReport();
      if (state.editing) applyEditMode();
      logLine('SYSTEM', '마지막 리포트를 불러왔습니다 · ' + last.company.name + ' (' + (last.company.ticker || last.company.code) + ')', 'sys');
      $('#btnEdit').disabled = false;
      $('#btnDocx').disabled = false;
      $('#btnPdf').disabled = false;
      $('#btnStudio').disabled = false;
    } else {
      $('#btnEdit').disabled = true;
      $('#btnDocx').disabled = true;
      $('#btnPdf').disabled = true;
      $('#btnStudio').disabled = true;
    }

    /* events */
    $('#btnRun').addEventListener('click', runPipeline);
    promptEl.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); runPipeline(); }
    });
    promptEl.addEventListener('input', debounce(saveState, 300));

    $('#modeSelect').addEventListener('change', () => {
      updateEngineBadge();
      if ($('#modeSelect').value === 'live' && !state.api.key) openSettings();
      saveState();
    });

    $$('.preset-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        promptEl.value = chip.getAttribute('data-prompt');
        promptEl.focus();
        promptEl.setSelectionRange(promptEl.value.length, promptEl.value.length);
        saveState();
        toast('프리셋 프롬프트를 넣었습니다. “리포트 생성 실행”을 누르세요.', '', 2400);
      });
    });
    $$('[data-sample]').forEach((b) => b.addEventListener('click', () => {
      promptEl.value = b.getAttribute('data-sample');
      promptEl.focus();
      if (window.innerWidth < 900) setMobileView('panel');
    }));
    $$('[data-intent]').forEach((b) => b.addEventListener('click', () => {
      const phrase = b.getAttribute('data-intent');
      promptEl.value = promptEl.value.trim() ? promptEl.value.trim() + ' ' + phrase : phrase;
      promptEl.focus();
      toast('의도 문구를 추가했습니다: “' + phrase + '”', '', 2400);
    }));

    $('#btnEdit').addEventListener('click', () => toggleEdit());
    $('#btnEditToggle').addEventListener('click', () => toggleEdit());
    $('#btnRestore').addEventListener('click', restoreOriginal);
    $('#btnAddSection').addEventListener('click', addSection);
    $('#btnStudio').addEventListener('click', openStudio);
    $('#btnPdf').addEventListener('click', exportPdf);
    $('#btnDocx').addEventListener('click', exportDocx);
    $('#btnSettings').addEventListener('click', openSettings);
    $('#btnSettingsSave').addEventListener('click', saveSettings);
    $('#btnSettingsClose').addEventListener('click', closeSettings);
    $('#btnTestConn').addEventListener('click', testConnection);
    $('#btnClearLog').addEventListener('click', () => { state.log = []; renderLog(); });
    $$('[data-model]').forEach((b) => b.addEventListener('click', () => {
      $('#apiModel').value = b.getAttribute('data-model');
      if (/sonar|search|perplex/i.test(b.getAttribute('data-model'))) $('#apiWebSearch').checked = true;
    }));

    $$('[data-zoom]').forEach((b) => b.addEventListener('click', () => {
      setZoom(state.zoom + (b.getAttribute('data-zoom') === '+' ? 0.1 : -0.1));
    }));
    $$('.mobile-tab').forEach((b) => b.addEventListener('click', () => setMobileView(b.getAttribute('data-view'))));

    /* studio modal */
    $('#btnStudioClose').addEventListener('click', closeStudio);
    $('#btnStudioApply').addEventListener('click', applyStudio);
    $$('#studioTabs button').forEach((b) => b.addEventListener('click', () => setStudioTab(b.getAttribute('data-tab'))));
    $$('#studioChartTabs button').forEach((b) => b.addEventListener('click', () => setStudioTab('charts', b.getAttribute('data-chart-tab'))));

    /* material */
    const matText = $('#materialText');
    if (matText) {
      matText.addEventListener('input', debounce(() => {
        state.material.text = matText.value;
        state.material.chars = matText.value.length;
        if (!matText.value.trim()) state.material.files = [];
        syncMaterialUI();
        saveState();
      }, 260));
    }
    const matFile = $('#materialFiles');
    if (matFile) matFile.addEventListener('change', (e) => { readMaterialFiles(e.target.files); e.target.value = ''; });
    const matBtn = $('#materialPick');
    if (matBtn) matBtn.addEventListener('click', () => { if (matFile) matFile.click(); });
    const matClear = $('#materialClear');
    if (matClear) matClear.addEventListener('click', () => {
      state.material = { text: '', files: [], chars: 0 };
      syncMaterialUI();
      saveState();
      toast('참고 자료를 비웠습니다.', '', 2200);
    });
    const matList = $('#materialList');
    if (matList) matList.addEventListener('click', (e) => {
      const del = e.target.closest('[data-matdel]');
      if (!del) return;
      const i = Number(del.getAttribute('data-matdel'));
      const f = state.material.files[i];
      if (f) {
        const marker = '[첨부: ' + f.name + ']';
        const at = state.material.text.indexOf(marker);
        if (at >= 0) state.material.text = state.material.text.slice(0, at).trim();
        state.material.files.splice(i, 1);
        syncMaterialUI();
        saveState();
      }
    });

    /* modal backdrop / esc */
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

    /* inline edit persistence */
    reportEl.addEventListener('input', (e) => {
      const target = e.target.closest('[data-edit-id]');
      if (!target || !state.editing) return;
      setByPath(target.getAttribute('data-edit-id'), target.innerText.replace(/\u00a0/g, ' ').trim());
      if (/^figures\.\d+\.caption$/.test(target.getAttribute('data-edit-id'))) {
        const idx = Number(target.getAttribute('data-edit-id').split('.')[1]);
        const fig = state.report.figures[idx];
        if (fig) fig.caption = target.innerText.trim();
      }
      persistReport();
      if (/^chart|^segments|^peers/.test(target.getAttribute('data-edit-id'))) redrawCharts();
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

    logLine('SYSTEM', 'EQUITY RESEARCH STUDIO v2 준비 완료 · 국내/해외 전종목 · 6섹션 · 인텔리전스', 'sys');
    if (window.innerWidth < 900) setMobileView('panel');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  /* 테스트/디버그 핸들 */
  window.__ERS = {
    state, runPipeline, renderReport, drawAllCharts, exportDocx, setByPath,
    setEditing: toggleEdit, openStudio, applyStudio, setStudioTab, openSettings, closeSettings,
    studioDraft: () => studioDraft
  };
})();
