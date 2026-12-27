import type { AvatarDriver } from '../avatar/driver';
import { Behavior, type MouthShape, type Phase, REST_MOUTH } from '../avatar/behavior';
import { FallbackAvatar } from '../avatar/fallback-avatar';
import { loadGlbAvatar } from '../avatar/glb-avatar';
import type { QualityMode } from '../scene/quality';
import { Stage } from '../scene/stage';
import { COLORS, type Gesture, type HologramColor, HologramStore, LIMITS } from '../state/hologram';
import { AudioOutput } from '../voice/audio-output';
import { CueList, hangulCues } from '../voice/hangul';
import { type Backend, LocalVoice, type LocalStatus, ServerBackend } from '../voice/local';
import { LipSync, type VisemeSource } from '../voice/lipsync';
import { RealtimeVoice } from '../voice/realtime';
import { runTool } from '../voice/tools';
import type { ToolCall } from '../voice/turns';
import { type Caption, type ConnectionState, ERROR_TEXT, type ErrorCode, type TurnState, type VadPreset, type VoiceEvent, type VoiceProvider } from '../voice/types';
import { button, h, range, select, toggle } from './dom';
import { loadPrefs, type Prefs, savePrefs } from './prefs';

const MODEL_URL = `${import.meta.env.BASE_URL}models/lumi.glb`;
const COLOR_NAME: Record<HologramColor, string> = { ice: '청백', blue: '파랑', violet: '보라', gold: '금빛' };
const FREE = '답과 목소리는 이 컴퓨터 안의 AI가 만들어요. 대화는 밖으로 나가지 않고 요금도 없어요. 작은 AI라서 틀릴 수 있어요.';
const NOTICE = '음성은 AI가 생성합니다. 대화 시작 시 마이크 음성이 음성 서비스로 전송되며 API 사용료가 발생할 수 있습니다.';
/** 웹·앱으로 띄울 때 달라지는 것들. 내 컴퓨터에서 띄우면 비어 있다 */
export interface WebMode { backend: Backend; model: () => Promise<Blob>; notice: string; getLabel: (mb: number) => string; install: () => Promise<{ label: string; run: () => Promise<unknown> } | null> }
interface Status { configured: boolean; model: string; voice: string; models: string[]; voices: string[] }

export class App {
  readonly store = new HologramStore();
  readonly behavior = new Behavior();
  readonly lips = new LipSync();
  private readonly prefs = loadPrefs();
  stage: Stage | null = null;
  private output: AudioOutput | null = null;
  private voice: VoiceProvider | null = null;
  conn: ConnectionState = 'idle';
  turn: TurnState = 'waiting';
  private mic = { open: false, muted: false };
  private wantMuted = false;
  private autoMuted = false;
  private blocked = false;
  private status: Status | null = null;
  private local: LocalStatus | null = null;
  private localTimer = 0;
  private speed = { t: 0, got: 0, bps: 0 };
  private stageName = '';
  private gaze: { x: number; y: number } | null = null;
  private gazeAt = 0;
  private last = 0;
  private frame = 0;
  private preview = false;
  private filePlaying = false;
  private test: { source: VisemeSource & { end: number }; at: number } | null = null;
  private readonly delay = Array.from({ length: 96 }, () => ({ t: -1, mouth: { ...REST_MOUTH } as MouthShape, level: 0 }));
  private delayAt = 0;
  private readonly lag = { onset: -1, armed: true, samples: [] as number[] };
  private userText = '';
  private lumi: Caption | null = null;
  private loadSeq = 0;
  private disposed = false;
  private readonly undo: (() => void)[] = [];

  // 화면 요소
  private readonly canvas = h('canvas', { tabindex: '0', role: 'img', 'aria-label': '홀로그램 AI 루미의 얼굴. 방향키로 방향과 밝기를 바꿉니다.' });
  private readonly view = h('div', { class: 'view' }, this.canvas);
  private readonly statusText = h('span', { role: 'status', 'aria-live': 'polite' }, '대기 중');
  private readonly badge = h('div', { class: 'badge', 'data-state': 'idle' }, h('i', { 'aria-hidden': 'true' }), this.statusText);
  private readonly you = h('p', { class: 'you' });
  private readonly say = h('p', { class: 'say' });
  private readonly captionBox = h('div', { class: 'caption', 'aria-live': 'off' }, this.you, this.say);
  private readonly note = h('div', { class: 'note', role: 'alert', hidden: true });
  private readonly legal = h('p', { class: 'legal' }, NOTICE);
  private readonly start = button('대화 시작', () => void this.connect(true), 'primary');
  private readonly getBtn = button('무료 AI 받기', () => void this.localSetup(true), 'primary');
  private readonly getStop = button('받기 멈춤', () => void this.localSetup(false));
  private readonly progress = h('progress', { max: '1', value: '0', 'aria-label': '무료 AI 받는 정도' });
  private readonly getInfo = h('span', { role: 'status' });
  private readonly getting = h('div', { class: 'getting', hidden: true }, this.getInfo, this.progress);
  private readonly peek = button('3D 미리보기', () => this.togglePreview(true));
  private readonly cancel = button('취소', () => this.end(), 'primary');
  private readonly muteBtn = button('마이크 끄기', () => this.setMute(!this.mic.muted));
  private readonly stopBtn = button('말 멈춤', () => this.interrupt());
  private readonly endBtn = button('종료', () => this.end(), 'danger');
  private readonly soundBtn = button('소리 켜기', () => void this.output?.resume(), 'primary');
  private readonly typeBtn = button('글로 질문', () => this.toggleInput());
  private readonly capBtn = button('자막', () => { this.prefs.captions = !this.prefs.captions; this.save(); });
  private readonly setBtn = button('설정', () => this.togglePanel());
  private readonly fullBtn = button('전체 화면', () => void this.fullscreen());
  private readonly input = h('input', { type: 'text', maxlength: '2000', placeholder: '루미에게 물어보세요', 'aria-label': '글로 질문', autocomplete: 'off' });
  private readonly form = h('form', { class: 'ask', hidden: true, submit: (e) => { e.preventDefault(); void this.ask(); } }, this.input, h('button', { type: 'submit', class: 'primary' }, '보내기'));
  private readonly controls = h('div', { class: 'controls' }, h('div', { class: 'main' }, this.getBtn, this.getStop, this.start, this.cancel, this.soundBtn, this.muteBtn, this.stopBtn, this.endBtn, this.peek), h('div', { class: 'side' }, this.typeBtn, this.capBtn, this.setBtn, this.fullBtn));
  private readonly dock = h('footer', {}, this.note, this.captionBox, this.getting, this.form, this.controls, this.legal);
  private readonly panel = h('aside', { class: 'panel', hidden: true, 'aria-label': '설정' });
  private readonly bench = h('section', { class: 'bench', hidden: true, 'aria-label': '3D 미리보기' });
  private readonly diag = h('pre', { class: 'diag', hidden: true, 'aria-label': '개발자 진단' });
  private readonly dead = h('div', { class: 'dead', hidden: true, role: 'alert' });
  private readonly modelLine = h('p', { class: 'hint' }, '모델을 불러오는 중이에요.');
  private readonly sync: (() => void)[] = [];
  private modelSelect!: ReturnType<typeof select>;
  private voiceSelect!: ReturnType<typeof select>;

