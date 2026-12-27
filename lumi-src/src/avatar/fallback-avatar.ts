import * as THREE from 'three';
import type { LookUniforms } from '../scene/look';
import canonical from './canonical-face.json';
import type { AvatarDriver, HeadMetrics, RenderStyle, RigReport } from './driver';
import { createEyeMaterial } from './eye-material';
import { disposeTree } from './glb-avatar';
import { buildRadiusMap } from './head-metrics';
import { createLumaMaterial, faceMarks, type LumaZone } from './luma-material';
import { type AvatarPose, MORPH_NAMES, type MorphName, smoothstep } from './pose';
import { createSkinMaterial } from './skin-material';

/* MediaPipe 얼굴 정점 번호. 좌우는 배우 기준(Left = +X). */
const LID = {
  Right: { up: [246, 161, 160, 159, 158, 157, 173], low: [7, 163, 144, 145, 153, 154, 155], corner: [33, 133] },
  Left: { up: [466, 388, 387, 386, 385, 384, 398], low: [249, 390, 373, 374, 380, 381, 382], corner: [263, 362] },
};
const LIP_LOW = [95, 88, 178, 87, 14, 317, 402, 318, 324, 146, 91, 181, 84, 17, 314, 405, 321, 375, 77, 90, 180, 85, 16, 315, 404, 320, 307, 96, 89, 179, 86, 15, 316, 403, 319, 325];
const LIP_UP = [191, 80, 81, 82, 13, 312, 311, 310, 415, 185, 40, 39, 37, 0, 267, 269, 270, 409, 184, 74, 73, 72, 11, 302, 303, 304, 408, 183, 42, 41, 38, 12, 268, 271, 272, 407];
const LIP_CORNER = [61, 291, 78, 308, 76, 306, 62, 292];
const LIP_INNER = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95];
const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
const PIVOT = [0, -1.6, -2.6] as const, CM = 0.01;

type Deltas = Partial<Record<MorphName, Float64Array>>;

/** 완성 모델이 없을 때 코드로 만드는 기본 얼굴. 같은 표정 이름과 시선을 지원한다. */
export class FallbackAvatar implements AvatarDriver {
  readonly kind = 'fallback' as const;
  readonly root = new THREE.Group();
  readonly head = new THREE.Group();
  readonly metrics: HeadMetrics;
  readonly supported: ReadonlySet<MorphName>;
  private readonly eyes: THREE.Mesh[] = [];
  private readonly morphed: { mesh: THREE.Mesh; names: MorphName[] }[] = [];
  private readonly styles: { mesh: THREE.Mesh; portrait: THREE.Material; data: THREE.Material }[] = [];
  private readonly neck = new THREE.Group();
  private readonly jaw = new THREE.Group();
  private style: RenderStyle = 'portrait';

