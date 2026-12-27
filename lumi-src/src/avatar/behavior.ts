import type { Gesture } from '../state/hologram';
import { createRng } from '../scene/rng';
import { type AvatarPose, clamp, createPose, damp, limitPose, MORPH_NAMES, smoothstep } from './pose';

export type Phase = 'idle' | 'waiting' | 'listening' | 'thinking' | 'speaking' | 'interrupted';
/** 소리에서 얻은 입 모양. 모두 0~1 */
export interface MouthShape { jaw: number; round: number; wide: number; close: number; funnel: number; press: number }
export const REST_MOUTH: Readonly<MouthShape> = { jaw: 0, round: 0, wide: 0, close: 0, funnel: 0, press: 0 };

export interface BehaviorInput {
  phase: Phase;
  /** 화면 중앙 기준 -1~1. null이면 정면 */
  gaze: { x: number; y: number } | null;
  /** 음성·버튼으로 지정한 방향(도). 0이 아니면 자동 추적보다 우선한다 */
  yaw: number;
  mouth: Readonly<MouthShape>;
  energy: number;
  reducedMotion: boolean;
}
const DEG = Math.PI / 180;

/** 기본 자세 → 표정 → 발음 → 눈 → 제한 순서로 프레임마다 포즈를 처음부터 한 번만 만든다. */
export class Behavior {
  readonly pose: AvatarPose = createPose();
  /** 검사 화면에서 모프를 고정할 때 쓴다 */
  override: Partial<Record<string, number>> | null = null;
  private readonly rng = createRng(77);
  private time = 0;
  private nextBlink = 1.8;
  private blinkAt = -1;
  private closeFor = 0.09;
  private openFor = 0.13;
  private smile = 0; private smileUntil = -1;
  private nodAt = -1; private nodSize = 0;
  private headYaw = 0; private headPitch = 0; private eyeYaw = 0; private eyePitch = 0;
  private saccade = { x: 0, y: 0, next: 0 };
  private focus = 0; private think = 0;
  private yawNow = 0; private yawFrom = 0; private yawTo = 0; private yawAt = 1;
  private speechNodAt = 0;
  private lastPhase: Phase = 'idle';

  gesture(g: Gesture): void {
    if (g === 'smile') this.smileUntil = this.time + 3.4;
    else if (g === 'nod') this.nod(6);
    else { this.smileUntil = -1; this.nodAt = -1; }
  }
  private nod(deg: number): void { if (this.nodAt < 0 || this.time - this.nodAt > 0.9) { this.nodAt = this.time; this.nodSize = deg * DEG; } }
  blinkNow(): void { this.blinkAt = this.time; }
  /** 끼어들기·종료 때 예약된 동작을 모두 버린다 */
  cancelSpeech(): void { this.nodAt = -1; this.speechNodAt = 0; }

  private blinkValue(): number {
    const t = this.time - this.blinkAt;
    if (this.blinkAt < 0 || t > this.closeFor + this.openFor + 0.02) return 0;
    if (t < this.closeFor) return smoothstep(0, this.closeFor, t);
    return 1 - smoothstep(this.closeFor + 0.02, this.closeFor + 0.02 + this.openFor, t);
  }

