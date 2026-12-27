import * as THREE from 'three';
import type { LookUniforms } from '../scene/look';

/** 셰이더 삽입 위치가 설치된 Three.js에 실제로 있는지 확인하고 바꾼다. 없으면 조용히 넘어가지 않는다. */
export function inject(src: string, marker: string, code: string, where: 'after' | 'before' = 'after'): string {
  if (!src.includes(marker)) throw new Error(`셰이더 삽입 위치를 찾지 못했어요: ${marker} (three r${THREE.REVISION})`);
  return src.replace(marker, where === 'after' ? `${marker}\n${code}` : `${code}\n${marker}`);
}

export interface SkinOptions {
  /** 메시 로컬 좌표의 머리 높이(m). 등고선 간격의 기준이다. */
  headHeight: number;
  /** 이 높이 아래로 갈수록 표면이 빛의 선으로 풀린다 (메시 로컬 y) */
  dissolveTop: number;
  dissolveBottom: number;
  hasMask: boolean;
}

/** PBR 조명과 모프·스키닝을 그대로 두고 등고선과 가장자리 빛만 더한 피부 재질. */
export function createSkinMaterial(look: LookUniforms, o: SkinOptions): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#c9dbe3', roughness: 0.47, metalness: 0, sheen: 0.35, sheenRoughness: 0.55, sheenColor: new THREE.Color('#7fc4e8'),
    clearcoat: 0.12, clearcoatRoughness: 0.42, side: THREE.DoubleSide, alphaToCoverage: true,
  });
  mat.name = 'lumi-skin';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, look, {
      uHeadHeight: { value: o.headHeight }, uDissolve: { value: new THREE.Vector2(o.dissolveBottom, o.dissolveTop) },
    });
    s.vertexShader = inject(s.vertexShader, '#include <common>', `
      ${o.hasMask ? 'attribute vec4 _mask;' : ''}
      varying vec4 vMask; varying vec3 vRest;`);
    s.vertexShader = inject(s.vertexShader, '#include <begin_vertex>', `
      vRest = position; vMask = ${o.hasMask ? '_mask' : 'vec4(0.0, 1.0, 0.0, 1.0)'};`);
    s.fragmentShader = inject(s.fragmentShader, '#include <common>', `
      varying vec4 vMask; varying vec3 vRest;
      uniform float uHeadHeight; uniform vec2 uDissolve; uniform vec3 uGlow; uniform vec3 uTint; uniform float uPulse;
      // 1픽셀보다 촘촘해지면 스스로 사라지는 선
      float lumiLine(float v, float width) {
        float w = fwidth(v); float d = abs(fract(v - 0.5) - 0.5);
        return (1.0 - smoothstep(width, width + w * 1.4, d)) * (1.0 - smoothstep(0.22, 0.55, w));
      }`);
    s.fragmentShader = inject(s.fragmentShader, '#include <color_fragment>', `
      float lumiAo = mix(0.30, 1.0, smoothstep(0.05, 0.92, vMask.g));
      vec3 lipCol = vec3(0.60, 0.50, 0.60);
      diffuseColor.rgb = mix(diffuseColor.rgb, lipCol, vMask.r * 0.62) * uTint;
      diffuseColor.rgb *= mix(vec3(0.62, 0.74, 0.86), vec3(1.0), lumiAo);`);
    s.fragmentShader = inject(s.fragmentShader, '#include <roughnessmap_fragment>', `
      roughnessFactor = mix(roughnessFactor, 0.27, vMask.r * 0.85);`);
    s.fragmentShader = inject(s.fragmentShader, '#include <aomap_fragment>', `
      reflectedLight.indirectDiffuse *= lumiAo; reflectedLight.indirectSpecular *= lumiAo * lumiAo;
      reflectedLight.directDiffuse *= mix(0.62, 1.0, lumiAo); reflectedLight.directSpecular *= lumiAo;`);
    s.fragmentShader = inject(s.fragmentShader, '#include <opaque_fragment>', `
      float fres = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.1);
      float keep = 1.0 - vMask.b;
      // 두상 곡면을 따라 휘는 등고선: 표면(쉬는 자세 좌표)에 붙어 있어 화면에 고정되지 않는다
      float level = (vRest.y + 0.22 * vRest.z + 1.4 * vRest.x * vRest.x) / uHeadHeight;
      float fine = lumiLine(level * 74.0, 0.035) * 0.55 + lumiLine(level * 18.5, 0.012) * 0.45;
      float body = 1.0 - smoothstep(uDissolve.x, uDissolve.y, vRest.y) * (1.0 - smoothstep(0.55, 0.78, abs(vRest.x) / uHeadHeight));
      float side = smoothstep(0.02, 0.42, 1.0 - clamp(normalize(normal).z, 0.0, 1.0));
      vec3 holo = uGlow * (fine * keep * keep * (0.035 + 0.16 * side + 0.42 * body));
      holo += uGlow * fres * (0.62 + 0.25 * body) * mix(1.0, 0.45, vMask.b) * (1.0 + uPulse * (1.0 - vMask.a) );
      float solid = 1.0 - body;
      outgoingLight = outgoingLight * mix(0.02, 1.0, solid * solid) + holo * smoothstep(0.0, 0.28, 1.0 - body + 0.06);
      // 아래로 갈수록 표면이 등고선 두께만 남기고 얇아진다
      float bandV = level * 58.0, band = abs(fract(bandV) - 0.5) * 2.0, bw = fwidth(bandV) * 2.0 + 0.02;
      float cut = 1.05 - 1.12 * smoothstep(0.12, 1.0, body);
      diffuseColor.a = (1.0 - smoothstep(cut - bw * 0.5, cut + bw * 0.5, band)) * (1.0 - smoothstep(0.78, 1.0, body));
      diffuseColor.a = max(diffuseColor.a, 1.0 - smoothstep(0.10, 0.17, body));
      outgoingLight = mix(outgoingLight, uGlow * (0.16 + 0.35 * dot(outgoingLight, vec3(0.33))), smoothstep(0.05, 0.6, body));
      if (diffuseColor.a < 0.01) discard;`, 'before');
  };
  mat.customProgramCacheKey = () => `lumi-skin-${o.hasMask}`;
  return mat;
}