  constructor(look: LookUniforms, private readonly reason = '') {
    this.root.name = 'FallbackAvatar'; this.head.name = 'head';
    this.head.position.set(0, 0, 0); this.root.add(this.neck, this.head);
    const V = Float64Array.from(canonical.vertices), at = (i: number): THREE.Vector3 => new THREE.Vector3(V[i * 3], V[i * 3 + 1], V[i * 3 + 2]);
    for (let i = 0; i < 468; i++) { // 갸름한 턱
      const y = V[i * 3 + 1]!; V[i * 3] = V[i * 3]! * (1 - 0.07 * smoothstep(-3, -8, y)); }
    for (const [list, s] of [[LIP_LOW, 1], [LIP_UP, -1]] as const) for (const i of list) { const y = V[i * 3 + 1]!; V[i * 3 + 1] = y + s * 0.285 * (1 - smoothstep(0.35, 1.5, Math.abs(y + 4.27))); } // 쉬는 자세에서 입술을 맞닿게 한다
    const eyeAt = { Right: at(33).lerp(at(133), 0.5), Left: at(263).lerp(at(362), 0.5) }, R = 1.32;
    for (const s of ['Left', 'Right'] as const) { eyeAt[s].y += 0.05; eyeAt[s].z = (at(LID[s].up[3]!).z + at(LID[s].low[3]!).z) / 2 - R - 0.06; }
    const face = this.faceMesh(V, eyeAt, R);
    const local = (p: THREE.Vector3): THREE.Vector3 => new THREE.Vector3((p.x - PIVOT[0]) * CM, (p.y - PIVOT[1]) * CM, (p.z - PIVOT[2]) * CM);

    const g = face.geometry; this.head.add(face);
    g.computeBoundingBox(); const box = g.boundingBox!, chinY = local(at(152)).y, crownY = box.max.y;
    const center = new THREE.Vector3(0, chinY + (crownY - chinY) * 0.62, (box.min.z + box.max.z) / 2 - 0.008);
    this.metrics = { crownY, chinY, browY: local(at(105)).y, earX: box.max.x, center, radius: buildRadiusMap(g.attributes['position']!.array, g.index!.array, center) };
    const h = crownY - chinY, zone: LumaZone = { eyeL: local(eyeAt.Left), eyeR: local(eyeAt.Right), chinY, height: h };
    zone.eyeL.z += 0.012; zone.eyeR.z += 0.012; zone.marks = faceMarks(g.attributes['position']!.array, g.attributes['_mask']!.array, zone.eyeL, zone.eyeR);
    this.wear(face, createSkinMaterial(look, { headHeight: h, dissolveTop: -90, dissolveBottom: -91, hasMask: true }), createLumaMaterial('skin', true, 1, zone));

    for (const s of ['Left', 'Right'] as const) {
      const eg = new THREE.SphereGeometry(R * CM, 48, 32).rotateX(Math.PI / 2), eye = new THREE.Mesh(eg); eye.name = `eye${s}`; eye.position.copy(local(eyeAt[s]));
      this.wear(eye, createEyeMaterial(look, R * CM), createLumaMaterial('eye', false, R * CM)); this.head.add(eye); this.eyes.push(eye);
    }
    this.mouthInside(local, at);
    this.neckMesh(look, chinY, h);
    this.supported = new Set(this.morphed.flatMap((m) => m.names));
    this.root.traverse((o) => { o.frustumCulled = false; });
  }

  private wear(mesh: THREE.Mesh, portrait: THREE.Material, data: THREE.Material): void { mesh.material = portrait; this.styles.push({ mesh, portrait, data }); }

