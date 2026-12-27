/** 얼굴 모델이 달라도 같은 이름으로 움직이기 위한 공통 약속. 좌우는 배우(루미) 기준이다. */
const paired = [
  'mouthStretch', 'mouthSmile', 'mouthPress', 'mouthLowerDown', 'mouthUpperUp', 'mouthFrown',
  'browDown', 'browOuterUp', 'cheekSquint', 'eyeBlink', 'eyeWide', 'eyeSquint',
  'eyeLookUp', 'eyeLookDown', 'eyeLookIn', 'eyeLookOut',
] as const;
type Paired = `${(typeof paired)[number]}${'Left' | 'Right'}`;
const single = [
  'jawOpen', 'jawForward', 'jawLeft', 'jawRight', 'mouthClose', 'mouthFunnel', 'mouthPucker',
  'mouthRollUpper', 'mouthRollLower', 'mouthShrugUpper', 'mouthShrugLower', 'browInnerUp',
] as const;
export type MorphName = Paired | (typeof single)[number];
export const MORPH_NAMES: readonly MorphName[] = [
  ...single, ...paired.flatMap((n) => [`${n}Left`, `${n}Right`] as Paired[]),
];
/** 이 셋이 없으면 대화용 모델로 쓸 수 없다. */
export const REQUIRED_MORPHS: readonly MorphName[] = ['jawOpen', 'eyeBlinkLeft', 'eyeBlinkRight'];

export type MorphWeights = Record<MorphName, number>;

export interface AvatarPose {
  weights: MorphWeights;
  /** 라디안. yaw 양수 = 사용자 화면의 오른쪽, pitch 양수 = 위쪽. */
  headYaw: number;
  headPitch: number;
  headRoll: number;
  eyeYaw: number;
  eyePitch: number;
  /** 0~1 들숨 정도 */
  breath: number;
}

export function createPose(): AvatarPose {
  const weights = Object.fromEntries(MORPH_NAMES.map((n) => [n, 0])) as MorphWeights;
  return { weights, headYaw: 0, headPitch: 0, headRoll: 0, eyeYaw: 0, eyePitch: 0, breath: 0 };
}

export const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);
export const smoothstep = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** 프레임 수와 무관한 지수 보간. dt, tau는 초. */
export const damp = (from: number, to: number, tau: number, dt: number): number =>
  to + (from - to) * Math.exp(-dt / Math.max(tau, 1e-4));

/** 서로 충돌하는 입 모양을 제한하고 모든 값을 안전한 범위로 모은다. 프레임마다 마지막에 한 번만 부른다. */
export function limitPose(p: AvatarPose): AvatarPose {
  const w = p.weights;
  for (const n of MORPH_NAMES) w[n] = Number.isFinite(w[n]) ? clamp(w[n], 0, 1) : 0;
  w.jawOpen = Math.min(w.jawOpen, 0.62);
  // 입술을 닫으면 그만큼 턱도 덜 열린다
  w.jawOpen *= 1 - 0.8 * w.mouthClose;
  // 모으는 입과 옆으로 펴는 입은 함께 최대가 될 수 없다
  const round = Math.max(w.mouthPucker, w.mouthFunnel);
  for (const side of ['Left', 'Right'] as const) {
    w[`mouthSmile${side}`] *= 1 - 0.75 * round;
    w[`mouthStretch${side}`] *= 1 - 0.85 * round;
    w[`eyeWide${side}`] *= 1 - w[`eyeBlink${side}`];
    w[`eyeSquint${side}`] *= 1 - w[`eyeBlink${side}`];
    w[`eyeLookDown${side}`] *= 1 - w[`eyeBlink${side}`];
    w[`eyeLookUp${side}`] *= 1 - w[`eyeBlink${side}`];
  }
  p.headYaw = clamp(p.headYaw, -0.62, 0.62);
  p.headPitch = clamp(p.headPitch, -0.35, 0.35);
  p.headRoll = clamp(p.headRoll, -0.2, 0.2);
  p.eyeYaw = clamp(p.eyeYaw, -0.45, 0.45);
  p.eyePitch = clamp(p.eyePitch, -0.3, 0.3);
  return p;
}
