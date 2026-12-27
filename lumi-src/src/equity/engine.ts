import { EquityData } from './data';
import type { IntelItem, QuarterRec, QuarterRow } from './data';
import type { CompanyRef, IndexEntry, MetricItem, QAAnswer, SourceLink } from './types';
import {
  firstSentence, fmtEok, fmtGrowth, fmtMoney, fmtNum, fmtPct, fmtPerShare, fmtPrice, fmtRatio, fmtShares, growthPct, normCur, parseEokString, withAnd, withTopic,
} from './format';

export interface AskContext { onPhase?: (phase: string) => void }

interface Section {
  key: string;
  say: string;
  blocks: QAAnswer['blocks'];
  sources: SourceLink[];
  chips: string[];
  datasets: string[];
  facts?: unknown;
}

interface Match { e: IndexEntry; exact: boolean; pos: number; alias: string }

const dartUrl = (r?: string | null): string => (r ? `https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${r}` : '');
const edgarCompany = (cik?: number | null): string => (cik ? `https://www.sec.gov/edgar/browse/?CIK=${cik}` : '');

function clean(s: string | null | undefined, max = 180): string {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

function dedupeSources(list: SourceLink[]): SourceLink[] {
  const seen = new Set<string>(); const out: SourceLink[] = [];
  for (const s of list) {
    if (!s.url || !/^https:\/\//.test(s.url) || seen.has(s.url)) continue;
    seen.add(s.url); out.push(s); if (out.length >= 8) break;
  }
  return out;
}

function compact(s: string): string { return s.toLowerCase().replace(/\s+/g, ''); }
function stripParticle(tok: string): string { return tok.replace(/(의|은|는|이|가|을|를|에|에서|와|과|도|로|으로|만|까지|랑|하고)$/, ''); }

const STOP_ASCII = new Set(['vs', 'or', 'and', 'the', 'inc', 'corp', 'co', 'ltd', 'plc']);

/** 질문에서 기업 찾기: 정확한 별칭 → 토큰 일치 → 앞부분 일치 순. 9,811개 인덱스를 몇 ms 안에 훑는다 */
export function findCompanies(index: { kr: IndexEntry[]; us: IndexEntry[] }, question: string, limit = 4): Match[] {
  const qRaw = question.toLowerCase();
  const q = compact(question);
  if (!q) return [];
  const SEP = ' ,.;:!?()[]{}"' + "'" + '/·~+-\t\n\r';
  const tokens: string[] = [];
  let buf = '';
  for (const ch of qRaw) { if (SEP.includes(ch)) { if (buf) tokens.push(buf); buf = ''; } else buf += ch; }
  if (buf) tokens.push(buf);
  const kept = tokens.filter((t) => t.length >= 2);
  const ctokens = kept.map((t) => compact(t)).filter((t) => t.length >= 1);
  const out: Match[] = [];
  const seen = new Set<string>();
  const scan = (entries: IndexEntry[]): void => {
    for (const e of entries) {
      let best: Match | null = null;
      for (const rawAlias of e.a) {
        const ca = compact(rawAlias);
        if (ca.length < 2) continue;
        const ascii = /^[a-z0-9.]+$/.test(ca);
        let hit = false; let exact = false; let pos = 1e9;
        if (ascii) {
          // 영문 티커·이름은 원래 질문(공백 유지)에서 낱말 경계로만 맞춘다 — 'vs'는 비교어라 제외
          if (STOP_ASCII.has(ca)) continue;
          const re = new RegExp('(^|[^a-z0-9])' + ca.split('.').join(String.fromCharCode(92) + '.') + '(?=$|[^a-z0-9])', 'i');
          const m = re.exec(qRaw);
          if (m) {
            hit = true; pos = m.index + m[1]!.length;
            exact = ctokens.some((t) => t === ca || (t.startsWith(ca) && t.length - ca.length <= 2 && !/^[a-z0-9]/.test(t.slice(ca.length))));
          }
        } else {
          const idx = q.indexOf(ca);
          if (idx >= 0) {
            hit = true; pos = idx;
            exact = ctokens.some((t) => t === ca || (t.startsWith(ca) && t.length - ca.length <= 2 && !/^[a-z0-9]/.test(t.slice(ca.length))));
          } else {
            // 한글 줄임말: "삼성" → 삼성전자 등
            for (const t of ctokens) {
              const st = stripParticle(t);
              if (st.length < 2) continue;
              if (ca.startsWith(st)) { hit = true; break; }
            }
          }
        }
        if (!hit) continue;
        const m: Match = { e, exact, pos, alias: ca };
        if (!best || (m.exact && !best.exact) || (m.exact === best.exact && m.alias.length > best.alias.length) || (m.exact === best.exact && m.alias.length === best.alias.length && m.pos < best.pos)) best = m;
      }
      if (best && !seen.has(e.m + ':' + e.k)) { seen.add(e.m + ':' + e.k); out.push(best); }
    }
  };
  scan(index.kr); scan(index.us);
  out.sort((a, b) => {
    const e = Number(b.exact) - Number(a.exact); if (e) return e;
    if (a.pos !== b.pos) return a.pos - b.pos;
    // 줄임말(앞부분) 일치끼리는 짧은 이름부터: "삼성" → 삼성전자, 삼성SDI, 삼성전기 …
    if (a.pos === 1e9 && b.pos === 1e9) return a.e.n.length - b.e.n.length || a.alias.length - b.alias.length;
    return b.alias.length - a.alias.length;
  });
  return out.slice(0, limit);
}

function refOf(e: IndexEntry): CompanyRef {
  return { market: e.m, key: e.k, name: e.n, en: e.en, ticker: e.m === 'us' ? e.k : undefined, code: e.m === 'kr' ? e.k : undefined };
}

function curOfKr(): string { return 'KRW'; }

// ── 질문 해석 ────────────────────────────────────────────────
interface Intent {
  unit: boolean; dart: boolean; news: boolean; research: boolean; products: boolean; overview: boolean;
  orders: boolean; rd: boolean; risk: boolean; scenario: boolean; price: boolean; finance: boolean;
  quarter: 'latest' | 'ALL' | 'H1' | 'H2' | number | null;
  year: number | null;
}
function parseIntent(q: string): Intent {
  const Q = q.toLowerCase();
  const has = (re: RegExp): boolean => re.test(Q);
  const finQ = Q.replace(/매출\s?비중|매출\s?구성/g, '');
  const priceQ = Q.replace(/목표주가|목표가/g, '');
  const hasFin = (s: string): boolean => /실적|재무|매출|영업이익|순이익|이익|자산|부채|자본|현금|현금흐름|capex|fcf|roe|분기|연간|상반기|하반기|매출액|영업이익률/.test(s);
  const hasPrice = (s: string): boolean => /주가|시가총액|시총|밸류|per\b|pbr\b|배당|현재가|주당|52주|eps|bps|고가|저가/.test(s);
  const quarter = ((): Intent['quarter'] => {
    if (/1\s*[~\-–]\s*4\s*분기|분기별|분기\s?추이|최근\s?4\s?분기|네\s?분기|4개\s?분기/.test(Q)) return 'ALL';
    if (/상반기/.test(Q)) return 'H1';
    if (/하반기/.test(Q)) return 'H2';
    const m = Q.match(/(?:^|[^\d])([1-4])\s*분기|(?:^|[^a-z0-9])q\s?([1-4])(?:[^0-9]|$)|([1-4])\s?q(?:[^0-9]|$)/i);
    if (m) return Number(m[1] ?? m[2] ?? m[3]);
    if (/분기/.test(Q) || /실적/.test(Q)) return 'latest';
    return null;
  })();
  const ym = Q.match(/(20\d{2})\s*년?/);
  const year = ym ? Number(ym[1]) : null;
  const annualOnly = /연간|연\s?실적|년\s?실적|한\s?해|사업\s?연도/.test(Q) && !/([1-4])\s*분기|q\s?[1-4]|분기/.test(Q);
  return {
    unit: has(/단위|통화|환율|화폐|원화로|달러로|유로로|환산|어느\s?통화/),
    dart: has(/dart|다트|공시|전자공시|접수번호|사업보고서|분기보고서|반기보고서|공시목록|10-?k|10-?q|20-?f|40-?f|8-?k|6-?k|edgar|파일링/),
    news: has(/뉴스|외신|기사|보도|최근\s?소식|이슈|동향/),
    research: has(/리서치|리포트|목표주가|목표가|투자의견|컨센서스|애널리스트|증권사|전망치/),
    products: has(/제품|품목|매출\s?비중|매출비중|부문|사업부|무엇을\s?만|뭘\s?만|뭐\s?만들|사업\s?구성|세그먼트|사업\s?내용|주요\s?사업/),
    overview: has(/개요|소개|어떤\s?회사|무슨\s?회사|회사\s?정보|기업\s?정보|업종|섹터|어떤\s?기업/),
    orders: has(/수주|백로그|수주잔고|납품\s?계약/),
    rd: has(/r\s?&\s?d|연구\s?개발|연구개발|\brd\b/),
    risk: has(/리스크|위험|우려|규제|악재/),
    scenario: has(/시나리오|bear|base|bull/),
    price: hasPrice(priceQ),
    finance: hasFin(finQ),
    quarter: annualOnly ? null : quarter,
    year,
  };
}

// ── 엔진 ─────────────────────────────────────────────────────
export class EquityEngine {
  constructor(readonly data: EquityData) {}

  async preload(): Promise<void> { await this.data.preloadCore(); }

  async answer(question: string): Promise<QAAnswer> {
    const q = question.trim();
    const idx = await this.data.loadIndex();
    if (!idx) return this.errorAnswer('기업 데이터 인덱스를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 물어봐 주세요.');
    const Q = q.toLowerCase();
    // 인사·도움말
    if (!q || /^(안녕|하이|반가|헬로|hello|hi\b|루미야?$)/i.test(q) || /뭐\s?할\s?수|무엇을\s?물어|도움말|사용법|예시|어떻게\s?물어|누구야|자기소개/.test(Q)) return this.helpAnswer();

    const compareAsk = /\bvs\.?\b|대\s*비교|비교|차이점|차이를|어느\s?쪽|어느게|뭐가\s?더|누가\s?더/.test(Q);
    const matches = findCompanies(idx, q, 6);

    if (compareAsk && matches.length >= 2) return this.compareAnswer(matches[0]!.e, matches[1]!.e);

    if (!matches.length) {
      return {
        intent: ['not_found'], title: '기업을 찾지 못했어요', subtitle: `국내 ${idx.meta.counts?.kr ?? 0}개 · 해외/ADR ${idx.meta.counts?.us ?? 0}개 종목 색인`,
        say: '어느 기업인지 찾지 못했어요. 회사 이름이나 티커로 다시 물어봐 주세요. 예를 들어 삼성전자 3분기 실적은, 하고 물어보시면 돼요.',
        blocks: [{ type: 'missing', text: `질문에서 종목을 찾지 못했어요 — "${clean(q, 60)}"` }, { type: 'chips', label: '이렇게 물어보세요', items: EXAMPLES }],
        sources: [], chips: EXAMPLES, datasets: ['search-index'], asOf: idx.meta.asOf,
      };
    }
    if (matches.length > 1 && !matches[0]!.exact && !compareAsk && !matches[1]!.exact) {
      const ranked = [...matches].sort((a, b) => a.e.n.length - b.e.n.length).slice(0, 4);
      const picks = ranked.map((m) => m.e.n + (m.e.m === 'us' && m.e.n !== m.e.k ? ` (${m.e.k})` : ''));
      return {
        intent: ['clarify'], title: '어느 기업을 말씀하시는 건가요?',
        say: `여러 기업이 검색됐어요. ${picks.slice(0, 3).join(', ')} 중 어느 기업인지 골라 주세요.`,
        blocks: [{ type: 'text', text: '비슷한 이름의 기업이 여러 곳 있어요. 아래에서 골라 주세요.' }, { type: 'chips', label: '후보', items: picks }],
        sources: [], chips: picks, datasets: ['search-index'], asOf: idx.meta.asOf,
      };
    }
    const entry = matches[0]!.e;
    return this.companyAnswer(entry, q, parseIntent(q));
  }

  private helpAnswer(): QAAnswer {
    const idx = this.data.index;
    return {
      intent: ['help'], title: 'LUMI · 기업분석 Q&A',
      subtitle: `실데이터 연결 · 국내 ${idx?.meta.counts?.kr ?? '—'} · 해외/ADR ${idx?.meta.counts?.us ?? '—'} 종목`,
      say: '안녕하세요, 기업분석 홀로그램 루미예요. 삼성전자 3분기 실적은, 오뚜기 공시와 제품, 엔비디아 실적과 최근 뉴스처럼 물어보시면 실제 공시와 재무 데이터로 바로 답해 드려요. 두 기업을 비교해 달라고 해도 돼요.',
      blocks: [
        { type: 'text', text: '국내·해외 전 종목 재무제표, 분기 실적, DART·SEC 공시, 뉴스·외신, 증권사 리포트, 제품 구성을 실데이터에서 찾아 답해요. 확인되지 않은 숫자는 지어내지 않고 "확인된 데이터 없음"으로 표시합니다.' },
        { type: 'chips', label: '이렇게 물어보세요', items: EXAMPLES },
      ],
      sources: [], chips: EXAMPLES, datasets: ['search-index'], asOf: idx?.meta.asOf,
    };
  }

  private errorAnswer(text: string): QAAnswer {
    return { intent: ['error'], title: '잠시 문제가 생겼어요', say: text, blocks: [{ type: 'missing', text }], sources: [], chips: EXAMPLES, datasets: [] };
  }

  // ── 한 기업 답변 ───────────────────────────────────────────
  private async companyAnswer(entry: IndexEntry, _question: string, it: Intent): Promise<QAAnswer> {
    const market = entry.m, key = entry.k;
    const ref = refOf(entry);
    const sections: Section[] = [];
    const anySpecific = it.unit || it.dart || it.news || it.research || it.products || it.overview || it.orders || it.rd || it.risk || it.scenario || it.price || it.finance;

    // 필요한 것만 병렬로 불러온다 (관련 없는 샤드는 기다리지 않는다)
    const jobs: Promise<void>[] = [];
    if (it.unit) jobs.push(this.unitSection(ref).then((s) => { sections.push(s); }));
    if (it.finance) jobs.push(this.financeSection(ref, it).then((s) => { sections.push(s); }));
    if (it.dart) jobs.push(this.dartSection(ref).then((s) => { sections.push(s); }));
    if (it.products) jobs.push(this.productsSection(ref).then((s) => { sections.push(s); }));
    if (it.orders || it.rd) jobs.push(this.ordersRdSection(ref, it).then((s) => { sections.push(s); }));
    if (it.news) jobs.push(this.newsSection(ref).then((s) => { sections.push(s); }));
    if (it.research) jobs.push(this.researchSection(ref).then((s) => { sections.push(s); }));
    if (it.risk) jobs.push(this.riskSection(ref).then((s) => { sections.push(s); }));
    if (it.scenario) jobs.push(this.scenarioSection(ref).then((s) => { sections.push(s); }));
    if (it.price) jobs.push(this.priceSection(ref).then((s) => { sections.push(s); }));
    if (it.overview || !anySpecific) jobs.push(this.overviewSection(ref).then((s) => { sections.push(s); }));
    await Promise.all(jobs);

    const ORDER = ['unit', 'overview', 'finance', 'dart', 'products', 'orders', 'news', 'research', 'risk', 'scenario', 'price'];
    sections.sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key));

    const blocks: QAAnswer['blocks'] = [];
    const sources: SourceLink[] = [];
    const chips: string[] = [];
    const datasets = new Set<string>();
    let sayParts: string[] = [];
    const facts: Record<string, unknown> = {};
    for (const s of sections) {
      blocks.push(...s.blocks);
      sources.push(...s.sources);
      for (const c of s.chips) if (!chips.includes(c)) chips.push(c);
      s.datasets.forEach((d) => datasets.add(d));
      if (s.say) sayParts.push(s.say);
      if (s.facts !== undefined) facts[s.key] = s.facts;
    }
    // 말하기는 짧게: 섹션이 많으면 핵심 두 곳까지
    if (sayParts.length > 3) sayParts = sayParts.slice(0, 3);
    const say = sayParts.join(' ').replace(/\s+/g, ' ').trim();
    if (!chips.length) chips.push(...this.followUps(ref));

    const titleIntent = sections.map((s) => s.key).filter((k) => k !== 'overview').slice(0, 2);
    const nm = entry.m === 'us' && entry.n !== entry.k ? `${entry.n} (${entry.k})` : entry.n;
    const labels = titleIntent.map((k) => SECTION_LABEL[k]).filter(Boolean);
    const title = labels.length ? `${nm} · ${labels.join(' · ')}` : nm;
    const subtitle = [
      ref.market === 'kr' ? `${entry.mk || 'KRX'} ${entry.k}` : `${entry.mk || 'US'} ${entry.k}${entry.en ? ' · ' + entry.en : ''}`,
      sections.map((s) => SECTION_LABEL[s.key]).filter(Boolean).slice(0, 3).join(' · '),
    ].filter(Boolean).join(' · ');

    this.data.warmCompany(market, key);
    return {
      intent: sections.map((s) => s.key), title, subtitle, say, blocks,
      sources: dedupeSources(sources), chips: chips.slice(0, 6), company: ref, facts,
      datasets: [...datasets], asOf: this.data.index?.meta.asOf,
    };
  }

  private followUps(ref: CompanyRef): string[] {
    const n = ref.name;
    return [`${n} 개요·섹터`, `${n} 최근 뉴스`, `${n} 공시`, `${n} 분기 실적`];
  }

  // ── 1) 개요 ─────────────────────────────────────────────
 
  private async overviewSection(ref: CompanyRef): Promise<Section> {
    const seed = await this.data.loadSeed();
    const sd = (ref.market === 'kr' ? seed?.kr?.[ref.key] : seed?.world?.[ref.key]) ?? null;
    const secRec = await this.data.sectorRec(ref.market, ref.key);
    const secMeta = this.data.sector(secRec?.s);
    const chips = [`${ref.name} 분기 실적`, `${ref.name} 주요 제품`, `${ref.name} 최근 뉴스`, `${ref.name} 공시`];
    if (ref.market === 'kr') {
      const c = await this.data.krCompany(ref.key);
      if (!c) return this.missingSection('overview', `${ref.name}의 개요 데이터가 확인되지 않았어요.`, chips);
      const cur = 'KRW';
      const ov = (secRec?.ov?.length ? secRec.ov : null) ?? c.overview ?? [];
      const metrics: MetricItem[] = [];
      if (c.price != null) metrics.push({ label: '현재가', value: fmtPrice(c.price, cur), sub: c.asOf ? `시세 기준 ${c.asOf}` : undefined });
      const mcapEok = parseEokString(c.marketCap);
      if (mcapEok != null) metrics.push({ label: '시가총액', value: fmtEok(mcapEok, cur) });
      if (c.per != null) metrics.push({ label: 'PER', value: fmtRatio(c.per) });
      if (c.pbr != null) metrics.push({ label: 'PBR', value: fmtRatio(c.pbr) });
      if (secMeta?.label) metrics.push({ label: '섹터', value: `${secMeta.label}${secRec?.sub ? ' · ' + secRec.sub : ''}`, sub: secRec?.rank ? `섹터 ${secRec.rank[1]}개사 중 ${secRec.rank[0] || '—'}위` : undefined });
      const blocks: QAAnswer['blocks'] = [];
      if (sd?.oneLiner) blocks.push({ type: 'text', text: sd.oneLiner });
      else if (secMeta?.short) blocks.push({ type: 'text', text: `${secMeta.label} — ${secMeta.short}` });
      if (metrics.length) blocks.push({ type: 'metrics', items: metrics });
      if (ov.length) blocks.push({ type: 'text', text: clean(ov[0], 320) + (ov[1] ? ` ${clean(ov[1], 280)}` : '') });
      if (secRec?.pr?.length) blocks.push({ type: 'table', cols: ['주요 부문·제품', '매출 비중'], rows: secRec.pr.slice(0, 6).map((r) => [r[0], r[1] || '미확인']), note: `부문 구성 · ${secRec.src ? '출처 네이버금융 기업분석' : '기업분석'} · 기준 ${secRec.asOf ?? '—'}` });
      const priceSay = c.price != null ? `현재가는 ${fmtPrice(c.price, cur)}` : '';
      const capSay = mcapEok != null ? `시가총액은 ${fmtEok(mcapEok, cur, true)}` : '';
      const say = [
        `${withTopic(ref.name)} ${c.market || '한국'} 상장 ${secMeta?.label ?? secRec?.sub ?? '기업'} 기업이에요.`,
        sd?.oneLiner ? `${sd.oneLiner}입니다.` : ov[0] ? firstSentence(ov[0], 150) : '',
        [priceSay, capSay].filter(Boolean).join(', ') + (priceSay || capSay ? '입니다.' : ''),
      ].filter(Boolean).join(' ');
      return {
        key: 'overview', say, blocks,
        sources: dedupeSources([{ label: '네이버금융 기업분석', url: secRec?.src || c.source || '' }, ...(c.dart?.annual?.url ? [{ label: 'DART 사업보고서', url: c.dart.annual.url }] : [])]),
        chips, datasets: ['companies-kr', 'sectors/kr'], facts: { name: c.name, code: c.code, market: c.market, sector: secMeta?.label, sub: secRec?.sub, oneLiner: sd?.oneLiner, overview: ov.slice(0, 2), price: c.price, marketCap: c.marketCap, asOf: c.asOf },
      };
    }
    const u = await this.data.usCompany(ref.key);
    const univ = (await this.data.usUniverse())?.[ref.key] ?? null;
    if (!u && !secRec) return this.missingSection('overview', `${ref.name}의 개요 데이터가 확인되지 않았어요.`, chips);
    const cur = normCur(u?.cur, u?.fin?.unit);
    const metrics: MetricItem[] = [];
    if (u?.val?.price != null) metrics.push({ label: '현재가', value: fmtPrice(u.val.price, cur) });
    if (u?.val?.marketCapUsd != null) metrics.push({ label: '시가총액', value: fmtEok(u.val.marketCapUsd / 1e8, 'USD') });
    if (u?.val?.per != null) metrics.push({ label: 'PER', value: fmtRatio(u.val.per), sub: u.val.perBasis });
    if (u?.val?.pbr != null) metrics.push({ label: 'PBR', value: fmtRatio(u.val.pbr) });
    if (secMeta?.label) metrics.push({ label: '섹터', value: `${secMeta.label}${secRec?.sub ? ' · ' + secRec.sub : ''}`, sub: secRec?.rank ? `섹터 ${secRec.rank[1]}개사 중 ${secRec.rank[0] || '—'}위` : undefined });
    if (u?.exch || univ?.exchange) metrics.push({ label: '거래소', value: u?.exch || univ?.exchange || '', sub: univ?.indices?.length ? univ.indices.map((x) => x.toUpperCase()).join(' · ') : undefined });
    const blocks: QAAnswer['blocks'] = [];
    if (sd?.oneLiner) blocks.push({ type: 'text', text: sd.oneLiner });
    if (metrics.length) blocks.push({ type: 'metrics', items: metrics });
    const ov = secRec?.ov ?? [];
    if (ov.length) blocks.push({ type: 'text', text: clean(ov[0], 340) + (ov[1] ? ` ${clean(ov[1], 280)}` : '') });
    else if (u?.src) blocks.push({ type: 'text', text: `${u.name} — ${u.src}` });
    if (secRec?.pr?.length) blocks.push({ type: 'table', cols: ['주요 제품·부문', '매출 비중'], rows: secRec.pr.slice(0, 6).map((r) => [r[0], r[1] || '미확인']), note: `부문 구성 · 기준 ${secRec.asOf ?? '—'}` });
    const say = [
      `${withTopic(ref.name)} ${secRec?.m || u?.exch || univ?.exchange || ''}에 상장된 ${secMeta?.label ?? secRec?.sub ?? '해외'} 기업이에요.`.replace('  ', ' '),
      sd?.oneLiner ? `${sd.oneLiner}입니다.` : '',
      u?.val?.price != null ? `현재가는 ${fmtPrice(u.val.price, cur)}입니다.` : '',
    ].filter(Boolean).join(' ');
    return {
      key: 'overview', say, blocks,
      sources: dedupeSources([{ label: 'SEC EDGAR 기업 페이지', url: edgarCompany(u?.cik ?? univ?.cik) }, { label: '회사·공시 문서', url: u?.biz?.url || u?.prUrl || '' }]),
      chips, datasets: ['us-fundamentals', 'sectors/us'], facts: { name: u?.name, ticker: ref.key, exch: u?.exch, sector: secMeta?.label, sub: secRec?.sub, oneLiner: sd?.oneLiner, overview: ov.slice(0, 2), cur, val: u?.val },
    };
  }

  // ── 2) 통화·단위 확인 ──────────────────────────────────────
  private async unitSection(ref: CompanyRef): Promise<Section> {
    if (ref.market === 'kr') {
      const c = await this.data.krCompany(ref.key);
      const fin = c?.fin; if (!c || !fin) return this.missingSection('unit', '재무 단위 정보가 확인되지 않았어요.', []);
      const cur = 'KRW', unit = fin.unit || '억원';
      const n = this.lastActual(fin.revenue, fin.consensus);
      const rows: string[][] = [];
      const money = [['매출액', fin.revenue], ['영업이익', fin.op], ['당기순이익', fin.net]] as [string, (number | null)[] | undefined][];
      for (const [label, arr] of money) if (arr) rows.push([label, ...arr.map((v) => (v == null ? '—' : fmtMoney(v, unit, cur)))]);
      const say = `${withTopic(ref.name)} 원화로 보고하며, 재무 단위는 ${unit}입니다. ${n != null ? `${fin.cols[n]}년 매출은 ${fmtMoney(fin.revenue?.[n], unit, cur, true)}입니다.` : ''} 다른 통화로 환산하지 않았어요.`;
      return {
        key: 'unit', say,
        blocks: [
          { type: 'metrics', items: [{ label: '보고 통화', value: '원화 (KRW)' }, { label: '재무 단위', value: unit }, { label: '기준일', value: c.asOf ?? '—' }] },
          { type: 'table', cols: ['항목', ...fin.cols.map((x, i) => (fin.consensus[i] ? `${x}(E)` : x))], rows, note: `단위 ${unit} · ${fin.source || 'DART 사업보고서'}${fin.consensus.some(Boolean) ? ' · (E)는 컨센서스 추정' : ''}` },
          { type: 'text', text: '모든 금액은 보고 통화(원)와 공시 단위(억원)를 그대로 사용하고 다른 통화로 환산하지 않아요.' },
        ],
        sources: dedupeSources([{ label: 'DART 사업보고서', url: dartUrl(fin.dartRceptNo || c.dart?.annual?.rceptNo) }, { label: '네이버금융 기업분석', url: c.source || '' }]),
        chips: [`${ref.name} 연간 실적`, `${ref.name} 분기 실적`], datasets: ['companies-kr'], facts: { currency: cur, unit, fin: { cols: fin.cols, revenue: fin.revenue, op: fin.op, net: fin.net } },
      };
    }
    const u = await this.data.usCompany(ref.key);
    const fin = u?.fin; if (!u || !fin) return this.missingSection('unit', `${ref.name}의 재무 단위 정보가 확인되지 않아요.`, []);
    const cur = normCur(u.cur, fin.unit); const unit = fin.unit || `${cur} 백만`;
    const n = this.lastActual(fin.revenue);
    const rows: string[][] = [];
    const money = [['매출액', fin.revenue], ['영업이익', fin.op], ['당기순이익', fin.net]] as [string, (number | null)[] | undefined][];
    for (const [label, arr] of money) if (arr) rows.push([label, ...arr.map((v) => (v == null ? '—' : fmtMoney(v, unit, cur)))]);
    const curKo = cur === 'KRW' ? '원화' : ({ USD: '달러', EUR: '유로', JPY: '엔', CNY: '위안', TWD: '대만달러', GBP: '파운드' } as Record<string, string>)[cur] ?? cur;
    const say = `${withTopic(ref.name)} ${curKo}(${cur}) 기준으로 보고하며, 재무 단위는 ${unit}입니다. ${n != null ? `${fin.cols[n]} 회계연도 매출은 ${fmtMoney(fin.revenue?.[n], unit, cur, true)}입니다.` : ''} 다른 통화로 환산하지 않았어요.`;
    return {
      key: 'unit', say,
      blocks: [
        { type: 'metrics', items: [{ label: '보고 통화', value: `${curKo} (${cur})` }, { label: '재무 단위', value: unit }, { label: '데이터 기준', value: u.asOf || this.data.index?.meta.asOf || '—' }] },
        { type: 'table', cols: ['항목', ...fin.cols], rows, note: `단위 ${unit} · SEC EDGAR XBRL companyfacts (10-K/20-F/40-F) · 회계연도 결산 연도 기준 · ${cur} 보고 통화 그대로` },
        { type: 'text', text: `이 종목의 모든 금액은 ${curKo}(${cur})로만 표기합니다. 다른 통화로 바꾸거나 다른 통화 표기를 섞지 않습니다.` },
      ],
      sources: dedupeSources([{ label: 'SEC EDGAR 공시 목록', url: edgarCompany(u.cik) }, { label: u.biz?.url ? '회사 공시·IR 문서' : '', url: u.biz?.url || '' }]),
      chips: [`${ref.name} 연간 실적`, `${ref.name} 분기 실적`], datasets: ['us-fundamentals'], facts: { currency: cur, unit, fin: { cols: fin.cols, revenue: fin.revenue, op: fin.op, net: fin.net } },
    };
  }

  private lastActual(arr: (number | null)[] | undefined, consensus?: boolean[]): number | null {
    if (!arr) return null;
    for (let i = arr.length - 1; i >= 0; i--) if (arr[i] != null && (!consensus || !consensus[i])) return i;
    for (let i = arr.length - 1; i >= 0; i--) if (arr[i] != null) return i;
    return null;
  }

  // ── 3) 재무·분기 실적 ──────────────────────────────────────
  private async financeSection(ref: CompanyRef, it: Intent): Promise<Section> {
    if (it.quarter) return this.quarterSection(ref, it.quarter, it.year);
    if (ref.market === 'kr') {
      const c = await this.data.krCompany(ref.key);
      if (!c?.fin) return this.missingSection('finance', `${ref.name}의 연간 재무제표가 확인되지 않았어요.`, [`${ref.name} 분기 실적`]);
      const fin = c.fin, cur = curOfKr(), unit = fin.unit || '억원';
      const n = this.lastActual(fin.revenue, fin.consensus);
      const prev = n != null ? n - 1 : null;
      const metrics: MetricItem[] = [];
      if (n != null) {
        metrics.push({ label: `${fin.cols[n]}년 매출액`, value: fmtMoney(fin.revenue?.[n], unit, cur), sub: prev != null && fin.revenue?.[prev] != null ? `전년 대비 ${fmtGrowth(growthPct(fin.revenue[n], fin.revenue[prev]))}` : undefined });
        metrics.push({ label: '영업이익', value: fmtMoney(fin.op?.[n], unit, cur), sub: prev != null && fin.op?.[prev] != null ? `전년 대비 ${fmtGrowth(growthPct(fin.op[n], fin.op[prev]))}` : undefined, tone: (fin.op?.[n] ?? 0) >= 0 ? 'up' : 'down' });
        metrics.push({ label: '당기순이익', value: fmtMoney(fin.net?.[n], unit, cur), sub: prev != null && fin.net?.[prev] != null ? `전년 대비 ${fmtGrowth(growthPct(fin.net[n], fin.net[prev]))}` : undefined });
        if (fin.opm?.[n] != null) metrics.push({ label: '영업이익률', value: fmtPct(fin.opm[n], 2) });
      }
      const rows: string[][] = [];
      const pushRow = (label: string, arr: (number | null)[] | undefined, kind: 'money' | 'pct' | 'ratio' = 'money'): void => {
        if (!arr) return;
        rows.push([label, ...arr.map((v) => (v == null ? '—' : kind === 'money' ? fmtMoney(v, unit, cur) : kind === 'pct' ? `${fmtNum(v, 2)}%` : fmtRatio(v)))]);
      };
      pushRow('매출액', fin.revenue); pushRow('영업이익', fin.op); pushRow('당기순이익', fin.net);
      pushRow('영업이익률', fin.opm, 'pct'); pushRow('ROE', fin.roe, 'pct'); pushRow('부채비율', fin.debt, 'pct');
      pushRow('자산총계', fin.assets); pushRow('부채총계', fin.liab); pushRow('자본총계', fin.equity);
      pushRow('영업활동현금흐름', fin.cashOp); pushRow('CAPEX', fin.capex); pushRow('FCF', fin.fcf);
      const cols = fin.cols.map((x, i) => (fin.consensus[i] ? `${x}(E)` : x));
      const rcept = fin.dartRceptNo || c.dart?.annual?.rceptNo;
      const say = n != null
        ? `${ref.name}의 ${fin.cols[n]}년 연결 실적은 매출 ${fmtMoney(fin.revenue?.[n], unit, cur, true)}, 영업이익 ${fmtMoney(fin.op?.[n], unit, cur, true)}, 당기순이익 ${fmtMoney(fin.net?.[n], unit, cur, true)}입니다.${fin.opm?.[n] != null ? ` 영업이익률은 ${fmtNum(fin.opm[n], 2)}퍼센트입니다.` : ''}`
        : `${ref.name}의 연간 실적 수치가 확인되지 않았어요.`;
      return {
        key: 'finance', say,
        blocks: [
          ...(metrics.length ? [{ type: 'metrics' as const, items: metrics }] : []),
          { type: 'table', cols: ['항목', ...cols], rows, note: `단위 ${unit} · 연결(CFS) · ${fin.source || 'DART 사업보고서'}${fin.consensus.some(Boolean) ? ' · (E)는 컨센서스 추정치' : ''}` },
          ...(rcept ? [{ type: 'text' as const, text: `사업보고서 접수번호 ${rcept} (DART 원문 링크는 아래 출처에 있어요).` }] : []),
        ],
        sources: dedupeSources([{ label: 'DART 사업보고서', url: dartUrl(rcept) }, { label: '네이버금융 기업분석', url: c.source || '' }]),
        chips: [`${ref.name} 3분기 실적`, `${ref.name} 최근 뉴스`, `${ref.name} 증권사 리포트`], datasets: ['companies-kr'],
        facts: { fiscalYear: n != null ? fin.cols[n] : null, unit, currency: cur, cols: fin.cols, revenue: fin.revenue, op: fin.op, net: fin.net, opm: fin.opm, assets: fin.assets, liab: fin.liab, equity: fin.equity, cashOp: fin.cashOp },
      };
    }
    // US annual
    const us = await this.data.usCompany(ref.key);
    if (!us?.fin) return this.missingSection('finance', `${ref.name}의 연간 재무 데이터가 확인되지 않았어요.`, [`${ref.name} 분기 실적`]);
    const fin = us.fin; const cur = normCur(us.cur, fin.unit); const unit = fin.unit || `${cur} 백만`;
    const n = this.lastActual(fin.revenue); const prev = n != null ? n - 1 : null;
    const metrics: MetricItem[] = [];
    if (n != null) {
      metrics.push({ label: `${fin.cols[n]} 회계연도 매출`, value: fmtMoney(fin.revenue?.[n], unit, cur), sub: prev != null && fin.revenue?.[prev] != null ? `전년 대비 ${fmtGrowth(growthPct(fin.revenue[n], fin.revenue[prev]))}` : undefined });
      metrics.push({ label: '영업이익', value: fmtMoney(fin.op?.[n], unit, cur), sub: prev != null && fin.op?.[prev] != null ? `전년 대비 ${fmtGrowth(growthPct(fin.op[n], fin.op[prev]))}` : undefined, tone: (fin.op?.[n] ?? 0) >= 0 ? 'up' : 'down' });
      metrics.push({ label: '당기순이익', value: fmtMoney(fin.net?.[n], unit, cur), sub: prev != null && fin.net?.[prev] != null ? `전년 대비 ${fmtGrowth(growthPct(fin.net[n], fin.net[prev]))}` : undefined });
      if (fin.opm?.[n] != null) metrics.push({ label: '영업이익률', value: fmtPct(fin.opm[n], 2) });
    }
    const rows: string[][] = [];
    const pushRow = (label: string, arr: (number | null)[] | undefined, kind: 'money' | 'pct' = 'money'): void => {
      if (!arr) return;
      rows.push([label, ...arr.map((v) => (v == null ? '—' : kind === 'money' ? fmtMoney(v, unit, cur) : `${fmtNum(v, 2)}%`))]);
    };
    pushRow('매출액', fin.revenue); pushRow('영업이익', fin.op); pushRow('당기순이익', fin.net); pushRow('영업이익률', fin.opm, 'pct');
    pushRow('자산총계', fin.assets); pushRow('부채총계', fin.liab); pushRow('자본총계', fin.equity);
    // 12개 대형주는 us-financials의 현금흐름·CAPEX·현금성자산을 보탠다 (USD 백만)
    const f12 = (await this.data.usFin12())?.[ref.key];
    if (f12 && cur === 'USD') {
      const per = f12.periodEnd ?? [];
      const addRow = (label: string, arr: (number | null)[] | undefined): void => {
        if (!arr) return;
        const mapped = fin.cols.map((c) => { const i = per.indexOf(c); return i >= 0 ? arr[i] ?? null : null; });
        if (mapped.some((v) => v != null)) rows.push([label, ...mapped.map((v) => (v == null ? '—' : fmtMoney(v, 'USD 백만', 'USD')))]);
      };
      addRow('영업활동현금흐름', f12.ocf); addRow('CAPEX', f12.capex); addRow('현금성자산', f12.cash);
    }
    const sourceDoc = us.biz?.url ? { label: us.biz.form === 'company IR' ? '회사 IR' : 'SEC 10-K/20-F 문서', url: us.biz.url } : { label: '', url: '' };
    const say = n != null
      ? `${ref.name}의 ${fin.cols[n]} 회계연도 실적은 매출 ${fmtMoney(fin.revenue?.[n], unit, cur, true)}, 영업이익 ${fmtMoney(fin.op?.[n], unit, cur, true)}, 당기순이익 ${fmtMoney(fin.net?.[n], unit, cur, true)}입니다.${fin.opm?.[n] != null ? ` 영업이익률은 ${fmtNum(fin.opm[n], 2)}퍼센트입니다.` : ''} 보고 통화는 ${cur === 'EUR' ? '유로' : cur === 'USD' ? '달러' : cur} 기준 그대로예요.`
      : `${ref.name}의 연간 재무 수치가 확인되지 않았어요.`;
    return {
      key: 'finance', say,
      blocks: [
        ...(metrics.length ? [{ type: 'metrics' as const, items: metrics }] : []),
        { type: 'table', cols: ['항목', ...fin.cols], rows, note: `단위 ${unit} · 회계연도 결산 연도 기준 · SEC EDGAR XBRL companyfacts (10-K/20-F/40-F) · 보고 통화 그대로(다른 통화로 바꾸지 않음)` },
        ...(us.biz?.filed ? [{ type: 'text' as const, text: `${us.biz.form && us.biz.form !== 'company IR' ? us.biz.form : '최신 연차보고서'} 제출일 ${us.biz.filed}${us.src ? ` · ${us.src}` : ''}` }] : []),
      ],
      sources: dedupeSources([sourceDoc, { label: 'SEC EDGAR 공시 목록', url: edgarCompany(us.cik) }]),
      chips: [`${ref.name} 분기 실적`, `${ref.name} 최근 뉴스`, `${ref.name} 공시`], datasets: ['us-fundamentals', ...(f12 ? ['us-financials'] : [])],
      facts: { fiscalYear: n != null ? fin.cols[n] : null, unit, currency: cur, cols: fin.cols, revenue: fin.revenue, op: fin.op, net: fin.net, opm: fin.opm, assets: fin.assets, liab: fin.liab, equity: fin.equity },
    };
  }

  private async quarterSection(ref: CompanyRef, mode: 'latest' | 'ALL' | 'H1' | 'H2' | number, year: number | null): Promise<Section> {
    const qrec = await this.data.quarters(ref.market, ref.key);
    const chips = [`${ref.name} 연간 실적`, `${ref.name} 최근 뉴스`, `${ref.name} 공시`];
    if (!qrec || !qrec.q || !Object.keys(qrec.q).length) return this.missingSection('finance', `${ref.name}의 분기 실적 데이터가 확인되지 않았어요.`, chips);
    const cur = normCur(qrec.cur, qrec.u);
    const unit = qrec.u || (ref.market === 'kr' ? '억원' : `${cur} 백만`);
    const periods = Object.keys(qrec.q).filter((k) => qrec.q[k]).sort();
    const latest = periods[periods.length - 1]!;
    const latestYear = Number(latest.slice(0, 4));
    const yr = year ?? latestYear;
    const fmtQ = (v: number | null | undefined): string => fmtMoney(v, unit, cur);
    const fmtQSpoken = (v: number | null | undefined): string => fmtMoney(v, unit, cur, true);
    const opmOf = (r: QuarterRow): number | null => (r.op != null && r.rev ? (r.op / r.rev) * 100 : null);
    const growthOf = (row: QuarterRow, key: string, field: 'rev' | 'op' | 'net'): { yoy: number | null; qoq: number | null; prevY: number | null; prevQ: number | null } => {
      const qn = Number(key.slice(-1)); const y = Number(key.slice(0, 4));
      const prevYKey = `${y - 1}Q${qn}`, prevQKey = `${y}Q${qn - 1}`;
      const prevYRow = qrec.q[prevYKey]; const prevQRow = qrec.q[prevQKey];
      const yoyRef = field === 'rev' ? (row.revP ?? prevYRow?.rev) : field === 'op' ? (row.opP ?? prevYRow?.op) : (row.netP ?? prevYRow?.net);
      const val = row[field] ?? null;
      const prevQ = prevQRow ? prevQRow[field] ?? null : null;
      return { yoy: growthPct(val, yoyRef), qoq: growthPct(val, prevQ), prevY: yoyRef ?? null, prevQ };
    };
    const recentPeriods = periods.slice(-4);
    const tableRows = recentPeriods.map((k) => {
      const r = qrec.q[k]!;
      return [k.replace('Q', ' Q'), fmtQ(r.rev), fmtQ(r.op), fmtQ(r.net), opmOf(r) != null ? `${fmtNum(opmOf(r)!, 1)}%` : '—'];
    });
    const blocks: QAAnswer['blocks'] = [];
    const sources: SourceLink[] = [];
    const noteCommon = ref.market === 'kr'
      ? `연결(${qrec.fs || 'CFS'}) · 단위 ${unit} · OpenDART 분기·반기·사업보고서`
      : `보고 기간 종료 달력 분기 라벨(3개월) · SEC EDGAR XBRL companyfacts · 단위 ${unit} · 보고 통화 그대로`;
    let say = '';

    if (mode === 'ALL') {
      blocks.push({ type: 'metrics', items: recentPeriods.map((k) => { const r = qrec.q[k]!; return { label: k.replace('Q', ' Q'), value: fmtQ(r.rev), sub: `영업이익 ${fmtQ(r.op)}` }; }) });
      blocks.push({ type: 'table', cols: ['분기', '매출액', '영업이익', '순이익', '영업이익률'], rows: tableRows, note: noteCommon });
      const r = qrec.q[latest]!;
      say = `${ref.name}의 최근 분기 실적은 ${latest.replace('Q', '년 ')}분기 매출 ${fmtQSpoken(r.rev)}, 영업이익 ${fmtQSpoken(r.op)}, 순이익 ${fmtQSpoken(r.net)}이고, 앞선 4개 분기 추이는 카드에 정리했어요.`;
      if (r.r) sources.push({ label: 'DART 보고서 원문', url: dartUrl(r.r) });
    } else if (mode === 'H1' || mode === 'H2') {
      const ks = mode === 'H1' ? [`${yr}Q1`, `${yr}Q2`] : [`${yr}Q3`, `${yr}Q4`];
      const rows = ks.map((k) => qrec.q[k]).filter(Boolean) as QuarterRow[];
      if (!rows.length) return this.missingSection('finance', `${ref.name}의 ${yr}년 ${mode === 'H1' ? '상반기' : '하반기'} 분기 데이터가 확인되지 않았어요. 수록 기간: ${periods[0]} ~ ${latest}`, chips);
      const sum = (f: 'rev' | 'op' | 'net'): number | null => { if (rows.length < 2) return null; let s = 0; for (const r of rows) { if (r[f] == null) return null; s += r[f]!; } return s; };
      const rev = sum('rev'), op = sum('op'), net = sum('net');
      blocks.push({ type: 'metrics', items: [
        { label: `${yr}년 ${mode === 'H1' ? '상반기' : '하반기'} 매출 합산`, value: fmtQ(rev), sub: `${ks.join(' + ')}` },
        { label: '영업이익 합산', value: fmtQ(op) },
        { label: '순이익 합산', value: fmtQ(net) },
      ] });
      blocks.push({ type: 'table', cols: ['분기', '매출액', '영업이익', '순이익', '영업이익률'], rows: ks.map((k) => { const r = qrec.q[k]; return r ? [k.replace('Q', ' Q'), fmtQ(r.rev), fmtQ(r.op), fmtQ(r.net), opmOf(r) != null ? `${fmtNum(opmOf(r)!, 1)}%` : '—'] : [k, '확인된 데이터 없음', '—', '—', '—']; }), note: `${noteCommon} · 두 분기 단순 합산` });
      say = `${ref.name}의 ${yr}년 ${mode === 'H1' ? '상반기' : '하반기'} 합산 매출은 ${fmtQSpoken(rev)}, 영업이익은 ${fmtQSpoken(op)}, 순이익은 ${fmtQSpoken(net)}입니다.`;
      const rr = rows[rows.length - 1]?.r; if (rr) sources.push({ label: 'DART 보고서 원문', url: dartUrl(rr) });
    } else {
      // 단일 분기 (숫자 지정 또는 최신)
      let key: string;
      const explicit = typeof mode === 'number';
      if (explicit) {
        key = `${yr}Q${mode}`;
        if (!qrec.q[key] && year == null) {
          const alt = [...periods].reverse().find((p) => p.endsWith(`Q${mode}`));
          if (alt) key = alt;
        }
        if (!qrec.q[key]) return this.missingSection('finance', `${ref.name}의 ${yr}년 ${mode}분기 실적 데이터가 확인되지 않았어요. 수록 기간: ${periods[0]} ~ ${latest}`, chips);
      } else key = latest;
      const r = qrec.q[key]!;
      const qn = Number(key.slice(-1)), qy = Number(key.slice(0, 4));
      if (r.rev == null && r.op == null && r.net == null) {
        const bal: MetricItem[] = [];
        if (r.assets != null) bal.push({ label: '자산총계', value: fmtQ(r.assets) });
        if (r.liab != null) bal.push({ label: '부채총계', value: fmtQ(r.liab) });
        if (r.equity != null) bal.push({ label: '자본총계', value: fmtQ(r.equity) });
        return {
          key: 'finance',
          say: `${ref.name}은 ${qy}년 ${qn}분기의 3개월 손익 분기 데이터가 확인되지 않아요. ${bal.length ? '분기말 재무상태표 수치만 카드에 정리했어요.' : '수록된 분기 수치도 없어요.'}`,
          blocks: [
            { type: 'missing', text: `${ref.name}의 ${qy}년 ${qn}분기 3개월 손익(매출·영업이익·순이익) 데이터는 수집되어 있지 않습니다(SEC XBRL companyfacts에 분기말 재무상태표만 수록).` },
            ...(bal.length ? [{ type: 'metrics' as const, items: bal }] : []),
            { type: 'table', cols: ['분기', '매출액', '영업이익', '순이익', '영업이익률'], rows: tableRows, note: noteCommon },
          ],
          sources: dedupeSources([{ label: 'SEC EDGAR 공시 목록', url: edgarCompany((await this.data.usCompany(ref.key))?.cik) }]),
          chips, datasets: [`quarters/${ref.market}`], facts: { currency: cur, unit, row: r, key },
        };
      }
      const revG = growthOf(r, key, 'rev'), opG = growthOf(r, key, 'op'), netG = growthOf(r, key, 'net');
      const items: MetricItem[] = [
        { label: `${qy}년 ${qn}분기 매출액`, value: fmtQ(r.rev), sub: revG.yoy != null ? `작년 동기 대비 ${fmtGrowth(revG.yoy)}` : undefined },
        { label: '영업이익', value: fmtQ(r.op), sub: opG.yoy != null ? `작년 동기 대비 ${fmtGrowth(opG.yoy)}` : undefined, tone: (r.op ?? 0) >= 0 ? 'up' : 'down' },
        { label: '당기순이익', value: fmtQ(r.net), sub: netG.yoy != null ? `작년 동기 대비 ${fmtGrowth(netG.yoy)}` : undefined },
      ];
      const opm = opmOf(r); if (opm != null) items.push({ label: '영업이익률', value: `${fmtNum(opm, 1)}%` });
      if (r.ocf != null) items.push({ label: '영업활동현금흐름', value: fmtQ(r.ocf) });
      if (r.eps != null) items.push({ label: 'EPS', value: ref.market === 'us' ? fmtPerShare(r.eps, cur) : fmtPerShare(r.eps, cur) });
      blocks.push({ type: 'metrics', items });
      blocks.push({ type: 'table', cols: ['분기', '매출액', '영업이익', '순이익', '영업이익률'], rows: tableRows, note: `${noteCommon}${r.d ? ` · ${r.d}` : ''}` });
      blocks.push({ type: 'table', cols: ['비교 항목', '값'], rows: [
        ['매출 QoQ', revG.qoq != null ? fmtGrowth(revG.qoq) : '—'], ['매출 YoY', revG.yoy != null ? fmtGrowth(revG.yoy) : '—'],
        ['영업이익 QoQ', opG.qoq != null ? fmtGrowth(opG.qoq) : '—'], ['영업이익 YoY', opG.yoy != null ? fmtGrowth(opG.yoy) : '—'],
        ['순이익 QoQ', netG.qoq != null ? fmtGrowth(netG.qoq) : '—'], ['순이익 YoY', netG.yoy != null ? fmtGrowth(netG.yoy) : '—'],
      ], note: ref.market === 'kr' ? '증감률은 저장된 전기·전년 동기 값으로 계산(소수 첫째 자리 반올림)' : '증감률은 수록 분기 값으로 계산(소수 첫째 자리 반올림)' });
      if (r.d === 'FY-9M') blocks.push({ type: 'text', text: '이 4분기 단독 수치는 연간 실적에서 1~3분기 누적을 뺀 차분값입니다.' });
      if (ref.market === 'us' && !explicit) blocks.push({ type: 'text', text: `해외 종목은 보고 기간이 끝난 달력 분기를 라벨로 씁니다(회사 회계연도 분기 번호와 다를 수 있음). 이 종목의 최신 수록 분기는 ${key.replace('Q', ' Q')}입니다.` });
      const yoyTxt = revG.yoy != null ? ` 작년 동기보다 매출은 ${fmtNum(Math.abs(revG.yoy), 1)}퍼센트 ${revG.yoy >= 0 ? '늘었어요' : '줄었어요'}.` : '';
      say = ref.market === 'us' && !explicit
        ? `${ref.name}의 최신 3개월 실적은 매출 ${fmtQSpoken(r.rev)}, 영업이익 ${fmtQSpoken(r.op)}, 순이익 ${fmtQSpoken(r.net)}입니다.${yoyTxt} 자세한 증감률은 카드에 있어요.`
        : `${ref.name} ${qy}년 ${qn}분기 실적은 매출 ${fmtQSpoken(r.rev)}, 영업이익 ${fmtQSpoken(r.op)}, 순이익 ${fmtQSpoken(r.net)}입니다.${yoyTxt}`;
      if (r.r) sources.push({ label: 'DART 분기보고서 원문', url: dartUrl(r.r) });
    }
    if (ref.market === 'kr') {
      // 분기 답변은 회사 기본 파일(6MB)을 기다리지 않는다: 이미 받아 둔 경우에만 보태고, 아니면 작은 섹터 샤드의 출처를 쓴다
      const cached = this.data.krPeek(ref.key);
      const secSrc = cached?.source || (await this.data.sectorRec('kr', ref.key))?.src || '';
      sources.push({ label: '네이버금융 기업분석', url: secSrc });
    } else {
      const us = await this.data.usCompany(ref.key);
      sources.push({ label: 'SEC EDGAR 공시 목록', url: edgarCompany(us?.cik) }, { label: us?.biz?.url ? '최신 10-K/20-F' : '', url: us?.biz?.url || '' });
    }
    const latestRow = qrec.q[latest]!;
    return {
      key: 'finance', say, blocks, sources: dedupeSources(sources), chips, datasets: [`quarters/${ref.market}`],
      facts: { currency: cur, unit, periods, recent: tableRows, latest: latestRow, mode, target: mode === 'latest' ? latest : mode },
    };
  }

  // ── 4) DART·SEC 공시 ───────────────────────────────────────
  private async dartSection(ref: CompanyRef): Promise<Section> {
    const chips = [`${ref.name} 최근 뉴스`, `${ref.name} 증권사 리포트`, `${ref.name} 주요 제품`];
    if (ref.market === 'kr') {
      const [fil, docs] = await Promise.all([this.data.dartFilings(ref.key), this.data.dartDoc(ref.key)]);
      const items = fil?.items ?? [];
      const blocks: QAAnswer['blocks'] = [];
      const sources: SourceLink[] = [];
      if (docs) {
        blocks.push({ type: 'metrics', items: [
          { label: '최신 사업보고서', value: docs.docName || '사업보고서', sub: docs.url ? `접수번호 ${docs.rcept_no}` : undefined },
          { label: 'DART 공시', value: `${items.length}건`, sub: items[0]?.d ? `최신 ${items[0].d}` : undefined },
        ] });
        sources.push({ label: '사업보고서 원문', url: docs.url || dartUrl(docs.rcept_no) });
      }
      if (items.length) {
        blocks.push({ type: 'list', title: `최근 DART 공시 (${items.length}건 중 ${Math.min(10, items.length)}건)`, items: items.slice(0, 10).map((f) => ({
          title: f.t || '(제목 없음)', meta: `${f.d ?? ''} · ${f.k ?? '공시'}${f.rm ? ' · 정정/첨부 ' + f.rm : ''} · 접수 ${f.r ?? '—'}`, url: dartUrl(f.r), tag: 'DART',
        })) });
        const k = items[0];
        const say = `${ref.name}의 최근 DART 공시는 총 ${items.length}건이에요. 가장 최근은 ${k?.d ?? ''} ${k?.t ?? ''}입니다.${docs ? ` 사업보고서는 ${docs.rcept_no ? '접수번호 ' + docs.rcept_no + '로 ' : ''}확인되고, 링크는 답변 카드에 있어요.` : ' 공시 목록과 접수번호 링크는 답변 카드에 있어요.'}`;
        return {
          key: 'dart', say, blocks: [
            ...(docs ? [] : [{ type: 'metrics' as const, items: [{ label: 'DART 공시', value: `${items.length}건`, sub: items[0]?.d ? `최신 ${items[0].d}` : undefined }] }]),
            ...blocks,
          ],
          sources: dedupeSources([...sources, { label: '최신 공시 원문', url: dartUrl(k?.r) }]), chips, datasets: ['dart/kr-filings', 'dart/kr-docs'],
          facts: { filings: items.slice(0, 10), latestDoc: docs ? { rcept_no: docs.rcept_no, docName: docs.docName, url: docs.url } : null },
        };
      }
      return this.missingSection('dart', docs ? `최근 DART 공시 목록은 확인되지 않았어요. 사업보고서는 접수번호 ${docs.rcept_no}로 확인됩니다.` : `${ref.name}의 DART 공시 데이터가 확인되지 않았어요.`, chips);
    }
    // US SEC
    const [us, intel, f12] = await Promise.all([this.data.usCompany(ref.key), this.data.intel('us', ref.key), this.data.usFin12()]);
    const cik = us?.cik ?? (await this.data.usUniverse())?.[ref.key]?.cik ?? null;
    const f12rec = f12?.[ref.key] ?? null;
    const filings = intel?.items?.filter((x) => x.y === '공시') ?? [];
    const list: QAAnswer['blocks'][number][] = [];
    const items: { title: string; meta?: string; url?: string; tag?: string; text?: string }[] = [];
    if (us?.biz?.url) items.push({ title: `${us.biz.form && us.biz.form !== 'company IR' ? us.biz.form : '최신 연차보고서'}${us.name ? ' — ' + us.name : ''}`, meta: `${us.biz.filed ? '제출 ' + us.biz.filed + ' · ' : ''}${us.biz.form || '연차보고서'}`, url: us.biz.url, tag: us.biz.form || 'SEC' });
    if (f12rec?.filings) {
      const seenDates = new Set<string>();
      for (const [, f] of Object.entries(f12rec.filings)) {
        if (!f?.filed || !f.form) continue;
        const k = `${f.form}:${f.filed}`; if (seenDates.has(k)) continue; seenDates.add(k);
        items.push({ title: `${f.form} (기간 종료 ${f.end ?? '—'})`, meta: `제출 ${f.filed}`, url: edgarCompany(cik), tag: f.form });
      }
    }
    for (const f of filings) items.push({ title: f.t || 'SEC 공시', meta: `${f.d ?? ''} · ${f.s ?? 'SEC'} · ${f.y ?? '공시'}`, url: f.u, tag: 'SEC 공시', text: f.m ? clean(f.m, 140) : undefined });
    if (items.length) list.push({ type: 'list', title: `SEC 공시·제출 문서 (${items.length}건)`, items: items.slice(0, 10) });
    const blocks: QAAnswer['blocks'] = [
      { type: 'metrics', items: [
        { label: 'CIK', value: cik ? String(cik) : '미확인' },
        { label: '최신 연차보고서', value: us?.biz?.form && us.biz.form !== 'company IR' ? us.biz.form : '10-K/20-F', sub: us?.biz?.filed ? `제출 ${us.biz.filed}` : undefined },
        { label: '최근 8-K·6-K 공시', value: `${filings.length}건` },
      ] },
      ...list,
    ];
    const say = `${ref.name}의 SEC 공시는 CIK ${cik ?? '미확인'}로 확인돼요.${us?.biz?.filed ? ` 최신 연차보고서는 ${us.biz.filed}에 제출됐고,` : ''} ${filings.length ? `최근 8-K·6-K 공시 ${filings.length}건이 수집됐어요.` : '최근 8-K·6-K 공시 항목은 수집되지 않았어요.'} EDGAR 공시 목록 링크는 답변 카드에 있어요.`;
    return {
      key: 'dart', say, blocks,
      sources: dedupeSources([{ label: 'SEC EDGAR 공시 목록', url: edgarCompany(cik) }, { label: us?.biz?.url ? '연차보고서 문서' : '', url: us?.biz?.url || '' }, ...filings.slice(0, 3).map((f) => ({ label: `${f.d ?? ''} SEC 공시`, url: f.u || '' }))]),
      chips, datasets: ['intel/us', 'us-fundamentals', ...(f12rec ? ['us-financials'] : [])],
      facts: { cik, annualReport: us?.biz ?? null, recent8K6K: filings, usFinancialsFilings: f12rec?.filings ?? null },
    };
  }

  // ── 5) 주요 제품·매출 비중 ─────────────────────────────────
  private async productsSection(ref: CompanyRef): Promise<Section> {
    const seed = await this.data.loadSeed();
    const sd = (ref.market === 'kr' ? seed?.kr?.[ref.key] : seed?.world?.[ref.key]) ?? null;
    const secRec = await this.data.sectorRec(ref.market, ref.key);
    const chips = [`${ref.name} 개요·섹터`, `${ref.name} 공시`, `${ref.name} 분기 실적`];
    if (ref.market === 'kr') {
      // 빠른 응답: 작은 섹터 샤드·사업보고서 요약·시드만 먼저 본다. 설명·제품 목록이 비었을 때만 큰 파일(extras·products)을 읽는다
      const docs = await this.data.dartDoc(ref.key).catch(() => null);
      const hasSeedProducts = !!sd?.products?.length;
      const hasMix = !!(docs?.productMix?.length);
      const [extras, prod] = hasSeedProducts || hasMix
        ? [null, null]
        : await Promise.all([this.data.krExtras(ref.key), this.data.krProduct(ref.key)]);
      const shareRows: string[][] = [];
      if (secRec?.pr?.length) for (const r of secRec.pr) shareRows.push([r[0], r[1] || '미확인']);
      else if (extras?.pr?.length) for (const r of extras.pr) shareRows.push([r[0], r[1] != null ? `${r[1]}%` : '미확인']);
      else {
        const c = await this.data.krCompany(ref.key);
        for (const s of c?.segments ?? []) shareRows.push([s.n, s.share != null ? `${s.share}%` : '미확인']);
      }
      const prodList: { title: string; text?: string; meta?: string }[] = [];
      if (sd?.products?.length) for (const p of sd.products.slice(0, 8)) prodList.push({ title: p.n || '', text: p.d || undefined, meta: p.u ? `용도·고객: ${p.u}` : undefined });
      if (!prodList.length && prod?.products?.length) for (const p of prod.products.slice(0, 8)) prodList.push({ title: p.name || '', text: p.description || undefined, meta: p.use ? `용도: ${p.use}` : undefined });
      if (!prodList.length && extras?.pr?.length) for (const p of extras.pr.slice(0, 8)) prodList.push({ title: p[0], text: p[2] || undefined });
      const shareNames = new Set(shareRows.map((r) => r[0]));
      const mixNames = (docs?.productMix ?? []).map((m) => m.n).filter(Boolean) as string[];
      const known = new Set([...shareNames, ...prodList.map((p) => p.title)]);
      const extraMix = mixNames.filter((n) => !known.has(n));
      const dupOnly = !prodList.length || prodList.every((p) => shareNames.has(p.title));
      const blocks: QAAnswer['blocks'] = [];
      if (shareRows.length) blocks.push({ type: 'table', cols: ['부문·제품', '매출 비중'], rows: shareRows, note: `부문별 매출 비중 · 출처 네이버금융 기업분석 · 기준 ${secRec?.asOf ?? extras?.q ?? '—'}` });
      if (prodList.length && !(dupOnly && extraMix.length)) blocks.push({ type: 'list', title: '주요 제품', items: prodList });
      if (extraMix.length) blocks.push({ type: 'list', title: '사업보고서 주요 제품(품목)', items: extraMix.slice(0, 12).map((n) => ({ title: n })), });
      if (!shareRows.length && !prodList.length && !extraMix.length) blocks.push({ type: 'missing', text: `${ref.name}의 제품·매출 비중 데이터가 확인되지 않았어요.` });
      const sources: SourceLink[] = [{ label: '네이버금융 주요제품 매출구성', url: secRec?.src || prod?.products?.[0]?.sourceUrl || '' }, { label: docs ? 'DART 사업보고서' : '', url: docs?.url || '' }];
      const top = shareRows.slice(0, 4).map((r) => `${r[0]} ${String(r[1]).replace('%', '퍼센트')}`).join(', ');
      const extraSay = extraMix.slice(0, 6).map((n) => n.replace(/\([^)]*\)/g, '').trim()).filter(Boolean).join(', ');
      const say = shareRows.length
        ? `${ref.name}의 부문별 매출 비중은 ${top}예요.${extraSay ? ` 사업보고서에는 ${extraSay} 등으로 기재돼 있어요.` : prodList.length ? ` 주요 제품으로는 ${prodList.slice(0, 4).map((p) => p.title).join(', ')} 등이 있어요.` : ''}`
        : `${ref.name}의 주요 제품은 ${(prodList.length ? prodList.slice(0, 5).map((p) => p.title) : extraMix.slice(0, 5)).join(', ') || '확인된 데이터 없음'}이고, 매출 비중은 확인된 데이터가 없어요.`;
      return {
        key: 'products', say, blocks, sources: dedupeSources(sources), chips, datasets: ['sectors/kr', 'dart/kr-docs', ...(extras ? ['company-extras'] : []), ...(prod ? ['companies-products'] : [])],
        facts: { shareRows, products: (prodList.length ? prodList : extraMix.map((n) => ({ title: n }))).map((p) => ({ n: (p as { title: string }).title, d: (p as { text?: string }).text ?? null })), dartProductMix: mixNames, oneLiner: sd?.oneLiner },
      };
    }
    // US
    const [up, us] = await Promise.all([this.data.usProduct(ref.key), this.data.usCompany(ref.key)]);
    const shareRows: string[][] = (secRec?.pr ?? []).map((r) => [r[0], r[1] || '미확인']);
    const blocks: QAAnswer['blocks'] = [];
    if (shareRows.length) blocks.push({ type: 'table', cols: ['제품·부문', '매출 비중'], rows: shareRows, note: `10-K/20-F·섹터 분류 기반 · 기준 ${secRec?.asOf ?? '—'} · 비중이 공시되지 않은 항목은 미확인` });
    const prodList: { title: string; text?: string; meta?: string }[] = [];
    if (sd?.products?.length) for (const p of sd.products.slice(0, 8)) prodList.push({ title: p.n || '', text: p.d || undefined, meta: p.u ? `고객·용도: ${p.u}` : undefined });
    if (!prodList.length && up?.products?.length) {
      const names = up.products.map((p) => p.n).filter(Boolean) as string[];
      if (names.length) for (const n of names.slice(0, 8)) prodList.push({ title: n });
    }
    if (prodList.length) blocks.push({ type: 'list', title: '주요 제품', items: prodList });
    if (up?.excerpt) blocks.push({ type: 'text', text: `10-K Item 1 사업 설명: “${clean(up.excerpt, 360)}”` });
    else if (us?.biz?.from) blocks.push({ type: 'text', text: `${us.name} — 사업 설명 출처: ${us.biz.from}${us.biz.url ? '' : ''}` });
    const namesForSay = (sd?.products?.map((p) => p.n).filter(Boolean) as string[] | undefined) ?? (up?.products?.map((p) => p.n).filter(Boolean) as string[] | undefined) ?? [];
    const shareKnown = shareRows.filter((r) => r[1] && r[1] !== '미확인');
    const say = `${ref.name}의 주요 제품은 ${namesForSay.slice(0, 4).join(', ') || '확인된 데이터 없음'}이에요. ${shareKnown.length ? `매출 비중은 ${shareKnown.slice(0, 3).map((r) => `${r[0]} ${String(r[1]).replace('%', '퍼센트')}`).join(', ')}로 공시돼 있어요.` : '제품별 매출 비중은 공시에서 확인된 데이터가 없어요.'}`;
    return {
      key: 'products', say, blocks,
      sources: dedupeSources([{ label: up?.item1_url ? 'SEC 10-K Item 1 문서' : '', url: up?.item1_url || us?.biz?.url || us?.prUrl || '' }, { label: 'SEC EDGAR 기업 페이지', url: edgarCompany(us?.cik) }]),
      chips, datasets: ['companies-products-us', 'sectors/us', 'us-fundamentals'], facts: { shareRows, products: prodList.map((p) => ({ n: p.title, d: p.text })), excerpt: up?.excerpt ? clean(up.excerpt, 500) : null, oneLiner: sd?.oneLiner },
    };
  }

  // ── 6) 수주·R&D ────────────────────────────────────────────
  private async ordersRdSection(ref: CompanyRef, it: Intent): Promise<Section> {
    const chips = [`${ref.name} 공시`, `${ref.name} 주요 제품`];
    if (ref.market !== 'kr') {
      const us = await this.data.usCompany(ref.key);
      return {
        key: 'orders', say: `${ref.name}은 해외 종목이라 수주잔고·연구개발 정형 데이터가 수집되어 있지 않아요. 최신 10-K·20-F 문서 링크를 카드에 붙여 뒀어요.`,
        blocks: [{ type: 'missing', text: '해외 종목의 수주잔고·연구개발비 정형 데이터는 수집되지 않았습니다. 10-K/20-F 문서의 본문에서 확인할 수 있어요.' }],
        sources: dedupeSources([{ label: '10-K/20-F 문서', url: us?.biz?.url || us?.prUrl || '' }, { label: 'SEC EDGAR 공시 목록', url: edgarCompany(us?.cik) }]),
        chips, datasets: ['us-fundamentals'],
      };
    }
    const docs = await this.data.dartDoc(ref.key);
    if (!docs) return this.missingSection('orders', `${ref.name}의 사업보고서 수주·연구개발 데이터가 확인되지 않았어요.`, chips);
    const blocks: QAAnswer['blocks'] = [];
    const sources: SourceLink[] = [{ label: 'DART 사업보고서 원문', url: docs.url || dartUrl(docs.rcept_no) }];
    const notes: string[] = [];
    if (it.orders) {
      const tables = (docs.orders ?? []).filter((t) => t.rows && t.rows.length > 0);
      let shown = 0;
      for (const tb of tables) {
        const unitM = (tb.ctx || '').match(/단위\s*[:：]\s*([^)]+)/);
        const unit = tb.unit || (unitM ? unitM[1]!.trim() : '');
        const header = (tb.header ?? []).filter((h2) => h2 && h2 !== '합 계' || true);
        const rows = tb.rows ?? [];
        const meaningful = rows.filter((r) => r.length > 1 && !/^합\s?계$|^계$|^총\s?계$/.test((r[0] ?? '').trim()));
        if (!meaningful.length) { notes.push(`${tb.title ?? '수주'} — 해당사항 없음 또는 합계만 기재`); continue; }
        blocks.push({ type: 'table', cols: header.length ? header : ['항목'], rows: meaningful.slice(0, 6), note: `사업보고서 ${tb.title ?? ''}${unit ? ' · 단위 ' + unit : ''}` });
        shown++;
      }
      if (!shown) blocks.push({ type: 'missing', text: `수주·수주잔고: 사업보고서에 ${notes.length ? clean(notes[0], 80) : '해당사항 없음'}으로 기재되어 확인된 수주 계약이 없습니다.` });
    }
    if (it.rd && docs.rd?.rows?.length) {
      const rows = docs.rd.rows;
      const head = rows[0] ?? [];
      // 중복 라벨 정리
      const cleanHead = head.map((h2, i) => h2 || `열${i + 1}`);
      const body = rows.slice(1).filter((r) => r.some((x) => x && x.trim()));
      blocks.push({ type: 'table', cols: cleanHead.length ? cleanHead : ['항목'], rows: body.slice(0, 10), note: `사업보고서 ${docs.rd.title ?? '연구개발'} 표 그대로${docs.rd.unit ? ' · 단위 ' + docs.rd.unit : ' · 단위는 원문 표 참조'}` });
    } else if (it.rd) blocks.push({ type: 'missing', text: '연구개발비 표가 사업보고서에서 확인되지 않았습니다.' });

    const sayBits: string[] = [];
    if (it.orders) {
      const first = blocks.find((b) => b.type === 'table');
      if (first && first.type === 'table') {
        const r = first.rows[0]!;
        sayBits.push(`${ref.name} 사업보고서의 수주 내역은 ${r.slice(0, 3).filter(Boolean).join(', ')} 등으로 확인돼요.`);
      } else sayBits.push(`${ref.name}의 사업보고서에는 확인된 수주 계약이 해당사항 없음으로 기재돼 있어요.`);
    }
    if (it.rd) {
      const ratioRow = docs.rd?.rows?.find((r) => r.join(' ').includes('매출액비율') || r.join(' ').includes('매출액 비율'));
      if (ratioRow) sayBits.push(`연구개발비 매출 대비 비율은 ${ratioRow.slice(2).filter((x) => x && x !== '-').join(', ')}로 기재돼 있어요.`);
      else sayBits.push('연구개발비 표는 답변 카드에서 확인할 수 있어요.');
    }
    return { key: 'orders', say: sayBits.join(' '), blocks, sources, chips, datasets: ['dart/kr-docs'], facts: { orders: docs.orders ?? null, rd: docs.rd ?? null } };
  }

  // ── 7) 뉴스·외신 ───────────────────────────────────────────
  private async newsSection(ref: CompanyRef): Promise<Section> {
    const intel = await this.data.intel(ref.market, ref.key);
    const items = [...(intel?.items ?? [])].sort((a, b) => String(b.d ?? '').localeCompare(String(a.d ?? '')));
    const chips = [`${ref.name} 공시`, `${ref.name} 증권사 리포트`, `${ref.name} 분기 실적`];
    if (!items.length) return this.missingSection('news', `${ref.name} 관련 최근 뉴스·외신 데이터가 확인되지 않았어요.`, chips);
    const cnt = (f: (i: IntelItem) => string | undefined): [string, number][] => {
      const m = new Map<string, number>();
      for (const i of items) { const k = f(i); if (k) m.set(k, (m.get(k) ?? 0) + 1); }
      return [...m.entries()].sort((a, b) => b[1] - a[1]);
    };
    const byType = cnt((i) => i.y); const byCat = cnt((i) => i.c);
    const blocks: QAAnswer['blocks'] = [
      { type: 'metrics', items: [
        { label: '수집 항목', value: `${items.length}건`, sub: items[0]?.d ? `최신 ${items[0].d}` : undefined },
        ...byType.slice(0, 2).map(([k, v]) => ({ label: k, value: `${v}건` })),
        ...(byCat[0] ? [{ label: '최다 분류', value: byCat[0][0], sub: `${byCat[0][1]}건` }] : []),
      ] },
      { type: 'list', title: '최근 뉴스·외신·공시', items: items.slice(0, 8).map((i) => ({
        title: i.t || '(제목 없음)', meta: [i.d, i.s, i.y, i.c].filter(Boolean).join(' · '), url: i.u, text: i.m ? clean(i.m, 150) : undefined, tag: i.y,
      })) },
    ];
    const top = items[0]!;
    const say = `${ref.name} 관련 최근 뉴스·외신은 ${items.length}건이에요. ${byType.map(([k, v]) => `${k} ${v}건`).join(', ')}이고, ${byCat[0] ? `${byCat[0][0]} 관련이 ${byCat[0][1]}건으로 가장 많아요.` : ''} 가장 최근 보도는 ${top.d ?? ''} ${top.s ?? ''} 기사이고, 제목과 링크는 답변 카드에 있어요.`;
    return {
      key: 'news', say, blocks,
      sources: dedupeSources(items.slice(0, 6).map((i) => ({ label: `${i.s ?? '기사'} · ${i.d ?? ''}`, url: i.u || '' }))),
      chips, datasets: [`intel/${ref.market}`], facts: { items: items.slice(0, 8).map((i) => ({ date: i.d, source: i.s, type: i.y, cat: i.c, title: i.t, summary: i.m ? clean(i.m, 200) : null })) },
    };
  }

  // ── 8) 증권사 리포트·컨센서스 ──────────────────────────────
  private async researchSection(ref: CompanyRef): Promise<Section> {
    const res = await this.data.research(ref.market, ref.key);
    const chips = [`${ref.name} 최근 뉴스`, `${ref.name} 분기 실적`, `${ref.name} 밸류에이션`];
    const cur = ref.market === 'kr' ? 'KRW' : 'USD';
    let c = res?.c;
    let reports = res?.r ?? [];
    if (!c && ref.market === 'kr') {
      const kr = await this.data.krCompany(ref.key);
      if (kr?.consensus && (kr.consensus.priceTargetMean || kr.consensus.recommMean)) {
        c = { mean: kr.consensus.priceTargetMean ? Number(String(kr.consensus.priceTargetMean).replace(/,/g, '')) : null, recomm: kr.consensus.recommMean ? Number(kr.consensus.recommMean) : null, date: kr.consensus.createDate };
      }
      if (!reports.length && kr?.reports?.length) reports = kr.reports.map((r) => ({ t: r.title, b: r.broker, d: r.date }));
    }
    const cov = res?.cov ?? 0;
    if ((!c || (!c.mean && c.mean !== 0)) && !reports.length && !(res?.nws?.length)) {
      const why = res?.z || (cov === 0 ? '최근 400일 내 증권사 리포트가 수집되지 않았어요.' : '증권사 리포트·컨센서스 데이터가 확인되지 않았어요.');
      return this.missingSection('research', `${ref.name}: ${why}`, chips, ref.market !== 'kr' ? [{ label: 'SEC EDGAR 공시 목록', url: edgarCompany((await this.data.usCompany(ref.key))?.cik) }] : []);
    }
    const metrics: MetricItem[] = [];
    if (c?.mean != null) metrics.push({ label: '평균 목표주가', value: fmtPrice(c.mean, cur), sub: c.date ? `기준 ${c.date}` : undefined });
    if (c?.high != null || c?.low != null) metrics.push({ label: '목표가 범위', value: `${c?.high != null ? fmtPrice(c.high, cur) : '—'} ~ ${c?.low != null ? fmtPrice(c.low, cur) : '—'}` });
    if (c?.consensus) metrics.push({ label: '투자의견', value: c.consensus, sub: c.buy != null ? `매수 ${c.buy} · 중립 ${c.hold ?? 0} · 매도 ${c.sell ?? 0}` : c.opSrc });
    else if (c?.recomm != null) metrics.push({ label: '투자의견 평균', value: `${fmtNum(c.recomm, 2)} / 5`, sub: c.recomm >= 4 ? '매수 우위' : c.recomm >= 3 ? '중립' : '매도 우위' });
    if (c?.tpN != null) metrics.push({ label: '목표가 제시 리포트', value: `${c.tpN}건` });
    const blocks: QAAnswer['blocks'] = [];
    if (metrics.length) blocks.push({ type: 'metrics', items: metrics });
    const listItems: { title: string; meta?: string; text?: string; url?: string; tag?: string }[] = [];
    for (const r of reports.slice(0, 5)) {
      listItems.push({ title: r.t || '(제목 없음)', meta: [r.d, r.b, r.op, r.tp != null ? `목표주가 ${fmtPrice(r.tp, cur)}` : null].filter(Boolean).join(' · '), url: r.u || r.pdf || undefined, text: r.m ? clean(r.m, 170) : undefined, tag: '리포트' });
    }
    for (const nws of (res?.nws ?? []).slice(0, 5)) listItems.push({ title: nws.t || '', meta: [nws.d, nws.s].filter(Boolean).join(' · '), url: nws.u, tag: '애널리스트 보도' });
    if (listItems.length) blocks.push({ type: 'list', title: reports.length ? '증권사 리포트' : '애널리스트 보도', items: listItems });
    const sources: SourceLink[] = listItems.slice(0, 4).map((i) => ({ label: i.tag === '리포트' ? '리포트 원문' : '보도 링크', url: i.url || '' }));
    for (const r of reports.slice(0, 3)) if (r.pdf) sources.push({ label: '리포트 PDF', url: r.pdf });
    const say = c?.mean != null
      ? `${ref.name}의 컨센서스 평균 목표주가는 ${fmtPrice(c.mean, cur)}이고, ${c.consensus ? `${c.consensus} 의견이에요.` : c.recomm != null ? `투자의견 평균은 5점 만점에 ${fmtNum(c.recomm, 2)}점이에요.` : ''} ${reports.length ? `최근 리포트 ${reports.length}건의 제목과 링크는 답변 카드에 있어요.` : ''}`
      : `${ref.name}은 ${res?.nws?.length ? `애널리스트 보도 ${res.nws.length}건이 확인돼요.` : '수집된 컨센서스가 확인되지 않았어요.'} 자세한 내용은 카드에 있어요.`;
    return { key: 'research', say, blocks, sources: dedupeSources(sources), chips, datasets: [`research/${ref.market}`], facts: { consensus: c ?? null, reports: reports.slice(0, 5).map((r) => ({ date: r.d, broker: r.b, title: r.t, opinion: r.op, target: r.tp, summary: r.m ? clean(r.m, 220) : null })), analystNews: (res?.nws ?? []).slice(0, 4) } };
  }

  // ── 9) 리스크 ──────────────────────────────────────────────
  private async riskSection(ref: CompanyRef): Promise<Section> {
    const intel = await this.data.intel(ref.market, ref.key);
    const items = (intel?.items ?? []).filter((i) => /규제|리스크|위험/.test(i.c ?? ''));
    const chips = [`${ref.name} 최근 뉴스`, `${ref.name} 시나리오·전망`];
    if (!items.length) return this.missingSection('risk', `${ref.name}: 최근 수집 뉴스 중 규제·리스크로 분류된 항목은 없어요. 별도로 정리된 리스크 정형 데이터는 확인되지 않습니다.`, chips);
    const blocks: QAAnswer['blocks'] = [{ type: 'list', title: `규제·리스크 관련 항목 (${items.length}건)`, items: items.slice(0, 6).map((i) => ({ title: i.t || '', meta: [i.d, i.s, i.y, i.c].filter(Boolean).join(' · '), url: i.u, text: i.m ? clean(i.m, 140) : undefined, tag: i.c })) }];
    return { key: 'risk', say: `${ref.name} 관련 규제·리스크로 분류된 최근 보도는 ${items.length}건이에요. ${items[0]?.d ?? ''} ${items[0]?.s ?? ''} 보도가 가장 최근이고, 제목과 링크는 답변 카드에 있어요.`, blocks, sources: dedupeSources(items.slice(0, 4).map((i) => ({ label: `${i.s ?? ''} 보도`, url: i.u || '' }))), chips, datasets: [`intel/${ref.market}`], facts: { items: items.slice(0, 6).map((i) => ({ date: i.d, source: i.s, title: i.t, summary: i.m ? clean(i.m, 160) : null })) } };
  }

  // ── 10) 시나리오 ───────────────────────────────────────────
  private async scenarioSection(ref: CompanyRef): Promise<Section> {
    const res = await this.data.research(ref.market, ref.key);
    const c = res?.c; const cur = ref.market === 'kr' ? 'KRW' : 'USD';
    const chips = [`${ref.name} 증권사 리포트`, `${ref.name} 최근 뉴스`, `${ref.name} 분기 실적`];
    const metrics: MetricItem[] = [];
    if (c?.mean != null) metrics.push({ label: '컨센서스 평균 목표주가', value: fmtPrice(c.mean, cur), sub: c.date ? `기준 ${c.date}` : undefined });
    if (c?.high != null) metrics.push({ label: '목표가 최고', value: fmtPrice(c.high, cur) });
    if (c?.low != null) metrics.push({ label: '목표가 최저', value: fmtPrice(c.low, cur) });
    if (c?.consensus) metrics.push({ label: '투자의견', value: c.consensus });
    const blocks: QAAnswer['blocks'] = [
      { type: 'missing', text: 'Bear·Base·Bull 시나리오별 수치(확률·목표주가)는 저장소 데이터에 수집되어 있지 않습니다. 확인되지 않은 시나리오 숫자를 만들지 않습니다.' },
      ...(metrics.length ? [{ type: 'metrics' as const, items: metrics }] : []),
      ...(metrics.length ? [{ type: 'text' as const, text: '시나리오 대신 실제로 수집된 컨센서스 목표주가 범위와 최근 실적·뉴스를 함께 확인할 수 있어요.' }] : []),
    ];
    const say = c?.mean != null
      ? `${ref.name}의 Bear·Base·Bull 시나리오별 수치는 수집되어 있지 않아요. 대신 실제 컨센서스 평균 목표주가는 ${fmtPrice(c.mean, cur)}이고, 최고 ${c.high != null ? fmtPrice(c.high, cur) : '미확인'}, 최저 ${c.low != null ? fmtPrice(c.low, cur) : '미확인'}이에요.`
      : `${ref.name}의 Bear·Base·Bull 시나리오별 수치는 수집되어 있지 않고, 컨센서스 목표주가도 확인되지 않아요. 최근 실적과 뉴스는 카드에서 확인해 주세요.`;
    return { key: 'scenario', say, blocks, sources: [], chips, datasets: [`research/${ref.market}`], facts: { consensus: c ?? null, scenarioDataAvailable: false } };
  }

  // ── 11) 주가·밸류에이션 ────────────────────────────────────
  private async priceSection(ref: CompanyRef): Promise<Section> {
    const chips = [`${ref.name} 연간 실적`, `${ref.name} 증권사 리포트`, `${ref.name} 최근 뉴스`];
    if (ref.market === 'kr') {
      const c = await this.data.krCompany(ref.key);
      if (!c) return this.missingSection('price', `${ref.name}의 시세 데이터가 확인되지 않았어요.`, chips);
      const cur = 'KRW'; const mcapEok = parseEokString(c.marketCap);
      const items: MetricItem[] = [];
      if (c.price != null) items.push({ label: '현재가', value: fmtPrice(c.price, cur), sub: c.asOf ? `기준 ${c.asOf}` : undefined });
      if (mcapEok != null) items.push({ label: '시가총액', value: fmtEok(mcapEok, cur) });
      if (c.per != null) items.push({ label: 'PER', value: fmtRatio(c.per) });
      if (c.pbr != null) items.push({ label: 'PBR', value: fmtRatio(c.pbr) });
      if (c.divYield != null) items.push({ label: '배당수익률', value: `${fmtNum(c.divYield, 2)}%`, sub: c.dps != null ? `DPS ${fmtPrice(c.dps, cur)}` : undefined });
      if (c.high52 != null || c.low52 != null) items.push({ label: '52주 범위', value: `${c.low52 != null ? fmtPrice(c.low52, cur) : '—'} ~ ${c.high52 != null ? fmtPrice(c.high52, cur) : '—'}` });
      if (c.eps != null) items.push({ label: 'EPS', value: fmtPerShare(c.eps, cur) });
      if (c.foreignRate) items.push({ label: '외국인 보유율', value: String(c.foreignRate) });
      const rows: string[][] = [];
      if (c.per != null) rows.push(['PER (현재)', fmtRatio(c.per)]);
      if (c.cnsPer != null) rows.push(['PER (컨센서스)', fmtRatio(c.cnsPer)]);
      if (c.pbr != null) rows.push(['PBR', fmtRatio(c.pbr)]);
      if (c.bps != null) rows.push(['BPS', fmtPrice(c.bps, cur)]);
      if (c.eps != null) rows.push(['EPS', fmtPerShare(c.eps, cur)]);
      if (c.cnsEps != null) rows.push(['EPS (컨센서스)', fmtPerShare(c.cnsEps, cur)]);
      if (c.evEbitda != null) rows.push(['EV/EBITDA', fmtRatio(c.evEbitda)]);
      if (c.shares != null) rows.push(['상장주식수', fmtShares(c.shares)]);
      const blocks: QAAnswer['blocks'] = [{ type: 'metrics', items }, ...(rows.length ? [{ type: 'table' as const, cols: ['밸류에이션 지표', '값'], rows, note: `시세·밸류에이션 기준 ${c.asOf ?? '—'} · 출처 네이버금융` }] : [])];
      const say = `${ref.name} 현재가는 ${c.price != null ? fmtPrice(c.price, cur) : '미확인'}, 시가총액은 ${mcapEok != null ? fmtEok(mcapEok, cur, true) : '미확인'}입니다. PER은 ${c.per != null ? fmtNum(c.per, 2) + '배' : '미확인'}, PBR은 ${c.pbr != null ? fmtNum(c.pbr, 2) + '배' : '미확인'}이에요.`;
      return { key: 'price', say, blocks, sources: dedupeSources([{ label: '네이버금융 기업분석', url: c.source || '' }]), chips, datasets: ['companies-kr'], facts: { price: c.price, marketCap: c.marketCap, per: c.per, pbr: c.pbr, eps: c.eps, dps: c.dps, high52: c.high52, low52: c.low52, asOf: c.asOf } };
    }
    const u = await this.data.usCompany(ref.key);
    const secRec = await this.data.sectorRec(ref.market, ref.key);
    if (!u?.val && !secRec) return this.missingSection('price', `${ref.name}의 시세·밸류에이션 데이터가 확인되지 않았어요.`, chips);
    const cur = normCur(u?.cur, u?.fin?.unit);
    const items: MetricItem[] = [];
    if (u?.val?.price != null) items.push({ label: '현재가', value: fmtPrice(u.val.price, cur) });
    if (u?.val?.marketCapUsd != null) items.push({ label: '시가총액', value: fmtEok(u.val.marketCapUsd / 1e8, 'USD') });
    if (u?.val?.per != null) items.push({ label: 'PER', value: fmtRatio(u.val.per), sub: u.val.perBasis });
    if (u?.val?.pbr != null) items.push({ label: 'PBR', value: fmtRatio(u.val.pbr) });
    if (u?.val?.evEbitda != null) items.push({ label: 'EV/EBITDA', value: fmtRatio(u.val.evEbitda) });
    if (u?.val?.epsCalc != null) items.push({ label: 'EPS (계산)', value: fmtPerShare(u.val.epsCalc, cur) });
    if (secRec?.cap && secRec.cap !== '—') items.push({ label: '섹터 분류 시총', value: secRec.cap });
    const blocks: QAAnswer['blocks'] = [items.length ? { type: 'metrics', items } : { type: 'missing', text: '시세·밸류에이션 수치가 확인되지 않았습니다.' }, ...(secRec?.med ? [{ type: 'text' as const, text: `섹터 중위 PER ${fmtNum(secRec.med.per ?? 0, 1)}배 · 영업이익률 ${fmtNum(secRec.med.opm ?? 0, 1)}% · 성장률 ${fmtNum(secRec.med.growth ?? 0, 1)}%` }] : [])];
    const say = u?.val?.price != null ? `${ref.name} 현재가는 ${fmtPrice(u.val.price, cur)}이고, PER은 ${u.val.per != null ? fmtNum(u.val.per, 2) + '배' : '미확인'}이에요. 시가총액은 ${u.val.marketCapUsd != null ? fmtEok(u.val.marketCapUsd / 1e8, 'USD', true) : '미확인'}입니다.` : `${ref.name}의 시세·밸류에이션 수치는 확인된 데이터가 없어요.`;
    return { key: 'price', say, blocks, sources: dedupeSources([{ label: 'SEC EDGAR 기업 페이지', url: edgarCompany(u?.cik) }]), chips, datasets: ['us-fundamentals', 'sectors/us'], facts: { price: u?.val?.price ?? null, marketCapUsd: u?.val?.marketCapUsd ?? null, per: u?.val?.per ?? null, pbr: u?.val?.pbr ?? null, cur } };
  }

  // ── 비교 ───────────────────────────────────────────────────
  private async compareAnswer(a: IndexEntry, b: IndexEntry): Promise<QAAnswer> {
    if (a.k === b.k && a.m === b.m) return this.companyAnswer(a, `${a.n} 개요`, parseIntent('개요'));
    interface Snap {
      e: IndexEntry; name: string; isKr: boolean; exch: string; cur: string; unit: string;
      price: number | null; mcapEok: number | null; per: number | null; pbr: number | null; cik: number | null;
      cols: string[]; consensus: boolean[];
      revenue: (number | null)[] | null; op: (number | null)[] | null; net: (number | null)[] | null; opm: (number | null)[] | null;
      dartRcept: string; naverUrl: string;
    }
    const loadSnap = async (e: IndexEntry): Promise<Snap> => {
      if (e.m === 'kr') {
        const c = await this.data.krCompany(e.k);
        const f = c?.fin;
        return {
          e, name: c?.name || e.n, isKr: true, exch: c?.market || e.mk || 'KRX', cur: 'KRW', unit: f?.unit || '억원',
          price: c?.price ?? null, mcapEok: parseEokString(c?.marketCap), per: c?.per ?? null, pbr: c?.pbr ?? null, cik: null,
          cols: f?.cols ?? [], consensus: f?.consensus ?? [], revenue: f?.revenue ?? null, op: f?.op ?? null, net: f?.net ?? null, opm: f?.opm ?? null,
          dartRcept: f?.dartRceptNo || c?.dart?.annual?.rceptNo || '', naverUrl: c?.source || '',
        };
      }
      const u = await this.data.usCompany(e.k);
      const f = u?.fin; const cur = normCur(u?.cur, f?.unit);
      return {
        e, name: e.n, isKr: false, exch: u?.exch || e.mk || 'US', cur, unit: f?.unit || `${cur} 백만`,
        price: u?.val?.price ?? null, mcapEok: u?.val?.marketCapUsd != null ? u.val.marketCapUsd / 1e8 : null,
        per: u?.val?.per ?? null, pbr: u?.val?.pbr ?? null, cik: u?.cik ?? null,
        cols: f?.cols ?? [], consensus: [], revenue: f?.revenue ?? null, op: f?.op ?? null, net: f?.net ?? null, opm: f?.opm ?? null,
        dartRcept: '', naverUrl: '',
      };
    };
    const [A, B, qa, qb] = await Promise.all([loadSnap(a), loadSnap(b), this.data.quarters(a.m, a.k), this.data.quarters(b.m, b.k)]);
    const finVal = (x: Snap, field: 'revenue' | 'op' | 'net' | 'opm'): { v: number | null; year: string | null } => {
      const arr = x[field]; if (!arr || !x.cols.length) return { v: null, year: null };
      for (let i = arr.length - 1; i >= 0; i--) if (arr[i] != null && !x.consensus[i]) return { v: arr[i]!, year: x.cols[i]! };
      return { v: null, year: null };
    };
    const money = (x: Snap, v: number | null | undefined, spoken = false): string => (v == null ? '—' : fmtMoney(v, x.unit, x.cur, spoken));
    const latestQ = (q: QuarterRec | null): { key: string; row: QuarterRow | null; cur: string; unit: string } => {
      if (!q?.q) return { key: '—', row: null, cur: 'USD', unit: '' };
      const ks = Object.keys(q.q).filter((k) => q.q[k]).sort();
      const k = ks[ks.length - 1] ?? '—';
      return { key: k, row: q.q[k] ?? null, cur: normCur(q.cur, q.u), unit: q.u || 'USD 백만' };
    };
    const QA = latestQ(qa), QB = latestQ(qb);
    const qMoney = (Q: typeof QA, v: number | null | undefined, spoken = false): string => (v == null ? '—' : fmtMoney(v, Q.unit, Q.cur, spoken));
    const opmOf = (r: QuarterRow | null): string => (r?.op != null && r.rev ? `${fmtNum((r.op / r.rev) * 100, 1)}%` : '—');
    const ra = finVal(A, 'revenue'), rb = finVal(B, 'revenue');
    const oa = finVal(A, 'op'), ob = finVal(B, 'op'), na = finVal(A, 'net'), nb = finVal(B, 'net'), ma = finVal(A, 'opm'), mb = finVal(B, 'opm');
    const rows: string[][] = [
      ['시장 · 거래소', A.exch, B.exch],
      ['보고 통화', A.cur, B.cur],
      ['현재가', A.price != null ? fmtPrice(A.price, A.cur) : '—', B.price != null ? fmtPrice(B.price, B.cur) : '—'],
      ['시가총액', A.mcapEok != null ? fmtEok(A.mcapEok, A.cur) : '—', B.mcapEok != null ? fmtEok(B.mcapEok, B.cur) : '—'],
      ['PER', A.per != null ? fmtRatio(A.per) : '—', B.per != null ? fmtRatio(B.per) : '—'],
      ['PBR', A.pbr != null ? fmtRatio(A.pbr) : '—', B.pbr != null ? fmtRatio(B.pbr) : '—'],
      ['최근 회계연도', ra.year ?? '—', rb.year ?? '—'],
      ['연간 매출액', money(A, ra.v), money(B, rb.v)],
      ['영업이익', money(A, oa.v), money(B, ob.v)],
      ['당기순이익', money(A, na.v), money(B, nb.v)],
      ['영업이익률', ma.v != null ? `${fmtNum(ma.v, 2)}%` : '—', mb.v != null ? `${fmtNum(mb.v, 2)}%` : '—'],
      ['최신 분기', QA.key === '—' ? '—' : QA.key.replace('Q', ' Q'), QB.key === '—' ? '—' : QB.key.replace('Q', ' Q')],
      ['분기 매출액', qMoney(QA, QA.row?.rev), qMoney(QB, QB.row?.rev)],
      ['분기 영업이익', qMoney(QA, QA.row?.op), qMoney(QB, QB.row?.op)],
      ['분기 영업이익률', opmOf(QA.row), opmOf(QB.row)],
    ];
    const diffCur = A.cur !== B.cur;
    const note = `두 기업의 실데이터 비교${diffCur ? ' · 보고 통화가 달라 환율 환산 없이 각자 보고 통화로 표시' : ''} · 해외 기업의 분기 라벨은 보고 기간 종료 달력 분기`;
    const blocks: QAAnswer['blocks'] = [
      { type: 'metrics', items: [
        { label: `${A.name} 최근 매출`, value: money(A, ra.v, true), sub: ra.year ? `${ra.year} 회계연도` : undefined },
        { label: `${B.name} 최근 매출`, value: money(B, rb.v, true), sub: rb.year ? `${rb.year} 회계연도` : undefined },
        { label: `${A.name} 시가총액`, value: A.mcapEok != null ? fmtEok(A.mcapEok, A.cur, true) : '미확인' },
        { label: `${B.name} 시가총액`, value: B.mcapEok != null ? fmtEok(B.mcapEok, B.cur, true) : '미확인' },
      ] },
      { type: 'table', cols: ['지표', A.name, B.name], rows, note },
    ];
    const say = `${withAnd(A.name)} ${B.name} 비교입니다. 최근 회계연도 매출은 ${A.name} ${money(A, ra.v, true).replace('—', '미확인')}, ${B.name} ${money(B, rb.v, true).replace('—', '미확인')}이고, 영업이익은 ${A.name} ${money(A, oa.v, true).replace('—', '미확인')}, ${B.name} ${money(B, ob.v, true).replace('—', '미확인')}예요. 최신 분기 매출은 ${A.name} ${qMoney(QA, QA.row?.rev, true).replace('—', '미확인')}, ${B.name} ${qMoney(QB, QB.row?.rev, true).replace('—', '미확인')}입니다. 자세한 비교표는 카드에 있어요.`;
    const sources: SourceLink[] = [];
    const krLink = async (x: Snap): Promise<void> => {
      sources.push({ label: `${x.name} DART 사업보고서`, url: dartUrl(x.dartRcept) }, { label: `${x.name} 네이버금융`, url: x.naverUrl });
      if (!x.naverUrl) { const sec = await this.data.sectorRec('kr', x.e.k); if (sec?.src) sources.push({ label: `${x.name} 네이버금융`, url: sec.src }); }
    };
    if (A.isKr) await krLink(A); else sources.push({ label: `${A.name} SEC EDGAR`, url: edgarCompany(A.cik) });
    if (B.isKr) await krLink(B); else sources.push({ label: `${B.name} SEC EDGAR`, url: edgarCompany(B.cik) });
    this.data.warmCompany(a.m, a.k); this.data.warmCompany(b.m, b.k);
    const datasets = new Set<string>(['quarters/kr', 'quarters/us']);
    if (A.isKr || B.isKr) datasets.add('companies-kr');
    if (!A.isKr || !B.isKr) datasets.add('us-fundamentals');
    return {
      intent: ['compare'], title: `${A.name} vs ${B.name}`, subtitle: `${A.exch} vs ${B.exch} · 최근 회계연도·최신 분기 실적 비교`,
      say, blocks, sources: dedupeSources(sources), chips: [`${A.name} 3분기 실적`, `${B.name} 3분기 실적`, `${B.name} 최근 뉴스`, `${A.name} 최근 뉴스`],
      datasets: [...datasets], asOf: this.data.index?.meta.asOf,
      facts: {
        A: { name: A.name, cur: A.cur, unit: A.unit, revenue: ra, op: oa, net: na, opm: ma, quarter: QA.key, quarterRev: QA.row?.rev ?? null, quarterOp: QA.row?.op ?? null, marketCapEok: A.mcapEok, per: A.per, pbr: A.pbr },
        B: { name: B.name, cur: B.cur, unit: B.unit, revenue: rb, op: ob, net: nb, opm: mb, quarter: QB.key, quarterRev: QB.row?.rev ?? null, quarterOp: QB.row?.op ?? null, marketCapEok: B.mcapEok, per: B.per, pbr: B.pbr },
      },
      company: refOf(a),
    };
  }

  private missingSection(key: string, text: string, chips: string[], sources: SourceLink[] = []): Section {
    return { key, say: text.endsWith('.') || text.endsWith('요') ? text : `${text}`, blocks: [{ type: 'missing', text }], sources: dedupeSources(sources), chips, datasets: [] };
  }
}

export const EXAMPLES = [
  '삼성전자 3분기 실적은?',
  '오뚜기 DART 공시랑 주요 제품 알려줘',
  '엔비디아 실적과 최근 뉴스 알려줘',
  'ASML 매출 알려줘',
  '삼성전자 vs SK하이닉스 비교해 줘',
];

const SECTION_LABEL: Record<string, string> = {
  unit: '통화·단위', overview: '기업 개요', finance: '재무·실적', dart: '공시', products: '주요 제품',
  orders: '수주·R&D', news: '뉴스·외신', research: '증권사 리포트', risk: '리스크', scenario: '시나리오', price: '주가·밸류에이션',
};