  update(dt: number, i: BehaviorInput): AvatarPose {
    const step = Math.min(dt, 0.1); this.time += step; const now = this.time, rng = this.rng;
    if (i.phase !== this.lastPhase) {
      if (i.phase === 'listening' && this.lastPhase !== 'listening') this.nod(1.6);
      if (i.phase === 'speaking') this.speechNodAt = now + 2.2 + rng() * 2;
      this.lastPhase = i.phase;
    }
    // 무작위 값은 사건이 일어날 때만 뽑는다
    if (now >= this.nextBlink) { this.blinkAt = now; this.closeFor = 0.07 + rng() * 0.04; this.openFor = 0.10 + rng() * 0.06; this.nextBlink = now + 2.8 + rng() * 3.7; }
    if (now >= this.saccade.next) { this.saccade.x = (rng() - 0.5) * 1.3 * DEG; this.saccade.y = (rng() - 0.5) * 0.8 * DEG; this.saccade.next = now + 0.9 + rng() * 2.4; }
    if (i.phase === 'speaking' && this.speechNodAt && now > this.speechNodAt) { this.nod(2.4); this.speechNodAt = now + 5 + rng() * 4; }

    // 지정 방향은 0.45초 동안 부드럽게 옮긴다
    const want = i.yaw * DEG; if (want !== this.yawTo) { this.yawFrom = this.yawNow; this.yawTo = want; this.yawAt = 0; }
    this.yawAt = Math.min(1, this.yawAt + step / 0.45); this.yawNow = this.yawFrom + (this.yawTo - this.yawFrom) * smoothstep(0, 1, this.yawAt);
    const fixed = this.yawTo !== 0;

    this.focus = damp(this.focus, i.phase === 'listening' || i.phase === 'interrupted' ? 1 : 0, 0.12, step);
    this.think = damp(this.think, i.phase === 'thinking' ? 1 : 0, 0.18, step);
    const gx = i.gaze ? clamp(i.gaze.x, -1, 1) : 0, gy = i.gaze ? clamp(i.gaze.y, -1, 1) : 0, free = (fixed ? 0 : 1) * (1 - 0.8 * this.focus);
    const calm = i.reducedMotion ? 0.35 : 1;
    this.headYaw = damp(this.headYaw, gx * 6 * DEG * free * calm, 0.30, step);
    this.headPitch = damp(this.headPitch, (gy * 3 * free * calm - 1.6 * this.think) * DEG, 0.30, step);
    this.eyeYaw = damp(this.eyeYaw, gx * 10 * DEG * free - (fixed ? this.yawNow * 0.35 : 0), 0.11, step);
    this.eyePitch = damp(this.eyePitch, gy * 6 * DEG * free - 5 * DEG * this.think, 0.11, step);

    const nt = this.nodAt < 0 ? 1 : (now - this.nodAt) / 0.72, nod = nt >= 1 ? 0 : Math.sin(nt * Math.PI) ** 2 * this.nodSize;
    if (nt >= 1) this.nodAt = -1;
    this.smile = damp(this.smile, now < this.smileUntil ? 0.72 : 0, now < this.smileUntil ? 0.16 : 0.42, step);
    const breath = 0.5 + 0.5 * Math.sin(now * 1.42), drift = calm * (i.phase === 'speaking' ? 1.5 : 1);

    // 1. 기본 자세
    const p = this.pose, w = p.weights, jawWas = w.jawOpen; for (const n of MORPH_NAMES) w[n] = 0;
    p.breath = i.reducedMotion ? 0.5 : breath;
    p.headYaw = this.yawNow + this.headYaw + Math.sin(now * 0.37) * 0.35 * DEG * drift;
    p.headPitch = this.headPitch - nod + Math.sin(now * 0.29 + 1) * 0.28 * DEG * drift;
    p.headRoll = (Math.sin(now * 0.23 + 2) * 0.35 * drift + 0.9 * this.focus) * DEG;
    p.eyeYaw = this.eyeYaw + this.saccade.x * calm; p.eyePitch = this.eyePitch + this.saccade.y * calm;
    // 2. 표정
    const s = 0.09 + this.smile;
    for (const side of ['Left', 'Right'] as const) { w[`mouthSmile${side}`] = s * (side === 'Left' ? 1 : 0.94); w[`cheekSquint${side}`] = this.smile * 0.45; w[`eyeSquint${side}`] = this.smile * 0.30 + 0.05 * this.think; }
    w.browInnerUp = 0.10 * this.focus + 0.14 * this.think + 0.10 * i.energy;
    // 3. 발음과 입술 닫힘
    const m = i.mouth; w.jawOpen = Math.max(m.jaw * (1 - 0.92 * m.close), jawWas - dt * 9); /* 끊길 때도 60ms쯤에 걸쳐 닫는다 */ w.mouthClose = m.close * 0.55 * m.jaw; w.mouthPucker = m.round; w.mouthFunnel = m.funnel;
    for (const side of ['Left', 'Right'] as const) { w[`mouthStretch${side}`] = m.wide * 0.75; w[`mouthPress${side}`] = Math.max(m.press, m.close * 0.65); w[`mouthLowerDown${side}`] = m.jaw * 0.22 * (1 - m.close) + m.wide * 0.16; w[`mouthUpperUp${side}`] = m.jaw * 0.12 * (1 - m.close); }
    // 4. 눈
    const blink = this.blinkValue(), up = p.eyePitch / (20 * DEG);
    for (const side of ['Left', 'Right'] as const) { w[`eyeBlink${side}`] = Math.max(0.09 + 0.10 * this.think, blink); w[`eyeLookDown${side}`] = clamp(-up, 0, 1); w[`eyeLookUp${side}`] = clamp(up, 0, 1); w[`eyeWide${side}`] = 0.10 * this.focus; }
    if (this.override) for (const [k, v] of Object.entries(this.override)) if (k in w && v !== undefined) w[k as keyof typeof w] = v;
    // 5. 제한
    return limitPose(p);
  }
}
