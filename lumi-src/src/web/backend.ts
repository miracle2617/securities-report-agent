import { Sentences } from '../../server/local/korean.mjs';
import { hint, systemPrompt } from '../../server/local/persona.mjs';
import { type Backend, type Line, type LocalStatus, type TalkBody, TalkError } from '../voice/local';
import { sample, type SampleTurn } from './claude';
import { dataUrl, fetchManifest } from './files';

const FAIL: Record<string, string> = { not_granted: 'web_denied', sampling_disabled: 'web_claude', not_declared: 'web_claude', capability_disabled: 'web_claude', capability_removed: 'web_claude', session_expired: 'web_claude', rate_limited: 'web_limit', refused: 'web_refused' };
type Said = Extract<Line, { type: 'say' }> | null;

/** 웹과 앱에서 쓰는 방식. 답은 보는 사람의 Claude가 만들고, 목소리와 발음 시각은 이 브라우저 안에서 만든다. */
export class BrowserBackend implements Backend {
  private worker: Worker | null = null;
  private readonly s: LocalStatus = { state: 'loading', got: 0, total: 0, error: '', voices: 10 };
  private readonly wait = new Map<number, { ok: (l: Said) => void; no: (e: Error) => void }>();
  private id = 0;
  private asked: Promise<void> | null = null;
  /** 이 기기가 1초짜리 소리를 만드는 데 걸리는 시간(초) */
  ratio = 0;

  async status(): Promise<LocalStatus> { await (this.asked ??= this.look()); return { ...this.s }; }
  /** 전에 받아 둔 것이 있으면 묻지 않고 바로 켠다 */
  private async look(): Promise<void> {
    this.s.state = 'missing';
    try {
      const m = await fetchManifest(), parts = ['small', 'text', 'vector', 'vocoder'].flatMap((f) => m[f]!.parts); this.s.total = parts.reduce((a, p) => a + p.size, 0);
      const cache = await caches.open('lumi-voice-1'), have = await Promise.all(parts.map((p) => cache.match(`${dataUrl(p.path)}?size=${p.size}`))); if (have.every(Boolean)) await this.setup(true);
    } catch { /* 저장소가 막혀 있으면 매번 새로 받는다 */ }
  }
  async setup(on: boolean): Promise<LocalStatus> {
    if (!on) { this.drop('missing'); return { ...this.s }; }
    if (this.worker) return { ...this.s }; Object.assign(this.s, { state: 'download', got: 0, error: '' }); const w = (this.worker = new Worker(new URL('./voice.worker.ts', import.meta.url), { type: 'module' }));
    w.onerror = () => this.fail('web_voice');
    w.onmessage = (e: MessageEvent<{ type: string; got: number; total: number; ratio: number; code: string; id: number; line: Said; failed?: boolean }>) => {
      const m = e.data; if (this.worker !== w) return;
      if (m.type === 'progress') { this.s.got = m.got; this.s.total = m.total; } else if (m.type === 'loading') this.s.state = 'loading'; else if (m.type === 'ready') { this.ratio = m.ratio; this.s.state = 'ready'; } else if (m.type === 'failed') this.fail(m.code);
      else if (m.type === 'said') { const p = this.wait.get(m.id); this.wait.delete(m.id); if (m.failed) p?.no(new TalkError('web_voice')); else p?.ok(m.line); }
    };
    w.postMessage({ type: 'load', base: dataUrl('') }); return { ...this.s };
  }
  private fail(code: string): void { this.drop('missing'); this.s.error = code; }
  private drop(state: LocalStatus['state']): void { this.worker?.terminate(); this.worker = null; this.s.state = state; for (const p of this.wait.values()) p.no(new TalkError('web_voice')); this.wait.clear(); }
  private speak(text: string, voice: number, more: boolean): Promise<Said> { const id = ++this.id; return new Promise((ok, no) => { if (!this.worker) { no(new TalkError('local_missing')); return; } this.wait.set(id, { ok, no }); this.worker.postMessage({ type: 'speak', id, text, voice, more }); }); }

  async *talk(body: TalkBody, signal: AbortSignal): AsyncGenerator<Line> {
    this.worker?.postMessage({ type: 'stop', before: this.id + 1 }); // 앞 질문의 남은 문장은 만들지 않는다
    const cut = new Sentences(!body.say), jobs: Promise<Said>[] = []; let wake: (() => void) | null = null, over = false, failed: unknown = null, said = 0;
    const add = (list: (string | { text: string; more: boolean })[]): void => { for (const x of list) { const p = typeof x === 'string' ? this.speak(x, body.voice, false) : this.speak(x.text, body.voice, x.more); p.catch(() => undefined); jobs.push(p); } wake?.(); };
    const end = (e: unknown = null): void => { if (e) failed = e; over = true; wake?.(); };
    if (body.say) { add(cut.push(body.say)); add(cut.end()); over = true; }
    else void this.ask(body, signal, (d) => { if (!signal.aborted) add(cut.push(d)); }).then(() => { add(cut.end()); end(); }, end);
    const stop = (): void => { this.worker?.postMessage({ type: 'stop', before: this.id + 1 }); wake?.(); }; signal.addEventListener('abort', stop, { once: true });
    try {
      for (let i = 0; ; i++) {
        while (i >= jobs.length && !over && !signal.aborted) await new Promise<void>((r) => { wake = r; }); if (signal.aborted) return; if (i >= jobs.length) break;
        const l = await jobs[i]!; if (signal.aborted) return; if (l) { said++; yield l; }
      }
      if (failed) { const code = FAIL[(failed as { code?: string }).code ?? ''] ?? 'local_failed'; if (said) yield { type: 'error', code }; else throw new TalkError(code); }
      else yield said ? { type: 'done' } : { type: 'error', code: 'local_failed' };
    } finally { signal.removeEventListener('abort', stop); }
  }
  /** 보는 사람의 Claude에게 묻는다. Claude는 앞 대화를 기억하지 않으므로 지금까지의 말을 함께 보낸다 */
  private async ask(b: TalkBody, signal: AbortSignal, onText: (delta: string) => void): Promise<void> {
    const s = await sample(); if (!s) throw new TalkError('capability_removed');
    const turns: SampleTurn[] = [{ role: 'user', content: systemPrompt(new Date(), '이 화면') }, ...(b.history ?? []).map((h): SampleTurn => ({ role: h.role === 'user' ? 'user' : 'assistant', content: h.text || '…' })), { role: 'user', content: (b.text ?? '') + hint(b.text ?? '') }];
    await s(turns, { onText: (u) => onText(u.delta), signal, cache: false, modelTier: 'default' });
  }
}