  /** 중립 기준의 국소 변위. 정점 번호가 유지된 상태에서 만든 뒤 함께 세분화한다. */
  private deltas(V: Float64Array, eyeAt: Record<'Left' | 'Right', THREE.Vector3>, R: number): Deltas {
    const out: Deltas = {}, make = (n: MorphName): Float64Array => (out[n] = new Float64Array(V.length)), lowLip = new Set(LIP_LOW), upLip = new Set(LIP_UP), corner = new Set(LIP_CORNER), lip = new Set([...LIP_LOW, ...LIP_UP, ...LIP_CORNER]);
    const mouth = { x: 0, y: (V[13 * 3 + 1]! + V[14 * 3 + 1]!) / 2, z: V[13 * 3 + 2]! }, hinge = { y: 1.2, z: -1.2 }; // 귀 앞쪽 턱관절
    const gauss = (i: number, j: number, r: number): number => Math.exp(-((V[i * 3]! - V[j * 3]!) ** 2 + (V[i * 3 + 1]! - V[j * 3 + 1]!) ** 2 + (V[i * 3 + 2]! - V[j * 3 + 2]!) ** 2) / (r * r));
    const jaw = make('jawOpen'), close = make('mouthClose'), funnel = make('mouthFunnel'), pucker = make('mouthPucker'), brow = make('browInnerUp');
    for (let i = 0; i < V.length / 3; i++) {
      const x = V[i * 3]!, y = V[i * 3 + 1]!, z = V[i * 3 + 2]!, below = smoothstep(mouth.y + 0.35, mouth.y - 1.0, y);
      let w = lowLip.has(i) ? 1 : upLip.has(i) ? 0 : corner.has(i) ? 0.4 : below * (1 - 0.75 * smoothstep(4.5, 7.4, Math.abs(x)));
      if (lowLip.has(i)) w *= 1 - 0.45 * smoothstep(1.2, 2.4, Math.abs(x));
      const a = 0.30 * w, c = Math.cos(a), s = Math.sin(a), ry = y - hinge.y, rz = z - hinge.z; // 턱관절을 축으로 내려간다
      const dy = ry * c - rz * s - ry, dz = ry * s + rz * c - rz;
      jaw[i * 3 + 1] = dy; jaw[i * 3 + 2] = dz;
      if (lowLip.has(i)) { close[i * 3 + 1] = -dy * 0.82; close[i * 3 + 2] = -dz * 0.82; } else if (upLip.has(i)) close[i * 3 + 1] = -0.30; else if (corner.has(i)) close[i * 3 + 1] = -dy * 0.6;
      const near = lip.has(i) ? 1 : Math.exp(-((x / 2.6) ** 2) - ((y - mouth.y) / 1.5) ** 2) * smoothstep(3, 5, z) * 0.8;
      pucker[i * 3] = -x * 0.42 * near; pucker[i * 3 + 1] = -(y - mouth.y) * 0.08 * near; pucker[i * 3 + 2] = 0.72 * near;
      funnel[i * 3] = -x * 0.30 * near; funnel[i * 3 + 1] = (lowLip.has(i) ? -0.32 : upLip.has(i) ? 0.22 : 0) * near; funnel[i * 3 + 2] = 0.52 * near;
      brow[i * 3 + 1] = 0.62 * (gauss(i, 107, 2) + gauss(i, 336, 2) + 0.5 * gauss(i, 9, 2));
    }
    for (const s of ['Left', 'Right'] as const) {
      const sg = s === 'Left' ? 1 : -1, cor = s === 'Left' ? 291 : 61, cheek = s === 'Left' ? 280 : 50;
      const smile = make(`mouthSmile${s}`), stretch = make(`mouthStretch${s}`), blink = make(`eyeBlink${s}`), squint = make(`cheekSquint${s}`), wide = make(`eyeWide${s}`);
      for (let i = 0; i < V.length / 3; i++) {
        const k = gauss(i, cor, 2.0), c = gauss(i, cheek, 2.4), x = V[i * 3]!;
        smile[i * 3] = sg * 0.62 * k; smile[i * 3 + 1] = 0.72 * k + 0.28 * c; smile[i * 3 + 2] = -0.28 * k + 0.22 * c;
        stretch[i * 3] = sg * 0.75 * k; stretch[i * 3 + 1] = -0.10 * k; stretch[i * 3 + 2] = -0.22 * k;
        squint[i * 3 + 1] = 0.40 * c * (x * sg > 0 ? 1 : 0); squint[i * 3 + 2] = 0.16 * c;
      }
      const L = LID[s], ctr = eyeAt[s];
      L.up.forEach((u, k) => { // 윗눈꺼풀이 안구 곡면을 따라 아래로 닫힌다
        const lo = L.low[k]!, t = new THREE.Vector3(V[lo * 3]!, V[lo * 3 + 1]! + 0.04, V[lo * 3 + 2]!); const d = t.clone().sub(ctr); if (d.length() < R + 0.07) t.copy(ctr).add(d.setLength(R + 0.07));
        t.toArray().forEach((q, a) => { blink[u * 3 + a] = q - V[u * 3 + a]!; }); wide[u * 3 + 1] = 0.13;
      });
      for (let i = 0; i < V.length / 3; i++) { // 눈꺼풀 바깥 피부는 조금만 따라온다
        if (L.up.includes(i) || L.low.includes(i) || L.corner.includes(i)) continue;
        const dx = V[i * 3]! - ctr.x, dy = V[i * 3 + 1]! - ctr.y, w = Math.exp(-((dx / 1.5) ** 2) - ((dy - 0.75) / 0.42) ** 2); if (w > 0.02 && dy > 0) { blink[i * 3 + 1] = -0.42 * w; blink[i * 3 + 2] = 0.10 * w; }
      }
    }
    return out;
  }

