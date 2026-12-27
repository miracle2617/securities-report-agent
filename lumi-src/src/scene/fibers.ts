import * as THREE from 'three';
import type { LookUniforms } from './look';

export interface Fiber { points: THREE.Vector3[]; width: number; alpha: number; seed: number; /** 0이면 기본색, 1이면 금빛 */ gold?: number }

/** 카메라를 향하는 가는 빛의 실. 한 버퍼에 모아 그리고, 1픽셀보다 가늘면 굵기 대신 투명도를 낮춘다. */
export function fiberGeometry(fibers: Fiber[]): THREE.BufferGeometry {
  const verts = fibers.reduce((s, f) => s + f.points.length * 2, 0), tris = fibers.reduce((s, f) => s + (f.points.length - 1) * 6, 0);
  const pos = new Float32Array(verts * 3), tan = new Float32Array(verts * 3), data = new Float32Array(verts * 4), gold = new Float32Array(verts), width = new Float32Array(verts), idx = new Uint32Array(tris);
  let v = 0, i = 0; const t = new THREE.Vector3();
  for (const f of fibers) f.points.forEach((p, k) => {
    const n = f.points.length;
    t.subVectors(f.points[Math.min(n - 1, k + 1)]!, f.points[Math.max(0, k - 1)]!).normalize();
    for (const side of [-1, 1]) {
      p.toArray(pos, v * 3); t.toArray(tan, v * 3);
      data.set([side, k / (n - 1), f.alpha, f.seed], v * 4); gold[v] = f.gold ?? 0; width[v] = f.width; v++;
    }
    if (k < n - 1) { const a = v - 2; idx.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], i); i += 6; }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aTan', new THREE.BufferAttribute(tan, 3));
  g.setAttribute('aData', new THREE.BufferAttribute(data, 4)); g.setAttribute('aGold', new THREE.BufferAttribute(gold, 1));
  g.setAttribute('aWidth', new THREE.BufferAttribute(width, 1)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

export interface FiberOptions {
  /** 화면 1픽셀의 크기(거리 1m 기준). 스테이지가 갱신한다. */
  px: THREE.IUniform<number>;
  lag?: THREE.IUniform<THREE.Vector3>;
  /** 정점 셰이더에서 위치 p를 더 움직이는 코드 */
  move?: string;
  /** 조각 셰이더에서 밝기 a를 바꾸는 코드. t: 0~1, seed */
  shade?: string;
  /** 색을 고르는 코드. 기본은 uGlow */
  color?: string;
  uniforms?: Record<string, THREE.IUniform>;
}

export function fiberMaterial(look: LookUniforms, o: FiberOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...look, uPx: o.px, uLag: o.lag ?? { value: new THREE.Vector3() }, ...o.uniforms },
    transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `
      attribute vec3 aTan; attribute vec4 aData; attribute float aGold; attribute float aWidth;
      uniform float uPx, uTime, uPulse; uniform vec3 uLag;
      varying float vT, vA, vSeed, vGold, vS; varying vec3 vP, vTan, vView;
      void main() {
        vec3 p = position; float t = aData.y, seed = aData.w;
        p += uLag * t * t;
        ${o.move ?? ''}
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vec3 tv = normalize(normalMatrix * aTan);
        vec3 sideV = normalize(cross(tv, mv.xyz) + vec3(1e-6));
        float px = -mv.z * uPx, hw = max(aWidth, px * 0.62);
        mv.xyz += sideV * aData.x * hw;
        vT = t; vSeed = seed; vGold = aGold; vS = aData.x; vA = aData.z * min(1.0, aWidth / hw); vP = position; vTan = tv; vView = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uGlow, uHair; uniform float uTime, uPulse; ${Object.keys(o.uniforms ?? {}).map((k) => `uniform float ${k};`).join(' ')}
      varying float vT, vA, vSeed, vGold, vS; varying vec3 vP, vTan, vView;
      void main() {
        float t = vT, seed = vSeed, a = vA * (1.0 - vS * vS * 0.55);
        ${o.shade ?? ''}
        vec3 c = mix(${o.color ?? 'uGlow'}, vec3(0.906, 0.647, 0.374), vGold);
        gl_FragColor = vec4(c * a, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
