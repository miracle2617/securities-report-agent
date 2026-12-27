import type { AudioOutput } from './audio-output';
import { type ServerEvent, type ToolCall, TurnManager } from './turns';
import { type ConnectOptions, type ErrorCode, ERROR_TEXT, type VoiceEvent, VoiceError, type VoiceProvider } from './types';

const isCode = (c: unknown): c is ErrorCode => typeof c === 'string' && c in ERROR_TEXT;

/** 한 번의 연결이 가진 모든 자원. 어디서 끝나든 정리는 dispose 한 곳에서 한 번만 한다. */
class Session {
  readonly abort = new AbortController();
  pc: RTCPeerConnection | null = null;
  dc: RTCDataChannel | null = null;
  mic: MediaStream | null = null;
  turns: TurnManager | null = null;
  timer = 0;
  done = false;
  constructor(readonly id: number) {}
  dispose(): void {
    if (this.done) return; this.done = true; this.abort.abort(); clearTimeout(this.timer);
    for (const s of [this.mic]) s?.getTracks().forEach((t) => { t.onended = null; t.stop(); });
    if (this.dc) { this.dc.onopen = this.dc.onmessage = this.dc.onclose = this.dc.onerror = null; try { this.dc.close(); } catch { /* 이미 닫힘 */ } }
    if (this.pc) {
      this.pc.ontrack = this.pc.onconnectionstatechange = null;
      this.pc.getReceivers().forEach((r) => r.track?.stop()); this.pc.getSenders().forEach((s) => s.track?.stop()); this.pc.close();
    }
    this.pc = null; this.dc = null; this.mic = null; this.turns = null;
  }
}

export interface RealtimeDeps { output: AudioOutput; onTool: (c: ToolCall) => unknown; endpoint?: string }

/** OpenAI Realtime(WebRTC) 연결. 키는 로컬 서버에만 있고 브라우저는 SDP만 주고받는다. */
export class RealtimeVoice implements VoiceProvider {
  readonly output: AudioOutput;
  private readonly subs = new Set<(e: VoiceEvent) => void>();
  private session: Session | null = null;
  private static generation = 0;
  private muted = false;
  constructor(private readonly deps: RealtimeDeps) { this.output = deps.output; }

  subscribe(fn: (e: VoiceEvent) => void): () => void { this.subs.add(fn); return () => this.subs.delete(fn); }
  private emit(e: VoiceEvent): void { for (const s of this.subs) s(e); }
  get active(): boolean { return !!this.session; }
  get micState(): { open: boolean; muted: boolean } { return { open: !!this.session?.mic, muted: this.muted }; }

