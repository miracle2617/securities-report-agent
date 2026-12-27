import * as THREE from 'three';
import type { HeadMetrics } from '../avatar/driver';
import { clamp, smoothstep } from '../avatar/pose';
import { type Fiber, fiberGeometry, fiberMaterial } from './fibers';
import type { LookUniforms } from './look';
import { createRng } from './rng';

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
interface Path { p: THREE.Vector3[]; n: THREE.Vector3[] }

/** 옆으로 갈라 뒤로 넘긴 은청색 짧은 단발. 불투명한 속 볼륨 + 굵은 다발 + 가는 빛의 가닥. */
export class Hair {
  readonly group = new THREE.Group();
  private readonly lag = { value: new THREE.Vector3() };
  private readonly vel = new THREE.Vector3();
  private readonly fibers: THREE.Mesh;
  private readonly fiberIndex: number;
  private partStart = 0.98;
  private last = { yaw: 0, pitch: 0 };

  constructor(private readonly m: HeadMetrics, look: LookUniforms, px: THREE.IUniform<number>) {
    const rng = createRng(815);
    this.group.name = 'Hair';
    // 가르마가 이마 헤어라인에 닿는 각도를 두상마다 찾는다
    const d = new THREE.Vector3(); for (let a = 1.5; a > 0.3; a -= 0.02) { d.set(0, Math.cos(a), Math.sin(a)); if (m.center.y + d.y * m.radius(d) > this.hairlineY(0)) { this.partStart = a; break; } }
    this.group.add(this.cap());
    const clumps: { path: Path; width: number; seed: number; shade: number }[] = [];
    // 안쪽 층부터 바깥 층까지: 바깥일수록 가늘고 밝다
    for (const [count, lift, width, shade] of [[340, 0.0025, 0.0078, 0.6], [420, 0.0052, 0.0060, 0.85], [420, 0.0078, 0.0044, 1]] as const) {
      for (let i = 0; i < count; i++) {
        const path = this.grow(rng, i / count, lift);
        if (path) clumps.push({ path, width: width * (0.7 + rng() * 0.6), seed: rng(), shade: shade * (0.85 + rng() * 0.3) });
      }
    }
    const clump = new THREE.Mesh(this.ribbons(clumps), this.clumpMaterial(look));
    clump.name = 'HairVolume'; clump.castShadow = true; clump.frustumCulled = false;
    const strands: Fiber[] = [];
    for (let i = 0; i < 2600; i++) {
      const fly = rng() < 0.07, path = this.grow(rng, rng(), 0.0085 + rng() * 0.0045 + (fly ? 0.005 : 0), fly);
      if (path) strands.push({ points: path.p, width: 0.00011 + rng() * 0.00016, alpha: 0.25 + rng() * 0.75, seed: rng() });
    }
    const g = fiberGeometry(strands);
    this.fiberIndex = g.index!.count;
    this.fibers = new THREE.Mesh(g, fiberMaterial(look, {
      px, lag: this.lag, color: 'uHair',
      shade: `
        vec3 L = normalize(vec3(-0.45, 0.75, 0.5)); vec3 V = normalize(-vView);
        float tl = dot(vTan, L), tv = dot(vTan, V);
        float sp = pow(clamp(sqrt(1.0 - tl * tl) * sqrt(1.0 - tv * tv) - tl * tv, 0.0, 1.0), 26.0);
        float tip = smoothstep(0.72, 1.0, t);
        a *= (0.10 + 0.55 * sp + 0.42 * tip * (1.0 + uPulse)) * smoothstep(0.0, 0.05, t) * (1.0 - 0.75 * smoothstep(0.93, 1.0, t));`,
    }));
    this.fibers.name = 'HairStrands'; this.fibers.renderOrder = 6; this.fibers.frustumCulled = false;
    this.group.add(clump, this.fibers);
  }

  /** 피부 바깥 표면까지의 거리 */
  private surface(d: THREE.Vector3, lift: number): number { return this.m.radius(d) + lift; }

  private hairlineY(azimuth: number): number {
    const { browY, crownY, chinY } = this.m, up = crownY - browY, a = Math.abs(azimuth), h = crownY - chinY;
    const front = browY + up * 0.53 - 0.08 * up * smoothstep(0.1, 0.7, a);
    const temple = browY + up * 0.06, back = chinY + h * 0.30;
    if (a < 1.25) return front + (temple - front) * smoothstep(0.62, 1.2, a);
    return temple + (back - temple) * smoothstep(1.62, 2.05, a);
  }