  private readonly backend: Backend;
  constructor(private readonly root: HTMLElement, private readonly web: WebMode | null = null) {
    this.backend = web?.backend ?? new ServerBackend(); if (web) this.prefs.engine = 'local';
    root.append(this.view, h('header', {}, h('b', {}, 'LUMI'), this.badge), this.dock, this.bench, this.panel, this.diag, this.dead);
    this.buildPanel(); this.buildBench(); this.bind(); this.store.subscribe((s, patch) => { this.stage?.look.setColor(s.color); this.stage?.setBrightness(s.brightness); if (patch.gesture) this.behavior.gesture(patch.gesture); this.sync.forEach((f) => f()); });
    this.bootStage(); this.apply(); if (!web) void this.loadStatus(); else void web.install().then((i) => { if (i) this.panel.querySelector('.install')!.append(button(i.label, () => void i.run().catch(() => this.toast('앱을 설치하지 못했어요. Claude 데스크톱 앱에서 다시 해 주세요.')), 'primary')); }); void this.loadLocal(); this.last = performance.now(); this.loop(this.last);
  }

  // ───────────── 3D 장면
  private bootStage(): void {
    try {
      this.stage = new Stage(this.canvas, this.view, () => this.showDead('화면 그리기가 멈췄어요. 지금은 글과 음성만 쓸 수 있어요.'), () => { this.dead.hidden = true; });
      if (new URLSearchParams(location.search).has('nowebgl')) throw new Error('test');
      this.dead.hidden = true; this.stage.setStyle(this.prefs.style); this.stage.setQuality(this.prefs.quality); this.motion(); void this.loadOwn();
      const s = this.store.get(); this.stage.look.setColor(s.color); this.stage.setBrightness(s.brightness);
    } catch { this.stage?.dispose(); this.stage = null; this.root.dataset['model'] = 'none'; this.showDead('이 기기에서는 3D 화면을 그릴 수 없어요. 글과 음성만 쓸 수 있어요.'); }
  }
  private showDead(text: string): void { this.dead.replaceChildren(h('p', {}, text), button('화면 다시 켜기', () => { if (this.stage?.lost) this.stage.renderer.forceContextRestore(); else this.bootStage(); }, 'primary')); this.dead.hidden = false; }

  private async loadOwn(): Promise<void> { if (!this.web) return this.loadModel(MODEL_URL); const b = await this.web.model().catch(() => new Blob()); return this.loadModel(new File([b], 'lumi.glb')); }
  /** 완성 모델을 먼저 쓰고, 없거나 깨졌으면 코드로 만든 기본 얼굴을 쓴다. 한 번만 시도한다. */
  async loadModel(src: string | File): Promise<void> {
    const st = this.stage; if (!st) return; const seq = ++this.loadSeq; let a: AvatarDriver;
    try { a = await loadGlbAvatar(src, st.look.uniforms); } catch (e) {
      if (seq !== this.loadSeq || this.disposed) return; const why = (e as Error).message;
      if (typeof src !== 'string' && st.avatar) { this.toast(`${why}. 지금 모델을 그대로 쓸게요.`); return; }
      a = new FallbackAvatar(st.look.uniforms, why);
    }
    if (seq !== this.loadSeq || this.disposed || st !== this.stage) { a.dispose(); return; }
    st.setAvatar(a); const r = a.report(); this.modelLine.textContent = a.kind === 'glb' ? `완성 모델 사용 중: ${r.label}` : `기본 모델 사용 중 (완성 모델과 모습이 달라요). ${r.notes.at(-1) ?? ''}`; this.root.dataset['model'] = a.kind;
  }

