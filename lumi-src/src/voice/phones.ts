import type { MouthShape } from '../avatar/behavior';
import { clamp } from '../avatar/pose';

/** 서버가 소리에서 찾아낸 발음 하나: [시작 초, 끝 초, 소리 기호] */
export type PhoneCue = readonly [number, number, string];
type Shape = Partial<MouthShape>;
const VOWEL: Record<string, Shape> = {
  ɐ: { jaw: 0.62 }, ʌ: { jaw: 0.44, round: 0.18 }, ɛ: { jaw: 0.40, wide: 0.40 }, e: { jaw: 0.34, wide: 0.46 }, o: { jaw: 0.28, round: 0.85, funnel: 0.24 },
  u: { jaw: 0.19, round: 1, funnel: 0.12 }, ɨ: { jaw: 0.13, wide: 0.32 }, i: { jaw: 0.15, wide: 0.85 }, j: { jaw: 0.13, wide: 0.70 }, w: { jaw: 0.16, round: 1 }, ɥ: { jaw: 0.11, round: 0.80 }, ɰ: { jaw: 0.12, wide: 0.34 },
};
/** 입술이 할 일이 없는 소리는 옆 모음의 모양을 빌린다. jaw는 턱이 올라갈 수 있는 한계 */
const BORROW: [string, { jaw: number; keep: number; wide?: number }][] = [
  ['sɕ', { jaw: 0.09, keep: 0.55, wide: 0.26 }], ['ʑ', { jaw: 0.10, keep: 0.60, wide: 0.20 }], ['ndtɾɭʎɲ', { jaw: 0.18, keep: 0.75 }], ['kɡcɟŋ', { jaw: 0.26, keep: 0.90 }], ['hɦxɣçʝɸβ', { jaw: 0.42, keep: 1 }],
];
const empty = (): MouthShape => ({ jaw: 0, round: 0, wide: 0, close: 0, funnel: 0, press: 0 });
const NAMES = ['jaw', 'round', 'wide', 'close', 'funnel', 'press'] as const;

const isLips = (p: string): boolean => 'mpb'.includes(p[0] ?? '') || (p[0] === 'β' && !p.includes('ʷ'));
const rule = (p: string): (typeof BORROW)[number][1] | null => { const head = p.includes('ɕ') ? 'ɕ' : p.includes('ʑ') ? 'ʑ' : (p[0] ?? ''); return BORROW.find(([s]) => s.includes(head))?.[1] ?? null; };
const vowelOf = (p: string): Shape | null => VOWEL[p[0] ?? ''] ?? null;

/** 오차 함수의 어림. 겹치는 정도를 매끈하게 구한다 */
const ramp = (x: number): number => 1 / (1 + Math.exp(-2.56 * x));

/** 발음 시각표를 끊김 없는 입 움직임으로 바꾼다. 앞뒤 소리가 서로 스며들고(동시 조음), ㅁ·ㅂ·ㅍ에서는 입술이 꼭 닫힌다. */
export class MouthTrack {
  private readonly keys: { s: number; e: number; m: MouthShape }[] = [];
  private readonly out = empty();
  constructor(cues: readonly PhoneCue[], private readonly loud: Float32Array | null = null, private readonly step = 0.01) {
    const near = (i: number, d: 1 | -1): Shape | null => { for (let k = i + d, n = 0; k >= 0 && k < cues.length && n < 3; k += d, n++) { const c = cues[k]!; if (c[2] === 'sil') return null; const v = vowelOf(c[2]); if (v) return v; } return null; };
    cues.forEach(([s, e, p], i) => {
      const m = empty(), v = vowelOf(p); if (e <= s) return;
      if (p === 'sil' || p === 'spn') { /* 다문 입 */ } else if (v) Object.assign(m, v);
      else {
        const next = near(i, 1), prev = near(i, -1), a = next ?? prev, b = prev ?? next, mix = (k: 'jaw' | 'round' | 'wide' | 'funnel'): number => 0.7 * (a?.[k] ?? 0) + 0.3 * (b?.[k] ?? 0);
        if (isLips(p)) { m.close = 1; m.round = mix('round') * 0.35; m.wide = mix('wide') * 0.25; }
        else { const r = rule(p) ?? { jaw: 0.2, keep: 0.8 }; m.jaw = Math.min(r.jaw, mix('jaw') * 0.8 + 0.03); m.round = mix('round') * r.keep; m.funnel = mix('funnel') * r.keep; m.wide = Math.max(mix('wide') * r.keep, (r.wide ?? 0) * (1 - m.round)); if (p.includes('ʷ')) m.round = Math.max(m.round, 0.8); }
      }
      this.keys.push({ s, e, m });
    });
  }
  get end(): number { return this.keys.at(-1)?.e ?? 0; }
  at(sec: number): MouthShape {
    const o = this.out; for (const n of NAMES) o[n] = 0; let sum = 0;
    for (const { s, e, m } of this.keys) {
      if (e < sec - 0.12) continue; if (s > sec + 0.12) break;
      const w = ramp((sec - s) / 0.026) - ramp((sec - e) / 0.026); sum += w; for (const n of NAMES) if (n !== 'close') o[n] += m[n] * w;
      if (m.close) { // 입술 닫힘은 흐려지면 안 된다. 짧아도 끝까지 닫고 빨리 연다
        const c = (s + e) / 2, half = Math.max(0.022, (e - s) / 2); o.close = Math.max(o.close, clamp((half + 0.028 - Math.abs(sec - c)) / 0.03, 0, 1));
      }
    }
    if (sum > 0) for (const n of NAMES) if (n !== 'close') o[n] /= Math.max(1, sum);
    const l = this.loud, k = l?.length ? (l[clamp(Math.round(sec / this.step), 0, l.length - 1)] ?? 0) : 0.6; // 크게 말할 때 더 벌린다
    o.jaw = clamp(o.jaw * (0.72 + 0.46 * k), 0, 0.62); return o;
  }
}

/** 10ms마다 잰 소리 크기(0~1). 그 문장에서 큰 편인 소리를 1로 본다 */
export function loudness(x: Float32Array, rate: number, step = 0.01): Float32Array {
  const n = Math.max(1, Math.ceil(x.length / rate / step)), w = Math.round(rate * step), raw = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; const a = Math.max(0, (i - 1) * w), b = Math.min(x.length, (i + 2) * w); for (let k = a; k < b; k++) s += x[k]! * x[k]!; raw[i] = Math.sqrt(s / Math.max(1, b - a)); }
  const top = [...raw].sort((a, b) => a - b)[Math.floor(n * 0.92)] || 1e-6; return raw.map((v) => clamp(v / top, 0, 1));
}
