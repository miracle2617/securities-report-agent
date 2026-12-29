export type QualityMode = 'auto' | 'high' | 'balanced' | 'low';
export interface QualityLevel { dust: number; bloom: 0 | 0.5 | 1; hair: number; scale: number; shadow: number; pixels: number }

/** 부하가 이어지면 입자 → 후처리 → 모발 → 해상도 순서로 낮춘다. 얼굴 모양과 음성은 건드리지 않는다. */
export const LEVELS: readonly QualityLevel[] = [
  { dust: 1, bloom: 1, hair: 1, scale: 1, shadow: 2048, pixels: 3840 * 2160 },
  { dust: 0.35, bloom: 1, hair: 1, scale: 1, shadow: 2048, pixels: 3840 * 2160 },
  { dust: 0.35, bloom: 0.5, hair: 1, scale: 1, shadow: 1024, pixels: 3840 * 2160 },
  { dust: 0.2, bloom: 0, hair: 0.8, scale: 1, shadow: 1024, pixels: 3840 * 2160 },
  { dust: 0.2, bloom: 0, hair: 0.5, scale: 1, shadow: 1024, pixels: 3840 * 2160 },
  { dust: 0.2, bloom: 0, hair: 0.5, scale: 0.8, shadow: 1024, pixels: 2560 * 1440 },
  { dust: 0.1, bloom: 0, hair: 0.3, scale: 0.66, shadow: 0, pixels: 1920 * 1080 },
  { dust: 0, bloom: 0, hair: 0.2, scale: 0.5, shadow: 0, pixels: 1280 * 720 },
];
export const PRESET: Record<QualityMode, number> = { auto: 1, high: 0, balanced: 3, low: 6 };

/** 실제로 그릴 버퍼 크기. 장치 배율은 여기서 한 번만 곱한다. */
export function bufferSize(cssW: number, cssH: number, dpr: number, level: QualityLevel, maxTexture: number): { w: number; h: number; ratio: number } {
  let r = Math.min(2.5, Math.max(0.25, dpr)) * level.scale; // 기기 배율은 최대 2.5배까지 선명하게
  r = Math.min(r, Math.sqrt(level.pixels / Math.max(1, cssW * cssH)), maxTexture / Math.max(cssW, cssH, 1));
  return { w: Math.max(1, Math.floor(cssW * r)), h: Math.max(1, Math.floor(cssH * r)), ratio: r };
}

/** 느려지면 빨리 낮추고, 되돌릴 때는 훨씬 오래 지켜본 뒤 올린다. 오르내림이 반복되면 더 신중해진다. */
export class AutoQuality {
  level = PRESET.auto;
  private slow = 0; private fast = 0; private sinceUp = Infinity; private patience = 12;
  constructor(private readonly targetMs = 1000 / 60) {}
  reset(level = PRESET.auto): void { this.level = level; this.slow = this.fast = 0; this.patience = 12; this.sinceUp = Infinity; }
  /** 바뀌었으면 true */
  push(frameMs: number): boolean {
    if (frameMs > 1000) return false; // 탭 전환 직후의 긴 간격은 무시
    const dt = frameMs / 1000; this.sinceUp += dt;
    if (frameMs > this.targetMs * 1.35) { this.slow += dt; this.fast = 0; } else if (frameMs < this.targetMs * 1.08) { this.fast += dt; this.slow = Math.max(0, this.slow - dt * 2); }
    if (this.slow > 1.6 && this.level < LEVELS.length - 1) {
      this.level++; this.slow = this.fast = 0;
      if (this.sinceUp < 10) this.patience = Math.min(120, this.patience * 2.5);
      return true;
    }
    if (this.fast > this.patience && this.level > 0) { this.level--; this.fast = this.slow = 0; this.sinceUp = 0; return true; }
    return false;
  }
}
