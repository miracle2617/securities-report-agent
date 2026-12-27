import type { MouthShape } from '../avatar/behavior';
import { splitSentences, toSpokenText } from './format';
import { buildCueTrack, cueSecAtChar, sampleCues, type CueTrack } from './visemes';

export interface VoiceOption { uri: string; name: string; lang: string; local: boolean; def: boolean }

const REST: MouthShape = { jaw: 0, round: 0, wide: 0, close: 0, funnel: 0, press: 0 };

/** 한국어 목소리 선호 순위: 자연스러운 신경망·Google 음성 → OS 기본 한국어 → 기타 한국어 */
const PREF_ORDER: RegExp[] = [
  /google\s*한국의/i, /google\s*korean/i, /natural/i, /online.*natural/i,
  /heami/i, /sunhi/i, /yuna/i, /injoon/i, /microsoft.*(korean|ko-?kr)/i,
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
  if (v.localService) s += 2;
  if (v.default) s += 1;
  return s;
}

interface Job { display: string; spoken: string; track: CueTrack; }

interface Active {
  job: Job;
  startedAt: number;
  anchorAudio: number; // ms
  anchorCue: number; // sec
  utterance: SpeechSynthesisUtterance | null;
  safetyTimer: number;
  endTimer: number;
  nextTimer: number;
  started: boolean;
  simulated: boolean;
  ended: boolean;
}

export interface SpeechOptions {
  onSpeaking?: (on: boolean) => void;
  onSentence?: (display: string, spoken: string, index: number, total: number) => void;
  onFirstStart?: () => void;
  onSimulated?: () => void;
}

/**
 * 웹 브라우저의 한국어 음성(Web Speech API)으로 문장을 차례로 말하고,
 * 같은 문장의 한글 자모 타임라인으로 입 모양을 정확히 맞춘다.
 * 브라우저가 음성을 못 내는 환경(음소거·무음성 기기·헤드리스)에서는 같은 타임라인으로 자막을 진행한다.
 */
export class SpeechEngine {
  private voices: SpeechSynthesisVoice[] = [];
  private chosen: SpeechSynthesisVoice | null = null;
  private voiceURI = '';
  private jobs: Job[] = [];
  private idx = 0;
  private active: Active | null = null;
  private _speaking = false;
  private token = 0;
  private readonly synth: SpeechSynthesis | null;
  rate = 1.0;
  pitch = 1.0;
  /** 입 모양 시간 보정(ms). +면 입이 소리보다 천천히 따른다 */
  lipOffsetMs = 0;
  voiceOn = true;
  constructor(private readonly ev: SpeechOptions = {}) {
    this.synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
    if (this.synth) {
      this.refreshVoices();
      try { this.synth.addEventListener('voiceschanged', () => this.refreshVoices()); } catch { /* 구형 */ }
    }
  }

  get speaking(): boolean { return this._speaking; }
  get simulated(): boolean { return !!this.active?.simulated; }
  get currentDisplay(): string { return this.active?.job.display ?? ''; }
  get supported(): boolean { return !!this.synth; }

  refreshVoices(): VoiceOption[] {
    try { this.voices = this.synth?.getVoices() ?? []; } catch { this.voices = []; }
    // 한국어 우선, 점수 높은 순
    const ko = this.voices.filter((v) => scoreVoice(v) >= 0).sort((a, b) => scoreVoice(b) - scoreVoice(a));
    this.chosen = ko.find((v) => v.voiceURI === this.voiceURI) ?? ko[0] ?? null;
    return this.list();
  }
  list(): VoiceOption[] {
    return this.voices
      .filter((v) => scoreVoice(v) >= 0)
      .sort((a, b) => scoreVoice(b) - scoreVoice(a))
      .map((v) => ({ uri: v.voiceURI, name: v.name, lang: v.lang, local: v.localService, def: v.voiceURI === (this.chosen?.voiceURI ?? '') }));
  }
  setVoice(uri: string): void {
    this.voiceURI = uri;
    const ko = this.voices.filter((v) => scoreVoice(v) >= 0);
    this.chosen = ko.find((v) => v.voiceURI === uri) ?? ko[0] ?? null;
  }
  get chosenName(): string { return this.chosen?.name ?? ''; }

  /** 답 전체를 문장별로 나눠 즉시 첫 문장부터 말한다. 새 호출은 이전 말을 바로 끊는다. */
  speak(text: string): void {
    this.stop();
    const spokenAll = toSpokenText(text);
    const sentences = splitSentences(spokenAll);
    if (!sentences.length) return;
    this.jobs = sentences.map((s) => ({ display: s, spoken: s, track: buildCueTrack(s, this.rate) }));
    this.idx = 0;
    this.speakJob(this.token);
  }

  /** 첫 문장을 지금 바로 시작할 수 있게 미리 건네준다(스트리밍 대응) */
  speakSentence(sentence: string, token = this.token): void {
    // 현재 이어 말하는 중이면 대기열 끝에 붙인다
    if (this._speaking && this.active) {
      const s = toSpokenText(sentence);
      for (const part of splitSentences(s)) this.jobs.push({ display: part, spoken: part, track: buildCueTrack(part, this.rate) });
      return;
    }
    this.speak(sentence);
    void token;
  }

