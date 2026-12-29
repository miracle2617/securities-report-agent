import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { AvatarDriver, RenderStyle } from '../avatar/driver';
import { disposeTree } from '../avatar/glb-avatar';
import type { AvatarPose } from '../avatar/pose';
import { Aura, type AuraState } from './aura';
import { PHOTO, talk } from '../avatar/luma-material';
import { DataHologram, REF } from './data-hologram';
import { Hair } from './hair';
import { Look } from './look';
import { AutoQuality, bufferSize, LEVELS, PRESET, type QualityMode } from './quality';

export interface RenderInfo { css: [number, number]; buffer: [number, number]; dpr: number; ratio: number; renderer: string; software: boolean; level: number; mode: QualityMode; drawCalls: number; triangles: number; median: number; p95: number; fps: number; maxTexture: number }
/** 화면에서 조작부가 가리는 아래쪽 높이(CSS px) */
export interface Safe { top: number; bottom: number }

export class Stage {
  readonly look = new Look();
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(28, 1, 0.1, 6);
  avatar: AvatarDriver | null = null;
  lost = false;
  private readonly px = { value: 0.001 };
  private readonly motion = { value: 1 };
  private hair: Hair | null = null;
  private aura: Aura | null = null;
  private style: RenderStyle = 'data';
  private readonly data: DataHologram;
  private readonly studio = new THREE.Group();
  private readonly top = new THREE.DirectionalLight('#ffffff', 3.1);
  private readonly topRig = new THREE.Group();
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private readonly key = new THREE.DirectionalLight('#eaf6ff', 1.75);
  private readonly auto = new AutoQuality();
  private mode: QualityMode = 'auto';
  private level = PRESET.auto;
  private safe: Safe = { top: 0, bottom: 0 };
  private brightness = 1;
  private targetBrightness = 1;
  private readonly frames = new Float32Array(240);
  private frameAt = 0;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private viewYaw = 0;
  private readonly ro: ResizeObserver;
  private readonly gpuName: string;
  private headAt = new THREE.Vector3();
  /** 빛 빗줄기 등장 연출: 시작 후 흐른 시간(초). 0보다 작으면 꺼짐 */
  private introT = -1;
  private introPaused = false;
  private static readonly INTRO_DUR = 3.45;

