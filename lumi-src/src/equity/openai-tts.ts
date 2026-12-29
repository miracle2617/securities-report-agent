/** 선택형 OpenAI HD 목소리 (사용자가 넣은 본인 키로만 호출). PCM 24kHz 16bit 모노로 받아 입 모양을 맞춘다 */

export type OpenAISpeechCode = 'auth' | 'quota' | 'rate' | 'model' | 'network' | 'aborted' | 'unknown';
export class OpenAISpeechError extends Error {
  constructor(readonly code: OpenAISpeechCode, message: string) { super(message); }
}

/** gpt-4o-mini-tts · tts-1에서 고를 수 있는 한국어에 잘 맞는 목소리들 */
export const OPENAI_TTS_VOICES: readonly (readonly [string, string])[] = [
  ['coral', 'Coral · 산호 (따뜻한 여성 · 기본)'],
  ['nova', 'Nova · 노바 (밝고 또렷한 여성)'],
  ['shimmer', 'Shimmer · 시머 (부드러운 여성)'],
  ['sage', 'Sage · 세이지 (차분한 여성)'],
  ['alloy', 'Alloy · 얼로이 (중성적)'],
  ['ash', 'Ash · 애시 (단정한 남성)'],
  ['echo', 'Echo · 에코 (부드러운 남성)'],
  ['fable', 'Fable · 페이블 (이야기하듯)'],
  ['onyx', 'Onyx · 오닉스 (깊은 남성)'],
];

export const OPENAI_TTS_MODELS: readonly (readonly [string, string])[] = [
  ['gpt-4o-mini-tts', 'gpt-4o-mini-tts (최신 · 표현 지시 지원)'],
  ['tts-1', 'tts-1 (빠름)'],
];

export interface SpeechAudio { pcm: Float32Array<ArrayBuffer>; rate: number; ms: number }

const RATE = 24000;
const INSTRUCTIONS = '한국어 뉴스 앵커처럼 또박또박하지만 친근하고 따뜻한 실제 사람의 목소리로, 자연스러운 억양과 호흡으로 말해 주세요. 기계적이거나 과장된 억양은 피하세요.';

/** 한 문장을 PCM으로 받아 온다. 스트림을 조각조각 모아 16bit → Float32로 바꾼다 */
export async function openaiSpeech(text: string, o: { key: string; model: string; voice: string; speed: number; signal?: AbortSignal }): Promise<SpeechAudio> {
  const t0 = performance.now();
  const model = o.model || 'gpt-4o-mini-tts';
  const body: Record<string, unknown> = {
    model, voice: o.voice || 'coral', input: text, response_format: 'pcm', speed: Math.min(2, Math.max(0.5, o.speed || 1)),
  };
  if (model.startsWith('gpt-4o')) body['instructions'] = INSTRUCTIONS;
  let r: Response;
  try {
    r = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${o.key}` },
      body: JSON.stringify(body), signal: o.signal ?? null,
    });
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw new OpenAISpeechError('aborted', 'aborted');
    throw new OpenAISpeechError('network', 'OpenAI에 연결하지 못했어요');
  }
  if (!r.ok) {
    let msg = `HTTP ${r.status}`;
    try { const j = (await r.json()) as { error?: { message?: string } }; if (j?.error?.message) msg = j.error.message; } catch { /* noop */ }
    const code: OpenAISpeechCode = r.status === 401 ? 'auth' : r.status === 429 ? (await Promise.resolve(msg)).toLowerCase().includes('quota') ? 'quota' : 'rate' : r.status === 402 ? 'quota' : r.status === 404 || r.status === 400 ? 'model' : 'unknown';
    throw new OpenAISpeechError(code, msg);
  }
  const chunks: Uint8Array[] = []; let total = 0;
  if (r.body) {
    const rd = r.body.getReader();
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      if (value) { chunks.push(value); total += value.length; }
    }
  } else { chunks.push(new Uint8Array(await r.arrayBuffer())); total = chunks[0]!.length; }
  const bytes = new Uint8Array(total >> 1 << 1); let at = 0;
  for (const c of chunks) { bytes.set(c, at); at += c.length; }
  const n = bytes.length >> 1, pcm = new Float32Array(n) as Float32Array<ArrayBuffer>, dv = new DataView(bytes.buffer);
  for (let i = 0; i < n; i++) pcm[i] = dv.getInt16(i * 2, true) / 32768;
  return { pcm, rate: RATE, ms: performance.now() - t0 };
}