  private faceMesh(V: Float64Array, eyeAt: Record<'Left' | 'Right', THREE.Vector3>, R: number): THREE.Mesh {
    const D = this.deltas(V, eyeAt, R), names = Object.keys(D) as MorphName[];
    const holes = [...(['Left', 'Right'] as const).map((s) => new Set([...LID[s].up, ...LID[s].low, ...LID[s].corner])), new Set(LIP_INNER)];
    const T = canonical.triangles; let tri: number[] = [];
    for (let i = 0; i < T.length; i += 3) { const t = [T[i]!, T[i + 1]!, T[i + 2]!]; if (!holes.some((h) => t.every((q) => h.has(q)))) tri.push(...t); }
    // 얼굴 테두리를 뒤로 이어 두상을 만든다. 위쪽은 둥근 머리, 아래쪽은 턱 밑으로 들어간다
    let ch: number[][] = [Array.from(V), ...names.map((n) => Array.from(D[n]!))];
    const C = new THREE.Vector3(0, 2.4, -2.4), rad = new THREE.Vector3(7.85, 10.1, 9.1), RINGS = 10, dir = new THREE.Vector3(), back = new THREE.Vector3(0, 0.05, -1).normalize(), axis = new THREE.Vector3();
    const pole = C.clone().addScaledVector(back, rad.z); let prev = [...OVAL], count = 468;
    for (let r = 1; r <= RINGS; r++) {
      const t = (r / RINGS) * 0.985, ring: number[] = [];
      OVAL.forEach((o) => { // 얼굴 테두리에서 뒤통수까지 타원면 위의 큰 원을 따라간다
        const p = new THREE.Vector3(V[o * 3], V[o * 3 + 1], V[o * 3 + 2]), d0 = p.clone().sub(C), len = d0.length(); d0.normalize();
        dir.copy(d0).applyAxisAngle(axis.crossVectors(d0, back).normalize(), d0.angleTo(back) * t);
        const ell = 1 / Math.hypot(dir.x / rad.x, dir.y / rad.y, dir.z / rad.z), e0 = 1 / Math.hypot(d0.x / rad.x, d0.y / rad.y, d0.z / rad.z), low = smoothstep(-2.5, -7, p.y);
        const q = dir.multiplyScalar(ell + (len - e0) * Math.exp(-t * (6 + 8 * low))).add(C);
        const id = count++; ring.push(id); ch[0]!.push(q.x, q.y, q.z);
        names.forEach((_, k) => { const f = r === 1 ? 0.5 : r === 2 ? 0.15 : 0, src = ch[k + 1]!; src.push(src[o * 3]! * f, src[o * 3 + 1]! * f, src[o * 3 + 2]! * f); });
      });
      for (let i = 0; i < OVAL.length; i++) { const j = (i + 1) % OVAL.length, a = prev[i]!, b = prev[j]!, c = ring[i]!, d = ring[j]!; tri.push(a, b, c, b, d, c); }
      prev = ring;
    }
    const last = count++; ch[0]!.push(pole.x, pole.y, pole.z - 0.02); names.forEach((_, k) => ch[k + 1]!.push(0, 0, 0));
    for (let i = 0; i < OVAL.length; i++) tri.push(prev[i]!, prev[(i + 1) % OVAL.length]!, last);
    // 입술 표시도 같은 규칙으로 세분화해 경계를 보존한다
    const lips = new Set([...LIP_LOW, ...LIP_UP, ...LIP_CORNER]); ch.push(Array.from({ length: count }, (_, i) => [lips.has(i) ? 1 : 0, i < 468 ? 1 : 0, 0]).flat());
    for (let s = 0; s < 2; s++) ({ tri, ch } = loop(tri, ch));
    const n = ch[0]!.length / 3, pos = new Float32Array(n * 3), mask = new Float32Array(n * 4);
    for (let i = 0; i < n * 3; i++) pos[i] = (ch[0]![i]! - PIVOT[i % 3]!) * CM;
    const eyes = [eyeAt.Left, eyeAt.Right], mouthY = V[13 * 3 + 1]!;
    for (let i = 0; i < n; i++) {
      const [x, y, z] = [ch[0]![i * 3]!, ch[0]![i * 3 + 1]!, ch[0]![i * 3 + 2]!], lp = ch.at(-1)!;
      const eye = Math.min(...eyes.map((e) => Math.hypot((x - e.x) / 1.7, (y - e.y) / 1.1))), nose = Math.hypot(x / 1.6, (y + 1) / 2.2), mth = Math.hypot(x / 3, (y - mouthY) / 1.5), front = smoothstep(1, 3, z);
      const under = Math.exp(-((x / 1.5) ** 2) - ((y + 1.75) / 0.5) ** 2) * front, nook = Math.min(...eyes.map((e) => Math.abs(Math.hypot((x - e.x) / 1.55, (y - e.y) / 0.85) - 1)));
      mask.set([smoothstep(0.25, 0.9, lp[i * 3]!), 1 - 0.42 * under - 0.30 * smoothstep(0.35, 0, nook) * front - 0.35 * smoothstep(-6.5, -8.5, y) * smoothstep(3, -1, z), front * (1 - smoothstep(0.9, 1.7, Math.min(eye, nose, mth))), smoothstep(0, 0.6, lp[i * 3 + 1]!)], i * 4);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('_mask', new THREE.BufferAttribute(mask, 4)); g.setIndex(tri); g.computeVertexNormals();
    const uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = 0.5 + Math.atan2(pos[i * 3]!, pos[i * 3 + 2]! + 0.02) / (Math.PI * 2); uv[i * 2 + 1] = pos[i * 3 + 1]! * 4 + 0.5; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const baseN = g.attributes['normal']!.array, dp: THREE.BufferAttribute[] = [], dn: THREE.BufferAttribute[] = [], tmp = new THREE.BufferGeometry(); tmp.setIndex(tri);
    names.forEach((name, k) => {
      const d = Float32Array.from(ch[k + 1]!, (q) => q * CM), moved = new Float32Array(n * 3); for (let i = 0; i < d.length; i++) moved[i] = pos[i]! + d[i]!;
      tmp.setAttribute('position', new THREE.BufferAttribute(moved, 3)); tmp.computeVertexNormals(); const nn = tmp.attributes['normal']!.array as Float32Array;
      const a = new THREE.BufferAttribute(d, 3); a.name = name; dp.push(a); dn.push(new THREE.BufferAttribute(Float32Array.from(nn, (q, i) => q - baseN[i]!), 3));
    });
    tmp.dispose(); g.morphTargetsRelative = true; g.morphAttributes.position = dp; g.morphAttributes.normal = dn;
    const mesh = new THREE.Mesh(g); mesh.name = 'Skin'; mesh.updateMorphTargets(); this.morphed.push({ mesh, names }); return mesh;
  }

  /** 입 안쪽: 어두운 주머니, 윗니와 아랫니, 혀. 아랫니와 혀는 턱을 따라 돈다. */
  private mouthInside(local: (p: THREE.Vector3) => THREE.Vector3, at: (i: number) => THREE.Vector3): void {
    const c = local(at(13)), dark = new THREE.MeshStandardMaterial({ color: '#1c1218', side: THREE.BackSide, roughness: 0.8 }), pocket = new THREE.Mesh(new THREE.SphereGeometry(0.031, 28, 18).scale(1, 0.9, 1.05), dark);
    pocket.name = 'MouthPocket'; pocket.position.copy(c).add(new THREE.Vector3(0, -0.006, -0.0375)); const lumaDark = createLumaMaterial('dark', false); this.wear(pocket, dark, lumaDark); this.head.add(pocket);
    const arc = (y: number, h: number): THREE.BufferGeometry => new THREE.CylinderGeometry(0.0205, 0.0205, h, 40, 2, true, -0.95, 1.9).scale(1, 1, 0.95).translate(c.x, c.y + y, c.z - 0.0275);
    const mat = (color: string, rough: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness: rough, side: THREE.DoubleSide });
    const hinge = new THREE.Vector3(0, (1.2 - PIVOT[1]) * CM, (-1.2 - PIVOT[2]) * CM); this.jaw.position.copy(hinge); this.head.add(this.jaw);
    const up = new THREE.Mesh(arc(0.0025, 0.009)), low = new THREE.Mesh(arc(-0.0075, 0.008).translate(-hinge.x, -hinge.y, -hinge.z)), tongue = new THREE.Mesh(new THREE.SphereGeometry(0.014, 20, 12).scale(1, 0.42, 1.3).translate(c.x - hinge.x, c.y - 0.014 - hinge.y, c.z - 0.032 - hinge.z));
    up.name = 'TeethUpper'; low.name = 'TeethLower'; tongue.name = 'Tongue';
    this.wear(up, mat('#c4d2d6', 0.25), createLumaMaterial('teeth', false)); this.wear(low, mat('#c4d2d6', 0.25), createLumaMaterial('teeth', false)); this.wear(tongue, mat('#6d4350', 0.4), createLumaMaterial('dark', false));
    this.head.add(up); this.jaw.add(low, tongue);
  }

