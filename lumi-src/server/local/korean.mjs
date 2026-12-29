/** 글을 읽을 말로 바꾸고, 소리 나는 대로 풀어 쓴다. 네트워크나 화면을 모르는 순수 함수만 둔다. */
const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'], JUNG = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'], JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
export const split = (ch) => { const c = ch.charCodeAt(0) - 0xac00; return c < 0 || c > 11171 ? null : { cho: CHO[Math.floor(c / 588)], jung: JUNG[Math.floor((c % 588) / 28)], jong: JONG[c % 28] }; };
const join = (s) => String.fromCharCode(0xac00 + (CHO.indexOf(s.cho) * 21 + JUNG.indexOf(s.jung)) * 28 + JONG.indexOf(s.jong));

// ───────────── 숫자
const DIGIT = ['영', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'], ONES = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'], TENS = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'];
const four = (n) => [[1000, '천'], [100, '백'], [10, '십']].reduce((s, [u, w]) => { const d = Math.floor(n / u) % 10; return s + (d ? (d > 1 ? DIGIT[d] : '') + w : ''); }, '') + (n % 10 ? DIGIT[n % 10] : '');
/** 한자말 숫자: 1,234 → 천이백삼십사 */
export function sino(n) {
  if (n === 0) return '영'; if (!Number.isSafeInteger(n)) return [...String(n)].map((d) => DIGIT[d] ?? '').join('');
  const out = []; let k = 0, v = n; for (; v > 0; v = Math.floor(v / 10000), k++) { const p = v % 10000; if (p) out.unshift((k === 1 && p === 1 ? '' : four(p)) + ['', '만', '억', '조'][k]); if (k === 3) break; }
  return out.join(' ');
}
/** 우리말 숫자(꾸미는 꼴): 3 → 세, 20 → 스무 */
export const native = (n) => (n === 20 ? '스무' : TENS[Math.floor(n / 10)] + ONES[n % 10]);
const digits = (s) => [...s].map((d) => (d === '0' ? '공' : DIGIT[d])).join('');
const NATIVE = ['시간', '가지', '마리', '사람', '그루', '송이', '켤레', '군데', '걸음', '조각', '방울', '숟가락', '큰술', '작은술', '바퀴', '그릇', '봉지', '상자', '개', '명', '살', '시', '번', '잔', '권', '장', '대', '달', '벌', '채', '곳', '배', '판', '통', '병', '줄', '쌍', '끼'];
const UNIT = { '%': '퍼센트', '℃': '도', '°C': '도', '°': '도', km: '킬로미터', cm: '센티미터', mm: '밀리미터', m: '미터', kg: '킬로그램', mg: '밀리그램', g: '그램', ml: '밀리리터', mL: '밀리리터', L: '리터', l: '리터', GB: '기가바이트', MB: '메가바이트', TB: '테라바이트', kcal: '킬로칼로리', Hz: '헤르츠', '㎞': '킬로미터', '㎏': '킬로그램', '㎝': '센티미터', '㎡': '제곱미터', '$': '달러' };
const UNIT_RE = Object.keys(UNIT).sort((a, b) => b.length - a.length).map((u) => u.replace(/[$°]/g, '\\$&')).join('|');

function number(int, dec, after) {
  const n = Number(int.replaceAll(',', '')); if (dec) return `${sino(n)} 점 ${[...dec].map((d) => DIGIT[d]).join('')}`;
  if (/^0\d/.test(int)) return digits(int);
  const t = after.trimStart(), glue = t !== after ? '' : ' ';
  if (/^월/.test(t)) return n === 6 ? '유' : n === 10 ? '시' : sino(n);
  if (/^(개월|개국|개년|개소|시리즈|배속|장조|단조|번지|번째 줄|대손)/.test(t) || (/^대/.test(t) && n % 10 === 0)) return sino(n);
  const unit = NATIVE.find((u) => t.startsWith(u)); if (/^번째/.test(t) && n === 1) return `첫${glue}`;
  if (unit && n > 0 && n < 100 && !(unit === '시' && n > 12) && !(unit === '배' && n > 20)) return native(n) + glue;
  return sino(n) + (unit ? glue : '');
}

