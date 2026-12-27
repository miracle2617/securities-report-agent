/** 소리와 글을 맞춰 발음 하나하나의 시작·끝을 찾는 작은 도구. 가중치(align-net.json)는 scripts/train-align.py 가 만든다. */
import { readings, split } from '../../server/local/korean.mjs';

export const HOP = 441, BANDS = 32, CONTEXT = [-6, -4, -2, -1, 0, 1, 2, 4, 6];
const WIN = 1024, RATE = 44100;
/** 입 모양이 같은 소리는 한 묶음으로 본다 */
export const CLASSES = ['sil', 'ɐ', 'ʌ', 'ɛ', 'e', 'o', 'u', 'ɨ', 'i', 'j', 'w', 'ɥ', 'ɰ', 'm', 'n', 'ŋ', 'l', 'P', 'T', 'K', 'S', 'C', 'H'];
export function classOf(p) {
  if (p === 'sil' || p === 'spn') return 0; const c = p[0], g = p.includes('ʑ') || p.startsWith('tɕ') ? 'C' : 'pbɸβ'.includes(c) ? 'P' : 'td'.includes(c) ? 'T' : 'kɡɟc'.includes(c) ? 'K' : 'sɕ'.includes(c) ? 'S' : 'hɦxɣçʝ'.includes(c) ? 'H' : 'ɲn'.includes(c) ? 'n' : 'ɾɭʎ'.includes(c) ? 'l' : c; return CLASSES.indexOf(g);
}