  private neckMesh(look: LookUniforms, chinY: number, h: number): void {
    const rows = 30, cols = 56, pos: number[] = [], idx: number[] = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const v = j / rows, a = (i / cols) * Math.PI * 2, y = chinY + h * 0.26 - v * h * 0.82, sh = smoothstep(0.55, 1, v), rx = 0.045 + 0.105 * sh ** 1.5, rz = 0.046 + 0.026 * sh;
      pos.push(Math.sin(a) * rx, y - Math.abs(Math.sin(a)) ** 2 * sh * 0.018, Math.cos(a) * rz - 0.012 + 0.010 * v); if (j < rows && i < cols) { const q = j * (cols + 1) + i; idx.push(q, q + cols + 1, q + 1, q + 1, q + cols + 1, q + cols + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g); m.name = 'Neck'; this.wear(m, createSkinMaterial(look, { headHeight: h, dissolveTop: chinY - h * 0.20, dissolveBottom: chinY - h * 0.50, hasMask: false }), createLumaMaterial('skin', false, 1, { eyeL: new THREE.Vector3(0.03, chinY + h * 0.5, 0), eyeR: new THREE.Vector3(-0.03, chinY + h * 0.5, 0), chinY, height: h })); this.neck.add(m);
  }

  setStyle(style: RenderStyle): void { this.style = style; for (const s of this.styles) s.mesh.material = s[style]; }

  applyPose(p: AvatarPose): void {
    for (const { mesh, names } of this.morphed) names.forEach((n, i) => { mesh.morphTargetInfluences![i] = p.weights[n]; });
    this.jaw.rotation.x = p.weights.jawOpen * 0.30 * (1 - 0.8 * p.weights.mouthClose);
    this.head.rotation.set(-p.headPitch, p.headYaw, p.headRoll, 'YXZ');
    for (const e of this.eyes) e.rotation.set(-p.eyePitch, p.eyeYaw, 0, 'YXZ');
    this.neck.position.y = (p.breath - 0.5) * 0.002;
  }

  report(): RigReport {
    const meshes: RigReport['meshes'] = []; this.root.updateMatrixWorld(true);
    this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && this.styles.some((s) => s.mesh === m)) { const g = m.geometry; meshes.push({ name: m.name, material: (m.material as THREE.Material).name, vertices: g.attributes['position']!.count, triangles: (g.index?.count ?? 0) / 3, uv: !!g.attributes['uv'], normals: !!g.attributes['normal'], skinned: false, morphs: m.morphTargetInfluences?.length ?? 0 }); } });
    const at = (o: THREE.Object3D): [number, number, number] => o.getWorldPosition(new THREE.Vector3()).toArray(), size = new THREE.Box3().setFromObject(this.root).getSize(new THREE.Vector3()).toArray();
    return { kind: 'fallback', label: '기본 모델 (코드로 만든 얼굴)', ok: true, bounds: { size, unit: 'm' }, up: '+Y', forward: '+Z', pivots: { head: at(this.head), jaw: at(this.jaw), eyeLeft: at(this.eyes[0]!), eyeRight: at(this.eyes[1]!) }, meshes, triangles: meshes.reduce((s, m) => s + m.triangles, 0), morphs: [...this.supported], missing: MORPH_NAMES.filter((n) => !this.supported.has(n)), notes: ['고해상도 완성 모델과 똑같은 모습은 아니에요', ...(this.reason ? [`기본 모델을 쓰는 이유: ${this.reason}`] : [])] };
  }

  dispose(): void { for (const s of this.styles) s[this.style === 'data' ? 'portrait' : 'data'].dispose(); disposeTree(this.root); }
}

