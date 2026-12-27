/** 통화·단위 표기. 해외 종목에는 절대 '원'을 붙이지 않는다 — 보고 통화를 그대로 쓴다. */

export const CURRENCY_KO: Record<string, string> = {
  KRW: '원', USD: '달러', EUR: '유로', JPY: '엔', CNY: '위안', TWD: '대만달러', DKK: '덴마크 크로네',
  GBP: '파운드', CAD: '캐나다달러', AUD: '호주달러', HKD: '홍콩달러', CHF: '스위스 프랑', SEK: '스웨덴 크로나',
  NOK: '노르웨이 크로네', BRL: '브라질헤알', INR: '인도루피', SGD: '싱가포르달러', ZAR: '남아프리카랜드',
  MXN: '멕시코페소', ILS: '이스라엘셰켈', PLN: '폴란드즈워티', KRX: '원', KR: '원',
};

export const CURRENCY_SYMBOL: Record<string, string> = {
  KRW: '₩', USD: '$', EUR: '€', JPY: '¥', CNY: '¥', GBP: '£', TWD: 'NT$', HKD: 'HK$', CAD: 'C$', AUD: 'A$', CHF: 'CHF ',
};

const NAMED: Record<string, string> = {
  '원': 'KRW', '달러': 'USD', '유로': 'EUR', '엔': 'JPY', '위안': 'CNY', '대만달러': 'TWD', '파운드': 'GBP',
  '덴마크 크로네': 'DKK', '스위스 프랑': 'CHF', '캐나다달러': 'CAD', '호주달러': 'AUD', '홍콩달러': 'HKD',
};

export function normCur(cur: string | null | undefined, unit?: string | null): string {
  const c = String(cur || '').trim().toUpperCase();
  if (c && c !== 'KRX' && c !== 'KR') return c === 'KR' ? 'KRW' : c;
  if (c === 'KR' || c === 'KRX') return 'KRW';
  const u = String(unit || '').trim();
  if (u) {
    if (u.includes('억원') || u.includes('백만원') || u.includes('원')) return 'KRW';
    for (const [ko, code] of Object.entries(NAMED)) if (u.includes(ko)) return code;
    const m = u.match(/^([A-Z]{3})/); if (m) return m[1]!;
  }
  return 'USD';
}

/** '억원' 또는 'USD 백만' · 'EUR 백만' 같은 단위 문자열 → 억 단위 배율 (값을 억 단위로 바꾸는 계수) */
export function eokFactor(unit: string | null | undefined): number {
  const u = String(unit || '억원');
  if (u.includes('억원') || u.includes('억 원')) return 1;
  if (u.includes('백만원')) return 0.0001;
  if (u.includes('천원')) return 0.0000001;
  if (u.includes('백만')) return 0.01; // 백만 달러/유로 → 억 (÷100)
  if (u.includes('십억')) return 10; // 십억 달러 → 억 (×10)
  if (u.includes('억')) return 1;
  return 1;
}

