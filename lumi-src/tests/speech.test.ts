import { describe, expect, it } from 'vitest';
import { splitForSpeech } from '../src/equity/speech';
import { loudness, MouthTrack, type PhoneCue } from '../src/voice/phones';

const SAY = '삼성전자 2026년 3분기 실적은 매출 195조 2,532억 원, 영업이익 107조 4,405억 원, 순이익 75조 1,361억 원입니다. 작년 동기보다 매출은 126.9퍼센트 늘었어요.';

describe('splitForSpeech — 말하기 마디 나누기', () => {
  it('첫 마디는 짧게(≤18자) 끊어 첫소리가 빨리 난다', () => {
    const chunks = splitForSpeech(SAY);
    expect(chunks[0]).toBe('삼성전자 2026년 3분기 실적은');
    expect(chunks[0]!.length).toBeLessThanOrEqual(18);
    expect(chunks.length).toBeGreaterThanOrEqual(4);
  });
  it('천 단위 쉼표·숫자는 중간에서 자르지 않고 모든 내용을 보존한다', () => {
    const chunks = splitForSpeech(SAY);
    expect(chunks.some((c) => c.includes('2,532억'))).toBe(true);
    expect(chunks.every((c) => c.length > 0 && c.length <= 36)).toBe(true);
    expect(chunks.join(' ').replace(/\s+/g, '')).toBe(SAY.replace(/\s+/g, ''));
  });
  it('짧은 문장과 빈 문자열', () => {
    expect(splitForSpeech('안녕하세요.')).toEqual(['안녕하세요.']);
    expect(splitForSpeech('   ')).toEqual([]);
    expect(splitForSpeech('')).toEqual([]);
  });
});

describe('MouthTrack — 실제 발음 시각표를 입 모양으로', () => {
  const cues: PhoneCue[] = [
    [0.0, 0.12, 'm'], [0.12, 0.30, 'ɐ'], [0.30, 0.42, 'o'], [0.42, 0.55, 'i'], [0.55, 0.62, 'sil'],
  ];
  const loud = new Float32Array(70).fill(0.8);
  const track = new MouthTrack(cues, loud);
  it('ㅁ(m)에서 입술을 또렷하게 닫는다', () => expect(track.at(0.06).close).toBeGreaterThan(0.9));
  it('ㅏ(ɐ)에서 턱을 크게 벌린다', () => expect(track.at(0.20).jaw).toBeGreaterThan(0.4));
  it('ㅗ(o)에서 입술을 둥글게 모은다', () => expect(track.at(0.36).round).toBeGreaterThan(0.5));
  it('ㅣ(i)에서 입을 옆으로 편다', () => expect(track.at(0.48).wide).toBeGreaterThan(0.5));
  it('쉼(sil)에서는 거의 다문다', () => expect(track.at(0.60).jaw).toBeLessThan(0.15));
});

describe('loudness — 10ms 소리 크기', () => {
  it('말소리는 0~1로 정규화되고 무음은 0이다', () => {
    const x = new Float32Array(44100);
    for (let i = 0; i < x.length; i++) x[i] = 0.3 * Math.sin((2 * Math.PI * 220 * i) / 44100) * (i < 22050 ? 1 : 0);
    const l = loudness(x, 44100);
    expect(Math.max(...l)).toBeGreaterThan(0.9);
    expect(Math.min(...l)).toBeLessThan(0.05);
    expect(l.every((v) => v >= 0 && v <= 1)).toBe(true);
    const z = loudness(new Float32Array(4410), 44100);
    expect(z.every((v) => v < 0.01)).toBe(true);
  });
});
