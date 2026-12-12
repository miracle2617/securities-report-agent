/* ==========================================================================
   기업분석 에이전트_박영준 · EQUITY RESEARCH STUDIO
   neural.js — 에이전트 데이터 신경망 (NEURAL DATA NETWORK)

   무엇을 그리나
     · 뉴런 = 실제 데이터 소스 11곳 + 에이전트 12개 + 최종 종합 1개
     · 시냅스 = 소스 → 에이전트, 에이전트 → 검증, 검증 → 종합으로 흐르는 데이터
     · 빛 입자 = 데이터가 지나가는 신호. 생성 중에는 활성 뉴런·시냅스가 밝아지고
       입자가 빨라지며, 에이전트가 끝날 때마다 리플이 퍼지고,
       검증이 끝나면 네트워크 전체가 한 번 크게 깨어난다.

   출처 원칙 (지어내지 않는다)
     · 에이전트 12개의 이름·번호는 SRS.AGENTS(agents-data.js)에서 그대로 읽는다.
     · 소스 뉴런은 agents-data.js 의 '자료: …' 각주, 인텔리전스 카드의 source,
       README 3. 실데이터 원칙, app.js 의 SEC 스냅샷·수집 기록에 실제로 등장하는
       출처만 쓴다. 소스→에이전트 연결도 각 에이전트의 steps/desc 와
       해당 표의 각주가 가리키는 출처로만 잇는다. (아래 SOURCES 주석 참고)
     · 국내 공시(DART)는 오픈API 인증키가 없어 원문을 열지 못하므로(README 3)
       소스 뉴런·시냅스를 점선으로 그리고 '미연결'로 표기한다.

   성능
     · 캔버스 1장 + 미리 렌더한 글로우 스프라이트. shadowBlur 를 쓰지 않는다.
     · 보고 있는 동안만 rAF 구동(모달 열림 + 문서 visible). prefers-reduced-motion
       에서는 rAF 없이 정적 1프레임.
   ========================================================================== */