/** Loop 세분화. 좌표와 모든 변위 채널에 같은 가중치를 써서 대응이 어긋나지 않는다. */
function loop(tri: number[], ch: number[][]): { tri: number[]; ch: number[][] } {
  const n = ch[0]!.length / 3, edges = new Map<string, { a: number; b: number; opp: number[]; id: number }>(), near: Set<number>[] = Array.from({ length: n }, () => new Set()), border: number[][] = Array.from({ length: n }, () => []);
  const key = (a: number, b: number): string => (a < b ? `${a}_${b}` : `${b}_${a}`);
  for (let i = 0; i < tri.length; i += 3) for (let k = 0; k < 3; k++) { const a = tri[i + k]!, b = tri[i + ((k + 1) % 3)]!, c = tri[i + ((k + 2) % 3)]!, q = key(a, b), e = edges.get(q); near[a]!.add(b); near[b]!.add(a); if (e) e.opp.push(c); else edges.set(q, { a, b, opp: [c], id: 0 }); }
  for (const e of edges.values()) if (e.opp.length === 1) { border[e.a]!.push(e.b); border[e.b]!.push(e.a); }
  const list = [...edges.values()]; list.forEach((e, i) => { e.id = n + i; });
  const out = ch.map((src) => {
    const d = new Array<number>((n + list.length) * 3);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      const v = src[i * 3 + k]!, b = border[i]!;
      if (b.length >= 2) d[i * 3 + k] = 0.75 * v + 0.125 * (src[b[0]! * 3 + k]! + src[b[1]! * 3 + k]!);
      else { const m = near[i]!.size, be = m === 3 ? 3 / 16 : 3 / (8 * m); let s = 0; for (const q of near[i]!) s += src[q * 3 + k]!; d[i * 3 + k] = v * (1 - m * be) + s * be; }
    }
    for (const e of list) for (let k = 0; k < 3; k++) { const m = src[e.a * 3 + k]! + src[e.b * 3 + k]!; d[e.id * 3 + k] = e.opp.length === 2 ? 0.375 * m + 0.125 * (src[e.opp[0]! * 3 + k]! + src[e.opp[1]! * 3 + k]!) : 0.5 * m; }
    return d;
  });
  const t: number[] = [];
  for (let i = 0; i < tri.length; i += 3) { const [a, b, c] = [tri[i]!, tri[i + 1]!, tri[i + 2]!], ab = edges.get(key(a, b))!.id, bc = edges.get(key(b, c))!.id, ca = edges.get(key(c, a))!.id; t.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca); }
  return { tri: t, ch: out };
}
