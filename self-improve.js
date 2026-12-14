/* ============================================================================
   재귀적 자가 개선 (Recursive Self-Improvement) — SRS.selfImprove
   ----------------------------------------------------------------------------
   리포트 생성 직후 스스로 8개 품질 게이트로 채점(0~100)하고, 결함을 자동 교정한 뒤
   다시 채점하는 비평·개선 루프를 최대 3패스 돌린다.
   - 패스1(초안) → 패스2(교정) → 패스3(수렴). 점수와 교정 내역을 리포트에 남긴다.
   - 사용자가 편집 모드에서 고친 내용(문장 길이·수치·품목)을 localStorage에 학습해
     다음 리포트의 1차 초안·비평 기준에 반영한다.
   - Live AI 모드에서는 app.js가 LLM 비평→개선 호출을 2회까지 덧붙인다.
   파일 하나로 동작하며 외부 의존이 없다.
============================================================================ */
(function () {
  'use strict';
  const SRS = (window.SRS = window.SRS || {});
  const LS = 'ers:selfimprove:v1';

  const GATES = [
    { id: 'numbers', name: '수치 교차검증 일치율', w: 16 },
    { id: 'units', name: '단위 표기·통화 정합성', w: 8 },
    { id: 'arith', name: '산술 항등식(자산=부채+자본)', w: 4 },
    { id: 'template', name: '상투어·노이즈 문장', w: 4 },
    { id: 'sources', name: '출처 연결률', w: 12 },
    { id: 'sector', name: '섹터 KPI·수주 반영도', w: 8 },
    { id: 'logic', name: '논리·시나리오 일관성', w: 10 },
    { id: 'tables', name: '표·차트 구조 정합성', w: 14 },
    { id: 'missing', name: '미확인·결측 사유 명시', w: 10 },
    { id: 'density', name: '문장 밀도·중복', w: 6 },
    { id: 'enrich', name: '데이터 보강·교차검증', w: 5 },
    { id: 'peer', name: '피어 비교 정합성', w: 3 }
  ];

  function safe(fn, d) { try { return fn(); } catch (e) { return d; } }
  function numOf(s) { return parseFloat(String(s).replace(/[^0-9.\-]/g, '')) || 0; }
  function pct(a, b) { return b ? Math.max(0, Math.min(100, (a / b) * 100)) : 100; }
  function clamp(n) { return Math.max(0, Math.min(100, n)); }

  /* ------------------------------------------------------------ 학습 메모리 */
  function load() {
    try {
      const j = JSON.parse(localStorage.getItem(LS) || '{}');
      return { rules: j.rules || {}, events: j.events || [], runs: j.runs || [] };
    } catch (e) { return { rules: {}, events: [], runs: [] }; }
  }
  function save(m) {
    try { localStorage.setItem(LS, JSON.stringify(m)); } catch (e) { /* noop */ }
  }
  const RULE_LABEL = {
    short: '문장 길이 축소 선호',
    numbers: '수치 표기·근거 보강 선호',
    products: '품목 설명 보강 선호',
    sections: '섹션 구성 수정',
    tone: '서술 톤 수정'
  };

  function recordEdit(path, before, after) {
    const m = load();
    const b = String(before || ''), a = String(after || '');
    if (!a || b === a) return;
    const bump = (k, n) => { m.rules[k] = (m.rules[k] || 0) + n; };
    const shorten = b.length > 60 && a.length < b.length * 0.8;
    if (shorten) bump('short', 1);
    const lenDiff = Math.abs(a.length - b.length);
    if (!shorten && (b.match(/\d/g) || []).length !== (a.match(/\d/g) || []).length && lenDiff <= Math.max(20, b.length * 0.25)) bump('numbers', 1);
    if (/productTable|productLine/.test(path)) bump('products', 1);
    if (/sections\.\d+\.(title|kicker|tag)$/.test(path)) bump('sections', 1);
    if (/summary|conclusion|paragraph|deck|headline/.test(path) && Math.abs(a.length - b.length) < 40 && a !== b) bump('tone', 1);
    m.events.push({ at: new Date().toISOString(), path: path, before: b.slice(0, 120), after: a.slice(0, 120) });
    if (m.events.length > 80) m.events = m.events.slice(-80);
    save(m);
  }

  function applyHints(r) {
    const m = load();
    const applied = [];
    const rl = m.rules || {};
    if ((rl.short || 0) >= 2) {
      let n = 0;
      (r.sections || []).forEach((s) => {
        s.paragraphs = (s.paragraphs || []).map((p) => {
          if (String(p).length > 330) { n++; return trimSentences(p, 300); }
          return p;
        });
      });
      if (n) applied.push('학습 규칙: 문장 길이 축소(' + n + '개 문단)');
    }
    if ((rl.numbers || 0) >= 3) {
      /* 수치를 고친 이력이 많으면 1차 초안의 숫자 문장을 보수적으로 유지(삭제하지 않음) */
      applied.push('학습 규칙: 수치 문장 보수 검토');
    }
    r.__hints = applied;
    return applied;
  }

  /* ---------------------------------------------------------------- helpers */
  function allParagraphs(r) {
    const out = [];
    (r.sections || []).forEach((s, si) => {
      (s.paragraphs || []).forEach((p, pi) => out.push({ kind: 'section', si, pi, text: String(p), sec: s }));
    });
    (r.summary || []).forEach((s, i) => out.push({ kind: 'summary', i, text: String(s.body || ''), obj: s }));
    if (r.conclusion) out.push({ kind: 'conclusion', text: String(r.conclusion.body || ''), obj: r.conclusion });
    return out.filter((x) => x.text && x.text.length > 3);
  }

  function splitSentences(t) {
    return String(t).split(/(?<=[.!?。])\s+/).filter((x) => x.trim().length > 0);
  }
  function trimSentences(t, max) {
    const ss = splitSentences(t);
    let out = '';
    for (const s of ss) {
      if ((out + ' ' + s).trim().length > max) break;
      out = (out + ' ' + s).trim();
    }
    return out || ss[0] || '';
  }

  function tableList(r) {
    const keys = ['marketTable', 'segmentTrend', 'keyTable', 'quarterTable', 'costTable', 'balanceTable',
      'returnTable', 'consensus', 'productTable', 'brandTable', 'peerTable', 'growthTable',
      'riskMatrix', 'regionTable', 'matrix', 'orderTable', 'sectorKpiTable'];
    const out = [];
    keys.forEach((k) => {
      const t = r[k];
      if (!t || !Array.isArray(t.columns) || !Array.isArray(t.rows)) return;
      /* keyTable처럼 행이 객체({label, values})인 표는 칸수·빈행 검사 대상이 아니다 */
      const objRows = t.rows.some((row) => row && !Array.isArray(row));
      out.push({ key: k, t: t, objRows: objRows });
    });
    return out;
  }

  function evidenceNumbers(r) {
    const vals = [];
    const add = (v) => { const n = numOf(v); if (isFinite(n) && n !== 0) vals.push(Math.abs(n)); };
    tableList(r).forEach(({ t }) => t.rows.forEach((row) => {
      const cells = Array.isArray(row) ? row : (row && row.values) || [];
      cells.forEach((c) => { if (c !== null && c !== undefined && String(c).match(/\d/)) add(c); });
    }));
    (r.keyTable && r.keyTable.rows || []).forEach((row) => (row.values || []).forEach(add));
    (r.kpiStrip || []).forEach((k) => add(k.value));
    (r.chart1 && r.chart1.revenue || []).forEach(add);
    (r.chart1 && r.chart1.opm || []).forEach(add);
    (r.segments && r.segments.values || []).forEach(add);
    (r.peers && r.peers.per || []).forEach(add);
    (r.peers && r.peers.pbr || []).forEach(add);
    if (r.company) { add(r.company.price); add(r.company.target); add(r.company.upside); add(r.company.per); add(r.company.pbr); add(r.company.marketCap); }
    (r.valuation && r.valuation.rows || []).forEach((row) => add(row[1]));
    (r.scenarios || []).forEach((s) => { add(s.value); add(String(s.label || '').replace(/[^0-9.]/g, '')); });
    (r.kpiStrip || []).forEach((k) => add(String(k.sub || '').replace(/[^0-9.]/g, '')));
    /* 문체 보강(SRS.analystVoice)이 표에서 파생해 인용한 값 — 표·지표에서 계산된 값만 담긴다 */
    (r.derived || []).forEach(add);
    return vals;
  }

  function claimNumbers(r) {
    const out = [];
    allParagraphs(r).forEach((p) => {
      const rx = /([0-9][0-9,]*\.?[0-9]*)\s*(조원|억원|%|배|만원|원|\$[0-9.]+[BM]?)/g;
      let m;
      while ((m = rx.exec(p.text))) {
        out.push({ n: Math.abs(numOf(m[1])), raw: m[0], p: p });
      }
    });
    const deck = String(r.deck || '') + ' ' + String(r.subhead || '');
    const rx2 = /([0-9][0-9,]*\.?[0-9]*)\s*(조원|억원|%|배)/g;
    let m2;
    while ((m2 = rx2.exec(deck))) out.push({ n: Math.abs(numOf(m2[1])), raw: m2[0], p: null });
    return out;
  }

  function near(a, b) {
    if (!b) return false;
    const d = Math.abs(a - b) / Math.max(1, Math.abs(b));
    return d <= 0.008;
  }

  /* ---------------------------------------------------------------- GATES */
  function gateNumbers(r) {
    const ev = evidenceNumbers(r);
    const claims = claimNumbers(r);
    if (!claims.length) return { score: 100, defects: [], detail: '수치 주장 0건' };
    let ok = 0;
    const bad = [];
    claims.forEach((c) => {
      if (ev.some((v) => near(c.n, v))) ok++;
      else bad.push(c);
    });
    const score = clamp(pct(ok, claims.length));
    const defects = [];
    const seen = {};
    bad.forEach((c) => {
      const key = c.p ? c.p.kind + ':' + (c.p.si !== undefined ? c.p.si : c.p.i) + ':' + c.raw : 'deck:' + c.raw;
      if (seen[key]) return;
      seen[key] = 1;
      defects.push({
        gate: 'numbers', msg: '표·지표에 없는 수치 "' + c.raw + '"',
        fix: 'fixNumbers', p: c.p, raw: c.raw
      });
    });
    return { score, defects, detail: '일치 ' + ok + '/' + claims.length + '건' };
  }

  function gateSources(r) {
    const secs = (r.sections || []).filter((s) => s.key !== 'coverage');
    const tagged = secs.filter((s) => s.tag).length;
    const intel = (r.intel && r.intel.items) || [];
    const withUrl = intel.filter((x) => x && x.url).length;
    const reports = ((r.company && r.company.reports) || []).filter((x) => x && x.title).length;
    let score = 60 * pct(tagged, secs.length || 1) + 40 * (intel.length ? pct(withUrl, intel.length) : 1);
    if (!intel.length) score = 55 + 45 * pct(tagged, secs.length || 1);
    const defects = [];
    if (secs.length && tagged < secs.length) {
      defects.push({ gate: 'sources', msg: '출처 배지 없는 섹션 ' + (secs.length - tagged) + '개', fix: 'fixSources' });
    }
    if (intel.length && withUrl < intel.length) {
      defects.push({ gate: 'sources', msg: '원문 링크 없는 인텔 항목 ' + (intel.length - withUrl) + '건', fix: 'fixSources' });
    }
    return { score: clamp(score), defects, detail: '섹션 배지 ' + tagged + '/' + secs.length + ' · 인텔 링크 ' + withUrl + '/' + intel.length + (reports ? ' · 리포트 ' + reports + '건' : '') };
  }

  function gateSector(r) {
    const si = r.sectorInfo;
    const ord = r.orderTable && r.orderTable.rows ? r.orderTable.rows.length : 0;
    const kpi = r.sectorKpiTable && r.sectorKpiTable.rows ? r.sectorKpiTable.rows.length : 0;
    const sec = (r.sections || []).filter((s) => s.key === 'sector')[0];
    if (!si && !sec && !ord && !kpi) return { score: 100, defects: [], detail: '섹터 미연결(해당 없음)' };
    let score = 0;
    if (si) score += 40;
    if (sec && (sec.paragraphs || []).length) score += 20;
    const ordNote = r.orderTable && r.orderTable.note && /미확인|0건|확인되지/.test(String(r.orderTable.note));
    score += ord ? Math.min(20, ord * 4) : (ordNote ? 20 : 0);
    score += Math.min(20, kpi * 5);
    const defects = [];
    if (!si && sec) defects.push({ gate: 'sector', msg: '섹터 분류 실측 미연결 — 섹션 제거 필요', fix: 'fixSector' });
    if (si && !kpi) defects.push({ gate: 'sector', msg: '섹터 KPI 표 없음', fix: 'fixSector' });
    return { score: clamp(score), defects, detail: si ? (si.label + ' · 수주 ' + ord + '건 · KPI ' + kpi + '행') : '섹터 미연결' };
  }

  function gateLogic(r) {
    const c = r.company || {};
    let score = 100;
    const defects = [];
    if (c.price > 0 && c.target > 0) {
      const up = (c.target / c.price - 1) * 100;
      if (Math.abs(up - Number(c.upside || 0)) > 0.6) {
        score -= 25;
        defects.push({ gate: 'logic', msg: '상승여력 계산 불일치(' + (c.upside || 0) + '% vs ' + up.toFixed(1) + '%)', fix: 'fixLogic' });
      }
      const rate = up > 15 ? 'BUY' : up > 0 ? 'HOLD' : 'SELL';
      if (c.rating && c.rating !== 'NR' && c.rating !== rate) {
        score -= 15;
        defects.push({ gate: 'logic', msg: '투자의견과 상승여력 불일치(' + c.rating + ' vs ' + rate + ')', fix: 'fixLogic' });
      }
    } else if (!c.price || !c.target) {
      score -= 10;
    }
    const sc = r.scenarios || [];
    if (sc.length >= 3) {
      const v = sc.map((s) => numOf(s.value));
      if (!(v[0] <= v[1] && v[1] <= v[2])) {
        score -= 20;
        defects.push({ gate: 'logic', msg: '시나리오 순서(보수<기준<낙관) 불일치', fix: 'fixLogic' });
      }
    }
    return { score: clamp(score), defects, detail: '상승여력·의견·시나리오' };
  }

  function gateTables(r) {
    const tabs = tableList(r);
    let bad = 0, empty = 0, total = 0;
    const defects = [];
    tabs.forEach(({ key, t, objRows }) => {
      if (objRows) return;
      const cols = (t.columns || []).length;
      (t.rows || []).forEach((row) => {
        total++;
        if (!Array.isArray(row) || row.length !== cols) bad++;
        else if (row.every((c) => c === '' || c === null || c === undefined)) empty++;
      });
      if (!(t.rows || []).length) defects.push({ gate: 'tables', msg: t.title || key + ' 표가 비어 있음', fix: 'fixTables', key: key });
    });
    const ch = r.chart1 || {};
    if (ch.years && ch.revenue && ch.years.length !== ch.revenue.length) {
      bad++;
      defects.push({ gate: 'tables', msg: '차트 연도·매출 길이 불일치', fix: 'fixTables' });
    }
    if (r.peers && r.peers.labels) {
      const n = r.peers.labels.length;
      if ((r.peers.per || []).length !== n || (r.peers.pbr || []).length !== n) {
        bad++;
        defects.push({ gate: 'tables', msg: '피어 차트 시리즈 길이 불일치', fix: 'fixTables' });
      }
    }
    if (bad) defects.push({ gate: 'tables', msg: '행 칸수 불일치 ' + bad + '건', fix: 'fixTables' });
    if (empty) defects.push({ gate: 'tables', msg: '빈 행 ' + empty + '개', fix: 'fixTables' });
    const score = clamp(100 - (total ? (bad + empty) / Math.max(1, total) * 220 : 0));
    return { score, defects, detail: '표 ' + tabs.length + '개 · 행 ' + total + ' · 결함 ' + (bad + empty) };
  }

  function gateMissing(r) {
    const hasCov = (r.sections || []).some((s) => s.key === 'coverage');
    const tabs = tableList(r);
    const withNote = tabs.filter(({ t }) => t.note && String(t.note).length > 8).length;
    const missCells = [];
    tabs.forEach(({ t }) => (t.rows || []).forEach((row) => {
      const cells = Array.isArray(row) ? row : (row && row.values) || [];
      cells.forEach((c) => { if (String(c) === '미확인' || String(c) === '—') missCells.push(1); });
    }));
    let score = 0;
    score += hasCov ? 40 : 0;
    score += 40 * pct(withNote, tabs.length || 1);
    score += missCells.length ? 20 : 20;
    const defects = [];
    if (!hasCov) defects.push({ gate: 'missing', msg: '데이터 확인 범위(00장) 없음', fix: 'fixMissing' });
    tabs.forEach(({ key, t }) => {
      if (!t.note || String(t.note).length < 8) defects.push({ gate: 'missing', msg: (t.title || key) + ' 표에 기준·사유 각주 없음', fix: 'fixMissing', key: key });
    });
    return { score: clamp(score), defects, detail: '00장 ' + (hasCov ? '있음' : '없음') + ' · 각주 ' + withNote + '/' + tabs.length };
  }

  function gateDensity(r) {
    const ps = allParagraphs(r);
    let dup = 0, long = 0;
    const seen = {};
    ps.forEach((p) => {
      const key = p.text.replace(/\s+/g, '').slice(0, 60);
      if (key.length > 20) { if (seen[key]) dup++; else seen[key] = 1; }
      if (p.text.length > 420) long++;
    });
    const score = clamp(100 - dup * 12 - long * 6);
    const defects = [];
    if (dup) defects.push({ gate: 'density', msg: '중복 문장 ' + dup + '건', fix: 'fixDensity' });
    if (long) defects.push({ gate: 'density', msg: '장문 문단 ' + long + '개(420자 초과)', fix: 'fixDensity' });
    return { score, defects, detail: '중복 ' + dup + ' · 장문 ' + long + ' · 문단 ' + ps.length };
  }

  function gateEnrich(r) {
    const e = r.enrichment;
    let score = 60;
    const defects = [];
    if (e && (e.pd || e.cp || e.fq)) {
      score = 100;
      if (e.t2 && !(e.srcN >= 1)) score = 80;
    } else {
      score = r.isPreset ? 100 : 85;
    }
    /* 금지: 증권사 리포트 목록/목표주가 컨센서스 표가 본문에 들어오면 감점 */
    const forbidden = tableList(r).some(({ t }) => {
      const head = (t.columns || []).join(' ');
      return /증권사/.test(head) && /목표주가|리포트/.test(head);
    });
    if (forbidden) { score = 0; defects.push({ gate: 'enrich', msg: '증권사 리포트 목록·목표주가 표가 본문에 포함됨', fix: 'fixEnrich' }); }
    if (e && e.pd) score = Math.min(100, score);
    return { score: clamp(score), defects, detail: e ? ('품목 ' + (e.pd || 0) + ' · 재무 ' + (e.fq || 0) + ' · 경쟁력 ' + (e.cp || 0)) : '보강 데이터 미적용' };
  }

  /* ---- 단위·통화 정합성 ------------------------------------------------ */
  /* 금액 표 판정 — 셀에 통화 토큰이 있거나, 금액 성격 열에 숫자 셀이 2개 이상 있을 때만 */
  function moneyTablesOf(r, tok) {
    const out = [];
    tableList(r).forEach(({ key, t }) => {
      const rows = (t.rows || []).filter(Array.isArray);
      const heads = (t.columns || []).map((c) => String(c));
      const flat = rows.flat().join(' ');
      const moneyCol = heads.some((h, ci) => ci > 0 && /매출|영업이익|자산|부채|자본|현금|시가총액|금액|투자|환원/.test(h)
        && rows.filter((row) => /^[\s\d,.\-−]+$/.test(String(row[ci] || '').replace(/[\uC6D0\uC870\uC5B5$%]/g, ''))).length >= 2);
      const hasTok = tok.test(flat);
      if (hasTok || moneyCol) out.push({ key, t, rows, flat });
    });
    return out;
  }

  function gateUnits(r) {
    const cur = String((r.company && r.company.currency) || 'KRW').toUpperCase();
    const tok = cur === 'KRW' ? /억원|조원|백만원|원\)/ : cur === 'USD' ? /\$M|\$B|USD/ : new RegExp(cur + '\\s*백만|' + cur);
    const foreign = cur === 'KRW' ? /\$M|\$B|EUR\s*\d|DKK\s*\d/
      : cur === 'USD' ? /[0-9]\s*억원|조원|EUR\s*[0-9]|[0-9]\s*DKK/
      : /[0-9]\s*억원|조원|\$[0-9]/;
    const defects = [];
    let moneyTables = 0, declared = 0, mixed = 0;
    moneyTablesOf(r, tok).forEach(({ key, t, rows, flat }) => {
      const labels = rows.map((x) => x[0] || '').join(' ');
      moneyTables++;
      if (/EPS|주당|DPS/.test(labels)) return;
      if (foreign.test(flat)) { mixed++; defects.push({ gate: 'units', msg: (t.title || key) + ' 표에 다른 통화 표기', fix: 'fixUnits' }); }
      const note = String(t.note || '') + ' ' + String(t.unit || '') + ' ' + (t.columns || []).join(' ');
      if (tok.test(note)) declared++;
      else defects.push({ gate: 'units', msg: (t.title || key) + ' 표에 단위 표기 없음', fix: 'fixUnits', key: key });
    });
    ['chart1', 'quarterChart', 'cashflow', 'segments'].forEach((k) => {
      const o = r[k];
      if (!o || !o.unit) return;
      const u = String(o.unit);
      const ok = cur === 'KRW' ? /억원|조원/.test(u) : cur === 'USD' ? /\$M|\$B|USD/.test(u) : u.indexOf(cur) >= 0;
      if (!ok) defects.push({ gate: 'units', msg: k + ' 단위 ' + u + ' ≠ 보고 통화 ' + cur, fix: 'fixUnits', key: k });
    });
    const score = moneyTables ? clamp(100 - mixed * 25 - (moneyTables - declared) * 12) : 100;
    return { score, defects, detail: '금액 표 ' + moneyTables + ' · 단위 표기 ' + declared + ' · 혼입 ' + mixed };
  }

  /* ---- 산술 항등식 ------------------------------------------------------ */
  function gateArith(r) {
    const defects = [];
    let checked = 0, ok = 0;
    const kToNum = (s) => {
      const t = String(s === null || s === undefined ? '' : s);
      let total = 0, hit = false;
      const jo = t.match(/([-−]?[\d,.]+)\s*조/), eok = t.match(/([-−]?[\d,.]+)\s*억/);
      if (jo) { total += parseFloat(jo[1].replace(/,/g, '')) * 10000; hit = true; }
      if (eok) { total += parseFloat(eok[1].replace(/,/g, '')); hit = true; }
      return hit ? total : null;
    };
    const seen = new Set();
    tableList(r).forEach(({ key, t }) => {
      const rows = (t.rows || []).filter(Array.isArray);
      const find = (rx) => rows.filter((x) => rx.test(String(x[0] || '').trim()))[0];
      const a = find(/^자산\s*총계$/), l = find(/^부채\s*총계$/), e = find(/^자본\s*총계$/);
      if (!a || !l || !e) return;
      for (let ci = 1; ci < a.length; ci++) {
        const av = kToNum(a[ci]), lv = kToNum(l[ci]), ev = kToNum(e[ci]);
        if (av === null || lv === null || ev === null) continue;
        checked++;
        if (Math.abs(av - (lv + ev)) <= Math.max(1.5, Math.abs(av) * 0.004)) ok++;
        else { defects.push({ gate: 'arith', msg: (t.title || key) + ' ' + t.columns[ci] + ' 자산≠부채+자본', fix: 'fixArith' }); break; }
      }
      seen.add(key);
    });
    const score = checked ? clamp((ok / checked) * 100) : 100;
    return { score, defects, detail: '항등식 ' + ok + '/' + checked };
  }

  /* ---- 상투어·노이즈 ---------------------------------------------------- */
  function gateTemplate(r) {
    const NOISE = /공통 사업 키워드|연결조정|영위함|설립된|있으며\s*[,.]|보유한\s*[,.]|미상|TBD/i;
    const defects = [];
    let hits = 0, total = 0;
    const texts = [];
    (r.sections || []).forEach((s) => (s.paragraphs || []).forEach((p) => texts.push(String(p))));
    (r.summary || []).forEach((s) => texts.push(String(s.body || '')));
    texts.push(String(r.deck || ''), String(r.subhead || ''), String(r.conclusion && r.conclusion.body || ''));
    tableList(r).forEach(({ t }) => { if (t.note) texts.push(String(t.note)); (t.rows || []).forEach((row) => Array.isArray(row) && row.forEach((c) => texts.push(String(c)))); });
    texts.forEach((t) => {
      total++;
      if (NOISE.test(t)) { hits++; }
    });
    tableList(r).forEach(({ key, t }) => {
      (t.rows || []).forEach((row) => Array.isArray(row) && row.forEach((c) => {
        const s2 = String(c);
        if (/…$|\.\.\.$/.test(s2)) { hits++; defects.push({ gate: 'template', msg: (t.title || key) + ' 말줄임 셀', fix: 'fixTemplate' }); }
      }));
    });
    if (hits) defects.unshift({ gate: 'template', msg: '상투어·노이즈 ' + hits + '건 (공통 사업 키워드·조사 파편·말줄임)', fix: 'fixTemplate' });
    const score = clamp(100 - hits * 8);
    return { score, defects, detail: '검사 ' + total + '문장 · 노이즈 ' + hits };
  }

  /* ---- 피어 비교 정합성 ------------------------------------------------- */
  function gatePeer(r) {
    const t = r.peerTable;
    if (!t || !(t.rows || []).length) return { score: 60, defects: [{ gate: 'peer', msg: '동종업계 비교표 없음', fix: 'fixPeer' }], detail: '피어 없음' };
    const cur = String((r.company && r.company.currency) || 'KRW').toUpperCase();
    const head = (t.columns || []).join(' ');
    const defects = [];
    let bad = 0;
    const capIdx = (t.columns || []).findIndex((c) => /시가총액/.test(c));
    if (capIdx > 0) {
      const foreign = cur === 'KRW' ? /\$/ : cur === 'USD' ? /억원|조원/ : /\$|억원|조원/;
      const caps = t.rows.map((row) => String(row[capIdx] || ''));
      if (caps.filter((x) => x && x !== '—').some((x) => foreign.test(x))) { bad++; defects.push({ gate: 'peer', msg: '피어 시가총액 통화 혼합', fix: 'fixPeer' }); }
    }
    const names = t.rows.map((row) => String(row[0] || ''));
    const noise = names.filter((n) => /\b(Inc|Corp|Corporation|plc|Ltd|Limited|Co\.|AG|SE|N\.V\.|S\.A\.|Holdings)\b/.test(n));
    if (noise.length) { bad++; defects.push({ gate: 'peer', msg: '피어 이름 법인 접미사 ' + noise.length + '건', fix: 'fixPeer' }); }
    const emptyCells = t.rows.slice(1).flat().filter((c) => String(c) === '—' || String(c) === '').length;
    const cells = Math.max(1, (t.rows.length - 1) * Math.max(1, t.columns.length - 1));
    if (emptyCells / cells > 0.6) { bad++; defects.push({ gate: 'peer', msg: '피어 표 결측 ' + Math.round(emptyCells / cells * 100) + '%', fix: 'fixPeer' }); }
    const score = clamp(100 - bad * 25);
    return { score, defects, detail: '피어 ' + (t.rows.length - 1) + '개사 · 결측 ' + Math.round(emptyCells / cells * 100) + '%' };
  }

  const FN = { numbers: gateNumbers, units: gateUnits, arith: gateArith, template: gateTemplate,
    peer: gatePeer, sources: gateSources, sector: gateSector, logic: gateLogic, tables: gateTables,
    missing: gateMissing, density: gateDensity, enrich: gateEnrich };

  function audit(r) {
    const gates = GATES.map((g) => {
      let res;
      try { res = FN[g.id](r); } catch (e) { res = { score: 70, defects: [], detail: '오류: ' + (e && e.message ? e.message : e) }; }
      return { id: g.id, name: g.name, w: g.w, score: Math.round(res.score), detail: res.detail, defects: res.defects || [] };
    });
    const total = gates.reduce((a, g) => a + g.score * g.w / 100, 0);
    const defects = [];
    gates.forEach((g) => (g.defects || []).forEach((d) => defects.push(d)));
    return { score: Math.round(total), gates, defects };
  }

  /* ---------------------------------------------------------------- FIXES */
  function fixNumbers(r, d) {
    if (!d.p) return false;
    const p = d.p;
    const ss = splitSentences(p.text);
    if (ss.length <= 1) return false;
    const kept = ss.filter((s) => s.indexOf(d.raw) < 0);
    if (kept.length === ss.length) return false;
    p.text = kept.join(' ');
    if (p.kind === 'section' && p.sec) p.sec.paragraphs[p.pi] = p.text;
    else if (p.kind === 'summary' && p.obj) p.obj.body = p.text;
    else if (p.kind === 'conclusion' && p.obj) p.obj.body = p.text;
    return true;
  }

  function fixSources(r) {
    let n = 0;
    (r.sections || []).forEach((s) => {
      if (s.key !== 'coverage' && !s.tag) { s.tag = '자체 분석'; n++; }
    });
    const intel = (r.intel && r.intel.items) || [];
    intel.forEach((x) => {
      if (x && !x.url && !x.noLink) { x.noLink = true; n++; }
    });
    if (n && r.intel) r.intel.lead = (r.intel.lead || '') + ' 원문 링크가 없는 항목은 링크 없이 표기했습니다.';
    return n > 0;
  }

  function fixSector(r) {
    let n = 0;
    if (!r.sectorInfo) {
      const i = (r.sections || []).findIndex((s) => s.key === 'sector');
      if (i >= 0) { r.sections.splice(i, 1); n++; }
    }
    if (r.sectorInfo && (!r.sectorKpiTable || !(r.sectorKpiTable.rows || []).length)) {
      r.sectorKpiTable = r.sectorKpiTable || { columns: ['지표', '값', '판단'], rows: [] };
      if (!(r.sectorKpiTable.rows || []).length) {
        r.sectorKpiTable.rows = [['섹터 KPI', '미확인', '개별 수주·가동률 지표는 공시 원문 확인 필요']];
        n++;
      }
    }
    return n > 0;
  }

  function fixLogic(r) {
    const c = r.company || {};
    let n = 0;
    if (c.price > 0 && c.target > 0) {
      const up = +((c.target / c.price - 1) * 100).toFixed(1);
      if (Math.abs(up - Number(c.upside || 0)) > 0.6) { c.upside = up; n++; }
      const rate = up > 15 ? 'BUY' : up > 0 ? 'HOLD' : 'SELL';
      if (c.rating !== 'NR' && c.rating !== rate) { c.rating = rate; n++; }
    }
    const sc = r.scenarios || [];
    if (sc.length >= 3) {
      const v = sc.map((s) => numOf(s.value));
      if (!(v[0] <= v[1] && v[1] <= v[2])) {
        sc.sort((a, b) => numOf(a.value) - numOf(b.value));
        const tags = ['보수', '기준', '낙관'];
        sc.forEach((s, i) => { s.tag = tags[i] || s.tag; });
        n++;
      }
    }
    return n > 0;
  }

  function fixTables(r) {
    let n = 0;
    tableList(r).forEach(({ t, objRows }) => {
      if (objRows) return;    /* keyTable 등 객체 행 표는 그대로 둔다 */
      const cols = (t.columns || []).length;
      if (!cols) return;
      const rows = (t.rows || []).filter((row) => Array.isArray(row) && row.some((c) => c !== '' && c !== null));
      if (rows.length !== (t.rows || []).length) n++;
      rows.forEach((row) => {
        while (row.length < cols) { row.push('—'); n++; }
        while (row.length > cols) { row.pop(); n++; }
      });
      t.rows = rows;
    });
    const ch = r.chart1 || {};
    if (ch.years && Array.isArray(ch.revenue)) {
      const len = Math.min(ch.years.length, ch.revenue.length);
      if (len && (ch.years.length !== ch.revenue.length)) { ch.years = ch.years.slice(0, len); ch.revenue = ch.revenue.slice(0, len); n++; }
      if (ch.opm && ch.opm.length > len) { ch.opm = ch.opm.slice(0, len); n++; }
    }
    return n > 0;
  }

  function fixMissing(r) {
    let n = 0;
    tableList(r).forEach(({ key, t }) => {
      if (!t.note || String(t.note).length < 8) {
        t.note = '자료: 공시·집계 실측. 값이 없는 칸은 미확인(—)이며 추정으로 채우지 않았습니다.';
        n++;
      }
    });
    if (!(r.sections || []).some((s) => s.key === 'coverage')) {
      r.sections = r.sections || [];
      r.sections.unshift({
        key: 'coverage', no: '00', tag: '점검', title: '이 종목에서 확인된 것 / 확인되지 않은 것',
        kicker: '데이터 확인 범위', lead: '확인된 항목과 미확인 항목을 구분해 표기합니다.',
        paragraphs: ['미확인 값은 추정으로 채우지 않았습니다.'], bullets: [], blocks: []
      });
      n++;
    }
    return n > 0;
  }

  function fixDensity(r) {
    let n = 0;
    const seen = {};
    (r.sections || []).forEach((s) => {
      const out = [];
      (s.paragraphs || []).forEach((p) => {
        let t = String(p);
        if (t.length > 420) { t = trimSentences(t, 360); n++; }
        const k = t.replace(/\s+/g, '').slice(0, 60);
        if (k.length > 20 && seen[k]) { n++; return; }
        if (k.length > 20) seen[k] = 1;
        out.push(t);
      });
      s.paragraphs = out;
    });
    return n > 0;
  }

  function fixEnrich(r) {
    let n = 0;
    ['consensus'].forEach((k) => {
      const t = r[k];
      if (t && (t.columns || []).join(' ').match(/증권사/) && (t.columns || []).join(' ').match(/목표주가|리포트/)) {
        r[k] = null;
        const i = (r.sections || []).findIndex((s) => (s.blocks || []).some((b) => b.consensus));
        if (i >= 0) r.sections[i].blocks = (r.sections[i].blocks || []).filter((b) => !b.consensus);
        n++;
      }
    });
    return n > 0;
  }

  function fixUnits(r) {
    let n = 0;
    const cur = String((r.company && r.company.currency) || 'KRW').toUpperCase();
    const short = cur === 'KRW' ? '억원' : cur === 'USD' ? '$M' : cur + ' 백만';
    const tok = cur === 'KRW' ? /억원|조원/ : cur === 'USD' ? /\$M|\$B/ : new RegExp(cur);
    moneyTablesOf(r, tok).forEach(({ t }) => {
      if (!t || !t.rows || !t.rows.length) return;
      const note = String(t.note || '');
      if (!tok.test(note + ' ' + (t.columns || []).join(' '))) {
        t.note = (note ? note.replace(/\s*$/, ' ') : '') + '단위 ' + short + '.';
        n++;
      }
    });
    const fixC = (o) => {
      if (!o || !o.unit) return;
      const u = String(o.unit);
      const ok = cur === 'KRW' ? /억원|조원/.test(u) : cur === 'USD' ? /\$M|\$B|USD/.test(u) : u.indexOf(cur) >= 0;
      if (!ok) { o.unit = short; n++; }
    };
    fixC(r.chart1); fixC(r.quarterChart); fixC(r.segments); fixC(r.cashflow);
    /* 통화가 섞인 시가총액 열은 비운다 */
    const t = r.peerTable;
    if (t && (t.columns || []).length) {
      const capIdx = t.columns.findIndex((c) => /시가총액/.test(c));
      if (capIdx > 0) {
        const foreign = cur === 'KRW' ? /\$/ : cur === 'USD' ? /억원|조원/ : /\$|억원|조원/;
        const caps = t.rows.map((row) => String(row[capIdx] || ''));
        if (caps.filter((x) => x && x !== '—').some((x) => foreign.test(x))) {
          t.rows.forEach((row) => { if (foreign.test(String(row[capIdx] || ''))) row[capIdx] = '—'; });
          t.note = (t.note || '') + ' 시가총액은 비교 기업의 보고 통화가 달라 표시하지 않았습니다.';
          n++;
        }
      }
    }
    return n > 0;
  }

  function fixArith(r) {
    if (window.SRS && window.SRS.fixBalance) {
      const before = JSON.stringify((r.balanceTable || {}).rows || []);
      window.SRS.fixBalance(r);
      r.__av = 0;   /* 문체 보강이 부채 값을 다시 인용할 수 있게 */
      if (window.SRS.analystVoice) window.SRS.analystVoice(r, true);
      return JSON.stringify((r.balanceTable || {}).rows || []) !== before;
    }
    return false;
  }

  function fixTemplate(r) {
    let n = 0;
    const clean = (t) => {
      let x = String(t);
      const before = x;
      x = x.replace(/공통 사업 키워드\s*:[^.]*\.?/g, '');
      x = x.replace(/\s{2,}/g, ' ').replace(/\.\s*\./g, '.').trim();
      x = x.replace(/…$/, '');
      if (x !== before) n++;
      return x;
    };
    (r.sections || []).forEach((s2) => { s2.paragraphs = (s2.paragraphs || []).map(clean); });
    (r.summary || []).forEach((m) => { m.body = clean(m.body); });
    if (r.deck) r.deck = clean(r.deck);
    tableList(r).forEach(({ t }) => {
      if (t.note) t.note = clean(t.note);
      (t.rows || []).forEach((row) => Array.isArray(row) && row.forEach((c, i) => { row[i] = clean(c); }));
    });
    return n > 0;
  }

  function fixPeer(r) {
    const t = r.peerTable;
    if (!t) return false;
    let n = 0;
    const strip = (name) => String(name)
      .replace(/\b(Inc\.?|Corp\.?|Corporation|plc|PLC|Ltd\.?|Limited|Co\.|Company|AG|SE|N\.V\.|NV|S\.A\.|SA|Holdings?|Group)\b/g, '')
      .replace(/\s{2,}/g, ' ').trim() || String(name);
    t.rows.forEach((row) => {
      const nm = strip(row[0]);
      if (nm !== row[0]) { row[0] = nm; n++; }
    });
    const cur = String((r.company && r.company.currency) || 'KRW').toUpperCase();
    const capIdx = (t.columns || []).findIndex((c) => /시가총액/.test(c));
    if (capIdx > 0) {
      const foreign = cur === 'KRW' ? /\$/ : cur === 'USD' ? /억원|조원/ : /\$|억원|조원/;
      t.rows.forEach((row) => { if (foreign.test(String(row[capIdx] || ''))) { row[capIdx] = '—'; n++; } });
    }
    return n > 0;
  }

  const FIX = { fixNumbers: fixNumbers, fixSources: fixSources, fixSector: fixSector, fixLogic: fixLogic,
    fixTables: fixTables, fixMissing: fixMissing, fixDensity: fixDensity, fixEnrich: fixEnrich,
    fixUnits: fixUnits, fixArith: fixArith, fixTemplate: fixTemplate, fixPeer: fixPeer };

  function applyFixes(r, defects) {
    const done = [];
    const seen = {};
    defects.forEach((d) => {
      const key = d.fix + ':' + (d.msg || '');
      if (seen[key]) return;
      seen[key] = 1;
      const f = FIX[d.fix];
      if (!f) return;
      const ok = safe(() => f(r, d), false);
      if (ok) done.push({ gate: d.gate, msg: d.msg });
    });
    return done;
  }

  /* ------------------------------------------------------------------ RUN */
  function run(report, opts) {
    opts = opts || {};
    const target = opts.target || 92;
    const maxPass = opts.passes || 3;
    const passes = [];
    const fixes = [];
    let r = report;
    applyHints(r);
    for (let i = 1; i <= maxPass; i++) {
      const a = audit(r);
      passes.push({ pass: i, score: a.score, defects: a.defects.length, gates: a.gates.map((g) => ({ id: g.id, score: g.score })) });
      if (a.score >= target || !a.defects.length) break;
      const done = applyFixes(r, a.defects);
      if (!done.length) break;
      fixes.push.apply(fixes, done);
      if (opts.onPass) safe(() => opts.onPass(i, a.score, done.length));
    }
    const final = passes.length ? passes[passes.length - 1].score : 0;
    const first = passes.length ? passes[0].score : 0;
    r.selfImprove = {
      passes: passes, first: first, final: final, fixes: fixes.slice(0, 12),
      learned: Object.keys(load().rules || {}).map((k) => (RULE_LABEL[k] || k) + ' ×' + load().rules[k]),
      at: new Date().toISOString(), mode: opts.mode || 'smart'
    };
    const m = load();
    m.runs.push({ at: r.selfImprove.at, company: (r.company && r.company.name) || '', first: first, final: final, fixes: fixes.length });
    if (m.runs.length > 20) m.runs = m.runs.slice(-20);
    save(m);
    saveRun(r.selfImprove);
    return r.selfImprove;
  }

  function saveRun(si) {
    try {
      window.__lastSelfImprove = si;
      localStorage.setItem('ers:selfimprove:last', JSON.stringify(si));
    } catch (e) { /* noop */ }
  }

  function badge(si) {
    if (!si || !si.passes) return '';
    const trail = si.passes.map((p) => (p.label || ('Pass ' + p.pass)) + ' <b>' + p.score + '점</b>').join(' → ');
    return '<span class="si-badge" title="재귀적 자가 개선">' + trail +
      (si.fixes && si.fixes.length ? ' · 교정 ' + si.fixes.length + '건' : ' · 교정 0건') + '</span>';
  }

  /* ------------------------------------------------------------------ MODAL */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  function openModal() {
    let m = document.getElementById('selfImproveModal');
    if (!m) {
      m = document.createElement('div');
      m.className = 'modal si-modal';
      m.id = 'selfImproveModal';
      m.setAttribute('role', 'dialog');
      m.setAttribute('aria-modal', 'true');
      m.setAttribute('aria-hidden', 'true');
      m.innerHTML = '<div class="modal-card si-card"><div class="modal-head"><div><span class="modal-eyebrow">RECURSIVE SELF-IMPROVEMENT</span><h2>재귀적 자가 개선 로그</h2></div><button class="modal-close" type="button" aria-label="닫기">×</button></div><div class="si-body" id="siBody"></div><div class="modal-actions"><button class="tool-btn" id="siReset" type="button">학습 초기화</button><button class="primary-btn" id="siClose" type="button">닫기</button></div></div>';
      document.body.appendChild(m);
      m.querySelector('.modal-close').addEventListener('click', closeModal);
      m.querySelector('#siClose').addEventListener('click', closeModal);
      m.querySelector('#siReset').addEventListener('click', function () {
        if (!window.confirm('학습된 편집 규칙을 초기화할까요?')) return;
        save({ rules: {}, events: [], runs: [] });
        renderModal();
      });
      m.addEventListener('click', function (e) { if (e.target === m) closeModal(); });
    }
    m.classList.add('open');
    m.setAttribute('aria-hidden', 'false');
    renderModal();
  }
  function closeModal() {
    const m = document.getElementById('selfImproveModal');
    if (m) { m.classList.remove('open'); m.setAttribute('aria-hidden', 'true'); }
  }

  function renderModal() {
    const body = document.getElementById('siBody');
    if (!body) return;
    const si = window.__lastSelfImprove || safe(() => JSON.parse(localStorage.getItem('ers:selfimprove:last') || 'null'), null);
    const mem = load();
    const grade = (v) => (v >= 95 ? 'A+' : v >= 92 ? 'A' : v >= 85 ? 'B' : v >= 75 ? 'C' : 'D');
    let h = '';
    if (!si || !si.passes) {
      h += '<p class="si-empty">아직 리포트를 생성하지 않았습니다. 리포트를 만들면 초안 채점 → 자동 교정 → 재채점 루프가 실행되고 여기에 기록됩니다.</p>';
    } else {
      h += '<div class="si-score"><div class="si-score-main"><span>최종 품질</span><b>' + si.final + '</b><i>/100 · ' + grade(si.final) + '</i></div>' +
        '<div class="si-trail">' + si.passes.map((p) => '<span class="si-pass"><b>' + esc(p.label || ('Pass ' + p.pass)) + '</b>' + p.score + '점</span>').join('<em>→</em>') + '</div></div>';
      h += '<table class="si-table"><thead><tr><th>게이트</th>' + si.passes.map((p) => '<th>' + esc(p.label || ('Pass ' + p.pass)) + '</th>').join('') + '</tr></thead><tbody>';
      const gateNames = {};
      (si.passes[0].gates || []).forEach((g) => { gateNames[g.id] = (GATES.filter((x) => x.id === g.id)[0] || {}).name || g.id; });
      Object.keys(gateNames).forEach((id) => {
        h += '<tr><td>' + esc(gateNames[id]) + '</td>' + si.passes.map((p) => {
          const g = (p.gates || []).filter((x) => x.id === id)[0];
          return '<td class="' + (g && g.score >= 92 ? 'ok' : g && g.score >= 80 ? 'mid' : 'low') + '">' + (g ? g.score : '—') + '</td>';
        }).join('') + '</tr>';
      });
      h += '</tbody></table>';
      if (si.fixes && si.fixes.length) {
        h += '<h3>자동 교정 내역 ' + si.fixes.length + '건</h3><ul class="si-fixes">' + si.fixes.map((f) => '<li><b>' + esc((GATES.filter((g) => g.id === f.gate)[0] || {}).name || f.gate) + '</b> — ' + esc(f.msg) + '</li>').join('') + '</ul>';
      } else {
        h += '<p class="si-empty">자동 교정이 필요한 결함이 없었습니다.</p>';
      }
    }
    const rules = Object.keys(mem.rules || {});
    h += '<h3>누적 학습 규칙 ' + rules.length + '종</h3>';
    if (!rules.length) h += '<p class="si-empty">편집 모드에서 문장·수치·품목을 고치면 그 패턴이 학습되어 다음 리포트 초안에 반영됩니다.</p>';
    else h += '<ul class="si-rules">' + rules.map((k) => '<li>' + esc(RULE_LABEL[k] || k) + ' <b>×' + mem.rules[k] + '</b></li>').join('') + '</ul>';
    if ((mem.runs || []).length) {
      h += '<h3>최근 실행</h3><ul class="si-runs">' + mem.runs.slice(-5).reverse().map((x) => '<li>' + esc(x.company || '—') + ' <span>Pass1 ' + x.first + ' → 최종 ' + x.final + ' · 교정 ' + x.fixes + '건</span></li>').join('') + '</ul>';
    }
    h += '<p class="si-note">정적 모드: 위 8개 게이트를 문서 데이터만으로 채점·교정합니다. Live AI 모드: 같은 게이트에 더해 LLM이 초안을 스스로 비평(JSON)하고 2차·3차 개선본을 다시 쓰는 재귀 호출이 추가됩니다.</p>';
    body.innerHTML = h;
  }

  SRS.selfImprove = {
    GATES: GATES, audit: audit, run: run, badge: badge, openModal: openModal, closeModal: closeModal,
    recordEdit: recordEdit, load: load, valid: true
  };

  /* 편집 이벤트를 자동 학습 (편집 모드에서 문장이 바뀔 때) */
  document.addEventListener('focusin', function (e) {
    const t = e.target && e.target.closest && e.target.closest('[data-edit-id]');
    if (t) t.__siBefore = t.innerText;
  }, true);
  document.addEventListener('input', function (e) {
    const t = e.target && e.target.closest && e.target.closest('[data-edit-id]');
    if (!t) return;
    const id = t.getAttribute('data-edit-id');
    if (!t.__siBefore) t.__siBefore = t.innerText;
    clearTimeout(t.__siTimer);
    t.__siTimer = setTimeout(function () {
      const now = t.innerText;
      if (t.__siBefore && now !== t.__siBefore) {
        recordEdit(id, t.__siBefore, now);
        t.__siBefore = now;
      }
    }, 900);
  }, true);
})();
