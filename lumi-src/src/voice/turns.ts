import type { Caption, ErrorCode, TurnState } from './types';

export interface ServerEvent { type: string; event_id?: string; [k: string]: unknown }
export interface ToolCall { callId: string; name: string; args: string }
export interface TurnHooks {
  send(event: Record<string, unknown>): void;
  /** 이전 소리를 즉시 줄이고 입을 닫는다 */
  silence(): void;
  /** 새 유효 응답의 소리만 다시 들리게 한다 */
  restore(): void;
  turn(state: TurnState): void;
  caption(c: Caption): void;
  tool(call: ToolCall): unknown;
  notice(code: ErrorCode): void;
  ready(): void;
}
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const GREETING = '대화를 시작하는 첫인사입니다. 다른 말을 덧붙이지 말고 정확히 이렇게 말하세요: "안녕하세요, 저는 루미예요. 오늘은 어떤 이야기를 나눌까요?"';
const MAX_TOOL_ROUNDS = 3;

/** 한 연결 안의 대화 순서를 관리한다. 네트워크나 화면을 모르므로 그대로 시험할 수 있다. */
export class TurnManager {
  state: TurnState = 'waiting';
  generating: string | null = null;
  playing: string | null = null;
  private readonly cancelled = new Set<string>();
  private readonly seen = new Set<string>();
  private readonly calls = new Set<string>();
  private readonly parts = new Map<string, { caption: Caption; chunks: Map<string, string> }>();
  private started = false;
  private userSpoke = false;
  private speaking = false; // 사용자가 지금 말하는 중
  private cancelNext = false;
  private cancelAuto = false; // 서버가 곧 만들 응답도 멈춰 달라고 한 상태
  private awaiting = false; // response.create를 보내고 response.created를 기다리는 중
  private queued = false; // 앞 응답이 끝나면 보낼 response.create
  private rounds = 0;
  private stoppedAt = -1;
  private quietSince = -1;
  private revertAt = -1;
  private turnId = 0;

  constructor(private readonly hooks: TurnHooks, private readonly greeting: boolean) {}

  private set(s: TurnState): void { if (s !== this.state) { this.state = s; this.hooks.turn(s); } }
  private remember(set: Set<string>, id: string): void { set.add(id); if (set.size > 800) set.delete(set.values().next().value!); }
  private live(id: string): boolean { return !!id && !this.cancelled.has(id); }

  /** 지금까지의 답변을 모두 옛것으로 만든다 */
  private retire(): void {
    for (const id of [this.generating, this.playing]) if (id) this.remember(this.cancelled, id);
    for (const [id, p] of this.parts) if (!p.caption.interrupted && this.cancelled.has(id) && (!p.caption.final || this.playing === id)) { p.caption = { ...p.caption, final: true, interrupted: true }; this.hooks.caption(p.caption); }
    this.playing = null; this.queued = false; this.stoppedAt = -1; this.turnId++;
    this.hooks.silence();
  }

  /** 응답 하나만 요청한다. 앞 응답이 아직 만들어지는 중이면 끝난 뒤에 보낸다. */
  private create(instructions?: string): void {
    if (this.generating || this.awaiting) { this.queued = true; return; }
    this.awaiting = true; this.cancelNext = false;
    this.hooks.send(instructions ? { type: 'response.create', response: { instructions } } : { type: 'response.create' });
  }

