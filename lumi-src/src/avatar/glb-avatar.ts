import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { LookUniforms } from '../scene/look';
import mapFile from './avatar-map.json';
import type { AvatarDriver, HeadMetrics, RenderStyle, RigReport } from './driver';
import { createEyeMaterial } from './eye-material';
import { buildRadiusMap } from './head-metrics';
import { createLumaMaterial, faceMarks, type LumaZone, probe, toneTexture } from './luma-material';
import { type AvatarPose, MORPH_NAMES, type MorphName, REQUIRED_MORPHS } from './pose';
import { createSkinMaterial } from './skin-material';

interface ModelMap {
  head: string[]; neck: string[]; eyeLeft: string[]; eyeRight: string[];
  aliases: Partial<Record<MorphName, string[]>>;
  gain: Partial<Record<MorphName, number>>;
}
interface Channel { influences: number[]; index: number; name: MorphName; rest: number; gain: number }
interface MidBlink { influences: number[]; index: number; side: 'Left' | 'Right' }

export class ModelError extends Error {}

function mapFor(url: string): ModelMap {
  const all = mapFile as unknown as Record<string, ModelMap>;
  return all[url.split('/').pop() ?? ''] ?? all['default']!;
}

/** 파일이 진짜 GLB인지 먼저 확인한다. 개발 서버가 404 대신 HTML을 돌려주는 경우도 걸러낸다. */
async function fetchGlb(url: string, signal?: AbortSignal): Promise<ArrayBuffer> {
  const res = await fetch(url, { signal: signal ?? null });
  if (!res.ok) throw new ModelError(`모델 파일이 없어요 (${res.status})`);
  const buf = await res.arrayBuffer();
  if (buf.byteLength < 20 || new DataView(buf).getUint32(0, true) !== 0x46546c67) throw new ModelError('GLB 형식이 아니에요');
  return buf;
}

export async function loadGlbAvatar(source: string | File, look: LookUniforms, signal?: AbortSignal): Promise<AvatarDriver> {
  const url = typeof source === 'string' ? source : source.name;
  const buf = typeof source === 'string' ? await fetchGlb(source, signal) : await source.arrayBuffer();
  let scene: THREE.Group;
  try { scene = (await new GLTFLoader().parseAsync(buf, '')).scene; } catch (e) { throw new ModelError(`모델을 읽지 못했어요: ${(e as Error).message}`); }
  return new GlbAvatar(scene, url, look);
}

class GlbAvatar implements AvatarDriver {
  readonly kind = 'glb' as const;
  readonly root = new THREE.Group();
  readonly head: THREE.Object3D;
  readonly metrics: HeadMetrics;
  marks: [number, number] | null = null;
  readonly tone = toneTexture(); readonly probe = probe; // scripts/fit-tone.mjs가 쓴다
  readonly supported: ReadonlySet<MorphName>;
  private readonly neck: THREE.Object3D | null;
  private readonly eyes: { left: THREE.Object3D | null; right: THREE.Object3D | null };
  private readonly rest = new Map<THREE.Object3D, THREE.Quaternion>();
  private readonly chest: THREE.Object3D | null;
  private readonly chestPos = new THREE.Vector3();
  private readonly channels: Channel[] = [];
  private readonly midBlink: MidBlink[] = [];
  private readonly notes: string[] = [];
  private readonly styles: { mesh: THREE.Mesh; portrait: THREE.Material; data: THREE.Material }[] = [];
  private style: RenderStyle = 'portrait';
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(private readonly scene: THREE.Group, private readonly url: string, look: LookUniforms) {
    const map = mapFor(url);
    const find = (names: string[]): THREE.Object3D | null => { for (const n of names) { const o = scene.getObjectByName(n); if (o) return o; } return null; };
    scene.updateMatrixWorld(true);
    const meshes: THREE.Mesh[] = [];
    scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
    if (!meshes.length) throw new ModelError('모델 안에 그릴 메시가 없어요');

    const head = find(map.head);
    if (!head) this.notes.push('머리 본이 없어 모델 전체를 돌려요');
    this.head = head ?? scene;
    this.neck = find(map.neck);
    this.chest = scene.getObjectByName('chest') ?? null;
    if (this.chest) this.chestPos.copy(this.chest.position);
    this.eyes = { left: find(map.eyeLeft), right: find(map.eyeRight) };
    if (!this.eyes.left || !this.eyes.right) this.notes.push('눈 피벗이 없어 시선은 모프로만 움직여요');
    for (const o of [this.head, this.neck, this.eyes.left, this.eyes.right]) if (o) this.rest.set(o, o.quaternion.clone());

    const found = new Set<MorphName>();
    for (const m of meshes) {
      const dict = m.morphTargetDictionary, inf = m.morphTargetInfluences;
      if (!dict || !inf) continue;
      for (const name of MORPH_NAMES) for (const alias of map.aliases[name] ?? [name]) {
        const index = dict[alias];
        if (index === undefined) continue;
        this.channels.push({ influences: inf, index, name, rest: inf[index] ?? 0, gain: map.gain[name] ?? 1 });
        found.add(name);
      }
      for (const side of ['Left', 'Right'] as const) { const index = dict[`eyeBlinkMid${side}`]; if (index !== undefined) this.midBlink.push({ influences: inf, index, side }); }
      m.frustumCulled = false; // 모프와 스키닝 뒤의 크기를 매번 다시 재지 않는다
    }
    this.supported = found;
    this.metrics = this.measure(meshes);
    this.dress(meshes, look);
    this.root.add(scene);
    const lacking = REQUIRED_MORPHS.filter((n) => !found.has(n));
    if (lacking.length) { this.dispose(); throw new ModelError(`꼭 필요한 표정이 없어요: ${lacking.join(', ')}`); }
  }

