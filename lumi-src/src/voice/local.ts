import type { MouthShape } from '../avatar/behavior';
import type { HologramState } from '../state/hologram';
import type { AudioOutput } from './audio-output';
import { lookRequest } from './look';
import { loudness, MouthTrack, type PhoneCue } from './phones';
import type { ToolCall } from './turns';
import { type ConnectOptions, ERROR_TEXT, type ErrorCode, type TurnState, type VoiceEvent, type VoiceProvider } from './types';

export interface LocalStatus { state: 'missing' | 'download' | 'unpack' | 'installed' | 'loading' | 'ready'; got: number; total: number; error: string; voices: number }
export type Line = { type: 'say'; text: string; more?: boolean; rate: number; pcm: string | Float32Array<ArrayBuffer>; cues: PhoneCue[] | null } | { type: 'done' } | { type: 'error'; code: string };
export interface TalkBody { text?: string; say?: string; history?: { role: 'user' | 'lumi'; text: string }[]; voice: number }
/** 답과 소리를 만들어 주는 곳. 내 컴퓨터에서는 루미 서버, 웹과 앱에서는 브라우저 자신(src/web/backend.ts) */
export interface Backend {
  status(): Promise<LocalStatus | null>;
  setup(on: boolean): Promise<LocalStatus>;
  talk(body: TalkBody, signal: AbortSignal): AsyncGenerator<Line>;
}
export class TalkError extends Error { constructor(readonly code: string) { super(code); } }

export class ServerBackend implements Backend {
  async status(): Promise<LocalStatus | null> { const r = await fetch('/api/local/status', { cache: 'no-store' }); return r.ok && /json/.test(r.headers.get('content-type') ?? '') ? ((await r.json()) as LocalStatus) : null; }
  async setup(on: boolean): Promise<LocalStatus> { const r = await fetch(`/api/local/${on ? 'setup' : 'cancel'}`, { method: 'POST' }); if (!r.ok) throw new TalkError('gateway_down'); return (await r.json()) as LocalStatus; }
  async *talk(body: TalkBody, signal: AbortSignal): AsyncGenerator<Line> {
    const r = await fetch('/api/local/talk', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal });
    if (!r.ok || !r.body) { const b = (await r.json().catch(() => null)) as { error?: string } | null; throw new TalkError(b?.error ?? 'gateway_down'); }
    const rd = r.body.pipeThrough(new TextDecoderStream()).getReader(); let buf = '';
    try { for (;;) { const { done, value } = await rd.read(); if (done) return; buf += value; for (let i = buf.indexOf('\n'); i >= 0; i = buf.indexOf('\n')) { const l = JSON.parse(buf.slice(0, i)) as Line; buf = buf.slice(i + 1); yield l; } } }
    finally { void rd.cancel().catch(() => undefined); }
  }
}
interface Segment { text: string; more: boolean; start: number; end: number; track: MouthTrack | null; shown: boolean }
interface Turn { id: string; abort: AbortController; user: string; segments: Segment[]; text: string; streaming: boolean; began: boolean; asked: number }
export interface LocalDeps { output: AudioOutput; onTool: (c: ToolCall) => unknown; look: () => Readonly<HologramState>; backend: Backend }

const GREETING = '안녕하세요, 저는 루미예요. 오늘은 어떤 이야기를 나눌까요?';
const GAP = 0.16; // 문장 사이에 숨 쉬는 틈(초)
export function decodePcm(b64: string): Float32Array<ArrayBuffer> { const s = atob(b64), n = s.length >> 1, out = new Float32Array(n); for (let i = 0; i < n; i++) { const v = s.charCodeAt(i * 2) | (s.charCodeAt(i * 2 + 1) << 8); out[i] = (v > 32767 ? v - 65536 : v) / 32768; } return out; }

/** 돈이 들지 않는 대화. 글을 이 컴퓨터의 루미 서버에만 보내고, 돌아온 소리와 발음 시각표로 말한다. */
export class LocalVoice implements VoiceProvider {
  readonly output: AudioOutput;
  private readonly subs = new Set<(e: VoiceEvent) => void>();
  private readonly history: { role: 'user' | 'lumi'; text: string }[] = [];
  private turn: Turn | null = null;
  private state: TurnState = 'waiting';
  private revertAt = -1;
  private voice = 0;
  private seq = 0;
  private closed = false;
  /** 질문을 보낸 뒤 첫소리가 나기까지 걸린 시간(ms) */
  readonly waits: number[] = [];
  constructor(private readonly deps: LocalDeps) { this.output = deps.output; }

  subscribe(fn: (e: VoiceEvent) => void): () => void { this.subs.add(fn); return () => this.subs.delete(fn); }
  private emit(e: VoiceEvent): void { if (!this.closed) for (const s of this.subs) s(e); }
  private set(s: TurnState): void { if (s !== this.state) { this.state = s; this.emit({ type: 'turn', state: s }); } }

  async connect(o: ConnectOptions): Promise<void> {
    this.voice = Number(o.voice) || 0; this.emit({ type: 'connection', state: 'connecting' }); let s: LocalStatus | null = null;
    try { s = await this.deps.backend.status(); } catch { /* 아래에서 알린다 */ }
    if (this.closed) return;
    if (!s) { this.emit({ type: 'connection', state: 'error', error: 'gateway_down' }); return; }
    if (['missing', 'download', 'unpack'].includes(s.state)) { this.emit({ type: 'connection', state: 'error', error: 'local_missing' }); return; }
    this.emit({ type: 'connection', state: 'ready' }); if (o.greeting) void this.run({ say: GREETING }, '', GREETING);
  }
  setVoice(v: number): void { this.voice = v; }

