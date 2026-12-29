import type { MouthShape } from '../avatar/behavior';
import { splitSentences, toSpokenText } from './format';
import { buildCueTrack, cueSecAtChar, sampleCues, type CueTrack } from './visemes';
import { loudness, MouthTrack, type PhoneCue } from '../voice/phones';
import { NeuralVoice, type NeuralStatus } from './neural-voice';
import { openaiSpeech, OpenAISpeechError, type SpeechAudio } from './openai-tts';
import { align, unpackNet } from '../web/align.mjs';
import { pronounce, toSpoken } from '../../server/local/korean.mjs';
import NET from '../web/align-net.json';

export interface VoiceOption { uri: string; name: string; lang: string; local: boolean; def: boolean }
export type VoiceEngineName = 'auto' | 'neural' | 'openai' | 'browser';

/** Supertonic 3에 들어 있는 열 가지 목소리 */
export const NEURAL_VOICE_OPTS: readonly (readonly [string, string])[] = Array.from({ length: 10 }, (_, i) => [String(i), `자연 목소리 ${i + 1}`] as const);

const REST: MouthShape = { jaw: 0, round: 0, wide: 0, close: 0, funnel: 0, press: 0 };

/** 브라우저 한국어 음성 선호 순위: 온라인 신경망(Natural/Online) → Google → Microsoft → OS 기본 */
const PREF_ORDER: RegExp[] = [
  /online.*natural|natural.*online|자연/i, /google\s*한국의/i, /google\s*korean/i,
  /sunhi/i, /heami/i, /injoon/i, /yuna/i, /microsoft.*(korean|ko-?kr)/i,
  /samantha/i, /korean|한국/i,
];

function scoreVoice(v: SpeechSynthesisVoice): number {
  const lang = (v.lang || '').toLowerCase().replace('_', '-');
  let s = 0;
  if (lang.startsWith('ko')) s += 1000; else if (lang === '') s += 0; else return -1;
  const name = v.name || '';
  const idx = PREF_ORDER.findIndex((r) => r.test(name));
  if (idx >= 0) s += 100 - idx * 5;
  if (/^(ko-kr|ko)$/i.test(lang)) s += 20;
  if (/natural|online|neural/i.test(name)) s += 12;
  if (v.localService) s += 2;
  if (v.default) s += 1;
  return s;
}

