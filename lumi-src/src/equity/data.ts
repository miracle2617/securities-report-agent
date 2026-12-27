import type { IndexEntry, Market } from './types';

/** 저장소 안 경로: LUMI 페이지는 /securities-report-agent/lumi/ 에 있고 데이터는 ../data/ 에 있다 */
export const LUMI_DATA = new URL('./data/', document.baseURI).href;
export const ROOT_DATA = new URL('../data/', document.baseURI).href;

export interface FetchTiming { url: string; ms: number; ok: boolean; cached: boolean }
export const timings: FetchTiming[] = [];

const memory = new Map<string, Promise<unknown>>();
/** 이미 받아 둔 응답인지 (캐시 적중 지표) */
export const loadedUrls = new Set<string>();

function cacheKey(url: string): string { return url; }

function loadJson<T>(url: string): Promise<T | null> {
  const key = cacheKey(url);
  const hit = memory.get(key) as Promise<T | null> | undefined;
  if (hit) return hit;
  const p = (async (): Promise<T | null> => {
    const t = performance.now();
    try {
      const r = await fetch(url, { cache: 'force-cache' });
      if (!r.ok) {
        timings.push({ url, ms: performance.now() - t, ok: false, cached: false });
        if (r.status === 404) return null;
        throw new Error(`HTTP ${r.status}`);
      }
      const j = (await r.json()) as T;
      loadedUrls.add(key);
      timings.push({ url, ms: performance.now() - t, ok: true, cached: false });
      return j;
    } catch (e) {
      console.warn('[LUMI] 데이터를 불러오지 못했어요:', url, e);
      memory.delete(key); // 다음에 다시 시도
      timings.push({ url, ms: performance.now() - t, ok: false, cached: false });
      return null;
    }
  })();
  memory.set(key, p);
  return p;
}

/** `window.VAR = {...};` 형태의 JS 데이터 파일을 텍스트로 받아 JSON만 꺼낸다 */
async function loadJsVar<T>(url: string, varName: string): Promise<T | null> {
  const key = `js:${url}`;
  const hit = memory.get(key) as Promise<T | null> | undefined;
  if (hit) return hit;
  const p = (async (): Promise<T | null> => {
    const t = performance.now();
    try {
      const r = await fetch(url, { cache: 'force-cache' });
      if (!r.ok) { timings.push({ url, ms: performance.now() - t, ok: false, cached: false }); return null; }
      const text = await r.text();
      const at = text.indexOf(`${varName}=`);
      const start = text.indexOf('{', at >= 0 ? at : 0);
      if (start < 0) return null;
      const body = text.slice(start).trim().replace(/;\s*$/, '');
      const j = JSON.parse(body) as T;
      loadedUrls.add(key);
      timings.push({ url, ms: performance.now() - t, ok: true, cached: false });
      return j;
    } catch (e) {
      console.warn('[LUMI] JS 데이터를 읽지 못했어요:', url, e);
      memory.delete(key);
      timings.push({ url, ms: performance.now() - t, ok: false, cached: false });
      return null;
    }
  })();
  memory.set(key, p);
  return p;
}

/** 데이터 샤드 버킷: 대문자 글자코드 합 % 64 (저장소 수집 스크립트와 같은 규칙) */
export function bucket(key: string): string {
  let s = 0;
  for (const ch of String(key || '').toUpperCase()) s += ch.charCodeAt(0);
  return String(s % 64).padStart(2, '0');
}

