import '../ui/style.css';
import './style.css';
import { Behavior, type MouthShape, type Phase, REST_MOUTH } from '../avatar/behavior';
import { FallbackAvatar } from '../avatar/fallback-avatar';
import { loadGlbAvatar } from '../avatar/glb-avatar';
import { Stage } from '../scene/stage';
import type { QualityMode } from '../scene/quality';
import { COLORS, type Gesture, type HologramColor, HologramStore, LIMITS } from '../state/hologram';
import { button, h, range, select, toggle } from '../ui/dom';
import { EquityData, timings } from './data';
import { EquityEngine, EXAMPLES } from './engine';
import { converseOpenAI } from './openai';
import { MicListener, recognitionSupported, SpeechEngine } from './speech';
import type { Block, MetricItem, QAAnswer } from './types';

const MODEL_URL = new URL(`${import.meta.env.BASE_URL}models/lumi.glb`, location.href).href;
const PREFS_KEY = 'lumi.equity.prefs.v1';
const KEY_KEY = 'lumi.equity.openaiKey.v1';
const COLOR_NAME: Record<HologramColor, string> = { ice: '청백', blue: '파랑', violet: '보라', gold: '금빛' };

interface EqPrefs {
  style: 'data' | 'portrait'; quality: QualityMode; captions: boolean; captionSize: number;
  motion: 'system' | 'reduce' | 'full'; voiceOn: boolean; rate: number; voiceURI: string; lipOffsetMs: number;
  openaiOn: boolean; openaiModel: string;
}
const DEFAULTS: EqPrefs = {
  style: 'data', quality: 'auto', captions: true, captionSize: 1, motion: 'system',
  voiceOn: true, rate: 1.0, voiceURI: '', lipOffsetMs: 0, openaiOn: false, openaiModel: 'gpt-4o-mini',
};
function loadPrefs(): EqPrefs {
  const p = { ...DEFAULTS };
  try {
    const raw = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') as Record<string, unknown>;
    for (const k of Object.keys(DEFAULTS) as (keyof EqPrefs)[]) if (typeof raw[k] === typeof DEFAULTS[k]) (p as unknown as Record<string, unknown>)[k] = raw[k];
    if (!['data', 'portrait'].includes(p.style)) p.style = 'data';
    if (!['auto', 'high', 'balanced', 'low'].includes(p.quality)) p.quality = 'auto';
    if (!['system', 'reduce', 'full'].includes(p.motion)) p.motion = 'system';
    p.captionSize = Math.min(1.8, Math.max(0.8, p.captionSize));
    p.rate = Math.min(1.3, Math.max(0.8, p.rate));
    p.lipOffsetMs = Math.min(300, Math.max(-150, p.lipOffsetMs));
  } catch { /* 저장 공간이 막혀도 앱은 돈다 */ }
  return p;
}

type Turn = 'idle' | 'thinking' | 'speaking' | 'listening';
interface Metric { question: string; firstFeedbackMs: number; paintMs?: number; answerMs: number; speechStartMs: number | null; simulated: boolean; cached: boolean; fetches: number; datasets: string[] }

export class EquityApp {
  readonly store = new HologramStore();
  readonly behavior = new Behavior();
  readonly data = new EquityData();
  readonly engine = new EquityEngine(this.data);
  readonly speech: SpeechEngine;
  readonly mic: MicListener;
  private readonly prefs = loadPrefs();
  private stage: Stage | null = null;
  private turn: Turn = 'idle';
  private running: AbortController | null = null;
  private userText = '';
  private sayText = '';
  private interim = '';
  private answer: QAAnswer | null = null;
  private metric: { t0: number; firstFeedbackMs: number; paintMs?: number; answerMs: number; newFetches: number; question: string; done?: boolean } | null = null;
  readonly metricsLog: Metric[] = [];
  private frame = 0; private last = 0; private disposed = false;
  private gaze: { x: number; y: number } | null = null; private gazeAt = 0;
  private smooth: MouthShape = { ...REST_MOUTH };
  private safeTo = 0; private safeNow = -1;
  private readonly undo: (() => void)[] = [];
  private readonly sync: (() => void)[] = [];
  private answerToken = 0;

