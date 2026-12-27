/** 웹에 올린 큰 파일을 읽는다. 올릴 수 있는 형식에 맞춰 base64 조각을 한 줄에 하나씩 담은 JSON 배열이다(scripts/build-web.mjs). */
export interface Part { path: string; size: number }
export type Manifest = Record<string, { size: number; parts: Part[]; inside?: Record<string, [number, number]> }>;

export function decodeLines(json: string, size: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(size); let at = 0;
  for (const line of JSON.parse(json) as string[]) { const s = atob(line); for (let i = 0; i < s.length; i++) out[at + i] = s.charCodeAt(i); at += s.length; }
  if (at !== size) throw new Error('size'); return out;
}
export const dataUrl = (path: string): string => new URL(path, new URL('data/', document.baseURI)).href;
export async function fetchManifest(signal?: AbortSignal): Promise<Manifest> { const r = await fetch(dataUrl('files.json'), { signal: signal ?? null }); if (!r.ok) throw new Error('manifest'); return (await r.json()) as Manifest; }
/** 얼굴 모델처럼 한 번에 읽는 파일 */
export async function fetchPacked(name: string): Promise<Blob> {
  const m = (await fetchManifest())[name]; if (!m) throw new Error('모델 파일이 없어요');
  return new Blob(await Promise.all(m.parts.map(async (p) => { const r = await fetch(dataUrl(p.path)); if (!r.ok) throw new Error('모델 파일을 받지 못했어요'); return decodeLines(await r.text(), p.size); })));
}
