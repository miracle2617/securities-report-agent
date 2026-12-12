/* ==========================================================================
   기업분석 에이전트_박영준 · EQUITY RESEARCH STUDIO
   neural.js — 에이전트 데이터 신경망 (NEURAL DATA NETWORK, v2)

   실제 신경망처럼 그린다
     · 층: INPUT(데이터 소스) → HIDDEN 1(에이전트) → HIDDEN 2(교차검증 5항목) → OUTPUT(리포트)
     · 뉴런은 카드가 아니라 원형 점. 층 사이는 밀집 연결(dense) — 모든 뉴런이 모든 뉴런과 선으로 이어진다.
     · 옅은 선 = 가중치가 거의 없는 연결(그 경로로 실제 데이터가 오가지 않음)
       밝고 굵은 선 = 실제로 데이터가 지나간 경로. 굵기·발광·펄스 밀도는 소스 등급 × 산출 데이터 양.
     · 활성 뉴런은 밝아지고 커지며 빛이 번진다. 신호는 층을 차례로 건너가며 물결처럼 전파된다.
     · 교차검증에서 어긋난 항목은 빨간 경고 펄스. 경고가 0건일 때만 네트워크가 금색으로 안정된다.
       (화면에만 '검증 실패'로 표시하고 보고서 본문은 건드리지 않는다 — verifyReport 결과 그대로)

   지어내지 않는다
     · 에이전트 이름·번호·단계는 SRS.AGENTS(agents-data.js)에서 그대로 읽는다.
     · 소스는 각주('자료: …'), 인텔리전스 카드의 source, README 실데이터 원칙, app.js 의
       SEC 스냅샷·수집 기록·verifyReport 에 실제로 등장하는 것만 쓴다.
     · 상세 패널의 값은 전부 지금 화면의 state(리포트 표·SEC 스냅샷·수집 기록·verifyReport)에서 읽는다.
       값이 없으면 '미확인'으로 쓴다.

   조작
     · 휠 확대/축소 · 드래그 패닝 · 더블클릭 초기화 · 뉴런 클릭 상세 · 호버 툴팁
     · 검색(/) · 타임라인 스크럽(생성 과정 되감기) · PNG · 녹화 · 에이전트 카드와 양방향 하이라이트
   ========================================================================== */