  sendText(text: string): void {
    this.stop(false); const look = lookRequest(text, this.deps.look());
    if (look) { // 화면을 바꾸는 일은 정해진 도구로 바로 하고, 성공했을 때만 그렇다고 말한다
      const r = this.deps.onTool({ callId: `look${this.seq}`, name: 'set_hologram', args: JSON.stringify(look.patch) }) as { ok?: boolean } | undefined, reply = r?.ok ? look.reply : '지금은 화면을 바꾸지 못했어요.'; void this.run({ say: reply }, text, reply); return;
    }
    void this.run({ text, history: this.history.slice(-24) }, text);
  }

  private async run(body: Omit<TalkBody, 'voice'>, user: string, fixed = ''): Promise<void> {
    const t: Turn = (this.turn = { id: `local${++this.seq}`, abort: new AbortController(), user, segments: [], text: '', streaming: true, began: false, asked: performance.now() }), mine = (): boolean => this.turn === t && !this.closed;
    this.revertAt = -1; this.set('thinking'); let code: ErrorCode | '' = '';
    try {
      let ended = false;
      for await (const l of this.deps.backend.talk({ ...body, voice: this.voice }, t.abort.signal)) { if (!mine()) return; if (l.type === 'say') this.schedule(t, l); else { ended = true; if (l.type === 'error') code = l.code in ERROR_TEXT ? (l.code as ErrorCode) : 'local_failed'; } }
      if (!ended) code = 'local_failed';
    } catch (e) { if (!mine()) return; const c = e instanceof TalkError ? e.code : 'gateway_down'; code = c in ERROR_TEXT ? (c as ErrorCode) : 'gateway_down'; }
    if (!mine()) return; t.streaming = false;
    if (code) { this.emit({ type: 'notice', code }); if (!t.segments.length) { this.turn = null; this.set('waiting'); return; } }
    if (user) this.history.push({ role: 'user', text: user }, { role: 'lumi', text: fixed || t.segments.map((s) => s.text).join(' ') || '…' });
  }

  private schedule(t: Turn, l: Extract<Line, { type: 'say' }>): void {
    const pcm = typeof l.pcm === 'string' ? decodePcm(l.pcm) : l.pcm, last = t.segments.at(-1); if (!pcm.length) return;
    if (!last) { this.output.clear(); this.output.restore(); this.waits.push(performance.now() - t.asked); if (this.waits.length > 50) this.waits.shift(); }
    const { start, end } = this.output.schedule(pcm, l.rate, last ? last.end + (last.more ? 0 : GAP) : 0);
    t.segments.push({ text: l.text, more: !!l.more, start, end, track: l.cues?.length ? new MouthTrack(l.cues, loudness(pcm, l.rate)) : null, shown: false });
  }

  /** 렌더 루프가 부른다. 귀에 들리는 순간에 맞춰 자막과 상태를 넘긴다 */
  tick(dt: number): void {
    if (this.revertAt >= 0 && (this.revertAt -= dt) < 0 && this.state === 'interrupted') this.set('waiting');
    const t = this.turn; if (!t) return; const now = this.output.heard();
    for (const s of t.segments) if (!s.shown && now >= s.start - 0.02) { s.shown = true; t.text = `${t.text} ${s.text}`.trim(); if (!t.began) { t.began = true; this.set('speaking'); } this.caption(t, false, false); }
    const last = t.segments.at(-1); if (!last || now < last.end) return;
    if (t.streaming) { if (now > last.end + 0.6) this.set('thinking'); return; } // 다음 문장을 만드는 중
    this.caption(t, true, false); this.turn = null; this.set('waiting');
  }
  private caption(t: Turn, final: boolean, interrupted: boolean): void { this.emit({ type: 'caption', caption: { id: t.id, role: 'lumi', text: t.text, final, interrupted } }); }

  /** 지금 귀에 들리는 소리의 입 모양. 시각표가 없는 문장이면 null을 돌려 소리 크기로 움직이게 한다 */
  mouth(offset = 0): MouthShape | null {
    const t = this.turn; if (!t) return null; const now = this.output.heard() - offset;
    for (const s of t.segments) if (now >= s.start - 0.1 && now < s.end + 0.1) return s.track?.at(now - s.start) ?? null; return null;
  }

  private stop(show: boolean): void {
    const t = this.turn; if (!t) return; this.turn = null; t.abort.abort(); this.output.silence(); this.output.clear();
    if (t.user && t.streaming) this.history.push({ role: 'user', text: t.user }, { role: 'lumi', text: t.text || '…' }); // 실제로 들려준 데까지만 기억한다
    else if (t.user && this.history.at(-1)?.role === 'lumi') this.history[this.history.length - 1] = { role: 'lumi', text: t.text || '…' };
    if (t.began) this.caption(t, true, true); this.set('interrupted'); this.revertAt = show ? 0.5 : -1;
  }
  interrupt(): void { this.stop(true); }
  mute(): void { /* 무료 대화는 마이크를 쓰지 않는다 */ }
  close(): void { if (this.closed) return; this.turn?.abort.abort(); this.turn = null; this.output.clear(); this.history.length = 0; this.closed = true; this.subs.clear(); }
  resources(): Record<string, unknown> { return { engine: 'local', turns: this.history.length, waits: [...this.waits], segments: this.turn?.segments.length ?? 0, precise: this.turn?.segments.filter((s) => s.track).length ?? 0 }; }
}
