import type { MouthShape } from '../avatar/behavior';
import { clamp } from '../avatar/pose';

export interface AudioFrame { rms: number; db: number; low: number; mid: number; high: number }

/** 배열을 새로 만들지 않고 한 프레임의 크기와 대역별 에너지를 잰다. */
export class AudioFeatures {
  private readonly wave: Float32Array<ArrayBuffer>; private readonly bins: Uint8Array<ArrayBuffer>;
  readonly frame: AudioFrame = { rms: 0, db: -160, low: 0, mid: 0, high: 0 };
  private readonly edges: [number, number, number, number];
  constructor(private readonly an: AnalyserNode, sampleRate: number) {
    this.wave = new Float32Array(an.fftSize); this.bins = new Uint8Array(an.frequencyBinCount);
    const hz = sampleRate / an.fftSize, at = (f: number): number => clamp(Math.round(f / hz), 0, an.frequencyBinCount - 1);
    this.edges = [at(180), at(850), at(2600), at(6500)];
  }
  read(): AudioFrame {
    this.an.getFloatTimeDomainData(this.wave); this.an.getByteFrequencyData(this.bins);
    let s = 0; for (let i = 0; i < this.wave.length; i++) s += this.wave[i]! * this.wave[i]!;
    const f = this.frame; f.rms = Math.sqrt(s / this.wave.length); f.db = 20 * Math.log10(Math.max(f.rms, 1e-8));
    const band = (a: number, b: number): number => { let t = 0; for (let i = a; i < b; i++) t += this.bins[i]!; return t / Math.max(1, b - a) / 255; };
    const [a, b, c, d] = this.edges; f.low = band(a, b); f.mid = band(b, c); f.high = band(c, d); return f;
  }
}

export const levelOf = (db: number, floor = -47): number => clamp((db - floor) / 32, 0, 1);

/** 외부 비짐 소스가 지켜야 할 약속. 시간 정보가 있을 때만 정밀 모드로 부른다. */
export interface VisemeCue { turnId: string; startSec: number; endSec: number; weights: Partial<MouthShape>; confidence: number }
export interface VisemeSource { readonly label: string; cuesAt(turnId: string, sec: number): readonly VisemeCue[] }

/** 실제로 나가는 소리에서 턱과 입술을 어림한다. 단위는 초. */
export class LipSync {
  readonly mouth: MouthShape = { jaw: 0, round: 0, wide: 0, close: 0, funnel: 0, press: 0 };
  /** 목소리마다 다른 크기를 천천히 따라간다 */
  private peak = 0.55;
  private floor = -47;
  private silent = 1;
  private prev = 0;
  private closeHold = 0;
  private shape = 0;
  level = 0;

  /** 끼어들면 이전 프레임 값이 남지 않게 바로 비운다 */
  reset(): void { const m = this.mouth; m.jaw = m.round = m.wide = m.close = m.funnel = m.press = 0; this.level = this.prev = this.shape = this.closeHold = 0; this.silent = 1; }

  update(dt: number, f: AudioFrame): MouthShape {
    const m = this.mouth, step = Math.min(dt, 0.1);
    if (f.db < this.floor + 6) this.floor = clamp(this.floor + (f.db - this.floor) * (1 - Math.exp(-step / 2.5)), -60, -40);
    let raw = levelOf(f.db, this.floor);
    this.peak = raw > this.peak ? raw : this.peak + (0.55 - this.peak) * (1 - Math.exp(-step / 6));
    raw = clamp(raw / Math.max(0.4, this.peak), 0, 1);
    const voiced = f.low + f.mid * 0.8, hiss = f.high / Math.max(0.02, voiced + f.high); // 마찰음은 크게 벌리지 않는다
    const target = Math.pow(raw, 1.25) * (1 - 0.7 * clamp((hiss - 0.42) / 0.3, 0, 1));
    this.level += (target - this.level) * (1 - Math.exp(-step / (target > this.level ? 0.027 : 0.060)));
    this.silent = raw < 0.05 ? this.silent + step : 0;
    // 말하던 중 소리가 뚝 떨어지면 ㅁ·ㅂ·ㅍ처럼 입술을 잠깐 닫는다
    if (this.prev > 0.42 && target < this.prev * 0.42 && this.silent < 0.05) this.closeHold = 0.055;
    this.prev = Math.max(target, this.prev - step * 7); this.closeHold -= step;
    const total = f.low + f.mid + f.high + 0.02, tilt = clamp((f.mid * 1.25 + f.high * 0.7 - f.low * 0.62) / total, -1, 1); // +: ㅣ·ㅔ, -: ㅗ·ㅜ
    this.shape += (tilt - this.shape) * (1 - Math.exp(-step / 0.07));
    const on = this.silent > 0.12 ? 0 : 1, k = 1 - Math.exp(-step / (on ? 0.05 : 0.04)), open = this.level;
    m.jaw = clamp(open * 0.62 * on + m.jaw * (1 - on) * Math.exp(-step / 0.05), 0, 0.62);
    m.round += (clamp(-this.shape * 1.5, 0, 0.55) * open * on - m.round) * k;
    m.funnel += (clamp(-this.shape * 0.9, 0, 0.3) * open * on - m.funnel) * k;
    m.wide += (clamp(this.shape * 1.5, 0, 0.6) * Math.sqrt(open) * on - m.wide) * k;
    m.close += ((this.closeHold > 0 ? 0.95 : 0) - m.close) * (1 - Math.exp(-step / 0.018));
    m.press = 0;
    return m;
  }

  /** 시간 정보가 있는 비짐을 겹쳐 적용한다. 앞뒤 60ms는 서로 섞는다. */
  apply(cues: readonly VisemeCue[], sec: number): MouthShape {
    const m = this.mouth; let sum = 0; const acc = { jaw: 0, round: 0, wide: 0, close: 0, funnel: 0, press: 0 };
    for (const c of cues) {
      const k = clamp((sec - c.startSec + 0.03) / 0.06, 0, 1) * clamp((c.endSec + 0.03 - sec) / 0.06, 0, 1) * clamp(c.confidence, 0, 1); if (k <= 0) continue;
      sum += k; for (const n of Object.keys(acc) as (keyof MouthShape)[]) acc[n] += (c.weights[n] ?? 0) * k;
    }
    for (const n of Object.keys(acc) as (keyof MouthShape)[]) m[n] = sum > 0 ? acc[n] / Math.max(1, sum) : 0;
    m.jaw = Math.min(m.jaw, 0.62); return m;
  }
}