  constructor(readonly canvas: HTMLCanvasElement, private readonly host: HTMLElement, onLost: () => void, onRestored: () => void) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.info.autoReset = false;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const gl = this.renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    this.gpuName = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; onLost(); });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.buildEnvironment(); this.applyLevel(); onRestored(); });
    this.data = new DataHologram(this.look.uniforms);
    this.lights(); this.buildEnvironment();
    this.ro = new ResizeObserver(() => this.applyLevel()); this.ro.observe(host);
    this.applyLevel();
  }

  private lights(): void {
    this.key.position.set(-0.42, 0.62, 0.95);
    this.key.castShadow = true;
    const c = this.key.shadow.camera; c.left = c.bottom = -0.2; c.right = c.top = 0.2; c.near = 0.4; c.far = 2.2;
    this.key.shadow.radius = 5; this.key.shadow.bias = -0.0006; this.key.shadow.normalBias = 0.0016; this.key.shadow.intensity = 0.72;
    const fill = new THREE.DirectionalLight('#6fb4dc', 0.5); fill.position.set(0.8, 0.05, 0.7);
    const rimL = new THREE.DirectionalLight('#8fd6ff', 2.6); rimL.position.set(-0.85, 0.30, -0.75);
    const rimR = new THREE.DirectionalLight('#a9e4ff', 3.4); rimR.position.set(0.9, 0.42, -0.68);
    const under = new THREE.DirectionalLight('#4fa8d8', 0.35); under.position.set(0, -1, 0.5);
    this.studio.add(this.key, this.key.target, fill, rimL, rimR, under, new THREE.HemisphereLight('#a7d5ea', '#10232e', 0.42));
    // 빛 조각 홀로그램용: 머리 위에서 내려와 이마·콧대·광대만 밝히고 눈구멍은 어둡게 남긴다
    this.top.castShadow = true; const t = this.top.shadow; t.camera.left = t.camera.bottom = -0.2; t.camera.right = t.camera.top = 0.2; t.camera.near = 0.2; t.camera.far = 2; t.mapSize.setScalar(1024); t.radius = 6; t.normalBias = 0.0018; t.bias = -0.0005;
    const soft = new THREE.DirectionalLight('#ffffff', 0.75); soft.position.set(0, 0.1, 1); this.topRig.add(this.top, this.top.target, soft);
    this.scene.add(this.studio, this.topRig);
  }

  /** 넓은 조명판이 있는 어두운 방을 구워 부드러운 반사광으로 쓴다. */
  private buildEnvironment(): void {
    this.envTarget?.dispose();
    const room = new THREE.Scene(), panel = (c: string, k: number, w: number, h: number, p: [number, number, number]): void => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); room.add(m);
    };
    room.add(new THREE.Mesh(new THREE.SphereGeometry(20), new THREE.MeshBasicMaterial({ color: '#0b2230', side: THREE.BackSide })));
    panel('#e8f6ff', 7, 6, 5, [-6, 6, 7]); panel('#9bd4f5', 2.2, 4, 7, [8, 1, 4]); panel('#b7e6ff', 8, 3, 9, [8, 3, -7]); panel('#8ccaf0', 6, 3, 9, [-8, 2, -7]); panel('#5fa9d0', 0.9, 9, 4, [0, -7, 4]);
    const gen = new THREE.PMREMGenerator(this.renderer); this.envTarget = gen.fromScene(room, 0.04); gen.dispose();
    room.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    this.scene.environment = this.envTarget.texture; this.scene.environmentIntensity = 0.40;
  }

  /** 모델을 바꾸면 이전 모델의 지오메트리·재질·텍스처를 모두 해제한다. */
  setAvatar(a: AvatarDriver): void {
    this.avatar?.dispose(); if (this.hair) disposeTree(this.hair.group); if (this.aura) disposeTree(this.aura.group);
    this.avatar = a; this.scene.add(a.root); a.root.updateMatrixWorld(true);
    a.head.getWorldPosition(this.headAt);
    this.hair = new Hair(a.metrics, this.look.uniforms, this.px); a.head.add(this.hair.group);
    this.aura = new Aura(a.metrics, this.headAt, this.look.uniforms, this.px, this.motion); this.scene.add(this.aura.group);
    a.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && ['Skin', 'HairVolume', 'HairCap'].includes(m.name)) { m.castShadow = true; m.receiveShadow = m.name === 'Skin'; } });
    this.key.target.position.copy(this.headAt); this.key.position.set(-0.42, 0.62, 0.95).add(this.headAt);
    this.top.target.position.copy(this.headAt); this.top.position.set(-0.05, 0.98, 0.56).add(this.headAt);
    this.setStyle(this.style);
    // 모델이 나타날 때마다 빛 빗줄기 등장 연출을 시작한다(움직임 줄이기면 건너뜀)
    if (this.motion.value > 0.5) this.replayIntro(); else { this.introT = -1; this.data.setIntro(-1); }
  }

  /** 빛이 빗줄기처럼 위에서 아래로 쏟아지며 홀로그램이 나타나는 등장 연출을 처음부터 다시 재생한다 */
  replayIntro(): void {
    this.introPaused = false; this.introT = 0; this.data.setIntro(0);
  }
  /** 시험·촬영용: 등장 연출을 특정 시각(초)에 멈춘다. null이면 다시 흐르게 한다 */
  introSeek(t: number | null): void {
    if (t === null) { this.introPaused = false; return; }
    this.introPaused = true; this.introT = Math.max(0, t); this.data.setIntro(this.introT);
  }
  introInfo(): { t: number; paused: boolean } { return { t: this.introT, paused: this.introPaused }; }

  setStyle(style: RenderStyle): void {
    this.style = style; const portrait = style === 'portrait';
    this.avatar?.setStyle(style); this.studio.visible = portrait; this.topRig.visible = !portrait;
    if (this.hair) this.hair.group.visible = portrait; if (this.aura) this.aura.group.visible = portrait;
    this.scene.environmentIntensity = portrait ? 0.4 : 0;
    this.applyLevel();
  }

  setQuality(mode: QualityMode): void { this.mode = mode; this.level = PRESET[mode]; this.auto.reset(this.level); this.applyLevel(); }
  setSafeArea(s: Safe): void { if (s.top !== this.safe.top || s.bottom !== this.safe.bottom) { this.safe = s; this.frameCamera(); } }
  setReducedMotion(on: boolean): void { this.motion.value = on ? 0 : 1; if (on && this.introT >= 0) { this.introT = -1; this.data.setIntro(-1); } }
  setBrightness(b: number): void { this.targetBrightness = b; }
  setViewYaw(deg: number): void { this.viewYaw = (deg * Math.PI) / 180; this.frameCamera(); }

  private applyLevel(): void {
    if (this.lost) return;
    const L = LEVELS[this.level]!, w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight), s = bufferSize(w, h, window.devicePixelRatio || 1, L, this.renderer.capabilities.maxTextureSize);
    this.renderer.setPixelRatio(1); this.renderer.setSize(s.w, s.h, false);
    const shadow = L.shadow > 0; this.key.castShadow = shadow;
    if (shadow && this.key.shadow.mapSize.x !== L.shadow) { this.key.shadow.mapSize.setScalar(L.shadow); this.key.shadow.map?.dispose(); this.key.shadow.map = null; }
    this.hair?.setDensity(L.hair); this.aura?.setDensity(L.dust); this.aura?.setBufferHeight(s.h);
    if (L.bloom && this.style === 'portrait') {
      if (!this.composer) {
        this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(s.w, s.h, { type: THREE.HalfFloatType, samples: 4 }));
        this.bloom = new UnrealBloomPass(new THREE.Vector2(s.w, s.h), 0.07, 0.5, 0.95);
        this.composer.addPass(new RenderPass(this.scene, this.camera)); this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass());
      }
      this.composer.setPixelRatio(1); this.composer.setSize(s.w, s.h); this.bloom!.setSize(s.w * L.bloom, s.h * L.bloom);
    } else if (this.composer) { for (const p of this.composer.passes) p.dispose(); this.composer.dispose(); this.composer = null; this.bloom = null; }
    this.frameCamera();
  }

  /** 모델의 실제 크기와 화면비로 거리를 정한다. 작은 화면에서는 정수리·턱이 조작부와 겹치지 않게 물러난다. */
  private frameCamera(): void {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight); this.camera.aspect = w / h;
    this.px.value = (2 * Math.tan((this.camera.fov * Math.PI) / 360)) / Math.max(1, this.renderer.domElement.height);
    const a = this.avatar;
    if (a) {
      if (this.style === 'data') this.frameData(a, w, h); else this.framePortrait(a, w, h);
    }
    this.camera.updateProjectionMatrix();
  }

  private framePortrait(a: AvatarDriver, w: number, h: number): void {
    const top = this.headAt.y + a.metrics.crownY + 0.018, chin = this.headAt.y + a.metrics.chinY, size = top - chin, tan = Math.tan((this.camera.fov * Math.PI) / 360);
    const usable = Math.max(0.35, (h - this.safe.top - this.safe.bottom) / h);
    const share = Math.min(0.62, usable * 0.80), byHeight = size / share, byWidth = 0.262 / this.camera.aspect, view = Math.max(byHeight, byWidth);
    const dist = view / (2 * tan), topGap = Math.max(this.safe.top / h + 0.015, (usable - size / view) * 0.12 + this.safe.top / h);
    const cy = top + view * topGap - view / 2; // 화면 위에서 topGap 만큼 띄워 정수리를 둔다
    // 카메라는 눈높이에 두고 화면만 위아래로 옮긴다. 원근이 틀어지지 않는다
    const eye = this.headAt.y + a.metrics.chinY + size * 0.5, cz = this.headAt.z + 0.05;
    this.camera.position.set(Math.sin(this.viewYaw) * dist, eye, cz + Math.cos(this.viewYaw) * dist); this.camera.lookAt(0, eye, cz);
    this.camera.setViewOffset(w, h, 0, Math.round(((eye - cy) / view) * h), w, h);
  }

  /** 참고 사진처럼 얼굴이 빛기둥을 가득 채우게 다가간다. 입 아래에는 자막과 버튼 자리를 남긴다. */
  private frameData(a: AvatarDriver, w: number, h: number): void {
    const floor = Math.max(0.50, 1 - this.safe.bottom / h) + 0.045; // 턱의 빛이 닿아도 되는 화면 높이(위에서부터)
    const fit = Math.min(1, floor / 0.905);
    const unit = Math.max(REF.height / (h * fit), 1050 / w); // 화면 1px = 사진 몇 px
    const size = a.metrics.crownY - a.metrics.chinY, perUnit = size / 1350; // 사진 1px의 실제 길이
    const view = h * unit * perUnit, dist = view / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
    const chin = this.headAt.y + a.metrics.chinY, eye = chin + size * 0.5, cz = this.headAt.z + 0.05;
    // 눈높이를 사진과 같은 자리에 둔다. 세로로 긴 화면에서는 턱의 빛이 버튼 위에 오도록 내린다
    const eyeAt = Math.max(PHOTO.eyeY / 941 * fit, Math.min(0.46, Math.min(floor - 0.02, 0.908) - 640 / (h * unit))), eyeY = chin + size * 0.5074;
    const cy = eyeY + view * (eyeAt - 0.5);
    this.camera.position.set(Math.sin(this.viewYaw) * dist, eye, cz + Math.cos(this.viewYaw) * dist); this.camera.lookAt(0, eye, cz);
    this.camera.setViewOffset(w, h, 0, Math.round(((eye - cy) / view) * h), w, h);
    const b = this.renderer.domElement; this.data.setSize(b.width, b.height, (unit * w) / b.width);
  }

  /** 입술 틈과, 크게 벌렸을 때 아랫입술 끝이 화면의 어느 높이(px)에 있는지. 자막이 가리는지 시험할 때 쓴다 */
  mouthOnScreen(): { middle: number; bottom: number } {
    const a = this.avatar, h = this.host.clientHeight; if (!a) return { middle: 0, bottom: 0 }; const size = a.metrics.crownY - a.metrics.chinY, chin = this.headAt.y + a.metrics.chinY, z = this.headAt.z + 0.09, y = (k: number): number => ((1 - new THREE.Vector3(this.headAt.x, chin + size * k, z).project(this.camera).y) / 2) * h;
    return { middle: y(0.185), bottom: y(0.135) };
  }

  render(dt: number, pose: AvatarPose, aura: AuraState): void {
    if (this.lost || !this.avatar) return;
    const ms = dt * 1000; this.frames[this.frameAt++ % this.frames.length] = ms;
    if (this.mode === 'auto' && this.auto.push(ms)) { this.level = this.auto.level; this.applyLevel(); }
    this.look.update(dt); this.look.uniforms.uTime.value += dt * this.motion.value; this.look.uniforms.uPulse.value = Math.min(0.1, aura.speak * 0.1);
    this.brightness += (this.targetBrightness - this.brightness) * (1 - Math.exp(-dt / 0.13));
    // 빛 빗줄기 등장 연출 시계
    if (this.introT >= 0) {
      if (!this.introPaused) this.introT += dt;
      if (this.introT >= Stage.INTRO_DUR) { this.introT = -1; this.data.setIntro(-1); } else this.data.setIntro(this.introT);
    }
    // 진주빛 인물 스타일은 스캔 높이에 맞춰 밝기가 살아난다
    let introFade = 1;
    if (this.style === 'portrait' && this.introT >= 0) {
      const x = Math.min(1, Math.max(0, (this.introT - 0.25) / 1.9));
      introFade = 0.02 + 0.98 * (x * x * (3 - 2 * x));
    }
    this.renderer.toneMappingExposure = 0.86 * this.brightness * introFade; talk.value += ((aura.talk ?? 0) - talk.value) * (1 - Math.exp(-dt / 0.12));
    this.avatar.applyPose(pose); this.hair?.update(dt, pose.headYaw, pose.headPitch); this.aura?.update(dt, aura);
    this.data.update(dt, { ...aura, brightness: this.brightness, shift: 0 });
    this.renderer.info.reset();
    this.draw(dt);
  }

  private draw(dt: number): void {
    if (this.style === 'data') {
      const r = this.renderer, tone = r.toneMapping; r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(this.data.target); r.setClearColor(0x000000, 1); r.clear();
      r.render(this.scene, this.camera); r.setRenderTarget(null); this.data.render(r); r.toneMapping = tone;
    } else if (this.composer) this.composer.render(dt); else this.renderer.render(this.scene, this.camera);
  }

  info(): RenderInfo {
    const n = Math.min(this.frameAt, this.frames.length), s = [...this.frames.subarray(0, n)].sort((a, b) => a - b), at = (q: number): number => s[Math.min(n - 1, Math.floor(n * q))] ?? 0, c = this.renderer.domElement;
    const mean = n ? s.reduce((a, b) => a + b, 0) / n : 0;
    return { css: [this.host.clientWidth, this.host.clientHeight], buffer: [c.width, c.height], dpr: window.devicePixelRatio, ratio: c.width / Math.max(1, this.host.clientWidth), renderer: this.gpuName, software: /swiftshader|llvmpipe|software|basic render/i.test(this.gpuName), level: this.level, mode: this.mode, drawCalls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles, median: at(0.5), p95: at(0.95), fps: mean ? 1000 / mean : 0, maxTexture: this.renderer.capabilities.maxTextureSize };
  }

  /** 조작부 없는 정지 화면을 원하는 크기로 저장한다. 장치 한계를 넘으면 가능한 크기를 알려 준다. */
  async still(w: number, h: number, pose: AvatarPose): Promise<Blob> {
    const max = this.renderer.capabilities.maxTextureSize; if (w > max || h > max) throw new Error(`이 기기는 한 변에 ${max}픽셀까지 저장할 수 있어요.`);
    const host = this.host, old = { w: host.clientWidth, h: host.clientHeight }, safe = this.safe;
    this.renderer.setSize(w, h, false); this.composer?.setSize(w, h); this.safe = { top: 0, bottom: 0 };
    this.camera.aspect = w / h; const px = this.px.value; this.px.value = (2 * Math.tan((this.camera.fov * Math.PI) / 360)) / h; this.camera.clearViewOffset(); this.camera.updateProjectionMatrix();
    this.avatar?.applyPose(pose); this.draw(0);
    const blob = await new Promise<Blob | null>((r) => this.canvas.toBlob(r, 'image/png'));
    this.safe = safe; this.px.value = px; void old; this.applyLevel();
    if (!blob) throw new Error('이미지를 저장하지 못했어요.'); return blob;
  }

  dispose(): void {
    this.ro.disconnect(); this.avatar?.dispose(); if (this.hair) disposeTree(this.hair.group); if (this.aura) disposeTree(this.aura.group);
    if (this.composer) { for (const p of this.composer.passes) p.dispose(); this.composer.dispose(); } this.envTarget?.dispose(); this.renderer.dispose();
  }
}
