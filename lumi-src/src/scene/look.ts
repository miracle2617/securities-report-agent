import * as THREE from 'three';
import type { HologramColor } from '../state/hologram';

/** 모든 재질이 함께 쓰는 색·밝기 값. 색이 바뀌어도 동공·속눈썹·입 안은 건드리지 않는다. */
export interface LookUniforms {
  uGlow: THREE.IUniform<THREE.Color>;
  uTint: THREE.IUniform<THREE.Color>;
  uIris: THREE.IUniform<THREE.Color>;
  uHair: THREE.IUniform<THREE.Color>;
  /** 말소리 에너지에 따른 밝기 변화. 최대 0.1 */
  uPulse: THREE.IUniform<number>;
  uTime: THREE.IUniform<number>;
  [k: string]: THREE.IUniform;
}

interface Palette { glow: string; tint: string; iris: string; hair: string }
const PALETTES: Record<HologramColor, Palette> = {
  ice: { glow: '#9bdcff', tint: '#ffffff', iris: '#4f9fcb', hair: '#b4edff' },
  blue: { glow: '#5aa8ff', tint: '#d5e4ff', iris: '#3f7fd8', hair: '#8fc4ff' },
  violet: { glow: '#b58cff', tint: '#ecdfff', iris: '#8463dd', hair: '#d3bcff' },
  gold: { glow: '#ffcf8a', tint: '#fff0da', iris: '#b98647', hair: '#ffe2b4' },
};

export class Look {
  readonly uniforms: LookUniforms = {
    uGlow: { value: new THREE.Color(PALETTES.ice.glow) }, uTint: { value: new THREE.Color(PALETTES.ice.tint) },
    uIris: { value: new THREE.Color(PALETTES.ice.iris) }, uHair: { value: new THREE.Color(PALETTES.ice.hair) },
    uPulse: { value: 0 }, uTime: { value: 0 },
  };
  private target = PALETTES.ice;
  private readonly tmp = new THREE.Color();
  setColor(c: HologramColor): void { this.target = PALETTES[c]; }
  update(dt: number): void {
    const k = 1 - Math.exp(-dt / 0.13), u = this.uniforms;
    u.uGlow.value.lerp(this.tmp.set(this.target.glow), k);
    u.uTint.value.lerp(this.tmp.set(this.target.tint), k);
    u.uIris.value.lerp(this.tmp.set(this.target.iris), k);
    u.uHair.value.lerp(this.tmp.set(this.target.hair), k);
  }
}
