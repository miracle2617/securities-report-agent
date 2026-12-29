import type { PhoneCue } from '../voice/phones';

export type NeuralState = 'idle' | 'probing' | 'download' | 'loading' | 'ready' | 'error';
export interface NeuralStatus {
  state: NeuralState;
  /** 받은 바이트 */
  got: number;
  /** 전체 바이트 */
  total: number;
  error: string;
  /** 측정한 합성 품질(스텝) 4~6 */
  steps: number;
  /** 1초 소리를 만드는 데 걸린 시간 / 1초 */
  ratio: number;
  /** 목소리 가지 수(10) */
  voices: number;
}
export interface NeuralChunk {
  rate: number;
  pcm: Float32Array<ArrayBuffer>;
  cues: PhoneCue[] | null;
  loud: Float32Array<ArrayBuffer> | null;
  /** 합성에 걸린 시간(ms) */
  synthMs: number;
  /** 소리 길이(초) */
  speechMs: number;
  /** 소리 크기(RMS, 0~1)와 최대 진폭 */
  rms: number;
  peak: number;
}
interface OutMsg {
  type: string; got?: number; total?: number; stage?: string; code?: string; message?: string;
  ratio?: number; steps?: number; voices?: number; id?: number; failed?: boolean;
  line?: { rate: number; pcm: Float32Array<ArrayBuffer>; cues: PhoneCue[] | null; loud: Float32Array<ArrayBuffer> | null; synthMs: number; speechMs: number; rms: number; peak: number } | null;
}

const EMPTY: NeuralStatus = { state: 'idle', got: 0, total: 0, error: '', steps: 0, ratio: 0, voices: 0 };

/**
 * Supertonic 3 신경망 목소리(44.1kHz)를 Web Worker에서 만든다.
 * 모델(약 139MB)은 처음 한 번만 lumi/voice/에서 받아 Cache API에 두고, 다음부터는 저장소에서 바로 읽는다.
 * 모든 문장은 쌓지 않고 문장 단위로 만들어 주어 첫 문장이 나오는 즉시 재생하며 다음 문장을 미리 합성한다.
 */
export class NeuralVoice {
  private worker: Worker | null = null;
  private readonly statusObj: NeuralStatus = { ...EMPTY };
  private seq = 0;
  private readonly wait = new Map<number, { ok: (v: NeuralChunk | null) => void }>();
  private readonly listeners = new Set<(s: NeuralStatus) => void>();
  private startedAt = 0;
  /** 마지막으로 준비 완료된 시각(performance.now) */
  readyAt = 0;
  /** 모델을 준비 시작한 시각 */
  loadStartAt = 0;

  constructor() { /* worker는 필요할 때 만든다 */ }
  get status(): NeuralStatus { return { ...this.statusObj }; }
  get ready(): boolean { return this.statusObj.state === 'ready'; }
  onChange(fn: (s: NeuralStatus) => void): () => void { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  private emit(): void { const s = this.status; for (const f of this.listeners) f(s); }

  private spawn(): Worker {
    if (this.worker) return this.worker;
    const w = new Worker(new URL('./voice.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<OutMsg>) => this.onMessage(w, e.data);
    w.onerror = () => { if (this.worker === w) this.fail('engine'); };
    this.worker = w;
    return w;
  }

  private onMessage(w: Worker, m: OutMsg): void {
    if (this.worker !== w) return;
    const s = this.statusObj;
    if (m.type === 'progress') {
      s.got = m.got ?? 0; s.total = m.total ?? s.total;
      s.state = s.got >= s.total && s.total > 0 ? 'loading' : 'download';
      this.emit();
    } else if (m.type === 'stage') {
      s.state = 'loading'; this.emit();
    } else if (m.type === 'ready') {
      s.state = 'ready'; s.ratio = m.ratio ?? 0; s.steps = m.steps ?? 4; s.voices = m.voices ?? 0; s.got = s.total; this.readyAt = performance.now();
      this.emit();
    } else if (m.type === 'failed') {
      this.fail(m.code === 'network' ? 'network' : 'engine');
    } else if (m.type === 'said') {
      const id = m.id ?? 0, p = this.wait.get(id); this.wait.delete(id);
      if (p) p.ok(m.line && !m.failed ? (m.line as NeuralChunk) : null);
      if (m.failed) this.emit();
    }
  }

  private fail(code: string): void {
    this.statusObj.state = 'error'; this.statusObj.error = code; this.emit();
    for (const p of this.wait.values()) p.ok(null);
    this.wait.clear();
    try { this.worker?.terminate(); } catch { /* noop */ }
    this.worker = null;
  }

  /** 모델을 받아 켠다. 이미 준비 중이거나 준비됐으면 아무 일도 하지 않는다 */
  load(): void {
    const st = this.statusObj.state;
    if (st === 'probing' || st === 'download' || st === 'loading' || st === 'ready') return;
    if (st === 'error') { // 다시 시도: 처음부터 받는다(받은 조각은 캐시에서 바로)
      Object.assign(this.statusObj, EMPTY); this.worker = null;
    }
    this.statusObj.state = 'probing'; this.loadStartAt = performance.now(); this.startedAt = this.loadStartAt; this.emit();
    try {
      const w = this.spawn();
      w.postMessage({ type: 'load', base: new URL('./', document.baseURI).href });
    } catch { this.fail('engine'); }
  }

  /** 문장 하나를 합성한다. 취소되면 null */
  speak(text: string, o: { voice: number; rate: number; more: boolean }): Promise<NeuralChunk | null> {
    if (!this.worker || this.statusObj.state !== 'ready') return Promise.resolve(null);
    const id = ++this.seq;
    return new Promise((ok) => {
      this.wait.set(id, { ok });
      try { this.worker?.postMessage({ type: 'speak', id, text, voice: Math.max(0, Math.round(o.voice) || 0), rate: o.rate || 1, more: !!o.more }); }
      catch { this.wait.delete(id); ok(null); }
    });
  }

  /** 대기·합성 중인 문장을 모두 버린다 */
  cancel(): void {
    const before = ++this.seq;
    try { this.worker?.postMessage({ type: 'stop', before }); } catch { /* noop */ }
    for (const p of this.wait.values()) p.ok(null);
    this.wait.clear();
  }

  /** 준비에 걸린 시간(ms), 준비 전이면 null */
  get readyMs(): number | null { return this.readyAt ? this.readyAt - this.loadStartAt : null; }
  get loadStarted(): number { return this.startedAt; }

  dispose(): void {
    this.cancel();
    try { this.worker?.terminate(); } catch { /* noop */ }
    this.worker = null; this.listeners.clear();
  }
}
