/** Supertonic 3 int8 모델을 웹에서 내려받을 수 있게 이진 조각으로 쪼개 묶는다.
 *  사용: node scripts/pack-voice.mjs <모델폴더> <출력폴더(../lumi)>
 *  모델: https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2
 *  결과: <lumi>/voice/files.json, *.bin (각 12MiB 이하), LICENSE
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';

const [src, outRoot] = process.argv.slice(2);
if (!src || !outRoot) throw new Error('usage: pack-voice.mjs <modelDir> <lumiDir>');
const out = path.join(outRoot, 'voice');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

const read = (f) => readFile(path.join(src, f));
const PART = 12 * 1024 * 1024; // 12MiB 조각 → 진행률이 고르게 보이고 한 파일이 작게 유지된다
const files = {}; let total = 0;

async function pack(name, buf, inside) {
  const parts = [];
  for (let a = 0; a < buf.length; a += PART) {
    const b = buf.subarray(a, a + PART);
    const hash = createHash('sha256').update(b).digest('hex').slice(0, 8);
    const file = `${name}-${parts.length}-${hash}.bin`;
    await writeFile(path.join(out, file), b);
    parts.push({ path: `voice/${file}`, size: b.length });
  }
  files[name] = { size: buf.length, parts, ...(inside ? { inside } : {}) };
  total += buf.length;
}

const bits = [
  ['table', await read('unicode_indexer.bin')],
  ['styles', await read('voice.bin')],
  ['duration', await read('duration_predictor.int8.onnx')],
];
const inside = {}; let at = 0;
for (const [n, b] of bits) { inside[n] = [at, b.length]; at += b.length; }
await pack('small', Buffer.concat(bits.map(([, b]) => b)), inside);
await pack('text', await read('text_encoder.int8.onnx'));
await pack('vector', await read('vector_estimator.int8.onnx'));
await pack('vocoder', await read('vocoder.int8.onnx'));
await writeFile(path.join(out, 'files.json'), JSON.stringify({ total, files }, null, 1));
await writeFile(path.join(out, 'LICENSE'), await read('LICENSE'));
console.log('packed', total, 'bytes ->', out);
for (const [n, f] of Object.entries(files)) console.log(' ', n, f.size, f.parts.length + ' parts');
