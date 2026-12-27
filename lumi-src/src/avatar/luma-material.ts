import * as THREE from 'three';
import { TONE } from './photo-tone';
import { inject } from './skin-material';

export interface LumaZone { eyeL: THREE.Vector3; eyeR: THREE.Vector3; chinY: number; height: number; marks?: [number, number] }

/** 참고 사진(1672×941)에서 잰 자리. eyeGap은 두 눈 사이, nose·mouth는 눈높이에서 코끝·입술 틈까지의 픽셀 */
export const PHOTO = { eyeGap: 393, cx: 811, eyeY: 215, nose: 246, mouth: 475 } as const;
export const probe = { value: 0 };
/** 말하는 동안만 1에 가까워진다. 입술에 빛을 모아 입 모양이 읽히게 한다. 0이면 참고 사진 그대로다 */
export const talk = { value: 0 };
const CAM = 4.8; // 사진을 찍은 자리: 두 눈 사이의 4.8배 거리

let tone: THREE.DataTexture | null = null;
/** 사진의 넓은 명암만 남긴 작은 표(128×72). 무늬나 얼굴 그림은 들어 있지 않다 */
export function toneTexture(): THREE.DataTexture {
  if (!tone) { const raw = atob(TONE.data); tone = new THREE.DataTexture(Uint8Array.from(raw, (c) => c.charCodeAt(0)), TONE.w, TONE.h, THREE.RedFormat); tone.minFilter = tone.magFilter = THREE.LinearFilter; tone.needsUpdate = true; }
  return tone;
}

/** 코끝과 입술 틈이 참고 카메라에서 눈높이보다 몇 픽셀 아래에 보이는지 잰다 */
export function faceMarks(pos: ArrayLike<number>, mask: ArrayLike<number>, eyeL: THREE.Vector3, eyeR: THREE.Vector3): [number, number] {
  const ed = Math.max(1e-4, eyeL.x - eyeR.x), c = eyeL.clone().add(eyeR).multiplyScalar(0.5); let tip = -9, nose = 200, sum = 0, n = 0;
  for (let i = 0; i < pos.length / 3; i++) {
    const x = (pos[i * 3]! - c.x) / ed, y = (pos[i * 3 + 1]! - c.y) / ed, z = (pos[i * 3 + 2]! - c.z) / ed, d = (-y * CAM * PHOTO.eyeGap) / (CAM - z);
    if (Math.abs(x) < 0.12 && y < -0.2 && y > -0.9 && z > tip) { tip = z; nose = d; }
    if (mask[i * 4]! > 0.6 && Math.abs(x) < 0.2) { sum += d; n++; }
  }
  return [Math.max(80, nose), Math.max(nose + 60, n ? sum / n : 430)];
}

