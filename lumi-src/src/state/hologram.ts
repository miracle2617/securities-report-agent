/** 화면 버튼·키보드·음성 도구가 모두 함께 쓰는 단 하나의 외형 상태. */
export const COLORS = ['ice', 'blue', 'violet', 'gold'] as const;
export type HologramColor = (typeof COLORS)[number];
export const GESTURES = ['smile', 'nod', 'neutral'] as const;
export type Gesture = (typeof GESTURES)[number];
export const LIMITS = { brightness: [0.3, 1.2], yaw: [-30, 30] } as const;

export interface HologramState { color: HologramColor; brightness: number; yaw: number }
export interface HologramPatch { color?: HologramColor; brightness?: number; yaw?: number; gesture?: Gesture }
export type ParseResult = { ok: true; patch: HologramPatch } | { ok: false; error: string };

const inRange = (v: unknown, [lo, hi]: readonly [number, number]): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

/** 모델이 준 인자를 엄격하게 검사한다. 하나라도 틀리면 아무것도 바꾸지 않는다. */
export function parseHologramArgs(input: unknown): ParseResult {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return { ok: false, error: '인자는 객체여야 합니다.' };
  const entries = Object.entries(input);
  if (!entries.length) return { ok: false, error: '바꿀 항목이 하나 이상 필요합니다.' };
  const patch: HologramPatch = {};
  for (const [key, v] of entries) {
    switch (key) {
      case 'color':
        if (!(COLORS as readonly unknown[]).includes(v)) return { ok: false, error: `color는 ${COLORS.join(', ')} 중 하나여야 합니다.` };
        patch.color = v as HologramColor; break;
      case 'brightness':
        if (!inRange(v, LIMITS.brightness)) return { ok: false, error: 'brightness는 0.3~1.2 사이의 숫자여야 합니다.' };
        patch.brightness = v; break;
      case 'yaw':
        if (!inRange(v, LIMITS.yaw)) return { ok: false, error: 'yaw는 -30~30 사이의 숫자여야 합니다.' };
        patch.yaw = v; break;
      case 'gesture':
        if (!(GESTURES as readonly unknown[]).includes(v)) return { ok: false, error: `gesture는 ${GESTURES.join(', ')} 중 하나여야 합니다.` };
        patch.gesture = v as Gesture; break;
      default: return { ok: false, error: `알 수 없는 항목입니다: ${key.slice(0, 40)}` };
    }
  }
  return { ok: true, patch };
}

export type HologramListener = (state: Readonly<HologramState>, patch: HologramPatch) => void;

export class HologramStore {
  private state: HologramState = { color: 'ice', brightness: 1, yaw: 0 };
  private readonly listeners = new Set<HologramListener>();
  get(): Readonly<HologramState> { return { ...this.state }; }
  apply(patch: HologramPatch): Readonly<HologramState> {
    const { gesture: _gesture, ...rest } = patch;
    this.state = { ...this.state, ...rest };
    const snap = this.get();
    for (const l of this.listeners) l(snap, patch);
    return snap;
  }
  subscribe(l: HologramListener): () => void { this.listeners.add(l); return () => this.listeners.delete(l); }
}

/** 실시간 세션에 등록하는 도구 설명 (server/session.mjs와 내용이 같은지 테스트로 확인한다). */
export const TOOL_NAME = 'set_hologram';