// ── 타입 (실제 데이터 파일 필드 그대로) ───────────────────────
export interface KrFin {
  cols: string[]; consensus: boolean[]; unit: string;
  revenue?: (number | null)[]; op?: (number | null)[]; net?: (number | null)[]; opm?: (number | null)[];
  roe?: (number | null)[]; debt?: (number | null)[]; per?: (number | null)[]; pbr?: (number | null)[];
  bps?: (number | null)[]; eps?: (number | null)[]; assets?: (number | null)[]; liab?: (number | null)[];
  equity?: (number | null)[]; cashOp?: (number | null)[]; cashInv?: (number | null)[]; cashFin?: (number | null)[];
  capex?: (number | null)[]; fcf?: (number | null)[]; source?: string; dartRceptNo?: string;
}
export interface KrCompany {
  market?: string; currency?: string; country?: string; name: string; code: string; kind?: string;
  price?: number | null; marketCap?: string | null; per?: number | null; eps?: number | null;
  cnsPer?: number | null; cnsEps?: number | null; pbr?: number | null; bps?: number | null;
  evEbitda?: number | null; pcr?: number | null; divYield?: number | null; dps?: number | null;
  high52?: number | null; low52?: number | null; foreignRate?: string | null; shares?: number | null;
  industryCode?: string; industryPeers?: string[]; peerBasis?: string;
  consensus?: { priceTargetMean?: string | null; recommMean?: string | null; createDate?: string };
  reports?: { title?: string; broker?: string; date?: string }[];
  overview?: string[]; fin?: KrFin; segments?: { n: string; share?: number | null }[];
  source?: string; asOf?: string; partial?: boolean; peerWhy?: Record<string, string>;
  description?: string; aliases?: string[]; sector?: string; oneLiner?: string;
  products?: { n?: string; d?: string; u?: string; s?: number | null }[];
  productInfo?: { status?: string; products?: { name?: string; sharePct?: number | null; description?: string | null }[] };
  dart?: { corpCode?: string; annual?: { rceptNo?: string; reprt?: string; url?: string }; latest?: Record<string, unknown> };
  peerWhy2?: unknown;
}
export interface UsFin {
  cols: string[]; unit: string;
  revenue?: (number | null)[]; op?: (number | null)[]; net?: (number | null)[]; opm?: (number | null)[];
  eps?: (number | null)[]; equity?: (number | null)[]; assets?: (number | null)[]; liab?: (number | null)[];
}
export interface UsFund {
  name: string; cik: number | null; exch: string; sic: string; cur: string;
  fin?: UsFin; q?: { period?: string; revenue?: number; op?: number; net?: number } | null;
  val?: { price?: number; shares?: number; marketCapUsd?: number; per?: number; perBasis?: string; epsCalc?: number; pbr?: number; evEbitda?: number };
  biz?: { url?: string; form?: string; filed?: string; sourceGrade?: string; from?: string };
  prUrl?: string; peers?: string[]; peerBasis?: string; src?: string; asOf?: string;
}
export interface ExtrasKr {
  p?: string[]; q?: string | null;
  is?: [string, (number | null)[], number | null][];
  bs?: [string, (number | null)[], number | null][];
  cf?: [string, (number | null)[], number | null][];
  pr?: [string, number | null, string | null][];
}
export interface ExtrasUs {
  name?: string; unit?: string; periods?: string[]; qlabel?: string | null;
  is?: { k: string; v: (number | null)[] }[]; bs?: { k: string; v: (number | null)[]; q?: number | null }[];
  cf?: { k: string; v: (number | null)[]; q?: number | null }[];
  lead?: { backlog?: number | null; inventory?: number | null; invTurn?: number | null; dso?: number | null };
  cap?: Record<string, unknown>; gov?: Record<string, unknown>; cust?: { top?: unknown; share?: unknown };
  src?: string; grade?: string;
}
export interface QuarterRec { fs?: string; cur?: string; u?: string; cik?: number; q: Record<string, QuarterRow> }
export interface QuarterRow {
  rev?: number | null; op?: number | null; net?: number | null; ocf?: number | null; eps?: number | null;
  assets?: number | null; liab?: number | null; equity?: number | null;
  revY?: number | null; opY?: number | null; netY?: number | null; revP?: number | null; opP?: number | null; netP?: number | null;
  r?: string; d?: string; derived?: string;
}
export interface IntelItem { y?: string; c?: string; d?: string; s?: string; t?: string; u?: string; m?: string }
export interface IntelRec { n?: string; items?: IntelItem[] }
export interface ResearchReport { id?: number; d?: string; b?: string; t?: string; u?: string; pdf?: string | null; tp?: number | null; op?: string | null; m?: string | null }
export interface ResearchRec {
  n?: string; asOf?: string; c?: { mean?: number | null; low?: number | null; high?: number | null; recomm?: number | null; date?: string; src?: string; tpN?: number; tpSrc?: string; buy?: number; hold?: number; sell?: number; opN?: number; opSrc?: string; consensus?: string };
  r?: ResearchReport[]; nws?: { t?: string; u?: string; s?: string; d?: string }[]; cov?: number; z?: string; e?: number; src?: string;
}
export interface SectorRec {
  n?: string; m?: string; s?: string; sub?: string; v?: string; sec?: string; a?: string; b?: string;
  rank?: [number, number]; cap?: string; cur?: string; ov?: string[]; pr?: [string, string, string, string][];
  od?: unknown[]; ct?: string[]; amt?: unknown[]; kpi?: [string, string, string][];
  med?: { opm?: number; per?: number; growth?: number }; peers?: string[]; src?: string; asOf?: string;
}
export interface EnrichRec {
  n?: string; mk?: string; asOf?: string;
  pd?: Record<string, { d?: string; u?: string; t?: number; srcN?: number; src?: string[] }>;
  cp?: Record<string, unknown>; fq?: Record<string, unknown>; numList?: unknown[];
  r?: { pd?: number; cp?: number; fq?: number; numOk?: number; num?: number; single?: number };
  src?: string[];
}
export interface DartFiling { d?: string; t?: string; r?: string; k?: string; rm?: string }
export interface DartDocs {
  name?: string; rcept_no?: string; docName?: string; url?: string; tables?: number; fetchedAt?: string;
  productMix?: { n?: string; share?: number; revenue?: number }[]; productUnit?: string; productTitle?: string;
  orders?: { title?: string; ctx?: string; unit?: string; header?: string[]; rows?: string[][] }[];
  rd?: { title?: string; unit?: string; rows?: string[][] };
  util?: { title?: string; unit?: string; rows?: string[][] };
}
export interface DartFinRec {
  corp_code?: string; fsDiv?: string; fsName?: string; annualRceptNo?: string; annualReprt?: string; unit?: string;
  years?: Record<string, { assets?: number; liab?: number; equity?: number; revenue?: number; op?: number; net?: number; rcept_no?: string; reprt?: string }>;
  latest?: { assets?: number; liab?: number; equity?: number; revenue?: number; op?: number; net?: number; period?: string; periodName?: string; rcept_no?: string; reprt?: string };
}
export interface UsFin12Rec {
  cik?: number; entity?: string; periodEnd?: string[]; revenue?: (number | null)[]; operatingIncome?: (number | null)[];
  netIncome?: (number | null)[]; epsDiluted?: (number | null)[]; equity?: (number | null)[]; assets?: (number | null)[];
  ocf?: (number | null)[]; capex?: (number | null)[]; cash?: (number | null)[]; shares?: (number | null)[];
  filings?: Record<string, { form?: string; filed?: string; end?: string }>; source?: string;
}
export interface UsProductRec {
  ticker?: string; cik?: number; name?: string; status?: string;
  products?: { n?: string; d?: string | null; u?: string | null; s?: number | null }[];
  item1_url?: string; filed?: string; checkedAt?: string; excerpt?: string;
}
export interface SearchIndex {
  meta: { asOf?: string; generatedAt?: string; builtAt?: string; counts?: { kr: number; us: number }; coverage?: unknown; disclaimer?: string };
  sectors: { id: string; label: string; en?: string; short?: string; chain?: string[]; kpis?: string[]; orderType?: string; opm?: number; per?: number; growth?: number }[];
  kr: IndexEntry[]; us: IndexEntry[];
}