(function () {
  'use strict';

  var SRS = window.SRS;
  if (!SRS || !SRS.AGENTS) return;

  var AGENTS = SRS.AGENTS;
  var VERIFY = 11;                    /* SRS.AGENTS[11] = 데이터 검증·팩트체크 */
  for (var vi = 0; vi < AGENTS.length; vi++) { if (AGENTS[vi].id === 'verify') VERIFY = vi; }

  /* ------------------------------------------------------------- 소스 뉴런
     targets = 그 소스를 읽는 에이전트 index.
     주석: 근거가 된 코드·각주 (agents-data.js / README.md) */
  var SOURCES = [
    /* 12개 에이전트는 모두 프롬프트에서 기업·티커·시장·통화·의도를 파싱해 시작한다
       (app.js runPipeline → SRS.parsePrompt, 에이전트 카드 '12개 에이전트가 역할을 나눠') */
    { id: 'prompt', name: '프롬프트 · 티커', sub: '기업 · 시장 · 통화 · 의도 파싱', targets: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
    /* DART 사업·분기보고서 — 각주 '자료: 사업보고서…', 인텔 카드 'DART 분기보고서'.
       다만 오픈API 인증키가 없어 원문 미연결(README 3) → 점선 */
    { id: 'dart', name: 'DART 사업 · 분기보고서', sub: '국내 공시 · 원문 미연결', targets: [1, 2, 5, 6, 9, 10], pending: true },
    /* SEC EDGAR companyfacts 10-K/10-Q 스냅샷 — app.js applySnapshot 이
       손익표·차트(P&L), ROE·부채비율(재무상태), PER·PBR(밸류에이션)을 교체.
       각주 '10-Q 부문 매출'(믹스), 인텔 카드 'SEC 10-Q · 8-K'(에디터) */
    { id: 'sec', name: 'SEC EDGAR 10-K · 10-Q', sub: 'companyfacts 스냅샷', targets: [1, 5, 6, 7, 9] },
    /* 회사 IR·실적발표 — 각주 '사업보고서 · 회사 IR', 인텔 카드 '3분기 실적발표'(에디터),
       브랜드 포트폴리오 각주 '사업보고서 · 회사 IR'(가격·브랜드) */
    { id: 'ir', name: '회사 IR · 실적발표', sub: '경영실적 발표 자료', targets: [1, 3, 4, 9] },
    /* 한국거래소 — 각주 '자료: 한국거래소'(시가총액·PER), '한국거래소 · 해외 거래소'(피어),
       수급·주주구조표(수급) */
    { id: 'krx', name: '한국거래소', sub: '가격 · 시가총액', targets: [7, 8, 10] },
    /* 증권사 컨센서스 — 각주 '자료: 각 사 컨센서스'(피어), '한국거래소, 컨센서스'(밸류에이션) */
    { id: 'cons', name: '증권사 컨센서스', sub: '목표가 · 추정치', targets: [7, 8] },
    /* 외신·뉴스 — 인텔 카드 'Reuters · Bloomberg · 연합인포맥스'(에디터),
       업종 마진·원재료 (밸류체인), 산업 전망·리스크(동종업계), 시장 성장률(시장) */
    { id: 'news', name: '외신 · 뉴스', sub: '연합인포맥스 · Reuters', targets: [0, 2, 8, 9] },
    /* 컨퍼런스 콜 — 인텔 카드 '3분기 실적발표 콜'(에디터가 수집·정리) */
    { id: 'call', name: '컨퍼런스 콜', sub: '경영진 발언 · 가이던스', targets: [9] },
    /* 업계 통계·공공 데이터 — 각주 '한국인터넷진흥원', '한국농수산식품유통공사 · 업계 추정',
       '업종 평균 기반 내장 추정' (시장 규모·동종업계) */
    { id: 'stat', name: '업계 통계 · 공공 데이터', sub: 'KISA · aT · 업종 평균', targets: [0, 8] },
    /* 유통 채널 공시 가격 — 제품 표 각주 '회사 · 유통 채널 공시 가격', 가격 차트 '채널 공시 가격' */
    { id: 'price', name: '유통 채널 공시 가격', sub: '정가 · 실판매가', targets: [3, 4] },
    /* REFERENCE 업로드 — applyMaterial 이 인텔리전스 카드(에디터)와 [자료] 인용 배지에 반영,
       검증 에이전트는 '추정·실측 배지 혼입'을 검사한다 */
    { id: 'ref', name: '참고 자료 (REFERENCE)', sub: '붙여넣기 · 파일', targets: [9, VERIFY] }
  ];

  /* ------------------------------------------------------------- 팔레트
     라이트 = 흰 지면 위의 도해(리포트 지면과 같은 종이 톤)
     다크  = 검은 배경에 발광하는 신경망 */
  var PAL = {
    light: {
      bg1: '#FBFCFE', bg2: '#EDF2F8',
      node: '#FFFFFF', nodeEdge: 'rgba(15,23,42,.20)', nodeEdgeHot: '#C08A2E',
      label: '#0F172A', sub: '#6B7789', no: '#B07C24',
      edge: 'rgba(15,23,42,.13)', edgeHot: 'rgba(192,138,46,.62)', edgePending: 'rgba(15,23,42,.16)',
      dot: '#9AA7B9', dotHot: '#C08A2E',
      core: '#FFFFFF', halo: '#C08A2E', comp: 'source-over', haloA: 0.30,
      verifyFill: '#0F172A', verifyEdge: '#0F172A', verifyLabel: '#FFFFFF', verifySub: '#B9C6D8', verifyNo: '#E8C88A',
      synthFill: '#12203A', synthEdge: '#C08A2E', synthLabel: '#FFFFFF', synthSub: '#C9A24A',
      cap: 'rgba(15,23,42,.34)', capNo: 'rgba(192,138,46,.9)'
    },
    dark: {
      bg1: '#080E19', bg2: '#04070D',
      node: 'rgba(17,28,46,.94)', nodeEdge: 'rgba(150,180,220,.24)', nodeEdgeHot: 'rgba(232,180,90,.92)',
      label: '#E9F0FA', sub: '#8EA2BA', no: '#D7A85A',
      edge: 'rgba(150,180,220,.17)', edgeHot: 'rgba(240,190,110,.92)', edgePending: 'rgba(150,180,220,.22)',
      dot: '#6E84A0', dotHot: '#F0BE6E',
      core: '#FFF4DE', halo: '#E8B45A', comp: 'lighter', haloA: 0.5,
      verifyFill: 'rgba(214,160,70,.13)', verifyEdge: 'rgba(232,180,90,.85)', verifyLabel: '#FFEED0', verifySub: '#C6A472', verifyNo: '#F0BE6E',
      synthFill: 'rgba(24,38,60,.95)', synthEdge: 'rgba(232,180,90,.9)', synthLabel: '#FFF6E6', synthSub: '#D9B273',
      cap: 'rgba(160,185,215,.45)', capNo: 'rgba(232,180,90,.85)'
    }
  };

  var M = {
    built: false, open: false, paused: false, reduced: false,
    running: false, report: null, status: [], steps: [], theme: 'light', wake: 0
  };

  var cv = null, ctx = null, bodyEl = null, nowEl = null, statEl = null, badgeEl = null, pauseBtn = null;
  var W = 0, H = 0, DPR = 1, P = PAL.light;
  var raf = 0, lastT = 0, fpsT = 0, fpsN = 0, fps = 0, bgLayer = null, spriteBloom = null;
  var nodes = [], byKey = {}, edges = [], fontGen = 0;
  var spriteHalo = null, spriteCore = null;
  var SRC_COUNT = SOURCES.length;

  function fmt(n) { return String(n); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* --------------------------------------------------------------- sprites */
  function makeSprite(color) {
    var s = document.createElement('canvas');
    s.width = s.height = 96;
    var c = s.getContext('2d');
    var g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, color);
    g.addColorStop(0.35, color.replace(/[\d.]+\)$/, '0.42)'));
    g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
    c.fillStyle = g;
    c.beginPath(); c.arc(48, 48, 48, 0, Math.PI * 2); c.fill();
    return s;
  }

  /* ------------------------------------------------------------------ graph */
  function shortName(name) {
    return String(name || '')
      .replace(/\s*분석가$/, '')
      .replace(/\s*에이전트$/, '')
      .replace(/\s*&\s*수석 에디터$/, '');
  }

  function buildGraph() {
    nodes = []; edges = []; byKey = {};
    var i;
    for (i = 0; i < SOURCES.length; i++) {
      var s = SOURCES[i];
      push({
        key: 's:' + s.id, kind: 'src', idx: i, label: s.name, sub: s.sub,
        pending: !!s.pending, phase: i * 0.73, act: 0.1, target: 0.1, flash: 0, rip: 0
      });
    }
    for (i = 0; i < AGENTS.length; i++) {
      var a = AGENTS[i];
      var isV = i === VERIFY;
      push({
        key: 'a:' + i, kind: isV ? 'verify' : 'agent', idx: i, no: a.no,
        label: isV ? '검증 · 팩트체크' : shortName(a.name),
        sub: isV ? '표 · 차트 · 본문 수치 검사' : a.en,
        phase: 1.1 + i * 0.51, act: 0.1, target: 0.1, flash: 0, rip: 0
      });
    }
    push({
      key: 'out', kind: 'synth', idx: -1, label: '리포트 종합',
      sub: 'A4 지면 · DOCX · PPTX · PDF', phase: 2.4, act: 0.1, target: 0.1, flash: 0, rip: 0
    });

    /* 소스 → 에이전트 */
    SOURCES.forEach(function (s) {
      s.targets.forEach(function (t) {
        edges.push(edge('s:' + s.id, 'a:' + t, !!s.pending));
      });
    });
    /* 처리 에이전트 → 검증 (검증은 '앞 단계가 만든 모든 표·차트·본문 수치를 검사') */
    for (i = 0; i < AGENTS.length; i++) {
      if (i !== VERIFY) edges.push(edge('a:' + i, 'a:' + VERIFY, false));
    }
    /* 검증 → 종합 */
    edges.push(edge('a:' + VERIFY, 'out', false));

    M.built = true;
  }

  function push(n) { nodes.push(n); byKey[n.key] = n; }

  function edge(a, b, pending) {
    var e = { a: a, b: b, pending: !!pending, act: 0.08, waves: [], parts: [] };
    for (var k = 0; k < 3; k++) e.parts.push({ t: Math.random(), sp: 0.55 + Math.random() * 0.5 });
    return e;
  }

  /* ----------------------------------------------------------------- layout */
  function layoutWide(w, h) {
    var pad = 26, top = 58, bottom = h - 54;   /* 하단은 범례 자리 */
    var avail = bottom - top;
    var srcW = clamp(w * 0.175, 176, 238);
    var agW = clamp(w * 0.245, 220, 336);
    var veW = clamp(w * 0.118, 128, 176);
    var ouW = clamp(w * 0.225, 208, 316);
    var gapX = (w - pad * 2 - srcW - agW - veW - ouW) / 3;
    if (gapX < 34) gapX = 34;
    var x0 = pad, x1 = x0 + srcW + gapX, x2 = x1 + agW + gapX, x3 = x2 + veW + gapX;

    var srcH = 34, agH = 36;
    var srcGap = clamp((avail - SRC_COUNT * srcH) / (SRC_COUNT - 1), 6, 40);
    var agCount = AGENTS.length - 1;
    var agGap = clamp((avail - agCount * agH) / (agCount - 1), 6, 40);
    var srcTotal = SRC_COUNT * srcH + (SRC_COUNT - 1) * srcGap;
    var agTotal = agCount * agH + (agCount - 1) * agGap;
    var srcY = top + (avail - srcTotal) / 2;
    var agY = top + (avail - agTotal) / 2;

    var si = 0, ai = 0;
    nodes.forEach(function (n) {
      if (n.kind === 'src') {
        place(n, x0, srcY + si * (srcH + srcGap), srcW, srcH); si++;
      } else if (n.kind === 'agent') {
        place(n, x1, agY + ai * (agH + agGap), agW, agH); ai++;
      } else if (n.kind === 'verify') {
        place(n, x2, top + avail / 2 - 33, veW, 66);
      } else if (n.kind === 'synth') {
        place(n, x3, top + avail / 2 - 46, ouW, 92);
      }
    });
    M.caps = [
      { x: x0, y: 32, no: '01', text: 'DATA SOURCES · ' + SRC_COUNT },
      { x: x1, y: 32, no: '02', text: 'AGENTS · ' + (AGENTS.length - 1) },
      { x: x2, y: 32, no: '03', text: 'VERIFY' },
      { x: x3, y: 32, no: '04', text: 'SYNTHESIS' }
    ];
  }

  function layoutCompact(w, h) {
    var pad = 10;
    var legendH = 48;                    /* 하단 범례 자리 */
    var top = 30, bottom = h - legendH;
    var srcW = clamp(w * 0.225, 62, 88);
    var agX = pad + srcW + 8;
    var agW = (w - agX - pad - 6) / 2;
    var srcH = 26, agH = 34;
    var srcGap = clamp((bottom - top - 120 - SRC_COUNT * srcH) / (SRC_COUNT - 1), 3, 16);
    var agGap = clamp((bottom - top - 150 - 6 * agH) / 5, 4, 22);
    var srcTotal = SRC_COUNT * srcH + (SRC_COUNT - 1) * srcGap;
    var agTotal = 6 * agH + 5 * agGap;
    var block = Math.max(srcTotal, agTotal) + 154;
    var y0 = top + Math.max(0, (bottom - top - block) / 2);

    var verifyY = y0 + Math.max(srcTotal, agTotal) + 24;
    var synthY = verifyY + 72;
    var verW = Math.min(196, w - 20), synW = Math.min(240, w - 20);

    var si = 0, ai = 0;
    nodes.forEach(function (n) {
      if (n.kind === 'src') { place(n, pad, y0 + si * (srcH + srcGap), srcW, srcH); si++; }
      else if (n.kind === 'agent') {
        var col = ai % 2, row = Math.floor(ai / 2);
        place(n, agX + col * (agW + 6), y0 + row * (agH + agGap), agW, agH); ai++;
      } else if (n.kind === 'verify') {
        place(n, (w - verW) / 2, verifyY, verW, 46);
      } else if (n.kind === 'synth') {
        place(n, (w - synW) / 2, synthY, synW, 58);
      }
    });
    M.caps = [];
  }

  function place(n, x, y, w, h) {
    n.x = Math.round(x); n.y = Math.round(y); n.w = Math.round(w); n.h = Math.round(h);
    n.cx = n.x + n.w / 2; n.cy = n.y + n.h / 2;
  }

  function geom(a, b) {
    var ax = a.x + a.w, ay = a.cy, bx = b.x, by = b.cy;
    var vertical = (b.y >= a.y + a.h - 2) && (b.x + b.w > a.x && b.x < a.x + a.w + 1);
    if (vertical) { ax = a.cx; ay = a.y + a.h; bx = b.cx; by = b.y; }
    var dx = bx - ax, dy = by - ay;
    var c1, c2;
    if (vertical) {
      c1 = { x: ax, y: ay + dy * 0.5 };
      c2 = { x: bx, y: by - dy * 0.5 };
    } else {
      var k = Math.abs(dx) < 26 ? 0.15 : 0.45;
      c1 = { x: ax + dx * k, y: ay };
      c2 = { x: bx - dx * k, y: by - (by - ay) * 0.0 };
    }
    return { x0: ax, y0: ay, x1: c1.x, y1: c1.y, x2: c2.x, y2: c2.y, x3: bx, y3: by };
  }

  function bez(g, t, out) {
    var u = 1 - t;
    var a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    out.x = a * g.x0 + b * g.x1 + c * g.x2 + d * g.x3;
    out.y = a * g.y0 + b * g.y1 + c * g.y2 + d * g.y3;
    return out;
  }

  /* ------------------------------------------------------------------ state */
  function sourceTarget(n) {
    var st = M.status || [], tg = SOURCES[n.idx].targets, sum = 0;
    for (var i = 0; i < tg.length; i++) {
      var t = st[tg[i]] || 'idle';
      sum += t === 'running' ? 1 : t === 'done' ? 0.5 : t === 'error' ? 0.45 : 0.04;
    }
    var mean = sum / Math.max(1, tg.length);
    if (M.running) return clamp(0.16 + 0.84 * mean * 1.25, 0.16, 1);
    return M.report ? 0.46 : 0.12;
  }

  function targetsUpdate() {
    var st = M.status || [];
    for (var k = 0; k < nodes.length; k++) {
      var n = nodes[k];
      if (n.kind === 'agent' || n.kind === 'verify') {
        var s = st[n.idx] || 'idle';
        n.target = s === 'running' ? 1 : s === 'done' ? 0.5 : s === 'error' ? 0.45 : 0.09;
      } else if (n.kind === 'src') {
        n.target = sourceTarget(n);
      } else if (n.kind === 'synth') {
        var v = st[VERIFY] || 'idle';
        n.target = M.running ? (v === 'done' ? 1 : 0.3) : (M.report ? (v === 'done' ? 0.92 : 0.7) : 0.09);
      }
    }
  }

  function stateLabel() {
    var st = M.status || [], i;
    for (i = 0; i < st.length; i++) if (st[i] === 'running') return i;
    return -1;
  }

  /* ------------------------------------------------------------------- sync */
  function syncFromApp() {
    var app = window.__ERS && window.__ERS.state;
    if (!app) return;
    M.status = (app.agentStatus || []).slice();
    M.steps = (app.agentStep || []).slice();
    M.running = !!app.running;
    M.report = app.report || null;
    targetsUpdate();
  }

  function updateFooter() {
    if (!nowEl) return;
    var runIdx = stateLabel();
    var txt;
    if (runIdx >= 0) {
      var ag = AGENTS[runIdx] || {};
      var done = M.steps[runIdx] || 0;
      txt = '생성 중 · ' + (ag.no || '') + ' ' + (ag.name || '') + ' · ' + done + '/' + ((ag.steps || []).length || 4) + ' 단계';
    } else if (M.report) {
      txt = '완료 · 에이전트 ' + AGENTS.length + '/' + AGENTS.length + ' · 네트워크 안정';
    } else if (M.running) {
      txt = '생성 중 · 파이프라인 준비';
    } else {
      txt = '대기 — 신경망은 계속 호흡합니다 · 시냅스 ' + edges.length;
    }
    nowEl.textContent = txt;
    if (statEl) statEl.textContent = (M.reduced ? '동작 줄이기 · 정적' : (fps ? fps + ' fps' : '—')) + ' · 뉴런 ' + nodes.length + ' · 시냅스 ' + edges.length;
    if (badgeEl) {
      var mode = runIdx >= 0 ? 'run' : (M.report ? 'done' : 'idle');
      if (badgeEl.getAttribute('data-mode') !== mode) badgeEl.setAttribute('data-mode', mode);
      badgeEl.textContent = runIdx >= 0 ? '신호 전달 중' : (M.report ? '세션 완료' : '대기 · 상시 활성');
    }
  }

  /* ------------------------------------------------------------------ paint */
  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    if (g.roundRect) { g.roundRect(x, y, w, h, r); return; }
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function fit(g, text, maxW) {
    if (g.measureText(text).width <= maxW) return text;
    var s = text;
    while (s.length > 1 && g.measureText(s + '…').width > maxW) s = s.slice(0, -1);
    return s + '…';
  }

  /* 배경(그라데이션 + 격자 + 열 제목)은 정적이므로 한 번만 그려 두고 매 프레임 blit 한다.
     프레임마다 전체 캔버스에 그라데이션을 다시 칠하면 레티나(DPR 2)에서 프레임당 수십 ms가 든다. */
  function buildBg() {
    var c = document.createElement('canvas');
    c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
    var g = c.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    var grd = g.createRadialGradient(W * 0.52, H * 0.46, 40, W * 0.52, H * 0.46, Math.max(W, H) * 0.78);
    grd.addColorStop(0, P.bg1);
    grd.addColorStop(1, P.bg2);
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    /* 아주 옅은 수평 격자 — 도해의 좌표감 */
    g.strokeStyle = P.edge;
    g.globalAlpha = 0.35;
    g.lineWidth = 1;
    var step = 46;
    g.beginPath();
    for (var y = step; y < H; y += step) { g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); }
    g.stroke();
    g.globalAlpha = 1;
    if (M.caps && M.caps.length) {
      g.textAlign = 'left';
      M.caps.forEach(function (cp) {
        g.font = '700 9px ' + MONO;
        g.fillStyle = P.capNo;
        g.fillText(cp.no, cp.x, cp.y);
        g.font = '600 9px ' + MONO;
        g.fillStyle = P.cap;
        g.fillText(cp.text, cp.x + 16, cp.y);
      });
    }
    return c;
  }

  function drawBg() {
    if (!bgLayer) bgLayer = buildBg();
    ctx.drawImage(bgLayer, 0, 0, W, H);
  }

  var MONO = "'JetBrains Mono','SF Mono',ui-monospace,Menlo,Consolas,monospace";
  var SANS = "Pretendard,'Noto Sans KR',-apple-system,'Apple SD Gothic Neo',sans-serif";

  function drawEdges(now, bright, dt) {
    var pt = { x: 0, y: 0 };
    for (var i = 0; i < edges.length; i++) {
      var e = edges[i];
      if (!e.g) continue;
      var a = byKey[e.a], b = byKey[e.b];
      if (!a || !b) continue;
      var act = (a.act + b.act) / 2;
      e.act += (act - e.act) * (1 - Math.exp(-dt * 6));
      var hot = e.act;
      ctx.globalAlpha = (0.55 + hot * 0.45) * (e.pending ? 0.55 : 1);
      ctx.strokeStyle = hot > 0.62 ? P.edgeHot : (e.pending ? P.edgePending : P.edge);
      ctx.lineWidth = 0.9 + hot * 1.5;
      if (e.pending) ctx.setLineDash([3, 4]); else ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(e.g.x0, e.g.y0);
      ctx.bezierCurveTo(e.g.x1, e.g.y1, e.g.x2, e.g.y2, e.g.x3, e.g.y3);
      ctx.stroke();
      ctx.setLineDash([]);

      /* 흐르는 입자 */
      var n = hot > 0.75 ? 3 : hot > 0.4 ? 2 : 1;
      var speed = 0.22 + hot * 0.75;
      for (var k = 0; k < n; k++) {
        var p = e.parts[k];
        p.t += dt * speed * (1 + (k * 0.13));
        if (p.t > 1) p.t -= 1;
        bez(e.g, p.t, pt);
        var tailT = Math.max(0, p.t - (0.03 + hot * 0.05));
        var tt = bez(e.g, tailT, { x: 0, y: 0 });
        ctx.globalAlpha = (0.30 + hot * 0.6) * (e.pending ? 0.5 : 1);
        ctx.strokeStyle = P.edgeHot;
        ctx.lineWidth = 1.1 + hot * 1.4;
        ctx.beginPath(); ctx.moveTo(tt.x, tt.y); ctx.lineTo(pt.x, pt.y); ctx.stroke();

        var size = (7 + hot * 15) * (e.pending ? 0.7 : 1);
        ctx.globalAlpha = (0.14 + hot * 0.42) * bright;
        ctx.drawImage(spriteHalo, pt.x - size / 2, pt.y - size / 2, size, size);
        ctx.globalAlpha = 0.55 + hot * 0.45;
        ctx.fillStyle = P.core;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 0.9 + hot * 1.5, 0, Math.PI * 2); ctx.fill();
      }

      /* 이벤트 웨이브 — 한 물결이 지나간다 */
      for (var w = e.waves.length - 1; w >= 0; w--) {
        var wv = e.waves[w];
        wv.t += dt * wv.sp * 1.5;
        if (wv.t > 1.05) { e.waves.splice(w, 1); continue; }
        var t = clamp(wv.t, 0, 1);
        bez(e.g, t, pt);
        var s2 = 22 + 26 * wv.p;
        ctx.globalAlpha = (1 - t) * 0.55 * wv.p * bright;
        ctx.drawImage(spriteHalo, pt.x - s2 / 2, pt.y - s2 / 2, s2, s2);
        ctx.globalAlpha = (1 - t) * 0.9;
        ctx.fillStyle = P.core;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 1.6 + 1.6 * wv.p, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  /* 캡슐(모양·글자·체크)은 상태가 바뀔 때만 다시 그려 스프라이트로 캐시한다.
     매 프레임 24개 노드의 글자를 다시 찍으면 레티나·소프트웨어 렌더에서 프레임이 무너진다. */
  function nodeKey(n) {
    return M.theme + '|' + (n.act > 0.45 ? 'h' : 'c') + '|' + ((M.status && M.status[n.idx]) || '') +
      '|' + (M.compact ? 'm' : 'd') + '|' + (n.pending ? 'p' : '') + '|' + fontGen;
  }

  function buildNodeSprite(n) {
    var pad = 5;
    var c = document.createElement('canvas');
    c.width = Math.round((n.w + pad * 2) * DPR);
    c.height = Math.round((n.h + pad * 2) * DPR);
    var g = c.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    var t = {};
    for (var k in n) if (Object.prototype.hasOwnProperty.call(n, k)) t[k] = n[k];
    t.x = pad; t.y = pad; t.cx = pad + n.w / 2; t.cy = pad + n.h / 2;
    paintCapsule(g, t);
    return c;
  }

  function paintCapsule(g, n) {
    g.textAlign = 'left';
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    var act = n.act;
    var fill = n.kind === 'verify' ? P.verifyFill : n.kind === 'synth' ? P.synthFill : P.node;
    var edgeC = (n.kind === 'verify' || n.kind === 'synth') ? (n.kind === 'verify' ? P.verifyEdge : P.synthEdge)
      : (act > 0.45 ? P.nodeEdgeHot : P.nodeEdge);
    roundRect(g, n.x + 0.5, n.y + 0.5, n.w - 1, n.h - 1, n.h < 40 ? 7 : 9);
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = edgeC;
    g.lineWidth = act > 0.45 ? 1.4 : 1;
    g.stroke();

    /* 왼쪽 상태 점 — 지금은 캡슐과 함께 캐시되므로 상태 변화 시에만 색이 바뀐다 */
    var dotR = 2.2 + (act > 0.45 ? 1.2 : 0);
    g.fillStyle = act > 0.45 ? P.dotHot : P.dot;
    g.globalAlpha = act > 0.45 ? 0.95 : 0.6;
    g.beginPath(); g.arc(n.x + 11, n.cy, dotR, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1;

    var isVS = n.kind === 'verify' || n.kind === 'synth';
    var lx = n.x + (isVS ? 24 : 20);
    var maxW = n.w - (isVS ? 34 : 32);
    if (n.kind === 'src') {
      g.font = '600 ' + (M.compact ? '8.5' : '10.5') + 'px ' + SANS;
      g.fillStyle = P.label;
      g.fillText(fit(g, n.label, maxW), lx, M.compact ? n.cy + 2.5 : n.cy - 1.5);
      if (!M.compact) {
        g.font = '500 7.5px ' + SANS;
        g.fillStyle = n.pending ? 'rgba(214,122,52,.92)' : P.sub;
        g.fillText(fit(g, n.sub, maxW), lx, n.cy + 10);
      }
    } else if (n.kind === 'agent') {
      g.font = '700 ' + (M.compact ? '8.5' : '9px') + 'px ' + MONO;
      g.fillStyle = P.no;
      g.fillText(n.no, lx, M.compact ? n.cy + 3 : n.cy - 2.5);
      g.font = '600 ' + (M.compact ? '8.5' : '11px') + 'px ' + SANS;
      g.fillStyle = P.label;
      var nx = lx + (M.compact ? 13 : 20);
      g.fillText(fit(g, n.label, n.w - (nx - n.x) - 10), nx, M.compact ? n.cy + 3 : n.cy - 2.5);
      if (!M.compact) {
        g.font = '500 7.5px ' + MONO;
        g.fillStyle = P.sub;
        g.fillText(fit(g, String(n.sub || '').toUpperCase(), n.w - (nx - n.x) - 10), nx, n.cy + 9);
      }
      if (act > 0.45 && M.status && M.status[n.idx] === 'done') {
        g.strokeStyle = P.no; g.globalAlpha = 0.95; g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(n.x + n.w - 15, n.cy - 0.5);
        g.lineTo(n.x + n.w - 12, n.cy + 3);
        g.lineTo(n.x + n.w - 6, n.cy - 4);
        g.stroke();
        g.globalAlpha = 1;
      }
    } else if (n.kind === 'verify') {
      g.font = '700 10px ' + MONO;
      g.fillStyle = P.verifyNo;
      g.fillText('12', lx, n.cy - 6);
      g.font = '700 12px ' + SANS;
      g.fillStyle = P.verifyLabel;
      g.fillText(fit(g, n.label, n.w - (lx - n.x) - 30), lx + 18, n.cy - 6);
      g.font = '500 7.5px ' + SANS;
      g.fillStyle = P.verifySub;
      g.fillText(fit(g, n.sub, n.w - (lx - n.x) - 8), lx, n.cy + 9);
    } else if (n.kind === 'synth') {
      var tall = n.h >= 78;
      g.font = '700 ' + (tall ? '13' : '11') + 'px ' + SANS;
      g.fillStyle = P.synthLabel;
      g.fillText(fit(g, n.label, n.w - (lx - n.x) - 8), lx, tall ? n.cy - 24 : n.cy - 15);
      if (tall) {
        g.font = '500 7.5px ' + MONO;
        g.fillStyle = P.synthSub;
        g.fillText('VERIFIED OUTPUT', lx, n.cy - 11);
      }
      /* 산출물 칩 — 검증을 통과한 뒤 열리는 결과물 */
      var chips = ['A4 지면', 'DOCX', 'PPTX', 'PDF'];
      var cx = lx, cy = tall ? n.cy + 2 : n.cy - 2, chh = tall ? 17 : 16;
      g.font = '600 7.5px ' + MONO;
      for (var ci = 0; ci < chips.length; ci++) {
        var tw = g.measureText(chips[ci]).width + 12;
        if (cx + tw > n.x + n.w - 8) break;
        roundRect(g, cx, cy, tw, chh, 4);
        g.fillStyle = 'rgba(201,162,74,.16)';
        g.fill();
        g.strokeStyle = 'rgba(201,162,74,.55)';
        g.lineWidth = 0.9;
        g.stroke();
        g.fillStyle = P.synthSub;
        g.fillText(chips[ci], cx + 6, cy + 12);
        cx += tw + 4;
      }
    }
  }

  function drawNode(n, now, bright) {
    var act = n.act;
    var breath = 0.5 + 0.5 * Math.sin(now * 1.05 + n.phase);
    var glow = (act * 0.9 + breath * 0.22) * bright;

    /* 후광 */
    var hs = Math.max(n.h * 2.1, 78) * (0.9 + glow * 0.45);
    ctx.globalCompositeOperation = P.comp;
    ctx.globalAlpha = clamp(glow * P.haloA, 0, 0.9);
    ctx.drawImage(spriteHalo, n.cx - hs / 2, n.cy - hs / 2, hs, hs);
    if (act > 0.5) {
      ctx.globalAlpha = clamp((act - 0.5) * P.haloA, 0, 0.4);
      var hb = n.w * 1.05;
      ctx.drawImage(spriteHalo, n.cx - hb / 2, n.cy - hb / 2, hb, hb * (n.h / n.w) * 1.6 + 10);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    /* 캡슐 스프라이트(상태 변화 시에만 재생성) */
    var key = nodeKey(n);
    if (n._key !== key || !n._spr) { n._spr = buildNodeSprite(n); n._key = key; }
    ctx.drawImage(n._spr, n.x - 5, n.y - 5, n.w + 10, n.h + 10);

    /* 완료 리플 */
    if (n.rip > 0.01) {
      var rr = Math.max(n.w, n.h) * 0.45 + (1 - n.rip) * 46;
      ctx.globalAlpha = n.rip * (n.kind === 'verify' || n.kind === 'synth' ? 0.5 : 0.35);
      ctx.strokeStyle = P.edgeHot;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(n.cx, n.cy, rr, rr * 0.62, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    /* 플래시 */
    if (n.flash > 0.01) {
      ctx.globalCompositeOperation = P.comp;
      ctx.globalAlpha = n.flash * 0.5;
      var fs = Math.max(n.h * 3.2, 110) * (0.9 + n.flash * 0.5);
      ctx.drawImage(spriteHalo, n.cx - fs / 2, n.cy - fs / 2, fs, fs);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
  }

  function paint(now, dt) {
    if (!ctx) return;
    if (dt == null) dt = 0.016;
    P = PAL[M.theme] || PAL.light;
    var bright = 1 + M.wake * 1.1;
    drawBg();
    /* 네트워크가 깨어날 때 중앙 발광 (미리 그려 둔 스프라이트를 확대 blit) */
    if (M.wake > 0.02) {
      var bs = Math.max(W, H) * 1.5;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = clamp(M.wake * 0.85, 0, 1);
      ctx.drawImage(spriteBloom, W / 2 - bs / 2, H / 2 - bs / 2, bs, bs);
      ctx.globalAlpha = 1;
    }
    drawEdges(now, bright, dt);
    for (var i = 0; i < nodes.length; i++) drawNode(nodes[i], now, bright);
  }

  /* ------------------------------------------------------------------- loop */
  function tick(ts) {
    raf = 0;
    if (!M.open || M.paused || M.reduced) return;
    var dt = lastT ? Math.min(0.05, (ts - lastT) / 1000) : 0.016;
    lastT = ts;
    var now = ts / 1000;

    M.wake *= Math.exp(-dt * 2.0);
    if (M.wake < 0.004) M.wake = 0;

    /* 유휴 상태의 상시 흐름: 보고서를 만들지 않을 때도 1.1초 안팎마다
       임의의 시냅스를 작은 신호가 지나간다(어지럽지 않게 한 번에 하나). */
    if (!M.running) {
      M.amb = (M.amb || 0) + dt;
      if (M.amb > 1.1) {
        M.amb = 0;
        var re = edges[(Math.random() * edges.length) | 0];
        if (re) re.waves.push({ t: 0, sp: 0.55 + Math.random() * 0.4, p: 0.45 + Math.random() * 0.35 });
      }
    }

    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      var k = 1 - Math.exp(-dt * (n.kind === 'src' ? 2.6 : 3.4));
      n.act += (n.target - n.act) * k;
      if (n.flash > 0) n.flash = Math.max(0, n.flash - dt * 1.9);
      if (n.rip > 0) n.rip = Math.max(0, n.rip - dt * 1.25);
    }

    paint(now, dt);

    fpsN++;
    if (!fpsT) fpsT = ts;
    if (ts - fpsT > 600) {
      fps = Math.round(fpsN * 1000 / (ts - fpsT));
      fpsN = 0; fpsT = ts;
      updateFooter();
    }
    raf = requestAnimationFrame(tick);
  }

  function start() {
    if (M.reduced) { paint(performance.now() / 1000); return; }
    if (!raf) { lastT = 0; raf = requestAnimationFrame(tick); }
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0; lastT = 0;
  }

  /* ----------------------------------------------------------------- events */
  function flash(key, v) { var n = byKey[key]; if (n) n.flash = Math.max(n.flash, v); }
  function ripple(key) { var n = byKey[key]; if (n) n.rip = 1; }

  function waveInto(key, power) {
    for (var i = 0; i < edges.length; i++) {
      var e = edges[i];
      if (e.b !== key) continue;
      e.waves.push({ t: -0.12 * ((i % 4) / 4), sp: 0.9, p: power == null ? 0.8 : power });
    }
  }
  function waveOut(key, power) {
    for (var i = 0; i < edges.length; i++) {
      var e = edges[i];
      if (e.a !== key) continue;
      e.waves.push({ t: 0, sp: 0.75, p: power == null ? 0.9 : power });
    }
  }
  function waveAll(power) {
    for (var i = 0; i < edges.length; i++) {
      edges[i].waves.push({ t: -0.2 * Math.random(), sp: 0.7, p: power == null ? 1 : power });
    }
  }

  var api = {
    /* 앱(app.js)에서 호출하는 훅 */
    agent: function (i, status) {
      M.status[i] = status;
      var key = 'a:' + i;
      if (status === 'running') { flash(key, 0.75); waveInto(key, 0.85); }
      else if (status === 'done') {
        flash(key, 1); ripple(key);
        waveOut(key, i === VERIFY ? 1 : 0.8);
        if (i === VERIFY) { M.wake = 1; waveAll(1); flash('out', 1); ripple('out'); }
      } else if (status === 'error') flash(key, 0.5);
      targetsUpdate();
    },
    step: function (i, j, done) { M.steps[i] = done ? j + 1 : j; if (done) M.steps[i] = j + 1; },
    reset: function () { M.status = AGENTS.map(function () { return 'idle'; }); M.steps = AGENTS.map(function () { return 0; }); M.report = null; targetsUpdate(); },
    runStart: function () {
      M.running = true; M.report = null; M.wake = 0.5;
      targetsUpdate();
      /* 수집 물결: 소스에서 에이전트로 한 번에 퍼진다 */
      for (var i = 0; i < edges.length; i++) {
        if (edges[i].a.indexOf('s:') === 0) edges[i].waves.push({ t: -0.25 * Math.random(), sp: 0.85, p: 0.9 });
      }
      updateFooter();
    },
    runEnd: function (report) {
      M.running = false; M.report = report || M.report;
      M.wake = 1.3; waveAll(1);
      targetsUpdate(); updateFooter();
    },
    setTheme: function () {
      M.theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      bgLayer = null;
      if (M.reduced) { if (M.open) paint(performance.now() / 1000); return; }
      if (M.open) { stop(); start(); }
    },
    open: openModal,
    close: closeModal
  };

  /* ------------------------------------------------------------------ modal */
  function openModal() {
    if (!M.built) { buildGraph(); }
    M.open = true;
    var modal = document.getElementById('neuralModal');
    if (!modal) return;
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('nnm-lock');
    syncFromApp();
    M.theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    layout();
    updateFooter();
    var btn = document.getElementById('nnmClose');
    if (btn) setTimeout(function () { btn.focus(); }, 60);
    if (M.reduced || !M.paused) start();
    if (M.reduced) paint(performance.now() / 1000);
  }

  function closeModal() {
    M.open = false;
    var modal = document.getElementById('neuralModal');
    if (modal) { modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true'); }
    document.body.classList.remove('nnm-lock');
    stop();
    var t = document.getElementById('btnNeural');
    if (t) t.focus();
  }

  function layout() {
    if (!cv) return;
    var r = bodyEl.getBoundingClientRect();
    W = Math.max(280, Math.round(r.width));
    H = Math.max(300, Math.round(r.height));
    DPR = Math.min(2, window.devicePixelRatio || 1);
    /* 픽셀 예산 1.4M px — 레티나(DPR 2)에서도 타이핑과 동시에 50fps 이상을 지키는 값.
       실측: DPR 1=58.3fps · DPR 1.57=51.5fps · DPR 2=34.7fps (헤드리스 소프트웨어 렌더, 생성 중) */
    var budget = 1.4e6;
    if (W * H * DPR * DPR > budget) DPR = Math.max(1, Math.sqrt(budget / (W * H)));
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px';
    cv.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    bgLayer = null;
    M.compact = W < 780;
    if (M.compact) layoutCompact(W, H); else layoutWide(W, H);
    for (var i = 0; i < edges.length; i++) {
      var e = edges[i];
      var a = byKey[e.a], b = byKey[e.b];
      e.g = (a && b) ? geom(a, b) : null;
    }
    if (M.reduced) paint(performance.now() / 1000);
  }

  function exportPng() {
    if (!cv) return;
    var out = document.createElement('canvas');
    out.width = cv.width; out.height = cv.height;
    var c = out.getContext('2d');
    c.fillStyle = M.theme === 'dark' ? '#070C15' : '#FFFFFF';
    c.fillRect(0, 0, out.width, out.height);
    c.drawImage(cv, 0, 0);
    var a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = 'neural-data-network.png';
    document.body.appendChild(a); a.click(); a.remove();
    if (statEl) statEl.textContent = 'PNG 저장됨 · 뉴런 ' + nodes.length + ' · 시냅스 ' + edges.length;
  }

  function init() {
    var modal = document.getElementById('neuralModal');
    if (!modal) return;
    cv = document.getElementById('neuralCanvas');
    bodyEl = document.getElementById('nnmBody');
    nowEl = document.getElementById('nnmNow');
    statEl = document.getElementById('nnmStat');
    badgeEl = document.getElementById('nnmBadge');
    pauseBtn = document.getElementById('nnmPause');
    if (!cv || !bodyEl) return;
    ctx = cv.getContext('2d', { alpha: false });
    spriteHalo = makeSprite('rgba(232,180,90,1)');
    spriteCore = makeSprite('rgba(255,240,214,1)');
    spriteBloom = makeSprite('rgba(232,180,90,0.55)');

    buildGraph();
    M.theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    targetsUpdate();

    /* 버튼: AGENT PIPELINE 헤더의 '신경망 보기' */
    var openers = ['btnNeural', 'btnNeuralTool'];
    openers.forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.addEventListener('click', function (ev) { ev.preventDefault(); openModal(); });
    });
    var closers = ['nnmClose', 'nnmClose2'];
    closers.forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.addEventListener('click', closeModal);
    });
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeModal();
    });
    var png = document.getElementById('nnmPng');
    if (png) png.addEventListener('click', exportPng);
    if (pauseBtn) pauseBtn.addEventListener('click', function () {
      M.paused = !M.paused;
      pauseBtn.setAttribute('aria-pressed', M.paused ? 'true' : 'false');
      pauseBtn.textContent = M.paused ? '다시 재생' : '일시정지';
      if (M.paused) { stop(); paint(performance.now() / 1000); } else start();
      updateFooter();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && M.open) { e.stopPropagation(); closeModal(); }
    }, true);

    var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    function applyRM() {
      M.reduced = !!(mq && mq.matches);
      if (M.open) { stop(); if (M.reduced) paint(performance.now() / 1000); else start(); }
      updateFooter();
    }
    applyRM();
    if (mq) {
      if (mq.addEventListener) mq.addEventListener('change', applyRM);
      else if (mq.addListener) mq.addListener(applyRM);
    }

    document.addEventListener('visibilitychange', function () {
      if (!M.open) return;
      if (document.hidden) stop();
      else if (!M.paused && !M.reduced) start();
    });

    var rs = null;
    if (window.ResizeObserver) {
      rs = new ResizeObserver(function () { if (M.open) layout(); });
      rs.observe(bodyEl);
    } else {
      window.addEventListener('resize', function () { if (M.open) layout(); });
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        /* 웹폰트가 늦게 붙으면 measureText 결과가 달라져 글자가 캡슐을 넘칠 수 있다 */
        fontGen++;
        nodes.forEach(function (n) { n._key = ''; });
        bgLayer = null;
        if (M.open) layout();
      });
    }
    /* 테마가 바뀌면 팔레트도 바뀐다 (app.js applyTheme 이 이 이벤트를 쏜다) */
    document.addEventListener('ers:theme', api.setTheme);
  }

  api.__info = function () {
    return { W: W, H: H, DPR: DPR, compact: !!M.compact, open: M.open,
      nodes: nodes.map(function (n) { return { k: n.key, x: n.x, y: n.y, w: n.w, h: n.h }; }) };
  };
  window.NeuralNet = api;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