const LETTER = { A: '에이', B: '비', C: '시', D: '디', E: '이', F: '에프', G: '지', H: '에이치', I: '아이', J: '제이', K: '케이', L: '엘', M: '엠', N: '엔', O: '오', P: '피', Q: '큐', R: '아르', S: '에스', T: '티', U: '유', V: '브이', W: '더블유', X: '엑스', Y: '와이', Z: '제트' };
const WORD = { lumi: '루미', youtube: '유튜브', google: '구글', iphone: '아이폰', android: '안드로이드', apple: '애플', windows: '윈도우', internet: '인터넷', python: '파이썬', javascript: '자바스크립트', java: '자바', netflix: '넷플릭스', instagram: '인스타그램', facebook: '페이스북', samsung: '삼성', microsoft: '마이크로소프트', chrome: '크롬', wifi: '와이파이', 'wi-fi': '와이파이', bluetooth: '블루투스', email: '이메일', app: '앱', web: '웹', ok: '오케이', okay: '오케이', hello: '헬로', hi: '하이', thank: '땡큐', you: '유', nasa: '나사', gemma: '젬마', chatgpt: '챗지피티', data: '데이터', robot: '로봇', computer: '컴퓨터', music: '뮤직', love: '러브', vs: '대' };

/** 자막에 쓸 글: 꾸밈 기호와 그림 문자를 걷어 낸다 */
export function tidy(text) {
  return text.replace(/```[\s\S]*?(```|$)/g, ' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, ' ').replace(/^\s{0,3}(#{1,6}|>|[-*•·]|\d+[.)])\s+/gm, '').replace(/[*_`~#|]+/g, (m) => (m === '~' ? '~' : ''))
    .replace(/[\p{Extended_Pictographic}\u{1f1e6}-\u{1f1ff}\u{1f3fb}-\u{1f3ff}\u200d\ufe0f\u20e3]/gu, (m) => (/[0-9#*]/.test(m) ? m : '')).replace(/\s+/g, ' ').replace(/\s+([.,!?])/g, '$1').trim();
}

/** 소리 내어 읽을 글. 한글로 못 바꾼 로마자가 남으면 exact가 false다. */
export function toSpoken(text) {
  let s = tidy(text).replace(/\s?\([^()가-힣]*\)/g, '').replace(/[()[\]{}"“”‘’'「」『』《》<>]/g, ' ').replace(/[\u4e00-\u9fff]+/g, ' ');
  s = s.replace(/(\d{1,2}):([0-5]\d)(?!\d)/g, (_, h, m) => `${h}시${Number(m) ? ` ${Number(m)}분` : ''}`).replace(/\b(\d{2,4})-(\d{3,4})(?:-(\d{4}))?\b/g, (_, a, b, c) => [a, b, c].filter(Boolean).map(digits).join(' '))
    .replace(/(\d{4})-(\d{1,2})-(\d{1,2})/g, '$1년 $2월 $3일').replace(/(?<![\d/])(\d{1,3})\/(\d{1,3})(?![\d/])/g, (_, a, b) => `${sino(Number(b))}분의 ${sino(Number(a))}`)
    .replace(new RegExp(`(\\d)\\s?(${UNIT_RE})(?![A-Za-z])`, 'g'), (_, d, u) => `${d} ${UNIT[u]}`).replace(/\$\s?([\d,.]*\d)/g, '$1 달러')
    .replace(new RegExp(`(\\d)\\s*[~∼–]\\s*(\\d+)\\s?(${NATIVE.join('|')})(?!월|국|년)`, 'g'), '$1$3에서 $2$3').replace(/(\d)\s*[~∼–]\s*(?=\d)/g, '$1에서 ').replace(/(^|\s)[-−](?=\d)/g, '$1마이너스 ')
    .replace(/(\d[\d,]*)(?:\.(\d+))?/g, (m, i, d, at, all) => (/,$/.test(i) ? `${number(i.replace(/,+$/, ''), d, '')},` : number(i, d, all.slice(at + m.length))))
    .replace(/\+/g, ' 더하기 ').replace(/=/g, ' 는 ').replace(/×/g, ' 곱하기 ').replace(/÷/g, ' 나누기 ').replace(/&/g, ' 그리고 ').replace(/[~∼]/g, '').replace(/[…·]+/g, ', ').replace(/[:;]/g, ',').replace(/\s[-–—]\s/g, ', ').replace(/[/\\^@#$%]/g, ' ');
  s = s.replace(/[A-Za-z][A-Za-z-]*/g, (w) => WORD[w.toLowerCase()] ?? (/^[A-Z]{1,5}$/.test(w) || w.length === 1 ? [...w.toUpperCase()].map((c) => LETTER[c]).join('') : w));
  s = s.replace(/\s+/g, ' ').replace(/\s+([.,!?])/g, '$1').replace(/,+(?=[,.!?])/g, '').replace(/^[\s,.]+/, '').trim();
  return { spoken: s, exact: !/[^가-힣\s.,!?-]/.test(s) };
}

// ───────────── 소리 나는 대로
const PAIR = { ㄳ: ['ㄱ', 'ㅆ'], ㄵ: ['ㄴ', 'ㅈ'], ㄺ: ['ㄹ', 'ㄱ'], ㄻ: ['ㄹ', 'ㅁ'], ㄼ: ['ㄹ', 'ㅂ'], ㄽ: ['ㄹ', 'ㅆ'], ㄾ: ['ㄹ', 'ㅌ'], ㄿ: ['ㄹ', 'ㅍ'], ㅄ: ['ㅂ', 'ㅆ'], ㄶ: ['ㄴ', ''], ㅀ: ['ㄹ', ''] };
const END = { ㄲ: 'ㄱ', ㅋ: 'ㄱ', ㄳ: 'ㄱ', ㄺ: 'ㄱ', ㅅ: 'ㄷ', ㅆ: 'ㄷ', ㅈ: 'ㄷ', ㅊ: 'ㄷ', ㅌ: 'ㄷ', ㅎ: 'ㄷ', ㅍ: 'ㅂ', ㅄ: 'ㅂ', ㄿ: 'ㅂ', ㄼ: 'ㄹ', ㄽ: 'ㄹ', ㄾ: 'ㄹ', ㅀ: 'ㄹ', ㄻ: 'ㅁ', ㄵ: 'ㄴ', ㄶ: 'ㄴ' };
const TENSE = { ㄱ: 'ㄲ', ㄷ: 'ㄸ', ㅂ: 'ㅃ', ㅅ: 'ㅆ', ㅈ: 'ㅉ' }, ASPIRATE = { ㄱ: 'ㅋ', ㄷ: 'ㅌ', ㅂ: 'ㅍ', ㅈ: 'ㅊ' }, NASAL = { ㄱ: 'ㅇ', ㄷ: 'ㄴ', ㅂ: 'ㅁ' };

function word(w) {
  const s = [...w].map(split).filter(Boolean);
  for (let i = 0; i < s.length; i++) {
    const a = s[i], b = s[i + 1]; if (!b) { a.jong = END[a.jong] ?? a.jong; break; }
    if (b.cho === 'ㅇ') { // 이어 읽기
      if (a.jong === 'ㅇ' || !a.jong) continue; if (a.jong === 'ㅎ') { a.jong = ''; continue; }
      let [stay, move] = PAIR[a.jong] ?? ['', a.jong]; if (!move) { move = stay; stay = ''; }
      if (b.jung === 'ㅣ' && (move === 'ㄷ' || move === 'ㅌ')) move = move === 'ㄷ' ? 'ㅈ' : 'ㅊ';
      a.jong = stay; b.cho = move; continue;
    }
    if ('ㅎㄶㅀ'.includes(a.jong) && a.jong) {
      const rest = PAIR[a.jong]?.[0] ?? ''; if (ASPIRATE[b.cho]) { b.cho = ASPIRATE[b.cho]; a.jong = rest; continue; }
      if (b.cho === 'ㅅ') { b.cho = 'ㅆ'; a.jong = rest; continue; } a.jong = b.cho === 'ㄴ' && !rest ? 'ㄴ' : rest;
    }
    if (b.cho === 'ㅎ' && a.jong) {
      const last = PAIR[a.jong]?.[1] || a.jong, asp = last === 'ㅈ' ? 'ㅊ' : ASPIRATE[END[last] ?? last];
      if (asp) { b.cho = asp === 'ㅌ' && last !== 'ㅅ' && (b.jung === 'ㅣ' || (b.jung === 'ㅕ' && (!b.jong || b.jong === 'ㅆ'))) ? 'ㅊ' : asp; a.jong = PAIR[a.jong]?.[0] ?? ''; continue; }
    }
    const hard = 'ㄵㄼㄾ'.includes(a.jong) && a.jong; a.jong = END[a.jong] ?? a.jong; const stop = 'ㄱㄷㅂ'.includes(a.jong) && a.jong;
    if ((stop || hard) && TENSE[b.cho]) b.cho = TENSE[b.cho];
    else if (stop && (b.cho === 'ㄴ' || b.cho === 'ㅁ')) a.jong = NASAL[a.jong];
    else if (stop && b.cho === 'ㄹ') { a.jong = NASAL[a.jong]; b.cho = 'ㄴ'; }
    else if ((a.jong === 'ㅁ' || a.jong === 'ㅇ') && b.cho === 'ㄹ') b.cho = 'ㄴ';
    else if ((a.jong === 'ㄴ' && b.cho === 'ㄹ') || (a.jong === 'ㄹ' && b.cho === 'ㄴ')) { a.jong = 'ㄹ'; b.cho = 'ㄹ'; }
  }
  s.forEach((c, i) => {
    if (c.jung === 'ㅢ' && (i > 0 || c.cho !== 'ㅇ')) c.jung = 'ㅣ'; if (c.jung === 'ㅕ' && 'ㅈㅉㅊ'.includes(c.cho)) c.jung = 'ㅓ'; if (c.jung === 'ㅖ' && !'ㅇㄹ'.includes(c.cho)) c.jung = 'ㅔ';
  });
  return s.map(join).join('');
}
/** 띄어쓰기를 지키며 소리 나는 대로 적는다: 국물이 좋아요 → 궁무리 조아요 */
export const pronounce = (text) => text.split(/[^가-힣]+/).filter(Boolean).map(word).join(' ');

// ───────────── 글자마다 나올 수 있는 소리(맞춤 모델의 소리 기호)
const V = { ㅏ: ['', 'ɐ'], ㅐ: ['', 'ɛ', 'e'], ㅑ: ['j', 'ɐ'], ㅒ: ['j', 'ɛ', 'e'], ㅓ: ['', 'ʌ'], ㅔ: ['', 'e', 'ɛ'], ㅕ: ['j', 'ʌ'], ㅖ: ['j', 'e', 'ɛ'], ㅗ: ['', 'o'], ㅘ: ['w', 'ɐ'], ㅙ: ['w', 'e'], ㅚ: ['w', 'e'], ㅛ: ['j', 'o'], ㅜ: ['', 'u'], ㅝ: ['w', 'ʌ'], ㅞ: ['w', 'e'], ㅟ: ['w', 'i'], ㅠ: ['j', 'u'], ㅡ: ['', 'ɨ'], ㅢ: ['ɰ', 'i'], ㅣ: ['', 'i'] };
const CODA = { '': [''], ㄱ: ['k̚', ''], ㄴ: ['n'], ㄷ: ['t̚', ''], ㄹ: ['ɭ'], ㅁ: ['m'], ㅂ: ['p̚', ''], ㅇ: ['ŋ'] };
// 보통 / ㅣ·j 앞 / w 앞(붙은 소리)
const C = {
  ㄱ: ['k ɡ', 'c ɟ', 'kʷ ɡʷ'], ㄲ: ['k͈ k͈ː', 'c͈', 'k͈ʷ'], ㄴ: ['n nː', 'ɲ', ''], ㄷ: ['t d', 'tʲ dʲ', 'tʷ dʷ'], ㄸ: ['t͈ t͈ː', 't͈ʲ', ''], ㄹ: ['ɾ ɭ ɭː', 'ɾʲ ʎ ʎː', 'ɾʷ'], ㅁ: ['m mː', 'mʲ mʲː', ''], ㅂ: ['p b β', 'pʲ bʲ', 'pʷ bʷ'], ㅃ: ['p͈ p͈ː', 'p͈ʲ', 'p͈ʷ'],
  ㅅ: ['sʰ s', 'ɕʰ', 'sʷ'], ㅆ: ['s͈ s͈ː', 'ɕ͈', 's͈ʷ'], ㅈ: ['tɕ dʑ', 'tɕ dʑ', 'tɕʷ dʑʷ'], ㅉ: ['tɕ͈ tɕ͈ː', 'tɕ͈', 'tɕ͈ʷ'], ㅊ: ['tɕʰ tɕʰː', 'tɕʰ', ''], ㅋ: ['kʰ kʰː', 'cʰ cʰː', ''], ㅌ: ['tʰ tʰː', 'tʰ', ''], ㅍ: ['pʰ pʰː', 'pʰ', ''], ㅎ: ['h ɦ', 'ç ʝ', 'ɸʷ βʷ'],
};
export function readings({ cho, jung, jong }) {
  const [glide, ...nuclei] = V[jung], heads = [];
  if (cho === 'ㅇ') { heads.push(glide === 'w' && jung === 'ㅟ' ? ['ɥ'] : glide ? [glide] : []); if (jung === 'ㅢ') heads.push([]); }
  else {
    const [plain, soft, round] = C[cho].map((t) => t.split(' ').filter(Boolean)), front = glide === 'j' || jung === 'ㅣ' || jung === 'ㅟ';
    if (glide === 'w') { round.forEach((c) => heads.push([c])); (round.length ? [plain[0]] : plain).forEach((c) => heads.push([c, 'w'])); }
    else if (front) { soft.forEach((c) => heads.push([c])); if (glide) heads.push([plain[0], 'j']); }
    else plain.forEach((c) => heads.push([c]));
    if (cho === 'ㅎ' && jung === 'ㅡ') heads.push(['x'], ['ɣ']); if (cho === 'ㅎ' && jung === 'ㅜ') heads.push(['ɸ'], ['β']);
  }
  const out = []; for (const a of heads) for (const n of nuclei) for (const c of CODA[jong]) out.push([...a, n, ...(c ? [c] : [])]); return out;
}
/** 소리 나는 대로 적은 글자 전부의 발음 사전 */
export function lexicon() {
  const lines = []; for (const cho of CHO) for (const jung of JUNG) for (const jong of Object.keys(CODA)) { const k = join({ cho, jung, jong }); for (const p of readings({ cho, jung, jong })) lines.push(`${k} ${p.join(' ')}`); }
  return `${lines.join('\n')}\n`;
}

// ───────────── 문장 나누기
/** 만들어지는 글을 받아 문장이 끝날 때마다 내보낸다. 앞이 잘려도 뜻이 통하게 너무 짧은 토막은 다음과 붙인다. */
const JOINT = /(?:,|[가-힣](?:면서|는데|지만|니까|아서|어서|해서|때문에|이유는|라면|다면|으면|하면|도록|려면|거나|하고|이고|되고|있고|므로))(?=\s)/g;
export class Sentences {
  buf = '';
  /** quick이면 첫 문장이 길 때 말마디에서 한 번 끊어 첫소리를 빨리 낸다 */
  constructor(quick = false) { this.quick = quick; }
  push(t) { this.buf += t; return this.take(false); }
  end() { const out = this.take(true), rest = tidy(this.buf); this.buf = ''; if (rest) out.push(rest); return out; }
  take(all) {
    const out = [];
    for (;;) {
      const re = /[.!?…]+["”’)\]]*(?=\s)|\n+/g; let at = -1, m, more = false;
      while ((m = re.exec(this.buf))) { const cut = m.index + m[0].length; if (/^\s*\d+\.$/.test(this.buf.slice(0, cut))) continue; if (tidy(this.buf.slice(0, cut)).length >= 7) { at = cut; break; } }
      if (this.quick && (at < 0 ? this.buf.length > 24 : at > 34)) { // 뒤에 말이 넉넉히 남을 때만 끊는다
        for (const j of this.buf.matchAll(JOINT)) { const cut = j.index + j[0].length; if (cut >= 11 && (at < 0 ? this.buf.length : at) - cut >= 8) { if (cut <= 40) { at = cut; more = true; } break; } }
      }
      if (at < 0 && !all && this.buf.length > 110) { const c = this.buf.lastIndexOf(', ', 100); if (c > 25) { at = c + 1; more = true; } }
      if (at < 0) return out; const s = tidy(this.buf.slice(0, at)); this.buf = this.buf.slice(at); if (/[가-힣A-Za-z0-9]/.test(s)) { out.push(more ? { text: s, more } : s); this.quick = false; }
    }
  }
}
