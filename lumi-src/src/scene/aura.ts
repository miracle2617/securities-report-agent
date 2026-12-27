import * as THREE from 'three';
import type { HeadMetrics } from '../avatar/driver';
import { smoothstep } from '../avatar/pose';
import { type Fiber, fiberGeometry, fiberMaterial } from './fibers';
import type { LookUniforms } from './look';
import { createRng } from './rng';

export interface AuraState { listen: number; speak: number; talk?: number }

/** 배경, 투명 칼라, 발광 받침, 뒤쪽 궤도와 입자. 얼굴 앞에는 아무것도 지나가지 않는다. */
export class Aura {
  readonly group = new THREE.Group();
  private readonly listen = { value: 0 };
  private readonly energy = { value: 0 };
  private readonly particles: THREE.Points;
  private readonly particleCount = 260;

  /** headAt: 머리 노드의 세계 좌표 */
  constructor(m: HeadMetrics, headAt: THREE.Vector3, look: LookUniforms, px: THREE.IUniform<number>, private readonly motion: { value: number }) {
    const rng = createRng(4242), h = m.crownY - m.chinY, chin = headAt.y + m.chinY;
    this.group.name = 'Aura';
    this.group.add(this.backdrop(look));
    this.group.add(this.collar(look, headAt, chin, h));

    // 받침 타원: 동심 고리 여러 겹
    const baseY = chin - h * 0.50, cz = headAt.z - 0.005, rings: Fiber[] = [];
    for (let i = 0; i < 9; i++) {
      const r = 0.052 + i * 0.0165 + (i > 5 ? (i - 5) * 0.006 : 0), pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 128; k++) { const a = (k / 128) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, baseY + Math.sin(a * 2 + i) * 0.0004, cz + Math.sin(a) * r * 0.62)); }
      rings.push({ points: pts, width: i === 4 ? 0.0009 : 0.00028, alpha: i === 4 ? 1.1 : 0.42 - i * 0.03, seed: i / 9 });
    }
    const base = new THREE.Mesh(fiberGeometry(rings), fiberMaterial(look, {
      px, uniforms: { uListen: this.listen, uEnergy: this.energy },
      move: 'p.y += uListenV * 0.0032 * sin(seed * 34.0 - uTime * 5.2);',
      shade: 'a *= 0.72 + uListen * (0.35 + 0.65 * (0.5 + 0.5 * sin(seed * 34.0 - uTime * 5.2))) + uEnergy * 0.1;',
    }));
    const bm = base.material; bm.uniforms['uListenV'] = this.listen; bm.vertexShader = bm.vertexShader.replace('uniform vec3 uLag;', 'uniform vec3 uLag; uniform float uListenV;');
    base.name = 'Base'; base.renderOrder = 4;

    // 받침 가운데의 부드러운 빛
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.34), new THREE.ShaderMaterial({
      uniforms: { ...look, uListen: this.listen }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vU; void main(){ vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uGlow; uniform float uListen; varying vec2 vU; void main(){ float d = length(vU); float a = pow(max(0.0, 1.0 - d), 2.6) * (0.30 + 0.12 * uListen); gl_FragColor = vec4(uGlow * a, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    }));
    glow.rotation.x = -Math.PI / 2; glow.position.set(0, baseY - 0.001, cz); glow.renderOrder = 3;

    // 어깨에서 받침으로 모이는 빛의 실
    const threads: Fiber[] = [];
    for (let i = 0; i < 132; i++) {
      const a = rng() * Math.PI * 2, k = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.8, wide = 0.115 + rng() * 0.03;
      const top = new THREE.Vector3(k * wide, chin - h * (0.36 + 0.07 * rng() - 0.05 * (1 - Math.abs(k))), cz + Math.sin(a) * 0.05);
      const end = new THREE.Vector3(k * (0.05 + rng() * 0.07), baseY, cz + Math.sin(a) * (0.03 + rng() * 0.04)), pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 14; s++) { const t = s / 14, e = smoothstep(0, 1, t); pts.push(new THREE.Vector3(top.x + (end.x - top.x) * e, top.y + (end.y - top.y) * t, top.z + (end.z - top.z) * e)); }
      threads.push({ points: pts, width: 0.00011 + rng() * 0.0001, alpha: 0.18 + rng() * 0.5, seed: rng() });
    }
    const thread = new THREE.Mesh(fiberGeometry(threads), fiberMaterial(look, {
      px, uniforms: { uListen: this.listen, uEnergy: this.energy },
      shade: 'float run = fract(t - uTime * 0.09 + seed); a *= smoothstep(0.0, 0.35, t) * (0.38 + 0.9 * smoothstep(0.93, 1.0, run) + 0.3 * t + uListen * 0.12 + uEnergy * 0.08);',
    }));
    thread.name = 'Threads'; thread.renderOrder = 4;

    // 뒤쪽 비대칭 타원 호 두 개. 깊이 검사로 머리 뒤에만 보인다
    const arcs: Fiber[] = [], arc = (rx: number, ry: number, tilt: number, z: number, from: number, to: number, w: number, al: number, gold: number): void => {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 120; k++) { const a = from + (to - from) * (k / 120), x = Math.cos(a) * rx, y = Math.sin(a) * ry; pts.push(new THREE.Vector3(x * Math.cos(tilt) - y * Math.sin(tilt), headAt.y + 0.03 + x * Math.sin(tilt) + y * Math.cos(tilt), z + Math.sin(a) * 0.02)); }
      arcs.push({ points: pts, width: w, alpha: al, seed: arcs.length / 5, gold });
    };
    arc(0.232, 0.176, 0.36, headAt.z - 0.17, -0.5, 3.75, 0.00042, 0.62, 0);
    arc(0.232, 0.176, 0.36, headAt.z - 0.17, 3.95, 4.9, 0.00042, 0.5, 1);
    arc(0.285, 0.150, -0.27, headAt.z - 0.21, 0.45, 3.4, 0.00030, 0.44, 0);
    arc(0.285, 0.150, -0.27, headAt.z - 0.21, 3.65, 5.4, 0.00030, 0.32, 0.55);
    const orbit = new THREE.Mesh(fiberGeometry(arcs), fiberMaterial(look, { px, shade: 'a *= smoothstep(0.0, 0.16, t) * (1.0 - smoothstep(0.84, 1.0, t)) * (0.75 + 0.35 * smoothstep(0.96, 1.0, fract(t - uTime * 0.03 + seed)));' }));
    orbit.name = 'Orbit'; orbit.renderOrder = 1;

    this.particles = this.dust(rng, headAt, look);
    for (const o of [base, glow, thread, orbit, this.particles]) { o.frustumCulled = false; this.group.add(o); }
  }

  private backdrop(look: LookUniforms): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: look, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vU; void main(){ vU = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }',
      // #031018 → #0A2330, 띠가 보이지 않게 아주 약한 디더를 더한다
      fragmentShader: `uniform vec3 uGlow; varying vec2 vU;
        void main(){ vec2 q = vU * vec2(0.85, 0.9) - vec2(0.0, 0.12); float d = exp(-dot(q, q) * 1.35);
          vec3 c = mix(vec3(0.0009, 0.0052, 0.0092), vec3(0.0030, 0.0168, 0.0296), d); c += uGlow * 0.006 * exp(-dot(q, q) * 4.0);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
          gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; }`,
    }));
    mesh.name = 'Backdrop'; mesh.renderOrder = -10; mesh.frustumCulled = false; return mesh;
  }

  /** 앞이 살짝 열린 투명하고 높은 칼라 */
  private collar(look: LookUniforms, at: THREE.Vector3, chin: number, h: number): THREE.Mesh {
    const W = 120, H = 22, pos: number[] = [], uv: number[] = [], idx: number[] = [], open = 0.20;
    for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) {
      const v = j / H, u = i / W, a = open * (1 - 0.35 * v) + (Math.PI * 2 - 2 * open * (1 - 0.35 * v)) * u; // 정면(+Z)에서 시작해 한 바퀴
      const back = (1 - Math.cos(a)) / 2, topY = chin - h * (0.165 - 0.13 * back), botY = chin - h * (0.42 - 0.10 * back), y = botY + (topY - botY) * v;
      const flare = 0.066 + 0.044 * (1 - v) ** 2.2 + 0.008 * smoothstep(0.7, 1, v);
      pos.push(Math.sin(a) * flare * 1.02, y, at.z - 0.004 + Math.cos(a) * flare * 0.98 + 0.012 * (1 - v)); uv.push(u, v);
      if (j < H && i < W) { const q = j * (W + 1) + i; idx.push(q, q + 1, q + W + 1, q + 1, q + W + 2, q + W + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...look, uEnergy: this.energy }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vN, vV; varying vec2 vU; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; vU = uv; gl_Position = projectionMatrix * mv; }',
      fragmentShader: `uniform vec3 uGlow; uniform float uEnergy; varying vec3 vN, vV; varying vec2 vU;
        void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.6);
          float ew = fwidth(vU.y), top = 1.0 - smoothstep(0.006, 0.006 + ew * 1.5 + 0.004, 1.0 - vU.y), sw = fwidth(vU.x), edge = 1.0 - smoothstep(0.0012, 0.0012 + sw * 1.6, min(vU.x, 1.0 - vU.x));
          float inner = 1.0 - smoothstep(0.0, ew * 1.4 + 0.004, abs(vU.y - 0.93));
          float a = (0.020 + 0.30 * f + 0.55 * top + 0.40 * edge + 0.12 * inner) * smoothstep(0.02, 0.62, vU.y) * (1.0 + 0.1 * uEnergy);
          gl_FragColor = vec4(uGlow * a, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment> }`,
    }));
    mesh.name = 'Collar'; mesh.renderOrder = 5; mesh.frustumCulled = false; return mesh;
  }

  private dust(rng: () => number, at: THREE.Vector3, look: LookUniforms): THREE.Points {
    const pos: number[] = [], seed: number[] = [];
    for (let i = 0; i < this.particleCount; i++) { // 머리 뒤쪽 공간에만 둔다
      const r = 0.17 + rng() * 0.36, a = rng() * Math.PI * 2;
      pos.push(Math.cos(a) * r * 1.35, at.y + Math.sin(a) * r * 0.8, at.z - 0.14 - rng() * 0.5); seed.push(rng());
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
    const p = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { ...look, uH: { value: 1080 }, uMotion: this.motion }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float aSeed; uniform float uTime, uH, uMotion; varying float vA; void main(){ vec3 p = position; p.y += uMotion * 0.012 * sin(uTime * (0.12 + aSeed * 0.2) + aSeed * 40.0); p.x += uMotion * 0.008 * cos(uTime * 0.1 + aSeed * 70.0); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; float s = (0.0009 + aSeed * aSeed * 0.0017) * uH / -mv.z * 2.0; vA = min(1.0, s / 1.6) * (0.16 + 0.42 * aSeed * aSeed); gl_PointSize = max(1.6, s); }',
      fragmentShader: 'uniform vec3 uGlow; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 1.8) * vA; gl_FragColor = vec4(uGlow * a, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    }));
    p.name = 'Dust'; p.renderOrder = 0; return p;
  }

  setDensity(k: number): void { this.particles.geometry.setDrawRange(0, Math.round(this.particleCount * k)); }
  setBufferHeight(h: number): void { (this.particles.material as THREE.ShaderMaterial).uniforms['uH']!.value = h; }
  update(dt: number, s: AuraState): void {
    const k = 1 - Math.exp(-dt / 0.18);
    this.listen.value += (s.listen - this.listen.value) * k; this.energy.value += (s.speak - this.energy.value) * (1 - Math.exp(-dt / 0.06));
  }
}