  // ───────────── 대화
  private async loadStatus(): Promise<void> {
    try { const r = await fetch('/api/realtime/status', { cache: 'no-store' }); this.status = r.ok && /json/.test(r.headers.get('content-type') ?? '') ? ((await r.json()) as Status) : null; } catch { this.status = null; }
    if (this.disposed) return; const s = this.status;
    if (s) { const name = (list: string[], d: string): [string, string][] => list.map((v) => [v, v === d ? `${v} (기본)` : v]); this.modelSelect.fill(name(s.models, s.model), this.prefs.model || s.model); this.voiceSelect.fill(name(s.voices, s.voice), this.prefs.voice || s.voice); }
    this.apply();
  }
  private get free(): boolean { return this.prefs.engine === 'local'; }
  /** 무료 AI가 준비됐는지 살핀다. 받거나 켜는 동안만 되풀이한다. */
  private async loadLocal(): Promise<void> {
    clearTimeout(this.localTimer); const was = this.local?.state; let next: LocalStatus | null = null;
    try { next = await this.backend.status(); } catch { /* 서버가 꺼져 있다 */ }
    if (this.disposed) return; this.local = next; const s = this.local, now = performance.now();
    if (s?.state === 'download') { const d = (now - this.speed.t) / 1000; if (this.speed.t && d > 0.5) { const v = Math.max(0, s.got - this.speed.got) / d; this.speed.bps = this.speed.bps ? this.speed.bps * 0.8 + v * 0.2 : v; } this.speed.t = now; this.speed.got = s.got; } else this.speed = { t: 0, got: 0, bps: 0 };
    if (s?.error && was && was !== 'missing' && s.state === 'missing' && s.error in ERROR_TEXT) this.toast(ERROR_TEXT[s.error as ErrorCode]);
    if (s?.state === 'ready' && was && was !== 'ready' && this.free && !this.voice) { this.hideNote(); if (this.form.contains(document.activeElement) || document.activeElement === document.body) this.input.focus({ preventScroll: true }); }
    if (s && ['download', 'unpack', 'installed', 'loading'].includes(s.state)) this.localTimer = window.setTimeout(() => void this.loadLocal(), 1000); this.apply();
  }
  private async localSetup(on: boolean): Promise<void> {
    this.hideNote(); try { this.local = await this.backend.setup(on); } catch { this.toast(ERROR_TEXT.gateway_down); return; }
    this.apply(); this.localTimer = window.setTimeout(() => void this.loadLocal(), 600);
  }
  private localLine(): string {
    const s = this.local; if (!s) return ''; const web = !!this.web, gb = (n: number): string => (web ? `${Math.round(n / 1e6)}MB` : `${(n / 1e9).toFixed(1)}GB`);
    if (s.state === 'loading' || s.state === 'installed') return web ? '목소리를 깨우고 있어요. 잠깐이면 돼요.' : 'AI를 깨우고 있어요. 잠깐이면 돼요.'; if (s.state === 'unpack') return '받은 파일을 확인하고 있어요.';
    const left = this.speed.bps > 1000 ? (s.total - s.got) / this.speed.bps : 0; return `${web ? '목소리' : '무료 AI'} 받는 중 ${Math.floor((s.got / s.total) * 100)}% (${gb(s.got)} / ${gb(s.total)})${left ? ` · ${left > 90 ? `${Math.round(left / 60)}분` : `${Math.max(1, Math.round(left))}초`}쯤 남음` : ''}`;
  }
  private setEngine(e: Prefs['engine']): void { this.prefs.engine = e; if (this.voice) this.end(); this.hideNote(); this.save(); this.sync.forEach((f) => f()); if (e === 'local') void this.loadLocal(); }
  private async connect(microphone: boolean): Promise<boolean> {
    if (this.voice) return false; this.hideNote();
    const free = this.free; if (!free && this.status && !this.status.configured) { this.toast(ERROR_TEXT.no_key, 'preview'); return false; }
    this.stopPreviewAudio(); this.togglePreview(false);
    let out: AudioOutput; try { out = new AudioOutput((b) => { this.blocked = b; this.apply(); }); } catch { this.toast(ERROR_TEXT.unsupported); return false; }
    this.output = out; void out.resume(); this.blocked = false;
    const onTool = (c: ToolCall): unknown => runTool(this.store, c), v: VoiceProvider = (this.voice = free ? new LocalVoice({ backend: this.backend, output: out, onTool, look: () => this.store.get() }) : new RealtimeVoice({ output: out, onTool })); v.subscribe((e) => { if (this.voice === v) this.onVoice(e); });
    this.lumi = null; this.userText = ''; this.wantMuted = this.autoMuted = false; this.lips.reset();
    await v.connect(free ? { microphone: false, greeting: this.prefs.greeting && microphone, vad: this.prefs.vad, transcribe: false, voice: String(this.prefs.localVoice) } : { microphone, greeting: this.prefs.greeting && microphone, vad: this.prefs.vad, transcribe: this.prefs.userCaptions, ...(this.prefs.model ? { model: this.prefs.model } : {}), ...(this.prefs.voice ? { voice: this.prefs.voice } : {}) });
    return this.voice === v;
  }
  private onVoice(e: VoiceEvent): void {
    switch (e.type) {
      case 'connection':
        this.conn = e.state;
        if (e.state === 'ready') { this.stageName = ''; if (document.hidden) this.onVisibility(); if (this.pendingAsk) { const t = this.pendingAsk; this.pendingAsk = ''; this.voice?.sendText(t); } }
        if (e.state === 'error') { const code = e.error ?? 'upstream'; this.release(); this.conn = 'error'; this.toast(ERROR_TEXT[code], ['mic_denied', 'mic_missing', 'mic_busy'].includes(code) ? 'text' : code === 'local_missing' ? undefined : code === 'no_key' || code === 'gateway_down' ? 'preview' : 'retry'); if (this.free) void this.loadLocal(); }
        break;
      case 'turn':
        this.turn = e.state; if (e.state === 'listening' || e.state === 'interrupted') { this.quiet(); if (e.state === 'listening') this.userText = ''; } break;
      case 'caption': if (e.caption.role === 'user') this.userText = e.caption.text; else this.lumi = e.caption; this.paintCaption(); break;
      case 'notice': this.toast(ERROR_TEXT[e.code]); break;
      case 'mic': this.mic = { open: e.open, muted: e.muted }; break;
      case 'stage': this.stageName = e.name; break;
      case 'playback-blocked': this.blocked = e.blocked; break;
    }
    this.apply();
  }
  /** 이전 말의 입 모양과 예약 동작을 지금 바로 없앤다 */
  private quiet(): void { this.lips.reset(); for (const d of this.delay) d.t = -1; this.behavior.cancelSpeech(); }
  private release(): void { const v = this.voice, o = this.output; this.voice = null; this.output = null; v?.close(); o?.close(); this.quiet(); this.turn = 'waiting'; this.mic = { open: false, muted: false }; this.blocked = false; this.pendingAsk = ''; this.stageName = ''; }
  /** 종료: 마이크·연결·소리·입을 멈추고 대화를 화면에서 지운다 */
  end(): void { this.release(); this.conn = 'idle'; this.lumi = null; this.userText = ''; this.input.value = ''; this.formOpen = false; this.behavior.gesture('neutral'); this.hideNote(); this.paintCaption(); this.apply(); }
  interrupt(): void { if (this.voice) this.voice.interrupt(); else this.stopPreviewAudio(); }
  private setMute(on: boolean): void { this.wantMuted = on; this.autoMuted = false; this.voice?.mute(on); }
  private onVisibility(): void {
    if (!this.voice || !this.mic.open) return;
    if (document.hidden) { if (!this.mic.muted) { this.autoMuted = true; this.voice.mute(true); } } else if (this.autoMuted) { this.autoMuted = false; this.voice.mute(this.wantMuted); }
  }
  private pendingAsk = '';
  private formOpen = false;
  private toggleInput(show = !this.formOpen): void { this.formOpen = show; this.apply(); if (show) this.input.focus(); }
  private async ask(): Promise<void> {
    const t = this.input.value.trim(); if (!t) return;
    if (this.free && this.local && this.local.state !== 'ready') { this.toast(this.local.state === 'missing' ? (this.web ? '먼저 아래 버튼으로 목소리를 받아 주세요.' : ERROR_TEXT.local_missing) : '아직 준비하고 있어요. 준비가 끝나면 보내 주세요.'); return; }
    if (this.conn === 'ready' && this.voice) { this.userText = t; this.voice.sendText(t); this.input.value = ''; this.paintCaption(); return; }
    if (this.voice) return; this.pendingAsk = t; this.userText = t; const ok = this.connect(false); this.pendingAsk = t; this.userText = t; this.paintCaption();
    if (await ok) this.input.value = '';
  }