  sendText(text: string): void {
    if (this.generating || this.playing || this.awaiting) this.interrupt();
    this.userSpoke = true; this.rounds = 0; this.revertAt = -1; this.cancelAuto = false;
    this.hooks.send({ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] } });
    this.set('thinking'); this.create();
  }

  interrupt(): void {
    const gen = this.generating, play = this.playing;
    if (!gen && !play && !this.awaiting) { if (this.state === 'thinking') { this.cancelAuto = true; this.set('interrupted'); this.revertAt = 0.5; } return; }
    if (gen && !this.cancelled.has(gen)) this.hooks.send({ type: 'response.cancel', response_id: gen });
    if (!gen && this.awaiting) this.cancelNext = true; // 아직 번호를 모르는 응답은 도착하자마자 취소한다
    if (gen || play) this.hooks.send({ type: 'output_audio_buffer.clear' });
    this.retire(); this.set('interrupted'); this.revertAt = 0.5;
  }

  /** 렌더 루프가 부른다. level은 실제 기기 출력 크기(0~1) */
  tick(dt: number, level: number): void {
    if (this.revertAt >= 0 && (this.revertAt -= dt) < 0 && this.state === 'interrupted') this.set('waiting');
    if (this.state !== 'speaking') return;
    this.quietSince = level < 0.04 ? this.quietSince + dt : 0;
    if (this.stoppedAt >= 0) {
      this.stoppedAt += dt; // 마지막 음절이 기기에서 다 나올 때까지 기다린다
      if (this.quietSince > 0.14 || this.stoppedAt > 1.6) { this.stoppedAt = -1; this.playing = null; this.set(this.generating || this.awaiting ? 'thinking' : 'waiting'); }
    }
  }

  handle(e: ServerEvent): void {
    if (e.event_id) { if (this.seen.has(e.event_id)) return; this.remember(this.seen, e.event_id); }
    const rid = str(e['response_id']);
    switch (e.type) {
      case 'session.created':
        if (this.started) return;
        this.started = true; this.hooks.ready();
        if (this.greeting && !this.userSpoke) { this.set('thinking'); this.create(GREETING); }
        return;
      case 'input_audio_buffer.speech_started':
        this.userSpoke = true; this.speaking = true; this.cancelAuto = false; this.rounds = 0; this.revertAt = -1;
        // 자동 중단: 취소와 재생 안 된 대화 정리는 서버가 한다. 여기서는 소리와 화면만 즉시 멈춘다
        if (this.awaiting) this.cancelNext = true;
        this.retire(); this.set('listening');
        return;
      case 'input_audio_buffer.speech_stopped':
        this.speaking = false; if (this.state === 'listening') this.set('thinking'); // 응답은 서버 VAD가 만든다
        return;
      case 'response.created': {
        const id = str((e['response'] as { id?: unknown } | undefined)?.id); if (!id) return;
        const mine = this.awaiting; this.awaiting = false; this.generating = id;
        if ((this.cancelNext && mine) || (this.cancelAuto && !mine)) { this.cancelNext = this.cancelAuto = false; this.remember(this.cancelled, id); this.hooks.send({ type: 'response.cancel', response_id: id }); return; }
        if (!this.speaking && this.state !== 'speaking') { this.revertAt = -1; this.set('thinking'); }
        return;
      }
      case 'output_audio_buffer.started':
        if (!this.live(rid) || this.speaking) return;
        this.playing = rid; this.stoppedAt = -1; this.quietSince = 0; this.hooks.restore(); this.set('speaking');
        return;
      case 'output_audio_buffer.stopped':
        if (this.playing === rid) this.stoppedAt = 0;
        return;
      case 'output_audio_buffer.cleared':
        if (this.playing === rid) { this.playing = null; if (this.state === 'speaking') this.set('waiting'); }
        return;
      case 'response.output_audio_transcript.delta':
      case 'response.output_audio_transcript.done': return this.transcript(e, rid);
      case 'conversation.item.input_audio_transcription.completed': {
        const id = str(e['item_id']), text = str(e['transcript']).trim(); if (id && text) this.hooks.caption({ id, role: 'user', text, final: true, interrupted: false });
        return;
      }
      case 'response.done': return this.done(e);
      case 'error': {
        const code = str((e['error'] as { code?: unknown } | undefined)?.code);
        if (/cancel_not_active|no_active_response|buffer/.test(code)) return; // 막 끝난 응답을 멈추려 한 경우
        if (/active_response/.test(code)) { this.awaiting = false; this.queued = true; return; }
        if (this.awaiting) { this.awaiting = false; if (this.state === 'thinking') this.set('waiting'); }
        this.hooks.notice(/quota|billing/.test(code) ? 'quota' : /rate_limit/.test(code) ? 'rate_limited' : 'response_failed');
      }
    }
  }

  private transcript(e: ServerEvent, rid: string): void {
    if (!this.live(rid)) return;
    let p = this.parts.get(rid);
    if (!p) { if (this.parts.size > 40) this.parts.delete(this.parts.keys().next().value!); p = { caption: { id: rid, role: 'lumi', text: '', final: false, interrupted: false }, chunks: new Map() }; this.parts.set(rid, p); }
    const key = `${str(e['item_id'])}:${String(e['output_index'] ?? 0)}:${String(e['content_index'] ?? 0)}`, done = e.type.endsWith('.done');
    p.chunks.set(key, done ? str(e['transcript']) : (p.chunks.get(key) ?? '') + str(e['delta']));
    p.caption = { ...p.caption, text: [...p.chunks.values()].join(' ').trim(), final: done }; this.hooks.caption(p.caption);
  }

  private done(e: ServerEvent): void {
    const r = e['response'] as { id?: string; status?: string; status_details?: { error?: { code?: string } }; output?: { type?: string; status?: string; name?: string; call_id?: string; arguments?: string }[] } | undefined, id = str(r?.id);
    if (this.generating === id) this.generating = null;
    const ok = r?.status === 'completed' && this.live(id);
    if (!ok) {
      if (r?.status === 'cancelled') this.remember(this.cancelled, id);
      if (r?.status === 'failed' && this.live(id)) { const c = str(r.status_details?.error?.code); this.hooks.notice(/quota|billing/.test(c) ? 'quota' : /rate_limit/.test(c) ? 'rate_limited' : 'response_failed'); }
    }
    const calls = ok ? (r.output ?? []).filter((o) => o.type === 'function_call' && o.status !== 'incomplete' && o.call_id && !this.calls.has(o.call_id)) : [];
    if (calls.length) {
      const turn = this.turnId;
      for (const c of calls) {
        this.remember(this.calls, c.call_id!); let out: unknown;
        try { out = this.hooks.tool({ callId: c.call_id!, name: str(c.name), args: str(c.arguments) }); } catch { out = { ok: false, error: '화면을 바꾸지 못했습니다.' }; }
        this.hooks.send({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: c.call_id, output: JSON.stringify(out) } });
      }
      // 모든 결과를 보낸 뒤 후속 답변은 한 번만. 그 사이 사용자가 말했다면 새 말이 먼저다
      if (turn === this.turnId && !this.speaking && ++this.rounds <= MAX_TOOL_ROUNDS) { this.set(this.playing ? 'speaking' : 'thinking'); this.queued = false; this.create(); return; }
    }
    if (this.queued && !this.speaking) { this.queued = false; this.create(); return; }
    if (this.state === 'thinking' && !this.playing && !this.awaiting) { // 소리 없이 끝난 답변
      const hasAudio = (r?.output ?? []).some((o) => o.type === 'message'); if (!ok || !hasAudio) this.set('waiting');
    }
  }
}
