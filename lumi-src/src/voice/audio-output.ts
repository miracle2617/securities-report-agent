import { AudioFeatures, type AudioFrame, levelOf } from './lipsync';
import type { AudioOutputLike } from './types';

const MUTE: AudioFrame = { rms: 0, db: -160, low: 0, mid: 0, high: 0 };

/** 루미의 소리가 나가는 단 하나의 길: 원본 → 중단용 게인 → 분석기 → 스피커 */
export class AudioOutput implements AudioOutputLike {
  readonly ctx: AudioContext;
  private readonly gate: GainNode;
  private readonly analyser: AnalyserNode;
  private readonly features: AudioFeatures;
  private source: AudioNode | null = null;
  private pump: HTMLAudioElement | null = null;
  private file: { node: AudioBufferSourceNode; end: () => void } | null = null;
  private readonly queue = new Set<AudioBufferSourceNode>();
  private closed = false;
  private open = true;
  /** 이전 출력을 막으라고 한 시각. 실제로 조용해질 때까지의 시간을 잰다. */
  private cutAt = 0;
  readonly cutTimes: number[] = [];

  constructor(private readonly onBlocked: (blocked: boolean) => void) {
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    this.gate = this.ctx.createGain(); this.analyser = this.ctx.createAnalyser(); this.analyser.fftSize = 1024; this.analyser.smoothingTimeConstant = 0.35;
    this.gate.connect(this.analyser).connect(this.ctx.destination); this.features = new AudioFeatures(this.analyser, this.ctx.sampleRate);
    this.ctx.addEventListener('statechange', () => { if (!this.closed) this.onBlocked(this.ctx.state !== 'running'); });
  }
  get running(): boolean { return !this.closed && this.ctx.state === 'running'; }
  /** 사용자 동작 안에서 불러야 소리가 허용된다 */
  async resume(): Promise<boolean> { if (this.closed) return false; await Promise.race([this.ctx.resume().catch(() => undefined), new Promise((r) => setTimeout(r, 400))]); this.onBlocked(!this.running); return this.running; }

  attach(stream: MediaStream): void {
    this.detach();
    // Chrome은 원격 스트림이 미디어 요소에도 물려 있어야 Web Audio로 흘려 준다. 음소거라 소리가 겹치지 않는다
    this.pump = new Audio(); this.pump.muted = true; this.pump.srcObject = stream; void this.pump.play().catch(() => undefined);
    this.source = this.ctx.createMediaStreamSource(stream); this.source.connect(this.gate);
  }
  private detach(): void {
    this.source?.disconnect(); this.source = null;
    if (this.pump) { this.pump.pause(); this.pump.srcObject = null; this.pump = null; }
  }

  /** 고른 음성 파일을 브라우저 안에서만 재생한다. 업로드하지 않고, 끝나면 버퍼를 놓는다. */
  async playFile(file: Blob, onEnd: () => void): Promise<number> {
    this.stopFile(); const buf = await this.ctx.decodeAudioData(await file.arrayBuffer()); if (this.closed) return 0;
    const node = this.ctx.createBufferSource(); node.buffer = buf; node.connect(this.gate); this.restore();
    const end = (): void => { if (this.file?.node !== node) return; this.file = null; node.disconnect(); node.buffer = null; onEnd(); };
    this.file = { node, end }; node.onended = end; node.start(); return buf.duration;
  }
  stopFile(): void { const f = this.file; if (!f) return; try { f.node.stop(); } catch { /* 이미 끝남 */ } f.end(); }

  /** 만들어진 소리를 정해진 시각에 이어 붙인다. at이 0이거나 이미 지났으면 바로 낸다. */
  schedule(pcm: Float32Array<ArrayBuffer>, rate: number, at: number): { start: number; end: number } {
    const buf = this.ctx.createBuffer(1, pcm.length, rate); buf.copyToChannel(pcm, 0); const node = this.ctx.createBufferSource(); node.buffer = buf; node.connect(this.gate);
    const start = Math.max(at, this.ctx.currentTime + 0.06); this.queue.add(node); node.onended = () => { this.queue.delete(node); node.disconnect(); }; node.start(start); return { start, end: start + buf.duration };
  }
  /** 예약한 소리를 모두 버린다. 뚝 끊기는 잡음이 없게 소리를 줄이는 동안만 남겨 둔다 */
  clear(): void { for (const n of this.queue) { try { n.stop(this.ctx.currentTime + 0.025); } catch { /* 이미 끝남 */ } } this.queue.clear(); }
  /** 지금 귀에 들리고 있는 소리의 시각(초) */
  heard(): number { return this.closed ? 0 : this.ctx.currentTime - this.latency(); }

  private ramp(to: number, sec: number): void { const g = this.gate.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(to, t + sec); }
  silence(): void { if (this.closed || !this.open) return; this.open = false; this.cutAt = performance.now(); this.ramp(0, 0.02); }
  restore(): void { if (this.closed) return; this.open = true; this.cutAt = 0; this.ramp(1, 0.015); }

  read(): AudioFrame {
    const f = this.features.read();
    if (!this.running) { f.rms = 0; f.db = -160; f.low = f.mid = f.high = 0; }
    if (this.cutAt && f.db < -55) { this.cutTimes.push(performance.now() - this.cutAt); if (this.cutTimes.length > 50) this.cutTimes.shift(); this.cutAt = 0; }
    return this.open ? f : MUTE; // 막은 뒤 분석기에 남은 꼬리 소리로 입이 다시 열리지 않게 한다
  }
  level(): number { return this.open ? levelOf(this.features.frame.db) : 0; }
  /** 소리가 분석된 뒤 귀에 들릴 때까지의 시간(초) */
  latency(): number { return (this.ctx.outputLatency || 0) + (this.ctx.baseLatency || 0); }

  close(): void {
    if (this.closed) return; this.stopFile(); this.clear(); this.closed = true; this.detach(); this.gate.disconnect(); this.analyser.disconnect(); void this.ctx.close().catch(() => undefined);
  }
}