  private measure(meshes: THREE.Mesh[]): HeadMetrics {
    const skin = meshes.find((m) => m.name === 'Skin') ?? [...meshes].sort((a, b) => b.geometry.attributes['position']!.count - a.geometry.attributes['position']!.count)[0]!;
    const g = skin.geometry, src = g.attributes['position']!, toHead = new THREE.Matrix4().copy(this.head.matrixWorld).invert().multiply(skin.matrixWorld);
    const p = new THREE.Vector3(), pos = new Float32Array(src.count * 3), box = new THREE.Box3();
    const weights = g.attributes['skinWeight'], joints = g.attributes['skinIndex'], bones = (skin as THREE.SkinnedMesh).skeleton?.bones ?? [], hi = bones.indexOf(this.head as THREE.Bone);
    const onHead = new Uint8Array(src.count).fill(1);
    for (let i = 0; i < src.count; i++) {
      p.fromBufferAttribute(src, i).applyMatrix4(toHead).toArray(pos, i * 3);
      if (weights && joints && hi >= 0) { let w = 0; for (let k = 0; k < 4; k++) if (joints.getComponent(i, k) === hi) w += weights.getComponent(i, k); if (w < 0.6) onHead[i] = 0; }
      if (onHead[i]) box.expandByPoint(p);
    }
    const all = g.index ? g.index.array : Uint32Array.from({ length: src.count }, (_, i) => i), index: number[] = [];
    for (let i = 0; i < all.length; i += 3) if (onHead[all[i]!] && onHead[all[i + 1]!] && onHead[all[i + 2]!]) index.push(all[i]!, all[i + 1]!, all[i + 2]!);
    const height = box.max.y - box.min.y, center = new THREE.Vector3(0, box.min.y + height * 0.62, (box.min.z + box.max.z) / 2 - height * 0.05);
    let chinY = box.min.y;
    for (let i = 0, zMax = -1; i < src.count; i++) { // 턱끝: 얼굴 앞쪽 아래에서 가장 낮은 점
      const y = pos[i * 3 + 1]!, z = pos[i * 3 + 2]!;
      if (onHead[i] && Math.abs(pos[i * 3]!) < height * 0.05 && z > box.max.z - height * 0.24 && (zMax < 0 || y < chinY)) { chinY = y; zMax = z; }
    }
    return { crownY: box.max.y, chinY, browY: chinY + (box.max.y - chinY) * 0.56, earX: box.max.x, center, radius: buildRadiusMap(pos, index, center) };
  }