const hann = Float32Array.from({ length: WIN }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / WIN));
const cosT = Float32Array.from({ length: WIN / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / WIN)), sinT = Float32Array.from({ length: WIN / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / WIN));
const rev = Uint16Array.from({ length: WIN }, (_, i) => { let r = 0; for (let b = 0; b < 10; b++) if (i & (1 << b)) r |= 1 << (9 - b); return r; });
function fft(re, im) {
  for (let size = 2; size <= WIN; size <<= 1) { const half = size >> 1, step = WIN / size; for (let s = 0; s < WIN; s += size) for (let k = 0; k < half; k++) { const c = cosT[k * step], d = sinT[k * step], a = s + k, b = a + half, x = re[b] * c - im[b] * d, y = re[b] * d + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
}
const mel = (f) => 1127 * Math.log(1 + f / 700), edges = Array.from({ length: BANDS + 2 }, (_, i) => (700 * (Math.exp((mel(60) + ((mel(8000) - mel(60)) * i) / (BANDS + 1)) / 1127) - 1) * WIN) / RATE);
/** 10ms마다 소리의 높낮이 분포(32칸)를 잰다. 문장 안에서 평균 0, 크기 1로 맞춘다 */
export function features(x) {
  const n = Math.max(1, Math.floor(x.length / HOP)), out = new Float32Array(n * BANDS), re = new Float32Array(WIN), im = new Float32Array(WIN), pw = new Float32Array(WIN / 2);
  for (let t = 0; t < n; t++) {
    const at = t * HOP + (HOP >> 1) - WIN / 2; for (let i = 0; i < WIN; i++) { re[rev[i]] = (x[at + i] ?? 0) * hann[i]; im[i] = 0; } fft(re, im);
    for (let i = 0; i < WIN / 2; i++) pw[i] = re[i] * re[i] + im[i] * im[i];
    for (let b = 0; b < BANDS; b++) { const [l, c, r] = [edges[b], edges[b + 1], edges[b + 2]]; let s = 0; for (let i = Math.max(1, Math.ceil(l)); i < r; i++) s += pw[i] * (i < c ? (i - l) / (c - l) : (r - i) / (r - c)); out[t * BANDS + b] = Math.log(s + 1e-4); }
  }
  let mean = 0; for (const v of out) mean += v; mean /= out.length; let sd = 0; for (const v of out) sd += (v - mean) ** 2; sd = Math.sqrt(sd / out.length) + 1e-3; for (let i = 0; i < out.length; i++) out[i] = (out[i] - mean) / sd; return out;
}
export function stack(f, t, n, into) { let k = 0; for (const c of CONTEXT) { const r = Math.min(n - 1, Math.max(0, t + c)) * BANDS; for (let b = 0; b < BANDS; b++) into[k++] = f[r + b]; } return into; }

/** 층마다 { r: 행, c: 열, w: 가중치, b: 더하는 값 }. 마지막은 소리 묶음의 점수(로그) */
export function score(net, f) {
  const n = f.length / BANDS, K = CLASSES.length, out = new Float32Array(n * K), x0 = new Float32Array(BANDS * CONTEXT.length);
  for (let t = 0; t < n; t++) {
    let x = stack(f, t, n, x0);
    net.layers.forEach((l, i) => { const y = new Float32Array(l.r); for (let r = 0; r < l.r; r++) { let s = l.b[r]; const o = r * l.c; for (let c = 0; c < l.c; c++) s += l.w[o + c] * x[c]; y[r] = i < net.layers.length - 1 && s < 0 ? 0 : s; } x = y; });
    let m = -Infinity; for (const v of x) m = Math.max(m, v); let s = 0; for (const v of x) s += Math.exp(v - m); const z = m + Math.log(s); for (let k = 0; k < K; k++) out[t * K + k] = x[k] - z - 0.7 * net.prior[k];
  }
  return out;
}

/** 소리 나는 대로 적은 글(낱말은 띄어 씀)의 발음 순서. 낱말 사이에는 쉬어도 되고 안 쉬어도 된다 */
export function phonesOf(surface) { const o = [{ p: 'sil', opt: true }]; for (const w of surface.split(' ').filter(Boolean)) { for (const s of w) for (const p of readings(split(s))[0]) o.push({ p, opt: false }); o.push({ p: 'sil', opt: true }); } return o; }

/** 점수가 가장 높은 이어짐을 찾는다. 돌려주는 값: [시작 초, 끝 초, 소리 기호][]
 * @returns {[number, number, string][] | null} */
export function align(net, x, surface) {
  const seq = phonesOf(surface), N = seq.length, s = score(net, features(x)), K = CLASSES.length, T = s.length / K, cls = seq.map((q) => classOf(q.p)); if (N < 3 || T < N) return null;
  let v = new Float32Array(N).fill(-1e9); const from = new Uint8Array(T * N); // 0 머묾, 1 앞에서, 2 쉼을 건너뜀
  v[0] = s[cls[0]]; v[1] = s[cls[1]];
  for (let t = 1; t < T; t++) { const u = new Float32Array(N); for (let i = 0; i < N; i++) { let b = v[i] - 0.05, f = 0; if (i > 0 && v[i - 1] - 0.4 > b) { b = v[i - 1] - 0.4; f = 1; } if (i > 1 && seq[i - 1].opt && v[i - 2] - 0.4 > b) { b = v[i - 2] - 0.4; f = 2; } u[i] = b + s[t * K + cls[i]]; from[t * N + i] = f; } v = u; }
  let i = v[N - 1] > v[N - 2] ? N - 1 : N - 2; if (v[i] < -1e8) return null; const cues = []; let end = T;
  for (let t = T - 1; t >= 0; t--) { const f = t ? from[t * N + i] : 1; if (f) { cues.push([(t * HOP) / RATE, (end * HOP) / RATE, seq[i].p]); end = t; i -= f; } } return cues.reverse();
}

/** 작은 정수로 줄여 담은 가중치를 되돌린다 */
export function unpackNet(raw) { return { prior: raw.prior, layers: raw.layers.map((l) => { const s = atob(l.w.d), w = new Float32Array(s.length); for (let i = 0; i < s.length; i++) { const v = s.charCodeAt(i); w[i] = (v > 127 ? v - 256 : v) * l.w.s; } return { r: l.r, c: l.c, w, b: Float32Array.from(l.b) }; }) }; }