  // ── 화면 요소
  private readonly canvas = h('canvas', { tabindex: '0', role: 'img', 'aria-label': '홀로그램 AI 루미의 얼굴. 기업분석 질문에 답합니다.' });
  private readonly view = h('div', { class: 'view' }, this.canvas);
  private readonly statusText = h('span', { role: 'status', 'aria-live': 'polite' }, '대기 중');
  private readonly badge = h('div', { class: 'badge', 'data-state': 'idle' }, h('i', { 'aria-hidden': 'true' }), this.statusText);
  private readonly you = h('p', { class: 'you' });
  private readonly say = h('p', { class: 'say' });
  private readonly captionBox = h('div', { class: 'eq-caption', 'aria-live': 'off' }, this.you, this.say);
  private readonly note = h('div', { class: 'eq-note', role: 'alert', hidden: true });
  private readonly answerCard = h('section', { class: 'answer', 'aria-label': '답변', hidden: true });
  private readonly chipsRow = h('div', { class: 'eq-chips', 'aria-label': '예시 질문' });
  private readonly input = h('input', { type: 'text', maxlength: '300', placeholder: '기업명·티커로 물어보세요 (예: 삼성전자 3분기 실적은?)', 'aria-label': '질문 입력', autocomplete: 'off', enterkeyhint: 'send' });
  private readonly micBtn = button('🎤 말로 질문', () => this.toggleMic());
  private readonly form = h('form', { class: 'eq-ask', submit: (e) => { e.preventDefault(); void this.ask(this.input.value); } }, this.input, this.micBtn, h('button', { type: 'submit', class: 'send' }, '보내기'));
  private readonly stopBtn = button('말 멈춤', () => this.stopAll());
  private readonly capBtn = button('자막', () => { this.prefs.captions = !this.prefs.captions; this.save(); this.paintCaption(); });
  private readonly setBtn = button('설정', () => this.togglePanel());
  private readonly fullBtn = button('전체 화면', () => void this.fullscreen());
  private readonly controls = h('div', { class: 'eq-controls' }, this.stopBtn, this.capBtn, this.setBtn, this.fullBtn);
  private readonly dock = h('footer', { class: 'eq-dock' }, this.note, this.answerCard, this.captionBox, this.chipsRow, this.form, this.controls);
  private readonly panel = h('aside', { class: 'panel', hidden: true, 'aria-label': '설정' });
  private readonly dead = h('div', { class: 'dead', hidden: true, role: 'alert' });
  private readonly diag = h('pre', { class: 'diag', hidden: true, 'aria-label': '개발자 진단' });
  private readonly modelLine = h('p', { class: 'hint' }, '3D 모델을 불러오는 중이에요.');
  private readonly dataLine = h('p', { class: 'hint' }, '데이터 인덱스를 준비하는 중이에요.');
  private rateLabel?: (v: number) => string;
  private voiceSelect!: ReturnType<typeof select>;
  private readonly mq = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private readonly root: HTMLElement) {
    this.speech = new SpeechEngine({
      onSpeaking: (on) => { if (on) this.setTurn('speaking'); else if (this.turn === 'speaking') { this.sayText = this.answer?.say ?? this.sayText; this.setTurn('idle'); } },
      onSentence: (display) => { this.sayText = display; this.paintCaption(); },
      onFirstStart: () => this.onSpeechStart(),
    });
    this.speech.rate = this.prefs.rate; this.speech.lipOffsetMs = this.prefs.lipOffsetMs; this.speech.voiceOn = this.prefs.voiceOn;
    if (this.prefs.voiceURI) this.speech.setVoice(this.prefs.voiceURI);
    this.mic = new MicListener(
      (text) => { this.interim = ''; void this.ask(text); },
      (t) => { this.interim = t; this.input.value = t; this.paintCaption(); },
      (err) => {
        this.micBtn.setAttribute('aria-pressed', 'false');
        if (this.turn === 'listening') this.setTurn('idle');
        this.interim = ''; this.paintCaption();
        if (err && !['aborted', 'no-speech'].includes(err)) this.toast(err === 'not-allowed' || err === 'service-not-allowed' ? '마이크 권한이 막혀 있어요. 아래 입력칸에 글로 물어봐 주세요.' : '말을 알아듣지 못했어요. 다시 눌러 말하거나 글로 물어봐 주세요.');
      },
    );

    root.append(
      this.view,
      h('header', { class: 'eq-header' },
        h('a', { class: 'back', href: '../', 'aria-label': '기업분석 리포트로 돌아가기' }, '← 기업분석 리포트'),
        h('b', { class: 'brand' }, 'LUMI', h('small', {}, '기업분석 Q&A')),
        this.badge,
      ),
      this.dock, this.panel, this.diag, this.dead,
    );
    if (!recognitionSupported()) { this.micBtn.disabled = true; this.micBtn.title = '이 브라우저는 음성 인식을 지원하지 않아요'; }
    for (const ex of EXAMPLES) this.chipsRow.append(button(ex, () => void this.ask(ex)));
    this.buildPanel(); this.bind();
    this.root.dataset['model'] = 'none';
    this.store.subscribe((s, patch) => { this.stage?.look.setColor(s.color); this.stage?.setBrightness(s.brightness); if (patch.gesture) this.behavior.gesture(patch.gesture); this.sync.forEach((f) => f()); });
    this.bootStage(); this.applyPrefs();
    void this.engine.preload().then(() => {
      this.dataLine.textContent = `전 종목 색인 준비 완료 · 국내 ${this.data.index?.meta.counts?.kr ?? '—'} · 해외/ADR ${this.data.index?.meta.counts?.us ?? '—'} · 기준 ${this.data.index?.meta.asOf ?? '—'}`;
      this.data.warmBackground();
    }).catch(() => { this.dataLine.textContent = '데이터 인덱스를 불러오지 못했어요. 새로 고쳐 주세요.'; });
    this.last = performance.now();
    this.loop(this.last);
    (window as unknown as { lumi?: EquityApp }).lumi = this;
  }

  // ── 3D 장면 (LUMI 원본 Stage·아바타·빛 조각 홀로그램)
  private bootStage(): void {
    try {
      this.stage = new Stage(this.canvas, this.view, () => this.showDead('화면 그리기가 멈췄어요. 지금은 글과 음성만 쓸 수 있어요.'), () => { this.dead.hidden = true; });
      if (new URLSearchParams(location.search).has('nowebgl')) throw new Error('test');
      this.dead.hidden = true; this.stage.setStyle(this.prefs.style); this.stage.setQuality(this.prefs.quality); this.motion();
      const s = this.store.get(); this.stage.look.setColor(s.color); this.stage.setBrightness(s.brightness);
      void this.loadModel(MODEL_URL);
    } catch { this.stage?.dispose(); this.stage = null; this.root.dataset['model'] = 'none'; this.showDead('이 기기에서는 3D 화면을 그릴 수 없어요. 글과 음성만 쓸 수 있어요.'); }
  }
  private showDead(text: string): void {
    this.dead.replaceChildren(h('p', {}, text), button('화면 다시 켜기', () => { if (this.stage?.lost) this.stage.renderer.forceContextRestore(); else this.bootStage(); }, 'primary'));
    this.dead.hidden = false;
  }
  async loadModel(src: string | File): Promise<void> {
    const st = this.stage; if (!st) return; let a;
    try { a = await loadGlbAvatar(src, st.look.uniforms); } catch (e) {
      const why = (e as Error).message;
      a = new FallbackAvatar(st.look.uniforms, why);
    }
    if (this.disposed || st !== this.stage) { a.dispose(); return; }
    st.setAvatar(a); const r = a.report();
    this.modelLine.textContent = a.kind === 'glb' ? `완성 모델 사용 중: ${r.label}` : `기본 모델 사용 중 (완성 모델과 모습이 달라요).`;
    this.root.dataset['model'] = a.kind;
  }

  // ── 상태
  private setTurn(t: Turn): void {
    this.turn = t;
    this.root.dataset['turn'] = t;
    const label = t === 'thinking' ? '자료 찾는 중' : t === 'speaking' ? (this.speech.simulated ? '말하는 중 · 자막 모드' : '말하는 중') : t === 'listening' ? '듣는 중' : '대기 중';
    if (this.statusText.textContent !== label) this.statusText.textContent = label;
    this.badge.dataset['state'] = t === 'idle' ? 'waiting' : t;
    this.stopBtn.disabled = !(t === 'thinking' || t === 'speaking');
    this.apply();
  }
  private apply(): void {
    this.capBtn.setAttribute('aria-pressed', String(this.prefs.captions));
    this.micBtn.setAttribute('aria-pressed', String(this.turn === 'listening'));
    this.micBtn.textContent = this.turn === 'listening' ? '듣는 중…' : '🎤 말로 질문';
    this.input.placeholder = this.turn === 'listening' ? '말씀해 주세요…' : '기업명·티커로 물어보세요 (예: 삼성전자 3분기 실적은?)';
    this.root.style.setProperty('--cap', String(this.prefs.captionSize));
    this.paintCaption(); this.layout();
  }
  private paintCaption(): void {
    const on = this.prefs.captions;
    this.you.textContent = on && this.userText ? this.userText : '';
    const sayTxt = this.turn === 'thinking' ? '자료를 찾고 있어요…' : this.turn === 'listening' ? (this.interim ? `듣는 중: ${this.interim}` : '듣고 있어요…') : this.sayText;
    this.say.textContent = on ? sayTxt : '';
    this.say.classList.toggle('thinking', this.turn === 'thinking');
    this.captionBox.hidden = !this.you.textContent && !this.say.textContent;
  }
  private save(): void {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(this.prefs)); } catch { /* noop */ }
    this.speech.rate = this.prefs.rate; this.speech.lipOffsetMs = this.prefs.lipOffsetMs; this.speech.voiceOn = this.prefs.voiceOn;
    this.applyPrefs(); this.apply();
  }
  private applyPrefs(): void {
    this.stage?.setStyle(this.prefs.style);
    this.stage?.setQuality(this.prefs.quality);
    this.motion();
    this.sync.forEach((f) => f());
  }
  private motion(): void {
    const r = this.prefs.motion === 'reduce' || (this.prefs.motion === 'system' && this.mq.matches);
    this.stage?.setReducedMotion(r);
  }
  private toast(text: string): void {
    this.note.replaceChildren(h('span', {}, text), button('닫기', () => { this.note.hidden = true; }, 'ghost', '알림 닫기'));
    this.note.hidden = false;
  }

  // ── 질문 → 답변
  async ask(raw: string): Promise<void> {
    const text = raw.trim(); if (!text) return;
    this.running?.abort(); const ac = new AbortController(); this.running = ac;
    this.speech.stop(); this.mic.stop(); this.note.hidden = true;
    this.behavior.gesture('nod'); // 질문을 받았다는 짧은 고개 끄덕임
    const t0 = performance.now();
    this.userText = text; this.sayText = ''; this.input.value = '';
    this.setTurn('thinking'); // 즉시 '자료 찾는 중' 마이크로 표정(눈·눈썹) + 자막 갱신
    const firstFeedbackMs = performance.now() - t0; // 동기 DOM 갱신까지 걸린 시간 (대개 10ms 이내)
    this.metric = { t0, firstFeedbackMs, answerMs: 0, newFetches: 0, question: text };
    // 첫 화면 페인트까지의 시간은 기다리지 않고 따로 잰다 (느린 기기에서도 데이터 조회를 막지 않도록)
    requestAnimationFrame(() => { if (this.metric && this.metric.t0 === t0) this.metric.paintMs = performance.now() - t0; });
    const fetchBefore = timings.length;
    try {
      const ans = await this.engine.answer(text);
      if (ac.signal.aborted || this.running !== ac) return;
      const answerMs = performance.now() - t0;
      this.metric.answerMs = answerMs;
      this.metric.newFetches = timings.slice(fetchBefore).filter((t) => t.ok).length;
      // 선택형 OpenAI 대화형 모드 (키를 넣은 경우에만)
      let speakText = ans.say;
      const key = this.openaiKey;
      if (this.prefs.openaiOn && key) {
        try {
          const ai = await converseOpenAI(text, ans, { key, model: this.prefs.openaiModel }, ac.signal);
          if (ai && !ac.signal.aborted) { speakText = ai; ans.blocks.unshift({ type: 'text', text: `OpenAI 대화형: ${ai}` }); }
        } catch (e) {
          if (!ac.signal.aborted) this.toast(`OpenAI 대화형 응답을 받지 못해 내장 실데이터 답변으로 답했어요. (${(e as Error).message.slice(0, 50)})`);
        }
      }
      if (ac.signal.aborted || this.running !== ac) return;
      this.answer = ans; this.answerToken++;
      this.renderAnswer(ans, this.metric);
      this.sayText = ans.say;
      if (this.prefs.voiceOn) { this.speech.speak(speakText); this.setTurn('speaking'); }
      else { this.setTurn('idle'); this.finishMetric(); }
      this.paintCaption();
    } catch (e) {
      if (ac.signal.aborted) return;
      console.warn('[LUMI] answer failed', e);
      this.setTurn('idle'); this.sayText = ''; this.paintCaption();
      this.toast('답을 만들다가 문제가 생겼어요. 다시 물어봐 주세요.');
    }
  }
  private onSpeechStart(): void {
    if (!this.metric) return;
    this.finishMetric();
    if (this.turn === 'speaking') this.setTurn('speaking'); // '자막 모드' 라벨 갱신
  }
  private finishMetric(): void {
    const m = this.metric; if (!m || m.done) return;
    m.done = true; // 문장마다 onFirstStart가 다시 불려도 질문당 한 번만 기록
    const rec: Metric = {
      question: m.question, firstFeedbackMs: Math.round(m.firstFeedbackMs), paintMs: m.paintMs != null ? Math.round(m.paintMs) : undefined, answerMs: Math.round(m.answerMs),
      speechStartMs: this.speech.speaking ? Math.round(this.speechStartOffset()) : null,
      simulated: this.speech.simulated, cached: m.newFetches === 0, fetches: m.newFetches, datasets: this.answer?.datasets ?? [],
    };
    this.metricsLog.push(rec);
    (window as unknown as { __lumiMetrics?: Metric[] }).__lumiMetrics = this.metricsLog;
    console.info('[LUMI latency]', JSON.stringify(rec));
    const foot = this.answerCard.querySelector('.lat');
    if (foot) foot.textContent = `응답 ${(rec.answerMs / 1000).toFixed(2)}초 · 첫 반응 ${Math.round(rec.firstFeedbackMs)}ms${rec.speechStartMs != null ? ` · 말하기 시작 ${(rec.speechStartMs / 1000).toFixed(2)}초` : ''}`;
  }
  private speechStartOffset(): number { const m = this.metric; return m ? performance.now() - m.t0 : 0; }
  private stopAll(): void {
    this.running?.abort(); this.running = null;
    this.speech.stop(); this.mic.stop();
    if (this.turn === 'thinking' || this.turn === 'speaking' || this.turn === 'listening') {
      if (this.turn === 'thinking') { this.sayText = '질문을 멈췄어요.'; this.paintCaption(); }
      this.setTurn('idle');
    }
  }
  private toggleMic(): void {
    if (this.turn === 'listening') { this.mic.stop(); return; }
    this.speech.stop();
    if (!this.mic.start()) { this.toast('이 브라우저는 음성 인식을 지원하지 않아요. 글로 질문해 주세요.'); return; }
    this.interim = ''; this.userText = '말로 질문'; this.sayText = ''; this.setTurn('listening');
  }

  // ── 답변 카드
  private renderAnswer(ans: QAAnswer, m: { firstFeedbackMs: number; paintMs?: number; answerMs: number; newFetches: number }): void {
    const card = this.answerCard;
    const body = h('div', { class: 'ans-body' });
    for (const b of ans.blocks) body.append(...this.renderBlock(b));
    const lat = h('span', { class: 'lat' }, `응답 ${(m.answerMs / 1000).toFixed(2)}초 · 첫 반응 ${Math.round(m.firstFeedbackMs)}ms`);
    const foot = h('div', { class: 'ans-foot' }, lat, h('span', {}, `데이터 기준 ${ans.asOf ?? this.data.index?.meta.asOf ?? '—'} · 조회 ${m.newFetches ? '실시간 ' + m.newFetches + '건' : '캐시'}`));
    const collapse = button('접기', () => { const c = card.classList.toggle('collapsed'); collapse.textContent = c ? '펼치기' : '접기'; this.layout(); });
    collapse.className = 'collapse';
    const head = h('div', { class: 'ans-head' },
      h('div', {}, h('h2', {}, ans.title), ans.subtitle ? h('p', { class: 'sub' }, ans.subtitle) : ''),
      collapse,
    );
    const children: HTMLElement[] = [head, body, foot];
    if (ans.sources.length) {
      const src = h('div', { class: 'ans-sources' }, h('span', { class: 'lbl' }, '출처'));
      for (const s of ans.sources) src.append(h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, `${s.label || '원본'} ↗`));
      children.push(src);
    }
    if (ans.chips.length) {
      const ch = h('div', { class: 'ans-chips' }, h('span', { class: 'lbl' }, '이어서'));
      for (const c of ans.chips) ch.append(button(c, () => void this.ask(c)));
      children.push(ch);
    }
    card.classList.remove('collapsed');
    card.replaceChildren(...children);
    card.hidden = false;
    card.scrollTop = 0;
    this.layout();
  }
  private renderBlock(b: Block): HTMLElement[] {
    if (b.type === 'heading') return [h('h3', { class: 'blk-h' }, b.text)];
    if (b.type === 'text') return [h('p', { class: 'blk-p' }, b.text)];
    if (b.type === 'chips') {
      const row = h('div', { class: 'ans-chips' });
      if (b.label) row.append(h('span', { class: 'lbl' }, b.label));
      for (const c of b.items) row.append(button(c, () => void this.ask(c)));
      return [row];
    }
    if (b.type === 'missing') return [h('p', { class: 'blk-missing' }, b.text)];
    if (b.type === 'metrics') {
      const grid = h('div', { class: 'metrics' });
      for (const it of b.items) grid.append(this.metricEl(it));
      return [grid];
    }
    if (b.type === 'table') {
      const table = h('table', { class: 'eq-tbl' });
      const thead = h('thead'); const hr = h('tr');
      for (const c of b.cols) hr.append(h('th', {}, c));
      thead.append(hr); table.append(thead);
      const tbody = h('tbody');
      for (const row of b.rows) {
        const tr = h('tr');
        for (let i = 0; i < b.cols.length; i++) tr.append(h('td', {}, row[i] ?? '—'));
        tbody.append(tr);
      }
      table.append(tbody);
      const wrap = h('div', {}, h('div', { class: 'tbl-wrap' }, table));
      if (b.note) wrap.append(h('p', { class: 'tbl-note' }, b.note));
      return [wrap];
    }
    // list
    const box = h('div', { class: 'blk-list' });
    if (b.title) box.append(h('h4', {}, b.title));
    const ul = h('ul');
    for (const it of b.items) {
      const li = h('li');
      const titleKids: (Node | string)[] = [];
      if (it.tag) titleKids.push(h('span', { class: 'li-tag' }, it.tag));
      titleKids.push(it.title);
      if (it.url) li.append(h('a', { class: 'li-title', href: it.url, target: '_blank', rel: 'noopener noreferrer' }, ...titleKids));
      else li.append(h('span', { class: 'li-title' }, ...titleKids));
      if (it.meta) li.append(h('span', { class: 'li-meta' }, it.meta));
      if (it.text) li.append(h('span', { class: 'li-text' }, it.text));
      ul.append(li);
    }
    box.append(ul);
    return [box];
  }
  private metricEl(it: MetricItem): HTMLElement {
    const cls = `metric${it.tone ? ' tone-' + it.tone : ''}`;
    const kids: (Node | string)[] = [h('span', { class: 'ml' }, it.label), h('span', { class: 'mv' }, it.value)];
    if (it.sub) kids.push(h('span', { class: 'ms' }, it.sub));
    return h('div', { class: cls }, ...kids);
  }

  // ── 설정 패널
  private togglePanel(show = this.panel.hidden): void {
    this.panel.hidden = !show; this.setBtn.setAttribute('aria-expanded', String(show));
    if (show) { this.refreshVoices(); this.panel.querySelector<HTMLElement>('button')?.focus(); } else this.setBtn.focus();
  }
  private refreshVoices(): void {
    const voices = this.speech.refreshVoices();
    const opts: [string, string][] = [['', '기기 기본 한국어'], ...voices.map((v): [string, string] => [v.uri, `${v.name}${v.local ? ' (기기)' : ''}`])];
    this.voiceSelect.fill(opts, this.prefs.voiceURI && voices.some((v) => v.uri === this.prefs.voiceURI) ? this.prefs.voiceURI : (voices[0]?.uri ?? ''));
  }
  private get openaiKey(): string { try { return localStorage.getItem(KEY_KEY) ?? ''; } catch { return ''; } }
  private set openaiKey(v: string) { try { if (v) localStorage.setItem(KEY_KEY, v); else localStorage.removeItem(KEY_KEY); } catch { /* noop */ } }

  private buildPanel(): void {
    const p = this.prefs, st = this.store.get();
    const sec = (t: string, ...n: Node[]): HTMLElement => h('section', {}, h('h2', {}, t), ...n);
    const colors = COLORS.map((c) => { const b = button(COLOR_NAME[c], () => this.store.apply({ color: c }), `swatch ${c}`); this.sync.push(() => b.setAttribute('aria-pressed', String(this.store.get().color === c))); return b; });
    const bright = range('밝기', LIMITS.brightness[0], LIMITS.brightness[1], 0.05, st.brightness, (v) => `${Math.round(v * 100)}%`, (v) => this.store.apply({ brightness: v }));
    const yaw = range('얼굴 방향', LIMITS.yaw[0], LIMITS.yaw[1], 1, st.yaw, (v) => (v === 0 ? '정면' : `${v > 0 ? '오른쪽' : '왼쪽'} ${Math.abs(v)}°`), (v) => this.store.apply({ yaw: v }));
    this.sync.push(() => { const s = this.store.get(); bright.set(s.brightness); yaw.set(s.yaw); });
    this.voiceSelect = select('한국어 목소리', [['', '기기 기본 한국어']], '', (v) => { p.voiceURI = v; this.speech.setVoice(v); this.save(); });
    const rate = range('말하기 속도', 0.8, 1.3, 0.05, p.rate, (v) => `${v.toFixed(2)}x`, (v) => { p.rate = v; this.speech.rate = v; });
    const lip = range('입 모양 시간 보정', -150, 300, 10, p.lipOffsetMs, (v) => `${v}ms`, (v) => { p.lipOffsetMs = v; this.speech.lipOffsetMs = v; });
    this.rateLabel = (v) => `${v.toFixed(2)}x`; void this.rateLabel;
    const styleSel = select('홀로그램', [['data', '빛 조각 (기본)'], ['portrait', '진주빛 인물']], p.style, (v) => { p.style = v as EqPrefs['style']; this.stage?.setStyle(p.style); this.save(); });
    const qualitySel = select('화질', [['auto', '자동'], ['high', '고화질'], ['balanced', '균형'], ['low', '절전']], p.quality, (v) => { p.quality = v as QualityMode; this.stage?.setQuality(p.quality); this.save(); });
    const motionSel = select('움직임', [['system', '기기 설정 따름'], ['reduce', '줄이기'], ['full', '모두 보기']], p.motion, (v) => { p.motion = v as EqPrefs['motion']; this.motion(); this.save(); });
    const capSize = range('자막 크기', 0.8, 1.8, 0.1, p.captionSize, (v) => `${Math.round(v * 100)}%`, (v) => { p.captionSize = v; this.save(); });
    const keyInput = h('input', { type: 'password', placeholder: 'sk-… OpenAI API 키', 'aria-label': 'OpenAI API 키', autocomplete: 'off', spellcheck: 'false' });
    keyInput.value = this.openaiKey;
    const keyState = h('p', { class: 'hint' }, this.openaiKey ? '키가 이 브라우저에 저장돼 있어요.' : '키를 넣지 않으면 내장 실데이터 엔진이 답해요.');
    const saveKey = button('저장', () => { this.openaiKey = keyInput.value.trim(); keyState.textContent = this.openaiKey ? '키가 이 브라우저에만 저장됐어요.' : '키를 지웠어요.'; });
    const clearKey = button('삭제', () => { keyInput.value = ''; this.openaiKey = ''; keyState.textContent = '키를 지웠어요. 내장 엔진으로 답해요.'; });
    const modelInput = h('input', { type: 'text', placeholder: 'gpt-4o-mini', 'aria-label': 'OpenAI 모델', autocomplete: 'off', spellcheck: 'false' });
    modelInput.value = p.openaiModel;
    modelInput.addEventListener('change', () => { p.openaiModel = modelInput.value.trim() || 'gpt-4o-mini'; this.save(); });

    this.panel.append(
      h('div', { class: 'top' }, h('b', {}, '설정'), button('닫기', () => this.togglePanel(false), 'ghost')),
      sec('모습',
        styleSel.row,
        h('div', { class: 'swatches', role: 'group', 'aria-label': '색' }, ...colors),
        bright.row, yaw.row,
        h('div', { class: 'btns' },
          ...([['smile', '미소'], ['nod', '끄덕임'], ['neutral', '표정 풀기']] as [Gesture, string][]).map(([g, t]) => button(t, () => this.store.apply({ gesture: g }))),
          button('처음 모습', () => this.store.apply({ color: 'ice', brightness: 1, yaw: 0, gesture: 'neutral' })),
        ),
      ),
      sec('대화',
        toggle('목소리로 답하기 (브라우저 한국어 음성)', p.voiceOn, (v) => { p.voiceOn = v; if (!v) this.speech.stop(); this.save(); }),
        this.voiceSelect.row,
        rate.row, lip.row,
        h('p', { class: 'hint' }, '음성은 기기 브라우저의 한국어 음성(Web Speech)을 씁니다. 음성이 없는 기기에서는 자막과 입 모양으로 답해요. 입이 소리보다 먼저 움직이면 보정 값을 올려 주세요.'),
      ),
      sec('보기', capSize.row, qualitySel.row, motionSel.row),
      sec('OpenAI 대화형 모드 (선택)',
        toggle('OpenAI로 더 자연스럽게 말하기', p.openaiOn, (v) => { p.openaiOn = v; this.save(); }),
        h('div', { class: 'keyrow' }, keyInput, saveKey, clearKey),
        h('div', { class: 'keyrow' }, modelInput),
        keyState,
        h('p', { class: 'hint' }, '키는 이 브라우저(localStorage)에만 저장되고 OpenAI로만 전송돼요. 숫자·공시는 내장 엔진이 실데이터에서 먼저 찾아 근거로 넘기며, 키가 없거나 한도가 모자라면 내장 답변으로 답해요.'),
      ),
      sec('도구·데이터', this.modelLine, this.dataLine,
        h('div', { class: 'btns' },
          button('개발자 진단', () => { this.diag.hidden = !this.diag.hidden; }),
          button('답변 지우기', () => { this.answerCard.hidden = true; this.sayText = ''; this.userText = ''; this.answer = null; this.paintCaption(); this.layout(); }),
        ),
        h('p', { class: 'hint' }, '연결된 데이터: companies-kr · us-universe · us-fundamentals · company-extras(KR/US) · companies-products(KR/US) · quarters/kr·us · dart(kr-docs·kr-fin·kr-filings) · intel/kr·us · research/kr·us · sectors/kr·us · enrichment/kr·us · sectors/index · company-seed'),
        h('p', { class: 'hint' }, '얼굴 ICT-FaceKit(MIT) · Supertonic/루미 아바타 모델 · 모든 숫자는 수집 시점의 공개 공시·보도 데이터이며 확인되지 않은 값은 "확인된 데이터 없음"으로 표시합니다.'),
      ),
    );
  }

  // ── 입력·단축키
  private bind(): void {
    const on = (t: EventTarget, n: string, f: (e: Event) => void, o?: AddEventListenerOptions): void => { t.addEventListener(n, f, o); this.undo.push(() => t.removeEventListener(n, f, o)); };
    on(this.view, 'pointermove', (e) => { const p = e as PointerEvent, r = this.view.getBoundingClientRect(); this.gaze = { x: ((p.clientX - r.left) / r.width) * 2 - 1, y: 1 - ((p.clientY - r.top) / r.height) * 2 + 0.1 }; this.gazeAt = performance.now(); });
    on(this.view, 'pointerleave', () => { this.gazeAt = Math.min(this.gazeAt, performance.now() - 1900); });
    on(window, 'keydown', (e) => {
      const k = e as KeyboardEvent, t = k.target as HTMLElement, typing = /^(INPUT|TEXTAREA|SELECT)$/.test(t?.tagName ?? '');
      if (k.key === 'Escape') {
        if (this.turn === 'speaking' || this.turn === 'thinking' || this.turn === 'listening') this.stopAll();
        else if (!this.panel.hidden) this.togglePanel(false);
        return;
      }
      if (typing || k.ctrlKey || k.metaKey || k.altKey || k.isComposing) return;
      if (t === this.canvas || t === document.body) {
        const s = this.store.get(), clampTo = (v: number, [a, b]: readonly [number, number]): number => Math.round(Math.min(b, Math.max(a, v)) * 100) / 100;
        if (k.key === 'ArrowRight' || k.key === 'ArrowLeft') this.store.apply({ yaw: clampTo(s.yaw + (k.key === 'ArrowRight' ? 5 : -5), LIMITS.yaw) });
        else if (k.key === 'ArrowUp' || k.key === 'ArrowDown') this.store.apply({ brightness: clampTo(s.brightness + (k.key === 'ArrowUp' ? 0.1 : -0.1), LIMITS.brightness) });
        else if (k.key === 'Home') this.store.apply({ yaw: 0 });
        else if (k.key === 'c' || k.key === 'ㅊ') this.store.apply({ color: COLORS[(COLORS.indexOf(s.color) + 1) % COLORS.length]! });
        else return;
        k.preventDefault();
      }
    });
    const ro = new ResizeObserver(() => this.layout()); ro.observe(this.dock); ro.observe(this.view); this.undo.push(() => ro.disconnect());
    on(this.mq, 'change', () => this.motion());
  }
  private layout(): void {
    const v = this.view.getBoundingClientRect(); if (!v.height) return;
    const d = this.dock.getBoundingClientRect();
    this.safeTo = Math.min(v.height * 0.5, Math.round(Math.max(0, v.bottom - d.top) + 4));
    if (this.safeNow < 0) this.safeNow = this.safeTo;
  }
  private easeSafe(dt: number): void {
    if (this.safeNow < 0) return;
    const d = this.safeTo - this.safeNow;
    const reduced = this.prefs.motion === 'reduce' || (this.prefs.motion === 'system' && this.mq.matches);
    this.safeNow = Math.abs(d) < 0.6 || reduced ? this.safeTo : this.safeNow + d * (1 - Math.exp(-dt / 0.16));
    this.stage?.setSafeArea({ top: 48, bottom: Math.round(this.safeNow) });
  }
  private async fullscreen(): Promise<void> {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
    catch { this.toast('이 브라우저에서는 전체 화면을 열 수 없어요.'); }
  }

  // ── 프레임 루프: 한글 자모 입모양 + 호흡·깜빡임·시선
  private readonly loop = (_stamp: number): void => {
    if (this.disposed) return; this.frame = requestAnimationFrame(this.loop);
    // rAF 시각은 프레임이 밀리면 실제 시각보다 늦게 찍히므로, 입모양·음성 시계와 같은 performance.now()를 쓴다
    const now = performance.now();
    const dt = Math.min(0.25, Math.max(0.0005, (now - this.last) / 1000)); this.last = now;
    const phase: Phase = this.turn === 'speaking' ? 'speaking' : this.turn === 'thinking' ? 'thinking' : this.turn === 'listening' ? 'listening' : 'idle';
    const target = this.turn === 'speaking' ? this.speech.mouth(now) : REST_MOUTH;
    // 빠른 공격(자음 닫힘·모음 시작) · 부드러운 이완
    const sm = this.smooth;
    const follow = (cur: number, tgt: number, fast: number, slow: number): number => {
      const diff = tgt - cur;
      const tau = Math.abs(diff) < 0.002 ? 0.08 : (tgt > cur ? fast : slow);
      return cur + diff * (1 - Math.exp(-dt / tau));
    };
    const closeTarget = target.close;
    const fast = closeTarget > 0.5 ? 0.016 : 0.026; // 입술 닫힘은 특히 빠르게
    sm.jaw = follow(sm.jaw, target.jaw, fast, 0.055); sm.round = follow(sm.round, target.round, 0.03, 0.06);
    sm.wide = follow(sm.wide, target.wide, 0.03, 0.06); sm.close = follow(sm.close, target.close, 0.014, 0.04);
    sm.funnel = follow(sm.funnel, target.funnel, 0.03, 0.06); sm.press = follow(sm.press, target.press, 0.022, 0.055);
    if (sm.jaw < 0.0015) sm.jaw = 0;
    const mouth: MouthShape = { jaw: Math.min(0.55, sm.jaw), round: sm.round, wide: sm.wide, close: sm.close, funnel: sm.funnel, press: sm.press };
    const energy = this.turn === 'speaking' ? Math.min(1, mouth.jaw * 1.7 + mouth.close * 0.45) : 0;
    if (this.gaze && now - this.gazeAt > 2400) this.gaze = null;
    const reduced = this.prefs.motion === 'reduce' || (this.prefs.motion === 'system' && this.mq.matches);
    const pose = this.behavior.update(dt, { phase, gaze: this.gaze, yaw: this.store.get().yaw, mouth, energy: energy * 0.7, reducedMotion: reduced });
    this.easeSafe(dt);
    this.stage?.render(dt, pose, { listen: this.turn === 'listening' ? 1 : 0, speak: energy, talk: this.turn === 'speaking' ? 1 : 0 });
    if (!this.diag.hidden && Math.floor(now / 400) !== Math.floor((now - dt * 1000) / 400)) this.diag.textContent = this.diagText();
  };
  diagText(): string {
    const i = this.stage?.info();
    return [i ? `화면 ${i.css.join('×')} / 버퍼 ${i.buffer.join('×')} / ${i.fps.toFixed(0)}fps` : '3D 꺼짐', `모델 ${this.root.dataset['model'] ?? '—'} · 상태 ${this.turn}`, `입 jaw ${this.smooth.jaw.toFixed(2)} close ${this.smooth.close.toFixed(2)} round ${this.smooth.round.toFixed(2)}`, `음성 ${this.speech.speaking ? (this.speech.simulated ? '자막 타이머' : '브라우저 음성') : '쉼'} · 목소리 ${this.speech.chosenName || '기본'}`, ...this.metricsLog.slice(-2).map((m) => `${m.question.slice(0, 18)} → 응답 ${m.answerMs}ms · 말하기 ${m.speechStartMs ?? '—'}ms`), `불러온 파일 ${timings.filter((t) => t.ok).length}건 · 사전준비 ${this.data.index ? '완료' : '중'}`].join('\n');
  }
  metrics() { return { ...this.stage?.info(), turn: this.turn, metrics: this.metricsLog, jaw: this.smooth.jaw, close: this.smooth.close, round: this.smooth.round, wide: this.smooth.wide, speechSimulated: this.speech.simulated }; }
  dispose(): void {
    if (this.disposed) return; this.disposed = true; cancelAnimationFrame(this.frame);
    this.running?.abort(); this.speech.stop(); this.undo.forEach((f) => f()); this.stage?.dispose(); this.root.replaceChildren();
  }
}