  async connect(o: ConnectOptions): Promise<void> {
    if (this.session) return; // 통화는 하나만
    const s = new Session(++RealtimeVoice.generation); this.session = s; this.muted = false;
    const stale = (): boolean => s.done || this.session !== s;
    this.emit({ type: 'connection', state: 'connecting' });
    try {
      if (typeof RTCPeerConnection === 'undefined') throw new VoiceError('unsupported');
      if (o.microphone) {
        this.emit({ type: 'stage', name: '마이크 허용 기다리는 중' });
        const mic = await this.openMic();
        if (stale()) { mic.getTracks().forEach((t) => t.stop()); return; } // 취소한 뒤 늦게 온 허용
        s.mic = mic; const track = mic.getAudioTracks()[0];
        if (track) track.onended = () => { if (!stale()) { this.emit({ type: 'notice', code: 'mic_missing' }); this.emit({ type: 'mic', open: false, muted: true }); } };
      }
      const pc = (s.pc = new RTCPeerConnection());
      pc.ontrack = (e) => { if (!stale() && e.track.kind === 'audio') this.output.attach(e.streams[0] ?? new MediaStream([e.track])); };
      pc.onconnectionstatechange = () => { if (!stale() && (pc.connectionState === 'failed' || pc.connectionState === 'disconnected')) this.drop(s, pc.connectionState === 'failed' ? 0 : 4000); };
      if (s.mic) for (const t of s.mic.getAudioTracks()) pc.addTrack(t, s.mic); else pc.addTransceiver('audio', { direction: 'recvonly' });
      const turns = (s.turns = new TurnManager({
        send: (ev) => { if (!stale() && s.dc?.readyState === 'open') s.dc.send(JSON.stringify(ev)); },
        silence: () => { if (!stale()) this.output.silence(); }, restore: () => { if (!stale()) this.output.restore(); },
        turn: (state) => { if (!stale()) this.emit({ type: 'turn', state }); }, caption: (caption) => { if (!stale()) this.emit({ type: 'caption', caption }); },
        tool: (c) => this.deps.onTool(c), notice: (code) => { if (!stale()) this.emit({ type: 'notice', code }); },
        ready: () => { if (stale()) return; clearTimeout(s.timer); this.emit({ type: 'connection', state: 'ready' }); },
      }, o.greeting));
      const dc = (s.dc = pc.createDataChannel('oai-events', { ordered: true })), early: ServerEvent[] = [];
      let open = false;
      dc.onmessage = (m) => { if (stale() || typeof m.data !== 'string') return; let ev: ServerEvent; try { ev = JSON.parse(m.data) as ServerEvent; } catch { return; } if (typeof ev?.type !== 'string') return; if (open) turns.handle(ev); else early.push(ev); };
      dc.onopen = () => { if (stale()) return; open = true; for (const ev of early.splice(0)) turns.handle(ev); };
      dc.onclose = () => { if (!stale()) this.drop(s, 0); };

      this.emit({ type: 'stage', name: '연결 준비' });
      await pc.setLocalDescription(await pc.createOffer()); if (stale()) return;
      const q = new URLSearchParams({ vad: o.vad }); if (o.model) q.set('model', o.model); if (o.voice) q.set('voice', o.voice); if (o.transcribe) q.set('transcribe', '1');
      this.emit({ type: 'stage', name: '음성 서비스에 연결' });
      let res: Response;
      try { res = await fetch(`${this.deps.endpoint ?? '/api/realtime'}?${q}`, { method: 'POST', headers: { 'content-type': 'application/sdp' }, body: pc.localDescription!.sdp, signal: s.abort.signal, cache: 'no-store' }); } catch { if (stale()) return; throw new VoiceError('gateway_down'); }
      if (stale()) return;
      if (!res.ok) { const b = (await res.json().catch(() => null)) as { error?: unknown } | null; throw new VoiceError(isCode(b?.error) ? b.error : res.status >= 500 && !b ? 'gateway_down' : 'upstream'); }
      const sdp = await res.text(); if (stale()) return;
      await pc.setRemoteDescription({ type: 'answer', sdp }); if (stale()) return;
      s.timer = window.setTimeout(() => { if (!stale() && this.session === s) this.fail(s, 'timeout'); }, 15000);
      this.emit({ type: 'mic', open: !!s.mic, muted: false });
    } catch (e) { if (!stale()) this.fail(s, e instanceof VoiceError ? e.code : 'upstream'); }
  }

  private async openMic(): Promise<MediaStream> {
    if (!navigator.mediaDevices?.getUserMedia) throw new VoiceError('mic_missing');
    try { return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false }); } catch (e) {
      const n = (e as DOMException).name; throw new VoiceError(n === 'NotAllowedError' || n === 'SecurityError' ? 'mic_denied' : n === 'NotReadableError' || n === 'AbortError' ? 'mic_busy' : 'mic_missing');
    }
  }
  /** 연결이 끊기면 잠깐 기다려 보고, 돌아오지 않으면 마이크와 세션을 놓는다. 자동으로 다시 걸지 않는다. */
  private drop(s: Session, wait: number): void {
    if (!wait) return this.fail(s, 'lost');
    this.emit({ type: 'connection', state: 'recovering' }); clearTimeout(s.timer);
    s.timer = window.setTimeout(() => { if (s.done) return; if (s.pc?.connectionState === 'connected') this.emit({ type: 'connection', state: 'ready' }); else this.fail(s, 'lost'); }, wait);
  }
  private fail(s: Session, code: ErrorCode): void { if (this.session === s) this.session = null; s.dispose(); this.output.silence(); this.emit({ type: 'mic', open: false, muted: false }); this.emit({ type: 'connection', state: 'error', error: code }); }

  sendText(text: string): void { const t = text.trim().slice(0, 4000); if (t) this.session?.turns?.sendText(t); }
  mute(on: boolean): void { const m = this.session?.mic; this.muted = on; m?.getAudioTracks().forEach((t) => { t.enabled = !on; }); this.emit({ type: 'mic', open: !!m, muted: on }); }
  interrupt(): void { this.session?.turns?.interrupt(); }
  tick(dt: number): void { this.session?.turns?.tick(dt, this.output.level()); }
  close(): void { const s = this.session; if (!s) return; this.session = null; s.dispose(); this.output.silence(); this.emit({ type: 'mic', open: false, muted: false }); this.emit({ type: 'connection', state: 'closed' }); }

  /** 진단용: 남은 자원 수. 내용은 담지 않는다. */
  resources(): { peer: number; channel: number; tracks: number; generation: number } { const s = this.session; return { peer: s?.pc ? 1 : 0, channel: s?.dc ? 1 : 0, tracks: s?.mic?.getTracks().filter((t) => t.readyState === 'live').length ?? 0, generation: RealtimeVoice.generation }; }
}