  /** 뿌리에서 시작해 빗은 방향과 중력을 따라 두상 위를 흐르는 한 가닥 */
  private grow(rng: () => number, along: number, lift: number, fly = false): Path | null {
    const { center: C, crownY, chinY, browY } = this.m, h = crownY - chinY;
    const partX = 0.105 * h, d = new THREE.Vector3();
    let side: number;
    for (let tries = 0; ; tries++) {
      if (tries > 40) return null;
      // 절반은 가르마를 따라, 절반은 두피 전체에 심는다
      if (along < 0.52) {
        const t = rng(), ang = this.partStart - t * (this.partStart + 0.77); // 이마 헤어라인에서 정수리 뒤까지
        side = rng() < 0.62 ? -1 : 1;
        d.set((partX * (1 - 0.5 * t) + side * (rng() - 0.35) * 0.003) / (0.5 * h), Math.cos(ang), Math.sin(ang)).normalize();
      } else {
        const az = (rng() * 2 - 1) * Math.PI, el = rng();
        d.set(Math.sin(az) * Math.sqrt(1 - el * el), el * 1.25 - 0.42, Math.cos(az) * Math.sqrt(1 - el * el)).normalize();
        side = d.x > partX / (0.5 * h) * clamp(d.y, 0, 1) ? 1 : -1;
      }
      const y = C.y + d.y * this.m.radius(d), az = Math.atan2(d.x, d.z);
      if (y > this.hairlineY(az) + rng() * 0.004) break;
    }
    const pts: THREE.Vector3[] = [], nrm: THREE.Vector3[] = [], p = d.clone().multiplyScalar(this.surface(d, 0.0022)).add(C), v = new THREE.Vector3(), n = new THREE.Vector3(), want = new THREE.Vector3();
    const wave = rng() * 6.28, bend = (rng() - 0.5) * 0.34, ds = 0.0088, endY = chinY + h * (0.085 + 0.09 * rng());
    const flick = 0.25 + rng() * 0.35;
    let len = 0;
    for (let i = 0; i < 44; i++) {
      n.subVectors(p, C); const r = n.length(); n.divideScalar(r);
      pts.push(p.clone()); nrm.push(n.clone());
      const top = clamp(n.y, 0, 1), front = clamp(n.z + 0.35, 0, 1.2);
      const guard = smoothstep(-0.1, 0.5, n.z) * smoothstep(browY + 0.24 * h, browY + 0.06 * h, p.y); // 얼굴을 가리지 않게 뒤로 민다
      want.set(0, 0, 0)
        .addScaledVector(X, side * ((0.95 * top + 0.12) * smoothstep(-0.75, 0.15, n.z) + bend * 0.5))
        .addScaledVector(Z, -(0.58 * front + 0.14 + 1.9 * guard) + bend * 0.5 * top)
        .addScaledVector(Y, -(0.22 + 1.25 * (1 - top)));
      want.addScaledVector(X, 0.10 * Math.sin(len * 55 + wave));
      const left = p.y - endY, tipZone = smoothstep(0.045, 0.0, left);
      const side2 = Math.abs(n.x);
      // 끝은 뒤로 휘며 목 쪽으로 감긴다
      want.addScaledVector(Z, -tipZone * flick * 0.9 * side2).addScaledVector(n, -tipZone * (fly ? -0.5 : 0.45));
      want.addScaledVector(n, -want.dot(n) * (1 - 0.85 * tipZone)).normalize();
      if (i === 0) v.copy(want).addScaledVector(n, 0.35).normalize(); else v.lerp(want, 0.42).normalize();
      p.addScaledVector(v, ds); len += ds;
      n.subVectors(p, C); const rr = n.length(); n.divideScalar(rr);
      const grown = smoothstep(0, 0.045, len), crown = 0.0055 * clamp(n.y, 0, 1) * smoothstep(-0.9, 0.2, n.z + 0.5);
      const min = this.surface(n, 0.0026 + grown * (lift + crown + 0.004 * smoothstep(0.3, 0.9, side2)));
      const soft = n.y < -0.1 ? smoothstep(-0.1, -0.5, n.y) : 0; // 귀 아래에서는 표면에 달라붙지 않고 떨어진다
      if (rr < min) p.copy(n).multiplyScalar(min).add(C); else p.copy(n).multiplyScalar(rr + (min - rr) * 0.35 * (1 - soft)).add(C);
      if (p.y < endY || (n.z > 0.62 && p.y < browY)) break;
    }
    return pts.length > 5 ? resample(pts, nrm, 15) : null;
  }