export function fmtNum(v: number, digits = 1): string {
  if (!Number.isFinite(v)) return '—';
  return v.toLocaleString('ko-KR', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

function sign(v: number): string { return v < 0 ? '-' : ''; }

/** 억 단위 금액을 한국어 통화 표기로. KRW만 '원', 그 외는 '달러·유로' 등 보고 통화명. */
export function fmtEok(eok: number | null | undefined, cur: string, spoken = false): string {
  if (eok === null || eok === undefined || !Number.isFinite(eok)) return '확인된 데이터 없음';
  const c = normCur(cur);
  const unit = c === 'KRW' ? '원' : (CURRENCY_KO[c] ?? c);
  const a = Math.abs(eok);
  const s = sign(eok);
  if (c === 'KRW') {
    if (a >= 10000) {
      let jo = Math.floor(a / 10000);
      let rem = a - jo * 10000;
      if (Math.round(rem) >= 10000) { jo += 1; rem -= 10000; }
      const r = Math.round(rem);
      if (spoken || r === 0) return r === 0 ? `${s}${fmtNum(jo, 0)}조 ${unit}` : `${s}${fmtNum(jo, 0)}조 ${fmtNum(r, 0)}억 ${unit}`;
      return `${s}${fmtNum(jo, 0)}조 ${fmtNum(rem, 1)}억 ${unit}`;
    }
    if (a >= 1) return `${s}${fmtNum(a, spoken ? 0 : 1)}억 ${unit}`;
    return `${s}${fmtNum(a * 10000, 0)}만 ${unit}`;
  }
  // 비(非)KRW: 절대 '원'을 붙이지 않는다
  if (a >= 10000) {
    const jo = Math.floor(a / 10000), rem = a - jo * 10000;
    return `${s}${fmtNum(jo, 0)}조 ${fmtNum(rem, spoken ? 0 : 1)}억 ${unit}`;
  }
  if (a >= 1) {
    const whole = Math.floor(a);
    const man = Math.round((a - whole) * 10000);
    if (spoken) return man > 0 ? `${s}${fmtNum(whole, 0)}억 ${fmtNum(man, 0)}만 ${unit}` : `${s}${fmtNum(whole, 0)}억 ${unit}`;
    return `${s}${fmtNum(a, 1)}억 ${unit}`;
  }
  const man = a * 10000;
  if (spoken) return `${s}${fmtNum(Math.round(man), 0)}만 ${unit}`;
  return `${s}${fmtNum(man, man >= 100 ? 0 : 1)}만 ${unit}`;
}

/** 단위 문자열과 값(원 단위 파일 표기)을 받아 표시 */
export function fmtMoney(value: number | null | undefined, unit: string | null | undefined, cur: string, spoken = false): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '확인된 데이터 없음';
  return fmtEok(value * eokFactor(unit), cur, spoken);
}

/** companies-kr marketCap "10,283,604억" 같은 문자열을 억 단위 숫자로 */
export function parseEokString(s: string | null | undefined): number | null {
  if (!s) return null;
  const m = String(s).replace(/,/g, '').match(/([\d.]+)\s*조/); const e = String(s).replace(/,/g, '').match(/([\d.]+)\s*억/);
  let v = 0; let hit = false;
  if (m) { v += Number(m[1]) * 10000; hit = true; }
  if (e) { v += Number(e[1]); hit = true; }
  if (!hit) { const n = Number(String(s).replace(/,/g, '')); return Number.isFinite(n) ? n : null; }
  return v;
}

export function fmtPrice(v: number | null | undefined, cur: string): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '확인된 데이터 없음';
  const c = normCur(cur);
  if (c === 'KRW') return `${Math.round(v).toLocaleString('ko-KR')}원`;
  const sym = CURRENCY_SYMBOL[c];
  if (sym) return `${sym}${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `${v.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${c}`;
}

export function fmtPerShare(v: number | null | undefined, cur: string): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '확인된 데이터 없음';
  const c = normCur(cur);
  if (c === 'KRW') return `${fmtNum(v, 0)}원`;
  const sym = CURRENCY_SYMBOL[c];
  if (sym) return `${sym}${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `${v.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${c}`;
}

export function fmtUsdRaw(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '확인된 데이터 없음';
  return fmtEok(v / 1e8, 'USD'); // 원(USD) → 억 달러
}

export function fmtPct(v: number | null | undefined, digits = 1): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '확인된 데이터 없음';
  return `${v >= 0 ? '' : '-'}${Math.abs(v).toFixed(digits)}%`;
}

export function growthPct(cur: number | null | undefined, prev: number | null | undefined): number | null {
  if (cur === null || cur === undefined || prev === null || prev === undefined) return null;
  if (!Number.isFinite(cur) || !Number.isFinite(prev) || prev === 0) return null;
  return (cur / prev - 1) * 100;
}

export function fmtGrowth(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '확인된 데이터 없음';
  return `${v >= 0 ? '+' : '-'}${Math.abs(v).toFixed(1)}%`;
}

export function fmtShares(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '확인된 데이터 없음';
  if (v >= 1e8) return `${fmtNum(v / 1e8, 2)}억 주`;
  return `${fmtNum(v / 1e4, 0)}만 주`;
}

export function fmtRatio(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '확인된 데이터 없음';
  return `${fmtNum(v, 2)}배`;
}

/** 표에서 쓰는 짧은 금액: 단위 문자열을 그대로 존중 */
export function fmtTableMoney(value: number | null | undefined, unit: string, cur: string): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return fmtMoney(value, unit, cur);
}