  // ───────────── 미리보기 (실시간 AI가 아니다)
  private togglePreview(on = !this.preview): void { this.preview = on; if (!on) { this.stopPreviewAudio(); this.behavior.override = null; this.stage?.setViewYaw(0); } this.apply(); }
  private stopPreviewAudio(): void { this.test = null; if (!this.voice && this.output) { this.output.close(); this.output = null; } this.filePlaying = false; this.quiet(); this.apply(); }
  speakTest(text: string): void { this.stopPreviewAudio(); this.behavior.override = null; this.test = { source: new CueList(`시험: ${text}`, hangulCues(text)), at: performance.now() }; }
  async playFile(f: Blob): Promise<void> {
    if (this.voice) return; this.stopPreviewAudio(); const o = new AudioOutput(() => undefined); this.output = o; await o.resume();
    try { this.filePlaying = true; await o.playFile(f, () => { if (this.output === o) this.stopPreviewAudio(); }); } catch { if (this.output === o) { this.stopPreviewAudio(); this.toast('이 음성 파일은 열 수 없어요. mp3나 wav 파일을 골라 주세요.'); } }
    this.apply();
  }
  private buildBench(): void {
    const pose = (o: Record<string, number> | null): void => { this.test = null; this.behavior.override = o; }, open = h('input', { type: 'file', accept: 'audio/*', hidden: true, change: () => { const f = open.files?.[0]; open.value = ''; if (f) void this.playFile(f); } });
    const group = (name: string, ...b: Node[]): HTMLElement => h('div', { class: 'group', role: 'group', 'aria-label': name }, h('span', {}, name), ...b);
    const yaw = (d: number, t: string): HTMLButtonElement => button(t, () => this.stage?.setViewYaw(d));
    this.bench.append(
      h('div', { class: 'top' }, h('b', {}, '3D 미리보기'), h('small', {}, '실시간 AI 대화가 아니에요'), button('닫기', () => this.togglePreview(false), 'ghost')),
      group('보는 각도', yaw(0, '정면'), yaw(-30, '왼쪽'), yaw(30, '오른쪽'), yaw(88, '옆')),
      group('표정', button('미소', () => this.store.apply({ gesture: 'smile' })), button('끄덕', () => this.store.apply({ gesture: 'nod' })), button('깜빡', () => { this.behavior.override = null; this.behavior.blinkNow(); }), button('눈 감기', () => pose({ eyeBlinkLeft: 1, eyeBlinkRight: 1 }))),
      group('입 모양 고정', button('아', () => pose({ jawOpen: 0.6 })), button('이', () => pose({ jawOpen: 0.12, mouthStretchLeft: 0.7, mouthStretchRight: 0.7 })), button('우', () => pose({ jawOpen: 0.13, mouthPucker: 1 })), button('에', () => pose({ jawOpen: 0.3, mouthStretchLeft: 0.35, mouthStretchRight: 0.35 })), button('오', () => pose({ jawOpen: 0.24, mouthPucker: 0.8, mouthFunnel: 0.25 })), button('풀기', () => pose(null))),
      group('소리 없는 입 시험', button('아이우에오', () => this.speakTest('아, 이, 우, 에, 오')), button('편안해요', () => this.speakTest('마음이 편안해요')), button('푸른 파도', () => this.speakTest('바다 위에 푸른 파도가 보여요'))),
      group('내 음성 파일', button('파일 고르기', () => open.click()), button('멈춤', () => this.stopPreviewAudio()), open), h('small', {}, '파일은 이 브라우저 안에서만 재생하고 보내지 않아요.'),
    );
  }