  private cap(): THREE.Mesh {
    const W = 72, H = 40, pos: number[] = [], nor: number[] = [], idx: number[] = [], on: number[] = [], d = new THREE.Vector3(), C = this.m.center;
    for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) {
      const az = (x / W) * Math.PI * 2 - Math.PI, el = (y / H) * 2.3; d.set(Math.sin(az) * Math.sin(el), Math.cos(el), Math.cos(az) * Math.sin(el));
      const r = this.surface(d, 0), yy = C.y + d.y * r, edge = this.hairlineY(az), under = smoothstep(edge - 0.001, edge + 0.012, yy);
      d.toArray(nor, nor.length); C.clone().addScaledVector(d, r - 0.004 + 0.0052 * under).toArray(pos, pos.length); on.push(under);
      if (y < H && x < W) { const a = y * (W + 1) + x; idx.push(a, a + W + 1, a + 1, a + 1, a + W + 1, a + W + 2); }
    }
    // 얼굴 쪽 면은 아예 만들지 않는다
    const kept: number[] = []; for (let i = 0; i < idx.length; i += 3) if (on[idx[i]!]! + on[idx[i + 1]!]! + on[idx[i + 2]!]! > 0.2) kept.push(idx[i]!, idx[i + 1]!, idx[i + 2]!);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(kept);
    const mat = new THREE.MeshStandardMaterial({ color: '#1f3743', roughness: 0.75, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, mat); mesh.name = 'HairCap'; mesh.frustumCulled = false; return mesh;
  }

