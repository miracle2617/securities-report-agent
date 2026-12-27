import type * as THREE from 'three';
import type { AvatarPose, MorphName } from './pose';

export interface RigReport {
  kind: 'glb' | 'fallback';
  label: string;
  ok: boolean;
  bounds: { size: [number, number, number]; unit: string };
  up: string;
  forward: string;
  pivots: Record<string, [number, number, number] | null>;
  meshes: { name: string; material: string; vertices: number; triangles: number; uv: boolean; normals: boolean; skinned: boolean; morphs: number }[];
  triangles: number;
  morphs: string[];
  missing: MorphName[];
  notes: string[];
}

/** 장면이 머리카락·칼라·카메라 위치를 정할 때 쓰는 치수. 머리 로컬 좌표(m). */
export interface HeadMetrics {
  crownY: number;
  chinY: number;
  browY: number;
  earX: number;
  /** 머리 중심에서 단위 방향으로 피부까지의 거리 */
  center: THREE.Vector3;
  radius: (dir: THREE.Vector3) => number;
}

/** data: 빛 조각 홀로그램의 원본이 되는 흑백 조형 / portrait: 진주빛 인물 */
export type RenderStyle = 'data' | 'portrait';

export interface AvatarDriver {
  readonly kind: 'glb' | 'fallback';
  readonly root: THREE.Object3D;
  /** 머리와 함께 움직이는 노드. 머리카락을 여기에 붙인다. */
  readonly head: THREE.Object3D;
  readonly metrics: HeadMetrics;
  readonly supported: ReadonlySet<MorphName>;
  setStyle(style: RenderStyle): void;
  applyPose(pose: AvatarPose): void;
  report(): RigReport;
  dispose(): void;
}