  /** 이름이 약속된 재질만 바꾸고, 모르는 모델의 재질은 그대로 둔다. */
  private dress(meshes: THREE.Mesh[], look: LookUniforms): void {
    const at = (o: THREE.Object3D | null): THREE.Vector3 => o ? o.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 99, 0), size = this.metrics.crownY - this.metrics.chinY;
    const zone: LumaZone = { eyeL: at(this.eyes.left), eyeR: at(this.eyes.right), chinY: at(this.head).y + this.metrics.chinY, height: size };
    for (const e of [zone.eyeL, zone.eyeR]) e.z += 0.012;
    const face = meshes.find((m) => m.geometry.attributes['_mask']); if (face) this.marks = zone.marks = faceMarks(face.geometry.attributes['position']!.array, face.geometry.attributes['_mask']!.array, zone.eyeL, zone.eyeR);
    for (const m of meshes) {
      const old = m.material as THREE.MeshStandardMaterial; let next: THREE.Material | null = null;
      if (m.name === 'Skin' && m.geometry.attributes['_mask']) {
        const h = this.metrics.crownY - this.metrics.chinY, chin = this.head.getWorldPosition(new THREE.Vector3()).y + this.metrics.chinY;
        next = createSkinMaterial(look, { headHeight: h, dissolveTop: chin - h * 0.20, dissolveBottom: chin - h * 0.50, hasMask: true });
      } else if (old.name === 'eye') {
        const p = m.geometry.attributes['position']!;
        const r = Array.from({ length: p.count }, (_, i) => Math.hypot(p.getX(i), p.getY(i), p.getZ(i))); next = createEyeMaterial(look, Math.min(...r));
      } else if (old.name === 'teeth') { old.color.set('#c4d2d6'); old.roughness = 0.22; old.side = THREE.DoubleSide; }
      else if (old.name === 'tongue') { old.color.set('#6d4350'); old.roughness = 0.4; }
      else if (old.name === 'mouth') { old.color.set('#1c1218'); old.side = THREE.DoubleSide; }
      else if (old.name === 'lash' || old.name === 'brow') { old.color.set(old.name === 'lash' ? '#071019' : '#3c5a69'); old.roughness = 0.55; }
      if (next) { m.material = next; old.dispose(); }
      const mask = !!m.geometry.attributes['_mask'], eyeR = old.name === 'eye' ? new THREE.Box3().setFromBufferAttribute(m.geometry.attributes['position'] as THREE.BufferAttribute).max.x : 1;
      const kind = old.name === 'eye' || /eye(ball)?/i.test(m.name) ? 'eye' : old.name === 'teeth' || /teeth/i.test(m.name) ? 'teeth' : ['mouth', 'tongue', 'lash', 'brow'].includes(old.name) ? 'dark' : 'skin';
      this.styles.push({ mesh: m, portrait: m.material as THREE.Material, data: createLumaMaterial(kind, mask, eyeR, zone) });
    }
  }

  setStyle(style: RenderStyle): void {
    this.style = style;
    for (const s of this.styles) {
      s.mesh.material = s[style];
      if (s.portrait.name === 'brow') s.mesh.visible = style === 'portrait'; // 사진처럼 이마에서 눈구멍으로 바로 떨어지게
    }
  }

  private turn(o: THREE.Object3D | null, yaw: number, pitch: number, roll: number): void {
    if (!o) return; // 원래 부모 회전을 보존하려고 쉬는 자세 뒤에 곱한다
    o.quaternion.copy(this.rest.get(o)!).multiply(this.q.setFromEuler(this.e.set(-pitch, yaw, roll)));
  }

  applyPose(p: AvatarPose): void {
    for (const c of this.channels) c.influences[c.index] = c.rest + p.weights[c.name] * c.gain * (1 - c.rest);
    for (const m of this.midBlink) { const w = p.weights[`eyeBlink${m.side}`]; m.influences[m.index] = 4 * w * (1 - w); }
    const share = this.neck ? 0.32 : 0;
    this.turn(this.neck, p.headYaw * share, p.headPitch * share, p.headRoll * share);
    this.turn(this.head, p.headYaw * (1 - share), p.headPitch * (1 - share), p.headRoll * (1 - share));
    this.turn(this.eyes.left, p.eyeYaw, p.eyePitch, 0); this.turn(this.eyes.right, p.eyeYaw, p.eyePitch, 0);
    if (this.chest && this.chest !== this.head) this.chest.position.set(this.chestPos.x, this.chestPos.y + (p.breath - 0.5) * 0.0022, this.chestPos.z + (p.breath - 0.5) * 0.0012);
  }

  report(): RigReport {
    const size = new THREE.Box3().setFromObject(this.scene).getSize(new THREE.Vector3()), at = (o: THREE.Object3D | null): [number, number, number] | null => (o ? o.getWorldPosition(new THREE.Vector3()).toArray() : null);
    const meshes: RigReport['meshes'] = [];
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return; const g = m.geometry;
      meshes.push({ name: m.name, material: (m.material as THREE.Material).name, vertices: g.attributes['position']!.count, triangles: (g.index?.count ?? g.attributes['position']!.count) / 3, uv: !!g.attributes['uv'], normals: !!g.attributes['normal'], skinned: !!(m as THREE.SkinnedMesh).isSkinnedMesh, morphs: m.morphTargetInfluences?.length ?? 0 });
    });
    const missing = MORPH_NAMES.filter((n) => !this.supported.has(n)), attached = ['Teeth', 'GumsTongue', 'Lashes', 'Brows', 'MouthSocket'].filter((n) => { let o = this.scene.getObjectByName(n) ?? null; while (o && o !== this.head) o = o.parent; return !!o; });
    return {
      kind: 'glb', label: this.url.split('/').pop() ?? this.url, ok: REQUIRED_MORPHS.every((n) => this.supported.has(n)),
      bounds: { size: size.toArray(), unit: 'm' }, up: '+Y', forward: '+Z',
      pivots: { head: at(this.head), neck: at(this.neck), eyeLeft: at(this.eyes.left), eyeRight: at(this.eyes.right) },
      meshes, triangles: meshes.reduce((s, m) => s + m.triangles, 0), morphs: [...this.supported], missing,
      notes: [...this.notes, `머리를 따라가는 부품: ${attached.join(', ') || '확인 필요'}`],
    };
  }

  dispose(): void {
    for (const s of this.styles) s[this.style === 'data' ? 'portrait' : 'data'].dispose(); // 지금 쓰지 않는 쪽도 해제
    disposeTree(this.root); disposeTree(this.scene);
  }
}

export function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.geometry) return;
    m.geometry.dispose(); (m as THREE.SkinnedMesh).skeleton?.dispose();
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
      mat.dispose();
    }
  });
  root.removeFromParent();
}