  private ribbons(list: { path: Path; width: number; seed: number; shade: number }[]): THREE.BufferGeometry {
    const pos: number[] = [], nor: number[] = [], tan: number[] = [], data: number[] = [], idx: number[] = [];
    const t = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3();
    for (const { path: { p, n }, width, seed, shade } of list) {
      const start = pos.length / 3;
      p.forEach((c, i) => {
        const k = i / (p.length - 1);
        t.subVectors(p[Math.min(p.length - 1, i + 1)]!, p[Math.max(0, i - 1)]!).normalize(); b.crossVectors(t, n[i]!).normalize();
        const w = width * (0.16 + 0.84 * smoothstep(0, 0.2, k)) * (1 - 0.88 * smoothstep(0.62, 1, k));
        for (const s of [-1, 0, 1]) { // 가운데를 살짝 띄워 다발이 둥글어 보인다
          q.copy(c).addScaledVector(b, s * w).addScaledVector(n[i]!, s === 0 ? w * 0.26 : 0).toArray(pos, pos.length);
          q.copy(n[i]!).addScaledVector(b, s * 0.55).normalize().toArray(nor, nor.length); t.toArray(tan, tan.length); data.push(s, k, seed, shade);
        }
        if (i < p.length - 1) { const a = start + i * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); }
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('aTan', new THREE.Float32BufferAttribute(tan, 3)); g.setAttribute('aData', new THREE.Float32BufferAttribute(data, 4)); g.setIndex(idx); return g;
  }

  private clumpMaterial(look: LookUniforms): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: { ...look, uLag: this.lag }, side: THREE.DoubleSide,
      vertexShader: `
        attribute vec3 aTan; attribute vec4 aData; uniform vec3 uLag;
        varying vec3 vN, vT, vV; varying vec4 vD; varying float vUp;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position + uLag * aData.y * aData.y, 1.0);
          vN = normalMatrix * normal; vT = normalMatrix * aTan; vV = -mv.xyz; vD = aData; vUp = normal.y; gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uHair, uGlow; uniform float uPulse;
        varying vec3 vN, vT, vV; varying vec4 vD; varying float vUp;
        float h1(float n) { return fract(sin(n * 91.345) * 47453.545); }
        float lobe(vec3 T, vec3 L, vec3 V, float shift, float e, vec3 N) {
          vec3 t = normalize(T + N * shift); float a = dot(t, L), b = dot(t, V);
          return pow(clamp(sqrt(1.0 - a * a) * sqrt(max(0.0, 1.0 - b * b)) - a * b, 0.0, 1.0), e);
        }
        void main() {
          vec3 N = normalize(vN), T = normalize(vT), V = normalize(vV);
          // 다발 안의 가는 결. 멀어지면 평균값으로 풀린다
          float s = vD.x * 7.0 + vD.z * 57.0, i = floor(s), f = fract(s), w = fwidth(s);
          float grain = mix(mix(h1(i), h1(i + 1.0), smoothstep(0.2, 0.8, f)), 0.5, smoothstep(0.4, 1.2, w));
          vec3 K = normalize(vec3(-0.45, 0.75, 0.5)), R = normalize(vec3(0.75, 0.25, -0.62)), R2 = normalize(vec3(-0.85, 0.2, -0.5));
          float dif = clamp(dot(N, K) * 0.55 + 0.45, 0.0, 1.0);
          float sh = (grain - 0.5) * 0.16;
          float s1 = lobe(T, K, V, -0.06 + sh, 60.0, N), s2 = lobe(T, K, V, 0.12 + sh, 14.0, N);
          float rim = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.4);
          float back = pow(clamp(dot(N, R), 0.0, 1.0), 1.6) + pow(clamp(dot(N, R2), 0.0, 1.0), 1.6) * 0.8;
          vec3 base = mix(uHair * vec3(0.10, 0.145, 0.175), uHair * vec3(0.34, 0.42, 0.46), grain * 0.7 + 0.3 * vD.y);
          float depth = vD.w * mix(0.55, 1.0, 1.0 - abs(vD.x) * 0.6);
          vec3 c = base * (0.16 + 0.95 * dif * dif) * depth;
          c += uHair * (s1 * 0.36 + s2 * 0.17) * (0.35 + grain) * depth * clamp(dif * 1.3, 0.0, 1.0);
          c += uGlow * (rim * 0.26 + back * 0.36) * (0.45 + 0.8 * grain) * depth;
          c += uHair * smoothstep(0.78, 1.0, vD.y) * 0.10 * (1.0 + uPulse);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
  }

  /** 보이는 가닥 수 비율(0~1). 가닥은 무작위 순서라 일부만 그려도 고르게 줄어든다. */
  setDensity(k: number): void { this.fibers.geometry.setDrawRange(0, Math.floor((this.fiberIndex * k) / 84) * 84); }

  /** 머리 회전의 반대쪽으로 끝부분만 조금 늦게 따라오게 한다. */
  update(dt: number, yaw: number, pitch: number): void {
    const s = Math.min(dt, 0.05), vy = clamp((yaw - this.last.yaw) / Math.max(dt, 1e-3), -3, 3), vp = clamp((pitch - this.last.pitch) / Math.max(dt, 1e-3), -3, 3);
    this.last = { yaw, pitch };
    const L = this.lag.value;
    this.vel.x += (-vy * 0.55 - L.x * 95 - this.vel.x * 11) * s; this.vel.y += (vp * 0.18 - L.y * 95 - this.vel.y * 11) * s;
    L.addScaledVector(this.vel, s); L.clampLength(0, 0.012);
  }
  reset(): void { this.lag.value.set(0, 0, 0); this.vel.set(0, 0, 0); }
}

function resample(p: THREE.Vector3[], n: THREE.Vector3[], count: number): Path {
  const out: Path = { p: [], n: [] };
  for (let i = 0; i < count; i++) {
    const u = (i / (count - 1)) * (p.length - 1), k = Math.min(p.length - 2, Math.floor(u)), f = u - k;
    const p0 = p[Math.max(0, k - 1)]!, p1 = p[k]!, p2 = p[k + 1]!, p3 = p[Math.min(p.length - 1, k + 2)]!;
    const cr = (a: number, b: number, c: number, d: number): number => 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f);
    out.p.push(new THREE.Vector3(cr(p0.x, p1.x, p2.x, p3.x), cr(p0.y, p1.y, p2.y, p3.y), cr(p0.z, p1.z, p2.z, p3.z)));
    out.n.push(n[k]!.clone().lerp(n[k + 1]!, f).normalize());
  }
  return out;
}