// ── 로더 ─────────────────────────────────────────────────────
export class EquityData {
  index: SearchIndex | null = null;
  private sectorMap = new Map<string, { id: string; label: string; en?: string; short?: string; chain?: string[]; kpis?: string[]; orderType?: string; opm?: number; per?: number; growth?: number }>();
  private krPromise: Promise<Record<string, KrCompany> | null> | null = null;
  private usFundPromise: Promise<{ companies: Record<string, UsFund>; asOf?: string; note?: string } | null> | null = null;
  private usUnivPromise: Promise<Record<string, { name?: string; cik?: number; exchange?: string; indices?: string[] }> | null> | null = null;
  private usFin12Promise: Promise<Record<string, UsFin12Rec> | null> | null = null;
  private extrasKrPromise: Promise<{ kr?: Record<string, ExtrasKr>; us?: Record<string, ExtrasUs> } | null> | null = null;
  private extrasUsPromise: Promise<Record<string, ExtrasUs> | null> | null = null;
  private krProductsPromise: Promise<Record<string, { name?: string; status?: string; products?: { name?: string; sharePct?: number | null; description?: string | null; use?: string | null; sourceUrl?: string }[] }> | null> | null = null;
  private usProductsPromise: Promise<Record<string, UsProductRec> | null> | null = null;
  private dartDocsPromise: Promise<Record<string, DartDocs> | null> | null = null;
  private dartFinPromise: Promise<Record<string, DartFinRec> | null> | null = null;
  private dartCashPromise: Promise<Record<string, unknown> | null> | null = null;
  private seedPromise: Promise<{ kr?: Record<string, { aliases?: string[]; sector?: string; oneLiner?: string; products?: { n?: string; d?: string; u?: string; s?: number | null }[]; segments?: { n?: string; share?: number | null; note?: string }[]; peers?: string[]; peerWhy?: Record<string, string> }>; world?: Record<string, { aliases?: string[]; sector?: string; oneLiner?: string; products?: { n?: string; d?: string; u?: string; s?: number | null }[]; segments?: { n?: string; share?: number | null; note?: string }[]; peers?: string[]; peerWhy?: Record<string, string> }> } | null> | null = null;
  seed: Awaited<EquityData['seedPromise']> = null;

