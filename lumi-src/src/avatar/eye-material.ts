import * as THREE from 'three';
import type { LookUniforms } from '../scene/look';
import { inject } from './skin-material';

/** 홍채·동공·하이라이트가 동심으로 놓이고 각막 굴절로 깊이가 느껴지는 눈. 안구 로컬 +Z가 정면이다. */
export function createEyeMaterial(look: LookUniforms, radius: number): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.09, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03 });
  mat.name = 'lumi-eye';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, look, { uEyeR: { value: radius } });
    s.vertexShader = inject(s.vertexShader, '#include <common>', `
      varying vec3 vEye; varying vec3 vEyeView; varying float vLidY;`);
    s.vertexShader = inject(s.vertexShader, '#include <begin_vertex>', `
      vEye = position;
      vEyeView = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz - position;
      vLidY = (modelMatrix * vec4(position, 0.0)).y;`);
    s.fragmentShader = inject(s.fragmentShader, '#include <common>', `
      varying vec3 vEye; varying vec3 vEyeView; varying float vLidY;
      uniform float uEyeR; uniform vec3 uGlow; uniform vec3 uIris;
      float eh(float n) { return fract(sin(n * 127.1) * 43758.5453); }
      float eno(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(eh(i), eh(i + 1.0), f); }`);
    s.fragmentShader = inject(s.fragmentShader, '#include <color_fragment>', `
      vec3 en = normalize(vEye); float irisR = uEyeR * 0.415; float planeZ = uEyeR * 0.86;
      vec3 rd = refract(-normalize(vEyeView), en, 1.0 / 1.336);
      vec2 q = vEye.xy + rd.xy * max(0.0, (vEye.z - planeZ) / max(0.15, -rd.z));
      float r = length(q) / irisR, front = step(0.0, vEye.z);
      float ang = atan(q.y, q.x);
      float px = fwidth(r) + 0.004;
      // 홍채 섬유: 각도 방향 잡음 두 겹
      float fib = eno(ang * 26.0 + 40.0) * 0.6 + eno(ang * 61.0 + r * 5.0 + 90.0) * 0.4;
      vec3 iris = mix(uIris * 0.30, uIris * 1.05, smoothstep(0.30, 0.86, r) * (0.55 + 0.75 * fib));
      iris *= 1.0 + 0.7 * (1.0 - smoothstep(-0.9, 0.3, q.y / irisR));           // 빛이 고이는 아래쪽
      float gold = 1.0 - smoothstep(0.0, 0.075, abs(r - 0.47 - 0.05 * fib));
      iris = mix(iris, vec3(0.80, 0.54, 0.29), gold * 0.55);
      iris *= 1.0 - 0.82 * smoothstep(0.80, 1.0, r);                    // 또렷한 바깥 테
      iris = mix(vec3(0.004, 0.008, 0.012), iris, smoothstep(0.335 - px, 0.36 + px, r));
      float inIris = (1.0 - smoothstep(0.97 - px, 1.045 + px, r)) * front;
      vec3 white = vec3(0.70, 0.785, 0.83) * (1.0 - 0.30 * smoothstep(1.2, 2.0, r));
      float lid = 1.0 - 0.66 * smoothstep(0.10, 0.52, vLidY / uEyeR) - 0.16 * (1.0 - smoothstep(-0.5, -0.15, vLidY / uEyeR));
      diffuseColor.rgb = mix(white, iris, inIris) * lid;
      float eyeIris = inIris * lid;`);
    s.fragmentShader = inject(s.fragmentShader, '#include <opaque_fragment>', `
      outgoingLight = outgoingLight * mix(0.45, 1.0, lid) + diffuseColor.rgb * eyeIris * 0.55 * smoothstep(0.33, 0.5, r);
      // 눈동자와 함께 돌지 않는 작은 하이라이트
      vec3 vn = normalize(normal);
      float hi = smoothstep(0.9935, 0.9965, dot(vn, normalize(vec3(-0.27, 0.30, 0.92))));
      float hi2 = smoothstep(0.9975, 0.9990, dot(vn, normalize(vec3(0.24, -0.20, 0.95))));
      outgoingLight += (hi * 1.15 + hi2 * 0.30) * vec3(0.86, 0.96, 1.0) * front * smoothstep(0.35, 0.8, lid);`, 'before');
  };
  mat.customProgramCacheKey = () => 'lumi-eye';
  return mat;
}
