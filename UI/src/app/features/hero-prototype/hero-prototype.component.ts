import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  NgZone,
  signal,
  viewChild,
} from '@angular/core';
import * as THREE from 'three';

type QualityTier = 'high' | 'medium' | 'low';
type CameraPresetId = 'hero' | 'bridge' | 'horizon';

interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  fov: number;
}

const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  hero: {
    id: 'hero',
    label: 'Hero Bow',
    position: new THREE.Vector3(16.5, 4.3, 21.5),
    lookAt: new THREE.Vector3(1.2, 2.5, -0.5),
    fov: 40,
  },
  bridge: {
    id: 'bridge',
    label: 'Bridge & Deck',
    position: new THREE.Vector3(10.8, 6.2, 13.8),
    lookAt: new THREE.Vector3(0.4, 3.4, 2.2),
    fov: 38,
  },
  horizon: {
    id: 'horizon',
    label: 'Horizon Wide',
    position: new THREE.Vector3(23.5, 6.8, 28.5),
    lookAt: new THREE.Vector3(0.5, 2.2, -1.5),
    fov: 42,
  },
};

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vDir = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vDir;
  uniform float uTime;
  uniform vec3 uZenithColor;
  uniform vec3 uMidSkyColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uGlowColor;
  uniform vec3 uSunDir;

  void main() {
    vec3 dir = normalize(vDir);
    float h = clamp(dir.y, 0.0, 1.0);

    // 6-7 PM golden-hour sunset gradient
    vec3 sky = mix(uHorizonColor, uMidSkyColor, smoothstep(0.0, 0.24, h));
    sky = mix(sky, uZenithColor, smoothstep(0.18, 0.80, h));

    // Soft atmospheric solar glow along the horizon
    vec2 sunXZ = normalize(uSunDir.xz);
    vec2 dirXZ = normalize(dir.xz + vec2(0.0001));
    float sunAlign = max(dot(dirXZ, sunXZ), 0.0);
    float horizonBand = exp(-h * 6.0);
    float align2 = sunAlign * sunAlign;
    float sunDot = max(dot(dir, uSunDir), 0.0);
    float sunDot4 = sunDot * sunDot * sunDot * sunDot;
    float sunCore = sunDot4 * sunDot4 * sunDot4 * 0.42;

    sky += uGlowColor * (align2 * horizonBand * 0.62 + sunCore);

    // Subtle high-altitude sunset cloud wisps (cheap procedural projection)
    if (h > 0.02 && h < 0.55) {
      vec2 cloudUV = dir.xz / (h + 0.14);
      float drift = uTime * 0.006;
      float c1 = sin(cloudUV.x * 0.85 + drift) * cos(cloudUV.y * 0.55 - drift * 0.7);
      float c2 = sin((cloudUV.x + cloudUV.y) * 1.45 - drift * 1.2);
      float wisp = smoothstep(0.25, 0.85, c1 * 0.6 + c2 * 0.4);
      float mask = smoothstep(0.02, 0.12, h) * (1.0 - smoothstep(0.24, 0.55, h));
      vec3 cloudColor = mix(uMidSkyColor * 1.15, uGlowColor * 0.92, align2 * 0.75 + 0.15);
      sky = mix(sky, cloudColor, wisp * mask * 0.28);
    }

    gl_FragColor = vec4(sky, 1.0);
  }
`;

const OCEAN_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldPos;
  varying float vWaveHeight;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vec2 p = worldPos.xz;
    float distSq = dot(p, p);
    float attenuation = 1.0 - smoothstep(2025.0, 21025.0, distSq);

    float elev = (
      sin(p.x * 0.14 + p.y * 0.08 + uTime * 1.1) * 0.34 +
      cos(p.x * 0.09 - p.y * 0.19 + uTime * 0.85) * 0.24 +
      sin((p.x + p.y) * 0.27 - uTime * 1.45) * 0.10
    ) * attenuation;

    worldPos.y += elev;
    vWorldPos = worldPos.xyz;
    vWaveHeight = elev;

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const OCEAN_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uDetailLevel;
  uniform vec3 uCameraPos;
  uniform vec3 uSunDir;
  uniform vec3 uDeepColor;
  uniform vec3 uCrestColor;
  uniform vec3 uSkyColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSunColor;
  uniform vec3 uFogColor;
  uniform vec3 uShipPos;

  varying vec3 vWorldPos;
  varying float vWaveHeight;

  void main() {
    vec3 toCam = uCameraPos - vWorldPos;
    float dist = length(toCam);
    vec3 viewDir = toCam / max(dist, 0.0001);
    vec2 p = vWorldPos.xz;

    // Single-pass analytical wave derivatives
    float normalFade = 1.0 - smoothstep(35.0, 125.0, dist);
    float gradX = 0.0;
    float gradZ = 0.0;

    float c1 = cos(p.x * 0.14 + p.y * 0.08 + uTime * 1.1);
    gradX += c1 * 0.0476;
    gradZ += c1 * 0.0272;

    float s2 = sin(p.x * 0.09 - p.y * 0.19 + uTime * 0.85);
    gradX -= s2 * 0.0216;
    gradZ += s2 * 0.0456;

    if (uDetailLevel > 0.3) {
      float c3 = cos(p.x * 0.95 - p.y * 0.65 + uTime * 2.1);
      gradX += c3 * 0.0304;
      gradZ -= c3 * 0.0208;
    }

    if (uDetailLevel > 0.8) {
      float s4 = sin(p.x * 1.55 + p.y * 1.25 - uTime * 2.6);
      gradX -= s4 * 0.0310;
      gradZ -= s4 * 0.0250;
    }

    vec3 normal = normalize(vec3(-gradX * normalFade, 1.0, -gradZ * normalFade));

    // Fast Schlick Fresnel
    float ndv = max(dot(viewDir, normal), 0.0);
    float invNdv = 1.0 - ndv;
    float invNdv2 = invNdv * invNdv;
    float fresnel = clamp(0.06 + 0.88 * (invNdv2 * invNdv2), 0.0, 1.0);

    // Subtle subsurface scatter on backlit crests + warm sunset reflection boost
    float crestFactor = smoothstep(-0.25, 0.45, vWaveHeight);
    float backScatter = max(dot(viewDir, -uSunDir), 0.0) * crestFactor * 0.42;
    vec3 waterColor = mix(uDeepColor, uCrestColor, crestFactor * 0.68 + backScatter);

    vec3 reflectDir = reflect(-viewDir, normal);
    float skyGrad = sqrt(clamp(reflectDir.y, 0.0, 1.0));
    vec3 skyReflect = mix(uHorizonColor, uSkyColor, skyGrad);

    vec3 color = mix(waterColor, skyReflect, fresnel);

    // Grounded hull contact darkening around the vessel footprint
    vec2 relShip = p - uShipPos.xz;
    float hullDist = length(vec2(relShip.x * 0.32, relShip.y * 0.10));
    float hullShadow = smoothstep(0.95, 1.95, hullDist);
    color *= mix(0.62, 1.0, hullShadow);

    // Fast repeated-squaring specular sun glitter
    vec3 halfVec = normalize(uSunDir + viewDir);
    float ndh = max(dot(normal, halfVec), 0.0);
    float s2p = ndh * ndh;
    float s4p = s2p * s2p;
    float s8p = s4p * s4p;
    float s16p = s8p * s8p;
    float specBroad = s16p * s8p * s4p;
    float s64p = s16p * s16p * s16p * s16p;
    float specTight = s64p * s64p * s16p * s8p;

    color += uSunColor * (specTight * 1.4 + specBroad * 0.16) * hullShadow;

    float d = dist * 0.0080;
    float fogFactor = 1.0 - exp(-d * d * 1.32);
    color = mix(color, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(color, 1.0);
  }
`;