  // ── 즉시(작은 파일) ────────────────────────────────────────
  async loadIndex(): Promise<SearchIndex | null> {
    if (this.index) return this.index;
    const idx = await loadJson<SearchIndex>(`${LUMI_DATA}search-index.json`);
    if (idx) {
      this.index = idx;
      for (const s of idx.sectors || []) this.sectorMap.set(s.id, s);
    }
    return idx;
  }
  async loadSeed(): Promise<Awaited<EquityData['seedPromise']>> {
    if (!this.seedPromise) this.seedPromise = loadJson(`${ROOT_DATA}company-seed.json`).then((v) => (this.seed = v ?? null));
    return this.seedPromise;
  }
  usUniverse(): Promise<Record<string, { name?: string; cik?: number; exchange?: string; indices?: string[] }> | null> {
    if (!this.usUnivPromise) this.usUnivPromise = loadJson<{ companies: Record<string, { name?: string; cik?: number; exchange?: string; indices?: string[] }> }>(`${ROOT_DATA}us-universe.json`).then((j) => j?.companies ?? null);
    return this.usUnivPromise;
  }
  sector(id: string | undefined | null) { return id ? this.sectorMap.get(id) ?? null : null; }

  // ── 종목 기본 (eager 백그라운드 예열 대상) ─────────────────
  private krResolved: Record<string, KrCompany> | null = null;
  krAll(): Promise<Record<string, KrCompany> | null> {
    if (!this.krPromise) this.krPromise = loadJson<Record<string, KrCompany>>(`${ROOT_DATA}companies-kr.json`).then((j) => (this.krResolved = j));
    return this.krPromise;
  }
  /** 이미 받아 둔 경우에만 동기로 꺼낸다 (기다리지 않고 출처 링크를 붙일 때) */
  krPeek(code: string): KrCompany | null {
    return this.krResolved?.[code] ?? null;
  }
  async krCompany(code: string): Promise<KrCompany | null> {
    const all = await this.krAll();
    return all?.[code] ?? null;
  }
  usFund(): Promise<{ companies: Record<string, UsFund>; asOf?: string; note?: string } | null> {
    if (!this.usFundPromise) this.usFundPromise = loadJson(`${LUMI_DATA}us-fundamentals.json`);
    return this.usFundPromise;
  }
  async usCompany(ticker: string): Promise<UsFund | null> {
    const all = await this.usFund();
    return all?.companies?.[ticker.toUpperCase()] ?? null;
  }
  usFin12(): Promise<Record<string, UsFin12Rec> | null> {
    if (!this.usFin12Promise) this.usFin12Promise = loadJson<{ companies: Record<string, UsFin12Rec> }>(`${ROOT_DATA}us-financials.json`).then((j) => j?.companies ?? null);
    return this.usFin12Promise;
  }

