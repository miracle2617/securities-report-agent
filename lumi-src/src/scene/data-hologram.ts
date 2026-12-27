import * as THREE from 'three';
import type { LookUniforms } from './look';

/** 참고 사진(refs/LUMI_DataHologram.png, 1672×941)에서 잰 치수. 모든 무늬는 이 단위로 그린다. */
export const REF = { height: 941, halfWidth: 502, pitch: 30.8 } as const;

/**
 * 살아 움직이는 3D 얼굴을 먼저 작은 버퍼에 밝기로 그리고,
 * 그 밝기로 세로 줄기 위의 가로 빛 조각을 켠다. 조각은 화면 해상도와 상관없이 또렷하게 계산된다.
 */
export class DataHologram {
  readonly target: THREE.WebGLRenderTarget;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly mat: THREE.ShaderMaterial;

  constructor(look: LookUniforms) {
    this.target = new THREE.WebGLRenderTarget(1024, 576, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.mat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        ...look, tFace: { value: this.target.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uUnit: { value: 1 }, uCy: { value: 0 },
        uBright: { value: 1 }, uListen: { value: 0 }, uEnergy: { value: 0 }, uShift: { value: 0 }, uDetail: { value: 1 }, uFlow: { value: 1 },
      },
      vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: FRAG,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); quad.frustumCulled = false; this.scene.add(quad);
  }

  /** unit: 화면 1픽셀이 참고 사진의 몇 픽셀인지. cy: 기준 원점의 화면 세로 위치(0~1) */
  setSize(w: number, h: number, unit: number): void {
    this.mat.uniforms['uRes']!.value.set(w, h); this.mat.uniforms['uUnit']!.value = unit;
    const th = Math.min(768, Math.max(360, Math.round(h * 0.7))); this.target.setSize(Math.max(64, Math.round((th * w) / h)), th);
  }
  setDetail(k: number): void { this.mat.uniforms['uDetail']!.value = k; }
  update(dt: number, s: { listen: number; speak: number; brightness: number; shift: number }): void {
    const u = this.mat.uniforms, k = (tau: number): number => 1 - Math.exp(-dt / tau);
    u['uListen']!.value += (s.listen - u['uListen']!.value) * k(0.18); u['uEnergy']!.value += (s.speak - u['uEnergy']!.value) * k(0.06);
    u['uBright']!.value = s.brightness; u['uShift']!.value = s.shift;
  }
  render(r: THREE.WebGLRenderer): void { r.render(this.scene, this.camera); }
  dispose(): void { this.target.dispose(); this.mat.dispose(); (this.scene.children[0] as THREE.Mesh).geometry.dispose(); }
}

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tFace; uniform vec2 uRes; uniform float uUnit, uTime, uBright, uListen, uEnergy, uShift, uDetail; uniform vec3 uGlow;
const float R = ${REF.halfWidth.toFixed(1)}, PITCH = ${REF.pitch.toFixed(1)};

float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + 1.0), f.x), f.y); }

// 얼굴 밝기: p는 참고 사진 단위(중앙이 0,0 / 위가 +)
vec2 face2(vec2 p, float lod) { return textureLod(tFace, p / uUnit / uRes + 0.5, lod).rg; }
float face(vec2 p, float lod) { return textureLod(tFace, p / uUnit / uRes + 0.5, lod).r; }

// 가장자리를 픽셀 너비로 부드럽게 자른 사각형
float box(vec2 d, vec2 half_, float aa) { vec2 q = clamp((half_ - abs(d)) / aa + 0.5, 0.0, 1.0); return q.x * q.y; }

/** 조각의 깜빡임: 저마다 다른 때에 천천히 켜지고 꺼진다 */
float life(float seed) { float t = uTime * (0.10 + 0.22 * fract(seed * 7.3)) + seed * 17.0; float f = fract(t); return smoothstep(0.0, 0.12, f) * (1.0 - smoothstep(0.80, 1.0, f)); }

/** 볼 옆과 턱 아래로 흐르는 주름 빛 */
float folds(vec2 p) {
  float x = p.x, y = p.y, m = 0.0;
  m += exp(-pow((y + 272.0 - (x - 282.0) * 1.50) / 17.0, 2.0)) * smoothstep(265.0, 300.0, x) * (1.0 - smoothstep(390.0, 440.0, x));
  m += exp(-pow((y + 392.0 - (x - 240.0) * 0.27) / 15.0, 2.0)) * smoothstep(225.0, 260.0, x) * (1.0 - smoothstep(400.0, 440.0, x)) * 0.8;
  m += exp(-pow((y + 105.0 + (x + 476.0) * 0.62) / 13.0, 2.0)) * smoothstep(-490.0, -455.0, x) * (1.0 - smoothstep(-290.0, -235.0, x)) * 0.8;
  m += exp(-pow((y + 330.0 + (x + 470.0) * 0.22) / 14.0, 2.0)) * smoothstep(-485.0, -450.0, x) * (1.0 - smoothstep(-310.0, -260.0, x)) * 0.7;
  return m * 1.35;
}

