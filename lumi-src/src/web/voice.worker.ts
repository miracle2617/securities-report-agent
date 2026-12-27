/** 목소리와 발음 맞춤만 맡는 일꾼. 화면이 끊기지 않게 따로 돈다. 말한 내용은 메모리에서만 다룬다. */
import * as ort from 'onnxruntime-web/wasm';
import { pronounce, tidy, toSpoken } from '../../server/local/korean.mjs';
import { align, unpackNet } from './align.mjs';
import NET from './align-net.json';
import { decodeLines, type Manifest } from './files';
import { parseStyles, RATE, Supertonic } from './supertonic.mjs';
import type { PhoneCue } from '../voice/phones';
import { trim } from '../../server/local/trim.mjs';

type In = { type: 'load'; base: string } | { type: 'speak'; id: number; text: string; voice: number; more: boolean } | { type: 'stop'; before: number };
const post = (m: object, t: Transferable[] = []): void => (self as unknown as Worker).postMessage(m, t), CACHE = 'lumi-voice-1', FILES = ['small', 'text', 'vector', 'vocoder'];
let tts: Supertonic | null = null, net: ReturnType<typeof unpackNet> | null = null, stopBefore = 0, steps = 4, queue: Promise<void> = Promise.resolve();

/** 조각 하나를 받는다. 한 번 받은 것은 이 브라우저에 두고 다음에는 바로 쓴다 */
async function part(cache: Cache | null, url: string, size: number, got: (n: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  const key = `${url}?size=${size}`, hit = await cache?.match(key).catch(() => undefined); if (hit) { const b = new Uint8Array(await hit.arrayBuffer()); if (b.length === size) { got(size); return b; } }
  const r = await fetch(url); if (!r.ok || !r.body) throw new Error('network'); const rd = r.body.pipeThrough(new TextDecoderStream()).getReader(), text: string[] = []; let seen = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; text.push(value); const n = Math.min(size - seen, value.length * 0.75); seen += n; got(n); }
  got(size - seen); const b = decodeLines(text.join(''), size); await cache?.put(key, new Response(b)).catch(() => undefined); return b;
}
async function load(base: string): Promise<void> {
  const r = await fetch(new URL('files.json', base)); if (!r.ok) throw new Error('network'); const m = (await r.json()) as Manifest, total = FILES.reduce((a, f) => a + m[f]!.size, 0); let got = 0;
  const cache = await caches.open(CACHE).catch(() => null), files: Record<string, Uint8Array<ArrayBuffer>> = {};
  for (const f of FILES) { const out = new Uint8Array(m[f]!.size); let at = 0; for (const p of m[f]!.parts) { out.set(await part(cache, new URL(p.path, base).href, p.size, (n) => { got += n; post({ type: 'progress', got, total }); }), at); at += p.size; } files[f] = out; }
  post({ type: 'loading' }); ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error';
  const open = (b: Uint8Array): Promise<ort.InferenceSession> => ort.InferenceSession.create(b, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }), small = files['small']!, cut = (name: string): Uint8Array<ArrayBuffer> => { const [a, n] = m['small']!.inside![name]!; return small.slice(a, a + n); };
  const duration = await open(cut('duration')), text = await open(files['text']!); delete files['text']; const vector = await open(files['vector']!); delete files['vector']; const vocoder = await open(files['vocoder']!); delete files['vocoder'];
  tts = new Supertonic(ort, { duration, text, vector, vocoder }, new Int32Array(cut('table').buffer), parseStyles(cut('styles').buffer)); net = unpackNet(NET);
  // 이 기기가 얼마나 빠른지 재서, 말이 끊기지 않을 만큼만 공들여 만든다
  await tts.speak('안녕.', { steps: 2 }); const t = performance.now(), x = await tts.speak('안녕하세요, 만나서 반가워요.', { steps: 4 }), ratio = (performance.now() - t) / 1000 / ((x?.length ?? RATE) / RATE); steps = ratio < 0.4 ? 6 : ratio < 0.6 ? 5 : 4; /* 4보다 줄이면 말이 뭉개진다 */ post({ type: 'ready', ratio, steps });
}
async function speak(m: Extract<In, { type: 'speak' }>): Promise<void> {
  const { spoken, exact } = toSpoken(m.text); if (!/[가-힣A-Za-z]/.test(spoken) || !tts || !net) { post({ type: 'said', id: m.id, line: null }); return; }
  const line = /[.!?,]$/.test(spoken) ? spoken : `${spoken}${m.more ? ',' : '.'}`, x = await tts.speak(line, { voice: m.voice, steps, stopped: () => m.id < stopBefore }); if (!x) { post({ type: 'said', id: m.id, line: null }); return; }
  const cues = exact ? align(net, x, pronounce(spoken)) : null, [from, to] = trim(x, RATE), pcm = x.slice(from, to), cut = from / RATE, end = pcm.length / RATE;
  post({ type: 'said', id: m.id, line: { type: 'say', text: tidy(m.text), more: m.more, rate: RATE, pcm, cues: cues?.map(([s, e, p]: PhoneCue) => [Math.max(0, s - cut), Math.min(end, e - cut), p] as const).filter((c: PhoneCue) => c[1] > c[0]) ?? null } }, [pcm.buffer]);
}
self.onmessage = (e: MessageEvent<In>): void => {
  const m = e.data; if (m.type === 'stop') stopBefore = m.before; else if (m.type === 'load') load(m.base).catch((x: Error) => post({ type: 'failed', code: x.message === 'network' || x instanceof TypeError ? 'local_network' : 'web_voice' }));
  else queue = queue.then(() => (m.id < stopBefore ? post({ type: 'said', id: m.id, line: null }) : speak(m))).catch(() => post({ type: 'said', id: m.id, failed: true }));
};