/** 음성용 숫자·기호 정리: 심볼·URL·괄호·영문 약어를 읽기 좋게 바꾼다 */
export function toSpokenText(s: string): string {
  let t = String(s || '');
  t = t.replace(/https?:\/\/\S+/g, ''); // 링크 주소는 읽지 않는다
  t = t.replace(/\b\d{8,14}\b/g, '접수번호'); // 접수번호를 자리마다 읽지 않는다
  t = t.replace(/\bCY\s?(20\d{2})\s?Q([1-4])\b/gi, '$1년 $2분기');
  t = t.replace(/\b(20\d{2})\s?Q([1-4])\b/gi, '$1년 $2분기');
  t = t.replace(/\bFY\s?(20\d{2})\b/gi, '$1 회계연도');
  t = t.replace(/\bQ([1-4])\b/gi, (_m, d) => `${d}분기`);
  t = t.replace(/\bH1\b/gi, '상반기').replace(/\bH2\b/gi, '하반기');
  t = t.replace(/(\d)\s?%/g, '$1퍼센트');
  t = t.replace(/(\d)\s?‰/g, '$1퍼밀');
  // $12.3B / €8.5B / $127.53
  t = t.replace(/\$\s?([\d,.]+)\s?([BMK])?\b/g, (_m, n: string, u?: string) => {
    const v = Number(n.replace(/,/g, ''));
    if (!Number.isFinite(v)) return n;
    if (u === 'B') return `${fmtNum(v * 10, 1)}억 달러`;
    if (u === 'M') return `${fmtNum(v * 0.1, 1)}억 달러`;
    if (u === 'K') return `${fmtNum(v * 1e5, 0)}달러`;
    return `${n}달러`;
  });
  t = t.replace(/€\s?([\d,.]+)\s?([BMK])?\b/g, (_m, n: string, u?: string) => {
    const v = Number(n.replace(/,/g, ''));
    if (!Number.isFinite(v)) return n;
    if (u === 'B') return `${fmtNum(v * 10, 1)}억 유로`;
    if (u === 'M') return `${fmtNum(v * 0.1, 1)}억 유로`;
    return `${n}유로`;
  });
  t = t.replace(/(\d)\s?%/g, '$1퍼센트');
  t = t.replace(/\bvs\.?\b/gi, '대');
  t = t.replace(/\s?&\s?/g, ' 그리고 ');
  t = t.replace(/·/g, ', ');
  t = t.replace(/[「」『』]/g, '');
  t = t.replace(/\(([^())]*)\)/g, ' $1 '); // 괄호는 쉼표 대신 잠깐 쉼으로
  t = t.replace(/\s+/g, ' ').trim();
  return t;
}

/** 한국어 조사 선택: 마지막 글자에 받침이 있으면 은/과/을/이, 없으면 는/와/를/가 */
function batchim(word: string): boolean {
  const ch = word.trim().slice(-1);
  if (!ch) return false;
  const c = ch.charCodeAt(0);
  if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28 !== 0;
  if (/[a-z]/i.test(ch)) return !/[aeiouy]/i.test(ch) || /[lmnr]/i.test(ch) && ch === ch.toUpperCase();
  if (/[0-9]/.test(ch)) return /[013678]/.test(ch);
  return false;
}
export function withTopic(word: string): string { return `${word}${batchim(word) ? '은' : '는'}`; }
export function withAnd(word: string): string { return `${word}${batchim(word) ? '과' : '와'}`; }
export function withObj(word: string): string { return `${word}${batchim(word) ? '을' : '를'}`; }

/** 음성용 첫 문장만 짧게 (중간에서 단어가 잘리지 않게 문장 경계에서 끊는다) */
export function firstSentence(text: string | null | undefined, max = 150): string {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const m = cut.match(/^(.+?[.!?])(\s|$)/);
  if (m && m[1] && m[1].length >= 20) return m[1];
  const comma = cut.lastIndexOf(', ');
  if (comma > max * 0.6) return `${cut.slice(0, comma)}.`;
  return `${cut.slice(0, max - 1)}…`;
}

/** 문장을 말하기 좋은 짧은 마디로 나눈다 (긴 문장은 쉼표에서 호흡을 준다) */
export function splitSentences(text: string): string[] {
  const out: string[] = [];
  const parts = String(text || '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?。])\s+/).filter(Boolean);
  for (const p of parts) {
    if (p.length <= 72) { out.push(p); continue; }
    // 긴 문장: 쉼표·가운뎃점에서 1차 분할 (숫자의 천 단위 쉼표 2,532 는 자르지 않는다)
    const clauses = p.split(/(?<=[,、;])(?!\d)\s*/).filter((x) => x.trim());
    let buf = '';
    for (const c of clauses) {
      if ((buf + ' ' + c).length > 64 && buf) { out.push(buf.trim()); buf = c; }
      else buf = buf ? `${buf} ${c}` : c;
    }
    if (buf.trim()) out.push(buf.trim());
  }
  return out.map((s) => s.trim()).filter(Boolean);
}