const WAKE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const WAKE_FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;
  uniform float uTime;
  uniform vec3 uFoamColor;

  void main() {
    // V-shaped Kelvin wake & foam streaks trailing aft (vUv.y: 0 = bow, 1 = stern/trail)
    float xDist = abs(vUv.x - 0.5) * 2.0;
    float spread = mix(0.08, 0.92, vUv.y);
    float edgeDist = abs(xDist - spread * 0.72);
    float vLine = exp(-edgeDist * edgeDist * 38.0);
    float innerWash = (1.0 - smoothstep(0.0, spread * 0.78, xDist)) * 0.28;

    float streak = sin(vUv.y * 28.0 - uTime * 3.4 + xDist * 10.0) * 0.5 + 0.5;
    float fadeLong = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
    float alpha = (vLine * (0.45 + 0.35 * streak) + innerWash * streak) * fadeLong * 0.55;

    gl_FragColor = vec4(uFoamColor, clamp(alpha, 0.0, 0.6));
  }
`;

@Component({
  selector: 'app-hero-prototype',
  standalone: true,
  templateUrl: './hero-prototype.component.html',
  styleUrl: './hero-prototype.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeroPrototypeComponent implements AfterViewInit {
  private readonly ngZone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);

  private readonly hostRef = viewChild<ElementRef<HTMLDivElement>>('sceneHost');

  protected readonly webglAvailable = signal(true);
  protected readonly forceFallback = signal(false);
  protected readonly reducedMotion = signal(false);
  protected readonly fps = signal<number | null>(null);
  protected readonly qualityTier = signal<QualityTier>('high');
  protected readonly canvasResolution = signal<string>('');
  protected readonly gpuInfo = signal<string>('');
  protected readonly isSoftwareRenderer = signal(false);
  protected readonly activePreset = signal<CameraPresetId>('hero');
  protected readonly cameraPresets: readonly CameraPreset[] = [
    CAMERA_PRESETS.hero,
    CAMERA_PRESETS.bridge,
    CAMERA_PRESETS.horizon,
  ];

  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private skyMaterial: THREE.ShaderMaterial | null = null;
  private oceanMaterial: THREE.ShaderMaterial | null = null;
  private wakeMaterial: THREE.ShaderMaterial | null = null;
  private shipGroup: THREE.Group | null = null;
  private rafId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private intersectionObserver: IntersectionObserver | null = null;

  private isVisible = true;
  private isDocumentVisible = true;
  private pointerX = 0;
  private pointerY = 0;
  private smoothedPointerX = 0;
  private smoothedPointerY = 0;
  private elapsedAccum = 0;
  private choreographyProgress = 0;
  private choreographyActive = true;
  private readonly choreographyDuration = 9.0;
  private lastFrameTime = 0;
  private lastDt = 1 / 60;
  private fpsFrames = 0;
  private fpsWindowStart = 0;
  private lowFpsStreak = 0;
  private highFpsStreak = 0;
  private viewportWidth = 1280;
  private viewportHeight = 720;

  // 4-stage maritime commercial camera spline:
  // 1) Wide establishing -> 2) Diagonal bow sweep -> 3) Broadside length track -> 4) 3/4 Hero
  private readonly cameraSpline = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-16.0, 11.5, 32.0),
      new THREE.Vector3(23.0, 4.2, -6.5),
      new THREE.Vector3(24.5, 5.4, 10.5),
      CAMERA_PRESETS.hero.position.clone(),
    ],
    false,
    'centripetal',
    0.5,
  );

  private readonly lookAtSpline = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(1.5, 2.5, -1.0),
      new THREE.Vector3(7.5, 2.5, -8.5),
      new THREE.Vector3(0.5, 3.2, 0.5),
      CAMERA_PRESETS.hero.lookAt.clone(),
    ],
    false,
    'centripetal',
    0.5,
  );

  // Pre-allocated vectors for zero-GC per-frame camera interpolation
  private readonly currentLookAt = CAMERA_PRESETS.hero.lookAt.clone();
  private readonly desiredCamPos = new THREE.Vector3();
  private readonly desiredLookAt = new THREE.Vector3();
  private readonly offsetVec = new THREE.Vector3();
  private readonly shipOrigin = new THREE.Vector3(1.5, 0.05, -0.5);
  private readonly disposables: Array<{ dispose: () => void }> = [];

  ngAfterViewInit(): void {
    const motionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    this.reducedMotion.set(motionQuery?.matches ?? false);

    const onMotionChange = (event: MediaQueryListEvent): void => {
      this.reducedMotion.set(event.matches);
      if (event.matches) {
        this.stopAnimationLoop();
        this.renderSingleFrame(0);
      } else {
        this.syncLoopState();
      }
    };

    const onVisibilityChange = (): void => {
      this.isDocumentVisible = typeof document === 'undefined' || !document.hidden;
      this.syncLoopState();
    };

    motionQuery?.addEventListener('change', onMotionChange);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }

    this.destroyRef.onDestroy(() => {
      motionQuery?.removeEventListener('change', onMotionChange);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      this.cleanupScene();
    });

    this.initScene();
  }

  protected toggleFallbackPreview(): void {
    this.forceFallback.update((value) => !value);
    this.syncLoopState();
  }

  protected selectCameraPreset(presetId: CameraPresetId): void {
    this.activePreset.set(presetId);
    this.choreographyActive = false;
    this.choreographyProgress = 1;
    if (this.reducedMotion()) {
      this.snapCameraToPreset(presetId);
      this.renderSingleFrame(this.elapsedAccum);
    }
  }

  protected replayChoreography(): void {
    if (this.reducedMotion()) {
      return;
    }
    this.activePreset.set('hero');
    this.choreographyProgress = 0;
    this.choreographyActive = true;
    if (this.camera) {
      this.cameraSpline.getPoint(0, this.camera.position);
      this.lookAtSpline.getPoint(0, this.currentLookAt);
      this.camera.lookAt(this.currentLookAt);
    }
  }

  protected onPointerMove(event: PointerEvent): void {
    if (this.reducedMotion() || this.forceFallback()) {
      return;
    }
    const host = this.hostRef()?.nativeElement;
    if (!host) {
      return;
    }
    const rect = host.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      this.pointerX = Math.max(-1, Math.min(1, nx));
      this.pointerY = Math.max(-1, Math.min(1, ny));
    }
  }

  private initScene(): void {
    const host = this.hostRef()?.nativeElement;
    if (!host || !this.supportsWebGL()) {
      this.webglAvailable.set(false);
      return;
    }

    try {
      this.viewportWidth = host.clientWidth || 1280;
      this.viewportHeight = host.clientHeight || 720;

      const renderer = new THREE.WebGLRenderer({
        antialias: false,
        powerPreference: 'high-performance',
      });
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      host.appendChild(renderer.domElement);

      const detectedGpu = this.detectGpuRenderer(renderer);
      const softwareGpu = /swiftshader|llvmpipe|software|basic render/i.test(detectedGpu);
      this.gpuInfo.set(detectedGpu);
      this.isSoftwareRenderer.set(softwareGpu);

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0xc98f5c, 0.0042);

      const camera = new THREE.PerspectiveCamera(
        CAMERA_PRESETS.hero.fov,
        this.viewportWidth / this.viewportHeight,
        0.5,
        280,
      );

      if (this.reducedMotion()) {
        this.choreographyActive = false;
        this.choreographyProgress = 1;
        camera.position.copy(CAMERA_PRESETS.hero.position);
        this.currentLookAt.copy(CAMERA_PRESETS.hero.lookAt);
      } else {
        this.choreographyActive = true;
        this.choreographyProgress = 0;
        this.cameraSpline.getPoint(0, camera.position);
        this.lookAtSpline.getPoint(0, this.currentLookAt);
      }
      camera.lookAt(this.currentLookAt);

      const sunDir = new THREE.Vector3(-0.58, 0.14, -0.8).normalize();

      this.addSkyDome(scene, sunDir);
      this.addLighting(scene, sunDir);
      this.addOcean(scene, sunDir);
      this.addCargoShip(scene);

      this.renderer = renderer;
      this.scene = scene;
      this.camera = camera;

      this.applyQualityTier(softwareGpu ? 'low' : 'high', true);
      this.observeResizeAndVisibility(host);
      this.renderSingleFrame(0);
      this.syncLoopState();
    } catch {
      this.webglAvailable.set(false);
      this.cleanupScene();
    }
  }

  private supportsWebGL(): boolean {
    if (typeof document === 'undefined') {
      return false;
    }
    try {
      const canvas = document.createElement('canvas');
      return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
    } catch {
      return false;
    }
  }

  private detectGpuRenderer(renderer: THREE.WebGLRenderer): string {
    try {
      const gl = renderer.getContext();
      const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
      if (debugExt) {
        const unmasked = gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL);
        if (typeof unmasked === 'string' && unmasked.length > 0) {
          return unmasked;
        }
      }
      const fallback = gl.getParameter(gl.RENDERER);
      return typeof fallback === 'string' ? fallback : 'WebGL GPU';
    } catch {
      return 'WebGL GPU';
    }
  }

  private addSkyDome(scene: THREE.Scene, sunDir: THREE.Vector3): void {
    const skyGeo = new THREE.SphereGeometry(220, 16, 10);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uZenithColor: { value: new THREE.Color(0x163a5f) },
        uMidSkyColor: { value: new THREE.Color(0x3a5d7c) },
        uHorizonColor: { value: new THREE.Color(0xc98f5c) },
        uGlowColor: { value: new THREE.Color(0xffca80) },
        uSunDir: { value: sunDir },
      },
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
    });

    scene.add(new THREE.Mesh(skyGeo, skyMat));
    this.skyMaterial = skyMat;
    this.disposables.push(skyGeo, skyMat);
  }

  private addLighting(scene: THREE.Scene, sunDir: THREE.Vector3): void {
    const hemi = new THREE.HemisphereLight(0xa8c8e6, 0x26445e, 1.6);
    scene.add(hemi);

    // Primary golden-hour sunset rim light for crisp container & superstructure highlights
    const horizonRim = new THREE.DirectionalLight(0xffcb82, 2.95);
    horizonRim.position.copy(sunDir).multiplyScalar(45);
    scene.add(horizonRim);

    // Cool coastal sky fill preserving shadow detail across Ocean Navy hull plating
    const keyFill = new THREE.DirectionalLight(0x9fc4e8, 1.5);
    keyFill.position.set(24, 20, 22);
    scene.add(keyFill);
  }

  private addOcean(scene: THREE.Scene, sunDir: THREE.Vector3): void {
    const oceanGeo = new THREE.PlaneGeometry(240, 240, 24, 24);
    oceanGeo.rotateX(-Math.PI / 2);

    const oceanMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uDetailLevel: { value: 1.0 },
        uCameraPos: { value: CAMERA_PRESETS.hero.position.clone() },
        uSunDir: { value: sunDir },
        uDeepColor: { value: new THREE.Color(0x0c2d48) },
        uCrestColor: { value: new THREE.Color(0x1f5278) },
        uSkyColor: { value: new THREE.Color(0x285175) },
        uHorizonColor: { value: new THREE.Color(0xc88f5c) },
        uSunColor: { value: new THREE.Color(0xffd28c) },
        uFogColor: { value: new THREE.Color(0xc98f5c) },
        uShipPos: { value: this.shipOrigin.clone() },
      },
      vertexShader: OCEAN_VERTEX_SHADER,
      fragmentShader: OCEAN_FRAGMENT_SHADER,
    });

    scene.add(new THREE.Mesh(oceanGeo, oceanMat));
    this.oceanMaterial = oceanMat;
    this.disposables.push(oceanGeo, oceanMat);
  }

  private createContainerTexture(): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') {
      return null;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return null;
    }

    ctx.fillStyle = '#e8e8e8';
    ctx.fillRect(0, 0, 128, 64);

    // Corrugated vertical ribs
    for (let x = 4; x < 124; x += 6) {
      ctx.fillStyle = x % 12 === 4 ? '#c4c4c4' : '#ffffff';
      ctx.fillRect(x, 4, 3, 56);
    }

    // Top/bottom structural frame rails
    ctx.strokeStyle = '#9a9a9a';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 124, 60);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.disposables.push(tex);
    return tex;
  }

  private createHullBumpTexture(): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') {
      return null;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return null;
    }

    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 64);

    // Subtle steel plate weld lines
    ctx.strokeStyle = '#626262';
    ctx.lineWidth = 1;
    for (let y = 16; y < 64; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(128, y);
      ctx.stroke();
    }
    for (let x = 16; x < 128; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 64);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 2);
    this.disposables.push(tex);
    return tex;
  }

  private addCargoShip(scene: THREE.Scene): void {
    const ship = new THREE.Group();
    const hullBump = this.createHullBumpTexture();
    const containerTex = this.createContainerTexture();

    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x102a43,
      roughness: 0.44,
      metalness: 0.45,
      bumpMap: hullBump,
      bumpScale: 0.03,
    });
    const antiFoulingMat = new THREE.MeshStandardMaterial({
      color: 0x6e312b,
      roughness: 0.56,
      metalness: 0.22,
    });
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x1a3954,
      roughness: 0.62,
      metalness: 0.2,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: 0x0b1929,
      roughness: 0.55,
      metalness: 0.5,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: 0xb68b55,
      roughness: 0.34,
      metalness: 0.68,
    });
    const superMat = new THREE.MeshStandardMaterial({
      color: 0xe9ecef,
      roughness: 0.44,
      metalness: 0.15,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x091826,
      emissive: 0xdca563,
      emissiveIntensity: 1.15,
      roughness: 0.2,
      metalness: 0.85,
    });
    const portLightMat = new THREE.MeshBasicMaterial({ color: 0xe05252 });
    const starboardLightMat = new THREE.MeshBasicMaterial({ color: 0x45c486 });

    this.disposables.push(
      hullMat,
      antiFoulingMat,
      deckMat,
      darkSteelMat,
      bronzeMat,
      superMat,
      glassMat,
      portLightMat,
      starboardLightMat,
    );

    // Sculpted hull footprint with flared bow & tapered stern transom
    const hullProfile = new THREE.Shape();
    hullProfile.moveTo(0, -13.8);
    hullProfile.quadraticCurveTo(2.15, -10.8, 2.5, -6.4);
    hullProfile.lineTo(2.5, 9.6);
    hullProfile.quadraticCurveTo(2.35, 11.4, 1.55, 11.9);
    hullProfile.lineTo(-1.55, 11.9);
    hullProfile.quadraticCurveTo(-2.35, 11.4, -2.5, 9.6);
    hullProfile.lineTo(-2.5, -6.4);
    hullProfile.quadraticCurveTo(-2.15, -10.8, 0, -13.8);

    const lowerHullGeo = new THREE.ExtrudeGeometry(hullProfile, {
      depth: 0.88,
      bevelEnabled: false,
      curveSegments: 8,
    });
    lowerHullGeo.rotateX(Math.PI / 2);
    const lowerHull = new THREE.Mesh(lowerHullGeo, antiFoulingMat);
    lowerHull.position.y = 0.56;
    ship.add(lowerHull);

    // Bulbous bow fairing at waterline
    const bulbGeo = new THREE.SphereGeometry(0.68, 10, 8);
    bulbGeo.scale(0.65, 0.72, 2.1);
    const bulb = new THREE.Mesh(bulbGeo, antiFoulingMat);
    bulb.position.set(0, 0.25, -13.6);
    ship.add(bulb);

    const upperHullGeo = new THREE.ExtrudeGeometry(hullProfile, {
      depth: 1.82,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 1,
      curveSegments: 8,
    });
    upperHullGeo.rotateX(Math.PI / 2);
    const upperHull = new THREE.Mesh(upperHullGeo, hullMat);
    upperHull.position.y = 2.34;
    ship.add(upperHull);

    // Bronze sheer/waterline trim
    const trimGeo = new THREE.ExtrudeGeometry(hullProfile, {
      depth: 0.14,
      bevelEnabled: false,
      curveSegments: 8,
    });
    trimGeo.rotateX(Math.PI / 2);
    const trim = new THREE.Mesh(trimGeo, bronzeMat);
    trim.scale.set(1.015, 1, 1.005);
    trim.position.y = 0.72;
    ship.add(trim);

    const deckGeo = new THREE.ExtrudeGeometry(hullProfile, {
      depth: 0.14,
      bevelEnabled: false,
      curveSegments: 8,
    });
    deckGeo.rotateX(Math.PI / 2);
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.scale.set(0.95, 1, 0.98);
    deck.position.y = 2.44;
    ship.add(deck);

    // Raised forecastle bow deck + anchor pockets + bow bulwark
    const forecastleGeo = new THREE.BoxGeometry(3.2, 0.62, 3.6);
    const forecastle = new THREE.Mesh(forecastleGeo, hullMat);
    forecastle.position.set(0, 2.66, -9.9);
    ship.add(forecastle);

    const anchorGeo = new THREE.BoxGeometry(0.18, 0.45, 0.36);
    const portAnchor = new THREE.Mesh(anchorGeo, bronzeMat);
    portAnchor.position.set(-1.35, 1.85, -11.4);
    portAnchor.rotation.y = 0.45;
    ship.add(portAnchor);

    const stbdAnchor = new THREE.Mesh(anchorGeo, bronzeMat);
    stbdAnchor.position.set(1.35, 1.85, -11.4);
    stbdAnchor.rotation.y = -0.45;
    ship.add(stbdAnchor);

    // Hatch covers under container bays
    const hatchGeo = new THREE.BoxGeometry(4.2, 0.18, 2.5);
    const zBays = [-6.8, -4.1, -1.4, 1.3, 4.0];
    for (const z of zBays) {
      const hatch = new THREE.Mesh(hatchGeo, darkSteelMat);
      hatch.position.set(0, 2.52, z);
      ship.add(hatch);
    }

    // Perimeter deck railings (1 lightweight LineSegments draw call)
    const railPoints: number[] = [];
    const hullEdges: Array<[number, number]> = [
      [0, -13.4],
      [-2.0, -10.2],
      [-2.38, -6.2],
      [-2.38, 9.5],
      [-1.5, 11.6],
      [1.5, 11.6],
      [2.38, 9.5],
      [2.38, -6.2],
      [2.0, -10.2],
      [0, -13.4],
    ];
    for (let i = 0; i < hullEdges.length - 1; i++) {
      const [x1, z1] = hullEdges[i];
      const [x2, z2] = hullEdges[i + 1];
      const yBase = z1 < -8.2 && z2 < -8.2 ? 2.98 : 2.46;
      const yTop = yBase + 0.32;
      railPoints.push(x1, yTop, z1, x2, yTop, z2);
      railPoints.push(x1, yBase, z1, x1, yTop, z1);
    }
    const railGeo = new THREE.BufferGeometry();
    railGeo.setAttribute('position', new THREE.Float32BufferAttribute(railPoints, 3));
    const railMat = new THREE.LineBasicMaterial({ color: 0xbfd0e0, transparent: true, opacity: 0.72 });
    ship.add(new THREE.LineSegments(railGeo, railMat));

    // Lashing bridges between container bays
    const lashingGeo = new THREE.BoxGeometry(4.1, 1.65, 0.1);
    for (const z of [-5.45, -2.75, -0.05, 2.65]) {
      const lashing = new THREE.Mesh(lashingGeo, darkSteelMat);
      lashing.position.set(0, 3.3, z);
      ship.add(lashing);
    }

    // Tiered aft accommodation & navigation bridge
    const deckHouse1Geo = new THREE.BoxGeometry(3.85, 1.65, 3.2);
    const deckHouse1 = new THREE.Mesh(deckHouse1Geo, superMat);
    deckHouse1.position.set(0, 3.22, 7.7);
    ship.add(deckHouse1);

    const cabinStripGeo = new THREE.BoxGeometry(3.9, 0.2, 2.7);
    const cabinStrip = new THREE.Mesh(cabinStripGeo, glassMat);
    cabinStrip.position.set(0, 3.55, 7.65);
    ship.add(cabinStrip);

    const deckHouse2Geo = new THREE.BoxGeometry(3.45, 1.15, 2.5);
    const deckHouse2 = new THREE.Mesh(deckHouse2Geo, superMat);
    deckHouse2.position.set(0, 4.55, 7.8);
    ship.add(deckHouse2);

    const cabinStrip2 = new THREE.Mesh(cabinStripGeo, glassMat);
    cabinStrip2.scale.set(0.9, 0.9, 0.85);
    cabinStrip2.position.set(0, 4.65, 7.75);
    ship.add(cabinStrip2);

    const bridgeGeo = new THREE.BoxGeometry(4.95, 0.75, 1.6);
    const bridge = new THREE.Mesh(bridgeGeo, superMat);
    bridge.position.set(0, 5.45, 7.35);
    ship.add(bridge);

    const bridgeGlassGeo = new THREE.BoxGeometry(4.75, 0.34, 1.65);
    const bridgeGlass = new THREE.Mesh(bridgeGlassGeo, glassMat);
    bridgeGlass.position.set(0, 5.5, 7.31);
    ship.add(bridgeGlass);

    // Port & Starboard lifeboat pods on aft davits
    const lifeboatGeo = new THREE.CapsuleGeometry(0.24, 0.85, 4, 8);
    lifeboatGeo.rotateX(Math.PI / 2);
    const portLifeboat = new THREE.Mesh(lifeboatGeo, bronzeMat);
    portLifeboat.position.set(-2.15, 3.25, 8.2);
    ship.add(portLifeboat);

    const stbdLifeboat = new THREE.Mesh(lifeboatGeo, bronzeMat);
    stbdLifeboat.position.set(2.15, 3.25, 8.2);
    ship.add(stbdLifeboat);

    // Port (red) and Starboard (green) navigation wing sidelights
    const navLightGeo = new THREE.SphereGeometry(0.08, 6, 6);
    const portNav = new THREE.Mesh(navLightGeo, portLightMat);
    portNav.position.set(-2.45, 5.65, 7.3);
    ship.add(portNav);

    const stbdNav = new THREE.Mesh(navLightGeo, starboardLightMat);
    stbdNav.position.set(2.45, 5.65, 7.3);
    ship.add(stbdNav);

    // Funnel with bronze collar & dual exhaust stacks
    const funnelGeo = new THREE.BoxGeometry(1.2, 1.65, 1.7);
    const funnel = new THREE.Mesh(funnelGeo, hullMat);
    funnel.position.set(0, 4.75, 9.65);
    ship.add(funnel);

    const funnelBandGeo = new THREE.BoxGeometry(1.25, 0.34, 1.74);
    const funnelBand = new THREE.Mesh(funnelBandGeo, bronzeMat);
    funnelBand.position.set(0, 5.25, 9.65);
    ship.add(funnelBand);

    const exhaustGeo = new THREE.CylinderGeometry(0.16, 0.18, 0.45, 8);
    const ex1 = new THREE.Mesh(exhaustGeo, darkSteelMat);
    ex1.position.set(-0.22, 5.72, 9.75);
    ship.add(ex1);
    const ex2 = new THREE.Mesh(exhaustGeo, darkSteelMat);
    ex2.position.set(0.22, 5.72, 9.75);
    ship.add(ex2);

    // Radar mast, dual scanners & beacon
    const mastGeo = new THREE.CylinderGeometry(0.05, 0.1, 2.4, 6);
    const mast = new THREE.Mesh(mastGeo, superMat);
    mast.position.set(0, 6.9, 7.35);
    ship.add(mast);

    const radarMainGeo = new THREE.BoxGeometry(1.4, 0.08, 0.14);
    const radarMain = new THREE.Mesh(radarMainGeo, superMat);
    radarMain.position.set(0, 7.55, 7.35);
    ship.add(radarMain);

    const radarYardGeo = new THREE.BoxGeometry(0.95, 0.06, 0.1);
    const radarYard = new THREE.Mesh(radarYardGeo, superMat);
    radarYard.position.set(0, 6.95, 7.35);
    ship.add(radarYard);

    const beaconGeo = new THREE.SphereGeometry(0.11, 8, 8);
    const beacon = new THREE.Mesh(beaconGeo, glassMat);
    beacon.position.set(0, 8.12, 7.35);
    ship.add(beacon);

    // Forward mast near bow
    const bowMastGeo = new THREE.CylinderGeometry(0.04, 0.07, 1.85, 6);
    const bowMast = new THREE.Mesh(bowMastGeo, superMat);
    bowMast.position.set(0, 3.85, -11.0);
    ship.add(bowMast);

    // Batched corrugated containers via 1 InstancedMesh draw call
    const containerGeo = new THREE.BoxGeometry(0.88, 0.78, 2.45);
    const containerMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: containerTex,
      roughness: 0.48,
      metalness: 0.28,
    });

    const palette = [
      new THREE.Color(0x102a43), // Ocean Navy
      new THREE.Color(0x1d4266), // Maritime Blue
      new THREE.Color(0x4b647d), // Slate
      new THREE.Color(0xb68b55), // Muted Bronze
      new THREE.Color(0xd6dadf), // Off-white
      new THREE.Color(0x6e352e), // Maritime Rust
    ];

    const xCols = [-1.52, -0.52, 0.52, 1.52];
    const maxCount = zBays.length * xCols.length * 4;
    const containers = new THREE.InstancedMesh(containerGeo, containerMat, maxCount);

    const dummy = new THREE.Object3D();
    let idx = 0;

    zBays.forEach((z, bayIdx) => {
      xCols.forEach((x, colIdx) => {
        const maxTiers = bayIdx === 0 ? 2 : bayIdx === 4 ? 3 : (bayIdx + colIdx) % 2 === 0 ? 4 : 3;
        for (let tier = 0; tier < maxTiers; tier++) {
          if (tier === 3 && (bayIdx * 5 + colIdx) % 3 === 1) {
            continue;
          }
          dummy.position.set(x, 2.98 + tier * 0.82, z);
          dummy.updateMatrix();
          containers.setMatrixAt(idx, dummy.matrix);
          const color = palette[(bayIdx * 7 + colIdx * 3 + tier) % palette.length];
          containers.setColorAt(idx, color);
          idx++;
        }
      });
    });

    containers.count = idx;
    containers.instanceMatrix.needsUpdate = true;
    if (containers.instanceColor) {
      containers.instanceColor.needsUpdate = true;
    }
    ship.add(containers);

    // Subtle Kelvin bow wake ribbon along waterline
    const wakeGeo = new THREE.PlaneGeometry(11.5, 29);
    wakeGeo.rotateX(-Math.PI / 2);
    const wakeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uFoamColor: { value: new THREE.Color(0xe6d6c3) },
      },
      vertexShader: WAKE_VERTEX_SHADER,
      fragmentShader: WAKE_FRAGMENT_SHADER,
    });
    const wakeMesh = new THREE.Mesh(wakeGeo, wakeMat);
    wakeMesh.position.set(0, 0.08, 1.2);
    ship.add(wakeMesh);
    this.wakeMaterial = wakeMat;

    this.disposables.push(
      lowerHullGeo,
      bulbGeo,
      upperHullGeo,
      trimGeo,
      deckGeo,
      forecastleGeo,
      anchorGeo,
      hatchGeo,
      railGeo,
      railMat,
      lashingGeo,
      deckHouse1Geo,
      cabinStripGeo,
      deckHouse2Geo,
      bridgeGeo,
      bridgeGlassGeo,
      lifeboatGeo,
      navLightGeo,
      funnelGeo,
      funnelBandGeo,
      exhaustGeo,
      mastGeo,
      radarMainGeo,
      radarYardGeo,
      beaconGeo,
      bowMastGeo,
      containerGeo,
      containerMat,
      wakeGeo,
      wakeMat,
    );

    ship.rotation.y = -0.62;
    ship.position.copy(this.shipOrigin);
    scene.add(ship);
    this.shipGroup = ship;
  }

  private applyQualityTier(tier: QualityTier, forceResize = false): void {
    const previous = this.qualityTier();
    if (!forceResize && previous === tier) {
      return;
    }

    if (previous !== tier) {
      this.qualityTier.set(tier);
    }

    if (!this.renderer) {
      return;
    }

    const nativeDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const isCompact = this.viewportWidth < 768;

    let targetDpr = 1;
    let detailLevel = 1.0;

    if (tier === 'high') {
      targetDpr = Math.min(nativeDpr, isCompact ? 1.0 : 1.2);
      detailLevel = 1.0;
    } else if (tier === 'medium') {
      targetDpr = Math.min(nativeDpr, 0.92);
      detailLevel = 0.5;
    } else {
      targetDpr = 0.68;
      detailLevel = 0.0;
    }

    this.renderer.setPixelRatio(targetDpr);
    this.renderer.setSize(this.viewportWidth, this.viewportHeight, false);

    const backingW = Math.round(this.viewportWidth * targetDpr);
    const backingH = Math.round(this.viewportHeight * targetDpr);
    this.canvasResolution.set(
      `${this.viewportWidth}×${this.viewportHeight} (${backingW}×${backingH} px)`,
    );

    if (this.oceanMaterial) {
      this.oceanMaterial.uniforms['uDetailLevel'].value = detailLevel;
    }
  }

  private evaluateAdaptiveQuality(measuredFps: number): void {
    const current = this.qualityTier();

    if (measuredFps < 45) {
      this.lowFpsStreak++;
      this.highFpsStreak = 0;

      if (this.lowFpsStreak >= 2) {
        this.lowFpsStreak = 0;
        if (current === 'high') {
          this.applyQualityTier('medium');
        } else if (current === 'medium') {
          this.applyQualityTier('low');
        }
      }
    } else if (measuredFps >= 56) {
      this.highFpsStreak++;
      this.lowFpsStreak = 0;

      if (this.highFpsStreak >= 5) {
        this.highFpsStreak = 0;
        if (current === 'low') {
          this.applyQualityTier('medium');
        } else if (current === 'medium') {
          this.applyQualityTier('high');
        }
      }
    } else {
      this.lowFpsStreak = 0;
      this.highFpsStreak = 0;
    }
  }

  private syncLoopState(): void {
    const shouldAnimate =
      this.webglAvailable() &&
      !this.forceFallback() &&
      !this.reducedMotion() &&
      this.isVisible &&
      this.isDocumentVisible;

    if (shouldAnimate) {
      this.startAnimationLoop();
    } else {
      this.stopAnimationLoop();
    }
  }

  private startAnimationLoop(): void {
    if (this.rafId !== null || !this.renderer) {
      return;
    }

    this.lastFrameTime = performance.now();
    this.fpsWindowStart = this.lastFrameTime;
    this.fpsFrames = 0;

    this.ngZone.runOutsideAngular(() => {
      const tick = (now: number): void => {
        const dt = Math.min((now - this.lastFrameTime) * 0.001, 0.1);
        this.lastFrameTime = now;
        this.lastDt = dt;
        this.elapsedAccum += dt;

        this.renderSingleFrame(this.elapsedAccum);

        this.fpsFrames++;
        const windowElapsed = now - this.fpsWindowStart;
        if (windowElapsed >= 1000) {
          const measuredFps = Math.round((this.fpsFrames * 1000) / windowElapsed);
          this.fpsFrames = 0;
          this.fpsWindowStart = now;
          this.ngZone.run(() => {
            this.fps.set(measuredFps);
            this.evaluateAdaptiveQuality(measuredFps);
          });
        }

        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    });
  }

  private stopAnimationLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private snapCameraToPreset(presetId: CameraPresetId): void {
    if (!this.camera) {
      return;
    }
    const preset = CAMERA_PRESETS[presetId];
    const aspect = this.viewportWidth / Math.max(this.viewportHeight, 1);
    const mobilePullback = aspect < 1 ? Math.min(1.38, 1 + (1 - aspect) * 0.55) : 1;

    this.camera.position.copy(preset.position).multiplyScalar(mobilePullback);
    this.currentLookAt.copy(preset.lookAt);
    this.camera.fov = aspect < 1 ? preset.fov + 4 : preset.fov;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.currentLookAt);
  }

  private renderSingleFrame(elapsed: number): void {
    if (!this.renderer || !this.scene || !this.camera) {
      return;
    }

    const dt = this.lastDt;
    const preset = CAMERA_PRESETS[this.activePreset()];
    const aspect = this.viewportWidth / Math.max(this.viewportHeight, 1);
    const isPortrait = aspect < 1;
    // Responsive framing: gently pull back and widen FOV on mobile portrait screens
    const distanceScale = isPortrait ? Math.min(1.38, 1 + (1 - aspect) * 0.55) : 1;
    const targetFov = isPortrait ? preset.fov + 4 : preset.fov;

    if (this.reducedMotion()) {
      this.snapCameraToPreset(this.activePreset());
    } else {
      // Damped subtle pointer parallax
      const pointerDamp = 1 - Math.exp(-5.0 * dt);
      this.smoothedPointerX += (this.pointerX - this.smoothedPointerX) * pointerDamp;
      this.smoothedPointerY += (this.pointerY - this.smoothedPointerY) * pointerDamp;

      const parallaxScale = isPortrait ? 0.35 : 1.0;

      if (this.choreographyActive && this.choreographyProgress < 1) {
        this.choreographyProgress = Math.min(
          1,
          this.choreographyProgress + dt / this.choreographyDuration,
        );
        // Quintic smootherstep for smooth acceleration & deceleration across all 4 stages
        const t = this.choreographyProgress;
        const eased = t * t * t * (t * (t * 6 - 15) + 10);

        this.cameraSpline.getPoint(eased, this.desiredCamPos);
        this.lookAtSpline.getPoint(eased, this.desiredLookAt);

        if (isPortrait) {
          this.offsetVec.subVectors(this.desiredCamPos, this.desiredLookAt).multiplyScalar(distanceScale);
          this.desiredCamPos.copy(this.desiredLookAt).add(this.offsetVec);
        }

        // Subtle blend-in of pointer parallax as camera settles into final hero angle
        const settleWeight = Math.max(0, (eased - 0.7) / 0.3);
        this.desiredCamPos.x += this.smoothedPointerX * 0.85 * parallaxScale * settleWeight;
        this.desiredCamPos.y -= this.smoothedPointerY * 0.38 * parallaxScale * settleWeight;

        const splineDamp = 1 - Math.exp(-5.5 * dt);
        this.camera.position.lerp(this.desiredCamPos, splineDamp);
        this.currentLookAt.lerp(this.desiredLookAt, splineDamp);

        if (this.choreographyProgress >= 1) {
          this.choreographyActive = false;
        }
      } else {
        const driftX = Math.sin(elapsed * 0.16) * 0.55 + this.smoothedPointerX * 0.95 * parallaxScale;
        const driftY = Math.cos(elapsed * 0.21) * 0.22 - this.smoothedPointerY * 0.42 * parallaxScale;

        this.desiredLookAt.copy(preset.lookAt);
        this.offsetVec.subVectors(preset.position, preset.lookAt).multiplyScalar(distanceScale);
        this.desiredCamPos.copy(this.desiredLookAt).add(this.offsetVec);
        this.desiredCamPos.x += driftX;
        this.desiredCamPos.y += driftY;

        const camDamp = 1 - Math.exp(-3.4 * dt);
        this.camera.position.lerp(this.desiredCamPos, camDamp);
        this.currentLookAt.lerp(this.desiredLookAt, camDamp);
      }

      if (Math.abs(this.camera.fov - targetFov) > 0.02) {
        const fovDamp = 1 - Math.exp(-3.4 * dt);
        this.camera.fov += (targetFov - this.camera.fov) * fovDamp;
        this.camera.updateProjectionMatrix();
      }
      this.camera.lookAt(this.currentLookAt);
    }

    if (this.skyMaterial) {
      this.skyMaterial.uniforms['uTime'].value = elapsed;
    }

    if (this.oceanMaterial) {
      this.oceanMaterial.uniforms['uTime'].value = elapsed;
      (this.oceanMaterial.uniforms['uCameraPos'].value as THREE.Vector3).copy(
        this.camera.position,
      );
    }

    if (this.wakeMaterial) {
      this.wakeMaterial.uniforms['uTime'].value = elapsed;
    }

    if (this.shipGroup) {
      this.shipGroup.position.y = this.shipOrigin.y + Math.sin(elapsed * 0.85) * 0.14;
      this.shipGroup.rotation.z = Math.sin(elapsed * 0.68) * 0.018;
      this.shipGroup.rotation.x = Math.cos(elapsed * 0.52) * 0.012;
    }

    this.renderer.render(this.scene, this.camera);
  }

  private observeResizeAndVisibility(host: HTMLDivElement): void {
    const updateSize = (): void => {
      if (!this.renderer || !this.camera) {
        return;
      }
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (w > 0 && h > 0 && (w !== this.viewportWidth || h !== this.viewportHeight)) {
        this.viewportWidth = w;
        this.viewportHeight = h;
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.applyQualityTier(this.qualityTier(), true);
        this.renderSingleFrame(this.elapsedAccum);
      }
    };

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(updateSize);
      this.resizeObserver.observe(host);
    }

    if (typeof IntersectionObserver !== 'undefined') {
      this.intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          this.isVisible = entry ? entry.isIntersecting : true;
          this.syncLoopState();
        },
        { threshold: 0.05 },
      );
      this.intersectionObserver.observe(host);
    }
  }

  private cleanupScene(): void {
    this.stopAnimationLoop();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.intersectionObserver?.disconnect();
    this.intersectionObserver = null;

    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables.length = 0;

    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement.remove();
      this.renderer = null;
    }
    this.scene = null;
    this.camera = null;
    this.skyMaterial = null;
    this.oceanMaterial = null;
    this.wakeMaterial = null;
    this.shipGroup = null;
  }
}
