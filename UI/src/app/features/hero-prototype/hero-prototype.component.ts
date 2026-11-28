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
    sky = mix(sky, uZenithColor, smoothstep(0.18, 0.78, h));

    vec2 sunXZ = normalize(uSunDir.xz);
    vec2 dirXZ = normalize(dir.xz + vec2(0.0001));
    float sunAlign = max(dot(dirXZ, sunXZ), 0.0);
    float horizonBand = exp(-h * 6.5);
    float align2 = sunAlign * sunAlign;
    float sunDot = max(dot(dir, uSunDir), 0.0);
    float sunDot4 = sunDot * sunDot * sunDot * sunDot;
    float sunCore = sunDot4 * sunDot4 * sunDot4 * 0.42;

    sky += uGlowColor * (align2 * horizonBand * 0.65 + sunCore);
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

  varying vec3 vWorldPos;
  varying float vWaveHeight;

  void main() {
    vec3 toCam = uCameraPos - vWorldPos;
    float dist = length(toCam);
    vec3 viewDir = toCam / max(dist, 0.0001);
    vec2 p = vWorldPos.xz;

    // Single-pass analytical wave derivatives (replaces 4x finite-difference height sampling)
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

    // Fast Schlick Fresnel without pow()
    float ndv = max(dot(viewDir, normal), 0.0);
    float invNdv = 1.0 - ndv;
    float invNdv2 = invNdv * invNdv;
    float fresnel = clamp(0.06 + 0.88 * (invNdv2 * invNdv2), 0.0, 1.0);

    float crestFactor = smoothstep(-0.25, 0.45, vWaveHeight);
    vec3 waterColor = mix(uDeepColor, uCrestColor, crestFactor * 0.65);

    vec3 reflectDir = reflect(-viewDir, normal);
    float skyGrad = sqrt(clamp(reflectDir.y, 0.0, 1.0));
    vec3 skyReflect = mix(uHorizonColor, uSkyColor, skyGrad);

    vec3 color = mix(waterColor, skyReflect, fresnel);

    // Fast repeated-squaring specular highlights (avoids expensive pow() per pixel)
    vec3 halfVec = normalize(uSunDir + viewDir);
    float ndh = max(dot(normal, halfVec), 0.0);
    float s2p = ndh * ndh;
    float s4p = s2p * s2p;
    float s8p = s4p * s4p;
    float s16p = s8p * s8p;
    float specBroad = s16p * s8p * s4p; // ndh^28
    float s64p = s16p * s16p * s16p * s16p;
    float specTight = s64p * s64p * s16p * s8p; // ndh^152

    color += uSunColor * (specTight * 1.35 + specBroad * 0.16);

    float d = dist * 0.0082;
    float fogFactor = 1.0 - exp(-d * d * 1.35);
    color = mix(color, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(color, 1.0);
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

  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private oceanMaterial: THREE.ShaderMaterial | null = null;
  private shipGroup: THREE.Group | null = null;
  private rafId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private intersectionObserver: IntersectionObserver | null = null;

  private isVisible = true;
  private isDocumentVisible = true;
  private pointerX = 0;
  private pointerY = 0;
  private elapsedAccum = 0;
  private lastFrameTime = 0;
  private fpsFrames = 0;
  private fpsWindowStart = 0;
  private lowFpsStreak = 0;
  private highFpsStreak = 0;
  private viewportWidth = 1280;
  private viewportHeight = 720;

  private readonly baseCamPos = new THREE.Vector3(16.5, 4.3, 21.5);
  private readonly lookAtTarget = new THREE.Vector3(1.2, 2.5, -0.5);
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
      this.pointerX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      this.pointerY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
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

      // Avoid 4x MSAA bandwidth overhead; rely on adaptive DPR for sharp edges & 45-60 FPS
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
      scene.fog = new THREE.FogExp2(0xc98f5c, 0.0045);

      const camera = new THREE.PerspectiveCamera(
        40,
        this.viewportWidth / this.viewportHeight,
        0.5,
        280,
      );
      camera.position.copy(this.baseCamPos);
      camera.lookAt(this.lookAtTarget);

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
    this.disposables.push(skyGeo, skyMat);
  }

  private addLighting(scene: THREE.Scene, sunDir: THREE.Vector3): void {
    const hemi = new THREE.HemisphereLight(0xa3c4e2, 0x24425c, 1.55);
    scene.add(hemi);

    const horizonRim = new THREE.DirectionalLight(0xffc67d, 2.8);
    horizonRim.position.copy(sunDir).multiplyScalar(45);
    scene.add(horizonRim);

    const keyFill = new THREE.DirectionalLight(0x9bc2e6, 1.45);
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
        uCameraPos: { value: this.baseCamPos.clone() },
        uSunDir: { value: sunDir },
        uDeepColor: { value: new THREE.Color(0x0c2d48) },
        uCrestColor: { value: new THREE.Color(0x1d4e73) },
        uSkyColor: { value: new THREE.Color(0x285175) },
        uHorizonColor: { value: new THREE.Color(0xc48b5a) },
        uSunColor: { value: new THREE.Color(0xffd088) },
        uFogColor: { value: new THREE.Color(0xc98f5c) },
      },
      vertexShader: OCEAN_VERTEX_SHADER,
      fragmentShader: OCEAN_FRAGMENT_SHADER,
    });

    scene.add(new THREE.Mesh(oceanGeo, oceanMat));
    this.oceanMaterial = oceanMat;
    this.disposables.push(oceanGeo, oceanMat);
  }

  private addCargoShip(scene: THREE.Scene): void {
    const ship = new THREE.Group();

    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x152d44,
      roughness: 0.45,
      metalness: 0.4,
    });
    const antiFoulingMat = new THREE.MeshStandardMaterial({
      color: 0x6e312b,
      roughness: 0.58,
      metalness: 0.2,
    });
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x204260,
      roughness: 0.6,
      metalness: 0.2,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: 0xb68b55,
      roughness: 0.35,
      metalness: 0.65,
    });
    const superMat = new THREE.MeshStandardMaterial({
      color: 0xe6e8eb,
      roughness: 0.45,
      metalness: 0.15,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x091826,
      emissive: 0xc9965b,
      emissiveIntensity: 1.05,
      roughness: 0.2,
      metalness: 0.8,
    });

    this.disposables.push(hullMat, antiFoulingMat, deckMat, bronzeMat, superMat, glassMat);

    const hullProfile = new THREE.Shape();
    hullProfile.moveTo(0, -13.4);
    hullProfile.quadraticCurveTo(2.1, -10.5, 2.45, -6.5);
    hullProfile.lineTo(2.45, 9.6);
    hullProfile.quadraticCurveTo(2.35, 11.2, 1.5, 11.6);
    hullProfile.lineTo(-1.5, 11.6);
    hullProfile.quadraticCurveTo(-2.35, 11.2, -2.45, 9.6);
    hullProfile.lineTo(-2.45, -6.5);
    hullProfile.quadraticCurveTo(-2.1, -10.5, 0, -13.4);

    const lowerHullGeo = new THREE.ExtrudeGeometry(hullProfile, {
      depth: 0.85,
      bevelEnabled: false,
      curveSegments: 8,
    });
    lowerHullGeo.rotateX(Math.PI / 2);
    const lowerHull = new THREE.Mesh(lowerHullGeo, antiFoulingMat);
    lowerHull.position.y = 0.55;
    ship.add(lowerHull);

    const upperHullGeo = new THREE.ExtrudeGeometry(hullProfile, {
      depth: 1.75,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 1,
      curveSegments: 8,
    });
    upperHullGeo.rotateX(Math.PI / 2);
    const upperHull = new THREE.Mesh(upperHullGeo, hullMat);
    upperHull.position.y = 2.28;
    ship.add(upperHull);

    const trimGeo = new THREE.ExtrudeGeometry(hullProfile, {
      depth: 0.14,
      bevelEnabled: false,
      curveSegments: 8,
    });
    trimGeo.rotateX(Math.PI / 2);
    const trim = new THREE.Mesh(trimGeo, bronzeMat);
    trim.scale.set(1.015, 1, 1.005);
    trim.position.y = 0.7;
    ship.add(trim);

    const deckGeo = new THREE.ExtrudeGeometry(hullProfile, {
      depth: 0.14,
      bevelEnabled: false,
      curveSegments: 8,
    });
    deckGeo.rotateX(Math.PI / 2);
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.scale.set(0.95, 1, 0.98);
    deck.position.y = 2.38;
    ship.add(deck);

    const forecastleGeo = new THREE.BoxGeometry(3.2, 0.55, 3.4);
    const forecastle = new THREE.Mesh(forecastleGeo, hullMat);
    forecastle.position.set(0, 2.55, -9.8);
    ship.add(forecastle);

    const deckHouse1Geo = new THREE.BoxGeometry(3.8, 1.6, 3.0);
    const deckHouse1 = new THREE.Mesh(deckHouse1Geo, superMat);
    deckHouse1.position.set(0, 3.15, 7.6);
    ship.add(deckHouse1);

    const deckHouse2Geo = new THREE.BoxGeometry(3.4, 1.15, 2.4);
    const deckHouse2 = new THREE.Mesh(deckHouse2Geo, superMat);
    deckHouse2.position.set(0, 4.45, 7.7);
    ship.add(deckHouse2);

    const bridgeGeo = new THREE.BoxGeometry(4.85, 0.72, 1.55);
    const bridge = new THREE.Mesh(bridgeGeo, superMat);
    bridge.position.set(0, 5.35, 7.3);
    ship.add(bridge);

    const bridgeGlassGeo = new THREE.BoxGeometry(4.65, 0.34, 1.6);
    const bridgeGlass = new THREE.Mesh(bridgeGlassGeo, glassMat);
    bridgeGlass.position.set(0, 5.4, 7.26);
    ship.add(bridgeGlass);

    const funnelGeo = new THREE.BoxGeometry(1.15, 1.6, 1.6);
    const funnel = new THREE.Mesh(funnelGeo, hullMat);
    funnel.position.set(0, 4.7, 9.5);
    ship.add(funnel);

    const funnelBandGeo = new THREE.BoxGeometry(1.2, 0.32, 1.64);
    const funnelBand = new THREE.Mesh(funnelBandGeo, bronzeMat);
    funnelBand.position.set(0, 5.2, 9.5);
    ship.add(funnelBand);

    const mastGeo = new THREE.CylinderGeometry(0.05, 0.1, 2.3, 6);
    const mast = new THREE.Mesh(mastGeo, superMat);
    mast.position.set(0, 6.8, 7.3);
    ship.add(mast);

    const radarBarGeo = new THREE.BoxGeometry(1.3, 0.08, 0.14);
    const radarBar = new THREE.Mesh(radarBarGeo, superMat);
    radarBar.position.set(0, 7.45, 7.3);
    ship.add(radarBar);

    const beaconGeo = new THREE.SphereGeometry(0.11, 8, 8);
    const beacon = new THREE.Mesh(beaconGeo, glassMat);
    beacon.position.set(0, 7.98, 7.3);
    ship.add(beacon);

    const bowMastGeo = new THREE.CylinderGeometry(0.04, 0.07, 1.7, 6);
    const bowMast = new THREE.Mesh(bowMastGeo, superMat);
    bowMast.position.set(0, 3.65, -10.8);
    ship.add(bowMast);

    const containerGeo = new THREE.BoxGeometry(0.88, 0.78, 2.45);
    const containerMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.52,
      metalness: 0.25,
    });

    const palette = [
      new THREE.Color(0x102a43),
      new THREE.Color(0x1d4266),
      new THREE.Color(0x4b647d),
      new THREE.Color(0xb68b55),
      new THREE.Color(0xcfd3d6),
      new THREE.Color(0x6e352e),
    ];

    const zBays = [-6.8, -4.1, -1.4, 1.3, 4.0];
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
          dummy.position.set(x, 2.82 + tier * 0.82, z);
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

    this.disposables.push(
      lowerHullGeo,
      upperHullGeo,
      trimGeo,
      deckGeo,
      forecastleGeo,
      deckHouse1Geo,
      deckHouse2Geo,
      bridgeGeo,
      bridgeGlassGeo,
      funnelGeo,
      funnelBandGeo,
      mastGeo,
      radarBarGeo,
      beaconGeo,
      bowMastGeo,
      containerGeo,
      containerMat,
    );

    ship.rotation.y = -0.62;
    ship.position.set(1.5, 0.05, -0.5);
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
    this.canvasResolution.set(`${this.viewportWidth}×${this.viewportHeight} (${backingW}×${backingH} px)`);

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

  private renderSingleFrame(elapsed: number): void {
    if (!this.renderer || !this.scene || !this.camera) {
      return;
    }

    const targetX = this.baseCamPos.x + Math.sin(elapsed * 0.18) * 0.7 + this.pointerX * 1.1;
    const targetY = this.baseCamPos.y + Math.cos(elapsed * 0.22) * 0.25 - this.pointerY * 0.45;
    this.camera.position.x += (targetX - this.camera.position.x) * 0.06;
    this.camera.position.y += (targetY - this.camera.position.y) * 0.06;
    this.camera.lookAt(this.lookAtTarget);

    if (this.oceanMaterial) {
      this.oceanMaterial.uniforms['uTime'].value = elapsed;
      (this.oceanMaterial.uniforms['uCameraPos'].value as THREE.Vector3).copy(
        this.camera.position,
      );
    }

    if (this.shipGroup) {
      this.shipGroup.position.y = 0.05 + Math.sin(elapsed * 0.85) * 0.14;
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
    this.oceanMaterial = null;
    this.shipGroup = null;
  }
}