  // ── 상세 데이터 (필요할 때만) ───────────────────────────────
  extrasKr(): Promise<{ kr?: Record<string, ExtrasKr>; us?: Record<string, ExtrasUs> } | null> {
    if (!this.extrasKrPromise) this.extrasKrPromise = loadJsVar(`${ROOT_DATA}company-extras.js`, 'window.SRS_EXTRAS');
    return this.extrasKrPromise;
  }
  async krExtras(code: string): Promise<ExtrasKr | null> {
    const all = await this.extrasKr();
    return all?.kr?.[code] ?? null;
  }
  extrasUs(): Promise<Record<string, ExtrasUs> | null> {
    if (!this.extrasUsPromise) this.extrasUsPromise = loadJson<{ companies: Record<string, ExtrasUs> }>(`${ROOT_DATA}company-extras-us.json`).then((j) => j?.companies ?? null);
    return this.extrasUsPromise;
  }
  async usExtras(ticker: string): Promise<ExtrasUs | null> {
    const all = await this.extrasUs();
    return all?.[ticker.toUpperCase()] ?? null;
  }
  krProducts(): Promise<Record<string, { name?: string; status?: string; products?: { name?: string; sharePct?: number | null; description?: string | null; use?: string | null; sourceUrl?: string }[] }> | null> {
    if (!this.krProductsPromise) this.krProductsPromise = loadJson<{ companies: Record<string, { name?: string; status?: string; products?: { name?: string; sharePct?: number | null; description?: string | null; use?: string | null; sourceUrl?: string }[] }> }>(`${ROOT_DATA}companies-products.json`).then((j) => j?.companies ?? null);
    return this.krProductsPromise;
  }
  async krProduct(code: string) {
    const all = await this.krProducts();
    return all?.[code] ?? null;
  }
  usProducts(): Promise<Record<string, UsProductRec> | null> {
    if (!this.usProductsPromise) this.usProductsPromise = loadJson<{ companies: Record<string, UsProductRec> }>(`${ROOT_DATA}companies-products-us.json`).then((j) => j?.companies ?? null);
    return this.usProductsPromise;
  }
  async usProduct(ticker: string): Promise<UsProductRec | null> {
    const all = await this.usProducts();
    return all?.[ticker.toUpperCase()] ?? null;
  }
  dartDocs(): Promise<Record<string, DartDocs> | null> {
    if (!this.dartDocsPromise) this.dartDocsPromise = loadJson(`${ROOT_DATA}dart/kr-docs.json`);
    return this.dartDocsPromise;
  }
  async dartDoc(code: string): Promise<DartDocs | null> {
    const all = await this.dartDocs();
    return all?.[code] ?? null;
  }
  dartFin(): Promise<Record<string, DartFinRec> | null> {
    if (!this.dartFinPromise) this.dartFinPromise = loadJson(`${ROOT_DATA}dart/kr-fin.json`);
    return this.dartFinPromise;
  }
  dartCash(): Promise<Record<string, unknown> | null> {
    if (!this.dartCashPromise) this.dartCashPromise = loadJson(`${ROOT_DATA}dart/kr-cash.json`);
    return this.dartCashPromise;
  }

  // ── 64샤드 데이터 ─────────────────────────────────────────
  async shard<T>(name: 'quarters' | 'intel' | 'research' | 'sectors' | 'enrichment', market: Market, key: string): Promise<T | null> {
    const b = bucket(key);
    const j = await loadJson<{ c?: Record<string, T> }>(`${ROOT_DATA}${name}/${market}/${b}.json`);
    return j?.c?.[key] ?? null;
  }
  quarters(market: Market, key: string) { return this.shard<QuarterRec>('quarters', market, key); }
  intel(market: Market, key: string) { return this.shard<IntelRec>('intel', market, key); }
  research(market: Market, key: string) { return this.shard<ResearchRec>('research', market, key); }
  sectorRec(market: Market, key: string) { return this.shard<SectorRec>('sectors', market, key); }
  enrichment(market: Market, key: string) { return this.shard<EnrichRec>('enrichment', market, key); }
  async dartFilings(code: string): Promise<{ n?: string; items?: DartFiling[] } | null> {
    const b = bucket(code);
    const j = await loadJson<{ c?: Record<string, { n?: string; items?: DartFiling[] }> }>(`${ROOT_DATA}dart/kr-filings/${b}.json`);
    return j?.c?.[code] ?? null;
  }

  // ── 시작할 때·유휴 시간에 미리 받기 ────────────────────────
  async preloadCore(): Promise<void> {
    await this.loadIndex();
    this.warmBackground(); // 종목 기본 파일(국내 6.3MB·해외 4.4MB)을 인덱스가 오자마자 백그라운드로 받기 시작
    void Promise.allSettled([this.loadSeed(), this.usUniverse(), this.dartDocs(), this.dartFin(), this.dartCash()]);
  }
  /** 크기가 큰 종목 기본 파일은 화면이 뜬 뒤 곧바로 백그라운드로 받아 둔다 */
  warmBackground(): void {
    const run = (): void => {
      void Promise.allSettled([this.krAll(), this.usFund(), this.usFin12()]);
    };
    // 첫 질문이 바로 들어오면 샤드 요청이 먼저 나가도록 반 박자 뒤에 시작한다 (인덱스는 이미 즉시 응답)
    setTimeout(run, 650);
  }
  /** 한 종목을 답한 뒤 그 종목의 나머지 샤드를 미리 받아 다음 질문을 즉시 응답하게 한다 */
  warmCompany(market: Market, key: string): void {
    const run = (): void => {
      void Promise.allSettled([this.sectorRec(market, key), this.intel(market, key), this.research(market, key), this.quarters(market, key), this.enrichment(market, key)]);
      if (market === 'kr') void Promise.allSettled([this.dartFilings(key), this.krExtras(key)]);
      else void Promise.allSettled([this.usExtras(key)]);
    };
    setTimeout(run, 250);
  }
  isCached(urlPart: string): boolean {
    for (const k of loadedUrls) if (k.includes(urlPart)) return true;
    return false;
  }
}