/** 흩어진 가로 조각 한 겹. cell: 칸 크기, sz: 조각 크기 범위 */
vec2 dashes(vec2 p, vec2 cell, vec4 sz, float seed, float gain, float snap, float aa) {
  vec2 acc = vec2(0.0); float row = floor(p.y / cell.y), sh = h12(vec2(row, seed)) * cell.x, cx = floor((p.x + sh) / cell.x);
  for (float k = -1.0; k <= 1.0; k += 1.0) {
    vec2 id = vec2(cx + k, row) + seed * 131.0; vec2 a = h22(id), b = h22(id + 71.7);
    vec2 c = vec2((cx + k + 0.15 + 0.7 * a.x) * cell.x - sh, (row + 0.5 + (a.y - 0.5) * 0.35) * cell.y);
    float mid = (floor((c.x + 8.0) / PITCH) + 0.5) * PITCH - 13.1; if (a.y < snap) c.x = mid + (a.x - 0.5) * 9.0; // 대부분의 조각은 줄기 위에 얹혀 있다
    float s = abs(c.x) / R; if (s > 1.0 + 0.012 * b.y) continue;
    vec2 fv = face2(c, 1.6); float f = clamp(fv.x, 0.0, 1.3), edge = smoothstep(0.76, 0.985, s);
    float wave = uListen * 0.30 * smoothstep(0.75, 1.0, sin(length(c - vec2(0.0, -300.0)) * 0.021 - uTime * 4.6));
    float fo = folds(c), prob = 0.34 + 1.05 * f + 0.46 * edge + 0.85 * fo + wave; prob *= 1.0 - 0.74 * clamp(fv.y, 0.0, 1.0);
    if (b.x > prob * gain) continue;
    vec2 q = h22(id + 13.1);
    vec2 hs = 0.5 * vec2(mix(sz.x, sz.y, q.x * q.x) * mix(1.0, 0.68, edge), mix(sz.z, sz.w, q.y));
    float lum = (0.22 + 1.62 * b.y * b.y * b.y + 0.40 * fo + 0.12 * edge) * mix(0.86, 1.12, clamp(f * 1.8 + edge * 0.55, 0.0, 1.0)) * mix(1.0, 0.40, clamp(fv.y, 0.0, 1.0)) * mix(0.35, 1.0, life(a.x + b.y));
    acc.x += box(p - c, hs, aa) * lum * (0.72 + 0.28 * box(p - c, hs * vec2(0.8, 0.5), aa));
    acc.y += exp(-dot((p - c) / (hs + 5.0), (p - c) / (hs + 5.0)) * 1.4) * lum; // 조각 둘레의 옅은 번짐
  }
  return acc;
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) * uUnit; float aa = max(uUnit, 0.9);
  float s = abs(p.x) / R, sx = p.x / R;

  // 배경: 왼쪽 위는 검고 오른쪽 아래로 가로로 번진 남색 빛
  vec2 q = p / 941.0;
  float streak = vn(vec2(q.x * 1.3 + 3.0, q.y * 9.0 - q.x * 1.4)) * 0.6 + vn(vec2(q.x * 2.1 + 9.0, q.y * 21.0 - q.x * 2.6)) * 0.4;
  float side = smoothstep(0.50, 0.95, abs(q.x)) , low = (1.0 - smoothstep(-0.42, 0.42, q.y + (q.x > 0.0 ? 0.0 : 0.16)));
  float bg = 0.02 + 1.25 * smoothstep(0.34, 0.78, streak) * low * mix(0.45, 1.0, step(0.0, q.x)) * (1.0 - smoothstep(0.55, 1.05, abs(q.x)));

  float body = 1.0 - smoothstep(0.985, 1.004, s + 0.018 * (h12(vec2(floor(p.y / 4.7), 3.0)) - 0.4)), edgeFall = 1.0 - smoothstep(0.80, 1.0, s);
  // 세로 줄기: 밝은 띠 20 + 어두운 틈 10.8
  float cu = (p.x + 8.0 + uShift) / PITCH, col = floor(cu), fu = fract(cu) * PITCH, cj = h12(vec2(col, 11.0));
  float strip = smoothstep(0.0, aa, fu - 0.4) * (1.0 - smoothstep(0.0, aa, fu - 20.6 - cj * 1.4));
  float tone3 = face(p, 3.0), gap = mix(mix(0.62, 0.40, smoothstep(0.05, 0.45, tone3)), 1.0, strip) * (0.92 + 0.12 * cj);
  // 줄기 안의 희미한 세로 결
  gap *= 1.0 - 0.10 * step(0.5, h12(vec2(floor(p.x / 5.13), 5.0)));

  // 촘촘한 바탕 타일: 크기가 다른 세 겹. 칸 가운데의 얼굴 밝기를 쓴다
  float lum = 0.0, wsum = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i); vec2 cell = i == 0 ? vec2(10.3, 3.1) : i == 1 ? vec2(19.6, 4.7) : vec2(5.2, 2.35);
    float row = floor(p.y / cell.y), off = h12(vec2(row, 40.0 + fi)) * cell.x; vec2 id = vec2(floor((p.x + off) / cell.x), row);
    vec2 c = vec2((id.x + 0.5) * cell.x - off, (row + 0.5) * cell.y);
    float n = h12(id + 200.0 * fi), tw = 0.5 + 0.5 * sin(uTime * (0.5 + 1.6 * n) + n * 60.0);
    float f = face(c, 1.0); float v = f * (0.45 + 0.95 * n * mix(0.75, 1.0, tw)); lum += v; wsum = max(wsum, v);
  }
  lum = mix(lum / 3.0, wsum, 0.42);
  float soft = face(p, 3.0), wide = face(p, 5.0);
  float base = mix(lum * 0.55 + soft * 0.42, soft * 1.05 + lum * 0.28, smoothstep(0.40, 0.85, soft)) * gap;                // 아주 밝은 곳은 결이 녹아 매끈한 빛줄기가 된다
  // 원통 전체에 깔린 옅은 빛
  float amb = (0.105 + 0.070 * vn(vec2(p.x * 0.012, p.y * 0.018 + 4.0)) + 0.05 * edgeFall * (1.0 - smoothstep(-0.5, -0.1, q.y))) * mix(0.62, 1.0, strip) * mix(0.72, 1.0, edgeFall);
  float t1 = h12(vec2(floor((p.x + h12(vec2(floor(p.y / 3.6), 7.0)) * 14.0) / 14.0), floor(p.y / 3.6)));
  float t2 = h12(vec2(floor((p.x + h12(vec2(floor(p.y / 2.4), 9.0)) * 6.0) / 6.0), floor(p.y / 2.4)) + 31.0);
  amb *= (0.56 + 0.58 * t1 + 0.34 * t2) * (1.0 - 0.58 * clamp(face2(p, 1.5).y, 0.0, 1.0));
  float L = base + amb + 0.13 * folds(p) * strip * t1;

  vec2 d = dashes(p, vec2(25.0, 5.3), vec4(5.0, 22.0, 2.0, 3.6), 1.0, 0.74, 0.55, aa);
  d += dashes(p, vec2(13.0, 4.3), vec4(3.0, 10.0, 1.8, 3.0), 2.0, 0.74 * uDetail, 0.0, aa) * 0.80;
  d += dashes(p, vec2(43.0, 8.7), vec4(9.0, 22.0, 3.0, 4.6), 3.0, 0.52, 0.8, aa);
  d += dashes(p, vec2(PITCH, 4.7), vec4(9.0, 21.0, 1.8, 3.6), 4.0, 1.25 * smoothstep(0.03, 0.26, tone3), 1.0, aa) * vec2(0.66, 0.4) * uDetail; // 볼·이마에 겹겹이 쌓이는 조각
  d.x *= mix(mix(0.62, 0.42, smoothstep(0.05, 0.4, tone3)), 1.0, max(strip, smoothstep(0.80, 0.95, s))); // 틈 위에서는 조각도 어두워진다
  L = (L + d.x * 1.06) * body + d.x * 1.06 * (1.0 - body) + d.y * 0.055;
  L += (soft * 0.10 + wide * 0.09) * mix(0.35, 1.0, body);        // 밝은 곳의 은은한 번짐
  L *= uBright * (1.0 + 0.10 * uEnergy * smoothstep(0.25, 0.8, soft + 0.3));
  L = max(L, 0.0); L = L < 0.52 ? L : 1.0 - 0.48 * exp(-(L - 0.52) / 0.48); // 겹친 조각도 저마다 밝기 차이가 남는다

  // 사진의 색 단계: 남색 → 청회색 → 흰빛. 색을 바꾸면 중간 단계의 색만 바뀐다
  vec3 g = uGlow / max(max(uGlow.r, uGlow.g), uGlow.b);
  vec3 c0 = vec3(0.0, 0.006, 0.020), c1 = mix(vec3(0.30), g, 0.92) * vec3(0.066, 0.158, 0.186), c2 = mix(vec3(1.0), g, 0.62) * vec3(0.42, 0.53, 0.545), ch = mix(vec3(1.0), g, 0.40) * vec3(0.79, 0.86, 0.88), c3 = mix(vec3(1.0), g, 0.02);
  vec3 c = L < 0.12 ? mix(c0, c1, L / 0.12) : L < 0.48 ? mix(c1, c2, (L - 0.12) / 0.36) : L < 0.78 ? mix(c2, ch, (L - 0.48) / 0.30) : mix(ch, c3, (L - 0.78) / 0.22);
  vec3 bc = mix(vec3(0.0, 0.004, 0.018), mix(vec3(0.3), g, 0.9) * vec3(0.070, 0.265, 0.36), bg) * (0.35 + 0.65 * side + 0.2);
  c = mix(bc * uBright, c, body) + (1.0 - body) * (c * smoothstep(0.03, 0.4, d.x) + vec3(0.02, 0.05, 0.075) * exp(-max(0.0, s - 1.0) * 14.0));
  c += body * vec3(0.012, 0.050, 0.100) * (1.0 - smoothstep(-0.52, -0.34, q.y)) * (1.0 - s * 0.7) * mix(vec3(0.6), g * 1.05, 0.8);
  c += (h12(gl_FragCoord.xy + 0.5) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}`;
