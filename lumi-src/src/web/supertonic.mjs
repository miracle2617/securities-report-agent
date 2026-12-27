/** 목소리(Supertonic 3)를 브라우저 안에서 돌린다. 계산 순서는 sherpa-onnx(Apache-2.0)의 구현과 같다. */
export const RATE = 44100;
const CHUNK = 3072, DIM = 144;

export function textIds(text, table) {
  const s = `<ko>${text.normalize('NFKD').replace(/[\u2600-\u27bf]/g, '').replace(/[–—‑]/g, '-').replace(/[“”]/g, '"').replace(/[‘’`]/g, "'").replace(/[_[\]|/#\\@]/g, ' ').replace(/ ([,.!?;:'])/g, '$1').replace(/\s+/g, ' ').trim()}</ko>`;
  const out = new BigInt64Array(s.length); for (let i = 0; i < s.length; i++) out[i] = BigInt(table[s.charCodeAt(i)] ?? 0); return out;
}
/** voice.bin: 목소리 열 개의 성격 값. 앞 48바이트는 크기 여섯 개(int64) */
export function parseStyles(buf) {
  const d = [...new BigInt64Array(buf, 0, 6)].map(Number), ttl = new Float32Array(buf, 48, d[0] * d[1] * d[2]), dp = new Float32Array(buf, 48 + ttl.byteLength, d[3] * d[4] * d[5]), a = d[1] * d[2], b = d[4] * d[5];
  return { count: d[0], ttl: (i) => ttl.slice(i * a, i * a + a), dp: (i) => dp.slice(i * b, i * b + b), ttlDims: [1, d[1], d[2]], dpDims: [1, d[4], d[5]] };
}
function gauss(n) { const o = new Float32Array(n); for (let i = 0; i < n; i += 2) { const r = Math.sqrt(-2 * Math.log(1 - Math.random())), t = 2 * Math.PI * Math.random(); o[i] = r * Math.cos(t); if (i + 1 < n) o[i + 1] = r * Math.sin(t); } return o; }

export class Supertonic {
  /** parts: { duration, text, vector, vocoder } 는 ort 세션, table 은 글자표, styles 는 parseStyles 결과 */
  constructor(ort, parts, table, styles) { this.ort = ort; this.p = parts; this.table = table; this.styles = styles; }
  /** @param {string} text @param {{ voice?: number, steps?: number, speed?: number, stopped?: () => boolean }} [o] @returns {Promise<Float32Array<ArrayBuffer> | null>} */
  async speak(text, { voice = 0, steps = 5, speed = 1.03, stopped = () => false } = {}) {
    const { Tensor } = this.ort, sid = voice < this.styles.count ? voice : 0, ids = textIds(text, this.table), n = ids.length, f = (d, s) => new Tensor('float32', d, s);
    const text_ids = new Tensor('int64', ids, [1, n]), text_mask = f(new Float32Array(n).fill(1), [1, 1, n]), style_ttl = f(this.styles.ttl(sid), this.styles.ttlDims);
    const { duration } = await this.p.duration.run({ text_ids, style_dp: f(this.styles.dp(sid), this.styles.dpDims), text_mask }), sec = Math.max(0.1, duration.data[0] / speed); if (!(sec < 60)) throw new Error('duration');
    const { text_emb } = await this.p.text.run({ text_ids, style_ttl, text_mask }), samples = Math.floor(sec * RATE), len = Math.ceil(samples / CHUNK), latent_mask = f(new Float32Array(len).fill(1), [1, 1, len]);
    let x = gauss(DIM * len);
    for (let i = 0; i < steps; i++) { if (stopped()) return null; x = (await this.p.vector.run({ noisy_latent: f(x, [1, DIM, len]), text_emb, style_ttl, latent_mask, text_mask, current_step: f(new Float32Array([i]), [1]), total_step: f(new Float32Array([steps]), [1]) })).denoised_latent.data; }
    if (stopped()) return null; const { wav_tts } = await this.p.vocoder.run({ latent: f(x, [1, DIM, len]) }); return wav_tts.data.slice(0, samples);
  }
}