  private speakJob(tok: number): void {
    if (tok !== this.token) return;
    const job = this.jobs[this.idx];
    if (!job) { this.finishAll(); return; }
    const now = performance.now();
    const active: Active = {
      job, startedAt: now, anchorAudio: 0, anchorCue: 0, utterance: null,
      safetyTimer: 0, endTimer: 0, nextTimer: 0, started: false, simulated: false, ended: false,
    };
    this.active = active;
    this.ev.onSentence?.(job.display, job.spoken, this.idx, this.jobs.length);
    const canSpeak = !!this.synth && this.voiceOn && (this.chosen || this.voices.some((v) => (v.lang || '').toLowerCase().startsWith('ko')));
    if (canSpeak) {
      let started = false;
      const beginReal = (): void => {
        if (active !== this.active || active.ended || active.simulated) return;
        started = true; active.started = true; active.startedAt = performance.now(); active.anchorAudio = 0; active.anchorCue = 0;
        clearTimeout(active.safetyTimer);
        this.setSpeaking(true);
        this.ev.onFirstStart?.();
      };
      try {
        const u = new SpeechSynthesisUtterance(job.spoken);
        u.lang = 'ko-KR'; u.rate = this.rate; u.pitch = this.pitch; u.volume = 1;
        if (this.chosen) u.voice = this.chosen;
        u.onstart = () => beginReal();
        u.onboundary = (e: SpeechSynthesisEvent) => {
          if (active !== this.active || active.ended || !active.started) return;
          if (typeof e.charIndex === 'number' && e.charIndex >= 0) {
            const elapsed = performance.now() - active.startedAt;
            active.anchorAudio = elapsed;
            active.anchorCue = cueSecAtChar(job.track, e.charIndex);
          }
        };
        u.onend = () => this.endJob(active);
        u.onerror = () => {
          if (active !== this.active || active.ended) return;
          if (!active.started) { this.beginSim(active); } else this.endJob(active);
        };
        active.utterance = u;
        this.synth.cancel(); // 앞 질문의 잔여 발화 제거
        this.synth.speak(u);
      } catch { /* 아래 안전 타이머가 대체 재생 */ }
      // 350ms 안에 소리가 시작되지 않으면(무음성 기기·자동재생 차단) 자막·입모양 타이머로 진행
      active.safetyTimer = window.setTimeout(() => { if (active === this.active && !active.ended && !started) this.beginSim(active); }, 350);
    } else {
      this.beginSim(active);
    }
  }

  private beginSim(active: Active): void {
    if (active !== this.active || active.ended || active.simulated) return;
    active.simulated = true; active.started = true; active.startedAt = performance.now();
    clearTimeout(active.safetyTimer);
    this.setSpeaking(true);
    this.ev.onFirstStart?.();
    this.ev.onSimulated?.();
    const ms = Math.max(220, Math.round(active.job.track.duration * 1000));
    active.endTimer = window.setTimeout(() => this.endJob(active), ms);
  }

  private endJob(active: Active): void {
    if (active.ended || active !== this.active) return;
    active.ended = true;
    clearTimeout(active.safetyTimer); clearTimeout(active.endTimer);
    try { active.utterance && this.synth?.cancel(); } catch { /* noop */ }
    this.active = null;
    this.idx++;
    const tok = this.token;
    if (this.idx < this.jobs.length) {
      // 문장 사이 짧은 숨 고르기 (80ms)
      const next = window.setTimeout(() => { if (tok === this.token) this.speakJob(tok); }, 80);
      this.pendingNext = next;
    } else {
      this.finishAll();
    }
  }
  private pendingNext = 0;
  private finishAll(): void {
    clearTimeout(this.pendingNext);
    this.active = null;
    this.setSpeaking(false);
  }
  private setSpeaking(on: boolean): void {
    if (this._speaking === on) return;
    this._speaking = on;
    this.ev.onSpeaking?.(on);
  }

  /** 즉시 끊기: 대기 중인 발화와 타이머를 모두 취소하고 입을 다문다 */
  stop(): void {
    this.token++;
    clearTimeout(this.pendingNext);
    if (this.active) { clearTimeout(this.active.safetyTimer); clearTimeout(this.active.endTimer); this.active.ended = true; this.active = null; }
    try { this.synth?.cancel(); } catch { /* noop */ }
    this.jobs = []; this.idx = 0;
    this.setSpeaking(false);
  }

  /** 지금 프레임의 입 모양 (0~1). 말하지 않을 때는 완전한 휴식 자세 */
  mouth(now = performance.now()): MouthShape {
    const a = this.active;
    if (!a || !a.started || a.ended) return { ...REST };
    const elapsed = now - a.startedAt;
    let cueSec = a.anchorCue + (elapsed - a.anchorAudio) / 1000 - this.lipOffsetMs / 1000;
    if (cueSec < 0) cueSec = 0;
    if (cueSec > a.job.track.duration) cueSec = a.job.track.duration;
    return sampleCues(a.job.track, cueSec);
  }
  /** 말소리 에너지(0~1) — 아우라 밝기·고개 움직임에 쓴다 */
  level(now = performance.now()): number {
    const m = this.mouth(now);
    return Math.min(1, Math.max(0, (m.jaw * 1.6 + m.close * 0.5)));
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