  // ───────────── 설정
  private save(): void { savePrefs(this.prefs); this.apply(); }
  private togglePanel(show = this.panel.hidden): void { this.panel.hidden = !show; this.setBtn.setAttribute('aria-expanded', String(show)); if (show) this.panel.querySelector<HTMLElement>('button')?.focus(); else this.setBtn.focus(); }
  private buildPanel(): void {
    const p = this.prefs, st = this.store.get(), sec = (t: string, ...n: Node[]): HTMLElement => h('section', {}, h('h2', {}, t), ...n);
    const colors = COLORS.map((c) => { const b = button(COLOR_NAME[c], () => this.store.apply({ color: c }), `swatch ${c}`); this.sync.push(() => b.setAttribute('aria-pressed', String(this.store.get().color === c))); return b; });
    const bright = range('밝기', LIMITS.brightness[0], LIMITS.brightness[1], 0.05, st.brightness, (v) => `${Math.round(v * 100)}%`, (v) => this.store.apply({ brightness: v })), yaw = range('얼굴 방향', LIMITS.yaw[0], LIMITS.yaw[1], 1, st.yaw, (v) => (v === 0 ? '정면' : `${v > 0 ? '오른쪽' : '왼쪽'} ${Math.abs(v)}°`), (v) => this.store.apply({ yaw: v }));
    this.sync.push(() => { const s = this.store.get(); bright.set(s.brightness); yaw.set(s.yaw); });
    this.modelSelect = select('음성 모델', [['', '서버 확인 중']], '', (v) => { p.model = v; this.save(); }); this.voiceSelect = select('목소리', [['', '서버 확인 중']], '', (v) => { p.voice = v; this.save(); if (this.voice) this.toast('목소리는 다음 대화부터 바뀌어요. 종료한 뒤 다시 시작해 주세요.'); });
    const checked = h('p', { class: 'hint', role: 'status' }), check = button('이 모델을 쓸 수 있는지 확인', () => { checked.textContent = '확인 중이에요.'; void fetch(`/api/realtime/check?model=${encodeURIComponent(p.model || this.status?.model || '')}`, { method: 'POST' }).then(async (r) => { const b = (await r.json().catch(() => null)) as { error?: string } | null; checked.textContent = r.ok ? '쓸 수 있는 모델이에요.' : (ERROR_TEXT[(b?.error ?? 'upstream') as ErrorCode] ?? ERROR_TEXT.upstream); }, () => { checked.textContent = ERROR_TEXT.gateway_down; }); });
    const model = h('input', { type: 'file', accept: '.glb', hidden: true, change: () => { const f = model.files?.[0]; model.value = ''; if (f) void this.loadModel(f); } }), rig = h('pre', { class: 'rig', hidden: true, tabindex: '0' });
    const still = select('정지 화면 크기', [['1920x1080', '1920 × 1080'], ['3840x2160', '3840 × 2160'], ['2160x3840', '2160 × 3840']], '3840x2160', () => undefined);
    const engine = select('대화 방식', [['local', '무료 (내 컴퓨터)'], ['openai', 'OpenAI 음성 통화 (유료)']], p.engine, (v) => this.setEngine(v as Prefs['engine']));
    const localVoice = select('목소리', Array.from({ length: 10 }, (_, i): [string, string] => [String(i), `${i < 5 ? '여성' : '남성'} ${(i % 5) + 1}${i ? '' : ' (기본)'}`]), String(p.localVoice), (v) => { p.localVoice = Number(v); if (this.voice instanceof LocalVoice) this.voice.setVoice(p.localVoice); this.save(); });
    const paid = h('div', { class: 'paid' }, this.modelSelect.row, this.voiceSelect.row, check, checked, select('말 끝 알아듣기', [['server', '기본'], ['server_patient', '천천히 말해요 / 시끄러워요'], ['semantic', '뜻으로 판단']], p.vad, (v) => { p.vad = v as VadPreset; this.save(); }).row, toggle('내 말도 자막으로 (추가 요금)', p.userCaptions, (v) => { p.userCaptions = v; this.save(); }), h('p', { class: 'hint' }, '모델·목소리·말 끝 설정은 다음 대화부터 바뀌어요. 종료하거나 연결이 끊기면 대화 내용은 이어지지 않아요. 화면에서 지워도 음성 서비스의 보관 정책은 따로예요.'));
    this.sync.push(() => { const f = this.free; paid.hidden = f; localVoice.row.hidden = !f; });
    const web = !!this.web, own = web ? [] : [engine.row, h('p', { class: 'hint' }, '무료 방식은 내 컴퓨터의 AI가 답해요. OpenAI 방식은 마이크로 통화하지만 요금이 들어요.')], shot = web ? [] : [still.row, button('정지 화면 저장', () => void this.saveStill(still.row.querySelector('select')!.value))];
    this.panel.append(
      h('div', { class: 'top' }, h('b', {}, '설정'), button('닫기', () => this.togglePanel(false), 'ghost')),
      sec('모습', select('홀로그램', [['data', '빛 조각 (기본)'], ['portrait', '진주빛 인물']], p.style, (v) => { p.style = v as typeof p.style; this.stage?.setStyle(p.style); this.save(); }).row, h('div', { class: 'swatches', role: 'group', 'aria-label': '색' }, ...colors), bright.row, yaw.row, h('div', { class: 'btns' }, ...([['smile', '미소'], ['nod', '끄덕임'], ['neutral', '표정 풀기']] as [Gesture, string][]).map(([g, t]) => button(t, () => this.store.apply({ gesture: g }))), button('처음 모습', () => this.store.apply({ color: 'ice', brightness: 1, yaw: 0, gesture: 'neutral' })))),
      h('div', { class: 'install' }), sec('대화', ...own, localVoice.row, toggle('첫인사', p.greeting, (v) => { p.greeting = v; this.save(); }), paid),
      sec('보기', range('자막 크기', 0.8, 1.8, 0.1, p.captionSize, (v) => `${Math.round(v * 100)}%`, (v) => { p.captionSize = v; this.save(); }).row, select('화질', [['auto', '자동'], ['high', '고화질'], ['balanced', '균형'], ['low', '절전']], p.quality, (v) => { p.quality = v as QualityMode; this.stage?.setQuality(p.quality); this.save(); }).row, select('움직임', [['system', '기기 설정 따름'], ['reduce', '줄이기'], ['full', '모두 보기']], p.motion, (v) => { p.motion = v as typeof p.motion; this.motion(); this.save(); }).row, range('입 모양 시간 보정', -150, 300, 10, p.lipOffset, (v) => `${v}ms`, (v) => { p.lipOffset = v; this.save(); }).row, h('p', { class: 'hint' }, '블루투스 헤드셋에서 입이 먼저 움직이면 값을 올려 주세요.')),
      sec('도구', this.modelLine, h('div', { class: 'btns' }, button('3D 미리보기', () => { this.togglePanel(false); this.togglePreview(true); }), button('모델 파일 바꾸기', () => model.click()), button('원래 모델', () => void this.loadOwn()), button('리그 검사', () => { rig.hidden = !rig.hidden; rig.textContent = this.rigText(); }), button('개발자 진단', () => { this.diag.hidden = !this.diag.hidden; })), rig, model, ...shot, ...(web ? [h('p', { class: 'hint' }, '만든 재료: 목소리 Supertonic 3(OpenRAIL-M), 얼굴 ICT-FaceKit(MIT), 발음 찾기는 Montreal Forced Aligner korean_mfa(CC BY 4.0)로 가르쳤어요.')] : [])),
    );
    this.sync.forEach((f) => f());
  }
  rigText(): string {
    const r = this.stage?.avatar?.report(); if (!r) return '모델이 없어요.'; const n = (a: number[]): string => a.map((v) => v.toFixed(3)).join(', ');
    return [`모델: ${r.label} / 쓸 수 있음: ${r.ok ? '예' : '아니요'}`, `크기(${r.bounds.unit}): ${n(r.bounds.size)} / 위 ${r.up} / 앞 ${r.forward}`, `삼각형: ${Math.round(r.triangles).toLocaleString()}`, ...Object.entries(r.pivots).map(([k, v]) => `피벗 ${k}: ${v ? n(v) : '없음'}`), ...r.meshes.map((m) => `메시 ${m.name} [${m.material}] 정점 ${m.vertices}, UV ${m.uv ? '있음' : '없음'}, 노멀 ${m.normals ? '있음' : '없음'}, 모프 ${m.morphs}${m.skinned ? ', 스킨' : ''}`), `표정 ${r.morphs.length}개: ${r.morphs.join(', ')}`, `없는 표정: ${r.missing.join(', ') || '없음'}`, ...r.notes].join('\n');
  }
  private async saveStill(size: string): Promise<void> {
    const [w, hh] = size.split('x').map(Number) as [number, number]; if (!this.stage) return;
    try { const b = await this.stage.still(w, hh, this.behavior.pose), u = URL.createObjectURL(b), a = h('a', { href: u, download: `lumi-${size}.png` }); a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); } catch (e) { this.toast((e as Error).message); }
  }
  private motion(): void { const r = this.reduced(); this.stage?.setReducedMotion(r); }
  private readonly mq = matchMedia('(prefers-reduced-motion: reduce)');
  private reduced(): boolean { return this.prefs.motion === 'reduce' || (this.prefs.motion === 'system' && this.mq.matches); }
  private async fullscreen(): Promise<void> { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch { this.toast('이 브라우저에서는 전체 화면을 열 수 없어요.'); } }

  // ───────────── 입력
  private bind(): void {
    const on = (t: EventTarget, n: string, f: (e: Event) => void, o?: AddEventListenerOptions): void => { t.addEventListener(n, f, o); this.undo.push(() => t.removeEventListener(n, f, o)); };
    // 장면 위에서만 시선을 따라간다. 버튼을 누르려고 내려간 포인터는 쳐다보지 않는다
    on(this.view, 'pointermove', (e) => { const p = e as PointerEvent, r = this.view.getBoundingClientRect(); this.gaze = { x: ((p.clientX - r.left) / r.width) * 2 - 1, y: 1 - ((p.clientY - r.top) / r.height) * 2 + 0.1 }; this.gazeAt = performance.now(); });
    on(this.view, 'pointerleave', () => { this.gazeAt = Math.min(this.gazeAt, performance.now() - 1900); });
    on(window, 'keydown', (e) => {
      const k = e as KeyboardEvent, t = k.target as HTMLElement, typing = /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
      if (k.key === 'Escape') { if (this.voice && (this.turn === 'speaking' || this.turn === 'thinking')) this.interrupt(); else if (!this.panel.hidden) this.togglePanel(false); else if (this.formOpen) this.toggleInput(false); else if (this.preview) this.togglePreview(false); return; }
      if (typing || k.ctrlKey || k.metaKey || k.altKey || k.isComposing) return; const s = this.store.get(), clampTo = (v: number, [a, b]: readonly [number, number]): number => Math.round(Math.min(b, Math.max(a, v)) * 100) / 100;
      if (t === this.canvas || t === document.body) {
        if (k.key === 'ArrowRight' || k.key === 'ArrowLeft') this.store.apply({ yaw: clampTo(s.yaw + (k.key === 'ArrowRight' ? 5 : -5), LIMITS.yaw) }); else if (k.key === 'ArrowUp' || k.key === 'ArrowDown') this.store.apply({ brightness: clampTo(s.brightness + (k.key === 'ArrowUp' ? 0.1 : -0.1), LIMITS.brightness) }); else if (k.key === 'Home') this.store.apply({ yaw: 0 }); else if (k.key === 'c' || k.key === 'ㅊ') this.store.apply({ color: COLORS[(COLORS.indexOf(s.color) + 1) % COLORS.length]! }); else if ((k.key === 'm' || k.key === 'ㅡ') && this.mic.open) this.setMute(!this.mic.muted); else return;
        k.preventDefault();
      }
    });
    on(document, 'visibilitychange', () => this.onVisibility()); on(window, 'pagehide', () => this.release()); on(this.mq, 'change', () => this.motion());
    const ro = new ResizeObserver(() => this.layout()); ro.observe(this.dock); ro.observe(this.view); this.undo.push(() => ro.disconnect());
  }
  /** 입력칸·버튼과 자막이 차지하는 높이를 비워 입이 가려지지 않게 한다. 자막이 뜨고 질 때는 화면이 부드럽게 물러난다. */
  private layout(): void {
    const c = (this.form.hidden ? this.controls : this.form).getBoundingClientRect(), v = this.view.getBoundingClientRect(); if (!v.height) return; const cap = this.captionBox.hidden ? 8 : (2 * 1.45 * 19 + 1.45 * 14) * this.prefs.captionSize + 22 + v.height * 0.022;
    this.safeTo = Math.min(v.height * 0.5, Math.round(v.bottom - c.top + cap)); if (this.safeNow < 0) this.safeNow = this.safeTo;
  }
  private safeTo = 0;
  private safeNow = -1;
  private easeSafe(dt: number): void {
    if (this.safeNow < 0) return; const d = this.safeTo - this.safeNow; this.safeNow = Math.abs(d) < 0.6 || this.reduced() ? this.safeTo : this.safeNow + d * (1 - Math.exp(-dt / 0.16)); this.stage?.setSafeArea({ top: 48, bottom: Math.round(this.safeNow) });
  }

  // ───────────── 표시
  toast(text: string, action?: 'retry' | 'text' | 'preview'): void {
    const b = action === 'retry' ? button('다시 연결', () => void this.connect(!this.free)) : action === 'text' ? button('글로 질문', () => { this.hideNote(); this.toggleInput(true); }) : action === 'preview' ? button('3D 미리보기', () => { this.hideNote(); this.togglePreview(true); }) : null;
    this.note.replaceChildren(h('span', {}, text), ...(b ? [b] : []), button('닫기', () => this.hideNote(), 'ghost', '알림 닫기')); this.note.hidden = false;
  }
  private hideNote(): void { this.note.hidden = true; }
  private paintCaption(): void {
    const c = this.lumi, on = this.prefs.captions; this.you.textContent = on && this.userText ? this.userText : ''; this.say.textContent = on && c ? c.text + (c.interrupted ? ' (중단됨)' : '') : ''; this.say.classList.toggle('cut', !!c?.interrupted);
    this.captionBox.hidden = !this.you.textContent && !this.say.textContent; this.say.scrollTop = this.say.scrollHeight;
  }
  private statusLabel(): string {
    if (this.conn === 'connecting') return this.stageName ? `연결 중 · ${this.stageName}` : '연결 중'; if (this.conn === 'recovering') return '연결이 불안정해요'; if (this.conn === 'error') return '연결 안 됨';
    if (this.free && this.conn !== 'ready' && this.local && this.local.state !== 'ready' && !this.filePlaying && !this.preview) return this.local.state === 'missing' ? (this.web ? '목소리가 필요해요' : '무료 AI가 필요해요') : this.local.state === 'download' || this.local.state === 'unpack' ? '받는 중' : this.web ? '목소리 깨우는 중' : 'AI 깨우는 중';
    if (this.conn !== 'ready') return this.filePlaying ? '음성 파일 재생 중' : this.preview ? '3D 미리보기' : '대기 중';
    if (this.turn === 'listening') return '말씀 듣는 중'; if (this.turn === 'thinking') return '답변 준비 중'; if (this.turn === 'speaking') return this.blocked ? '소리가 꺼져 있어요' : '말하는 중'; if (this.turn === 'interrupted') return '말을 멈췄어요';
    return !this.mic.open ? (this.free ? '물어보세요' : '글로 질문해 주세요') : this.mic.muted ? '마이크 꺼짐' : '듣고 있어요';
  }
  private apply(): void {
    const live = this.conn === 'ready' || this.conn === 'recovering', busy = this.conn === 'connecting', idle = !live && !busy, show = (e: HTMLElement, v: boolean): void => { e.hidden = !v; };
    const free = this.free, st = this.local?.state, ready = !free || st === 'ready' || !st, getting = free && idle && !!st && st !== 'ready' && st !== 'missing';
    show(this.getBtn, free && idle && st === 'missing'); show(this.getStop, getting && st === 'download'); show(this.getting, getting); if (getting) { const line = this.localLine(); if (this.getInfo.textContent !== line) this.getInfo.textContent = line; if (st === 'download') this.progress.value = this.local!.got / this.local!.total; else this.progress.removeAttribute('value'); }
    if (st === 'missing') this.getBtn.textContent = this.web ? this.web.getLabel(Math.round((this.local?.total ?? 0) / 1e6)) : `무료 AI 받기 (${((this.local?.total ?? 0) / 1e9).toFixed(1)}GB, 처음 한 번만)`;
    show(this.form, free ? ready : this.formOpen); show(this.typeBtn, !free); this.start.textContent = free ? '인사하기' : '대화 시작'; this.start.classList.toggle('primary', !free); this.legal.textContent = this.web ? this.web.notice : free ? FREE : NOTICE;
    show(this.start, idle && ready); show(this.peek, idle && !this.preview); show(this.cancel, busy); show(this.muteBtn, live && this.mic.open); show(this.stopBtn, live); show(this.endBtn, live); show(this.soundBtn, live && this.blocked); show(this.legal, idle || free); show(this.bench, this.preview && idle);
    this.muteBtn.textContent = this.mic.muted ? '마이크 켜기' : '마이크 끄기'; this.muteBtn.setAttribute('aria-pressed', String(this.mic.muted)); this.stopBtn.disabled = !(this.turn === 'speaking' || this.turn === 'thinking'); this.capBtn.setAttribute('aria-pressed', String(this.prefs.captions)); this.typeBtn.setAttribute('aria-pressed', String(!this.form.hidden));
    const label = this.statusLabel(); if (this.statusText.textContent !== label) this.statusText.textContent = label; this.badge.dataset['state'] = this.conn === 'ready' ? (this.mic.muted && this.turn === 'waiting' ? 'muted' : this.turn) : this.conn;
    this.root.style.setProperty('--cap', String(this.prefs.captionSize)); this.paintCaption(); this.layout();
  }
  get phase(): Phase { return this.conn === 'ready' ? this.turn : this.filePlaying || this.test ? 'speaking' : 'idle'; }

  // ───────────── 프레임
  private readonly loop = (now: number): void => {
    if (this.disposed) return; this.frame = requestAnimationFrame(this.loop); const dt = Math.min(0.25, Math.max(0.0005, (now - this.last) / 1000)); this.last = now;
    let mouth: Readonly<MouthShape> = REST_MOUTH, energy = 0; const o = this.output;
    if (this.test) {
      const t = (now - this.test.at) / 1000; mouth = this.lips.apply(this.test.source.cuesAt('test', t), t); energy = mouth.jaw; if (t > this.test.source.end + 0.3) { this.test = null; this.lips.reset(); }
    } else if (o) {
      const f = o.read(), m = this.lips.update(dt, f), slot = this.delay[this.delayAt++ % this.delay.length]!; slot.t = now; Object.assign(slot.mouth, m); slot.level = this.lips.level;
      const lat = o.latency() * 1000, at = now - Math.max(0, lat + this.prefs.lipOffset); let best = null as (typeof this.delay)[number] | null; for (const d of this.delay) if (d.t >= 0 && d.t <= at && (!best || d.t > best.t)) best = d;
      if (best) { mouth = best.mouth; energy = best.level; }
      const exact = this.voice?.mouth?.(this.prefs.lipOffset / 1000); if (exact) mouth = exact; // 발음 시각을 알면 그대로 따른다
      this.measureLag(now, f.db, lat, mouth.jaw); this.voice?.tick(dt);
    }
    if (this.gaze && now - this.gazeAt > 2400) this.gaze = null;
    const pose = this.behavior.update(dt, { phase: this.phase, gaze: this.gaze, yaw: this.store.get().yaw, mouth, energy, reducedMotion: this.reduced() });
    this.easeSafe(dt); this.stage?.render(dt, pose, { listen: this.phase === 'listening' ? 1 : this.conn === 'ready' && this.mic.open && !this.mic.muted && this.turn === 'waiting' ? 0.25 : 0, speak: energy, talk: this.phase === 'speaking' || this.preview ? 1 : 0 });
    if (!this.diag.hidden && Math.floor(now / 400) !== Math.floor((now - dt * 1000) / 400)) this.diag.textContent = this.diagText();
  };
  /** 소리가 귀에 닿는 시각과 턱이 열리는 시각의 차이 */
  private measureLag(now: number, db: number, latency: number, jaw: number): void {
    const l = this.lag; if (db < -52) { if (jaw < 0.03) { l.armed = true; l.onset = -1; } return; } if (l.armed && l.onset < 0 && db > -38) l.onset = now + latency;
    if (l.armed && l.onset >= 0 && jaw > 0.08) { l.samples.push(now - l.onset); if (l.samples.length > 60) l.samples.shift(); l.armed = false; }
  }
  metrics(): Record<string, unknown> { return { ...this.stage?.info(), conn: this.conn, turn: this.turn, mic: this.mic, resources: this.voice?.resources() ?? null, jawOpen: this.behavior.pose.weights.jawOpen, lipLagMs: [...this.lag.samples], cutMs: [...(this.output?.cutTimes ?? [])], latencyMs: (this.output?.latency() ?? 0) * 1000, model: this.stage?.avatar?.kind ?? null }; }
  private diagText(): string {
    const i = this.stage?.info(), avg = (a: number[]): string => (a.length ? `${(a.reduce((x, y) => x + y, 0) / a.length).toFixed(0)}ms (${a.length}회)` : '미측정'), o = this.output;
    return [i ? `화면 ${i.css.join('×')} CSS / 버퍼 ${i.buffer.join('×')} / 배율 ${i.ratio.toFixed(2)} (장치 ${i.dpr})` : '3D 꺼짐', i ? `프레임 중앙값 ${i.median.toFixed(1)}ms, p95 ${i.p95.toFixed(1)}ms, ${i.fps.toFixed(0)}fps / 화질 ${i.mode} 단계 ${i.level}` : '', i ? `${i.software ? '소프트웨어 렌더러' : '하드웨어 렌더러'}: ${i.renderer.slice(0, 60)}` : '', i ? `그리기 ${i.drawCalls}회, 삼각형 ${i.triangles.toLocaleString()}` : '', `모델 ${this.stage?.avatar?.report().label ?? '없음'}`, `연결 ${this.conn} ${this.stageName} / 대화 ${this.turn}`, `마이크 ${this.mic.open ? (this.mic.muted ? '꺼 둠' : '열림') : '닫힘'}`, `출력 ${o ? `${o.read().db.toFixed(0)}dB` : '없음'} / 턱 ${this.behavior.pose.weights.jawOpen.toFixed(2)}`, `소리 지연 ${o ? (o.latency() * 1000).toFixed(0) : 0}ms / 입 시간차 ${avg(this.lag.samples)} / 끊기 ${avg(o?.cutTimes ?? [])}`].filter(Boolean).join('\n');
  }
  dispose(): void { if (this.disposed) return; this.disposed = true; cancelAnimationFrame(this.frame); clearTimeout(this.localTimer); this.release(); this.undo.forEach((f) => f()); this.stage?.dispose(); this.root.replaceChildren(); }
}