/** 빛 조각 홀로그램의 원본: 위에서 내려온 빛이 만드는 명암만 남긴 재질. 표정·뼈대 변형은 그대로 따른다. */
export function createLumaMaterial(kind: 'skin' | 'eye' | 'teeth' | 'dark', hasMask: boolean, radius = 1, zone?: LumaZone): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: kind === 'dark' ? '#050505' : '#ffffff', roughness: kind === 'skin' ? 0.52 : 0.2, metalness: 0, side: THREE.DoubleSide });
  mat.name = `luma-${kind}`; mat.envMapIntensity = 0;
  mat.onBeforeCompile = (s) => {
    s.uniforms['uR'] = { value: radius };
    s.uniforms['uEyeL'] = { value: zone?.eyeL ?? new THREE.Vector3(0, 99, 0) }; s.uniforms['uEyeR'] = { value: zone?.eyeR ?? new THREE.Vector3(0, 99, 0) };
    s.uniforms['uChin'] = { value: new THREE.Vector2(zone?.chinY ?? -99, zone?.height ?? 1) };
    s.uniforms['uMarks'] = { value: new THREE.Vector2(...(zone?.marks ?? [200, 430])) }; s.uniforms['uTone'] = { value: toneTexture() }; s.uniforms['uProbe'] = probe; s.uniforms['uTalk'] = talk;
    s.vertexShader = inject(s.vertexShader, '#include <common>', `${hasMask ? 'attribute vec4 _mask;' : ''} varying vec4 vMask; varying vec3 vRest, vRestN;`);
    s.vertexShader = inject(s.vertexShader, '#include <begin_vertex>', `vRest = position; vRestN = normal; vMask = ${hasMask ? '_mask' : 'vec4(0.0, 1.0, 0.0, 1.0)'};`);
    s.fragmentShader = inject(s.fragmentShader, '#include <common>', `varying vec4 vMask; varying vec3 vRest, vRestN; uniform float uR; uniform vec3 uEyeL, uEyeR; uniform vec2 uChin, uMarks; uniform sampler2D uTone; uniform float uProbe, uTalk;
      const float PX = ${PHOTO.eyeGap.toFixed(1)}, CX = ${PHOTO.cx.toFixed(1)}, EYE = ${PHOTO.eyeY.toFixed(1)}, NOSE = ${PHOTO.nose.toFixed(1)}, MOUTH = ${PHOTO.mouth.toFixed(1)};`);
    s.fragmentShader = inject(s.fragmentShader, '#include <opaque_fragment>', kind === 'skin' ? `
      float nv = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
      // 쉬는 얼굴을 참고 사진과 같은 카메라로 본 자리. 두 눈 사이가 1인 좌표라 고개를 돌려도 명암이 얼굴에 붙어 있다
      float ed = max(1e-4, uEyeL.x - uEyeR.x); vec3 e = (vRest - 0.5 * (uEyeL + uEyeR)) / ed; e.xy *= ${CAM.toFixed(2)} / (${CAM.toFixed(2)} - e.z);
      float down = -e.y * PX, py = down < uMarks.x ? down * mix(1.0, NOSE / uMarks.x, step(0.0, down)) : down < uMarks.y ? mix(NOSE, MOUTH, (down - uMarks.x) / (uMarks.y - uMarks.x)) : MOUTH + (down - uMarks.y);
      vec2 ph = vec2(CX + e.x * PX, EYE + py) / vec2(1672.0, 941.0);
      float tone = texture2D(uTone, vec2(ph.x, ph.y)).r; tone *= tone * 1.4;
      // 사진 위로 잘린 이마와 옆머리는 실제 3D 굴곡으로 잇는다
      float up = 1.0 - smoothstep(-0.12, 0.02, ph.y);
      tone *= mix(1.0, smoothstep(0.14, 0.72, nv) * (1.0 - 0.45 * smoothstep(0.55, 0.95, abs(e.x))), up);
      // 사진에서 비스듬히 보여 잴 수 없는 옆얼굴은 3D 굴곡의 옅은 빛으로 채운다
      float seen = max(smoothstep(0.30, 0.58, normalize(vRestN).z), 1.0 - smoothstep(0.42, 0.62, abs(e.x))) * (1.0 - smoothstep(0.84, 1.0, abs(e.x)));
      tone = mix(0.10 + 0.20 * smoothstep(0.25, 0.85, nv) * (0.55 + 0.45 * smoothstep(-0.2, 0.6, normalize(normal).y + 0.3)), tone, seen);
      tone = mix(tone, 0.13, smoothstep(0.97, 1.06, ph.y)); // 사진 아래로 잘린 목
      // 표정과 고개 방향이 만드는 변화: 지금 빛과 쉬는 얼굴 빛의 비율
      vec3 L = normalize(vec3(0.0, 0.72, 0.70)), n1 = normalize(normal), n0 = normalize(vRestN);
      float now = 0.30 + 0.70 * max(dot(n1, L), 0.0), was = 0.30 + 0.70 * max(dot(n0, L), 0.0);
      float l = tone * clamp(now / was, 0.45, 1.6) * min(1.0, smoothstep(0.04, 0.62, nv) / max(0.12, smoothstep(0.04, 0.62, n0.z)));
      l *= smoothstep(uChin.x - 0.42 * uChin.y, uChin.x - 0.14 * uChin.y, vRest.y);
      float lip = smoothstep(0.22, 0.70, vMask.x) * smoothstep(0.10, 0.45, nv), ring = smoothstep(0.02, 0.22, vMask.x) * (1.0 - lip);
      l = mix(l, l * 0.62, ring * uTalk); // 입술 둘레를 살짝 눌러 경계를 세운다
      l = mix(l, max(l * 0.8, 0.13 + 0.33 * smoothstep(-0.40, 0.35, normalize(normal).y)), lip * uTalk); // 위에서 온 빛: 윗입술은 어둡고 아랫입술은 밝다
      float inside = (1.0 - smoothstep(0.85, 1.15, abs(e.x))) * smoothstep(-1.75, -1.55, e.y);
      outgoingLight = vec3(l, 0.62 * inside * (1.0 - smoothstep(0.02, 0.14, l)), 0.0); // 초록 채널: 조각이 드물어지는 곳
      if (uProbe > 0.5) outgoingLight = vec3(ph, 1.0); // 명암표를 맞출 때만: 이 점이 사진의 어디인지` : kind === 'eye' ? `
      // 눈은 눈구멍의 어둠 속에서 아주 희미하게만 빛난다. 깜빡임과 시선이 읽히는 정도
      float r = length(vRest.xy) / (uR * 0.415), iris = (1.0 - smoothstep(0.92, 1.06, r)) * step(0.0, vRest.z);
      outgoingLight = vec3(0.012 + 0.105 * iris * exp(-r * r * 1.6), 0.62, 0.0);` : kind === 'dark' ? `
      outgoingLight = vec3(0.0, 1.0, 0.0);` : `
      outgoingLight = vec3(dot(outgoingLight, vec3(0.333)) * 0.10 + 0.05, 0.6, 0.0);`, 'before');
  };
  mat.customProgramCacheKey = () => `luma-${kind}-${hasMask}`;
  return mat;
}
