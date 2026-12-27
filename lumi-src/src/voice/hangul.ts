import type { MouthShape } from '../avatar/behavior';
import type { VisemeCue, VisemeSource } from './lipsync';

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', JONG = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
type Shape = Partial<MouthShape>;
const VOWEL: Record<string, Shape> = {
  ㅏ: { jaw: 0.60 }, ㅐ: { jaw: 0.36, wide: 0.42 }, ㅓ: { jaw: 0.40, round: 0.16 }, ㅔ: { jaw: 0.30, wide: 0.45 }, ㅗ: { jaw: 0.24, round: 0.82, funnel: 0.22 },
  ㅜ: { jaw: 0.13, round: 1 }, ㅡ: { jaw: 0.10, wide: 0.30, press: 0.15 }, ㅣ: { jaw: 0.12, wide: 0.85 },
};
/** 겹모음은 두 모양을 차례로 지난다 */
const DOUBLE: Record<string, [string, string]> = { ㅑ: ['ㅣ', 'ㅏ'], ㅒ: ['ㅣ', 'ㅐ'], ㅕ: ['ㅣ', 'ㅓ'], ㅖ: ['ㅣ', 'ㅔ'], ㅘ: ['ㅗ', 'ㅏ'], ㅙ: ['ㅗ', 'ㅐ'], ㅚ: ['ㅗ', 'ㅔ'], ㅛ: ['ㅣ', 'ㅗ'], ㅝ: ['ㅜ', 'ㅓ'], ㅞ: ['ㅜ', 'ㅔ'], ㅟ: ['ㅜ', 'ㅣ'], ㅠ: ['ㅣ', 'ㅜ'], ㅢ: ['ㅡ', 'ㅣ'] };
const LIPS: Shape = { jaw: 0.02, close: 1 }, NARROW: Shape = { jaw: 0.07, wide: 0.35 }, TONGUE: Shape = { jaw: 0.14 };
const onset = (c: string): Shape | null => ('ㅁㅂㅃㅍ'.includes(c) ? LIPS : 'ㅅㅆㅈㅉㅊ'.includes(c) ? NARROW : 'ㄴㄷㄸㄹㅌ'.includes(c) ? TONGUE : null);

/**
 * 소리 없이 입 모양을 확인하는 시험용 재생표. 실제 음성의 길이를 글자 수로 나누는 데 쓰지 않는다.
 * 받침이 ㅇ으로 이어지면 다음 글자의 첫소리로 넘긴다(연음).
 */
export function hangulCues(text: string, turnId = 'test', start = 0): VisemeCue[] {
  const syl: ({ cho: string; jung: string; jong: string } | null)[] = [];
  for (const ch of text) { const c = ch.charCodeAt(0) - 0xac00; if (c < 0 || c > 11171) { syl.push(null); continue; } syl.push({ cho: CHO[Math.floor(c / 588)]!, jung: JUNG[Math.floor((c % 588) / 28)]!, jong: JONG[c % 28]!.trim() }); }
  for (let i = 0; i < syl.length - 1; i++) { const a = syl[i], b = syl[i + 1]; if (a && b && a.jong && a.jong !== 'ㅇ' && b.cho === 'ㅇ') { b.cho = a.jong; a.jong = ''; } }
  const out: VisemeCue[] = []; let t = start;
  const add = (w: Shape, d: number): void => { out.push({ turnId, startSec: t, endSec: t + d, weights: w, confidence: 1 }); t += d; };
  for (const s of syl) {
    if (!s) { t += 0.14; continue; }
    const on = onset(s.cho); if (on) add(on, on === LIPS ? 0.085 : 0.06);
    const d = DOUBLE[s.jung]; if (d) { add(VOWEL[d[0]]!, 0.06); add(VOWEL[d[1]]!, 0.12); } else add(VOWEL[s.jung]!, 0.16);
    const off = s.jong ? onset(s.jong[0]!) : null; if (off) add(off === NARROW ? TONGUE : off, 0.07);
  }
  return out;
}

export class CueList implements VisemeSource {
  constructor(readonly label: string, private readonly cues: VisemeCue[]) {}
  get end(): number { return this.cues.at(-1)?.endSec ?? 0; }
  cuesAt(turnId: string, sec: number): readonly VisemeCue[] { return this.cues.filter((c) => c.turnId === turnId && sec > c.startSec - 0.04 && sec < c.endSec + 0.04); }
}
