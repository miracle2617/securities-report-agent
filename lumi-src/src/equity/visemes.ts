import type { MouthShape } from '../avatar/behavior';

/**
 * 한국어 한글 음절·자모를 직접 분해한 발음(viseme) 타임라인.
 * ㅁ/ㅂ/ㅍ의 짧고 또렷한 입술 닫힘, ㅗ/ㅜ의 원순, ㅣ/ㅔ의 옆으로 퍼짐, ㅏ의 크게 벌림을 구분한다.
 * 소리 상승·하강 사인파로 얼렁뚱땅 흔드는 대신, 음절마다 정해진 모양을 빠르게 붙였다 놓는다.
 */
export interface VisemeCue {
  start: number;
  end: number;
  w: Partial<MouthShape>;
  kind: 'onset' | 'vowel' | 'coda' | 'other';
}

export interface CueTrack {
  text: string;
  cues: VisemeCue[];
  /** 글자 인덱스 → 그 글자가 시작되는 발음 시각(초). onboundary 동기화에 쓴다 */
  charStart: Float32Array;
  duration: number;
  syllables: number;
}

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const JONG = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';

/** distinguishable Korean vowel mouth shapes — 모두 0~1 */
const VOWEL: Record<string, Partial<MouthShape>> = {
  'ㅏ': { jaw: 0.52, wide: 0.16 }, // 크게 벌림
  'ㅑ': { jaw: 0.50, wide: 0.22 },
  'ㅓ': { jaw: 0.34, round: 0.08, wide: 0.12 }, // 중간 벌림
  'ㅕ': { jaw: 0.32, round: 0.08, wide: 0.16 },
  'ㅗ': { jaw: 0.22, round: 0.84, funnel: 0.26 }, // 입술을 동그랗게
  'ㅛ': { jaw: 0.21, round: 0.86, funnel: 0.28 },
  'ㅜ': { jaw: 0.12, round: 1.0, funnel: 0.10 }, // 쭉 내민 원순
  'ㅠ': { jaw: 0.12, round: 1.0, funnel: 0.12 },
  'ㅡ': { jaw: 0.10, wide: 0.26, press: 0.14 }, // 납작하게
  'ㅣ': { jaw: 0.13, wide: 0.80 }, // 옆으로 길게
  'ㅐ': { jaw: 0.28, wide: 0.50 }, // 중간 벌림 + 퍼짐
  'ㅔ': { jaw: 0.27, wide: 0.52 },
};
const DOUBLE: Record<string, [string, string]> = {
  'ㅑ': ['ㅣ', 'ㅏ'], 'ㅒ': ['ㅣ', 'ㅐ'], 'ㅕ': ['ㅣ', 'ㅓ'], 'ㅖ': ['ㅣ', 'ㅔ'],
  'ㅘ': ['ㅗ', 'ㅏ'], 'ㅙ': ['ㅗ', 'ㅐ'], 'ㅚ': ['ㅗ', 'ㅔ'], 'ㅛ': ['ㅣ', 'ㅗ'],
  'ㅝ': ['ㅜ', 'ㅓ'], 'ㅞ': ['ㅜ', 'ㅔ'], 'ㅟ': ['ㅜ', 'ㅣ'], 'ㅠ': ['ㅣ', 'ㅜ'], 'ㅢ': ['ㅡ', 'ㅣ'],
};

type Shape = Partial<MouthShape>;
const BILABIAL = 'ㅁㅂㅃㅍ';
const SIBILANT = 'ㅅㅆㅈㅉㅊ';
const ALVEOLAR = 'ㄴㄷㄸㄹㅌ';
const VELAR = 'ㄱㄲㅋㅎ';

function onsetShape(c: string): { w: Shape; d: number } | null {
  if (!c) return null;
  if (BILABIAL.includes(c)) return { w: { jaw: 0.16, close: 1 }, d: 0.060 }; // 짧고 또렷한 입술 닫힘 (ㅁ·ㅂ·ㅍ)
  if (SIBILANT.includes(c)) return { w: { jaw: 0.075, wide: 0.30, press: 0.24 }, d: 0.042 }; // ㅅ·ㅈ·ㅊ 마찰
  if (ALVEOLAR.includes(c)) return { w: { jaw: 0.11, wide: 0.10, press: 0.04 }, d: 0.036 }; // ㄴ·ㄷ·ㄹ·ㅌ
  if (VELAR.includes(c)) return c === 'ㅎ' ? { w: { jaw: 0.13, press: 0.06 }, d: 0.032 } : { w: { jaw: 0.15, press: 0.16 }, d: 0.034 }; // ㄱ·ㅋ
  return null; // ㅇ은 첫소리 없음 → 바로 모음으로
}

function codaShape(c: string): { w: Shape; d: number } | null {
  if (!c) return null;
  if (BILABIAL.includes(c)) return { w: { jaw: 0.15, close: 1 }, d: 0.055 }; // 받침 ㅁ·ㅂ·ㅍ 입술 닫힘
  if (SIBILANT.includes(c)) return { w: { jaw: 0.085, wide: 0.18, press: 0.22 }, d: 0.038 };
  if (ALVEOLAR.includes(c)) return { w: { jaw: 0.12, wide: 0.08 }, d: 0.036 };
  if ('ㄱㅋㄲ'.includes(c)) return { w: { jaw: 0.13, press: 0.20 }, d: 0.036 };
  if (c === 'ㅇ') return { w: { jaw: 0.11, round: 0.05 }, d: 0.030 };
  if (c === 'ㅎ') return { w: { jaw: 0.10, wide: 0.10 }, d: 0.032 };
  return { w: { jaw: 0.10, press: 0.08 }, d: 0.034 };
}

interface Syl { cho: string; jung: string; jong: string }

