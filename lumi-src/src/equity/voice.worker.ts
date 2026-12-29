/**
 * LUMI 기업분석 Q&A의 자연스러운 한국어 목소리(Supertonic 3, 44.1kHz)를 브라우저 안에서 만든다.
 * 계산 순서는 원본 루미의 src/web/voice.worker.ts와 같고, 모델 파일은 lumi/voice/에서 이진 조각으로 받는다.
 * 발음이 끝나면 소리(PCM)와 발음 시각표(정렬), 10ms 소리 크기를 함께 돌려줘 입 모양이 실제 소리와 0ms로 맞는다.
 */
import * as ort from 'onnxruntime-web/wasm';
import { pronounce, toSpoken } from '../../server/local/korean.mjs';
import { trim } from '../../server/local/trim.mjs';
import { align, unpackNet } from '../web/align.mjs';
import NET from '../web/align-net.json';
import { parseStyles, RATE, Supertonic } from '../web/supertonic.mjs';
import { loudness, type PhoneCue } from '../voice/phones';

type In =
  | { type: 'load'; base: string }
  | { type: 'speak'; id: number; text: string; voice: number; rate: number; more: boolean }
  | { type: 'stop'; before: number };

interface Part { path: string; size: number }
interface FileEntry { size: number; parts: Part[]; inside?: Record<string, [number, number]> }
interface Manifest { total: number; files: Record<string, FileEntry> }

const post = (m: object, t: Transferable[] = []): void => (self as unknown as Worker).postMessage(m, t);
const CACHE = 'lumi-voice-s3-v1', FILES = ['small', 'text', 'vector', 'vocoder'] as const;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let tts: any = null, net: any = null, stopBefore = 0, steps = 4, queue: Promise<void> = Promise.resolve(), loaded = false;

/** 조각 하나를 받는다. 한 번 받은 것은 이 브라우저 Cache API에 두고 다음 방문에는 바로 쓴다 */
async function fetchPart(cache: Cache | null, url: string, size: number, got: (n: number) => void): Promise<Uint8Array> {
  const key = `${url}?size=${size}`;
  const hit = await cache?.match(key).catch(() => undefined);
  if (hit) {
    const b = new Uint8Array(await hit.arrayBuffer());
    if (b.length === size) { got(size); return b; }
  }
  const r = await fetch(url);
  if (!r.ok || !r.body) throw new Error('network');
  const out = new Uint8Array(size), rd = r.body.getReader();
  let at = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    const n = Math.min(size - at, value.length);
    if (n > 0) { out.set(n === value.length ? value : value.subarray(0, n), at); at += n; got(n); }
  }
  if (at !== size) throw new Error('network');
  await cache?.put(key, new Response(out)).catch(() => undefined);
  return out;
}

async function load(base: string): Promise<void> {
  if (loaded || tts) return;
  const root = new URL('voice/', base).href;
  const r = await fetch(new URL('files.json', root), { cache: 'no-cache' });
  if (!r.ok) throw new Error('network');
  const m = (await r.json()) as Manifest, total = FILES.reduce((a, f) => a + m.files[f]!.size, 0);
  let got = 0; post({ type: 'progress', got, total });
  const cache = await caches.open(CACHE).catch(() => null), files: Record<string, Uint8Array> = {};
  for (const f of FILES) {
    const e = m.files[f]!, out = new Uint8Array(e.size); let at = 0;
    for (const p of e.parts) {
      out.set(await fetchPart(cache, new URL(p.path, base).href, p.size, (n) => { got += n; post({ type: 'progress', got, total }); }), at);
      at += p.size;
    }
    files[f] = out;
  }
  post({ type: 'stage', stage: 'init' });
  ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error';
  const open = (b: Uint8Array): Promise<ort.InferenceSession> => ort.InferenceSession.create(b as Uint8Array<ArrayBuffer>, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  const small = files['small']!, cut = (name: string): Uint8Array<ArrayBuffer> => { const [a, n] = m.files['small']!.inside![name]!; return small.slice(a, a + n); };
  const duration = await open(cut('duration')), text = await open(files['text']!);
  const vector = await open(files['vector']!), vocoder = await open(files['vocoder']!);
  tts = new Supertonic(ort, { duration, text, vector, vocoder }, new Int32Array(cut('table').buffer), parseStyles(cut('styles').buffer));
  net = unpackNet(NET);
  // 이 기기가 얼마나 빠른지 재서, 말이 끊기지 않을 만큼만 공들여 만든다
  await tts.speak('안녕.', { steps: 2 });
  const t = performance.now(), x = await tts.speak('안녕하세요, 만나서 반가워요.', { steps: 4 }), ratio = (performance.now() - t) / 1000 / ((x?.length ?? RATE) / RATE);
  steps = ratio < 0.4 ? 6 : ratio < 0.6 ? 5 : 4; /* 4보다 줄이면 말이 뭉개진다 */
  loaded = true;
  post({ type: 'ready', ratio, steps, voices: tts.styles.count, sampleRate: RATE });
}

async function speak(m: Extract<In, { type: 'speak' }>): Promise<void> {
  const t0 = performance.now(), { spoken, exact } = toSpoken(m.text);
  if (!/[가-힣A-Za-z]/.test(spoken) || !tts || !net) { post({ type: 'said', id: m.id, line: null }); return; }
  const line = /[.!?,]$/.test(spoken) ? spoken : `${spoken}${m.more ? ',' : '.'}`;
  const speed = Math.min(1.5, Math.max(0.55, 1.03 * (m.rate || 1)));
  const x = await tts.speak(line, { voice: m.voice, steps, speed, stopped: () => m.id < stopBefore });
  if (!x) { post({ type: 'said', id: m.id, line: null }); return; }
  const synthMs = performance.now() - t0, cues = exact ? align(net, x, pronounce(spoken)) : null;
  const [from, to] = trim(x, RATE), pcm = (x.slice(from, to) as Float32Array<ArrayBuffer>), cut = from / RATE, end = pcm.length / RATE;
  const loud = loudness(pcm, RATE) as Float32Array<ArrayBuffer>;
  const mapped = cues?.map(([s, e, p]: PhoneCue) => [Math.max(0, s - cut), Math.min(end, e - cut), p] as [number, number, string]).filter((c: [number, number, string]) => c[1] > c[0]) ?? null;
  let sum = 0, peak = 0;
  for (let i = 0; i < pcm.length; i++) { const v = pcm[i]!; sum += v * v; const a = v < 0 ? -v : v; if (a > peak) peak = a; }
  const rms = Math.sqrt(sum / Math.max(1, pcm.length));
  post({ type: 'said', id: m.id, line: { rate: RATE, pcm, cues: mapped, loud, synthMs, speechMs: end, rms, peak } }, [pcm.buffer, loud.buffer]);
}

self.onmessage = (e: MessageEvent<In>): void => {
  const m = e.data;
  if (m.type === 'stop') stopBefore = m.before;
  else if (m.type === 'load') load(m.base).catch((x: Error) => post({ type: 'failed', code: x.message === 'network' || x instanceof TypeError ? 'network' : 'engine', message: String(x?.message ?? x) }));
  else queue = queue.then(() => (m.id < stopBefore ? post({ type: 'said', id: m.id, line: null }) : speak(m))).catch(() => post({ type: 'said', id: m.id, line: null, failed: true }));
};
