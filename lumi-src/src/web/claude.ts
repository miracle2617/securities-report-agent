/** claude.ai가 이 페이지에 빌려주는 기능. 다른 곳에서 열면 없다. */
export interface SampleTurn { role: 'user' | 'assistant'; content: string }
export type Sample = (input: SampleTurn[], o: { onText: (u: { text: string; delta: string }) => void; signal: AbortSignal; cache: false; modelTier: 'default' }) => Promise<{ text: string; truncated: boolean }>;
export interface Desktop { install: { state(): Promise<'available' | 'installed' | 'unavailable'>; request(): Promise<string>; open?(): Promise<string> }; app?: { dock: { setIcon(png: string): Promise<unknown> } } }
interface Host { use(name: 'sample'): Promise<Sample | null>; use(name: 'desktop'): Promise<Desktop | null> }
const host = (): Host | undefined => (window as unknown as { claude?: Host }).claude;
export const sample = async (): Promise<Sample | null> => (await host()?.use('sample').catch(() => null)) ?? null;
export const desktop = async (): Promise<Desktop | null> => (await host()?.use('desktop').catch(() => null)) ?? null;

/** 앱으로 설치했을 때 쓰는 그림. 작은 얼굴 모양의 빛 */
export function drawIcon(): string {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; g.beginPath(); g.roundRect(12, 12, 232, 232, 52); g.clip(); const bg = g.createLinearGradient(0, 0, 0, 256); bg.addColorStop(0, '#06141f'); bg.addColorStop(1, '#01060b'); g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
  for (let y = 40; y < 222; y += 4) for (let x = 64; x < 194; x += 9) {
    const u = (x - 128) / 62, v = (y - 122) / 86, r = u * u + v * v * (v > 0 ? 1.12 : 0.9); if (r > 1) continue; const hole = (a: number, b: number, w: number, h: number): number => Math.exp(-(((u - a) / w) ** 2) - ((v - b) / h) ** 2);
    const l = Math.max(0.05, (1 - r * 0.8) * (0.62 + 0.5 * Math.exp(-((u / 0.16) ** 2) - ((v + 0.1) / 0.45) ** 2)) - 0.8 * (hole(-0.42, -0.14, 0.24, 0.13) + hole(0.42, -0.14, 0.24, 0.13)) - 0.55 * hole(0, 0.56, 0.3, 0.07)); g.fillStyle = `rgba(${150 + 90 * l},${215 + 35 * l},255,${Math.min(1, l * 1.15)})`; g.fillRect(x, y, 7, 2.4);
  }
  return c.toDataURL('image/png');
}