/** 한글 음절 분해 + 연음(받침이 ㅇ 앞에서 다음 첫소리로 넘어감) */
export function decompose(text: string): (Syl | null)[] {
  const out: (Syl | null)[] = [];
  for (const ch of text) {
    const c = ch.charCodeAt(0) - 0xac00;
    if (c < 0 || c > 11171) { out.push(null); continue; }
    out.push({ cho: CHO[Math.floor(c / 588)]!, jung: JUNG[Math.floor((c % 588) / 28)]!, jong: JONG[c % 28]!.trim() });
  }
  for (let i = 0; i < out.length - 1; i++) {
    const a = out[i], b = out[i + 1];
    if (a && b && a.jong && a.jong !== 'ㅇ' && !b.cho) { b.cho = a.jong; a.jong = ''; }
  }
  return out;
}

const speedOf = (rate: number): number => Math.min(1.3, Math.max(0.8, rate || 1));
/** 빠르게 말해도 자음 닫힘은 너무 짧아지지 않게 */
const scaleDur = (d: number, rate: number, isVowel: boolean): number => {
  const r = speedOf(rate);
  return isVowel ? d / r : Math.max(0.03, d / Math.pow(r, 0.7));
};

/** 말할 글 → 발음 타임라인 */
export function buildCueTrack(text: string, rate = 1): CueTrack {
  const cues: VisemeCue[] = [];
  const charStart = new Float32Array(text.length);
  const s = decompose(text);
  let t = 0;
  let syllables = 0;
  const push = (d: number, w: Shape, kind: VisemeCue['kind']): void => {
    if (d <= 0) return;
    cues.push({ start: t, end: t + d, w, kind });
    t += d;
  };
  const gap = (d: number): void => { t += d / speedOf(rate); };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    const syl = s[i];
    charStart[i] = t;
    if (syl) {
      syllables++;
      const on = onsetShape(syl.cho);
      if (on) push(scaleDur(on.d, rate, false), on.w, 'onset');
      // 모음 핵 — 겹모음은 활음 → 주모음 두 단계
      const dbl = DOUBLE[syl.jung];
      if (dbl) {
        push(scaleDur(0.040, rate, true), VOWEL[dbl[0]]!, 'vowel');
        push(scaleDur(0.092, rate, true), VOWEL[dbl[1]]!, 'vowel');
      } else {
        push(scaleDur(0.108, rate, true), VOWEL[syl.jung] ?? { jaw: 0.25 }, 'vowel');
      }
      const co = codaShape(syl.jong);
      if (co) push(scaleDur(co.d, rate, false), co.w, 'coda');
      continue;
    }
    // 한글이 아닌 글자
    if (ch === ' ') { gap(0.042); continue; }
    if (ch === ',' || ch === '·' || ch === '/' || ch === ':' || ch === ';') { gap(0.12); continue; }
    if (ch === '.' || ch === '?' || ch === '!' || ch === '。') { gap(0.17); continue; }
    if (ch === '-' || ch === '~' || ch === '(' || ch === ')' || ch === '"' || ch === "'" || ch === '…') { gap(0.038); continue; }
    // 숫자·영문 알파벳: 짧게 입을 여는 중립 모양 (영어 발음은 실제 음성에 맡긴다)
    if (/[0-9A-Za-z]/.test(ch)) { push(scaleDur(0.070, rate, true), { jaw: 0.22, wide: 0.22 }, 'other'); continue; }
    gap(0.022);
  }
  // 끝에는 입을 다문다
  const endGap = 0.08;
  t += endGap;
  return { text, cues, charStart, duration: t, syllables };
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** t초에 입이 취해야 할 모양. cue 경계는 22ms 창으로 부드럽게 이어진다 */
export function sampleCues(track: CueTrack | null, sec: number): MouthShape {
  const m: MouthShape = { jaw: 0, round: 0, wide: 0, close: 0, funnel: 0, press: 0 };
  if (!track || sec < 0 || sec > track.duration) return m;
  const cues = track.cues;
  // 이진 탐색으로 sec 근처 첫 cue 찾기
  let lo = 0, hi = cues.length - 1, idx = cues.length;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (cues[mid]!.end + 0.022 >= sec) { idx = mid; hi = mid - 1; } else lo = mid + 1;
  }
  const ramp = 0.022;
  let sum = 0;
  for (let i = Math.max(0, idx - 1); i < cues.length; i++) {
    const c = cues[i]!;
    if (c.start - ramp > sec) break;
    const k = clamp01((sec - (c.start - ramp)) / ramp) * clamp01((c.end + ramp - sec) / ramp);
    if (k <= 0) continue;
    sum += k;
    const w = c.w;
    m.jaw += (w.jaw ?? 0) * k; m.round += (w.round ?? 0) * k; m.wide += (w.wide ?? 0) * k;
    m.close += (w.close ?? 0) * k; m.funnel += (w.funnel ?? 0) * k; m.press += (w.press ?? 0) * k;
  }
  if (sum > 0) {
    const n = Math.max(1, sum);
    m.jaw = Math.min(0.55, m.jaw / n); m.round = Math.min(1, m.round / n); m.wide = Math.min(1, m.wide / n);
    m.close = Math.min(1, m.close / n); m.funnel = Math.min(0.45, m.funnel / n); m.press = Math.min(1, m.press / n);
  }
  return m;
}

/** 글자 인덱스(예: onboundary charIndex)에서 그 글자의 발음 시작 시각(초) */
export function cueSecAtChar(track: CueTrack, charIndex: number): number {
  if (!track.charStart.length) return 0;
  const i = Math.max(0, Math.min(track.text.length - 1, Math.floor(charIndex)));
  return track.charStart[i] ?? 0;
}