(function () {
  'use strict';

  var SRS = window.SRS;
  if (!SRS || !SRS.AGENTS) return;

  var AGENTS = SRS.AGENTS;
  var VERIFY = 11;
  for (var vi = 0; vi < AGENTS.length; vi++) { if (AGENTS[vi].id === 'verify') VERIFY = vi; }

  /* ------------------------------------------------------------- 소스 뉴런
     grade = 출처 등급(시냅스 강도에 반영) · targets = 이 소스를 읽는 에이전트 index
     근거: agents-data.js 각주·인텔 카드 source, README 3. 실데이터 원칙, app.js verifyReport */
  var SOURCES = [
    /* 모든 에이전트는 프롬프트에서 기업·티커·시장·통화·의도를 파싱해 시작한다 (SRS.parsePrompt) */
    { id: 'prompt', name: '프롬프트 · 티커', short: '프롬프트', grade: 0.90, kind: 'input',
      targets: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, VERIFY] },
    /* SEC EDGAR companyfacts 10-K/10-Q — applySnapshot 이 손익표·차트, ROE·부채비율, PER·PBR 을 교체 */
    { id: 'sec', name: 'SEC EDGAR 10-K · 10-Q', short: 'SEC', grade: 1.00, kind: 'filing',
      targets: [1, 5, 6, 7, 9] },
    /* 국내 재무·시세 — 각주 '네이버금융 집계(FnGuide) · DART 미대조' (scripts/collect_kr.py) */
    { id: 'naver', name: '네이버금융 집계', short: '네이버', grade: 0.75, kind: 'estimate',
      targets: [1, 5, 6, 7, 8] },
    /* DART 공시 — 오픈API 인증키가 없어 원문 미연결(README 3). 인텔 카드의 'DART 분기보고서' 인용만 남는다 */
    { id: 'dart', name: 'DART 공시 (원문 미연결)', short: 'DART', grade: 0.35, kind: 'blocked',
      blocked: 'DART 오픈API 인증키가 없어 공시 원문을 열지 못했습니다(미확인). 표·차트의 국내 수치는 네이버금융 집계와 내장 추정입니다.',
      targets: [1, 2, 5, 6, 9, 10] },
    /* 회사 IR·실적발표 — 각주 '사업보고서·회사 IR', 인텔 카드의 실적발표 콜·자료 */
    { id: 'ir', name: '회사 IR · 실적발표', short: 'IR', grade: 0.75, kind: 'filing',
      targets: [1, 3, 4, 9] },
    /* 한국거래소 — 시가총액·주가·PER 각주 '자료: 한국거래소', flowTable '시세·집계' */
    { id: 'krx', name: '한국거래소 (시세)', short: '거래소', grade: 0.85, kind: 'filing',
      targets: [7, 8, 10] },
    /* 컨센서스·시나리오 — consensus 표. 프리셋은 증권사 컨센서스, 일반 종목은 내장 시나리오(각주 그대로 표시) */
    { id: 'cons', name: '컨센서스 · 시나리오', short: '컨센서스', grade: 0.60, kind: 'estimate',
      targets: [7, 8] },
    /* 외신·뉴스 — 인텔 카드 'Reuters · Bloomberg · 연합인포맥스' */
    { id: 'news', name: '외신 · 뉴스', short: '외신', grade: 0.65, kind: 'news',
      targets: [0, 2, 8, 9] },
    /* 컨퍼런스 콜 — 인텔 카드 '3분기 실적발표 콜' */
    { id: 'call', name: '컨퍼런스 콜', short: '콜', grade: 0.60, kind: 'news',
      targets: [9] },
    /* 업계 통계·공공 데이터 — 각주 '한국인터넷진흥원', '한국농수산식품유통공사·업계 추정', '업종 평균' */
    { id: 'stat', name: '업계 통계 · 공공 데이터', short: '통계', grade: 0.55, kind: 'estimate',
      targets: [0, 8] },
    /* 유통 채널 공시 가격 — 제품 표 각주 '회사·유통 채널 공시 가격', 가격 차트 '채널 공시 가격' */
    { id: 'price', name: '유통 채널 공시 가격', short: '가격', grade: 0.80, kind: 'filing',
      targets: [3, 4] },
    /* REFERENCE 업로드 — applyMaterial 이 인텔 카드·[자료] 인용에 반영, 검증은 배지 혼입을 검사 */
    { id: 'ref', name: '참고 자료 (REFERENCE)', short: '참고', grade: 0.90, kind: 'input',
      targets: [9, VERIFY] }
  ];

  /* 교차검증 5항목 — app.js verifyReport 의 검사 이름 그대로 */
  var CHECKS = [
    { name: '표 헤더/본문 칸수', key: 'cols' },
    { name: '빈 값·null 검사', key: 'empty' },
    { name: '말줄임 문장', key: 'trunc' },
    { name: '단위 혼입', key: 'unit' },
    { name: '비중 변화 합계', key: 'sum' }
  ];

  /* 표 key → 그 표를 만든 에이전트 (verifyReport 가 검사하는 표 목록과 같은 순서) */
  var TABLE_OWNER = {
    marketTable: 0, segmentTrend: 1, regionTable: 1, keyTable: 5, quarterTable: 5, costTable: 5,
    balanceTable: 6, returnTable: 6, consensus: 7, valuation: 7, productTable: 3, brandTable: 4,
    peerTable: 8, growthTable: 8, riskMatrix: 8, matrix: 8, priceMap: 4
  };

  /* ------------------------------------------ 팔레트 (라이트 = 종이 위 도해) */
  var PAL = {
    light: {
      bg1: '#FBFCFE', bg2: '#E9EFF7', cap: 'rgba(15,23,42,.34)', capNo: 'rgba(176,124,36,.95)',
      dense: 'rgba(15,23,42,.055)', realWeak: 'rgba(37,99,235,.16)', realMid: 'rgba(30,64,175,.26)',
      realStrong: 'rgba(176,124,36,.55)', hot: 'rgba(176,124,36,.85)',
      particle: '#B07C24', particleCore: '#8A5E12', halo: 'rgba(192,138,46,1)',
      node: '#FFFFFF', nodeEdge: 'rgba(15,23,42,.34)', nodeHot: '#B07C24',
      label: '#0F172A', sub: '#6B7789', dim: 'rgba(15,23,42,.35)',
      done: '#C08A2E', run: '#D97706', idle: 'rgba(15,23,42,.28)',
      err: '#C0362C', errGlow: 'rgba(192,54,44,1)',
      outFill: '#0F172A', outText: '#FFFFFF', outSub: '#C9A24A',
      comp: 'source-over', glowA: 0.30
    },
    dark: {
      bg1: '#080E19', bg2: '#04070D', cap: 'rgba(160,185,215,.42)', capNo: 'rgba(232,180,90,.9)',
      dense: 'rgba(150,180,220,.075)', realWeak: 'rgba(120,160,220,.20)', realMid: 'rgba(150,190,240,.34)',
      realStrong: 'rgba(232,180,90,.85)', hot: 'rgba(255,214,150,.95)',
      particle: '#F0BE6E', particleCore: '#FFF4DE', halo: 'rgba(232,180,90,1)',
      node: 'rgba(13,22,37,.96)', nodeEdge: 'rgba(150,180,220,.42)', nodeHot: 'rgba(240,190,110,.95)',
      label: '#E9F0FA', sub: '#8EA2BA', dim: 'rgba(160,185,215,.35)',
      done: '#E8B45A', run: '#FFD79A', idle: 'rgba(150,180,220,.42)',
      err: '#FF6B5E', errGlow: 'rgba(226,85,79,1)',
      outFill: 'rgba(24,38,60,.95)', outText: '#FFF6E6', outSub: '#D9B273',
      comp: 'lighter', glowA: 0.52
    }
  };

  var NND = { bg: 1, edges: 1, halo: 1, node: 1, parts: 1, text: 1 };
  var M = {
    built: false, open: false, paused: false, reduced: false,
    running: false, report: null, status: [], steps: [], verify: null,
    theme: 'light', wake: 0, amb: 0, compact: false,
    sel: null, hover: null, hoverCard: -1, search: '',
    view: { k: 1, x: 0, y: 0 }, hist: [], replay: null, startedAt: 0,
    rec: null, recChunks: [], dpr: 1, adaptive: 2
  };

  var cv = null, ctx = null, bodyEl = null, nowEl = null, statEl = null, badgeEl = null;
  var tipEl = null, detailEl = null, searchEl = null, scrubEl = null, scrubTEl = null, zoomValEl = null, liveBtn = null;
  var W = 0, H = 0, DPR = 1, P = PAL.light;
  var raf = 0, lastT = 0, fpsT = 0, fpsN = 0, fpsAcc = 0, fps = 0, slow = 0;
  var nodes = [], byKey = {}, edges = [], densePaths = [], realPaths = [], realEdges = [];
  var spriteHalo = null, spriteBloom = null, spriteWhite = null, spriteRed = null, spriteAmber = null, bgLayer = null;
  var fontGen = 0, MONO, SANS;
  var meshCv = null, meshKey = '', meshTimer = 0;

  MONO = "'JetBrains Mono','SF Mono',ui-monospace,Menlo,Consolas,monospace";
  SANS = "Pretendard,'Noto Sans KR',-apple-system,'Apple SD Gothic Neo',sans-serif";

  /* ------------------------------------------------------------------ utils */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function state() { return (window.__ERS && window.__ERS.state) || {}; }
  function report() { var s = state(); return s.report || null; }
  function won(n) { return (n === null || n === undefined || n === '' || isNaN(n)) ? null : Number(n).toLocaleString('ko-KR'); }
  function pct(n) { return (n === null || n === undefined || isNaN(n)) ? null : (Math.round(n * 10) / 10) + '%'; }

  /* --------------------------------------------------------------- sprites */
  function makeSprite(color) {
    var s = document.createElement('canvas');
    s.width = s.height = 96;
    var c = s.getContext('2d');
    var g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, color);
    g.addColorStop(0.34, color.replace(/[\d.]+\)$/, '0.44)'));
    g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
    c.fillStyle = g;
    c.beginPath(); c.arc(48, 48, 48, 0, Math.PI * 2); c.fill();
    return s;
  }

  /* ------------------------------------------------------------ 그래프 구성 */
  function shortAgent(name) {
    return String(name || '').replace(/\s*분석가$/, '').replace(/\s*에이전트$/, '').replace(/\s*&\s*수석 에디터$/, '');
  }

  function buildGraph() {
    nodes = []; edges = []; byKey = {};
    var i, j;
    for (i = 0; i < SOURCES.length; i++) {
      var s = SOURCES[i];
      add({ key: 's:' + s.id, layer: 0, idx: i, kind: 'src', label: s.name, short: s.short,
        src: s, r: 11, act: 0.08, target: 0.08, flash: 0, rip: 0, phase: i * 0.7 });
    }
    for (i = 0; i < AGENTS.length; i++) {
      if (i === VERIFY) continue;
      add({ key: 'a:' + i, layer: 1, idx: i, kind: 'agent', label: AGENTS[i].name, short: AGENTS[i].no,
        no: AGENTS[i].no, en: AGENTS[i].en, r: 12, act: 0.08, target: 0.08, flash: 0, rip: 0, phase: 1.1 + i * 0.5 });
    }
    for (i = 0; i < CHECKS.length; i++) {
      add({ key: 'c:' + i, layer: 2, idx: i, kind: 'check', label: CHECKS[i].name, short: String(i + 1),
        r: 10, act: 0.08, target: 0.08, flash: 0, rip: 0, phase: 2.0 + i * 0.6 });
    }
    add({ key: 'out', layer: 3, idx: -1, kind: 'out', label: '리포트 종합', short: 'OUT',
      r: 26, act: 0.08, target: 0.08, flash: 0, rip: 0, phase: 2.9 });

    /* 밀집 연결: 모든 층 사이 모든 쌍 */
    for (i = 0; i < nodes.length; i++) {
      for (j = 0; j < nodes.length; j++) {
        if (nodes[j].layer !== nodes[i].layer + 1) continue;
        edges.push(makeEdge(nodes[i], nodes[j], i, j));
      }
    }
    /* 실제 데이터 경로 표시 + 강도 */
    edges.forEach(function (e) {
      if (e.a.kind === 'src') {
        e.real = e.a.src.targets.indexOf(e.b.idx) >= 0;
        e.grade = e.a.src.grade;
      } else if (e.a.kind === 'agent' && e.b.kind === 'check') {
        e.real = true;               /* 검증은 앞 단계의 모든 표를 검사한다 */
        e.grade = 0.55;
      } else if (e.a.kind === 'check' && e.b.kind === 'out') {
        e.real = true; e.grade = 0.85;
      }
      e.parts = [];
      for (var k = 0; k < 4; k++) e.parts.push({ t: Math.random(), sp: 0.7 + Math.random() * 0.6 });
    });
    M.built = true;
    recomputeWeights();
  }

  function add(n) { nodes.push(n); byKey[n.key] = n; }
  function makeEdge(a, b, ai, bi) {
    return { a: a, b: b, ai: ai, bi: bi, real: false, w: 0.04, act: 0.06, waves: [], parts: [], g: null };
  }

  /* 소스 등급 × 그 에이전트가 실제로 낸 값의 양 */
  function recomputeWeights(invalidate) {
    var r = report();
    var factCount = {};
    nodes.forEach(function (n) { if (n.kind === 'agent') factCount[n.idx] = factsFor(n.idx).length; });
    edges.forEach(function (e) {
      if (!e.real) { e.w = 0.04; return; }
      if (e.a.kind === 'src') {
        var n = factCount[e.b.idx] || 0;
        e.w = clamp(e.grade * (0.62 + 0.10 * Math.min(4, n)), 0.22, 1);
      } else if (e.a.kind === 'agent') {
        var own = factCount[e.a.idx] || 0;
        e.w = clamp(0.34 + 0.06 * Math.min(4, own), 0.3, 0.7);
      } else {
        e.w = 0.7;
      }
    });
    /* 뉴런의 교차검증 경로 수(등급 0.7 이상 소스가 2개 이상이면 2경로 통과) */
    nodes.forEach(function (n) {
      n.paths = 0; n.pathNames = [];
      if (n.kind !== 'agent') return;
      SOURCES.forEach(function (s) {
        if (s.grade >= 0.7 && s.targets.indexOf(n.idx) >= 0) { n.paths++; n.pathNames.push(s.short); }
      });
    });
    if (invalidate !== false) {
      buildPaths();
      M.weightRev = (M.weightRev || 0) + 1;
    }
  }

  /* -------------------------------------------------------------- 층 배치 */
  function layout() {
    if (!cv) return;
    var r = bodyEl.getBoundingClientRect();
    var panelW = (detailEl && !detailEl.hidden && r.width > 900) ? 360 : 0;
    W = Math.max(280, Math.round(r.width) - panelW);
    H = Math.max(300, Math.round(r.height));
    var devDpr = Math.min(2, window.devicePixelRatio || 1);
    if (window.__NN_FORCE_DPR) M.adaptive = window.__NN_FORCE_DPR;
    DPR = Math.min(devDpr, M.adaptive);
    cv.width = Math.max(1, Math.round(W * DPR));
    cv.height = Math.max(1, Math.round(H * DPR));
    cv.style.width = W + 'px';
    cv.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    bgLayer = null; meshCv = null;
    M.compact = W < 860;
    M.dpr = DPR;
    if (M.compact) layoutCompact(W, H); else layoutWide(W, H);
    edges.forEach(function (e) { e.g = geom(e.a, e.b); e.waves.length = 0; });
    buildPaths();
    if (M.reduced) paint(performance.now() / 1000, 0.016);
  }

  function columnX(w, i, n) {
    var pad = M.compact ? 34 : 96;
    var span = w - pad * 2;
    return pad + span * (i / (n - 1));
  }

  function layoutWide(w, h) {
    var top = M.compact ? 44 : 62, bottom = h - (M.compact ? 34 : 46);
    var cols = [0, 1, 2, 3];
    var xs = [columnX(w, 0, 4), columnX(w, 1, 4), columnX(w, 2, 4), columnX(w, 3, 4)];
    var byLayer = [[], [], [], []];
    nodes.forEach(function (n) { byLayer[n.layer].push(n); });
    byLayer.forEach(function (list, li) {
      var n = list.length, span = bottom - top;
      var x = xs[li];
      /* 노드가 적은 층은 세로로 덜 벌려 깔때기 모양을 만든다 */
      var f = n <= 1 ? 0 : clamp((n - 1) / 10, 0.42, 1);
      var half = span * f / 2, mid = top + span / 2;
      list.forEach(function (node, k) {
        var y = n === 1 ? mid : mid - half + (2 * half) * (k / (n - 1));
        node.x = x; node.y = y; node.cx = x; node.cy = y;
      });
    });
    M.caps = [
      { x: xs[0], y: 30, no: '01', text: 'INPUT · 데이터 소스 ' + byLayer[0].length },
      { x: xs[1], y: 30, no: '02', text: 'HIDDEN 1 · 에이전트 ' + byLayer[1].length },
      { x: xs[2], y: 30, no: '03', text: 'HIDDEN 2 · 교차검증 ' + byLayer[2].length },
      { x: xs[3], y: 30, no: '04', text: 'OUTPUT · 리포트' }
    ];
  }

  function layoutCompact(w, h) {
    var top = 46, bottom = h - 40;
    var xs = [columnX(w, 0, 4), columnX(w, 1, 4) + 8, columnX(w, 2, 4) - 4, columnX(w, 3, 4) - 12];
    var byLayer = [[], [], [], []];
    nodes.forEach(function (n) { byLayer[n.layer].push(n); });
    byLayer.forEach(function (list, li) {
      var n = list.length, span = bottom - top;
      var f = n <= 1 ? 0 : clamp((n - 1) / 10, 0.42, 1);
      var half = span * f / 2, mid = top + span / 2;
      list.forEach(function (node, k) {
        var y = n === 1 ? mid : mid - half + (2 * half) * (k / (n - 1));
        node.x = xs[li]; node.y = y; node.cx = xs[li]; node.cy = y;
        node.r = li === 3 ? 14 : (li === 2 ? 6.5 : 7);
      });
    });
    M.caps = [
      { x: xs[0], y: 22, no: '01', text: 'IN' },
      { x: xs[1], y: 22, no: '02', text: 'H1' },
      { x: xs[2], y: 22, no: '03', text: 'H2' },
      { x: xs[3], y: 22, no: '04', text: 'OUT' }
    ];
  }

  /* 뉴런 원에서 원으로 — 살짝 휘는 곡선 */
  function geom(a, b) {
    var dx = b.x - a.x, dy = b.y - a.y;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var ux = dx / len, uy = dy / len;
    var x0 = a.x + ux * a.r, y0 = a.y + uy * a.r;
    var x3 = b.x - ux * b.r, y3 = b.y - uy * b.r;
    var bow = (dy === 0 ? 0 : (dy > 0 ? 1 : -1)) * Math.min(38, len * 0.10);
    var mx = (x0 + x3) / 2, my = (y0 + y3) / 2;
    /* 곡선 제어점: 수직 성분에 수직 방향으로 살짝 밀어 준다 */
    var cx = mx - uy * bow, cy = my + ux * bow;
    return { x0: x0, y0: y0, cx: cx, cy: cy, x3: x3, y3: y3 };
  }

  function bez(g, t) {
    var u = 1 - t;
    return {
      x: u * u * g.x0 + 2 * u * t * g.cx + t * t * g.x3,
      y: u * u * g.y0 + 2 * u * t * g.cy + t * t * g.y3
    };
  }

  function buildPaths() {
    densePaths = []; realPaths = [];
    var groups = {};
    edges.forEach(function (e) {
      if (!e.g) return;
      var key;
      if (!e.real) key = 'd' + e.a.layer;
      else key = (e.w >= 0.72 ? 's' : e.w >= 0.45 ? 'm' : 'w') + e.a.layer;
      (groups[key] = groups[key] || new Path2D()).moveTo(e.g.x0, e.g.y0);
      groups[key].quadraticCurveTo(e.g.cx, e.g.cy, e.g.x3, e.g.y3);
    });
    M.pathGroups = groups;
  }

  /* ------------------------------------------------------------------ 상태 */
  function statusArr() {
    if (M.replay && M.hist[M.replay]) return M.hist[M.replay].status || [];
    return M.status || [];
  }
  function stepsArr() {
    if (M.replay && M.hist[M.replay]) return M.hist[M.replay].steps || [];
    return M.steps || [];
  }
  function verifyObj() {
    if (M.replay && M.hist[M.replay]) return M.hist[M.replay].verify || null;
    var s = state();
    return s.verify || (report() && report().verify) || M.verify || null;
  }

  /* 리포트의 표를 같은 규칙으로 검사해 어느 에이전트의 표가 어긋났는지 찾는다 */
  function mismatchByAgent() {
    var r = report(), out = {};
    if (!r) return out;
    Object.keys(TABLE_OWNER).forEach(function (k) {
      var t = r[k];
      if (!t || !t.columns || !t.rows) return;
      var cols = t.columns.length, bad = 0;
      t.rows.forEach(function (row) {
        if (!Array.isArray(row)) return;   /* verifyReport 와 동일: 객체 행은 대상이 아니다 */
        if (row.length !== cols) bad++;
        row.forEach(function (cell, ci) {
          var s = String(cell === null || cell === undefined ? '' : cell).trim();
          if (s === '' || s === 'null' || s === 'undefined' || s === 'NaN') bad++;
          if (/…$|\.\.\.$/.test(s)) bad++;
          if (ci > 0 && /\$/.test(s) && /억원|조원/.test(String(row[1] || ''))) bad++;
        });
      });
      if (bad) out[TABLE_OWNER[k]] = (out[TABLE_OWNER[k]] || 0) + bad;
    });
    return out;
  }

  var mmCache = null, mmAt = 0, mmRev = -1;
  function mismatchState() {
    var now = Date.now();
    if (mmCache && mmRev === M.mmRev && now - mmAt < 800) return mmCache;
    var v = verifyObj();
    var bad = {};
    if (v && v.checks) v.checks.forEach(function (c) { if (!c.ok) bad[c.name] = true; });
    var byAgent = mismatchByAgent();
    var warn = (v && v.warn) || 0;
    mmCache = { warn: warn, badChecks: bad, byAgent: byAgent, any: warn > 0 || Object.keys(byAgent).length > 0 };
    mmAt = now; mmRev = M.rev || 0;
    return mmCache;
  }
  function bumpRev() { M.rev = (M.rev || 0) + 1; }

  function targetsUpdate() {
    var st = statusArr();
    var mm = mismatchState();
    nodes.forEach(function (n) {
      if (n.kind === 'agent') {
        var s = st[n.idx] || 'idle';
        n.live = s === 'running';
        n.target = s === 'running' ? 1 : s === 'done' ? 0.62 : s === 'error' ? 0.5 : 0.07;
        n.error = !!(mm.byAgent[n.idx]);
      } else if (n.kind === 'check') {
        var c = verifyObj() && verifyObj().checks && verifyObj().checks[n.idx];
        var run = (st[VERIFY] || 'idle');
        n.target = c ? (c.ok ? 0.72 : 0.95) : (run === 'running' ? 0.5 : 0.07);
        n.error = !!(c && !c.ok);
      } else if (n.kind === 'src') {
        var tg = n.src.targets, sum = 0;
        for (var i = 0; i < tg.length; i++) {
          var t = st[tg[i]] || 'idle';
          sum += t === 'running' ? 1 : t === 'done' ? 0.62 : 0.05;
        }
        var mean = sum / Math.max(1, tg.length);
        n.target = M.running ? clamp(0.14 + 0.86 * mean * 1.3, 0.14, 1) : (M.report ? 0.42 : 0.1);
        n.blocked = n.src.kind === 'blocked';
      } else if (n.kind === 'out') {
        var vv = st[VERIFY] || 'idle';
        n.target = M.running ? (vv === 'done' ? 1 : 0.28) : (M.report ? (mm.any ? 0.5 : 0.95) : 0.1);
        n.error = !!(M.report && mm.any);
      }
    });
  }

  function syncFromApp() {
    var app = state();
    M.status = (app.agentStatus || []).slice();
    M.steps = (app.agentStep || []).slice();
    M.running = !!app.running;
    M.report = app.report || null;
    M.verify = app.verify || (M.report && M.report.verify) || null;
    bumpRev();
    recomputeWeights(true);
    targetsUpdate();
  }

  /* ------------------------------------------------------------- 상세 데이터
     전부 지금 화면의 state 에서 읽는다. 없으면 null(미확인). */
  function tblFacts(t, maxRows, labelCol) {
    var out = [];
    if (!t || !t.rows) return out;
    var rows = t.rows.slice(0, maxRows || 3);
    rows.forEach(function (row) {
      if (!Array.isArray(row)) return;
      var label = row[labelCol || 0];
      var vals = row.slice((labelCol || 0) + 1).filter(function (v) { return v !== '' && v !== null && v !== undefined; });
      if (!label || !vals.length) return;
      out.push({ k: String(label), v: vals.slice(0, 2).join(' → ') + (vals.length > 2 ? ' …' : '') });
    });
    out.note = t.note || '';
    return out;
  }

  function intelItems(types) {
    var r = report();
    if (!r || !r.intel || !r.intel.items) return [];
    return r.intel.items.filter(function (it) {
      return !types || types.indexOf(it.type) >= 0;
    });
  }

  function factsFor(i) {
    var r = report(), out = [];
    if (!r) return out;
    var c = r.company || {};
    switch (i) {
      case 0:
        if (r.marketTable && r.marketTable.rows && r.marketTable.rows[0]) {
          var m0 = r.marketTable.rows[0];
          out.push({ k: m0[0], v: m0.slice(1, 4).join(' · ') });
        }
        if (r.marketTable && r.marketTable.rows && r.marketTable.rows[1]) {
          var m1 = r.marketTable.rows[1];
          out.push({ k: m1[0], v: m1.slice(1, 4).join(' · ') });
        }
        break;
      case 1:
        if (r.segments && r.segments.labels) {
          var tot = (r.segments.values || []).reduce(function (a, b) { return a + (Number(b) || 0); }, 0) || 1;
          r.segments.labels.slice(0, 3).forEach(function (l, k) {
            out.push({ k: '부문 ' + l, v: Math.round((Number(r.segments.values[k]) || 0) / tot * 100) + '%' });
          });
        }
        if (r.regionTable) out.push.apply(out, tblFacts(r.regionTable, 2));
        break;
      case 2:
        if (r.chain && r.chain.steps) r.chain.steps.forEach(function (s) {
          out.push({ k: s.title, v: (s.foot || []).join(' · ') });
        });
        break;
      case 3:
        if (r.productTable) out.push.apply(out, tblFacts(r.productTable, 3));
        break;
      case 4:
        if (r.priceMap && r.priceMap.labels) {
          r.priceMap.labels.slice(0, 4).forEach(function (l, k) {
            out.push({ k: l, v: '정가 ' + (r.priceMap.rivals[k] || '—') + ' · 실판매가 ' + (r.priceMap.ours[k] || '—') });
          });
        }
        if (r.brandTable) out.push.apply(out, tblFacts(r.brandTable, 2));
        break;
      case 5:
        if (r.keyTable && r.keyTable.rows) {
          r.keyTable.rows.slice(0, 3).forEach(function (row) {
            var v = row.values || [];
            out.push({ k: row.label, v: String(v[v.length - 2]) + ' → ' + String(v[v.length - 1]) });
          });
        }
        if (r.costTable) out.push.apply(out, tblFacts(r.costTable, 2));
        break;
      case 6:
        if (r.balanceTable) out.push.apply(out, tblFacts(r.balanceTable, 3));
        if (r.kpiStrip) r.kpiStrip.slice(0, 3).forEach(function (k) { out.push({ k: k.label, v: k.value }); });
        break;
      case 7:
        if (r.valuation) out.push.apply(out, tblFacts(r.valuation, 3));
        if (c.per) out.push({ k: 'PER / PBR', v: c.per + '배 / ' + c.pbr + '배' });
        break;
      case 8:
        if (r.peerTable && r.peerTable.rows) {
          out.push({ k: '비교 피어', v: r.peerTable.rows.length + '곳 · ' + r.peerTable.rows.slice(0, 3).map(function (x) { return x[0]; }).join(', ') });
        }
        if (r.riskMatrix && r.riskMatrix.rows) out.push({ k: '리스크 매트릭스', v: r.riskMatrix.rows.length + '항목' });
        break;
      case 9:
        var intel = (r.intel && r.intel.items) || [];
        out.push({ k: '인텔리전스', v: intel.length + '건 (공시·뉴스·외신·콜)' });
        intel.slice(0, 2).forEach(function (it) { out.push({ k: it.source || it.type, v: it.title }); });
        break;
      case 10:
        if (r.flowTable) out.push.apply(out, tblFacts(r.flowTable, 4));
        break;
      case VERIFY:
        var v = verifyObj();
        if (v) out.push({ k: '검사', v: v.pass + '통과 / ' + v.warn + '경고 · 표 ' + (v.tables || 0) + '개' });
        break;
    }
    return out;
  }

  function docListFor(srcId) {
    var app = state(), r = report(), out = [];
    var tic = String((r && r.company && (r.company.ticker || r.company.code)) || '').toUpperCase();
    if (srcId === 'sec') {
      var sec = app.sec && app.sec.companies && app.sec.companies[tic];
      if (sec && sec.filings) {
        Object.keys(sec.filings).slice(-3).forEach(function (form) {
          var f = sec.filings[form];
          out.push({ url: f.url || ('https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=' + (sec.cik || tic)),
            title: form + (f.filed ? ' · 접수 ' + f.filed : ''), tag: 'SEC EDGAR' });
        });
      }
      var sess = ((app.research && app.research.sessions) || []).filter(function (x) {
        return String(x.ticker || '').toUpperCase() === tic;
      });
      sess.forEach(function (s2) {
        (s2.actions || []).filter(function (a) { return a.url && /sec\.gov/.test(a.url) && a.type === 'goto'; })
          .slice(0, 2).forEach(function (a) {
            out.push({ url: a.url, title: a.title || a.url, tag: '방문 기록' });
          });
      });
    }
    if (srcId === 'news' || srcId === 'call') {
      intelItems(srcId === 'call' ? ['컨퍼런스콜'] : ['뉴스', '외신']).slice(0, 4).forEach(function (it) {
        out.push({ url: '', title: (it.source || '') + ' · ' + it.title, tag: it.date || it.type });
      });
    }
    if (srcId === 'dart') {
      intelItems(['공시']).slice(0, 3).forEach(function (it) {
        out.push({ url: '', title: (it.source || '공시') + ' · ' + it.title, tag: '인용(원문 미연결)' });
      });
    }
    if (srcId === 'ir') {
      intelItems(['공시', '컨퍼런스콜']).slice(0, 3).forEach(function (it) {
        out.push({ url: '', title: (it.source || '') + ' · ' + it.title, tag: '실적발표' });
      });
    }
    return out;
  }

  function sourceFacts(srcId) {
    var r = report(), app = state(), out = [];
    if (!r) return out;
    var c = r.company || {};
    if (srcId === 'prompt') {
      out.push({ k: '기업', v: c.name + ' (' + (c.ticker || c.code) + ')' });
      out.push({ k: '시장 · 통화', v: (c.market || '—') + ' · ' + (c.currency || '—') });
      out.push({ k: '의도', v: r.intentLabel || r.intent || '—' });
    } else if (srcId === 'sec') {
      var sec = app.sec && app.sec.companies && app.sec.companies[String(c.ticker || c.code).toUpperCase()];
      if (sec && sec.periodEnd) {
        var n = sec.periodEnd.length - 1;
        out.push({ k: '매출 (FY' + sec.periodEnd[n] + ')', v: won(sec.revenue && sec.revenue[n]) + ' $M' });
        out.push({ k: '영업이익', v: won(sec.operatingIncome && sec.operatingIncome[n]) + ' $M' });
        out.push({ k: '당기순이익', v: won(sec.netIncome && sec.netIncome[n]) + ' $M' });
      } else {
        out.push({ k: '스냅샷', v: '이 종목의 SEC 재무 없음 (미국 종목이 아니거나 스냅샷 미수록)' });
      }
    } else if (srcId === 'naver') {
      if (r.keyTable && r.keyTable.rows && r.keyTable.rows[0]) {
        var row = r.keyTable.rows[0], vals = row.values || [];
        out.push({ k: row.label, v: String(vals[vals.length - 2] || '—') + ' → ' + String(vals[vals.length - 1] || '—') });
      }
      out.push({ k: '집계 기준', v: '네이버금융 집계(FnGuide) · DART 미대조' });
    } else if (srcId === 'dart') {
      out.push({ k: '상태', v: '차단 · 오픈API 인증키 미설정' });
      out.push({ k: '영향', v: '국내 재무는 네이버금융 집계와 내장 추정으로 대체' });
    } else if (srcId === 'krx') {
      out.push({ k: '주가', v: c.currency === 'USD' ? '$' + c.price : won(c.price) + '원' });
      out.push({ k: '시가총액', v: c.marketCap || '—' });
      out.push({ k: 'PER / PBR', v: (c.per || '—') + '배 / ' + (c.pbr || '—') + '배' });
    } else if (srcId === 'cons') {
      if (r.consensus) r.consensus.rows.slice(0, 3).forEach(function (x) {
        out.push({ k: x[0] + ' 시나리오', v: '목표주가 ' + x[2] });
      });
    } else if (srcId === 'ir') {
      if (r.brandTable && r.brandTable.rows && r.brandTable.rows[0]) {
        out.push({ k: '브랜드', v: r.brandTable.rows[0][0] + ' · ' + r.brandTable.rows[0][2] });
      }
      if (r.regionTable && r.regionTable.rows && r.regionTable.rows[0]) {
        out.push({ k: '지역', v: r.regionTable.rows[0][0] + ' ' + r.regionTable.rows[0][1] });
      }
    } else if (srcId === 'news' || srcId === 'call') {
      intelItems(srcId === 'call' ? ['컨퍼런스콜'] : ['뉴스', '외신']).slice(0, 3).forEach(function (it) {
        out.push({ k: it.type + ' · ' + (it.source || ''), v: it.title });
      });
    } else if (srcId === 'stat') {
      if (r.marketTable) out.push({ k: '시장 규모 표', v: (r.marketTable.note || '').slice(0, 90) });
      if (r.peerTable) out.push({ k: '피어 기준', v: (r.peerTable.note || '').slice(0, 90) });
    } else if (srcId === 'price') {
      if (r.priceMap) out.push({ k: '가격 차트', v: (r.priceMap.source || '').slice(0, 90) });
      if (r.productTable && r.productTable.rows && r.productTable.rows[0]) {
        out.push({ k: '예', v: r.productTable.rows[0][1] + ' · 정가 ' + r.productTable.rows[0][2] + ' · 실판매가 ' + r.productTable.rows[0][3] });
      }
    } else if (srcId === 'ref') {
      var mat = r.material;
      if (mat) {
        out.push({ k: '읽은 자료', v: (mat.files || 0) + '건 · ' + won(mat.chars) + '자 · 인용 ' + (mat.quotes || 0) + '문장' });
      } else {
        out.push({ k: '상태', v: '이번 리포트에 첨부 자료 없음' });
      }
      if (r.sourceNotice && r.sourceNotice.text) out.push({ k: '반영', v: r.sourceNotice.text });
    }
    return out;
  }

  function srcNote(srcId) {
    var r = report();
    if (!r) return '';
    var notes = [];
    function push(t) { if (t && notes.indexOf(t) < 0) notes.push(t); }
    if (srcId === 'dart') push(SOURCES.filter(function (s) { return s.id === 'dart'; })[0].blocked);
    ['marketTable', 'segmentTrend', 'keyTable', 'costTable', 'balanceTable', 'returnTable', 'consensus',
      'productTable', 'brandTable', 'peerTable', 'growthTable', 'riskMatrix', 'regionTable', 'flowTable'].forEach(function (k) {
      var t = r[k];
      if (!t || !t.note) return;
      var n = t.note;
      var hit = (srcId === 'naver' && /네이버금융/.test(n)) || (srcId === 'sec' && /SEC/.test(n)) ||
        (srcId === 'krx' && /한국거래소|거래소/.test(n)) || (srcId === 'ir' && /회사 IR|실적발표|사업보고서/.test(n)) ||
        (srcId === 'price' && /채널|유통/.test(n)) || (srcId === 'cons' && /컨센서스|시나리오/.test(n)) ||
        (srcId === 'stat' && /업계|업종 평균|한국인터넷진흥원|농수산/.test(n)) || (srcId === 'dart' && /DART/.test(n));
      if (hit) push(n);
    });
    return notes.slice(0, 2).join(' ');
  }

  function buildDetail(key) {
    var n = byKey[key];
    if (!n) return null;
    var r = report();
    var out = { key: key, kind: '', title: '', sub: '', badge: '', tone: '', facts: [], docs: [], sources: [], steps: [], note: '' };
    var st = statusArr();
    if (n.kind === 'src') {
      var s = n.src;
      out.kind = '데이터 소스 · INPUT';
      out.title = s.name;
      out.sub = '출처 등급 ' + Math.round(s.grade * 100) + '% · 연결 에이전트 ' + s.targets.filter(function (i) { return i !== VERIFY; }).length + '개';
      out.badge = s.kind === 'blocked' ? '차단 · 미연결' : s.kind === 'filing' ? '공시 · 실측 계열' : s.kind === 'news' ? '수집 기록' : '집계 · 추정';
      out.tone = s.kind === 'blocked' ? 'err' : s.kind === 'filing' ? 'ok' : 'mid';
      out.facts = sourceFacts(s.id);
      out.docs = docListFor(s.id);
      out.note = srcNote(s.id);
      out.sources = s.targets.filter(function (i) { return i !== VERIFY; }).map(function (i) {
        var e = edges.filter(function (x) { return x.a.key === key && x.b.key === 'a:' + i; })[0];
        return { no: AGENTS[i].no, name: AGENTS[i].name, w: e ? e.w : 0.2 };
      });
    } else if (n.kind === 'agent') {
      var a = AGENTS[n.idx];
      out.kind = '처리 에이전트 · HIDDEN 1';
      out.title = a.no + ' ' + a.name;
      out.sub = a.en;
      out.badge = st[n.idx] === 'running' ? '실행 중' : st[n.idx] === 'done' ? '완료' : st[n.idx] === 'error' ? '오류' : '대기';
      out.tone = st[n.idx] === 'running' ? 'run' : st[n.idx] === 'done' ? 'ok' : 'mid';
      out.facts = factsFor(n.idx);
      out.steps = (a.steps || []).map(function (s2, j) {
        return { text: s2, done: j < (stepsArr()[n.idx] || 0) };
      });
      out.sources = SOURCES.filter(function (s2) { return s2.targets.indexOf(n.idx) >= 0; }).map(function (s2) {
        var e = edges.filter(function (x) { return x.a.key === 's:' + s2.id && x.b.key === key; })[0];
        return { name: s2.name, w: e ? e.w : 0.2, grade: s2.grade, kind: s2.kind };
      });
      out.cross = (n.paths || 0) >= 2 ? { n: n.paths, names: n.pathNames } : null;
      var sum = (window.__ERS && window.__ERS.agentSummary) ? window.__ERS.agentSummary(n.idx) : '';
      out.summary = (/undefined|NaN/.test(String(sum || '')) ? '' : sum);
      out.artifacts = a.artifacts || [];
      var mm = mismatchState();
      if (mm.byAgent[n.idx]) {
        var vv0 = verifyObj();
        out.note = '검증 실패 · ' + ((vv0 && vv0.warnings) ? vv0.warnings.join(' / ') : ('경고 ' + (vv0 ? vv0.warn : 0) + '건')) +
          ' — 이 표가 규칙에서 어긋났습니다. 화면에만 표시하고 보고서 본문에는 반영하지 않습니다.';
        out.tone = 'err'; out.badge = '검증 실패';
      }
    } else if (n.kind === 'check') {
      var v = verifyObj();
      var chk = v && v.checks && v.checks[n.idx];
      out.kind = '교차검증 · HIDDEN 2';
      out.title = CHECKS[n.idx].name;
      out.sub = '12 데이터 검증·팩트체크 에이전트의 ' + (n.idx + 1) + '번째 검사';
      out.badge = chk ? (chk.ok ? '통과' : '검증 실패') : '대기';
      out.tone = chk ? (chk.ok ? 'ok' : 'err') : 'mid';
      if (chk) out.facts = [{ k: '결과', v: chk.ok ? '통과' : '실패' }, { k: '상세', v: chk.detail || '—' }, { k: '검사 대상', v: (v.tables || 0) + '개 표 · 본문 수치' }];
      else out.facts = [{ k: '결과', v: '아직 검증 전 (리포트를 만들면 채워집니다)' }];
      if (v && v.warnings) {
        out.note = v.warnings.length ? '경고 ' + v.warnings.length + '건: ' + v.warnings.join(' / ') : '경고 0건 — 모든 표·수치가 규칙을 통과했습니다.';
      }
      out.sources = AGENTS.filter(function (a2, i) { return i !== VERIFY; }).slice(0, 11).map(function (a2) {
        return { name: a2.no + ' ' + shortAgent(a2.name), w: 0.4 };
      });
    } else {
      var v2 = verifyObj();
      out.kind = '출력 · OUTPUT';
      out.title = '리포트 종합';
      out.sub = 'A4 지면 · DOCX · PPTX · PDF';
      out.badge = r ? ((v2 && v2.warn) ? '검증 실패 ' + v2.warn + '건' : '검증 통과') : '대기';
      out.tone = r ? ((v2 && v2.warn) ? 'err' : 'ok') : 'mid';
      if (r) {
        out.facts = [
          { k: '기업', v: r.company.name + ' (' + (r.company.ticker || r.company.code) + ')' },
          { k: '섹션', v: (r.sections || []).length + '개 · 인텔 ' + ((r.intel && r.intel.items.length) || 0) + '건' },
          { k: '데이터', v: r.dataBadge || (r.prov && r.prov.financial && r.prov.financial.label) || '—' },
          { k: '검증', v: v2 ? (v2.pass + '통과 / ' + v2.warn + '경고') : '미실행' }
        ];
      }
      out.sources = [{ name: 'A4 지면 (PDF 인쇄)', w: 1 }, { name: 'Word 편집용 DOCX', w: 1 }, { name: 'PowerPoint PPTX', w: 1 }];
    }
    return out;
  }

  /* ------------------------------------------------------------ 상세 패널 DOM */
  function renderDetail(key) {
    if (!detailEl) return;
    var d = buildDetail(key);
    if (!d) { detailEl.hidden = true; return; }
    var html = '';
    html += '<div class="nnm-d-head">' +
      '<span class="nnm-d-kind">' + esc(d.kind) + '</span>' +
      '<span class="nnm-d-badge" data-tone="' + esc(d.tone) + '">' + esc(d.badge) + '</span>' +
      '<h3>' + esc(d.title) + '</h3>' +
      '<p>' + esc(d.sub) + '</p>' +
      '<button type="button" class="nnm-d-close" aria-label="상세 닫기">×</button>' +
      '</div>';
    html += '<div class="nnm-d-body">';
    if (d.summary) html += '<div class="nnm-d-sum">' + esc(d.summary) + '</div>';
    if (d.cross) html += '<div class="nnm-d-cross">교차검증 ' + d.cross.n + '경로 통과 · ' + esc(d.cross.names.join(' · ')) + '</div>';
    if (d.steps && d.steps.length) {
      html += '<h4>담당 단계</h4><ol class="nnm-d-steps">' + d.steps.map(function (s) {
        return '<li data-done="' + (s.done ? '1' : '0') + '"><i></i>' + esc(s.text) + '</li>';
      }).join('') + '</ol>';
    }
    if (d.sources && d.sources.length) {
      html += '<h4>' + (d.kind.indexOf('INPUT') >= 0 ? '연결된 에이전트' : d.kind.indexOf('교차검증') >= 0 ? '검사 대상' : '읽은 소스') + '</h4><ul class="nnm-d-list">' +
        d.sources.map(function (s) {
          var w = Math.round((s.w || 0.2) * 100);
          return '<li><span class="nnm-d-bar" style="--w:' + w + '%"></span><b>' + esc(s.name) + '</b><em>' + w + '%</em></li>';
        }).join('') + '</ul>';
    }
    if (d.facts && d.facts.length) {
      html += '<h4>확보한 값</h4><dl class="nnm-d-facts">' + d.facts.map(function (f) {
        return '<dt>' + esc(f.k) + '</dt><dd>' + esc(f.v) + '</dd>';
      }).join('') + '</dl>';
    }
    if (d.docs && d.docs.length) {
      html += '<h4>문서 · 수집 기록</h4><ul class="nnm-d-docs">' + d.docs.map(function (x) {
        return '<li><span>' + esc(x.tag) + '</span>' + (x.url
          ? '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.title) + '</a>'
          : '<b>' + esc(x.title) + '</b>') + '</li>';
      }).join('') + '</ul>';
    }
    if (d.artifacts && d.artifacts.length) {
      html += '<h4>산출물</h4><p class="nnm-d-art">' + esc(d.artifacts.join(' · ')) + '</p>';
    }
    if (d.note) html += '<p class="nnm-d-note">' + esc(d.note) + '</p>';
    if (!d.facts.length && d.kind.indexOf('INPUT') >= 0 && !report()) {
      html += '<p class="nnm-d-note">아직 리포트가 없습니다. 리포트를 만들면 실제 값이 채워집니다.</p>';
    }
    html += '</div>';
    detailEl.innerHTML = html;
    detailEl.hidden = false;
    detailEl.setAttribute('data-key', key);
    var btn = detailEl.querySelector('.nnm-d-close');
    if (btn) btn.addEventListener('click', function () { select(null); });
  }

  function select(key) {
    M.sel = key;
    if (!key) {
      if (detailEl) detailEl.hidden = true;
      highlightCards(-1);
      if (M.open) layout();
      return;
    }
    renderDetail(key);
    var n = byKey[key];
    highlightCards(n && n.kind === 'agent' ? n.idx : -1);
    if (M.open) layout();
  }

  function highlightCards(i) {
    if (i === M.hoverCard) return;
    var prev = document.querySelector('#agent-' + M.hoverCard);
    if (prev) prev.classList.remove('nn-hot');
    M.hoverCard = i;
    if (i >= 0) {
      var el = document.querySelector('#agent-' + i);
      if (el) {
        el.classList.add('nn-hot');
        if (M.open && el.scrollIntoView) { /* 카드가 패널 안에 있으면 보이게 */ }
      }
    }
  }

  /* ------------------------------------------------------------------ 그리기 */
  function drawBg() {
    if (!bgLayer) {
      var c = document.createElement('canvas');
      c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
      var g = c.getContext('2d');
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
      var grd = g.createRadialGradient(W * 0.5, H * 0.45, 30, W * 0.5, H * 0.45, Math.max(W, H) * 0.8);
      grd.addColorStop(0, P.bg1); grd.addColorStop(1, P.bg2);
      g.fillStyle = grd; g.fillRect(0, 0, W, H);
      var grid = M.theme === 'dark' ? 'rgba(150,180,220,.055)' : 'rgba(15,23,42,.045)';
      g.strokeStyle = grid;
      g.lineWidth = 1;
      g.beginPath();
      for (var y = 44; y < H; y += 44) { g.moveTo(0, y + .5); g.lineTo(W, y + .5); }
      for (var x = 44; x < W; x += 44) { g.moveTo(x + .5, 0); g.lineTo(x + .5, H); }
      g.stroke();
      bgLayer = c;
    }
    ctx.drawImage(bgLayer, 0, 0, W, H);
  }

  /* 층 제목은 그래프 좌표에 그린다(확대하면 함께 확대) */
  function drawCaps() {
    if (!M.caps || !M.caps.length) return;
    ctx.textAlign = 'center';
    M.caps.forEach(function (cp) {
      ctx.font = '700 9px ' + MONO;
      ctx.fillStyle = P.capNo;
      ctx.fillText(cp.no, cp.x, cp.y - 11);
      ctx.font = '600 9.5px ' + MONO;
      ctx.fillStyle = P.cap;
      ctx.fillText(cp.text, cp.x, cp.y + 3);
    });
    ctx.textAlign = 'left';
  }

  function strokeGroupOn(g, path, style, width, alpha) {
    if (!path) return;
    g.strokeStyle = style;
    g.lineWidth = width;
    g.globalAlpha = alpha;
    g.stroke(path);
    g.globalAlpha = 1;
  }

  /* 정적인 시냅스 다발(9개 그룹) — 화면 좌표로 한 번 그려 캐시하고 매 프레임 blit 한다.
     벡터로 매 프레임 다시 스트로크하면 192개 곡선 × DPR2 에서 프레임이 무너진다.
     확대·패닝 중에는 벡터로 직접 그리고, 손을 멈추면 캐시를 다시 만든다. */
  function strokeGroupsOn(g) {
    var p = M.pathGroups || {};
    strokeGroupOn(g, p.d0, P.dense, 0.6, 0.9);
    strokeGroupOn(g, p.d1, P.dense, 0.6, 0.9);
    strokeGroupOn(g, p.d2, P.dense, 0.6, 0.6);
    strokeGroupOn(g, p.w0, P.realWeak, 0.8, 0.75);
    strokeGroupOn(g, p.w1, P.realWeak, 0.8, 0.75);
    strokeGroupOn(g, p.m0, P.realMid, 1.15, 0.8);
    strokeGroupOn(g, p.m1, P.realMid, 1.15, 0.8);
    strokeGroupOn(g, p.s0, P.realStrong, 1.7, 0.85);
    strokeGroupOn(g, p.s1, P.realStrong, 1.7, 0.85);
  }

  function meshSig() {
    return [M.theme, DPR, W, H, M.view.k.toFixed(3), Math.round(M.view.x), Math.round(M.view.y),
      M.weightRev || 0, fontGen].join('|');
  }

  function buildMesh() {
    var c = document.createElement('canvas');
    c.width = cv.width; c.height = cv.height;
    var g = c.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.translate(M.view.x, M.view.y);
    g.scale(M.view.k, M.view.k);
    strokeGroupsOn(g);
    meshCv = c; meshKey = meshSig();
  }

  function drawMesh() {
    if (M.reduced) {                    /* 정적 모드: 캐시 없이 한 번만 그린다 */
      strokeGroupsOn(ctx);
      return;
    }
    var sig = meshSig();
    if (!meshCv || sig !== meshKey) {
      strokeGroupsOn(ctx);              /* 확대·패닝 중: 벡터로 직접 */
      if (!meshTimer) {
        meshTimer = setTimeout(function () { meshTimer = 0; if (M.open) buildMesh(); }, 90);
      }
      return;
    }
    ctx.drawImage(meshCv, 0, 0, W, H);
  }

  /* 움직이는 것들: 활성 경로 발광, 입자·트레일, 이벤트 웨이브 */
  function drawDynamics(now, dt) {
    var partsCold = new Path2D(), partsHot = new Path2D(), trail = new Path2D();
    var hotStrokePath = new Path2D();
    var anyHot = false;
    var mm = mismatchState();
    M.hotCount = 0;

    for (var i = 0; i < edges.length; i++) {
      var e = edges[i];
      if (!e.g) continue;
      var a = e.a, b = e.b;
      var act = (a.act + b.act) / 2;
      if (e.real && act > 0.4) M.hotCount++;
      var target = e.real ? act : act * 0.16;
      e.act += (target - e.act) * (1 - Math.exp(-dt * 6));
      var hot = e.act;

      var badEdge = e.real && !!(a.error && b.error);   /* 어긋난 표 → 어긋난 검사만 빨갛게 */
      var liveEdge = a.live || b.live;          /* 지금 신호가 지나가는 경로만 밝게 */
      if ((liveEdge && hot > 0.3) || badEdge) {
        anyHot = true;
        hotStrokePath.moveTo(e.g.x0, e.g.y0);
        hotStrokePath.quadraticCurveTo(e.g.cx, e.g.cy, e.g.x3, e.g.y3);
      }
      if (!e.real) continue;

      var n = hot > 0.75 ? 3 : hot > 0.4 ? 2 : 1;
      if (M.hotCount > 40) n = 1;
      if (M.reduced || !NND.parts) n = 0;
      var speed = (0.10 + e.w * 0.36) * (0.6 + hot * 1.6);
      for (var k = 0; k < e.parts.length && k < n; k++) {
        var p = e.parts[k];
        p.t += dt * speed;
        if (p.t > 1) p.t -= 1;
        var q = bez(e.g, p.t);
        var q2 = bez(e.g, Math.max(0, p.t - 0.05));
        trail.moveTo(q2.x, q2.y); trail.lineTo(q.x, q.y);
        var path = hot > 0.45 ? partsHot : partsCold;
        var rad = 1 + e.w * 0.9 + hot * 0.8;
        path.moveTo(q.x + rad, q.y);
        path.arc(q.x, q.y, rad, 0, Math.PI * 2);
      }
      for (var wi = e.waves.length - 1; wi >= 0; wi--) {
        var wv = e.waves[wi];
        wv.t += dt * wv.sp * 1.5;
        if (wv.t > 1.05) { e.waves.splice(wi, 1); continue; }
        var t = clamp(wv.t, 0, 1);
        var wp = bez(e.g, t);
        var size = 16 + 22 * wv.p;
        ctx.globalCompositeOperation = P.comp;
        ctx.globalAlpha = (1 - t) * 0.6 * wv.p;
        ctx.drawImage(wv.bad ? spriteRed : spriteHalo, wp.x - size / 2, wp.y - size / 2, size, size);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = (1 - t) * 0.95;
        ctx.fillStyle = wv.bad ? '#FF9C93' : P.particleCore;
        ctx.beginPath(); ctx.arc(wp.x, wp.y, 1.5 + 1.2 * wv.p, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    if (anyHot) {
      ctx.strokeStyle = mm.any ? 'rgba(226,85,79,.55)' : P.hot;
      ctx.lineWidth = 2.2; ctx.globalAlpha = 0.5; ctx.stroke(hotStrokePath);
      ctx.globalAlpha = 0.9; ctx.lineWidth = 0.9; ctx.stroke(hotStrokePath);
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = P.particle; ctx.globalAlpha = 0.20; ctx.lineWidth = 1; ctx.stroke(trail);
    ctx.globalAlpha = 1;
    ctx.fillStyle = P.particle; ctx.globalAlpha = 0.55; ctx.fill(partsCold);
    ctx.fillStyle = P.particleCore; ctx.globalAlpha = 0.95; ctx.fill(partsHot);
    ctx.globalAlpha = 1;
  }

  function drawNeuron(n, now) {
    var P2 = P;
    var act = n.act;
    var breath = 0.5 + 0.5 * Math.sin(now * 1.05 + n.phase);
    var glow = (act * 0.85 + breath * 0.18) * (1 + M.wake * 0.8);
    var r = n.r * (1 + act * 0.22);
    var isSel = M.sel === n.key, isHover = M.hover === n.key;
    var dim = false;
    if (M.search) dim = String(n.label + ' ' + (n.short || '')).toLowerCase().indexOf(M.search) < 0;

    /* 후광 */
    var gs = Math.max(r * 4.2, 42) * (0.8 + glow * 0.65);
    ctx.globalCompositeOperation = P2.comp;
    if (NND.halo) ctx.globalAlpha = clamp(glow * P2.glowA, 0, 0.95) * (dim ? 0.25 : 1);
    else ctx.globalAlpha = 0;
    ctx.drawImage(n.blocked ? spriteAmber : (n.error ? spriteRed : spriteHalo), n.x - gs / 2, n.y - gs / 2, gs, gs);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    /* 원 */
    var fill = n.kind === 'out' ? P2.outFill : P2.node;
    var edge = n.blocked ? '#D08A3A' : n.error ? P2.err : (act > 0.35 ? P2.nodeHot : P2.nodeEdge);
    ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = (act > 0.35 || n.error) ? 1.6 : 1;
    ctx.strokeStyle = edge;
    ctx.globalAlpha = dim ? 0.25 : 1;
    ctx.stroke();

    /* 안쪽 점(활성) */
    if (act > 0.2) {
      ctx.beginPath(); ctx.arc(n.x, n.y, r * 0.45 * act, 0, Math.PI * 2);
      ctx.fillStyle = n.error ? P2.err : (n.kind === 'out' ? P2.outSub : P2.done);
      ctx.globalAlpha = clamp(act, 0, 1) * (dim ? 0.2 : 0.95);
      ctx.fill();
    }
    /* 교차검증 2경로 링 */
    if (n.paths >= 2 && n.kind === 'agent') {
      ctx.beginPath(); ctx.arc(n.x, n.y, r + 3.4, 0, Math.PI * 2);
      ctx.strokeStyle = P2.done;
      ctx.globalAlpha = dim ? 0.2 : 0.55;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    /* 미연결 소스: 점선 링 */
    if (n.blocked) {
      ctx.beginPath(); ctx.arc(n.x, n.y, r + 4, 0, Math.PI * 2);
      ctx.strokeStyle = '#D08A3A'; ctx.globalAlpha = 0.55; ctx.lineWidth = 1;
      ctx.setLineDash([2, 3]); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    /* 검증 실패 표시 */
    if (n.error) {
      var pr = 0.5 + 0.5 * Math.sin(now * 6 + n.phase);
      ctx.beginPath(); ctx.arc(n.x, n.y, r + 4 + pr * 2, 0, Math.PI * 2);
      ctx.strokeStyle = P2.err;
      ctx.globalAlpha = 0.35 + pr * 0.4;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([2, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;

    /* 라벨: 소스는 왼쪽, 에이전트는 오른쪽, 검증은 오른쪽 — 작게 상시 표시 */
    if (M.compact && NND.text && n.kind === 'agent') {
      ctx.font = '600 7.5px ' + MONO;
      ctx.fillStyle = P2.dim;
      ctx.textAlign = 'left';
      ctx.globalAlpha = dim ? 0.25 : 0.85;
      ctx.fillText(n.no || '', n.x + r + 5, n.y + 3);
      ctx.globalAlpha = 1;
    }
    if (!M.compact && NND.text) {
      ctx.font = '600 10px ' + SANS;
      ctx.fillStyle = (isSel || isHover) ? P2.label : P2.sub;
      ctx.globalAlpha = dim ? 0.25 : (isSel || isHover ? 1 : 0.78);
      ctx.textAlign = n.kind === 'src' ? 'right' : 'left';
      var lx = n.kind === 'src' ? n.x - r - 9 : n.x + r + 9;
      ctx.fillText(n.kind === 'agent' ? (n.no || '') : (n.kind === 'src' ? n.short : n.kind === 'check' ? ('검사 ' + (n.idx + 1)) : 'OUT'), lx, n.y + 3.5);
      if (isSel || isHover) {
        ctx.font = '700 10.5px ' + SANS;
        ctx.fillStyle = P2.label;
        ctx.textAlign = n.kind === 'src' ? 'right' : 'left';
        var room = n.kind === 'src' ? Math.max(60, lx - 10) : Math.min(190, W - lx - 8);
        ctx.fillText(fitText(n.label, room), lx, n.y + 17);
      }
      ctx.globalAlpha = 1;
    }

    /* 선택 링 */
    if (isSel) {
      ctx.beginPath(); ctx.arc(n.x, n.y, r + 7, 0, Math.PI * 2);
      ctx.strokeStyle = P2.nodeHot; ctx.lineWidth = 1.4; ctx.globalAlpha = 0.9; ctx.stroke(); ctx.globalAlpha = 1;
    }
    /* 리플 */
    if (n.rip > 0.01) {
      var rr = r + (1 - n.rip) * 30;
      ctx.globalAlpha = n.rip * 0.45;
      ctx.strokeStyle = n.error ? P2.err : P2.nodeHot;
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(n.x, n.y, rr, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    /* 플래시 */
    if (n.flash > 0.01) {
      ctx.globalCompositeOperation = P2.comp;
      ctx.globalAlpha = n.flash * 0.55;
      var fs = Math.max(r * 7, 70);
      ctx.drawImage(n.blocked ? spriteAmber : (n.error ? spriteRed : spriteHalo), n.x - fs / 2, n.y - fs / 2, fs, fs);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
  }

  function fitText(text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    var s = text;
    while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
    return s + '…';
  }

  function paint(now, dt) {
    if (!ctx) return;
    if (dt == null) dt = 0.016;
    P = PAL[M.theme] || PAL.light;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (NND.bg) drawBg(); else { ctx.fillStyle = M.theme === 'dark' ? '#05080F' : '#F3F6FB'; ctx.fillRect(0, 0, W, H); }
    ctx.save();
    ctx.translate(M.view.x, M.view.y);
    ctx.scale(M.view.k, M.view.k);
    drawCaps();
    if (M.wake > 0.02) {
      var bs = Math.max(W, H) * 1.5;
      ctx.globalAlpha = clamp(M.wake * 0.8, 0, 1);
      ctx.drawImage(spriteBloom, W / 2 - bs / 2, H / 2 - bs / 2, bs, bs);
      ctx.globalAlpha = 1;
    }
    if (NND.edges) {
      drawMesh();
      if (M.search) {
        var w0 = toWorld(0, 0), w1 = toWorld(W, H);
        ctx.fillStyle = M.theme === 'dark' ? '#05080F' : '#F3F6FB';
        ctx.globalAlpha = 0.66;
        ctx.fillRect(w0.x - 20, w0.y - 20, (w1.x - w0.x) + 40, (w1.y - w0.y) + 40);
        ctx.globalAlpha = 1;
      } else if (NND.parts || true) drawDynamics(now, dt);
    }
    if (NND.node) for (var i = 0; i < nodes.length; i++) drawNeuron(nodes[i], now);
    ctx.restore();
  }

  /* -------------------------------------------------------------------- loop */
  function tick(ts) {
    raf = 0;
    if (!M.open || M.paused || M.reduced) return;
    var dt = lastT ? Math.min(0.05, (ts - lastT) / 1000) : 0.016;
    lastT = ts;
    var now = ts / 1000;

    M.wake *= Math.exp(-dt * 1.8);
    if (M.wake < 0.004) M.wake = 0;

    if (!M.running && !M.replay) {
      M.amb += dt;
      if (M.amb > 1.0) {
        M.amb = 0;
        var re = edges[(Math.random() * edges.length) | 0];
        if (re && re.real) re.waves.push({ t: 0, sp: 0.55 + Math.random() * 0.4, p: 0.4 + Math.random() * 0.3 });
      }
    }

    M.tickN = (M.tickN || 0) + 1;
    if (M.tickN % 30 === 0) { bumpRev(); targetsUpdate(); }
    var st = statusArr();
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      var k = 1 - Math.exp(-dt * (n.kind === 'src' ? 2.6 : 3.4));
      n.act += (n.target - n.act) * k;
      if (n.flash > 0) n.flash = Math.max(0, n.flash - dt * 1.9);
      if (n.rip > 0) n.rip = Math.max(0, n.rip - dt * 1.25);
    }

    paint(now, dt);

    /* fps + 자동 해상도 — 캡처·탭 전환 같은 100ms 이상 멈춤은 표본에서 뺀다 */
    if (dt < 0.12) { fpsN++; fpsAcc += dt; }
    if (!fpsT) fpsT = ts;
    if (ts - fpsT > 700) {
      fps = fpsAcc > 0.15 ? Math.round(fpsN / fpsAcc) : 0;
      fpsN = 0; fpsAcc = 0; fpsT = ts;
      if (!M.reduced && fps) adaptDpr(fps);
      updateFooter();
    }
    raf = requestAnimationFrame(tick);
  }

  /* 프레임이 무너지면 해상도를 한 단계 낮춘다 (2 → 1.5 → 1.25). 쾌적해지면 되돌린다. */
  function adaptDpr(f) {
    if (M.replay || window.__NN_FORCE_DPR) return;
    var dpr = window.devicePixelRatio || 1;
    if (Date.now() - (M.openedAt || 0) < 3000) return;   /* 모달 열린 직후 캐시 생성 구간은 건너뛴다 */
    M.fpsWin = (M.fpsWin || []).concat([f]).slice(-7);
    if (M.fpsWin.length < 6) return;
    var srt = M.fpsWin.slice().sort(function (a, b) { return a - b; });
    var med = srt[Math.floor(srt.length / 2)];
    if (med < 45 && M.adaptive > 1.25) { M.adaptive -= 0.25; M.fpsWin = []; layout(); }
    else if (med > 58 && M.adaptive < Math.min(2, dpr)) { M.adaptive += 0.25; M.fpsWin = []; layout(); }
  }

  function start() {
    if (M.reduced) { paint(performance.now() / 1000, 0.016); return; }
    if (!raf) { lastT = 0; raf = requestAnimationFrame(tick); }
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; lastT = 0; }

  /* ------------------------------------------------------------------ 상태 문구 */
  function updateFooter() {
    if (!nowEl) return;
    var st = statusArr();
    var runIdx = -1, i;
    for (i = 0; i < st.length; i++) if (st[i] === 'running') runIdx = i;
    var mm = mismatchState();
    var txt;
    if (M.replay) {
      var h = M.hist[M.replay];
      txt = '되감기 · ' + (h.label || '기록') + ' · +' + ((h.t / 1000).toFixed(1)) + 's';
    } else if (runIdx >= 0) {
      var ag = AGENTS[runIdx] || {};
      var done = (stepsArr()[runIdx] || 0);
      txt = '생성 중 · ' + (ag.no || '') + ' ' + (ag.name || '') + ' · ' + done + '/' + ((ag.steps || []).length || 4) + ' 단계';
    } else if (M.report) {
      txt = mm.any ? ('검증 실패 · 경고 ' + mm.warn + '건 — 본문에는 반영하지 않음') : '검증 통과 · 에이전트 12/12 · 네트워크 안정';
    } else if (M.running) {
      txt = '생성 중 · 파이프라인 준비';
    } else {
      txt = '대기 — 신호는 계속 흐릅니다 · 시냅스 ' + edges.length;
    }
    nowEl.textContent = txt;
    nowEl.setAttribute('data-tone', mm.any ? 'err' : '');
    if (statEl) {
      statEl.textContent = (M.reduced ? '동작 줄이기 · 정적' : fps + ' fps') + ' · ' + Math.round(M.dpr * 100) / 100 + 'x · 뉴런 ' +
        nodes.length + ' · 시냅스 ' + edges.length;
    }
    if (badgeEl) {
      var mode = mm.any ? 'err' : runIdx >= 0 ? 'run' : (M.report ? 'done' : 'idle');
      badgeEl.setAttribute('data-mode', mode);
      badgeEl.textContent = mm.any ? '검증 실패' : runIdx >= 0 ? '신호 전파 중' : (M.report ? '검증 통과 · 안정' : '대기 · 상시 활성');
    }
    if (zoomValEl) zoomValEl.textContent = Math.round(M.view.k * 100) + '%';
    if (liveBtn) liveBtn.classList.toggle('on', !M.replay);
  }

  /* ------------------------------------------------------------------ 이벤트 */
  function flash(key, v) { var n = byKey[key]; if (n) n.flash = Math.max(n.flash, v); }
  function ripple(key) { var n = byKey[key]; if (n) n.rip = 1; }
  function waveInto(key, power, bad) {
    edges.forEach(function (e, i) {
      if (e.b.key !== key || !e.real) return;
      e.waves.push({ t: -0.12 * ((i % 4) / 4), sp: 0.95, p: power == null ? 0.8 : power, bad: !!bad });
    });
  }
  function waveOut(key, power, bad) {
    edges.forEach(function (e) {
      if (e.a.key !== key || !e.real) return;
      e.waves.push({ t: 0, sp: 0.8, p: power == null ? 0.85 : power, bad: !!bad });
    });
  }
  function waveAll(power, bad) {
    edges.forEach(function (e) { if (e.real) e.waves.push({ t: -0.2 * Math.random(), sp: 0.7, p: power == null ? 1 : power, bad: !!bad }); });
  }

  /* 타임라인 기록 */
  function histPush(label) {
    if (M.replay) return;
    M.hist.push({
      t: Date.now() - (M.startedAt || Date.now()),
      status: (M.status || []).slice(), steps: (M.steps || []).slice(),
      verify: M.verify ? JSON.parse(JSON.stringify(M.verify)) : null,
      label: label || ''
    });
    if (M.hist.length > 60) M.hist.shift();
    if (scrubEl) {
      scrubEl.max = String(Math.max(0, M.hist.length - 1));
      scrubEl.value = String(M.hist.length - 1);
    }
  }

  /* --------------------------------------------------------------- API (app.js) */
  var api = {
    agent: function (i, status) {
      M.status[i] = status;
      M.report = state().report || M.report;
      M.verify = state().verify || M.verify;
      var key = 'a:' + i, bad = !!mismatchState().byAgent[i];
      if (status === 'running') { flash(key, 0.8); waveInto(key, 0.9, bad); }
      else if (status === 'done') {
        flash(key, 1); ripple(key); waveOut(key, 0.8, bad);
        if (i === VERIFY) {
          M.wake = 1.1; waveAll(1, !!mismatchState().any);
          CHECKS.forEach(function (c, ci) {
            var v = verifyObj();
            flash('c:' + ci, 0.9);
            if (v && v.checks && v.checks[ci] && !v.checks[ci].ok) waveInto('c:' + ci, 1, true);
          });
          flash('out', 1); ripple('out');
        }
      } else if (status === 'error') flash(key, 0.6);
      bumpRev();
      recomputeWeights(false);      /* 진행 중에는 캐시를 깨지 않는다 */
      targetsUpdate();
      histPush(status === 'running' ? (AGENTS[i].no + ' ' + AGENTS[i].name + ' 시작') : (AGENTS[i].no + ' ' + AGENTS[i].name + ' ' + (status === 'done' ? '완료' : status)));
    },
    step: function (i, j, done) { M.steps[i] = done ? j + 1 : j; },
    reset: function () {
      M.status = AGENTS.map(function () { return 'idle'; });
      M.steps = AGENTS.map(function () { return 0; });
      M.report = null; M.verify = null; M.hist = []; M.replay = null; bumpRev();
      recomputeWeights(); targetsUpdate();
      if (scrubEl) { scrubEl.max = '0'; scrubEl.value = '0'; }
    },
    runStart: function () {
      M.running = true; M.report = null; M.verify = null; bumpRev(); M.wake = 0.5;
      M.startedAt = Date.now(); M.hist = [];
      histPush('세션 시작');
      edges.forEach(function (e) {
        if (e.real && e.a.kind === 'src') e.waves.push({ t: -0.3 * Math.random(), sp: 0.9, p: 0.85 });
      });
      targetsUpdate(); updateFooter();
    },
    runEnd: function (rp) {
      M.running = false; M.report = rp || M.report;
      M.verify = (state().verify) || (M.report && M.report.verify) || null;
      bumpRev();
      M.wake = 1.2; waveAll(1, !!(M.verify && M.verify.warn));
      recomputeWeights(); targetsUpdate();
      histPush('리포트 완성');
      updateFooter();
    },
    setTheme: function () {
      M.theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      bgLayer = null; meshCv = null;
      if (M.reduced) { if (M.open) paint(performance.now() / 1000, 0.016); return; }
      if (M.open) { stop(); start(); }
    },
    open: openModal,
    close: closeModal
  };
  window.NeuralNet = api;
  api.__d = NND;
  api.__node = function (key) { var n = byKey[key]; return n ? { key: n.key, x: n.x, y: n.y, r: n.r, layer: n.layer } : null; };
  api.__view = function () { return { k: M.view.k, x: M.view.x, y: M.view.y, W: W, H: H, dpr: DPR }; };
  api.__nodes = function () { return nodes.length; };
  api.__edges = function () { return edges.length; };

  /* ------------------------------------------------------------------ 모달 */
  function openModal() {
    var modal = document.getElementById('neuralModal');
    if (!modal) return;
    M.open = true;
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('nnm-lock');
    syncFromApp();
    M.theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    M.view = { k: 1, x: 0, y: 0 };
    layout();
    updateFooter();
    M.openedAt = Date.now();
    var btn = document.getElementById('nnmClose');
    if (btn) setTimeout(function () { btn.focus(); }, 60);
    if (M.reduced) paint(performance.now() / 1000, 0.016); else start();
  }

  function closeModal() {
    M.open = false;
    var modal = document.getElementById('neuralModal');
    if (modal) { modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true'); }
    document.body.classList.remove('nnm-lock');
    stop();
    highlightCards(-1);
    var t = document.getElementById('btnNeural');
    if (t) t.focus();
  }

  /* ------------------------------------------------------------- 좌표/히트테스트 */
  function toWorld(px, py) {
    return { x: (px - M.view.x) / M.view.k, y: (py - M.view.y) / M.view.k };
  }
  function hitNode(px, py) {
    var w = toWorld(px, py);
    var best = null, bd = 1e9;
    nodes.forEach(function (n) {
      var d = Math.hypot(w.x - n.x, w.y - n.y);
      var hitR = n.r + (M.compact ? 9 : 7);
      if (d < hitR && d < bd) { bd = d; best = n; }
    });
    return best;
  }

  function nodeScreen(n) {
    return { x: n.x * M.view.k + M.view.x, y: n.y * M.view.k + M.view.y };
  }

  function showTip(n, px, py) {
    if (!tipEl) return;
    if (!n) { tipEl.hidden = true; return; }
    var st = statusArr();
    var line = '';
    if (n.kind === 'agent') {
      var s = st[n.idx] || 'idle';
      line = s === 'running' ? '실행 중' : s === 'done' ? '완료' : s === 'error' ? '오류' : '대기';
      if (n.paths >= 2) line += ' · 교차검증 ' + n.paths + '경로';
      if (n.error) line += ' · 검증 경고';
    } else if (n.kind === 'src') {
      line = (n.src.kind === 'blocked' ? '차단 · 원문 미연결' : '등급 ' + Math.round(n.src.grade * 100) + '%') + ' · 에이전트 ' + n.src.targets.length + '개';
    } else if (n.kind === 'check') {
      var v = verifyObj(), c = v && v.checks && v.checks[n.idx];
      line = c ? (c.ok ? '통과 · ' + c.detail : '검증 실패 · ' + c.detail) : '검증 전';
    } else {
      line = M.report ? '리포트 완성' : '대기';
    }
    tipEl.innerHTML = '<b>' + esc(n.label) + '</b><span>' + esc(line) + '</span><em>클릭하면 상세</em>';
    tipEl.hidden = false;
    var r = bodyEl.getBoundingClientRect();
    var x = clamp(px + 14, 8, r.width - 240);
    var y = clamp(py - 10, 8, r.height - 70);
    tipEl.style.transform = 'translate(' + x + 'px,' + y + 'px)';
  }

  function init() {
    var modal = document.getElementById('neuralModal');
    if (!modal) return;
    cv = document.getElementById('neuralCanvas');
    bodyEl = document.getElementById('nnmBody');
    nowEl = document.getElementById('nnmNow');
    statEl = document.getElementById('nnmStat');
    badgeEl = document.getElementById('nnmBadge');
    tipEl = document.getElementById('nnmTip');
    detailEl = document.getElementById('nnmDetail');
    searchEl = document.getElementById('nnmSearch');
    scrubEl = document.getElementById('nnmScrub');
    scrubTEl = document.getElementById('nnmScrubT');
    zoomValEl = document.getElementById('nnmZoomVal');
    liveBtn = document.getElementById('nnmLive');
    if (!cv || !bodyEl) return;
    ctx = cv.getContext('2d', { alpha: false });
    spriteHalo = makeSprite('rgba(232,180,90,1)');
    spriteRed = makeSprite('rgba(226,85,79,1)');
    spriteAmber = makeSprite('rgba(208,138,58,0.9)');
    spriteBloom = makeSprite('rgba(232,180,90,0.5)');
    spriteWhite = makeSprite('rgba(255,255,255,1)');

    buildGraph();
    M.theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    targetsUpdate();

    ['btnNeural', 'btnNeuralTool'].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.addEventListener('click', function (ev) { ev.preventDefault(); openModal(); });
    });
    ['nnmClose', 'nnmClose2'].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.addEventListener('click', closeModal);
    });
    modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });

    /* 캔버스 상호작용 */
    var drag = null;
    cv.addEventListener('pointermove', function (e) {
      var r = cv.getBoundingClientRect();
      var px = e.clientX - r.left, py = e.clientY - r.top;
      if (drag && drag.moved) {
        M.view.x = drag.vx + (e.clientX - drag.sx);
        M.view.y = drag.vy + (e.clientY - drag.sy);
        drag.moved = Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 4;
        cv.style.cursor = 'grabbing';
        return;
      }
      var n = hitNode(px, py);
      var hk = n ? n.key : null;
      if (hk !== M.hover) {
        M.hover = hk;
        cv.style.cursor = n ? 'pointer' : 'grab';
        if (n) highlightCards(n.kind === 'agent' ? n.idx : -1);
      }
      showTip(n, px, py);
    });
    cv.addEventListener('pointerleave', function () { M.hover = null; showTip(null); highlightCards(-1); });
    cv.addEventListener('pointerdown', function (e) {
      var r = cv.getBoundingClientRect();
      drag = { sx: e.clientX, sy: e.clientY, vx: M.view.x, vy: M.view.y, moved: false, px: e.clientX - r.left, py: e.clientY - r.top };
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    });
    cv.addEventListener('pointerup', function (e) {
      if (!drag) return;
      var r = cv.getBoundingClientRect();
      var px = e.clientX - r.left, py = e.clientY - r.top;
      if (!drag.moved) {
        var n = hitNode(px, py);
        select(n ? n.key : null);
      }
      drag = null;
      cv.style.cursor = 'grab';
    });
    cv.addEventListener('wheel', function (e) {
      e.preventDefault();
      var r = cv.getBoundingClientRect();
      var px = e.clientX - r.left, py = e.clientY - r.top;
      var before = toWorld(px, py);
      var k = clamp(M.view.k * Math.exp(-e.deltaY * 0.0016), 1, 3.2);
      M.view.k = k;
      M.view.x = px - before.x * k;
      M.view.y = py - before.y * k;
      updateFooter();
    }, { passive: false });
    cv.addEventListener('dblclick', function () { M.view = { k: 1, x: 0, y: 0 }; updateFooter(); });

    var zi = document.getElementById('nnmZoomIn'), zo = document.getElementById('nnmZoomOut'), zf = document.getElementById('nnmFit');
    if (zi) zi.addEventListener('click', function () { M.view.k = clamp(M.view.k * 1.25, 1, 3.2); updateFooter(); });
    if (zo) zo.addEventListener('click', function () { M.view.k = clamp(M.view.k / 1.25, 1, 3.2); if (M.view.k === 1) { M.view.x = 0; M.view.y = 0; } updateFooter(); });
    if (zf) zf.addEventListener('click', function () { M.view = { k: 1, x: 0, y: 0 }; updateFooter(); });

    if (searchEl) searchEl.addEventListener('input', function () {
      M.search = searchEl.value.trim().toLowerCase();
      if (M.search) {
        var hit = nodes.filter(function (n) { return (n.label + ' ' + (n.short || '')).toLowerCase().indexOf(M.search) >= 0; })[0];
        if (hit) { M.hover = hit.key; highlightCards(hit.kind === 'agent' ? hit.idx : -1); }
      }
    });
    if (searchEl) searchEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        var hits = nodes.filter(function (n) { return (n.label + ' ' + (n.short || '')).toLowerCase().indexOf(M.search) >= 0; });
        if (hits.length) { select(hits[0].key); }
      }
    });

    if (scrubEl) {
      scrubEl.addEventListener('input', function () {
        var i = Number(scrubEl.value);
        if (!M.hist.length) return;
        if (i >= M.hist.length - 1) { M.replay = null; }
        else M.replay = i;
        var h = M.hist[i] || {};
        if (scrubTEl) scrubTEl.textContent = h.t != null ? '+' + (h.t / 1000).toFixed(1) + 's' : '—';
        targetsUpdate(); updateFooter();
      });
    }
    if (liveBtn) liveBtn.addEventListener('click', function () {
      M.replay = null;
      if (scrubEl && M.hist.length) scrubEl.value = String(M.hist.length - 1);
      targetsUpdate(); updateFooter();
    });

    var png = document.getElementById('nnmPng');
    if (png) png.addEventListener('click', exportPng);
    var rec = document.getElementById('nnmRec');
    if (rec) rec.addEventListener('click', toggleRec);
    var pause = document.getElementById('nnmPause');
    if (pause) pause.addEventListener('click', function () {
      M.paused = !M.paused;
      pause.setAttribute('aria-pressed', M.paused ? 'true' : 'false');
      pause.textContent = M.paused ? '재생' : '일시정지';
      if (M.paused) { stop(); paint(performance.now() / 1000, 0.016); } else start();
      updateFooter();
    });

    document.addEventListener('keydown', function (e) {
      if (!M.open) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (M.sel) select(null); else if (!detailEl.hidden) select(null); else closeModal();
      }
      if (e.key === '/' && document.activeElement !== searchEl) { e.preventDefault(); if (searchEl) searchEl.focus(); }
    }, true);

    var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    function applyRM() {
      M.reduced = !!(mq && mq.matches);
      if (M.open) { stop(); if (M.reduced) paint(performance.now() / 1000, 0.016); else start(); }
      updateFooter();
    }
    applyRM();
    if (mq) { if (mq.addEventListener) mq.addEventListener('change', applyRM); else if (mq.addListener) mq.addListener(applyRM); }

    document.addEventListener('visibilitychange', function () {
      if (!M.open) return;
      if (document.hidden) stop(); else if (!M.paused && !M.reduced) start();
    });

    if (window.ResizeObserver) {
      var rs = new ResizeObserver(function () { if (M.open) layout(); });
      rs.observe(bodyEl);
    } else window.addEventListener('resize', function () { if (M.open) layout(); });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { fontGen++; bgLayer = null; if (M.open) layout(); });
    }
    document.addEventListener('ers:theme', api.setTheme);

    /* 에이전트 카드 ↔ 뉴런 양방향 하이라이트 */
    AGENTS.forEach(function (a, i) {
      var card = document.getElementById('agent-' + i);
      if (!card) return;
      card.addEventListener('mouseenter', function () { M.hoverCard = -2; M.hover = 'a:' + i; });
      card.addEventListener('mouseleave', function () { if (M.hover === 'a:' + i) M.hover = null; });
    });
  }

  /* ---------------------------------------------------------------- 내보내기 */
  function exportPng() {
    if (!cv) return;
    var out = document.createElement('canvas');
    out.width = cv.width; out.height = cv.height;
    var c = out.getContext('2d');
    c.fillStyle = M.theme === 'dark' ? '#05080F' : '#FFFFFF';
    c.fillRect(0, 0, out.width, out.height);
    c.drawImage(cv, 0, 0);
    var a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = 'neural-data-network.png';
    document.body.appendChild(a); a.click(); a.remove();
  }

  function toggleRec() {
    var btn = document.getElementById('nnmRec');
    if (M.rec && M.rec.state === 'recording') {
      M.rec.stop();
      return;
    }
    if (!cv.captureStream || !window.MediaRecorder) return;
    var stream = cv.captureStream(30);
    var type = window.MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
    M.recChunks = [];
    try { M.rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12000000 }); }
    catch (e) { return; }
    M.rec.ondataavailable = function (e) { if (e.data && e.data.size) M.recChunks.push(e.data); };
    M.rec.onstop = function () {
      var blob = new Blob(M.recChunks, { type: 'video/webm' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'neural-network-recording.webm';
      document.body.appendChild(a); a.click(); a.remove();
      if (btn) { btn.textContent = '녹화'; btn.setAttribute('aria-pressed', 'false'); }
      M.rec = null;
    };
    M.rec.start();
    if (btn) { btn.textContent = '녹화 중지'; btn.setAttribute('aria-pressed', 'true'); }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