/** 공백에서만 자르되 한 마디가 maxLen을 넘지 않게 나눈다 */
function splitLong(clause: string, maxLen: number): string[] {
  const out: string[] = []; let rest = clause.trim();
  while (rest.length > maxLen) {
    let cut = rest.lastIndexOf(' ', maxLen);
    if (cut < Math.min(8, maxLen - 2)) { const sp = rest.indexOf(' '); cut = sp > 0 ? sp : Math.min(maxLen, rest.length); }
    out.push(rest.slice(0, cut).trim()); rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}

/**
 * 답을 말하기 좋은 짧은 마디로 나눈다.
 * 첫 마디는 특히 짧게(≤18자) 끊어 첫소리가 빨리 나오게 하고, 나머지는 호흡하기 좋은 길이(≤~32자)로 나눠
 * 합성 속도가 재생 속도보다 빠르도록 만든다.
 */
export function splitForSpeech(text: string): string[] {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const out: string[] = [];
  const push = (s: string): void => { const t = s.trim(); if (t && /[가-힣A-Za-z0-9]/.test(t)) out.push(t); };
  const emit = (chunk: string): void => {
    const t = chunk.trim(); if (!t) return;
    if (!out.length) { for (const p of splitLong(t, 18)) push(p); return; }
    for (const p of splitLong(t, 36)) push(p);
  };
  for (const sentence of splitSentences(clean)) {
    const clauses = sentence.split(/(?<=[,、;])(?!\d)\s*|(?<=면서|는데|지만|니까|아서|어서|해서|때문에|라면|다면|으면|하면|도록|려면|거나|하고|이고|되고|있고|므로)\s+/).filter(Boolean);
    let buf = '';
    for (const c of clauses) {
      if (buf && (buf.length + 1 + c.length) > 32) { emit(buf); buf = c; } else buf = buf ? `${buf} ${c}` : c;
    }
    if (buf.trim()) emit(buf);
  }
  // 너무 짧은 조각(5자 이하)은 앞 마디에 붙여 억양이 끊기지 않게 한다
  const merged: string[] = [];
  for (const s of out) {
    const last = merged[merged.length - 1];
    if (last && (s.length <= 5 || last.length <= 5) && last.length + s.length <= 42) merged[merged.length - 1] = `${last} ${s}`;
    else merged.push(s);
  }
  return merged;
}

interface Track { at(sec: number): MouthShape; end: number }
function stretched(track: CueTrack, dur: number): Track {
  const k = track.duration > 0 ? dur / track.duration : 1;
  return { end: dur, at: (sec) => sampleCues(track, sec / k) };
}

interface Seg { start: number; end: number; track: Track; display: string; spoken: string; index: number; synthMs: number; rms: number }
interface Timeline {
  kind: 'neural' | 'openai' | 'sim';
  clock: () => number;
  gain: GainNode | null;
  nodes: AudioBufferSourceNode[];
  segs: Seg[];
  scheduledEnd: number;
  prevMore: boolean;
  total: number;
  shown: number;
  started: boolean;
  done: boolean;
  stopped: boolean;
  reqAt: number;
  firstSoundMs: number | null;
  abort: AbortController | null;
}

interface BrowserJob { display: string; spoken: string; track: CueTrack }
interface BrowserActive {
  jobs: BrowserJob[]; idx: number; startedAt: number; anchorAudio: number; anchorCue: number;
  utterance: SpeechSynthesisUtterance | null; safetyTimer: number; endTimer: number; nextTimer: number;
  started: boolean; simulated: boolean; ended: boolean;
}

export interface SpeechOptions {
  onSpeaking?: (on: boolean) => void;
  onSentence?: (display: string, spoken: string, index: number, total: number) => void;
  onFirstStart?: () => void;
  onSimulated?: () => void;
  onEngineStatus?: (s: NeuralStatus) => void;
  onNotice?: (text: string) => void;
}

/**
 * LUMI의 목소리와 입 모양.
 * 1) Supertonic 3 신경망(Web Worker·ONNX)으로 44.1kHz 실제 PCM과 발음 시각표를 받아 AudioContext 시계로 재생·립싱크한다.
 * 2) 설정에 OpenAI 키가 있으면 OpenAI HD 목소리(PCM 24kHz)를 쓴다.
 * 3) 모델을 준비하는 동안이나 지원하지 않는 브라우저에서는 브라우저 한국어 음성(Web Speech)으로 자연스럽게 대신 읽는다.
 * AudioContext.currentTime을 유일한 기준 시계로 삼아, 들리는 소리(출력 지연 보정)와 입 모양이 같은 순간을 가리킨다.
 */
export class SpeechEngine {
  private voices: SpeechSynthesisVoice[] = [];
  private chosen: SpeechSynthesisVoice | null = null;
  private voiceURI = '';
  private _speaking = false;
  private token = 0;
  private readonly synth: SpeechSynthesis | null;
  readonly neural: NeuralVoice;
  private tl: Timeline | null = null;
  private br: BrowserActive | null = null;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private alignNet: ReturnType<typeof unpackNet> | null = null;
  private alignFailed = false;
  // ── 사용자 설정
  rate = 1.0;
  pitch = 1.0;
  /** 입 모양 시간 보정(ms). +면 입이 소리보다 늦게 따라온다 */
  lipOffsetMs = 0;
  voiceOn = true;
  engine: VoiceEngineName = 'auto';
  neuralVoice = 0;
  openaiVoice = 'coral';
  openaiModel = 'gpt-4o-mini-tts';
  openaiKey = '';
  private noticeOpenai = false;
  private noticeNeural = false;
  // ── 진단용
  private lastKind: 'neural' | 'openai' | 'browser' | 'sim' | '' = '';
  private lastFirstSoundMs: number | null = null;
  private lastDisplay = '';

  constructor(private readonly ev: SpeechOptions = {}) {
    this.synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
    if (this.synth) {
      this.refreshVoices();
      try { this.synth.addEventListener('voiceschanged', () => this.refreshVoices()); } catch { /* 구형 */ }
    }
    this.neural = new NeuralVoice();
    this.neural.onChange((s) => this.ev.onEngineStatus?.(s));
  }

  // ── Web Speech 목소리 목록 (폴백용)
  get speaking(): boolean { return this._speaking; }
  get simulated(): boolean { return this.tl?.kind === 'sim' || !!this.br?.simulated; }
  get started(): boolean { return !!this.tl?.started || !!this.br?.started; }
  get currentDisplay(): string { return this.lastDisplay; }
  get supported(): boolean { return !!this.synth; }
  get usingEngine(): 'neural' | 'openai' | 'browser' | 'sim' | '' { return this.lastKind; }

  refreshVoices(): VoiceOption[] {
    try { this.voices = this.synth?.getVoices() ?? []; } catch { this.voices = []; }
    const ko = this.voices.filter((v) => scoreVoice(v) >= 0).sort((a, b) => scoreVoice(b) - scoreVoice(a));
    this.chosen = ko.find((v) => v.voiceURI === this.voiceURI) ?? ko[0] ?? null;
    return this.list();
  }
  list(): VoiceOption[] {
    return this.voices.filter((v) => scoreVoice(v) >= 0).sort((a, b) => scoreVoice(b) - scoreVoice(a))
      .map((v) => ({ uri: v.voiceURI, name: v.name, lang: v.lang, local: v.localService, def: v.voiceURI === (this.chosen?.voiceURI ?? '') }));
  }
  setVoice(uri: string): void {
    this.voiceURI = uri;
    const ko = this.voices.filter((v) => scoreVoice(v) >= 0);
    this.chosen = ko.find((v) => v.voiceURI === uri) ?? ko[0] ?? null;
  }
  get chosenName(): string { return this.chosen?.name ?? ''; }

  /** 자연 신경망 목소리 모델을 백그라운드에서 미리 받아 둔다 */
  prime(): void {
    if (this.engine === 'auto' || this.engine === 'neural') this.neural.load();
  }

  // ── 오디오 문맥 (모든 신경망 재생의 유일한 시계)
  private ensureAudio(): AudioContext | null {
    if (!this.ctx) {
      try {
        const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!C) return null;
        this.ctx = new C({ latencyHint: 'interactive' });
        this.master = this.ctx.createGain(); this.master.gain.value = 1; this.master.connect(this.ctx.destination);
      } catch { this.ctx = null; this.master = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
    return this.ctx;
  }
  /** 지금 귀에 들리고 있는 소리의 시각(초). 하드웨어 출력 지연을 뺀다 */
  private heard(): number {
    const c = this.ctx; if (!c) return 0;
    return c.currentTime - ((c.outputLatency || 0) + (c.baseLatency || 0));
  }
  get audioLatencyMs(): number {
    const c = this.ctx; if (!c) return 0;
    return Math.round(((c.outputLatency || 0) + (c.baseLatency || 0)) * 1000);
  }
  get audioClockSec(): number | null { return this.ctx ? this.heard() : null; }

  private pick(): 'neural' | 'openai' | 'browser' {
    const st = this.neural.status.state;
    if (this.engine === 'browser') return 'browser';
    if (this.engine === 'openai') {
      if (this.openaiKey) return 'openai';
      if (!this.noticeOpenai) { this.noticeOpenai = true; this.ev.onNotice?.('OpenAI API 키가 없어요. 설정에서 키를 넣거나 아래 "OpenAI 대화형 모드"에 키를 저장하면 OpenAI HD 목소리로 읽어요. 지금은 준비된 목소리로 답해요.'); }
      return st === 'ready' ? 'neural' : 'browser';
    }
    if (this.engine === 'neural') {
      if (st === 'ready') return 'neural';
      if (!this.noticeNeural) {
        this.noticeNeural = true;
        if (st === 'error') this.ev.onNotice?.('자연 목소리 모델을 이 브라우저에서 켜지 못해 브라우저 기본 음성으로 읽어요. 설정에서 다시 시도할 수 있어요.');
        else { this.neural.load(); this.ev.onNotice?.('자연 목소리 모델을 준비하고 있어요. 준비되는 동안 브라우저 기본 음성으로 먼저 읽어요.'); }
      }
      return 'browser';
    }
    return st === 'ready' ? 'neural' : 'browser';
  }

  private canBrowserSpeak(): boolean {
    return !!this.synth && this.voiceOn && (!!this.chosen || this.voices.some((v) => (v.lang || '').toLowerCase().startsWith('ko')));
  }

  /** 답 전체를 짧은 마디로 나눠 말한다. 새 호출은 이전 말을 바로 끊는다. */
  speak(text: string): void {
    this.stop();
    const tok = this.token;
    const raw = String(text || '').replace(/\s+/g, ' ').trim();
    if (!raw) return;
    this.lastDisplay = raw; this.lastFirstSoundMs = null;
    const chunks = splitForSpeech(raw);
    if (!chunks.length) return;
    if (!this.voiceOn) { this.lastKind = 'sim'; this.playSim(tok, raw); return; }
    const kind = this.pick();
    this.lastKind = kind;
    if (kind === 'neural') { void this.playNeural(tok, chunks); return; }
    if (kind === 'openai') { void this.playOpenAI(tok, chunks); return; }
    if (this.canBrowserSpeak()) { this.playBrowser(tok, raw); return; }
    this.lastKind = 'sim'; this.playSim(tok, raw);
  }

  private openTimeline(kind: Timeline['kind'], total: number, clock: () => number, abort: AbortController | null = null): Timeline {
    const tl: Timeline = {
      kind, clock, gain: null, nodes: [], segs: [], scheduledEnd: 0, prevMore: false, total, shown: 0, started: false, done: false, stopped: false,
      reqAt: performance.now(), firstSoundMs: null, abort,
    };
    this.tl = tl;
    return tl;
  }

  // ── 1) Supertonic 3 신경망
  private async playNeural(tok: number, chunks: string[]): Promise<void> {
    const ctx = this.ensureAudio(), base = performance.now();
    const tl = this.openTimeline('neural', chunks.length, ctx ? () => this.heard() : () => (performance.now() - base) / 1000);
    // 워커 대기줄에 모든 마디를 미리 넣어 둔다 — 화면이 느려 메인이 멈눠도 다음 마디 합성이 끊기지 않는다
    const pending = chunks.map((text, i) => this.neural.speak(text, { voice: this.neuralVoice, rate: this.rate, more: i < chunks.length - 1 }).catch(() => null));
    for (let i = 0; i < chunks.length; i++) {
      const text = chunks[i]!;
      const r = await pending[i]!;
      if (tok !== this.token || tl !== this.tl) return;
      if (!r) {
        if (i === 0) {
          if (tl.stopped) return; // 사용자가 멈춤
          this.killTimeline(tl); this.tl = null;
          const rest = chunks.slice(0).join(' ');
          if (this.canBrowserSpeak()) { this.lastKind = 'browser'; this.playBrowser(tok, rest); } else { this.lastKind = 'sim'; this.playSim(tok, rest); }
          return;
        }
        continue;
      }
      this.schedulePcm(tl, r.pcm, r.rate, text, i, r.cues, r.loud, i < chunks.length - 1, r.synthMs, r.rms);
    }
    if (tok === this.token && tl === this.tl) {
      tl.done = true;
      if (!tl.segs.length) this.finishAll(tl);
    }
  }

  // ── 2) OpenAI HD (사용자 키)
  private async playOpenAI(tok: number, chunks: string[]): Promise<void> {
    const ctx = this.ensureAudio(), base = performance.now();
    const tl = this.openTimeline('openai', chunks.length, ctx ? () => this.heard() : () => (performance.now() - base) / 1000, new AbortController());
    for (let i = 0; i < chunks.length; i++) {
      if (tok !== this.token || tl !== this.tl || !tl.abort) return;
      const text = chunks[i]!;
      let audio: SpeechAudio | null = null;
      try {
        audio = await openaiSpeech(text, { key: this.openaiKey, model: this.openaiModel, voice: this.openaiVoice, speed: this.rate, signal: tl.abort.signal });
      } catch (e) {
        if (tok !== this.token || tl !== this.tl) return;
        if (i === 0) {
          const code = e instanceof OpenAISpeechError ? e.code : 'unknown';
          this.ev.onNotice?.(code === 'auth' ? 'OpenAI API 키가 올바르지 않아요. 설정에서 키를 확인하거나 다른 목소리 엔진을 골라 주세요.'
            : code === 'quota' ? 'OpenAI 사용 한도나 잔액이 부족해 다른 목소리로 답할게요.'
              : code === 'rate' ? 'OpenAI 요청이 잠시 몰려 다른 목소리로 답할게요.'
                : 'OpenAI 목소리를 받지 못해 다른 목소리로 답할게요.');
          this.killTimeline(tl); this.tl = null;
          if (this.neural.status.state === 'ready') { this.lastKind = 'neural'; void this.playNeural(tok, chunks); }
          else if (this.canBrowserSpeak()) { this.lastKind = 'browser'; this.playBrowser(tok, chunks.join(' ')); }
          else { this.lastKind = 'sim'; this.playSim(tok, chunks.join(' ')); }
          return;
        }
        continue;
      }
      if (tok !== this.token || tl !== this.tl) return;
      const spoken = (toSpoken(text) as { spoken: string }).spoken;
      const cues = this.alignPcm(audio.pcm, audio.rate, spoken);
      const loud = loudness(audio.pcm, audio.rate) as Float32Array<ArrayBuffer>;
      let sq = 0; for (let k = 0; k < audio.pcm.length; k++) sq += audio.pcm[k]! * audio.pcm[k]!;
      this.schedulePcm(tl, audio.pcm, audio.rate, text, i, cues, loud, i < chunks.length - 1, audio.ms, Math.sqrt(sq / Math.max(1, audio.pcm.length)));
    }
    if (tok === this.token && tl === this.tl) {
      tl.done = true;
      if (!tl.segs.length) this.finishAll(tl);
    }
  }

  /** OpenAI PCM(보통 24kHz)을 44.1kHz로 늘려 정렬 신경망으로 발음 시각을 찾는다. 실패하면 null → 글자 시각표로 대체 */
  private alignPcm(pcm: Float32Array<ArrayBuffer>, rate: number, spoken: string): PhoneCue[] | null {
    try {
      if (this.alignFailed) return null;
      if (!/[가-힣]/.test(spoken) || /[^가-힣\s.,!?-]/.test(spoken)) return null;
      if (!this.alignNet) this.alignNet = unpackNet(NET as unknown as Parameters<typeof unpackNet>[0]);
      let x: Float32Array = pcm;
      if (rate !== 44100) {
        const n = Math.round(pcm.length * 44100 / rate), y = new Float32Array(n), k = rate / 44100;
        for (let i = 0; i < n; i++) { const f = i * k, j = Math.floor(f), t = f - j; y[i] = (pcm[j] ?? 0) * (1 - t) + (pcm[Math.min(pcm.length - 1, j + 1)] ?? 0) * t; }
        x = y;
      }
      const cues = align(this.alignNet, x, pronounce(spoken)) as [number, number, string][] | null;
      return cues ? cues.map((c): PhoneCue => [c[0], c[1], c[2]]) : null;
    } catch { this.alignFailed = true; return null; }
  }

  private schedulePcm(tl: Timeline, pcm: Float32Array<ArrayBuffer>, rate: number, display: string, index: number, cues: PhoneCue[] | null, loud: Float32Array | null, more: boolean, synthMs: number, rms: number): void {
    if (tl.stopped || tl !== this.tl || !pcm.length) return;
    const ctx = this.ensureAudio(), dur = pcm.length / rate;
    const gap = tl.segs.length ? (tl.prevMore ? 0.025 : 0.12) : 0;
    let start: number;
    if (ctx && this.master) {
      if (!tl.gain) { tl.gain = ctx.createGain(); tl.gain.gain.value = 1; tl.gain.connect(this.master); }
      const buf = ctx.createBuffer(1, pcm.length, rate); buf.copyToChannel(pcm, 0);
      const node = ctx.createBufferSource(); node.buffer = buf; node.connect(tl.gain);
      start = Math.max(ctx.currentTime + 0.06, tl.scheduledEnd + gap);
      node.start(start); tl.nodes.push(node);
    } else {
      start = tl.scheduledEnd + (tl.segs.length ? gap : 0.04);
    }
    const end = start + dur;
    tl.scheduledEnd = end; tl.prevMore = more;
    const track: Track = cues && cues.length ? new MouthTrack(cues, loud) : stretched(buildCueTrack(display, 1), dur);
    tl.segs.push({ start, end, track, display, spoken: display, index, synthMs, rms });
  }

  // ── 3) 시간만 흐르는 자막 모드 (음성 없음·차단 환경)
  private playSim(tok: number, raw: string): void {
    const spokenAll = toSpokenText(raw), sentences = splitSentences(spokenAll);
    if (!spokenAll.trim() || tok !== this.token) return;
    const chunks = sentences.length ? sentences : [spokenAll], base = performance.now();
    const tl = this.openTimeline('sim', chunks.length, () => (performance.now() - base) / 1000);
    let t = 0.02;
    chunks.forEach((s, i) => {
      const track = buildCueTrack(s, this.rate), dur = Math.max(0.25, track.duration);
      tl.segs.push({ start: t, end: t + dur, track: { end: dur, at: (sec) => sampleCues(track, sec) }, display: s, spoken: s, index: i, synthMs: 0, rms: 0 });
      t += dur + 0.1;
    });
    tl.scheduledEnd = t; tl.done = true;
    this.ev.onSimulated?.();
  }

  // ── 4) 브라우저 한국어 음성 (Web Speech 폴백)
  private playBrowser(tok: number, raw: string): void {
    const spokenAll = toSpokenText(raw), sentences = splitSentences(spokenAll);
    if (!sentences.length || tok !== this.token) return;
    const jobs: BrowserJob[] = sentences.map((s) => ({ display: s, spoken: s, track: buildCueTrack(s, this.rate) }));
    this.br = { jobs, idx: 0, startedAt: 0, anchorAudio: 0, anchorCue: 0, utterance: null, safetyTimer: 0, endTimer: 0, nextTimer: 0, started: false, simulated: false, ended: false };
    this.speakJob(tok);
  }

  private speakJob(tok: number): void {
    const a = this.br;
    if (!a || tok !== this.token || a.ended) return;
    const job = a.jobs[a.idx];
    if (!job) { this.finishBrowser(a); return; }
    a.startedAt = performance.now(); a.anchorAudio = 0; a.anchorCue = 0; a.started = false; a.simulated = false;
    this.ev.onSentence?.(job.display, job.spoken, a.idx, a.jobs.length);
    const canSpeak = this.canBrowserSpeak();
    if (canSpeak && this.synth) {
      let realStarted = false;
      const beginReal = (): void => {
        if (a !== this.br || a.ended || a.simulated) return;
        realStarted = true; a.started = true; a.startedAt = performance.now(); a.anchorAudio = 0; a.anchorCue = 0;
        clearTimeout(a.safetyTimer);
        this.setSpeaking(true);
        this.ev.onFirstStart?.();
      };
      try {
        const u = new SpeechSynthesisUtterance(job.spoken);
        u.lang = 'ko-KR'; u.rate = this.rate; u.pitch = this.pitch; u.volume = 1;
        if (this.chosen) u.voice = this.chosen;
        u.onstart = () => beginReal();
        u.onboundary = (e: SpeechSynthesisEvent) => {
          if (a !== this.br || a.ended || !a.started) return;
          if (typeof e.charIndex === 'number' && e.charIndex >= 0) {
            a.anchorAudio = performance.now() - a.startedAt;
            a.anchorCue = cueSecAtChar(job.track, e.charIndex);
          }
        };
        u.onend = () => this.endBrowserJob(a);
        u.onerror = () => {
          if (a !== this.br || a.ended) return;
          if (!a.started) this.beginBrowserSim(a); else this.endBrowserJob(a);
        };
        a.utterance = u;
        this.synth.cancel();
        this.synth.speak(u);
      } catch { /* 아래 안전 타이머가 대체 */ }
      // 420ms 안에 소리가 시작되지 않으면(무음성 기기·자동재생 차단) 자막·입모양 타이머로 진행
      a.safetyTimer = window.setTimeout(() => { if (a === this.br && !a.ended && !realStarted) this.beginBrowserSim(a); }, 420);
    } else {
      this.beginBrowserSim(a);
    }
  }
  private beginBrowserSim(a: BrowserActive): void {
    if (a !== this.br || a.ended || a.simulated) return;
    a.simulated = true; a.started = true; a.startedAt = performance.now();
    clearTimeout(a.safetyTimer);
    this.setSpeaking(true);
    this.ev.onFirstStart?.();
    this.ev.onSimulated?.();
    const job = a.jobs[a.idx];
    const ms = Math.max(220, Math.round((job?.track.duration ?? 1) * 1000));
    a.endTimer = window.setTimeout(() => this.endBrowserJob(a), ms);
  }
  private endBrowserJob(a: BrowserActive): void {
    if (a.ended || a !== this.br) return;
    const tok = this.token;
    clearTimeout(a.safetyTimer); clearTimeout(a.endTimer);
    try { a.utterance && this.synth?.cancel(); } catch { /* noop */ }
    a.utterance = null; a.idx++;
    if (a.idx < a.jobs.length) {
      a.nextTimer = window.setTimeout(() => { if (a === this.br && tok === this.token) this.speakJob(tok); }, 70);
    } else this.finishBrowser(a);
  }
  private finishBrowser(a: BrowserActive): void {
    if (a !== this.br) return;
    a.ended = true; clearTimeout(a.nextTimer);
    this.br = null;
    this.setSpeaking(false);
  }

  // ── 프레임마다: 자막·시작 이벤트·끝 처리
  private tick(): void {
    const tl = this.tl; if (!tl || tl.stopped) return;
    const h = tl.clock();
    while (tl.shown < tl.segs.length && h >= tl.segs[tl.shown]!.start - 0.02) {
      const seg = tl.segs[tl.shown]!;
      tl.shown++;
      this.lastDisplay = seg.display;
      this.ev.onSentence?.(seg.display, seg.spoken, seg.index, tl.total);
      if (!tl.started) {
        tl.started = true; tl.firstSoundMs = performance.now() - tl.reqAt; this.lastFirstSoundMs = tl.firstSoundMs;
        this.setSpeaking(true);
        this.ev.onFirstStart?.();
      }
    }
    if (tl.done) {
      const last = tl.segs[tl.segs.length - 1];
      if (!last || h >= last.end + 0.03) this.finishAll(tl);
    }
  }
  private finishAll(tl: Timeline): void {
    if (this.tl !== tl) return;
    this.tl = null;
    if (tl.gain) { const g = tl.gain; setTimeout(() => { try { g.disconnect(); } catch { /* noop */ } }, 120); }
    tl.nodes.length = 0;
    this.setSpeaking(false);
  }
  private killTimeline(tl: Timeline): void {
    tl.stopped = true;
    try { tl.abort?.abort(); } catch { /* noop */ }
    const ctx = this.ctx;
    if (tl.gain && ctx) {
      const g = tl.gain, t = ctx.currentTime;
      try { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 0.025); } catch { /* noop */ }
      for (const n of tl.nodes) { try { n.stop(t + 0.03); } catch { /* ended */ } }
      setTimeout(() => { try { g.disconnect(); } catch { /* noop */ } }, 110);
    }
    tl.nodes.length = 0;
  }

  private setSpeaking(on: boolean): void {
    if (this._speaking === on) return;
    this._speaking = on;
    this.ev.onSpeaking?.(on);
  }

  /** 즉시 끊기: 대기 중인 합성·재생·타이머를 모두 취소하고 입을 다문다 */
  stop(): void {
    this.token++;
    const tl = this.tl; this.tl = null;
    if (tl) this.killTimeline(tl);
    const a = this.br; this.br = null;
    if (a) {
      a.ended = true;
      clearTimeout(a.safetyTimer); clearTimeout(a.endTimer); clearTimeout(a.nextTimer);
      try { this.synth?.cancel(); } catch { /* noop */ }
    }
    this.neural.cancel();
    this.setSpeaking(false);
  }

  /** 지금 프레임의 입 모양 (0~1). 말하지 않을 때는 완전한 휴식 자세 */
  mouth(now = performance.now()): MouthShape {
    const tl = this.tl;
    if (tl) {
      this.tick();
      const cur = this.tl; if (!cur || cur.stopped) return { ...REST };
      const h = cur.clock() - this.lipOffsetMs / 1000;
      const segs = cur.segs;
      for (let i = Math.max(0, cur.shown - 2); i < segs.length; i++) {
        const s = segs[i]!;
        if (s.start - 0.07 > h) break;
        if (h >= s.start - 0.07 && h <= s.end + 0.07) {
          const m = s.track.at(h - s.start);
          return { jaw: m.jaw, round: m.round, wide: m.wide, close: m.close, funnel: m.funnel, press: m.press };
        }
      }
      return { ...REST };
    }
    const a = this.br;
    if (!a || !a.started || a.ended) return { ...REST };
    const job = a.jobs[a.idx];
    if (!job) return { ...REST };
    const elapsed = now - a.startedAt;
    let cueSec = a.anchorCue + (elapsed - a.anchorAudio) / 1000 - this.lipOffsetMs / 1000;
    if (cueSec < 0) cueSec = 0;
    if (cueSec > job.track.duration) cueSec = job.track.duration;
    return sampleCues(job.track, cueSec);
  }

  /** 말소리 에너지(0~1) — 아우라 밝기·고개 움직임에 쓴다 */
  level(now = performance.now()): number {
    const m = this.mouth(now);
    return Math.min(1, Math.max(0, m.jaw * 1.6 + m.close * 0.5));
  }

  /** 진단·시험용 상태 */
  debugInfo(): Record<string, unknown> {
    const tl = this.tl;
    const seg = tl && tl.shown > 0 ? tl.segs[Math.min(tl.shown - 1, tl.segs.length - 1)] : null;
    return {
      configured: this.engine, actual: this.lastKind, speaking: this._speaking, started: this.started, simulated: this.simulated,
      firstSoundMs: this.lastFirstSoundMs, audioLatencyMs: this.audioLatencyMs, audioClock: this.audioClockSec,
      neural: this.neural.status, readyMs: this.neural.readyMs,
      segments: tl?.segs.length ?? 0, shown: tl?.shown ?? 0, chunkDisplay: seg?.display ?? '', chunkStart: seg?.start ?? null, chunkEnd: seg?.end ?? null,
      segmentsInfo: tl?.segs.map((s) => ({ display: s.display, start: +s.start.toFixed(3), end: +s.end.toFixed(3), synthMs: Math.round(s.synthMs), rms: +s.rms.toFixed(3) })) ?? [],
      synthMs: seg?.synthMs ?? null, lipOffsetMs: this.lipOffsetMs, rate: this.rate, neuralVoice: this.neuralVoice, openaiVoice: this.openaiVoice,
      rate_: this.synth?.speaking ?? false, browserVoice: this.chosenName,
    };
  }
  describe(): string {
    const n = this.neural.status;
    const active = this._speaking || !!this.tl || !!this.br;
    const actual = !active ? '쉼' : this.simulated ? '자막 타이머' : this.lastKind === 'neural' ? 'Supertonic 3 신경망' : this.lastKind === 'openai' ? 'OpenAI HD' : '브라우저 음성';
    const nn = n.state === 'ready' ? `자연 모델 준비됨(${n.steps}단계, ${n.ratio.toFixed(2)}×)` : n.state === 'download' || n.state === 'loading' || n.state === 'probing' ? '자연 모델 준비 중' : n.state === 'error' ? '자연 모델 실패' : '자연 모델 대기';
    const last = this.lastFirstSoundMs != null ? ` · 첫소리 ${Math.round(this.lastFirstSoundMs)}ms` : '';
    return `${actual}${last} · ${nn}`;
  }

  dispose(): void {
    this.stop();
    this.neural.dispose();
    try { void this.ctx?.close(); } catch { /* noop */ }
    this.ctx = null; this.master = null;
  }
}

// ── 브라우저 음성 인식 (말로 질문) ─────────────────────────────
interface SRAlternative { transcript: string; confidence: number }
interface SRResult { isFinal: boolean; length: number; [i: number]: SRAlternative }
interface SREvent { resultIndex: number; results: { length: number; [i: number]: SRResult } }
interface SRInstance {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  onresult: ((e: SREvent) => void) | null; onerror: ((e: { error?: string }) => void) | null; onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}
interface SRCtor { new (): SRInstance }

export function recognitionSupported(): boolean {
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return !!(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export class MicListener {
  private rec: SRInstance | null = null;
  private active = false;
  constructor(private readonly onFinal: (text: string) => void, private readonly onInterim: (text: string) => void, private readonly onEnd: (err?: string) => void) {}

  start(): boolean {
    if (this.active) return true;
    const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
    const C = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!C) return false;
    let rec: SRInstance;
    try { rec = new C(); } catch { return false; }
    this.rec = rec; this.active = true;
    rec.lang = 'ko-KR'; rec.continuous = false; rec.interimResults = true; rec.maxAlternatives = 1;
    let finalText = '';
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]!; const t = r[0]?.transcript ?? '';
        if (r.isFinal) finalText += t; else interim += t;
      }
      if (interim) this.onInterim(interim);
    };
    rec.onerror = (e) => { this.active = false; this.rec = null; this.onEnd(e.error || 'error'); };
    rec.onend = () => {
      const ok = this.active; this.active = false; this.rec = null;
      if (finalText.trim()) this.onFinal(finalText.trim());
      this.onEnd(ok ? undefined : 'error');
    };
    try { rec.start(); return true; } catch { this.active = false; this.rec = null; return false; }
  }
  stop(): void {
    try { this.rec?.stop(); } catch { /* noop */ }
  }
  get listening(): boolean { return this.active; }
}
