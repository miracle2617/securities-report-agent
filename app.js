/* ==========================================================================
   기업분석 에이전트_박영준 · EQUITY RESEARCH STUDIO
   app.js — UI · 4-agent pipeline · Canvas charts · graph & image studio
   · 국내/해외(통화·단위) 자동 표시 · 6섹션 리포트 · 인텔리전스 카드
   · 참고 자료(붙여넣기/파일) 반영 · 차트·그림 편집 → DOCX/PDF 반영
   ========================================================================== */
(function () {
  'use strict';

  const SRS = window.SRS;
  const H = SRS.helpers;
  const BRAND = '기업분석 에이전트_박영준';
  /* QA 게이트용: ?qa=1 이면 파이프라인 연출 지연을 건너뛰고 같은 렌더러로 즉시 조판한다.
     (화면에 보이는 데이터·레이아웃은 동일. 전 종목 배치 검사 속도만 올린다) */
  const QA_FAST = /[?&]qa=1/.test(location.search);

  /* ============================================================ ANIMATION SPEED
     ★ 보고서 생성 애니메이션 전체 배율 — "조금 더 느리게/빠르게"는 이 숫자 하나만 고친다.
        1    = v13 기준 속도
        1.25 = 1.25배 느리게 (현재, 2026-12-13)
     이 값을 바꾸면 타이핑 간격·문장부호 멈춤·표 스태거·차트 draw-on·KPI 카운트업·
     블록 사이 간격이 anim(ms) 를 통해 함께 늘어나고,
     커서 이동·링 파동·에이전트 노드 파동·청크 페이드는 아래에서 넣는 CSS 변수
     --anim-k (styles.css 의 calc(... * var(--anim-k))) 를 통해 함께 늘어난다.
     개별 시간값은 건드리지 말고 이 상수만 조정할 것. */
  const ANIM_SPEED = 1.25;
  function anim(ms) { return ms * ANIM_SPEED; }
  document.documentElement.style.setProperty('--anim-k', String(ANIM_SPEED));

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
    agentStatus: [],
    agentStep: [],
    sec: null,
    secState: 'idle',
    startedAt: 0
  };

  /* --------------------------------------------------------------- elements */
  let reportEl, stageScroll, promptEl, logEl, agentsEl, progressEl, pipeStatusEl, emptyEl;

  /* ================================================================ CHARTS */
  const COL = {
    navy: '#1F3350', ink: '#121721', cobalt: '#1F3350', gold: '#D6336C',
    slate: '#4C5768', muted: '#8B95A3', grid: '#EFF2F6', light: '#F5F7F9',
    mid: '#8FA0B8', pale: '#C7D0DC', red: '#D6336C', rose: '#D6336C',
    steel: '#C7D0DC', soft: '#EEF1F5'
  };

  const Charts = {
    dpr: 2,
    palette: ['#1F3350', '#D6336C', '#8FA0B8', '#C7D0DC', '#5C7796', '#E7C6D2', '#B9C4D2'],

    setup(canvas) {
      const holder = canvas.parentElement;
      const w = Math.max(240, Math.round((holder && holder.clientWidth) || canvas.offsetWidth || 600));
      const h = Math.max(120, Math.round((holder && holder.clientHeight) || canvas.offsetHeight || w * 0.34));
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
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

    font(size, weight) { return (weight || 600) + ' ' + Math.max(7, Math.round(size)) + 'px Pretendard, "Noto Sans KR", system-ui, sans-serif'; },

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
      else if (type === 'segments' || type === 'region') Charts.segments(ctx, w, h, data, st);
      else if (type === 'peers') Charts.peers(ctx, w, h, data, st);
      else if (type === 'market') Charts.market(ctx, w, h, data, st);
      else if (type === 'cash') Charts.cash(ctx, w, h, data, st);
      else if (type === 'price') Charts.price(ctx, w, h, data, st);
      else if (type === 'scatter') Charts.scatter(ctx, w, h, data, st);
    },

    /* ---------- ① 연간 매출 + 영업이익률 (combo / bar / line) ---------- */
    annual(ctx, w, h, d, st) {
      const type = st.type || 'combo';
      const barColor = st.barColor || COL.steel;
      const barColor2 = st.barColor2 || COL.navy;
      const lineColor = st.lineColor || COL.rose;
      const usdAxis = String(d.unit || '').charAt(0) === '$';
      const pad = { l: usdAxis ? 44 : 48, r: 12, t: 30, b: 24 };
      const pw = w - pad.l - pad.r;
      const ph = h - pad.t - pad.b;
      const rev = d.revenue || [];
      const opm = d.opm || [];
      const n = rev.length || 5;
      const max = Charts.niceMax(Math.max.apply(null, rev.concat([1])) * 1.12);
      const maxOpm = Charts.niceMax(Math.max.apply(null, opm.concat([1])) * 1.3);

      ctx.strokeStyle = COL.grid; ctx.lineWidth = 1;
      ctx.fillStyle = COL.muted; ctx.font = Charts.font(8.4, 500); ctx.textAlign = 'right';
      for (let i = 0; i <= 4; i++) {
        const y = pad.t + (ph * i) / 4;
        ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
        ctx.fillText(H.chartMoney(max - (max * i) / 4, d.unit), pad.l - 7, y);
      }

      const band = pw / n;
      const bw = Math.min(48, band * 0.54);

      if (type !== 'line') {
        rev.forEach((v, i) => {
          const bh = Math.max(1, (v / max) * ph);
          const x = pad.l + band * i + band / 2 - bw / 2;
          const y = pad.t + ph - bh;
          const forecast = i >= n - 2;
          if (forecast) {
            ctx.fillStyle = '#fff';
            ctx.fillRect(x, y, bw, bh);
            Charts.hatch(ctx, x, y, bw, bh, '#E7A8BE');
            ctx.strokeStyle = COL.rose; ctx.lineWidth = 0.9;
            ctx.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1);
          } else {
            ctx.fillStyle = i === n - 3 ? barColor2 : barColor;
            ctx.fillRect(x, y, bw, bh);
          }
          if (st.showValues !== false) {
            const txt = H.chartMoney(v, d.unit);
            ctx.font = Charts.font(9.2, 700); ctx.textAlign = 'center';
            if (forecast) {
              /* 추정 막대: 값 라벨을 막대 아래쪽에 두어 이익률 라벨과 겹치지 않게 한다 */
              const tw = ctx.measureText(txt).width;
              const ty = bh > 34 ? y + bh - 11 : y - 9;
              if (bh > 34) {
                ctx.fillStyle = 'rgba(255,255,255,.94)';
                ctx.fillRect(x + bw / 2 - tw / 2 - 3, ty - 7, tw + 6, 14);
              }
              ctx.fillStyle = COL.rose;
              ctx.fillText(txt, x + bw / 2, ty);
            } else {
              const inside = bh > 34;
              ctx.fillStyle = inside ? '#fff' : COL.ink;
              ctx.fillText(txt, x + bw / 2, inside ? y + bh - 11 : y - 9);
            }
          }
        });
      }

      ctx.fillStyle = COL.slate; ctx.font = Charts.font(8.6, 600); ctx.textAlign = 'center';
      (d.years || []).forEach((label, i) => {
        ctx.fillText(label, pad.l + band * i + band / 2, pad.t + ph + 14);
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
            ctx.fillStyle = barColor2; ctx.font = Charts.font(8.8, 700); ctx.textAlign = 'center';
            ctx.fillText(H.chartMoney(v, d.unit), x, y - 10);
          }
        });
      }

      if (type !== 'bar' && opm.length) {
        ctx.strokeStyle = lineColor; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
        ctx.beginPath();
        opm.forEach((v, i) => { i ? ctx.lineTo(xAt(i), yAt(v)) : ctx.moveTo(xAt(i), yAt(v)); });
        ctx.stroke();
        opm.forEach((v, i) => {
          ctx.beginPath(); ctx.arc(xAt(i), yAt(v), 3.6, 0, Math.PI * 2);
          ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = lineColor; ctx.lineWidth = 1.6; ctx.stroke();
          ctx.beginPath(); ctx.arc(xAt(i), yAt(v), 1.5, 0, Math.PI * 2);
          ctx.fillStyle = lineColor; ctx.fill();
          if (st.showValues !== false) {
            const pct = H.fmt(v, 1) + '%';
            ctx.font = Charts.font(8.4, 700); ctx.textAlign = 'center';
            const barTop = pad.t + ph - (rev[i] / max) * ph;
            const above = yAt(v) - 13 > pad.t + 4 && Math.abs(yAt(v) - 12 - barTop) > 12;
            ctx.fillStyle = lineColor;
            ctx.fillText(pct, xAt(i), above ? yAt(v) - 12 : yAt(v) + 13);
          }
        });
      }

      /* legend */
      const lx = pad.l, ly = 10;
      ctx.textAlign = 'left';
      if (type !== 'line') {
        ctx.fillStyle = barColor; ctx.fillRect(lx + 96, ly - 4, 9, 8);
        ctx.fillStyle = COL.slate; ctx.font = Charts.font(8.2, 600);
        ctx.fillText('매출', lx + 109, ly);
      }
      if (type !== 'bar') {
        const off = type === 'line' ? 96 : 140;
        ctx.strokeStyle = lineColor; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(lx + off, ly); ctx.lineTo(lx + off + 14, ly); ctx.stroke();
        ctx.fillStyle = COL.slate;
        ctx.fillText('영업이익률', lx + off + 18, ly);
      }
      if (type !== 'line') {
        const off = type === 'bar' ? 140 : 214;
        ctx.fillStyle = '#fff'; ctx.fillRect(lx + off, ly - 4, 9, 8);
        Charts.hatch(ctx, lx + off, ly - 4, 9, 8, '#E7A8BE');
        ctx.strokeStyle = COL.rose; ctx.lineWidth = 0.8;
        ctx.strokeRect(lx + off + 0.5, ly - 3.5, 8, 7);
        ctx.fillStyle = COL.slate;
        ctx.fillText('추정', lx + off + 13, ly);
      }
    },

    /* ---------- ② 부문 비중 (bar / donut / pie) ---------- */
    segments(ctx, w, h, d, st) {
      const type = st.type || 'bar';
      const pal = (st.palette && st.palette.length ? st.palette : Charts.palette);
      const values = d.values || [];
      const labels = d.labels || [];
      const total = values.reduce((a, b) => a + b, 0) || 1;

      if (type === 'bar') {
        const rows = labels.length || 1;
        const pad = { l: 108, r: 54, t: 8, b: 8 };
        const pw = w - pad.l - pad.r;
        const rowH = (h - pad.t - pad.b) / rows;
        const max = total;
        labels.forEach((l, i) => {
          const bh = Math.min(16, rowH * 0.44);
          const y = pad.t + rowH * i + (rowH - bh) / 2;
          ctx.fillStyle = COL.soft;
          ctx.fillRect(pad.l, y, pw, bh);
          const bw = Math.max(2, (values[i] / max) * pw);
          ctx.fillStyle = pal[i % pal.length];
          ctx.fillRect(pad.l, y, bw, bh);
          ctx.fillStyle = COL.ink; ctx.font = Charts.font(8.6, 600); ctx.textAlign = 'right';
          const label = l.length > 13 ? l.slice(0, 13) + '…' : l;
          ctx.fillText(label, pad.l - 8, y + bh / 2);
          const pct = ((values[i] / total) * 100).toFixed(1) + '%';
          ctx.font = Charts.font(8.8, 700); ctx.textAlign = 'left';
          ctx.fillStyle = i === 0 ? COL.rose : COL.slate;
          ctx.fillText(pct, pad.l + bw + 6, y + bh / 2);
        });
        return;
      }

      const wide = w >= 520;
      const cx = wide ? Math.min(w * 0.28, h * 0.66 + 24) : w / 2;
      const cy = wide ? h / 2 : Math.max(50, Math.min(h * 0.30, w * 0.28));
      const r = wide ? Math.min(h / 2 - 14, w * 0.2) : Math.max(34, Math.min(w * 0.22, h * 0.26));
      const inner = type === 'pie' ? 0 : r * 0.64;

      let angle = -Math.PI / 2;
      values.forEach((v, i) => {
        const a = (v / total) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, angle, angle + a);
        ctx.closePath();
        ctx.fillStyle = pal[i % pal.length];
        ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
        angle += a;
      });
      if (inner > 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, inner, 0, Math.PI * 2);
        ctx.fillStyle = '#fff'; ctx.fill();
        ctx.textAlign = 'center';
        ctx.fillStyle = COL.ink; ctx.font = Charts.font(wide ? 13 : 12, 800);
        ctx.fillText(d.total || '', cx, cy - 6);
        ctx.fillStyle = COL.muted; ctx.font = Charts.font(7.6, 500);
        ctx.fillText(d.totalLabel || '', cx, cy + 8);
      }

      const items = labels.map((l, i) => ({ label: l, value: values[i], pct: (values[i] / total) * 100, color: pal[i % pal.length] }));
      if (wide) {
        const lx = Math.max(cx + r + 22, w * 0.52);
        const startY = h / 2 - (items.length * 20) / 2 + 10;
        items.forEach((it, i) => {
          const y = startY + i * 20;
          ctx.fillStyle = it.color;
          ctx.fillRect(lx, y - 3.5, 7, 7);
          ctx.textAlign = 'left';
          ctx.fillStyle = COL.ink; ctx.font = Charts.font(8.6, 600);
          ctx.fillText(it.label, lx + 12, y);
          if (st.showPct !== false) {
            ctx.textAlign = 'right';
            ctx.fillStyle = COL.slate; ctx.font = Charts.font(8.6, 700);
            ctx.fillText(it.pct.toFixed(1) + '%', w - 4, y);
          }
        });
      } else {
        const cols = labels.length > 3 ? 2 : 1;
        const startY = cy + r + 16;
        const colW = w / cols;
        items.forEach((it, i) => {
          const col = i % cols;
          const row = Math.floor(i / cols);
          const x = 4 + col * colW;
          const y = startY + row * 15;
          ctx.fillStyle = it.color;
          ctx.fillRect(x, y - 3.5, 6, 6);
          ctx.textAlign = 'left';
          ctx.fillStyle = COL.ink; ctx.font = Charts.font(8, 600);
          let label = it.label;
          if (label.length > 8) label = label.slice(0, 8) + '…';
          ctx.fillText(label + ' ' + it.pct.toFixed(0) + '%', x + 10, y);
        });
      }
    },

    /* ---------- ③ 동종업계 PER·PBR (dual / per / pbr) ---------- */
    peers(ctx, w, h, d, st) {
      const type = st.type || 'per';
      const labels = d.labels || [];
      const rows = labels.length || 5;
      const barColor = st.barColor || '#8FA0B8';
      const hiColor = st.highlightColor || COL.rose;
      const pad = { l: 84, r: 44, t: 26, b: 10 };
      const gap = 26;
      const both = type === 'dual';
      const panels = both ? [d.per || [], d.pbr || []] : [type === 'pbr' ? (d.pbr || []) : (d.per || [])];
      const titles = both ? ['PER (배)', 'PBR (배)'] : [type === 'pbr' ? 'PBR (배)' : 'PER (배)'];
      const pw = (w - pad.l - pad.r - (both ? gap : 0)) / panels.length;
      const ph = h - pad.t - pad.b;
      const rowH = ph / rows;
      const highlight = typeof d.highlight === 'number' ? d.highlight : 0;

      panels.forEach((vals, p) => {
        const x0 = pad.l + p * (pw + gap);
        const max = Charts.niceMax(Math.max.apply(null, vals.concat([1])) * 1.15);
        ctx.textAlign = 'left';
        ctx.fillStyle = COL.muted; ctx.font = Charts.font(8, 700);
        ctx.fillText(titles[p], x0, 10);
        vals.forEach((v, i) => {
          const bh = Math.min(13, rowH * 0.4);
          const y = pad.t + rowH * i + (rowH - bh) / 2;
          ctx.fillStyle = COL.soft;
          ctx.fillRect(x0, y, pw, bh);
          const bw = Math.max(2, (v / max) * pw);
          ctx.fillStyle = i === highlight ? hiColor : barColor;
          ctx.fillRect(x0, y, bw, bh);
          if (st.showValues !== false) {
            ctx.fillStyle = i === highlight ? hiColor : COL.slate;
            ctx.font = Charts.font(8.2, i === highlight ? 800 : 600);
            ctx.textAlign = 'left';
            const txt = both ? (p === 0 ? Number(v).toFixed(1) : Number(v).toFixed(2)) : (type === 'pbr' ? Number(v).toFixed(2) : Number(v).toFixed(1));
            ctx.fillText(txt, Math.min(x0 + bw + 4, x0 + pw - 20), y + bh / 2);
          }
        });
      });

      labels.forEach((l, i) => {
        const y = pad.t + rowH * i + rowH / 2;
        ctx.textAlign = 'right';
        ctx.fillStyle = i === highlight ? COL.ink : COL.slate;
        ctx.font = Charts.font(8.4, i === highlight ? 800 : 600);
        let label = l;
        if (label.length > 9) label = label.slice(0, 9) + '…';
        ctx.fillText(label, pad.l - 8, y);
      });
    }
  };
  /* ---------- ④ 시장 규모(막대) vs 당사 매출(선) ---------- */
  Charts.market = function (ctx, w, h, d, st) {
    const series = d.series || [];
    const company = d.company || [];
    const years = d.years || [];
    const n = Math.max(1, years.length);
    const unit = d.unit || '';
    const pad = { l: 46, r: 46, t: 26, b: 22 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const max = Charts.niceMax(Math.max.apply(null, series.concat([1])) * 1.12);
    const maxC = Charts.niceMax(Math.max.apply(null, company.concat([1])) * 1.35);
    ctx.strokeStyle = COL.grid; ctx.lineWidth = 1;
    ctx.font = Charts.font(8.2, 500);
    for (let i = 0; i <= 4; i++) {
      const y = pad.t + (ph * i) / 4;
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
      ctx.fillStyle = COL.muted; ctx.textAlign = 'right';
      ctx.fillText(H.chartMoney(max - (max * i) / 4, unit), pad.l - 6, y);
    }
    const band = pw / n;
    const bw = Math.min(46, band * 0.46);
    years.forEach(function (yr, i) {
      const cx = pad.l + band * i + band / 2;
      const bh = Math.max(1, (series[i] / max) * ph);
      const y = pad.t + ph - bh;
      ctx.fillStyle = '#C7D0DC';
      ctx.fillRect(cx - bw / 2, y, bw, bh);
      ctx.fillStyle = COL.slate; ctx.font = Charts.font(8.4, 700); ctx.textAlign = 'center';
      const txt = H.chartLabel(series[i], unit);
      const tw = ctx.measureText(txt).width;
      ctx.fillStyle = bh > 22 ? '#FFFFFF' : COL.slate;
      ctx.fillText(txt, cx, bh > 22 ? y + 12 : y - 8);
      ctx.fillStyle = COL.slate; ctx.font = Charts.font(8.4, 600);
      ctx.fillText(yr, cx, pad.t + ph + 13);
    });
    const xAt = function (i) { return pad.l + band * i + band / 2; };
    const yAt = function (v) { return pad.t + ph - (v / maxC) * ph; };
    ctx.strokeStyle = COL.rose; ctx.lineWidth = 1.7; ctx.lineJoin = 'round';
    ctx.beginPath();
    company.forEach(function (v, i) { i ? ctx.lineTo(xAt(i), yAt(v)) : ctx.moveTo(xAt(i), yAt(v)); });
    ctx.stroke();
    company.forEach(function (v, i) {
      ctx.beginPath(); ctx.arc(xAt(i), yAt(v), 3.4, 0, Math.PI * 2);
      ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = COL.rose; ctx.lineWidth = 1.7; ctx.stroke();
      ctx.fillStyle = COL.rose; ctx.font = Charts.font(8, 700); ctx.textAlign = 'center';
      ctx.fillText(H.chartLabel(v, unit), xAt(i), yAt(v) - 11);
    });
    ctx.textAlign = 'left';
    ctx.fillStyle = '#C7D0DC'; ctx.fillRect(pad.l, 9, 9, 8);
    ctx.fillStyle = COL.slate; ctx.font = Charts.font(8, 600);
    ctx.fillText('시장 규모', pad.l + 13, 13);
    ctx.strokeStyle = COL.rose; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.moveTo(pad.l + 70, 13); ctx.lineTo(pad.l + 84, 13); ctx.stroke();
    ctx.fillStyle = COL.slate; ctx.fillText('당사 매출', pad.l + 88, 13);
    ctx.textAlign = 'right';
    ctx.fillStyle = COL.muted; ctx.font = Charts.font(7.4, 500);
    ctx.fillText(unit, pad.l + pw, 13);
  };

  /* ---------- ⑤ 영업이익 · 영업활동현금흐름 · FCF ---------- */
  Charts.cash = function (ctx, w, h, d, st) {
    const years = d.years || [];
    const op = d.op || [];
    const ocf = d.ocf || [];
    const fcf = d.fcf || [];
    const unit = d.unit || '';
    const n = Math.max(1, years.length);
    const pad = { l: 48, r: 10, t: 26, b: 22 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const hiV = Math.max.apply(null, op.concat(ocf, [1]));
    const loV = Math.min.apply(null, fcf.concat([0]));
    const step = Charts.niceMax((hiV - loV) / 4);
    const max = Math.ceil(hiV / step) * step;
    const min = Math.floor(loV / step) * step;
    const span = (max - min) || 1;
    const zero = pad.t + ph * (max / span);
    ctx.strokeStyle = COL.grid; ctx.lineWidth = 1;
    ctx.fillStyle = COL.muted; ctx.font = Charts.font(8, 500); ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const y = pad.t + (ph * i) / 4;
      const v = max - (span * i) / 4;
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
      ctx.fillText(H.chartMoney(v, unit), pad.l - 5, y);
    }
    const band = pw / n;
    const bw = Math.min(20, band * 0.19);
    years.forEach(function (yr, i) {
      const cx = pad.l + band * i + band / 2;
      [[op[i], COL.navy], [ocf[i], '#8FA0B8'], [fcf[i], COL.rose]].forEach(function (pair, k) {
        const v = Number(pair[0]) || 0;
        const x = cx + (k - 1) * (bw + 3) - bw / 2;
        const bh = Math.abs(v / span) * ph;
        const y = v >= 0 ? zero - bh : zero;
        if (k === 2) {
          ctx.fillStyle = '#fff'; ctx.fillRect(x, y, bw, bh);
          Charts.hatch(ctx, x, y, bw, bh, '#E7A8BE');
          ctx.strokeStyle = COL.rose; ctx.lineWidth = 0.8; ctx.strokeRect(x + 0.5, y + 0.5, bw - 1, Math.max(0, bh - 1));
        } else {
          ctx.fillStyle = pair[1]; ctx.fillRect(x, y, bw, bh);
        }
        if (n <= 4) {
          ctx.fillStyle = k === 2 ? COL.rose : COL.slate;
          ctx.font = Charts.font(7.4, 700); ctx.textAlign = 'center';
          ctx.fillText(H.chartLabel(v, unit), x + bw / 2, v >= 0 ? y - 7 : y + bh + 9);
        }
      });
      ctx.fillStyle = COL.slate; ctx.font = Charts.font(8.4, 600); ctx.textAlign = 'center';
      ctx.fillText(yr, cx, pad.t + ph + 13);
    });
    ctx.textAlign = 'left';
    const legend = [['영업이익', COL.navy], ['영업활동현금흐름', '#8FA0B8'], ['FCF', COL.rose]];
    let lx = pad.l;
    legend.forEach(function (lg) {
      ctx.fillStyle = lg[1]; ctx.fillRect(lx, 9, 9, 8);
      ctx.fillStyle = COL.slate; ctx.font = Charts.font(8, 600);
      ctx.fillText(lg[0], lx + 12, 13);
      lx += 12 + ctx.measureText(lg[0]).width + 14;
    });
  };

  /* ---------- ⑥ 가격 포지셔닝 (당사 vs 경쟁) ---------- */
  Charts.price = function (ctx, w, h, d, st) {
    const labels = d.labels || [];
    const ours = d.ours || [];
    const rivals = d.rivals || [];
    const n = labels.length || 1;
    const pad = { l: 96, r: 52, t: 22, b: 8 };
    const pw = w - pad.l - pad.r;
    const rowH = (h - pad.t - pad.b) / n;
    const max = Math.max.apply(null, ours.concat(rivals, [1])) * 1.05;
    ctx.textAlign = 'left';
    labels.forEach(function (l, i) {
      const y = pad.t + rowH * i + rowH / 2;
      const bh = Math.min(11, rowH * 0.27);
      const name = l.length > 16 ? l.slice(0, 16) + '…' : l;
      ctx.fillStyle = COL.ink; ctx.font = Charts.font(8, 600); ctx.textAlign = 'right';
      ctx.fillText(name, pad.l - 8, y);
      ctx.fillStyle = COL.soft; ctx.fillRect(pad.l, y - bh * 1.5, pw, bh);
      ctx.fillStyle = COL.soft; ctx.fillRect(pad.l, y + bh * 0.5, pw, bh);
      const ow = Math.max(1, (ours[i] / max) * pw);
      const rw = Math.max(1, (rivals[i] / max) * pw);
      ctx.fillStyle = COL.navy; ctx.fillRect(pad.l, y - bh * 1.5, ow, bh);
      ctx.fillStyle = '#C7D0DC'; ctx.fillRect(pad.l, y + bh * 0.5, rw, bh);
      ctx.font = Charts.font(8, 700);
      const labO = H.chartMoney(ours[i], d.unit);
      const labR = H.chartMoney(rivals[i], d.unit);
      const twO = ctx.measureText(labO).width;
      const twR = ctx.measureText(labR).width;
      const insideO = pad.l + ow + 5 + twO > pad.l + pw;
      const insideR = pad.l + rw + 5 + twR > pad.l + pw;
      ctx.textAlign = insideO ? 'right' : 'left';
      ctx.fillStyle = COL.navy;
      ctx.fillText(labO, insideO ? pad.l + ow - 5 : pad.l + ow + 5, y - bh);
      ctx.textAlign = insideR ? 'right' : 'left';
      ctx.fillStyle = COL.muted;
      ctx.fillText(labR, insideR ? pad.l + rw - 5 : pad.l + rw + 5, y + bh);
    });
    ctx.textAlign = 'left';
    ctx.fillStyle = COL.navy; ctx.fillRect(pad.l, 7, 9, 7);
    ctx.fillStyle = COL.slate; ctx.font = Charts.font(8, 600);
    ctx.fillText('실판매가', pad.l + 13, 11);
    ctx.fillStyle = '#C7D0DC'; ctx.fillRect(pad.l + 78, 7, 9, 7);
    ctx.fillStyle = COL.slate; ctx.fillText('정가', pad.l + 91, 11);
  };

  /* ---------- ⑦ 규모 × 영업이익률 산점도 ---------- */
  Charts.scatter = function (ctx, w, h, d, st) {
    const pts = (d.points || []).filter(function (p) { return isFinite(p.x) && isFinite(p.y); });
    if (!pts.length) return;
    const pad = { l: 62, r: 96, t: 22, b: 44 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const xs = pts.map(function (p) { return Math.max(1, p.x); });
    const ys = pts.map(function (p) { return p.y; });
    const xLog = Math.max.apply(null, xs) / Math.min.apply(null, xs) > 30;
    const lx = function (v) { return xLog ? Math.log10(Math.max(1, v)) : v; };
    const xMin = Math.min.apply(null, xs.map(lx)) * 0.94;
    const xMax = Math.max.apply(null, xs.map(lx)) * 1.06;
    const yMax = Charts.niceMax(Math.max.apply(null, ys.concat([1])) * 1.2);
    const px = function (v) { return pad.l + ((lx(v) - xMin) / Math.max(0.0001, xMax - xMin)) * pw; };
    const py = function (v) { return pad.t + ph - (v / yMax) * ph; };
    ctx.strokeStyle = COL.grid; ctx.lineWidth = 1;
    ctx.fillStyle = COL.muted; ctx.font = Charts.font(8, 500); ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const y = pad.t + (ph * i) / 4;
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
      ctx.fillText(H.fmt(yMax - (yMax * i) / 4, 0) + '%', pad.l - 6, y);
    }
    ctx.textAlign = 'center';
    for (let i = 0; i <= 4; i++) {
      const x = pad.l + (pw * i) / 4;
      ctx.strokeStyle = 'rgba(232,236,241,.7)';
      ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, pad.t + ph); ctx.stroke();
      const raw = xLog ? Math.pow(10, xMin + ((xMax - xMin) * i) / 4) : xMin + ((xMax - xMin) * i) / 4;
      ctx.fillStyle = COL.muted; ctx.font = Charts.font(7.6, 500);
      const xt = Math.abs(raw) >= 10000 ? (raw / 10000).toFixed(1) + '조' : H.chartMoney(raw, d.unit);
      ctx.fillText(xt, x, pad.t + ph + 13);
    }
    pts.forEach(function (p, i) {
      const x = px(p.x), y = py(p.y);
      ctx.beginPath(); ctx.arc(x, y, p.hi ? 5.2 : 4, 0, Math.PI * 2);
      ctx.fillStyle = p.hi ? COL.rose : COL.navy; ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = p.hi ? COL.rose : COL.ink;
      ctx.font = Charts.font(p.hi ? 8.4 : 8, p.hi ? 800 : 600);
      let above = false;
      for (let j = 0; j < i; j++) {
        if (Math.abs(px(pts[j].x) - x) < 60 && Math.abs(py(pts[j].y) - y) < 16) above = true;
      }
      ctx.textAlign = 'left';
      ctx.fillText(p.label, x + 7, above ? y - 9 : y - 2);
    });
    ctx.fillStyle = COL.muted; ctx.font = Charts.font(7.6, 600); ctx.textAlign = 'center';
    ctx.fillText(d.xLabel || '', pad.l + pw / 2, pad.t + ph + 31);
    ctx.save();
    ctx.translate(12, pad.t + ph / 2); ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center'; ctx.fillText(d.yLabel || '', 0, 0);
    ctx.restore();
  };

  SRS.Charts = Charts;

  /* =============================================================== REPORT */
  /* v3 — 레퍼런스형 에디토리얼 지면: 표지 → 목차 → Executive Summary →
     본문(섹션별 A4) → 부록. 화면·PDF·DOCX가 같은 구조를 쓴다.          */
  function ed(path, text, tag, cls, extra) {
    const t = tag || 'span';
    return '<' + t + ' class="editable ' + (cls || '') + '" data-edit-id="' + path + '"' + (extra || '') + '>' + esc(text) + '</' + t + '>';
  }

  function decimalsFor(label) {
    if (/PBR/.test(label)) return 2;
    if (/EPS|주당배당/.test(label)) return 2;
    if (/PER|률|ROE|비율|배당/.test(label)) return 1;
    return 0;
  }

  const ccyOf = (r) => (r && r.company && r.company.currency) || 'KRW';

  function badgeFor(r) {
    if (r.mode === 'live') return '<span class="rp-badge live">LIVE AI · ' + esc(r.model || 'API') + '</span>';
    if (r.material) return '<span class="rp-badge mat">' + esc(r.dataBadge || '참고 자료 반영') + '</span>';
    if (r.isPreset) return '<span class="rp-badge">프리셋 검증 데이터</span>';
    const pv = r.prov && r.prov.financial;
    if (pv && pv.verified) return '<span class="rp-badge">' + esc(pv.label || '실측') + ' · ' + esc(pv.asOf || '') + '</span>';
    return '<span class="rp-badge sim">내장 시뮬레이션</span>';
  }

  const TYPE_CLASS = { '외신': 'g', '공시': 'f', '뉴스': 'n', '컨퍼런스콜': 'c', '자료': 's' };

  function linesEd(path, text, cls) {
    const arr = String(text === null || text === undefined ? '' : text).split('\n');
    return arr.map(function (l, i) {
      return ed(path + '.' + i, l, 'span', (cls || '') + ' rp-line');
    }).join('');
  }

  function ymd(d) {
    return d.getFullYear() + '.' + pad(d.getMonth() + 1);
  }

  function renderReport(preserveScroll) {
    const r = state.report;
    if (!r) return;
    if (!r.editorial || r.editorial.v !== 3) SRS.editorialFor(r);
    const E = r.editorial;
    const c = r.company;
    const ccy = ccyOf(r);
    const prov = (r.prov && r.prov.financial) || null;
    const finSrc = prov && (prov.kind === 'sec' || prov.kind === 'filing')
      ? { src: (prov.label || (prov.kind === 'sec' ? 'SEC 실측' : '공시·집계 실측')) + ' · ' + (prov.asOf || ''), srcKind: 'sec' }
      : { src: '내장 추정', srcKind: 'est' };
    const scrollTop = preserveScroll && stageScroll ? stageScroll.scrollTop : 0;
    const now = new Date();
    const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][now.getMonth()];
    const brandLine = (E.cover.brand || BRAND);
    const chrome = {
      right: brandLine + ' · ' + MON + ' ' + now.getFullYear(),
      foot: c.name + ((c.ticker && c.ticker !== '—') || (c.code && c.code !== '—') ? '(' + (c.ticker && c.ticker !== '—' ? c.ticker : c.code) + ')' : '') + ' 기업분석 · ' + now.getFullYear() + '년 ' + (now.getMonth() + 1) + '월'
    };

    reportEl.innerHTML = '';
    reportEl.hidden = false;
    emptyEl.hidden = true;
    reportEl.classList.remove('reveal');

    const pages = [];
    const tocPos = {};
    let figNo = 1;

    function addPage(label, heads) {
      const el = document.createElement('section');
      el.className = 'rp-page' + (heads && heads.cont ? ' rp-page--cont' : '') + (heads && heads.cls ? ' ' + heads.cls : '');
      el.innerHTML =
        '<header class="rp-run"><span class="rp-run-l">' + esc(label) + '</span><span class="rp-run-r">' + esc(chrome.right) + '</span></header>' +
        '<div class="rp-body"></div>' +
        '<footer class="rp-foot"><span class="rp-foot-l">' + esc(chrome.foot) + '</span><span class="rp-pnum"></span></footer>';
      reportEl.appendChild(el);
      const page = { el: el, body: el.querySelector('.rp-body'), label: label };
      pages.push(page);
      return page;
    }

    function over(el) { return el.scrollHeight - el.clientHeight > 1; }
    function freeSpace(body) {
      const last = body.lastElementChild;
      if (!last) return body.clientHeight;
      return body.clientHeight - (last.offsetTop + last.offsetHeight);
    }

    function nodeOf(html) {
      const t = document.createElement('template');
      t.innerHTML = html.trim();
      return t.content.firstElementChild;
    }

    function flow(label, chunks, key, cls) {
      let page = addPage(label, { cls: cls });
      const first = page;
      if (key) { first.el.setAttribute('data-key', key); tocPos[key] = pages.length; }
      chunks.forEach(function (html) {
        if (!html) return;
        let node;
        try { node = nodeOf(html); } catch (e) { return; }
        if (!node) return;
        page.body.appendChild(node);
        if (over(page.body) && page.body.children.length > 1) {
          page.body.removeChild(node);
          page = addPage(label, { cont: true, cls: cls });
          page.body.appendChild(node);
        }
      });
      if (over(page.body)) page.el.classList.add('is-tall');
      else {
        const kids = page.body.children;
        const last = kids[kids.length - 1];
        if (last && last.classList.contains('rp-callout-chunk') && kids.length > 2) {
          const free = freeSpace(page.body);
          if (free > 90) last.classList.add('push-bottom');
        }
      }
      return first;
    }

    function chunk(html, cls) {
      return '<div class="rp-chunk ' + (cls || '') + '">' + html + '</div>';
    }

    /* ------------------------------------------------------------ COVER */
    (function cover() {
      const nameSize = E.cover.name.length > 11 ? 38 : E.cover.name.length > 7 ? 44 : 52;
      const titleLines = (E.cover.title || []).map(function (t) { return esc(t); }).join('<br>');
      const titleSize = (E.cover.title || []).join('').length > 30 ? 18 : 20.5;
      const deckLines = String(E.cover.deck || '').split('\n').map(function (l) { return esc(l); });
      const kpis = (E.cover.kpis || []).map(function (k, i) {
        return '<div class="rp-ckpi">' +
          '<div class="rp-ckpi-v' + (String(k.value).length > 12 ? ' xs' : String(k.value).length > 9 ? ' sm' : '') + '">' + ed('editorial.cover.kpis.' + i + '.value', k.value) + '</div>' +
          '<div class="rp-ckpi-l">' + ed('editorial.cover.kpis.' + i + '.label', k.label) + '</div>' +
          '<div class="rp-ckpi-s">' + ed('editorial.cover.kpis.' + i + '.sub', k.sub) + '</div>' +
          '</div>';
      }).join('');
      const el = document.createElement('section');
      el.className = 'rp-page rp-cover';
      el.innerHTML =
        '<div class="rp-cv-top"><span class="rp-cv-sq"></span><span class="rp-cv-kicker">INDUSTRY &amp; EQUITY RESEARCH</span><span class="rp-cv-year">' + now.getFullYear() + '</span></div>' +
        '<div class="rp-cv-rule"></div>' +
        '<div class="rp-cv-lines"></div>' +
        '<div class="rp-cv-conf">CONFIDENTIAL</div>' +
        '<div class="rp-cv-mark">' + ed('editorial.cover.kicker', E.cover.kicker, 'span', 'rp-cv-mark-t') + '</div>' +
        '<div class="rp-cv-date">' + ed('editorial.cover.dateLine', E.cover.dateLine, 'span') + '</div>' +
        '<h1 class="rp-cv-name" style="font-size:' + nameSize + 'pt">' + ed('editorial.cover.name', E.cover.name, 'span') + '</h1>' +
        '<div class="rp-cv-bar"></div>' +
        '<div class="rp-cv-title" style="font-size:' + titleSize + 'pt">' + linesEd('editorial.cover.title', (E.cover.title || []).join('\n'), 'rp-cv-tline') + '</div>' +
        '<div class="rp-cv-deck">' + linesEd('editorial.cover.deck', E.cover.deck || '', 'rp-cv-dline') + '</div>' +
        '<div class="rp-cv-kpis">' + kpis + '</div>' +
        '<div class="rp-cv-foot"><span>작성 ' + esc(r.analyst || '박영준') + '</span><span>데이터 기준 ' + esc(E.cover.dateLine.replace(' 기준', '')) + '</span><span>' + esc(E.cover.brand || BRAND) + '</span></div>' +
        '<span class="rp-badge-cover">' + badgeFor(r) + '</span>';
      reportEl.appendChild(el);
      pages.push({ el: el, body: null, label: 'COVER' });
    })();

    /* --------------------------------------------------------- CONTENTS */
    (function contents() {
      const rows = (E.contents.rows || []).map(function (row, i) {
        return '<div class="rp-toc-row">' +
          '<span class="rp-toc-no">' + esc(row.no) + '</span>' +
          '<span class="rp-toc-tag">' + ed('editorial.contents.rows.' + i + '.tag', row.tag) + '</span>' +
          '<span class="rp-toc-main"><b>' + ed('editorial.contents.rows.' + i + '.title', row.title) + '</b>' +
          '<i>' + ed('editorial.contents.rows.' + i + '.desc', row.desc || '') + '</i></span>' +
          '<span class="rp-toc-pg" data-toc="' + esc(row.key) + '">' + '—' + '</span>' +
          '</div>';
      }).join('');
      const about = (E.contents.about || []).map(function (t, i) {
        return '<li>' + ed('editorial.contents.about.' + i, t) + '</li>';
      }).join('');
      const chunks = [
        chunk('<div class="rp-cont-head"><span class="rp-cont-en">CONTENTS</span><span class="rp-cont-ko">목차</span></div>' +
          '<div class="rp-toc">' + rows +
          '<div class="rp-toc-row rp-toc-app"><span class="rp-toc-no">—</span><span class="rp-toc-tag">부록</span>' +
          '<span class="rp-toc-main"><b>데이터 노트와 출처</b><i>기준·회계·인용 자료·용어</i></span>' +
          '<span class="rp-toc-pg" data-toc="appendix">—</span></div></div>'),
        chunk('<div class="rp-about"><div class="rp-about-h">이 보고서에 대하여</div><ul>' + about + '</ul></div>'),
        chunk('<div class="rp-oneliner"><span class="rp-ol-label">한 문장 요약</span><p>' + ed('editorial.contents.oneLiner', E.contents.oneLiner) + '</p></div>'),
        (function () {
          const ds = SRS.dataStatusFor ? SRS.dataStatusFor(r) : null;
          if (!ds) return '';
          return '<div class="rp-dstatus ' + ds.kind + '"><span class="rp-ds-badge">' + esc(ds.label) + '</span>' +
            '<p>' + esc(ds.text) + '</p></div>';
        })()
      ];
      flow('INDEX', chunks, 'contents');
    })();

    /* --------------------------------------------------- EXECUTIVE SUMMARY */
    (function exec() {
      const headText = (E.exec.headline || []).join('\n');
      const three = (E.exec.three || []).map(function (t, i) {
        return '<div class="rp-three-row"><span class="rp-three-no">' + pad(i + 1) + '</span>' +
          '<span class="rp-three-t">' + ed('editorial.exec.three.' + i, t) + '</span></div>';
      }).join('');
      const kpis = (E.exec.kpis || []).map(function (k, i) {
        return '<div class="rp-kpi">' +
          '<div class="rp-kpi-v">' + ed('editorial.exec.kpis.' + i + '.value', k.value) + '</div>' +
          '<div class="rp-kpi-l">' + ed('editorial.exec.kpis.' + i + '.label', k.label) + '</div>' +
          '<div class="rp-kpi-s">' + ed('editorial.exec.kpis.' + i + '.sub', k.sub) + '</div>' +
          '<div class="rp-kpi-src">' + ed('editorial.exec.kpis.' + i + '.src', k.src || '') + '</div>' +
          '</div>';
      }).join('');
      const trans = (E.exec.transitions || []).map(function (t, i) {
        return '<div class="rp-tr"><span class="rp-tr-no">' + esc(t.no) + '</span>' +
          '<div class="rp-tr-t">' + linesEd('editorial.exec.transitions.' + i + '.title', t.title) + '</div>' +
          '<p>' + ed('editorial.exec.transitions.' + i + '.body', t.body) + '</p></div>';
      }).join('');
      const q = E.exec.question || {};
      const chunks = [
        chunk('<div class="rp-es-eyebrow">EXECUTIVE SUMMARY</div>' +
          '<h1 class="rp-es-head">' + linesEd('editorial.exec.headline', headText, 'rp-es-hline') + '</h1>' +
          '<div class="rp-es-top"><p class="rp-es-lead">' + ed('editorial.exec.lead', E.exec.lead) + '</p>' +
          '<div class="rp-es-side"><div class="rp-es-side-h">세 줄 요약</div>' + three + '</div></div>'),
        chunk('<div class="rp-kpis">' + kpis + '</div>', 'rp-kpis-chunk'),
        chunk('<div class="rp-trans"><div class="rp-trans-h">세 가지 전환</div><div class="rp-trans-grid">' + trans + '</div></div>'),
        chunk('<div class="rp-question"><span class="rp-q-label">' + ed('editorial.exec.question.label', q.label || '질문') + '</span>' +
          '<p class="rp-q-head">' + ed('editorial.exec.question.head', q.head || '') + '</p>' +
          '<p class="rp-q-note">' + ed('editorial.exec.question.note', q.note || '') + '</p></div>')
      ];
      flow('EXECUTIVE SUMMARY', chunks, 'exec');
    })();

    /* ----------------------------------------------------------- TABLES */
    /* 수치 교차검증: 같은 표 안에서 산술 재계산이 가능한 값은 2경로로 확인한다.
       - 비중/구성 열 합 = 100±1, 합계·계 행 = 열 합, 비중 변화 합 ≈ 0
       검증 경로가 없는 표는 '단일 출처'로 정직하게 표시한다. */
    function auditTable(cols, rows, title) {
      const num = function (v) {
        if (v === null || v === undefined) return null;
        const t = String(v).replace(/[,₩$%\s]/g, '').replace(/[−–]/g, '-');
        if (!/^[+-]?\d+(\.\d+)?$/.test(t)) return null;
        return parseFloat(t);
      };
      let checked = 0, ok = 0;
      cols.forEach(function (h, ci) {
        if (ci === 0) return;
        if (/비중 변화/.test(h)) {
          const vals = rows.map(function (r) { return num(String(r[ci] || '').replace(/[^0-9.+-]/g, '')); }).filter(function (v) { return v !== null; });
          if (vals.length >= 2) {
            checked++;
            if (Math.abs(vals.reduce(function (a, b) { return a + b; }, 0)) <= 0.6) ok++;
          }
          return;
        }
        if (/비중|구성|%/.test(h) && !/브랜드|포트폴리오/.test(title || '')) {
          const vals = rows.map(function (r) { return num(String(r[ci] || '').replace('%', '')); }).filter(function (v) { return v !== null; });
          if (vals.length >= 2 && vals.every(function (v) { return v >= 0 && v <= 100; })) {
            checked++;
            if (Math.abs(vals.reduce(function (a, b) { return a + b; }, 0) - 100) <= 1.2) ok++;
          }
        }
      });
      rows.forEach(function (row, ri) {
        if (!/합계|^계$|총계/.test(String(row[0] || ''))) return;
        cols.forEach(function (h, ci) {
          if (ci === 0) return;
          const total = num(row[ci]);
          if (total === null) return;
          let sum = 0, seen = 0;
          rows.forEach(function (r2, rj) {
            if (rj === ri) return;
            const v = num(r2[ci]);
            if (v !== null) { sum += v; seen++; }
          });
          if (seen >= 2) { checked++; if (Math.abs(sum - total) / Math.max(1, Math.abs(total)) <= 0.01) ok++; }
        });
      });
      return { checked: checked, ok: ok };
    }

    function table(opts) {
      const rawCols = opts.columns || [];
      const rawRows = opts.rows || [];
      /* 헤더 칸수와 본문 칸수가 어긋나면 칸이 밀리므로 즉시 알린다 */
      if (rawRows.some(function (r) { return (Array.isArray(r) ? r.length : 1) !== rawCols.length; })) {
        console.warn('[table] header/body cell count mismatch', opts.title || '',
          'cols=' + rawCols.length, 'rows=' + JSON.stringify(rawRows.map(function (r) { return Array.isArray(r) ? r.length : 1; })));
      }
      let rows = rawRows.map(function (r) { return Array.isArray(r) ? r.slice() : [r]; });
      /* 값이 하나도 없는 열은 그리지 않는다 (빈 머리글 열 방지) */
      const dropCols = [];
      rawCols.forEach(function (_, ci) {
        const allEmpty = rows.length > 0 && rows.every(function (r) {
          const v = r[ci];
          return v === undefined || String(v).trim() === '' || String(v).trim() === 'null';
        });
        if (allEmpty) dropCols.push(ci);
      });
      let cols0 = rawCols;
      if (dropCols.length) {
        cols0 = rawCols.filter(function (_, ci) { return dropCols.indexOf(ci) < 0; });
        rows = rows.map(function (r) { return r.filter(function (_, ci) { return dropCols.indexOf(ci) < 0; }); });
      }
      const maxCols = Math.max(cols0.length, 1, rows.reduce(function (a, r) { return Math.max(a, r.length); }, 0));
      const cols = cols0.slice();
      while (cols.length < maxCols) cols.push('');
      rows.forEach(function (r) { while (r.length < maxCols) r.push(''); });
      const pathOf = opts.pathFn || function (ri, ci) { return opts.path + '.' + ri + '.' + ci; };
      /* 열 성격은 값에서 판정한다: 숫자 열=우측 정렬·줄바꿈 금지, 텍스트 열=단어 단위 줄바꿈 */
      const NUMRE = /^[-−–]?[$₩]?\s?[\d][\d,.\s]*\s*(?:%|%p|bp|pt|배|배수|x|원|억원|조원|천원|백만|십억|M|B|K|USD|KRW|달러|주|건|년|개|대|쪽|p)?$/;
      const kinds = cols.map(function (_, ci) {
        if (ci === 0) return 'name';
        const vals = rows.map(function (r) {
          const v = String(r[ci] === null || r[ci] === undefined ? '' : r[ci]).trim();
          return v;
        }).filter(function (v) { return v && v !== '미확인' && v !== '—' && v !== '-' && v !== 'n/a'; });
        if (!vals.length) return 'name';
        const hit = vals.filter(function (v) { return NUMRE.test(v); }).length;
        return hit / vals.length >= 0.7 ? 'num' : 'name';
      });
      const align = cols.map(function (_, i) { return (opts.align && opts.align[i]) || kinds[i]; });
      const head = cols.map(function (col, i) {
        return '<th class="' + (align[i] === 'num' ? 'num' : 'name') + '">' + esc(col) + '</th>';
      }).join('');
      const body = rows.map(function (row, ri) {
        const emph = opts.emphRow === ri || (opts.emphFirst && ri === 0);
        return '<tr' + (emph ? ' class="emph"' : '') + '>' + row.map(function (cell, ci) {
          return '<td class="' + (align[ci] === 'num' ? 'num' : 'name') + '">' + ed(pathOf(ri, ci), (String(cell === null || cell === undefined ? '' : cell).trim() === '' ? '미확인' : cell)) + '</td>';
        }).join('') + '</tr>';
      }).join('');
      const srcBadge = opts.src ? '<span class="rp-dsrc ' + esc(opts.srcKind || 'est') + '">' + esc(opts.src) + '</span>' : '';
      const aud = auditTable(cols, rows, opts.title);
      const vBadge = aud.checked
        ? '<span class="rp-vsrc ' + (aud.ok === aud.checked ? 'ok' : 'bad') + '" title="표 안 산술 재계산으로 다시 확인한 수치">' +
          (aud.ok === aud.checked ? '검증 ' + aud.ok + '/' + aud.checked : '교차검증 불일치 ' + (aud.checked - aud.ok) + '건') + '</span>'
        : '<span class="rp-vsrc single" title="원본 소스가 하나여서 2경로 확인이 불가능한 수치">단일 출처</span>';
      return chunk('<div class="rp-tcap"><span>' + esc(opts.title) + '</span><span>' + vBadge + srcBadge + esc(opts.unit || '') + '</span></div>' +
        '<div class="rp-tw"><table class="rp-table ' + (opts.cls || '') + (cols.length >= 8 ? ' dense' : '') + '" data-cols="' + cols.length + '"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>' +
        (opts.note ? '<div class="rp-note">' + esc(opts.note) + '</div>' : ''), 'rp-table-chunk' + (opts.chunkCls ? ' ' + opts.chunkCls : ''));
    }

    function fig(key, title, source, pathTitle, pathSource) {
      const no = figNo++;
      return chunk('<div class="rp-fhead"><span class="rp-fno">그림 ' + no + '</span>' +
        '<span class="rp-ftitle">' + ed(pathTitle, title) + '</span>' +
        '<span class="rp-funit">' + ed(pathSource, source || '') + '</span></div>' +
        '<div class="rp-canvas chart-' + key + '"><canvas data-chart="' + key + '" aria-label="' + esc(title) + '"></canvas></div>', 'rp-fig-chunk');
    }

    /* --------------------------------------------------------- SECTIONS */
    const sections = r.sections || [];
    const secChunks = [];
    sections.forEach(function (sec, si) {
      const paras = (sec.groups && sec.groups[0] && sec.groups[0].paragraphs) || sec.paragraphs || [];
      const pGroups = [];
      if (paras.length) pGroups.push(paras);

      const chunks = [];
      chunks.push(chunk('<div class="rp-eyebrow">' + esc(sec.no) + '&nbsp;&nbsp;' + ed('sections.' + si + '.tag', sec.tag || '분석') + '</div>' +
        '<h1 class="rp-h1">' + ed('sections.' + si + '.headline', sec.headline || sec.title) + '</h1>' +
        (sec.lead ? '<p class="rp-lead">' + ed('sections.' + si + '.lead', sec.lead) + '</p>' : ''), 'rp-sechead'));

      pGroups.forEach(function (group) {
        const html = group.map(function (p, pi) {
          return '<p class="rp-p">' + ed('sections.' + si + '.paragraphs.' + pi, p) + '</p>';
        }).join('');
        chunks.push(chunk('<div class="rp-cols">' + html + '</div>', 'rp-cols-chunk'));
      });

      if ((sec.bullets || []).length) {
        const bl = sec.bullets.map(function (b, bi) {
          return '<li><span class="rp-bk">' + ed('sections.' + si + '.bullets.' + bi + '.0', b[0]) + '</span>' +
            '<span class="rp-bv">' + ed('sections.' + si + '.bullets.' + bi + '.1', b[1]) + '</span></li>';
        }).join('');
        chunks.push(chunk('<ul class="rp-bullets">' + bl + '</ul>', 'rp-bullet-chunk'));
      }

      (sec.blocks || []).forEach(function (b) {
        if (b.market && r.marketTable && r.market) {
          chunks.push(table({
            columns: r.marketTable.columns, rows: r.marketTable.rows,
            title: '시장 규모 추정', unit: r.market.unit + ' · 점유율 %', src: '내장 추정', srcKind: 'est',
            note: r.marketTable.note, path: 'marketTable.rows', cls: 'market',
            align: ['name', 'num', 'num', 'num', 'num', 'name']
          }));
          chunks.push(fig('market', r.market.title, (r.market.note || ''), 'market.title', 'market.note'));
        } else if (b.chart === 'region') {
          if (!r.region || !(r.region.values || []).length) return;
          chunks.push(fig('region', r.region.title, r.region.note || '', 'region.title', 'region.note'));
        } else if (b.chart === 'cash') {
          if (!r.cashflow) return;
          chunks.push(fig('cash', r.cashflow.title, r.cashflow.source, 'cashflow.title', 'cashflow.source'));
        } else if (b.chart === 'price') {
          if (!r.priceMap) return;
          chunks.push(fig('price', r.priceMap.title, r.priceMap.source, 'priceMap.title', 'priceMap.source'));
        } else if (b.scatter) {
          if (!r.scatter) return;
          chunks.push(fig('scatter', r.scatter.title, r.scatter.source, 'scatter.title', 'scatter.source'));
        } else if (b.segmentTrend && r.segmentTrend) {
          chunks.push(table({
            columns: r.segmentTrend.columns, rows: r.segmentTrend.rows,
            title: '사업부문별 매출 추이', unit: (ccyOf(r) === 'USD' ? 'USD $M' : 'KRW 억원'), src: '내장 추정', srcKind: 'est',
            note: r.segmentTrend.note, path: 'segmentTrend.rows', cls: 'mix',
            align: ['name', 'num', 'num', 'num', 'num']
          }));
        } else if (b.region && r.regionTable) {
          chunks.push(table({
            columns: r.regionTable.columns, rows: r.regionTable.rows,
            title: '지역별 매출 구성', unit: '비중 · 분기 매출',
            note: r.regionTable.note, path: 'regionTable.rows', cls: 'region',
            align: ['name', 'num', 'num', 'num', 'name']
          }));
          if (r.region && (r.region.values || []).length) {
            chunks.push(fig('region', r.region.title, r.region.note || r.region.source || '', 'region.title', 'region.note'));
          }
        } else if (b.cost && r.costTable) {
          chunks.push(table({
            columns: r.costTable.columns, rows: r.costTable.rows,
            title: '원가 · 판관비 구조', unit: '매출 대비 %', src: finSrc.src, srcKind: finSrc.srcKind,
            note: r.costTable.note, path: 'costTable.rows', cls: 'cost',
            align: ['name', 'num', 'num', 'num', 'name']
          }));
        } else if (b.balance && r.balanceTable) {
          chunks.push(table({
            columns: r.balanceTable.columns, rows: r.balanceTable.rows,
            title: '재무상태표 요약', unit: (ccyOf(r) === 'USD' ? 'USD $M' : 'KRW 억원'), src: finSrc.src, srcKind: finSrc.srcKind,
            note: r.balanceTable.note, path: 'balanceTable.rows', cls: 'balance',
            align: ['name', 'num', 'num', 'num']
          }));
        } else if (b.kpis && r.kpiStrip) {
          const cards = r.kpiStrip.map(function (k, i) {
            return '<div class="rp-mini"><span class="rp-mini-l">' + ed('kpiStrip.' + i + '.label', k.label) + '</span>' +
              '<b class="rp-mini-v">' + ed('kpiStrip.' + i + '.value', k.value) + '</b>' +
              '<i>' + ed('kpiStrip.' + i + '.sub', k.sub || '') + '</i></div>';
          }).join('');
          chunks.push(chunk('<div class="rp-block-h">재무 KPI <span>수익성 · 안정성 · 현금</span></div><div class="rp-mini-grid">' + cards + '</div>', 'rp-kpi4-chunk'));
        } else if (b.returnTable && r.returnTable) {
          chunks.push(table({
            columns: r.returnTable.columns, rows: r.returnTable.rows,
            title: '주주환원', unit: (ccyOf(r) === 'USD' ? 'USD' : 'KRW'), src: finSrc.src, srcKind: finSrc.srcKind,
            note: r.returnTable.note, path: 'returnTable.rows', cls: 'return',
            align: ['name', 'num', 'num', 'num']
          }));
        } else if (b.consensus && r.consensus) {
          chunks.push(table({
            columns: r.consensus.columns, rows: r.consensus.rows,
            title: '추정 범위 (자체 시나리오)', unit: '목표주가 · 영업이익', src: '내장 추정', srcKind: 'est',
            note: r.consensus.note, path: 'consensus.rows', cls: 'consensus',
            align: ['name', 'name', 'num', 'num', 'num']
          }));
          const sm = r.consensus.summary || {};
          chunks.push(chunk('<div class="rp-consensus-bar"><span>시나리오 ' + ed('consensus.summary.count', String(sm.count || 0)) + '개</span>' +
            '<b>기준 목표가 ' + ed('consensus.summary.avg', sm.avg || '—') + '</b>' +
            '<i>최고 ' + ed('consensus.summary.high', sm.high || '—') + ' · 최저 ' + ed('consensus.summary.low', sm.low || '—') + '</i></div>', 'rp-consensus-chunk'));
        } else if (b.brand && r.brandTable && (r.brandTable.rows || []).length && (r.brandTable.rows || []).every(function (row) { return Array.isArray(row) && row.length === r.brandTable.columns.length; })) {
          chunks.push(table({
            columns: r.brandTable.columns, rows: r.brandTable.rows,
            title: '브랜드 · 카테고리 포트폴리오', unit: '매출 비중', src: '회사·채널 공시', srcKind: 'est',
            note: r.brandTable.note, path: 'brandTable.rows', cls: 'port',
            align: ['name', 'name', 'name', 'num', 'num']
          }));
        } else if (b.lineage && r.lineage) {
          const steps = (r.lineage.steps || []).map(function (st, i) {
            return '<div class="rp-lin"><span class="rp-lin-no">' + esc(st[0]) + '</span>' +
              '<span class="rp-lin-yr">' + ed('lineage.steps.' + i + '.1', st[1]) + '</span>' +
              '<b>' + ed('lineage.steps.' + i + '.2', st[2]) + '</b>' +
              '<p>' + ed('lineage.steps.' + i + '.3', st[3]) + '</p></div>';
          }).join('<div class="rp-lin-arrow">→</div>');
          chunks.push(chunk('<div class="rp-block-h">' + ed('lineage.title', r.lineage.title) + '<span>세대별 제품·공정</span></div><div class="rp-lineage">' + steps + '</div>', 'rp-lineage-chunk'));
        } else if (b.group === 1 && sec.groups && sec.groups[1]) {
          const g = sec.groups[1];
          const ps = (g.paragraphs || []).map(function (pp, pi) {
            return '<p class="rp-p">' + ed('sections.' + si + '.paragraphsB.' + pi, pp) + '</p>';
          }).join('');
          chunks.push(chunk('<div class="rp-subhead"><span>04-2</span><h2>' + ed('sections.' + si + '.subhead', g.title || '') + '</h2>' +
            (g.lead ? '<p>' + ed('sections.' + si + '.leadB', g.lead) + '</p>' : '') + '</div>' +
            (ps ? '<div class="rp-cols">' + ps + '</div>' : ''), 'rp-sub-chunk'));
        } else if (b.pull2 && sec.pull2) {
          chunks.push(chunk('<div class="rp-callout"><div class="rp-co-t">' + ed('sections.' + si + '.pull2.title', sec.pull2.title) + '</div>' +
            '<p>' + ed('sections.' + si + '.pull2.body', sec.pull2.body) + '</p></div>', 'rp-callout-chunk'));
        } else if (b.chart === 'annual') {
          if (!r.chart1 || !(r.chart1.revenue || []).some(function (v) { return v !== null && v !== undefined && isFinite(v); })) return;
          chunks.push(fig('annual', r.chart1.title, (r.chart1.unit ? '단위: ' + r.chart1.unit + ' · ' : '') + (r.chart1.source || ''), 'chart1.title', 'chart1.source'));
        } else if (b.chart === 'segments') {
          if (!r.segments || !(r.segments.values || []).some(function (v) { return Number(v) > 0; })) return;
          chunks.push(fig('segments', r.segments.title || '사업부문별 매출 비중', r.segments.source || r.segments.note || '', 'segments.title', 'segments.source'));
        } else if (b.chart === 'peers') {
          if (!r.peers || !(r.peers.per || []).some(function (v) { return v !== null && v !== undefined && isFinite(v); })) return;
          chunks.push(fig('peers', r.peers.title, r.peers.source, 'peers.title', 'peers.source'));
        } else if (b.table === 'key' && r.keyTable) {
          const kt = r.keyTable;
          chunks.push(table({
            columns: ['구분'].concat(kt.columns), rows: kt.rows.map(function (row) {
              return [row.label].concat(row.values.map(function (v) {
                return typeof v === 'number' ? H.fmt(v, decimalsFor(row.label)) : String(v);
              }));
            }),
            title: '손익 요약', unit: (ccy === 'USD' ? 'USD $M · ' : 'KRW 억원 · ') + (r.company.fiscal || '연결 기준'),
            src: finSrc.src, srcKind: finSrc.srcKind,
            note: kt.note, cls: 'key', emphRow: 0,
            pathFn: function (ri, ci) { return ci === 0 ? 'keyTable.rows.' + ri + '.label' : 'keyTable.rows.' + ri + '.values.' + (ci - 1); },
            align: ['name'].concat(kt.columns.map(function () { return 'num'; }))
          }));
        } else if (b.table === 'product' && r.productTable) {
          chunks.push(table({
            columns: r.productTable.columns, rows: r.productTable.rows,
            title: '제품·사업 포트폴리오', unit: (ccy === 'USD' ? '단위: USD' : '단위: 원'),
            note: r.productTable.note, path: 'productTable.rows', cls: 'product',
            align: ['name', 'name', 'num', 'name']
          }));
        } else if (b.table === 'peers' && r.peerTable) {
          chunks.push(table({
            columns: r.peerTable.columns, rows: r.peerTable.rows,
            title: '동종업계 비교', unit: ccy === 'USD' ? 'USD · 배 · %' : '원 · 배 · %',
            note: r.peerTable.note, path: 'peerTable.rows', cls: 'peer', emphRow: 0,
            align: ['name', 'num', 'num', 'num', 'num', 'name']
          }));
        } else if (b.table === 'region' && r.regionTable) {
          chunks.push(table({
            columns: r.regionTable.columns, rows: r.regionTable.rows,
            title: '지역별 매출 구성', unit: '비중 · 분기 매출',
            note: r.regionTable.note, path: 'regionTable.rows', cls: 'region',
            align: ['name', 'num', 'num', 'num']
          }));
        } else if (b.table === 'growth' && (r.growthTable || r.growthDrivers)) {
          const gt = r.growthTable || { columns: ['성장 동력', '근거', '시점', '기여도'], rows: (r.growthDrivers || []).map(function (g) { return [g[0], g[1], g[2], g[3]]; }), note: '자료: 사업보고서·실적발표, 내장 추정.' };
          chunks.push(table({
            columns: gt.columns, rows: gt.rows, title: '성장 동력', unit: '기여도 추정',
            note: gt.note, path: 'growthTable.rows', cls: 'growth',
            align: ['name', 'name', 'num', 'num']
          }));
        } else if (b.table === 'matrix' && r.matrix) {
          chunks.push(table({
            columns: r.matrix.columns, rows: r.matrix.rows, title: '경쟁력 매트릭스', unit: '순위 기반 5점 척도',
            note: r.matrix.note, path: 'matrix.rows', cls: 'matrix',
            align: ['name', 'num', 'num', 'num', 'num', 'num']
          }));
        } else if (b.table === 'material' && r.materialTable) {
          chunks.push(table({
            columns: r.materialTable.columns, rows: r.materialTable.rows, title: '첨부 자료 요약', unit: '원문 추출',
            note: r.materialTable.note, path: 'materialTable.rows', cls: 'material',
            align: r.materialTable.columns.map(function (_, i) { return i ? 'name' : 'name'; })
          }));
        } else if (b.valuation && r.valuation) {
          const v = r.valuation;
          const rows = v.rows.map(function (row, ri) {
            return '<tr><th scope="row">' + ed('valuation.rows.' + ri + '.0', row[0]) + '</th>' +
              '<td>' + ed('valuation.rows.' + ri + '.1', row[1]) + '</td></tr>';
          }).join('');
          chunks.push(chunk('<div class="rp-valhead"><span>VALUATION</span><b>' + ed('valuation.title', v.title) + '</b></div>' +
            '<div class="rp-valmethod">' + ed('valuation.method', v.method) + '</div>' +
            '<table class="rp-vtable"><tbody>' + rows + '</tbody></table>' +
            '<div class="rp-note">' + ed('valuation.note', v.note || '') + '</div>', 'rp-val-chunk'));
        } else if (b.pull && sec.pull) {
          chunks.push(chunk('<div class="rp-callout"><div class="rp-co-t">' + ed('sections.' + si + '.pull.title', sec.pull.title) + '</div>' +
            '<p>' + ed('sections.' + si + '.pull.body', sec.pull.body) + '</p></div>', 'rp-callout-chunk'));
        } else if (b.flow && r.flowTable) {
          chunks.push(table({
            columns: r.flowTable.columns, rows: r.flowTable.rows,
            title: '수급 · 주주구조 · 거버넌스', unit: '확인된 공시 기준',
            note: r.flowTable.note, path: 'flowTable.rows', cls: 'flow',
            align: ['name', 'name', 'name']
          }));
        } else if (b.chain && sec.chain) {
          const steps = sec.chain.steps.map(function (s, ci) {
            return '<div class="rp-chain-card"><span class="rp-chain-no">' + esc(s.no) + '</span>' +
              '<span class="rp-chain-tag">' + ed('sections.' + si + '.chain.steps.' + ci + '.tag', s.tag || '') + '</span>' +
              '<b>' + ed('sections.' + si + '.chain.steps.' + ci + '.title', s.title) + '</b>' +
              '<p>' + ed('sections.' + si + '.chain.steps.' + ci + '.body', s.body) + '</p>' +
              '<div class="rp-chain-foot">' + (s.foot || []).map(function (f, fi) {
                return '<span>' + ed('sections.' + si + '.chain.steps.' + ci + '.foot.' + fi, f) + '</span>';
              }).join('') + '</div></div>' + (ci < sec.chain.steps.length - 1 ? '<div class="rp-chain-arrow">→</div>' : '');
          }).join('');
          chunks.push(chunk('<div class="rp-block-h">' + ed('sections.' + si + '.chain.title', sec.chain.title) + '</div>' +
            '<div class="rp-chain">' + steps + '</div>', 'rp-chain-chunk'));
        } else if (b.scenarios && sec.scenarios) {
          const cards = sec.scenarios.map(function (s, ci) {
            return '<div class="rp-scn ' + esc(s.tone || 'base') + '"><span class="rp-scn-tag">' + ed('sections.' + si + '.scenarios.' + ci + '.tag', s.tag) + '</span>' +
              '<b>' + ed('sections.' + si + '.scenarios.' + ci + '.value', s.value) + '</b>' +
              '<span class="rp-scn-l">' + ed('sections.' + si + '.scenarios.' + ci + '.label', s.label) + '</span>' +
              '<i>' + ed('sections.' + si + '.scenarios.' + ci + '.note', s.note) + '</i></div>';
          }).join('');
          chunks.push(chunk('<div class="rp-block-h">시나리오 <span>' + (r.keyTable.columns[r.keyTable.columns.length - 1] || '') + ' 추정 범위</span></div>' +
            '<div class="rp-scn-grid">' + cards + '</div>', 'rp-scn-chunk'));
        } else if (b.riskMatrix && sec.riskMatrix) {
          const rm = sec.riskMatrix;
          const body = rm.rows.map(function (row, ri) {
            return '<tr>' + row.map(function (cell, ci) {
              return '<td class="' + (ci === 0 ? 'name' : '') + '">' + ed('sections.' + si + '.riskMatrix.rows.' + ri + '.' + ci, cell) + '</td>';
            }).join('') + '</tr>';
          }).join('');
          chunks.push(chunk('<div class="rp-tcap"><span>리스크 매트릭스</span><span>내용 · 모니터링 지표</span></div>' +
            '<table class="rp-table risk"><thead><tr>' + rm.columns.map(function (col) { return '<th class="name">' + esc(col) + '</th>'; }).join('') + '</tr></thead>' +
            '<tbody>' + body + '</tbody></table>', 'rp-table-chunk'));
        } else if (b.risks && (r.risks || []).length) {
          const list = r.risks.map(function (k, ri) {
            return '<div class="rp-risk"><span class="rp-risk-no">R' + (ri + 1) + '</span><div><b>' + ed('risks.' + ri + '.title', k.title) + '</b>' +
              '<p>' + ed('risks.' + ri + '.body', k.body) + '</p></div></div>';
          }).join('');
          chunks.push(chunk('<div class="rp-block-h">주요 리스크</div><div class="rp-risks">' + list + '</div>', 'rp-risk-chunk'));
        } else if (b.watchlist && r.watchlist) {
          chunks.push(table({
            columns: r.watchlist.columns, rows: r.watchlist.rows,
            title: '다음 분기 체크리스트', unit: '예상 일정',
            note: r.watchlist.note, path: 'watchlist.rows', cls: 'watch',
            src: '내장 체크리스트', srcKind: 'est', chunkCls: 'rp-optional',
            align: ['name', 'name', 'name', 'name']
          }));
        } else if (b.intel) {
          const items = (r.intel && r.intel.items) || [];
          const groups = [];
          for (let i = 0; i < items.length; i += 2) groups.push(items.slice(i, i + 2));
          if (!items.length) {
            chunks.push(chunk('<p class="rp-muted">인텔리전스 항목이 없습니다. 참고 자료를 붙여넣으면 이 자리에 원문 인용이 들어갑니다.</p>'));
          }
          groups.forEach(function (grp, gi) {
            const html = grp.map(function (it, k) {
              const idx = gi * 2 + k;
              return '<article class="rp-intel t-' + (TYPE_CLASS[it.type] || 'n') + '">' +
                '<div class="rp-intel-top"><span class="rp-intel-type">' + esc(it.type || '자료') + '</span>' +
                (it.demo ? '<span class="rp-intel-demo">예시</span>' : '') +
                '<span class="rp-intel-src">' + ed('intel.items.' + idx + '.source', it.source || '') + '</span>' +
                '<span class="rp-intel-date">' + ed('intel.items.' + idx + '.date', it.date || '') + '</span>' +
 '</div>' +
                '<h3>' + ed('intel.items.' + idx + '.title', it.title) + '</h3>' +
                '<p class="rp-intel-sum">' + ed('intel.items.' + idx + '.summary', it.summary || '') + '</p>' +
                '<p class="rp-intel-imp"><b>시사점</b> ' + ed('intel.items.' + idx + '.implication', it.implication || '') + '</p>' +
                '</article>';
            }).join('');
            chunks.push(chunk('<div class="rp-intel-grid">' + html + '</div>', 'rp-intel-chunk'));
          });
        }
      });

      (r.figures || []).forEach(function (f, idx) {
        if ((f.sectionKey || 'company') !== sec.key) return;
        const no = figNo++;
        chunks.push(chunk('<figure class="rp-userfig" style="width:' + (f.width || 100) + '%">' +
          '<img src="' + esc(f.dataUrl) + '" alt="' + esc(f.caption || '첨부 그림') + '">' +
          '<figcaption><span class="rp-fno">그림 ' + no + '</span> ' + ed('figures.' + idx + '.caption', f.caption || '') + '</figcaption></figure>', 'rp-userfig-chunk'));
      });

      secChunks.push({ sec: sec, chunks: chunks });
    });

    /* 본문은 연속 지면 흐름: 섹션 머리가 페이지 하단에 홀로 남지 않도록
       남은 공간이 240pt 미만이면 새 지면에서 시작한다. */
    (function bodyFlow() {
      let page = null;
      let label = '';
      function start(labelText, key) {
        page = addPage(labelText);
        label = labelText;
        if (key) page.el.setAttribute('data-key', key);
        return page;
      }
      function append(node, labelText) {
        page.body.appendChild(node);
        if (over(page.body) && page.body.children.length > 1) {
          page.body.removeChild(node);
          if (node.classList.contains('rp-optional')) return; /* 보조 블록은 새 지면을 만들지 않는다 */
          start(labelText);
          page.body.appendChild(node);
        }
      }
      secChunks.forEach(function (s) {
        const labelText = s.sec.no + '  ' + (s.sec.tag || '');
        s.chunks.forEach(function (html, ci) {
          let node;
          try { node = nodeOf(html); } catch (e) { return; }
          if (!node) return;
          const isHead = ci === 0;
          if (!page) start(labelText, s.sec.key);
          if (isHead) {
            /* 섹션 머리는 최소한 첫 본문 블록과 함께 시작한다 (고아 제목 방지) */
            const nextHtml = s.chunks[ci + 1];
            let nextNode = null;
            page.body.appendChild(node);
            if (nextHtml) {
              try { nextNode = nodeOf(nextHtml); } catch (e) { nextNode = null; }
              if (nextNode) page.body.appendChild(nextNode);
            }
            const mustBreak = over(page.body) || (page.body.children.length > 1 && freeSpace(page.body) > 0 && !nextNode);
            if (over(page.body) && page.body.children.length > 1) {
              page.body.removeChild(node);
              if (nextNode && nextNode.parentNode === page.body) page.body.removeChild(nextNode);
              start(labelText, s.sec.key);
              page.body.appendChild(node);
              if (nextNode) page.body.appendChild(nextNode);
              if (over(page.body) && page.body.children.length > 1) {
                page.body.removeChild(node);
                if (nextNode && nextNode.parentNode === page.body) page.body.removeChild(nextNode);
                start(labelText, s.sec.key);
                page.body.appendChild(node);
              }
            } else if (page.body.firstElementChild !== node) {
              node.classList.add('rp-sechead--cont');
            }
            tocPos[s.sec.key] = pages.length;
            const runL = page.el.querySelector('.rp-run-l');
            if (runL) runL.textContent = labelText;
            const prevKeys = page.el.getAttribute('data-keys') || '';
            if (prevKeys.indexOf(s.sec.key + ',') < 0) page.el.setAttribute('data-keys', prevKeys + s.sec.key + ',');
            if (!page.el.getAttribute('data-key')) page.el.setAttribute('data-key', s.sec.key);
            if (nextNode && nextNode.parentNode === page.body) {
              s.chunks[ci + 1] = null; /* 이미 배치됨 */
              if (over(page.body) && page.body.children.length > 1) {
                page.body.removeChild(nextNode);
                start(labelText, s.sec.key);
                page.body.appendChild(nextNode);
              }
            }
            return;
          }
          append(node, labelText);
        });
      });
      $$('.rp-page', reportEl).forEach(function (el) {
        const body = el.querySelector('.rp-body');
        if (!body) return;
        if (body.scrollHeight - body.clientHeight > 1) { el.classList.add('is-tall'); return; }
        const kids = body.children;
        const last = kids[kids.length - 1];
      });
      return page;
    })();

    /* ---------------------------------------------------------- APPENDIX */
    (function appendix() {
      const A = E.appendix || {};
      const std = (A.standards || []).map(function (row, i) {
        return '<div class="rp-std"><span class="rp-std-k">' + ed('editorial.appendix.standards.' + i + '.0', row[0]) + '</span>' +
          '<span class="rp-std-v">' + ed('editorial.appendix.standards.' + i + '.1', row[1]) + '</span></div>';
      }).join('');
      const srcCols = (A.sources || [[], []]).map(function (col, ci) {
        return '<ul class="rp-src-col">' + col.map(function (s, ri) {
          return '<li>' + ed('editorial.appendix.sources.' + ci + '.' + ri, s) + '</li>';
        }).join('') + '</ul>';
      }).join('');
      const ms = A.metricSummary || { columns: [], rows: [] };
      const msBody = ms.rows.map(function (row, ri) {
        return '<tr>' + row.map(function (cell, ci) {
          return '<td class="' + (ci ? 'num' : 'name') + '">' + ed('editorial.appendix.metricSummary.rows.' + ri + '.' + ci, cell) + '</td>';
        }).join('') + '</tr>';
      }).join('');
      const gl = (A.glossary || []).map(function (row, i) {
        return '<div class="rp-gloss"><b>' + ed('editorial.appendix.glossary.' + i + '.0', row[0]) + '</b>' +
          '<span>' + ed('editorial.appendix.glossary.' + i + '.1', row[1]) + '</span></div>';
      }).join('');
      const chunks = [
        chunk('<div class="rp-eyebrow">부록</div><h1 class="rp-h1">데이터 노트와 출처</h1>'),
        chunk('<div class="rp-app-h">1. 기준과 회계</div><div class="rp-stdlist">' + std + '</div>'),
        chunk('<div class="rp-app-h">2. 인용 자료</div><div class="rp-sources">' + srcCols + '</div>'),
        chunk('<div class="rp-app-h">3. 주요 지표 요약</div>' +
          '<table class="rp-table key ms"><thead><tr>' + ms.columns.map(function (col, ci) { return '<th class="' + (ci ? 'num' : 'name') + '">' + esc(col) + '</th>'; }).join('') + '</tr></thead>' +
          '<tbody>' + msBody + '</tbody></table>' + (ms.note ? '<div class="rp-note">' + esc(ms.note) + '</div>' : '')),
        chunk('<div class="rp-app-h">4. 용어</div><div class="rp-glossary">' + gl + '</div>'),
        chunk('<div class="rp-app-h">5. 데이터 검증 결과</div><div class="rp-verify">' +
          '<b>검증 에이전트 · 표 ' + ((r.verify && r.verify.tables) || 0) + '개 · 통과 ' + ((r.verify && r.verify.pass) || 0) + ' · 경고 ' + ((r.verify && r.verify.warn) || 0) + '</b>' +
          ((r.verify && r.verify.checks || []).map(function (c) {
            return '<span class="' + (c.ok ? 'ok' : 'warn') + '">' + (c.ok ? '✓ ' : '! ') + c.name + (c.detail ? ' · ' + c.detail : '') + '</span>';
          }).join('')) + '</div>'),
        chunk('<div class="rp-disclaimer"><b>면책</b><p>' + ed('editorial.appendix.disclaimer', A.disclaimer || '') + '</p></div>')
      ];
      flow('부록', chunks, 'appendix', 'rp-app');
    })();

    /* 섹션 마지막 지면이 비지 않도록 앞 지면의 블록을 내려 균형을 맞춘다. */
    (function balanceTails() {
      const els = $$('.rp-page', reportEl);
      const labelOf = function (el) { const x = el.querySelector('.rp-run-l'); return x ? x.textContent : ''; };
      const fillOf = function (body) {
        if (!body || !body.children.length) return 0;
        const k = body.children[body.children.length - 1];
        return (k.offsetTop + k.offsetHeight) / Math.max(1, body.clientHeight);
      };
      for (let i = 1; i < els.length; i++) {
        const prev = els[i - 1], next = els[i];
        if (labelOf(prev) !== labelOf(next)) continue;
        const pb = prev.querySelector('.rp-body'), nb = next.querySelector('.rp-body');
        if (!pb || !nb) continue;
        let guard = 6;
        while (fillOf(nb) < 0.6 && pb.children.length > 2 && guard-- > 0) {
          const move = pb.lastElementChild;
          const h = move.offsetHeight;
          const last = nb.children.length ? nb.children[nb.children.length - 1] : null;
          const used = last ? last.offsetTop + last.offsetHeight + 8 : 0;
          if (h + used > nb.clientHeight - 6) break;
          const rest = pb.children[pb.children.length - 2];
          const prevAfter = rest ? (rest.offsetTop + rest.offsetHeight) / Math.max(1, pb.clientHeight) : 0;
          if (prevAfter < 0.55) break;
          nb.insertBefore(move, nb.firstElementChild);
        }
      }
    })();

    /* ------------------------------------------------------- finalize */
    const pageEls = $$('.rp-page', reportEl);
    pageEls.forEach(function (el, i) {
      const n = el.querySelector('.rp-pnum');
      if (n) n.textContent = pad(i + 1);
      if (el.scrollHeight - el.clientHeight > 2 && !el.classList.contains('rp-cover')) el.classList.add('is-tall');
    });
    /* 목차 페이지 번호: 실제 지면에서 섹션이 시작된 페이지 */
    const keyPages = {};
    pageEls.forEach(function (el, i) {
      const single = el.getAttribute('data-key');
      if (single && keyPages[single] === undefined) keyPages[single] = i + 1;
      const list = (el.getAttribute('data-keys') || '').split(',');
      list.forEach(function (k) { if (k && keyPages[k] === undefined) keyPages[k] = i + 1; });
    });
    reportEl.querySelectorAll('[data-toc]').forEach(function (el) {
      const k = el.getAttribute('data-toc');
      const pg = keyPages[k] || tocPos[k];
      if (pg) el.textContent = pad(pg);
    });

    applyEditMode();
    requestAnimationFrame(function () {
      reportEl.classList.add('reveal');
      drawAllCharts();
      fixTableOverflow();
      if (preserveScroll && stageScroll) stageScroll.scrollTop = scrollTop;
    });
    const ds = SRS.dataStatusFor ? SRS.dataStatusFor(r) : null;
    const chip = $('#dataChip');
    if (chip && ds) {
      chip.hidden = false;
      chip.className = 'data-chip ' + ds.kind;
      chip.textContent = ds.label || (ds.kind === 'sec' ? 'SEC 실측' : '미확인');
      chip.title = ds.text;
      /* 스냅샷이 오래되면 갱신 필요 표시 (실시간 기준일 노출) */
      try {
        const meta = window.SRS_REAL && window.SRS_REAL.meta;
        if (meta && meta.generatedAt) {
          const days = (Date.now() - new Date(meta.generatedAt).getTime()) / 86400000;
          if (days > 30) chip.textContent = (ds.label || '실측') + ' · 갱신 필요(' + Math.round(days) + '일 전)';
          chip.title = (ds.text || '') + ' · 스냅샷 생성 ' + String(meta.generatedAt).slice(0, 10);
        }
      } catch (e) {}
    }
    $('#reportMeta').textContent = c.name + ' (' + (c.ticker || c.code) + ') · ' + (r.intentLabel || '') + ' · ' + c.rating;
    applyZoom();
    $('#reportMeta').hidden = false;
    $('#stageTools').hidden = false;
    /* 모바일 패널 보기처럼 지면이 숨겨진 상태에서 조판되었는지 기록 */
    const stageEl = $('.stage');
    state.layoutHidden = !!(window.innerWidth <= 980 && stageEl && stageEl.offsetParent === null && !document.body.classList.contains('pdf-mode'));
  }

  /* ============================================================ WRITE-ON
     실제 파이프라인 단계가 끝날 때마다 그 단계의 블록을 지면에 채운다.
     - 문단: 단어/문장 단위로 타이핑(문장부호에서 짧게 멈춤), 최종 텍스트와 100% 동일
     - 표: 선 → 헤더 → 행 순서로 드러남(값은 처음부터 최종값)
     - 차트: 축·막대가 그려진 최종 캔버스를 좌→우로 드러냄(값 동일)
     ============================================================ */
  let writeTimers = [];
  let writeGen = 0;
  let writeActive = 0;

  function clearWrite() {
    writeTimers.forEach(function (t) { clearTimeout(t); cancelAnimationFrame(t); });
    writeTimers = [];
    writeGen++;
  }

  function prefersReduced() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function finishChunk(el) {
    $$('.editable', el).forEach(function (sp) {
      if (sp.dataset && sp.dataset.full !== undefined) { sp.textContent = sp.dataset.full; delete sp.dataset.full; }
    });
    el.classList.remove('is-typing', 'is-fading', 'is-drawing');
    el.style.removeProperty('--draw');
    const cv = el.querySelector('canvas[data-chart]');
    if (cv) { cv.style.clipPath = ''; cv.style.opacity = ''; }
  }

  function skipWrite() {
    clearWrite();
    writeActive = 0;
    document.body.classList.remove('writing');
    $$('.rp-chunk', reportEl).forEach(finishChunk);
    state.revealCount = $$('.rp-chunk', reportEl).length;
    const btn = $('#btnSkipWrite');
    if (btn) btn.hidden = true;
  }

  /* KPI 숫자 카운트업 — 표시되는 값은 항상 최종값으로 끝난다(중간값은 숫자만 변한다).
     최종 문자열은 dataset.full 에 보관해 스킵·완료 시 원문 그대로 복원한다. */
  function countUp(el, dur) {
    const full = el.textContent;
    const m = full.match(/^([^\d+\-]*)([+\-]?[\d,]+(?:\.\d+)?)([\s\S]*)$/);
    if (!m) return 0;
    let pre = m[1], numStr = m[2], post = m[3];
    let plus = false;
    if (numStr.charAt(0) === '+') { plus = true; numStr = numStr.slice(1); }
    const neg = numStr.charAt(0) === '-';
    if (neg) numStr = numStr.slice(1);
    const target = parseFloat(numStr.replace(/,/g, ''));
    if (!isFinite(target) || target === 0) return 0;
    const dec = (numStr.split('.')[1] || '').length;
    const comma = numStr.indexOf(',') >= 0;
    const D = dur || anim(520);
    el.dataset.full = full;
    const fmt = function (v) {
      let t = v.toFixed(dec);
      if (comma) t = t.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return pre + (plus ? '+' : '') + (neg ? '-' : '') + t + post;
    };
    const t0 = performance.now();
    const tick = function (now) {
      if (el.dataset.full === undefined) return;
      const p = Math.min(1, (now - t0) / D);
      const e = 1 - Math.pow(1 - p, 3);
      el.textContent = p < 1 ? fmt(target * e) : full;
      if (p < 1) writeTimers.push(requestAnimationFrame(tick));
    };
    el.textContent = fmt(0);
    writeTimers.push(requestAnimationFrame(tick));
    return D;
  }

  /* 한 블록을 '쓰는' 애니메이션. 반환값 = 대략적인 소요(ms) */
  function animateChunk(el) {
    if (!el) return 0;
    /* KPI 숫자 카드 — 카운트업(최종값 고정) */
    const kpi = $$('.rp-kpi-v .editable, .rp-ckpi-v .editable', el);
    if (kpi.length) {
      el.classList.add('is-fading');
      kpi.forEach(function (sp, i) {
        writeTimers.push(setTimeout(function () { countUp(sp, anim(520)); }, anim(40) + i * anim(70)));
      });
      return anim(520) + kpi.length * anim(70);
    }
    /* 표 */
    if (el.querySelector('table.rp-table')) {
      el.classList.add('is-drawing');
      const rows = $$('tbody tr', el);
      rows.forEach(function (tr, i) {
        tr.style.opacity = '0';
        tr.style.transform = 'translateY(3px)';
        writeTimers.push(setTimeout(function () {
          tr.style.transition = 'opacity ' + anim(220) + 'ms var(--mo-ease-out, ease), transform ' + anim(220) + 'ms var(--mo-ease-out, ease)';
          tr.style.opacity = '1';
          tr.style.transform = 'none';
        }, anim(80) + i * anim(34)));
      });
      return anim(140) + rows.length * anim(34);
    }
    /* 그림(차트) */
    const cv = el.querySelector('canvas[data-chart]');
    if (cv) {
      try { drawAllCharts(); } catch (e) {}
      cv.style.clipPath = 'inset(0 100% 0 0)';
      cv.style.opacity = '1';
      writeTimers.push(setTimeout(function () {
        cv.style.transition = 'clip-path ' + (anim(800) / 1000) + 's cubic-bezier(.4,0,.2,1)';
        cv.style.clipPath = 'inset(0 0 0 0)';
      }, anim(30)));
      return anim(820);
    }
    /* 문단 */
    const spans = $$('.editable', el).filter(function (sp) {
      return !sp.children.length && sp.textContent.trim().length > 0 &&
        !sp.closest('.rp-kpi-v, .rp-ckpi-v');
    });
    if (spans.length) {
      let budget = 0;
      const total = spans.reduce(function (a, sp) { return a + sp.textContent.length; }, 0);
      /* 글자당 8~20ms(×배율) 범위. 460은 긴 블록용 자동 가속 기준값.
         그래도 한 블록이 10초(×배율)를 넘으면 간격을 더 줄여 상한을 지킨다. */
      let perChar = Math.max(anim(8), Math.min(anim(20), anim(460) / Math.max(1, total)));
      perChar = Math.min(perChar, anim(10000) / Math.max(1, total));
      let wait = 0;
      spans.forEach(function (sp) {
        const full = sp.textContent;
        sp.dataset.full = full;
        sp.textContent = '';
        el.classList.add('is-typing');
        let i = 0;
        const step = function () {
          if (sp.dataset.full === undefined) return;
          i++;
          sp.textContent = full.slice(0, i);
          let d = perChar;
          const ch = full.charAt(i - 1);
          if (/[.!?。]/.test(ch)) d += anim(90);
          else if (/[,·]/.test(ch)) d += anim(40);
          /* 지면이 화면 아래로 넘어가면 부드럽게 따라 내린다 */
          if (i % 8 === 0 && stageScroll && !prefersReduced()) {
            const rb = sp.getBoundingClientRect();
            const sb = stageScroll.getBoundingClientRect();
            if (rb.bottom > sb.bottom - 100) {
              const by = Math.min(140, Math.round(rb.bottom - (sb.bottom - 160)));
              if (by > 0) stageScroll.scrollBy({ top: by, behavior: 'smooth' });
            }
          }
          if (i < full.length) writeTimers.push(setTimeout(step, d));
          else { sp.textContent = full; el.classList.remove('is-typing'); }
        };
        writeTimers.push(setTimeout(step, wait));
        wait += full.length * perChar;
        budget = Math.max(budget, wait);
      });
      return budget;
    }
    /* 그 밖(카드·도해) */
    el.classList.add('is-fading');
    return 120;
  }

  /* 아직 드러나지 않은 블록을 순서대로 채운다 (파이프라인 단계 종료 시마다 호출) */
  function revealNew() {
    if (!reportEl) return;
    const chunks = $$('.rp-chunk', reportEl);
    const from = Math.min(state.revealCount || 0, chunks.length);
    const btn = $('#btnSkipWrite');
    if (prefersReduced() || !document.body.classList.contains('writing')) {
      for (let k = from; k < chunks.length; k++) finishChunk(chunks[k]);
      state.revealCount = chunks.length;
      if (btn) btn.hidden = true;
      return;
    }
    if (btn) btn.hidden = false;
    const gen = writeGen;
    let i = from;
    const next = function () {
      if (gen !== writeGen) return;
      if (i >= chunks.length) {
        state.revealCount = chunks.length;
        /* 아직 찍히는 중인 글자를 최종값으로 확정한 뒤 '쓰기' 상태를 끝낸다 */
        writeTimers.push(setTimeout(function () {
          $$('.rp-chunk', reportEl).forEach(finishChunk);
          document.body.classList.remove('writing');
          const b = $('#btnSkipWrite');
          if (b) b.hidden = true;
        }, anim(700)));
        return;
      }
      const el = chunks[i++];
      state.revealCount = i;
      const dur = animateChunk(el);
      writeTimers.push(setTimeout(next, Math.min(anim(160), anim(55) + dur * 0.14)));
    };
    next();
  }

  function playWrite() {
    if (!reportEl) return;
    state.revealCount = 0;
    revealNew();
  }

  function drawAllCharts() {
    if (!state.report) return;
    const r = state.report;
    $$('canvas[data-chart]', reportEl).forEach((cv) => {
      const key = cv.getAttribute('data-chart');
      const map = {
        annual: r.chart1, segments: r.segments, peers: r.peers, region: r.region,
        market: r.market, cash: r.cashflow, price: r.priceMap, scatter: r.scatter
      };
      const data = map[key];
      if (!data) return;
      try { Charts.draw(cv, key, data); } catch (e) { console.warn('chart failed', key, e); }
    });
  }

  function drawAllCharts() {
    if (!state.report) return;
    const r = state.report;
    $$('canvas[data-chart]', reportEl).forEach((cv) => {
      const key = cv.getAttribute('data-chart');
      const map = {
        annual: r.chart1, segments: r.segments, peers: r.peers, region: r.region,
        market: r.market, cash: r.cashflow, price: r.priceMap, scatter: r.scatter
      };
      const data = map[key];
      if (!data) return;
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
        '<p class="agent-sum" data-sum hidden></p>' +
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
    if (window.NeuralNet) window.NeuralNet.agent(i, status);
    drawPipeline();
  }

  /* 카드 안에 실제 산출 요약 1줄을 넣는다 (없으면 표시하지 않음) */
  function setAgentSummary(i, text) {
    const el = $('#agent-' + i);
    if (!el) return;
    const p = $('[data-sum]', el);
    if (!p || !text) return;
    p.textContent = text;
    p.hidden = false;
  }

  function reportSummaries(r) {
    const out = {};
    if (!r) return out;
    const mt = r.marketTable && r.marketTable.rows && r.marketTable.rows[0];
    if (mt) out[0] = 'TAM ' + mt[1] + ' · 점유율 ' + mt[4];
    const seg = r.segments;
    if (seg && seg.labels && seg.labels.length) {
      const tot = (seg.values || []).reduce(function (a, b) { return a + (Number(b) || 0); }, 0) || 1;
      out[1] = '부문 확정: ' + seg.labels.slice(0, 3).map(function (l, k) {
        return l + ' ' + Math.round((Number(seg.values[k]) || 0) / tot * 100) + '%';
      }).join(' / ');
    }
    const kt = r.keyTable;
    if (kt && kt.rows && kt.rows[0]) out[5] = kt.rows[0][0] + ' ' + kt.rows[0][kt.rows[0].length - 2] + ' → ' + kt.rows[0][kt.rows[0].length - 1];
    if (r.kpiStrip && r.kpiStrip[0]) out[6] = r.kpiStrip.map(function (k) { return k.label + ' ' + k.value; }).slice(0, 2).join(' · ');
    if (r.valuation && r.valuation.rows) {
      const t = r.valuation.rows.filter(function (x) { return /목표주가/.test(x[0]); })[0];
      if (t) out[7] = '목표주가 ' + t[1];
    }
    if (r.peerTable && r.peerTable.rows && r.peerTable.rows.length) out[8] = '피어 ' + r.peerTable.rows.length + '곳 비교';
    if (r.intel && r.intel.items) out[9] = '인텔리전스 ' + r.intel.items.length + '건 · 부록 정리';
    if (r.flowTable && r.flowTable.rows && r.flowTable.rows.length) out[10] = r.flowTable.rows.length + '개 항목 정리';
    return out;
  }

  function setStep(i, j, done) {
    const el = $('#agent-' + i);
    if (!el) return;
    const li = $('li[data-step="' + j + '"]', el);
    if (li) li.classList.toggle('done', !!done);
    state.agentStep[i] = $$('li.done', el).length;
    if (window.NeuralNet) window.NeuralNet.step(i, j, !!done);
    updateProgress();
  }

  function updateProgress() {
    const total = SRS.AGENTS.reduce(function (a, ag) { return a + (ag.steps || []).length; }, 0) || 1;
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
    state.agentStatus = SRS.AGENTS.map(function () { return 'idle'; });
    state.agentStep = SRS.AGENTS.map(function () { return 0; });
    SRS.AGENTS.forEach((a, i) => {
      setAgent(i, 'idle');
      const el = $('#agent-' + i);
      if (el) {
        $$('li', el).forEach((li) => li.classList.remove('done', 'active'));
        $('[data-time]', el).textContent = '-';
      }
    });
    updateProgress();
    state.verify = null;
    if (window.NeuralNet) window.NeuralNet.reset();
    drawPipeline();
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
    if (QA_FAST) window.__qaDone = false;
    state.startedAt = Date.now();
    state.prompt = prompt;
    saveState();
    if (window.NeuralNet) window.NeuralNet.runStart();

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
    toast(SRS.AGENTS.length + '개 에이전트가 역할을 나눠 리포트를 만들고 있습니다.', '', 2600);

    const material = materialPayload();
    let built = null;
    try {
      if (state.mode === 'live') {
        built = await runLive(prompt, parsed, material);
      } else {
        built = { report: SRS.buildReport(prompt, 'smart', material).report };
        const res = SRS.applySnapshot ? SRS.applySnapshot(built.report, state.sec) : null;
        if (res && res.ok) {
          built.report.editorial = null;
          SRS.editorialFor(built.report);
          logLine('DATA', res.label + ' 반영 · ' + res.ticker + ' 재무 표·차트 교체', 'ok');
        } else if (res) {
          logLine('DATA', res.label + ' · 표·차트는 추정으로 표기', 'warn');
        }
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
        const steps = SRS.AGENTS[i].steps || [];
        for (let j = 0; j < steps.length; j++) {
          const li = $('#agent-' + i + ' li[data-step="' + j + '"]');
          if (li) li.classList.add('active');
          logLine(SRS.AGENTS[i].no + ' ' + SRS.AGENTS[i].name, steps[j] + ' …', '');
          if (!QA_FAST) await sleep(35 + Math.random() * 45);
          setStep(i, j, true);
          if (li) li.classList.remove('active');
          if (i === 2 && j === 0) {
            state.report = built.report;
            state.baseReport = JSON.parse(JSON.stringify(built.report));
            state.revealCount = 0;
            document.body.classList.add('writing');
            renderReport();
            revealNew();
            revealResearch(i);
          }
        }
        let summary = '';
        if (SRS.AGENTS[i].id === 'verify') {
          const v = verifyReport(state.report);
          state.verify = v;
          summary = v.warn === 0
            ? '검증 통과 ' + v.pass + '건 · 경고 0건 · 표 ' + v.tables + '개'
            : '검증 통과 ' + v.pass + '건 · 경고 ' + v.warn + '건';
          if (v.warn) logLine(SRS.AGENTS[i].no, '경고 ' + v.warn + '건 · ' + v.warnings.slice(0, 3).join(' / '), 'warn');
          setAgent(i, v.warn ? 'done' : 'done');
          const card = $('#agent-' + i);
          if (card) card.classList.toggle('agent-warn', v.warn > 0);
        } else {
          summary = (reportSummaries(state.report) || {})[i] || '';
        }
        setAgent(i, 'done');
        setAgentSummary(i, summary);
        const el = $('#agent-' + i);
        if (el) $('[data-time]', el).textContent = ((Date.now() - t0) / 1000).toFixed(1) + 's';
        logLine(SRS.AGENTS[i].no, summary ? summary : '산출물 ' + SRS.AGENTS[i].artifacts.length + '종 생성 완료', 'ok');
        /* 에이전트가 산출물을 내는 시점에 지면이 채워진다 */
        if (!QA_FAST && state.report) {
          renderReport(true);
          revealNew();
        }
        if (!QA_FAST) await sleep(30);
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
    if (window.NeuralNet) window.NeuralNet.runEnd(report);
    const runBtn = $('#btnRun');
    runBtn.disabled = false;
    runBtn.classList.remove('running');
    runBtn.querySelector('.run-label').textContent = '리포트 생성 실행';
    pipeStatusEl.textContent = state.verify && state.verify.warn ? '완료 · 경고 ' + state.verify.warn : '완료';
    updateProgress();
    if (!state.verify) { state.verify = verifyReport(report); }
    renderReport();
    drawPipeline();
    renderResearch();
    if (!QA_FAST) revealNew();
    persistReport();
    const secs = ((Date.now() - state.startedAt) / 1000).toFixed(1);
    logLine('SYSTEM', '리포트 완성 · ' + report.company.name + ' (' + (report.company.ticker || report.company.code) + ') · ' +
      report.sections.length + '섹션 · 인텔 ' + (report.intel ? report.intel.items.length : 0) + '건 · ' + secs + 's', 'ok');
    toast('리포트가 완성됐습니다. 섹션 순서·차트·그림을 편집하고 Word 편집용 DOCX·PDF로 저장하세요.', 'ok', 4200);
    $('#btnEdit').disabled = false;
    $('#btnDocx').disabled = false;
    $('#btnPptx').disabled = false;
    $('#btnPdf').disabled = false;
    $('#btnStudio').disabled = false;
    if (QA_FAST) { window.__qaDone = true; window.__qaReport = report; }
    if (window.innerWidth < 900) setMobileView('report');
    if (stageScroll) stageScroll.scrollTop = 0;
  }

  /* ================================================================ PIPELINE MAP */
  const PIPE_STAGES = [
    { key: 'input', label: 'INPUT', sub: '프롬프트 · 티커', agents: [] },
    { key: 'collect', label: 'COLLECT', sub: '시장 · 믹스 · 제품', agents: [0, 1, 2, 3, 4] },
    { key: 'model', label: 'MODEL', sub: '손익 · 재무 · 밸류', agents: [5, 6, 7, 8] },
    { key: 'verify', label: 'VERIFY', sub: '검증 · 수급', agents: [10, 11] },
    { key: 'output', label: 'OUTPUT', sub: '편집 · DOCX/PPTX/PDF', agents: [9] }
  ];

  function pipeStageState(stage) {
    if (stage.key === 'input') return state.running || state.report ? 'done' : 'wait';
    const sts = stage.agents.map((i) => (state.agentStatus && state.agentStatus[i]) || 'idle');
    if (sts.some((s) => s === 'running')) return 'running';
    if (sts.every((s) => s === 'done')) return 'done';
    if (sts.some((s) => s === 'done')) return 'partial';
    return 'wait';
  }

  function drawPipeline() {
    const cv = $('#pipeCanvas');
    if (!cv) return;
    const dpr = 2;
    const w = Math.max(240, cv.parentElement.clientWidth);
    const h = 116;
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const n = PIPE_STAGES.length;
    const gap = 7;
    const bw = (w - gap * (n - 1)) / n;
    const bh = 62;
    const y = 6;
    PIPE_STAGES.forEach((stage, i) => {
      const x = i * (bw + gap);
      const st = pipeStageState(stage);
      const active = st === 'running';
      const done = st === 'done';
      ctx.fillStyle = active ? '#1F3350' : done ? '#F5F7F9' : '#FBFCFD';
      ctx.strokeStyle = active ? '#D6336C' : (done ? '#C8D0DA' : '#E3E7EC');
      ctx.lineWidth = active ? 1.6 : 1;
      const r = 5;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + bw, y, x + bw, y + bh, r);
      ctx.arcTo(x + bw, y + bh, x, y + bh, r);
      ctx.arcTo(x, y + bh, x, y, r);
      ctx.arcTo(x, y, x + bw, y, r);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = active ? '#FFFFFF' : '#121721';
      ctx.font = '700 8px Pretendard, "Noto Sans KR", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(stage.label, x + 7, y + 15);
      ctx.fillStyle = active ? '#D7E0EC' : '#8B95A3';
      ctx.font = '500 7px Pretendard, "Noto Sans KR", system-ui, sans-serif';
      ctx.fillText(stage.sub, x + 7, y + 27);
      // agent dots
      const list = stage.agents;
      if (list.length) {
        const dw = Math.min(9, (bw - 14) / list.length - 1);
        list.forEach((ai, k) => {
          const s = (state.agentStatus && state.agentStatus[ai]) || 'idle';
          const dx = x + 7 + k * (dw + 1);
          const dy = y + 46;
          ctx.beginPath();
          ctx.arc(dx + dw / 2, dy, Math.min(3.4, dw / 2), 0, Math.PI * 2);
          ctx.fillStyle = s === 'done' ? '#1F3350' : s === 'running' ? '#D6336C' : '#DCE2EA';
          ctx.fill();
        });
      } else {
        ctx.fillStyle = done ? '#8B95A3' : '#C7D0DC';
        ctx.font = '500 7px Pretendard, "Noto Sans KR", system-ui, sans-serif';
        ctx.fillText(stage.key === 'input' ? (state.running ? '분석 중' : (state.report ? '완료' : '입력 대기')) : '', x + 7, y + 48);
      }
      if (done) {
        ctx.fillStyle = '#2F7D52';
        ctx.font = '700 8px Pretendard, system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('✓', x + bw - 7, y + 15);
        ctx.textAlign = 'left';
      }
      if (i < n - 1) {
        ctx.strokeStyle = '#D8DEE9';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + bw + 1, y + bh / 2);
        ctx.lineTo(x + bw + gap - 1, y + bh / 2);
        ctx.stroke();
      }
    });
    // 진행 문구
    const now = $('#pipeNow');
    if (now) {
      const runIdx = (state.agentStatus || []).indexOf('running');
      if (runIdx >= 0 && SRS.AGENTS[runIdx]) {
        now.textContent = SRS.AGENTS[runIdx].no + ' ' + SRS.AGENTS[runIdx].name + ' 작업 중';
      } else if (state.running) {
        now.textContent = '파이프라인 실행 중';
      } else if (state.verify) {
        now.textContent = '검증 통과 ' + state.verify.pass + ' · 경고 ' + state.verify.warn;
      } else if (state.report) {
        now.textContent = '완료 · ' + (state.report.company ? state.report.company.name : '');
      } else {
        now.textContent = '대기 중';
      }
    }
  }

  function exportPipelinePng() {
    const cv = $('#pipeCanvas');
    if (!cv) return;
    const big = document.createElement('canvas');
    big.width = cv.width; big.height = cv.height;
    const c = big.getContext('2d');
    c.fillStyle = '#FFFFFF';
    c.fillRect(0, 0, big.width, big.height);
    c.drawImage(cv, 0, 0);
    const url = big.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = 'agent-pipeline.png';
    document.body.appendChild(a); a.click(); a.remove();
    toast('파이프라인 도해를 PNG로 저장했습니다.', 'ok', 2600);
  }

  /* ================================================================ RESEARCH BROWSER
     에이전트가 실제로 연 SEC·IR 페이지를 브라우저 창 모양으로 재생한다.
     - 프레임 소스 추상화: RecordedSource(저장 프레임) / LiveSource(wss 실시간)
       · 소스는 슬롯 상태(RB.slots)만 갱신하고, 화면은 rbPaint()가 그린다.
       · 그래서 작은 패널과 큰 창(모달)이 같은 재생 상태를 공유한다.
     - 로그에 없는 페이지·동작은 만들지 않는다(기록 없음 · 접근 차단).
     ================================================================ */

  /* 실시간 리서치 서버(wss) 주소.
     여기에 주소를 넣으면(또는 ?live=wss://… 로 열면) 큰 창·패널이 함께 실시간으로 전환된다.
     비어 있고 파라미터도 없으면 기록 재생. */
  const RESEARCH_LIVE_URL = '';
  const RB_LIVE_FIRST_FRAME_MS = 3000;
  const NAT = { w: 1160, h: 720 };   // 수집 당시 브라우저 뷰포트 = 프레임 원본 해상도

  const RB = {
    sessions: [], queue: [], slots: [null, null], timers: [null, null],
    playing: false, speed: 1, mode: 'recorded',
    live: { ws: null, agents: {}, first: false, tried: '', timer: 0, stopping: false },
    open: false, lastFocus: null
  };

  function loadResearch() {
    if (state.research) return Promise.resolve(state.research);
    return fetch('data/collect-log.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { state.research = j; return j; })
      .catch(function () { state.research = { entries: [], sessions: [] }; return state.research; });
  }

  function researchSessions(ticker) {
    const all = (state.research && state.research.sessions) || [];
    const t = String(ticker || '').toUpperCase();
    return all.filter(function (x) {
      return String(x.ticker || '').toUpperCase() === t &&
        (x.actions || []).some(function (a) { return a.frame; });
    });
  }

  function domainOf(url) {
    try { return String(url || '').replace(/^https?:\/\//, '').split('/')[0]; } catch (e) { return ''; }
  }
  function prettyUrl(url) {
    return String(url || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
  }
  function favLetter(url) {
    const h = domainOf(url).replace(/^www\./, '');
    return (h.charAt(0) || '·').toUpperCase();
  }
  function favHue(url) {
    const h = domainOf(url);
    let n = 0;
    for (let i = 0; i < h.length; i++) n = (n * 31 + h.charCodeAt(i)) % 360;
    return n;
  }
  function shortAgent(x) {
    return String(x || '').replace(' 분석가', '').replace(' 에이전트', '').replace(' & 수석 에디터', '');
  }
  function rbActionLabel(type) {
    return type === 'goto' ? '페이지 열기' : type === 'scroll' ? '스크롤' : type === 'click' ? '클릭' : '읽기';
  }

  /* ------------------------------------------------------------------ slots */
  function rbSlot(sess) {
    const all = sess.actions || [];
    const sessUrl = all.filter(function (a) { return /^https?:/.test(a.url || ''); }).pop();
    return {
      sess: sess,
      acts: all.filter(function (a) { return a.frame; }),
      i: 0,
      vals: all.filter(function (a) { return a.extract; }).length,
      sessUrl: (sessUrl && sessUrl.url) || sess.url || '',
      sessTitle: sess.title || '',
      medianDwell: (function () {
        const d = all.map(function (a) { return a.dwell; }).filter(function (v) { return typeof v === 'number' && v > 0; });
        if (!d.length) return 0;
        d.sort(function (x, y) { return x - y; });
        return d[Math.floor(d.length / 2)];
      })(),
      img: '', url: (sessUrl && sessUrl.url) || sess.url || '', title: sess.title || '',
      agent: shortAgent(sess.agent), sub: '페이지 여는 중…', hasVal: false,
      cx: 50, cy: 50, ring: null, hit: null, pulse: 0, finished: false,
      w: NAT.w, h: NAT.h, live: false
    };
  }

  function rbsApplyAction(st, a) {
    if (a.url && /^https?:/.test(a.url)) st.url = a.url;
    if (a.title) st.title = a.title;
    if (a.frame) st.img = a.frame;
    st.w = a.w || NAT.w; st.h = a.h || NAT.h;
    st.ring = null; st.hit = null;
    if (a.type === 'goto') { st.cx = 50; st.cy = 50; }
    else {
      st.cx = +(((a.x || 0) / (a.w || NAT.w)) * 100).toFixed(3);
      st.cy = +(((a.y || 0) / (a.h || NAT.h)) * 100).toFixed(3);
      if (a.type === 'click') st.ring = { x: st.cx, y: st.cy };
      if (a.type === 'scroll') { st.hit = { x: st.cx, y: st.cy }; st.roll = (st.roll || 0) + 1; }
    }
    st.sub = (a.label || rbActionLabel(a.type)) +
      (a.extract ? ' · ' + String(a.extract).slice(0, 18) : '') + ' · 확보 ' + st.vals + '값';
    st.hasVal = !!a.extract;
  }

  function rbsDerive(st, upto) {
    st.img = ''; st.url = st.sessUrl; st.title = st.sessTitle;
    st.cx = 50; st.cy = 50; st.ring = null; st.hit = null;
    st.sub = '페이지 여는 중…'; st.hasVal = false; st.finished = false;
    for (let k = 0; k < upto && k < st.acts.length; k++) rbsApplyAction(st, st.acts[k]);
  }

  /* -------------------------------------------------------------- RecordedSource
     1x = 수집 당시의 체류 시간(dwell). 2x·4x는 그 배속. */
  function rbsClearTimers() {
    RB.timers.forEach(function (t, i) { if (t) { clearTimeout(t); RB.timers[i] = null; } });
  }
  function rbsSchedule(slot, ms, fn) {
    if (RB.timers[slot]) clearTimeout(RB.timers[slot]);
    RB.timers[slot] = setTimeout(function () { RB.timers[slot] = null; fn(); }, Math.max(0, ms));
  }

  function rbsFill() {
    if (RB.mode !== 'recorded' || !RB.sessions.length) return;
    for (let i = 0; i < 2; i++) {
      const cur = RB.slots[i];
      if (cur && !cur.finished) continue;
      const next = RB.queue.shift();
      if (!next) continue;
      RB.slots[i] = rbSlot(next);
      rbsSchedule(i, i === 0 ? 60 : 520, function () { rbsStep(i); });
    }
    rbPaint();
  }

  function rbsStep(slot) {
    const st = RB.slots[slot];
    if (!st || st.live || RB.mode !== 'recorded' || !RB.playing) return;
    const a = st.acts[st.i];
    if (!a) { rbsEnd(slot); return; }
    rbsApplyAction(st, a);
    if (st.ring || st.hit) st.pulse++;
    st.i++;
    rbPaint();
    const reduced = prefersReduced();
    /* 체류 시간은 기록값(dwell)을 그대로 쓴다. 없으면 세션 중앙값, 그것도 없으면 1.1초 */
    const dwell = a.dwell || st.medianDwell || 1100;
    const wait = reduced ? 900 : Math.max(500, Math.min(2400, dwell)) / RB.speed;
    if (st.i < st.acts.length) rbsSchedule(slot, wait, function () { rbsStep(slot); });
    else rbsSchedule(slot, reduced ? 600 : 1400 / RB.speed, function () { rbsEnd(slot); });
  }

  function rbsEnd(slot) {
    const st = RB.slots[slot];
    if (!st) return;
    st.finished = true;
    st.sub = '세션 종료 · ' + st.vals + '개 값 확보';
    rbPaint();
    if (RB.queue.length) rbsSchedule(slot, 900, function () { rbsFill(); });
  }

  function rbPauseToggle() {
    if (RB.mode === 'live') { rbLiveDisconnect('실시간 연결을 끊었습니다 · 기록 재생'); return; }
    if (RB.playing) {
      RB.playing = false;
      rbsClearTimers();
    } else {
      RB.playing = true;
      if (!RB.slots[0] && !RB.slots[1]) { RB.queue = RB.sessions.slice(); rbsFill(); }
      else RB.slots.forEach(function (st, i) {
        if (st && !st.finished && !RB.timers[i]) rbsSchedule(i, 360, function () { rbsStep(i); });
      });
    }
    rbPaint();
  }

  function rbRestart() {
    if (RB.mode === 'live') return;
    rbsClearTimers();
    RB.slots = [null, null];
    RB.queue = RB.sessions.slice();
    RB.playing = true;
    rbPaint();
    rbsFill();
  }

  function rbSelect(i) {
    const sess = RB.sessions[i];
    if (!sess || RB.mode === 'live') return;
    rbsClearTimers();
    RB.playing = true;
    RB.slots = [rbSlot(sess), null];
    RB.queue = RB.sessions.filter(function (x) { return x !== sess; });
    rbPaint();
    rbsSchedule(0, 40, function () { rbsStep(0); });
    rbsFill();
  }

  function rbNav(dir, slot) {
    if (RB.mode === 'live') return;
    const st = RB.slots[slot];
    if (!st) return;
    RB.playing = false;
    rbsClearTimers();
    const next = dir === 'back' ? st.i - 1 : st.i + 1;
    st.i = Math.max(0, Math.min(st.acts.length, next));
    rbsDerive(st, st.i);
    st.pulse++;
    rbPaint();
  }

  /* ------------------------------------------------------------------ LiveSource */
  function rbLiveUrl() {
    try {
      const q = new URLSearchParams(location.search).get('live');
      return RESEARCH_LIVE_URL || q || '';
    } catch (e) { return RESEARCH_LIVE_URL; }
  }

  function rbSetMode(mode, hint) {
    RB.mode = mode;
    const note = $('#rbmHint');
    if (note && hint) note.textContent = hint;
    const foot = $('#rbmFootNote');
    if (foot) {
      foot.textContent = mode === 'live'
        ? '실시간 스트림 · ESC · 바깥 클릭으로 닫기'
        : '기록 재생 · ESC · 바깥 클릭으로 닫기';
    }
    rbSyncHeader();
    rbPaintCtl();
  }

  function rbTryLive(force) {
    const url = rbLiveUrl();
    const r = state.report;
    if (!url || !r || !RB.sessions.length) return false;
    const ticker = r.company && (r.company.ticker || r.company.code);
    if (!force && (RB.live.tried === ticker || RB.live.ws || RB.mode === 'live')) return false;
    RB.live.tried = ticker;
    RB.live.first = false;
    RB.live.stopping = false;
    const sources = RB.sessions.slice(0, 4).map(function (x) { return { agent: x.agent, url: x.url }; });
    const hint = $('#rbmHint');
    if (hint) hint.textContent = '실시간 서버 연결 확인 중…';
    let ws;
    try { ws = new WebSocket(url); } catch (e) { return false; }
    RB.live.ws = ws;
    RB.live.timer = setTimeout(function () {
      if (!RB.live.first) rbLiveFallback('실시간 서버 응답 없음 · 기록 재생');
    }, RB_LIVE_FIRST_FRAME_MS);
    ws.onopen = function () {
      try { ws.send(JSON.stringify({ ticker: ticker, sources: sources })); } catch (e) { /* noop */ }
    };
    ws.onmessage = function (ev) {
      let m = null;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.type === 'frame' && m.image) {
        if (!RB.live.first) { RB.live.first = true; clearTimeout(RB.live.timer); rbLiveStart(); }
        rbLivePaint(m);
      } else if (m.type === 'error') {
        rbLiveFallback('실시간 오류 · 기록 재생');
      }
    };
    ws.onerror = function () { if (!RB.live.first) rbLiveFallback('실시간 서버 연결 실패 · 기록 재생'); };
    ws.onclose = function () {
      if (RB.live.stopping) return;
      RB.live.ws = null;
      rbLiveFallback(RB.live.first ? '실시간 연결 종료 · 기록 재생' : '');
    };
    return true;
  }

  function rbLiveStart() {
    rbsClearTimers();
    RB.playing = true;
    rbSetMode('live', '실시간 · 에이전트가 실제 페이지를 여는 중');
  }

  function rbLivePaint(m) {
    let slot = RB.live.agents[m.agent];
    if (slot === undefined) {
      slot = Object.keys(RB.live.agents).length % 2;
      RB.live.agents[m.agent] = slot;
    }
    let st = RB.slots[slot];
    if (!st || !st.live) {
      st = RB.slots[slot] = {
        live: true, sess: null, acts: [], i: 0, vals: 0, img: '', url: '', title: '',
        agent: shortAgent(m.agent), sub: '', hasVal: false,
        cx: 50, cy: 50, ring: null, hit: null, pulse: 0, finished: false, w: NAT.w, h: NAT.h
      };
    }
    if (m.agent) st.agent = shortAgent(m.agent);
    st.img = m.image;
    if (m.url) st.url = m.url;
    if (m.title) st.title = m.title;
    if (m.x && m.w && m.h) {
      st.cx = +(((m.x / m.w) * 100).toFixed(3));
      st.cy = +(((m.y / m.h) * 100).toFixed(3));
    }
    st.ring = null; st.hit = null;
    if (m.type === 'click') { st.ring = { x: st.cx, y: st.cy }; st.pulse++; }
    if (m.type === 'scroll') { st.hit = { x: st.cx, y: st.cy }; st.pulse++; }
    st.sub = (m.section || m.status || '실시간') +
      (m.status && String(m.status).indexOf('실패') >= 0 ? ' · ' + (m.note || '') : '');
    st.hasVal = /원문렌더|ok/.test(String(m.status || ''));
    rbPaint();
  }

  function rbLiveDisconnect(hint) {
    if (RB.live.ws) {
      RB.live.stopping = true;
      try { RB.live.ws.close(); } catch (e) { /* noop */ }
      RB.live.ws = null;
    }
    clearTimeout(RB.live.timer);
    RB.live.agents = {};
    rbSetMode('recorded', hint || '기록 재생');
    if (RB.sessions.length) rbBuild();
  }

  function rbLiveFallback(hint) {
    const wasLive = RB.mode === 'live';
    clearTimeout(RB.live.timer);
    if (RB.live.ws) {
      RB.live.stopping = true;
      try { RB.live.ws.close(); } catch (e) { /* noop */ }
      RB.live.ws = null;
    }
    RB.live.agents = {};
    if (!wasLive && !hint) return;          // 조용히 기록 재생 유지
    rbSetMode('recorded', hint || '기록 재생');
    if (RB.sessions.length) rbBuild();
  }

  /* ------------------------------------------------------------------- render */
  function rbSessionStats() {
    return {
      sessions: RB.sessions.length,
      frames: RB.sessions.reduce(function (a, x) {
        return a + (x.actions || []).filter(function (a2) { return a2.frame; }).length;
      }, 0)
    };
  }

  function rbWinHTML(kind, slot) {
    const big = kind === 'modal';
    const head = big
      ? '<div class="rbv-tabs">' +
          '<span class="rbv-lights" aria-hidden="true"><i></i><i></i><i></i></span>' +
          '<span class="rbv-tab"><i class="rbv-fav" data-k="fav">·</i>' +
            '<span class="rbv-tabtitle" data-k="title">새 탭</span>' +
            '<span class="rbv-tabx" aria-hidden="true">✕</span></span>' +
          '<button type="button" class="rbv-max" data-max="' + slot + '" title="이 창만 크게 (실제 크기)" aria-label="이 창만 크게">⤢</button>' +
        '</div>' +
        '<div class="rbv-bar">' +
          '<span class="rbv-nav">' +
            '<button type="button" class="rbv-navbtn" data-nav="back" title="이전 동작" aria-label="이전 동작">‹</button>' +
            '<button type="button" class="rbv-navbtn" data-nav="fwd" title="다음 동작" aria-label="다음 동작">›</button>' +
            '<button type="button" class="rbv-navbtn" data-nav="reload" title="처음부터 다시 재생" aria-label="다시 재생">↻</button>' +
          '</span>' +
          '<span class="rbv-addr">' +
            '<svg class="rbv-lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>' +
            '<span class="rbv-u" data-k="url">기록 없음</span>' +
          '</span>' +
          '<span class="rbv-menu" aria-hidden="true">⋮</span>' +
        '</div>'
      : '<div class="rb-chrome"><i class="rb-dot" aria-hidden="true"></i><span class="rb-url" data-k="url">—</span></div>';
    return '<div class="rb-win' + (big ? ' rb-win-big' : '') + '" data-slot="' + slot + '">' +
        head +
        '<div class="rb-view" data-k="view"><div class="rb-page" data-k="wrap">' +
          '<img alt="" data-k="img" decoding="async">' +
          '<span class="rb-cursor" data-k="cur"></span>' +
          '<span class="rb-ring" data-k="ring"></span>' +
          '<span class="rb-hit" data-k="hit"></span>' +
        '</div></div>' +
        '<div class="rb-foot"><b data-k="agent">대기</b><span data-k="sub">기록 없음</span></div>' +
      '</div>';
  }

  function rbCtlHTML() {
    return '<div class="rb-ctl">' +
        '<button type="button" class="rb-btn" data-rb="pause">⏸ 일시정지</button>' +
        '<button type="button" class="rb-btn" data-rb="restart">↻ 처음부터</button>' +
        '<span class="rb-speed" data-rb-speed role="group" aria-label="재생 속도">' +
          '<button type="button" data-speed="1" class="on">1x</button>' +
          '<button type="button" data-speed="2">2x</button>' +
          '<button type="button" data-speed="4">4x</button></span>' +
        '<span class="rb-note" data-rb-note>기록 재생</span>' +
      '</div>';
  }

  function rbMarkup(kind) {
    const thumbs = RB.sessions.map(function (x, i) {
      const f = (x.actions || []).filter(function (a) { return a.frame; })[0];
      return '<button type="button" class="rb-thumb" data-i="' + i + '" title="' +
          esc(x.agent || '') + (x.title ? ' · ' + esc(x.title) : '') + '">' +
        (f ? '<img src="' + esc(f.frame) + '" alt="" loading="lazy" decoding="async">' : '') +
        '<span>' + esc(String(x.agent || '').slice(0, 6)) + '</span></button>';
    }).join('');
    return '<div class="rb-stage' + (kind === 'modal' ? ' rb-stage-big' : '') + '">' +
        rbWinHTML(kind, 0) + rbWinHTML(kind, 1) +
      '</div>' +
      '<div class="rb-thumbs" role="group" aria-label="에이전트 세션">' + thumbs + '</div>' +
      rbCtlHTML();
  }

  function rbEmptyHTML(kind) {
    const r = state.report;
    const msg = !r
      ? '리포트를 생성하면 에이전트가 실제로 연 페이지의 프레임이 여기에서 재생됩니다.'
      : '이 종목은 실제 방문 프레임 기록이 없습니다. 국내 종목은 DART 인증키가 없어 공시 원문을 열지 못했고(미확인), 미국 종목도 수집 세션이 아직 없습니다. <b>없는 화면을 지어내지 않습니다.</b>';
    return '<div class="rb-empty' + (kind === 'modal' ? ' rb-empty-big' : '') + '">' + msg + '</div>';
  }

  function rbBuild() {
    const r = state.report;
    const ticker = r && r.company ? (r.company.ticker || r.company.code) : null;
    rbsClearTimers();
    RB.sessions = researchSessions(ticker);
    RB.slots = [null, null];
    RB.queue = RB.sessions.slice();
    RB.playing = !!RB.sessions.length && RB.mode !== 'live';
    RB.live.agents = {};
    const panelBody = $('#researchBody');
    if (panelBody) panelBody.innerHTML = RB.sessions.length ? rbMarkup('panel') : rbEmptyHTML('panel');
    const modalBody = $('#rbmBody');
    if (RB.open && modalBody) {
      modalBody.innerHTML = RB.sessions.length ? rbMarkup('modal') : rbEmptyHTML('modal');
      rbFitAll();
    }
    const stat = rbSessionStats();
    const meta = $('#researchMeta');
    if (meta) {
      meta.textContent = !r ? '리포트 생성 후 재생'
        : (stat.sessions
            ? stat.sessions + '개 세션 · 프레임 ' + stat.frames + '장'
            : '이 종목은 실제 방문 기록이 없습니다');
    }
    rbSyncHeader();
    rbPaint();
    rbsFill();
  }

  function rbMounts() { return $$('.rb-mount'); }

  function rbPaintMount(root) {
    $$('.rb-win[data-slot]', root).forEach(function (el) {
      const slot = Number(el.getAttribute('data-slot'));
      const st = RB.slots[slot];
      const K = function (k) { return el.querySelector('[data-k="' + k + '"]'); };
      const put = function (k, text) { const n = K(k); if (n) n.textContent = text; };
      if (!st) {
        el.classList.add('is-idle');
        el.classList.remove('rb-done');
        const img = K('img');
        if (img && img.getAttribute('data-src')) { img.removeAttribute('src'); img.removeAttribute('data-src'); }
        put('agent', '대기');
        put('sub', RB.sessions.length ? '다음 세션 대기' : '기록 없음');
        put('url', '기록 없음');
        put('title', '새 탭');
        const cur0 = K('cur'); if (cur0) cur0.classList.remove('on');
        return;
      }
      el.classList.remove('is-idle');
      el.classList.toggle('rb-done', !!st.finished);
      const img = K('img');
      if (img && img.getAttribute('data-src') !== String(st.img || '')) {
        img.setAttribute('data-src', String(st.img || ''));
        if (st.img) img.src = st.img; else img.removeAttribute('src');
      }
      const cur = K('cur');
      if (cur) {
        cur.style.left = st.cx + '%';
        cur.style.top = st.cy + '%';
        cur.classList.toggle('on', !st.finished && !!st.img);
      }
      const ring = K('ring');
      const hit = K('hit');
      if (ring && st.ring) { ring.style.left = st.ring.x + '%'; ring.style.top = st.ring.y + '%'; }
      if (hit && st.hit) { hit.style.left = st.hit.x + '%'; hit.style.top = st.hit.y + '%'; }
      if (String(st.pulse) !== String(el.getAttribute('data-pulse') || '0')) {
        el.setAttribute('data-pulse', String(st.pulse));
        if (ring && st.ring) { ring.classList.remove('pulse'); void ring.offsetWidth; ring.classList.add('pulse'); }
        if (hit && st.hit) { hit.classList.remove('flash'); void hit.offsetWidth; hit.classList.add('flash'); }
      }
      const wrapEl = K('wrap');
      if (wrapEl && st.roll && String(st.roll) !== String(el.getAttribute('data-roll') || '0')) {
        el.setAttribute('data-roll', String(st.roll));
        if (!prefersReduced()) {
          wrapEl.classList.remove('is-scrolling');
          void wrapEl.offsetWidth;
          wrapEl.classList.add('is-scrolling');
          setTimeout(function () { wrapEl.classList.remove('is-scrolling'); }, 320);
        }
      }
      put('agent', st.agent || '에이전트');
      put('sub', st.sub || '');
      const sub = K('sub'); if (sub) sub.classList.toggle('has-val', !!st.hasVal);
      put('url', prettyUrl(st.url) || '기록 없음');
      put('title', st.title || domainOf(st.url) || '새 탭');
      const fav = K('fav');
      if (fav) {
        fav.textContent = favLetter(st.url);
        fav.style.setProperty('--fav-h', favHue(st.url));
      }
      if (img && el.classList.contains('rb-win-big')) rbFit(el);
    });
  }

  function rbPaint() {
    rbMounts().forEach(rbPaintMount);
    rbPaintCtl();
  }

  function rbPaintCtl() {
    rbMounts().forEach(function (root) {
      const pause = $('[data-rb="pause"]', root);
      if (pause) pause.textContent = RB.mode === 'live' ? '연결 끊기' : (RB.playing ? '⏸ 일시정지' : '▶ 재생');
      const restart = $('[data-rb="restart"]', root);
      if (restart) restart.hidden = RB.mode === 'live';
      const speed = $('[data-rb-speed]', root);
      if (speed) speed.hidden = RB.mode === 'live';
      $$('[data-speed]', root).forEach(function (b) {
        b.classList.toggle('on', Number(b.getAttribute('data-speed')) === RB.speed);
      });
      const note = $('[data-rb-note]', root);
      if (note) {
        note.textContent = RB.mode === 'live' ? '실시간 · 실제 속도'
          : (RB.playing ? '기록 재생 · 재생 중' : '기록 재생 · 멈춤');
      }
      const active = RB.slots[0] && RB.slots[0].sess;
      $$('.rb-thumb', root).forEach(function (t) {
        t.classList.toggle('on', !!active && RB.sessions[Number(t.getAttribute('data-i'))] === active);
      });
    });
  }

  function rbFit(winEl) {
    if (!winEl) return;
    const view = winEl.querySelector('[data-k="view"]');
    const wrap = winEl.querySelector('[data-k="wrap"]');
    const img = winEl.querySelector('[data-k="img"]');
    if (!view || !wrap || !img) return;
    const avail = view.clientWidth - 2;
    if (avail < 40) return;
    let scale = 1;
    if (window.innerWidth > 700) scale = Math.min(1, avail / NAT.w);
    scale = Math.max(0.3, scale);
    const w = Math.round(NAT.w * scale);
    const h = Math.round(NAT.h * scale);
    wrap.style.width = w + 'px';
    wrap.style.height = h + 'px';
    img.style.width = w + 'px';
    img.style.height = h + 'px';
    winEl.setAttribute('data-scale', scale.toFixed(3));
  }

  function rbFitAll() {
    requestAnimationFrame(function () {
      $$('.rb-win-big').forEach(rbFit);
    });
  }

  function rbMaximize(slot) {
    rbMounts().forEach(function (root) {
      $$('.rb-stage', root).forEach(function (stage) {
        const on = stage.classList.contains('is-focus') && stage.getAttribute('data-focus') === String(slot);
        stage.classList.toggle('is-focus', !on);
        stage.setAttribute('data-focus', String(slot));
      });
    });
    rbFitAll();
  }

  function rbSyncHeader() {
    const stat = rbSessionStats();
    const r = state.report;
    const title = $('#rbmTitle');
    if (title) {
      const name = r && r.company ? r.company.name + (r.company.ticker ? ' (' + r.company.ticker + ')' : '') : '';
      title.textContent = name ? name + ' · 에이전트 방문 화면' : '에이전트 방문 화면';
    }
    const hint = $('#rbmHint');
    if (hint) {
      hint.textContent = stat.sessions
        ? (RB.mode === 'live' ? '실시간 스트림 · ' + stat.sessions + '개 세션'
          : stat.sessions + '개 에이전트 세션 · 프레임 ' + stat.frames + '장')
        : (r ? '이 종목은 실제 방문 기록이 없습니다' : '리포트를 만들면 실제 방문 기록이 재생됩니다');
    }
    const badge = $('#researchMode');
    if (badge) {
      badge.textContent = RB.mode === 'live' ? '실시간' : '기록 재생';
      badge.setAttribute('data-mode', RB.mode);
      badge.hidden = !stat.sessions;
    }
    const big = $('#rbmBadge');
    if (big) {
      big.textContent = RB.mode === 'live' ? '실시간' : '기록 재생';
      big.setAttribute('data-mode', RB.mode);
    }
  }

  function renderResearch() {
    rbBuild();
    const panel = $('#researchPanel');
    if (panel && state.report) panel.classList.add('open');
    const head = $('#researchHead');
    if (head) head.setAttribute('aria-expanded', 'true');
    rbTryLive();
  }

  function revealResearch() { renderResearch(); }

  /* ------------------------------------------------------------ big window */
  function openResearchModal() {
    const modal = $('#researchModal');
    if (!modal || RB.open) return;
    RB.lastFocus = document.activeElement;
    RB.open = true;
    const body = $('#rbmBody');
    if (body) body.innerHTML = RB.sessions.length ? rbMarkup('modal') : rbEmptyHTML('modal');
    rbSyncHeader();
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('rbm-lock');
    rbFitAll();
    rbPaint();
    if (RB.sessions.length && RB.mode === 'recorded' && !RB.playing) {
      RB.playing = true;
      RB.slots = [null, null];
      RB.queue = RB.sessions.slice();
      rbsFill();
    }
    setTimeout(function () { const c = $('#rbmClose'); if (c) c.focus(); }, 80);
  }

  function openResearchBrowser() {
    loadResearch().then(function () {
      if (!RB.sessions.length) rbBuild();
      openResearchModal();
      if (!RB.live.ws && RB.mode !== 'live') rbTryLive();
    });
  }

  function closeResearchModal() {
    const modal = $('#researchModal');
    if (!modal || !RB.open) return;
    RB.open = false;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('rbm-lock');
    const body = $('#rbmBody');
    if (body) {
      $$('img', body).forEach(function (img) { img.removeAttribute('src'); img.removeAttribute('data-src'); });
      body.innerHTML = '';
    }
    const f = RB.lastFocus;
    RB.lastFocus = null;
    if (f && typeof f.focus === 'function') { try { f.focus(); } catch (e) { /* noop */ } }
  }

  function rbTrapFocus(e) {
    if (e.key !== 'Tab') return;
    const modal = $('#researchModal');
    if (!modal) return;
    const f = $$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', modal)
      .filter(function (el) { return !el.disabled && el.offsetParent !== null; });
    if (!f.length) return;
    const first = f[0];
    const last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  /* ------------------------------------------------------------------ controls */
  function rbControls() {
    document.addEventListener('click', function (e) {
      const root = e.target.closest('.rb-mount');
      if (!root) return;
      const sp = e.target.closest('[data-speed]');
      if (sp) { RB.speed = Number(sp.getAttribute('data-speed')) || 1; rbPaintCtl(); return; }
      const nav = e.target.closest('[data-nav]');
      if (nav) {
        const win = nav.closest('.rb-win');
        const slot = win ? Number(win.getAttribute('data-slot')) : 0;
        if (nav.getAttribute('data-nav') === 'reload') rbRestart();
        else rbNav(nav.getAttribute('data-nav'), slot);
        return;
      }
      const mx = e.target.closest('[data-max]');
      if (mx) { rbMaximize(Number(mx.getAttribute('data-max'))); return; }
      const b = e.target.closest('[data-rb]');
      if (b) {
        const act = b.getAttribute('data-rb');
        if (act === 'pause') rbPauseToggle();
        else if (act === 'restart') rbRestart();
        return;
      }
      const t = e.target.closest('.rb-thumb');
      if (t) { rbSelect(Number(t.getAttribute('data-i'))); }
    });
  }

  /* ================================================================ VERIFY */
  function verifyReport(r) {
    const out = { checks: [], warnings: [], pass: 0, warn: 0 };
    const push = (ok, name, detail) => {
      out.checks.push({ ok: ok, name: name, detail: detail || '' });
      if (ok) out.pass++; else { out.warn++; out.warnings.push(name + (detail ? ' · ' + detail : '')); }
    };
    if (!r) { push(false, '리포트 객체', '없음'); return out; }
    const tables = [];
    ['marketTable', 'segmentTrend', 'keyTable', 'quarterTable', 'costTable', 'balanceTable', 'returnTable', 'consensus',
      'productTable', 'brandTable', 'peerTable', 'growthTable', 'riskMatrix', 'regionTable', 'matrix'].forEach((k) => {
      if (r[k] && r[k].columns && r[k].rows) tables.push({ key: k, t: r[k] });
    });
    let countBad = 0, emptyBad = 0, trunc = 0, unitBad = 0, sumBad = 0;
    tables.forEach(({ key, t }) => {
      const cols = t.columns.length;
      t.rows.forEach((row) => {
        if (!Array.isArray(row)) return;
        if (row.length !== cols) countBad++;
        row.forEach((cell, ci) => {
          const s = String(cell === null || cell === undefined ? '' : cell).trim();
          if (s === '' || s === 'null' || s === 'undefined' || s === 'NaN') emptyBad++;
          if (/…$|\.\.\.$/.test(s)) trunc++;
          if (ci > 0 && /\$/.test(s) && /억원|조원/.test(String(row[1] || ''))) unitBad++;
        });
      });
      if (key === 'segmentTrend') {
        const ci = t.columns.findIndex((c) => /비중 변화|변화/.test(c));
        if (ci >= 0) {
          const sum = t.rows.reduce((a, row) => a + (parseFloat(String(row[ci] || '0').replace(/[^\d.+-]/g, '')) || 0), 0);
          if (Math.abs(sum) > 0.6) sumBad++;
        }
      }
    });
    push(countBad === 0, '표 헤더/본문 칸수', countBad ? countBad + '건 불일치' : tables.length + '개 표 일치');
    push(emptyBad === 0, '빈 값·null 검사', emptyBad ? emptyBad + '칸' : '0칸');
    push(trunc === 0, '말줄임 문장', trunc ? trunc + '건' : '0건');
    push(unitBad === 0, '단위 혼입', unitBad ? unitBad + '칸' : '0칸');
    push(sumBad === 0, '비중 변화 합계', sumBad ? sumBad + '개 표' : '≈0%p');
    const tableCount = tables.length;
    if (r.verify) { r.verify.tables = tableCount; }
    r.verify = { checks: out.checks, warnings: out.warnings.slice(0, 6), pass: out.pass, warn: out.warn, tables: tableCount };
    return r.verify;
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

    const idxOf = function (id) {
      for (let i = 0; i < SRS.AGENTS.length; i++) if (SRS.AGENTS[i].id === id) return i;
      return 0;
    };
    const steps = [['analyst', idxOf('market')], ['financial', idxOf('pnl')], ['designer', idxOf('product')], ['editor', idxOf('editor')]];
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
    /* 지면 문장(표지·요약·부록)을 갱신된 수치로 다시 만든다 */
    try { report.editorial = null; SRS.editorialFor(report); } catch (e) { console.warn('editorial rebuild failed', e); }
  }

  /* ================================================================ EXPORT */
  function collectImages() {
    /* 차트는 Word 네이티브 차트(DrawingML)로 내보내므로 PNG를 넣지 않는다.
       사용자가 올린 그림만 인라인 이미지로 포함한다. */
    const out = {};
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

  /* ---------------------------------------------------------- downLoad UI */
  function clearSaveBar() {
    const old = $('#saveBar');
    if (old) old.remove();
  }

  function showSaveBar(file, hint) {
    clearSaveBar();
    if (!file || !file.url) return;
    const bar = document.createElement('div');
    bar.id = 'saveBar';
    bar.className = 'save-bar';
    bar.innerHTML =
      '<div class="sb-main"><b>' + esc(file.filename) + '</b><span>' + Math.round((file.size || 0) / 1024) + 'KB · ' + esc(hint || '') + '</span></div>' +
      '<div class="sb-acts">' +
        '<a class="sb-btn primary" href="' + file.url + '" download="' + esc(file.filename) + '">저장</a>' +
        '<a class="sb-btn" href="' + file.url + '" target="_blank" rel="noopener">새 탭에서 열기</a>' +
        '<button type="button" class="sb-btn ghost" data-sb-close>닫기</button>' +
      '</div>';
    document.body.appendChild(bar);
    bar.querySelector('[data-sb-close]').addEventListener('click', clearSaveBar);
    setTimeout(clearSaveBar, 60000);
  }

  /* 리포트에 editorial(지면 데이터)이 없으면 채워서 내보낸다 */
  function readyReport() {
    const r = state.report;
    if (!r) return null;
    if (!r.editorial || r.editorial.v !== 3) {
      if (SRS.editorialFor) SRS.editorialFor(r);
    }
    return r;
  }

  function exportDocx() {
    if (!state.report) { toast('먼저 리포트를 생성해 주세요.'); return; }
    if (!SRS.docx || !SRS.docx.download) {
      toast('Word 내보내기 스크립트를 불러오지 못했습니다. 새로고침(Ctrl/⌘+Shift+R) 후 다시 시도해 주세요.', 'error', 8000);
      return;
    }
    const btn = $('#btnDocx');
    try {
      btn.classList.add('busy');
      const images = collectImages();
      const r = readyReport();
      /* 목차 페이지 번호: 화면 지면에서 계산된 실제쪽을 Word 목차의 캐시값으로 넘긴다 */
      (function syncTocPages() {
        const rows = (r.editorial && r.editorial.contents && r.editorial.contents.rows) || [];
        if (!rows.length) return;
        const byKey = {};
        $$('.rp-toc-pg').forEach(function (el) { byKey[el.getAttribute('data-toc')] = el.textContent.trim(); });
        rows.forEach(function (row) {
          const pg = byKey[row.key];
          if (pg && pg !== '—') row.pageNo = pg;
        });
        const ap = byKey.appendix;
        if (ap && ap !== '—') r.editorial.contents.appendixPage = ap;
      })();
      const tag = (r.company.ticker || r.company.code || 'CUSTOM').replace(/[\\/:*?"<>|]/g, '');
      const name = (r.company.name + '_' + tag + '_기업분석리포트_' + fileStamp(new Date()) + '.docx').replace(/[\\/:*?"<>|]/g, '');
      const file = SRS.docx.download(r, images, name);
      setTimeout(() => btn.classList.remove('busy'), 1200);
      logLine('SYSTEM', 'Word 편집용 DOCX 저장 · ' + file.filename + ' · ' + (file.size / 1024).toFixed(1) + 'KB · 네이티브 단락·표·차트(임베디드 xlsx) + 그림 ' + Object.keys(images).length + '종', 'ok');
      toast('Word 문서를 준비했습니다 · ' + (file.size / 1024).toFixed(0) + 'KB · 저장이 안 되면 아래 [저장] 버튼을 한 번 더 눌러 주세요.', 'ok', 5200);
      showSaveBar(file, 'Word에서 열면 문단·표·차트 데이터까지 바로 수정됩니다');
    } catch (e) {
      console.error(e);
      if (btn) btn.classList.remove('busy');
      toast('Word(DOCX) 생성에 실패했습니다: ' + (e && e.message ? e.message : e) + ' · 새로고침 후 다시 시도해 주세요.', 'error', 8000);
      logLine('SYSTEM', 'DOCX 생성 실패: ' + (e && e.message ? e.message : e), 'error');
    }
  }

  function exportPptx() {
    if (!state.report) { toast('먼저 리포트를 생성해 주세요.'); return; }
    if (!window.PPTX || !PPTX.download) {
      toast('PowerPoint 내보내기 스크립트를 불러오지 못했습니다. 새로고침(Ctrl/⌘+Shift+R) 후 다시 시도해 주세요.', 'error', 8000);
      return;
    }
    const btn = $('#btnPptx');
    try {
      if (btn) btn.classList.add('busy');
      const r = readyReport();
      const tag = (r.company.ticker || r.company.code || 'CUSTOM').replace(/[\\/:*?"<>|]/g, '');
      const name = (r.company.name + '_' + tag + '_기업분석_' + fileStamp(new Date()) + '.pptx').replace(/[\\/:*?"<>|]/g, '');
      const out = PPTX.download(r, { charts: {} }, name);
      setTimeout(() => { if (btn) btn.classList.remove('busy'); }, 1200);
      logLine('SYSTEM', 'PPTX 저장 · ' + name + ' · 슬라이드 ' + out.slides + '장 · 네이티브 차트 ' + out.charts + '개', 'ok');
      toast('PowerPoint를 준비했습니다 · 슬라이드 ' + out.slides + '장 · 저장이 안 되면 아래 [저장] 버튼을 한 번 더 눌러 주세요.', 'ok', 5200);
      showSaveBar({ filename: out.filename, size: out.size, url: out.url }, 'PPT에서 표·차트를 직접 편집할 수 있습니다');
    } catch (e) {
      console.error(e);
      if (btn) btn.classList.remove('busy');
      toast('PowerPoint(PPTX) 생성에 실패했습니다: ' + (e && e.message ? e.message : e) + ' · 새로고침 후 다시 시도해 주세요.', 'error', 8000);
      logLine('SYSTEM', 'PPTX 생성 실패: ' + (e && e.message ? e.message : e), 'error');
    }
  }

  /* PDF: 인쇄 대화상자 → PDF로 저장. 인쇄가 막힌 환경(앱 내 브라우저 등)은 안내문을 띄운다 */
  function exportPdf() {
    if (!state.report) { toast('먼저 리포트를 생성해 주세요.'); return; }
    if (SRS.editorialFor && (!state.report.editorial || state.report.editorial.v !== 3)) SRS.editorialFor(state.report);
    const isSmall = window.innerWidth <= 980;
    let printed = false;
    const markPrint = () => { printed = true; };
    window.addEventListener('beforeprint', markPrint);

    const doPrint = () => {
      try { drawAllCharts(); } catch (e) {}
      toast('인쇄 대화상자에서 “PDF로 저장”을 선택하세요.', '', 4200);
      try { window.print(); } catch (e) { console.error(e); }
      setTimeout(function () {
        window.removeEventListener('beforeprint', markPrint);
        if (!printed) {
          logLine('SYSTEM', 'PDF 저장: 인쇄 대화상자 호출을 확인하지 못했습니다.', 'sys');
          toast('인쇄 창이 보이지 않으면 Chrome·Safari에서 사이트를 열어 “PDF로 저장”을 눌러 주세요.', 'warn', 8000);
        }
      }, 1800);
    };

    if (!isSmall) { doPrint(); return; }
    /* 모바일: A4 지면 형태로 다시 조판한 뒤 인쇄해야 PDF가 잘리지 않는다 */
    document.body.classList.add('pdf-mode');
    renderReport(true);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        doPrint();
        const restore = function () {
          if (!document.body.classList.contains('pdf-mode')) return;
          document.body.classList.remove('pdf-mode');
          renderReport(true);
          setMobileView('report');
        };
        window.addEventListener('afterprint', restore, { once: true });
        document.addEventListener('visibilitychange', function onVis() {
          if (document.visibilityState === 'visible') { document.removeEventListener('visibilitychange', onVis); restore(); }
        });
        setTimeout(restore, 20000);
      });
    });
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
          [['#D6336C|#1F3350|#8FA0B8|#C7D0DC|#E7C6D2|#B9C4D2', '에디토리얼'], ['#1F3350|#3F5B7D|#5C7796|#8FA0B8|#C7D0DC|#E3E7EC', '네이비'], ['#D6336C|#8E2447|#8FA0B8|#C7D0DC|#E3E7EC|#F5F7F9', '로즈']].map((p, i) =>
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
    /* 지면이 숨겨진 동안(패널 보기) 조판됐다면, 리포트를 보여줄 때 A4 지면으로 다시 나눈다 */
    if (view === 'report' && state.layoutHidden && state.report) {
      state.layoutHidden = false;
      requestAnimationFrame(function () { renderReport(true); });
    }
  }

  function fitFactor() {
    if (window.innerWidth <= 980) return 1;
    const avail = (stageScroll ? stageScroll.clientWidth : 900) - 56;
    return Math.min(1, Math.max(0.55, avail / 794));
  }

  /* 넓은 표: 열을 숨기지 않고 가로 스크롤 + 첫 열 고정 */
  function fixTableOverflow() {
    if (!reportEl) return;
    $$('.rp-tw', reportEl).forEach(function (w) {
      w.classList.remove('is-scroll');
      w.removeAttribute('tabindex');
      if (w.scrollWidth - w.clientWidth > 2) {
        w.classList.add('is-scroll');
        w.setAttribute('tabindex', '0');
      }
    });
  }

  function applyZoom() {
    const eff = state.zoom * fitFactor();
    document.documentElement.style.setProperty('--zoom', eff.toFixed(3));
    const el = $('#zoomVal');
    if (el) el.textContent = Math.round(eff * 100) + '%';
    const wrap = $('#reportWrap');
    if (wrap && reportEl) {
      if (window.innerWidth <= 980) {
        wrap.style.width = '';
        wrap.style.height = '';
        reportEl.style.transform = 'none';
      } else {
        wrap.style.width = Math.ceil(794 * eff) + 'px';
        wrap.style.height = Math.ceil(reportEl.offsetHeight * eff) + 'px';
        reportEl.style.transform = eff === 1 ? 'none' : 'scale(' + eff.toFixed(4) + ')';
      }
    }
    redrawCharts();
    fixTableOverflow();
  }

  function setZoom(z) {
    state.zoom = Math.min(1.4, Math.max(0.6, z));
    applyZoom();
    saveState();
  }

  /* ================================================================ THEME
     라이트(기본) / 다크. 선택은 저장하고, 저장값이 없으면 OS 설정을 따른다.
     지면(.report)은 인쇄 품질을 위해 항상 흰 종이로 고정한다. */
  const THEME_KEY = 'ers:theme:v1';

  function currentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(theme, persist) {
    const t = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
    if (persist) { try { localStorage.setItem(THEME_KEY, t); } catch (e) { /* noop */ } }
    const btn = $('#btnTheme');
    if (btn) {
      btn.setAttribute('aria-pressed', t === 'dark' ? 'true' : 'false');
      btn.title = t === 'dark' ? '라이트 테마로 전환' : '다크 테마로 전환';
    }
    if (state.report) redrawCharts();
    /* 신경망(neural.js)의 팔레트도 테마를 따른다 */
    try { document.dispatchEvent(new CustomEvent('ers:theme', { detail: { theme: t } })); } catch (e) { /* noop */ }
  }

  function toggleTheme() {
    applyTheme(currentTheme() === 'dark' ? 'light' : 'dark', true);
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

    applyTheme(currentTheme(), false);
    const thBtn = $('#btnTheme');
    if (thBtn) thBtn.addEventListener('click', toggleTheme);
    if (window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const onScheme = function (e) { if (!load(THEME_KEY, null)) applyTheme(e.matches ? 'dark' : 'light', false); };
      if (mq.addEventListener) mq.addEventListener('change', onScheme);
      else if (mq.addListener) mq.addListener(onScheme);
    }
    buildAgentCards();
    drawPipeline();
    const pipeBtn = $('#btnPipePng');
    if (pipeBtn) pipeBtn.addEventListener('click', exportPipelinePng);
    const rHead = $('#researchHead');
    if (rHead) {
      const toggle = function () {
        const panel = $('#researchPanel');
        const open = panel.classList.toggle('open');
        rHead.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) renderResearch();
        else if (!RB.open) { RB.playing = false; rbsClearTimers(); rbPaintCtl(); }
      };
      rHead.addEventListener('click', toggle);
      loadResearch().then(function () { renderResearch(); });
    }
    $$('#btnResearchBig, #btnResearchBigPanel').forEach(function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); openResearchBrowser(); });
    });
    const rbm = $('#researchModal');
    if (rbm) {
      const closeBtns = ['#rbmClose', '#rbmClose2', '#rbmBack'];
      closeBtns.forEach(function (sel) {
        const el = $(sel);
        if (el) el.addEventListener('click', closeResearchModal);
      });
      rbm.addEventListener('keydown', rbTrapFocus);
      window.addEventListener('resize', debounce(function () { if (RB.open) rbFitAll(); }, 160));
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && RB.open) { e.stopPropagation(); closeResearchModal(); }
    }, true);
    rbControls();
    window.addEventListener('resize', function () { drawPipeline(); });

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
      $('#btnPptx').disabled = false;
      $('#btnPdf').disabled = false;
      $('#btnStudio').disabled = false;
    } else {
      $('#btnEdit').disabled = true;
      $('#btnDocx').disabled = true;
      $('#btnPptx').disabled = true;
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
    $('#btnSkipWrite').addEventListener('click', skipWrite);
    $('#btnPdf').addEventListener('click', exportPdf);
    $('#btnDocx').addEventListener('click', exportDocx);
    $('#btnPptx').addEventListener('click', exportPptx);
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

    logLine('SYSTEM', BRAND + ' v5 준비 완료 · 10-AGENT · 4대 목차 + 인텔리전스 · SEC 실측 연동', 'sys');
    /* SEC EDGAR 스냅샷(같은 오리진 data/us-financials.json) 로드 */
    fetch('data/us-financials.json', { cache: 'no-store' })
      .then((res) => { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then((json) => {
        state.sec = json;
        state.secState = 'ready';
        const n = Object.keys((json && json.companies) || {}).length;
        logLine('DATA', 'SEC EDGAR 스냅샷 로드 · ' + n + '개 종목 · ' + (json.generatedAt || ''), 'ok');
      })
      .catch((err) => {
        state.secState = 'error';
        logLine('DATA', 'SEC 스냅샷 로드 실패(' + err.message + ') · 미국 종목은 추정으로 표기됩니다.', 'error');
        toast('실데이터(SEC) 스냅샷을 불러오지 못했습니다. 재무 수치는 추정으로 표시됩니다.', 'warn', 5200);
      });
    if (window.innerWidth < 900) setMobileView('panel');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  /* 테스트/디버그 핸들 */
  window.__ERS = {
    state, runPipeline, renderReport, drawAllCharts, exportDocx, exportPptx, setByPath,
    setEditing: toggleEdit, openStudio, applyStudio, setStudioTab, openSettings, closeSettings,
    studioDraft: () => studioDraft
  };
})();
