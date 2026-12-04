import { useEffect, useRef, useState } from 'react';
import type * as ThreeNS from 'three';

export type StoryBeatKey = 'intro' | 'workshop' | 'over_shoulder' | 'presenting' | 'contact';

interface PersistentStoryStageProps {
  basePath: string;
}

interface TargetMetadata {
  id: string;
  title: string;
  file: string;
  metric: string;
  anchor: string;
  worldCenter: [number, number, number];
}

interface CursorTelemetry {
  px: number;
  py: number;
  ndcX: number;
  ndcY: number;
  rayHit: TargetMetadata | null;
  worldXYZ: [number, number, number] | null;
  screenLock: { x: number; y: number } | null;
  domTarget: string;
  scrollPct: number;
}

const BEAT_LABELS: Record<StoryBeatKey, { tag: string; mode: string }> = {
  intro: { tag: 'CH 01 // BOOT RACK', mode: 'glsl + instanced' },
  workshop: { tag: 'CH 01 // ZMQ + RACK', mode: 'raycast ready' },
  over_shoulder: { tag: 'CH 02 // VECTORSWEEP', mode: 'soa buffer' },
  presenting: { tag: 'CH 03 // VAULT GYRO', mode: 'pbr + gem' },
  contact: { tag: 'CH 04 // TOPOLOGY', mode: 'full assembly' },
};

const TERMINAL_METRICS = [
  { text: 'ALGOSTACK   62,987 LOC · 30 Dash routes', color: '#4fd1a5' },
  { text: 'VECTORSWEEP 47.48M evals/s · 11/11 pytest', color: '#38bdf8' },
  { text: 'NEXUS BUS   1,976 msg/s ZMQ · 0.86 ms', color: '#4fd1a5' },
  { text: 'KHETSETU    54/54 specs · 89 WebP crops', color: '#fbbf24' },
  { text: 'SENTINEL    AES-256-GCM · Audit + 2 gaps', color: '#fbbf24' },
  { text: 'BILLING POS ₹950 live calc · 1002L ES6', color: '#7dd3fc' },
];

function paintRackDisplay(ctx: CanvasRenderingContext2D, elapsed: number, beat: StoryBeatKey) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.fillStyle = '#070b11';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(79, 209, 165, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.fillStyle = '#0d1520';
  ctx.fillRect(10, 10, w - 20, 40);
  ctx.fillStyle = '#4fd1a5';
  ctx.font = '700 16px monospace';
  ctx.fillText(`RIDHAANT // TELEMETRY MATRIX [${beat.toUpperCase()}]`, 24, 36);

  let y = 78;
  ctx.font = '500 15px monospace';
  for (let i = 0; i < TERMINAL_METRICS.length; i++) {
    const row = TERMINAL_METRICS[i];
    ctx.fillStyle = row.color;
    ctx.fillText(row.text, 24, y);
    const barW = 140;
    const pulse = 0.72 + 0.24 * Math.sin(elapsed * 2.2 + i * 0.9);
    ctx.fillStyle = '#182433';
    ctx.fillRect(w - 172, y - 11, barW, 8);
    ctx.fillStyle = row.color;
    ctx.fillRect(w - 172, y - 11, Math.round(barW * pulse), 8);
    y += 32;
  }

  // Bottom waveform
  ctx.strokeStyle = '#4fd1a5';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 24; x < w - 24; x += 6) {
    const n = (x - 24) / (w - 48);
    const sy = h - 42 + Math.sin(n * 18 - elapsed * 4.2) * 14 * Math.cos(n * 4 + elapsed);
    if (x === 24) ctx.moveTo(x, sy);
    else ctx.lineTo(x, sy);
  }
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '12px monospace';
  ctx.fillText('THREE.Raycaster · GLSL Terrain · InstancedMesh ZMQ Packets', 24, h - 18);
}

const GLSL_VERTEX = `
  uniform float uTime;
  uniform vec2 uPointer;
  uniform float uScroll;
  varying vec2 vUv;
  varying float vElev;
  varying float vCursorDist;

  void main() {
    vUv = uv;
    vec3 pos = position;
    vec2 pSpace = (uv - 0.5) * vec2(2.4, 1.8);
    vec2 cursorTarget = vec2(uPointer.x * 1.1, uPointer.y * 0.75);
    float d = length(pSpace - cursorTarget);
    vCursorDist = d;

    float wave = sin(pos.x * 0.75 + uTime * 0.55) * cos(pos.y * 0.65 - uTime * 0.4) * 0.22;
    float ripple = exp(-d * 3.1) * 0.34 * sin(d * 10.0 - uTime * 3.5 + uScroll * 2.0);
    pos.z += wave + ripple;
    vElev = pos.z;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const GLSL_FRAGMENT = `
  uniform float uTime;
  uniform vec2 uPointer;
  uniform float uThemeMix;
  varying vec2 vUv;
  varying float vElev;
  varying float vCursorDist;

  void main() {
    vec2 gridUv = vUv * vec2(34.0, 24.0);
    vec2 g = abs(fract(gridUv - 0.5) - 0.5);
    float line = 1.0 - smoothstep(0.0, 0.055, min(g.x, g.y));

    float contour = 1.0 - smoothstep(0.0, 0.09, abs(fract(vElev * 5.2) - 0.5));
    float cursorHalo = exp(-vCursorDist * 2.6);

    vec3 darkBg = vec3(0.043, 0.060, 0.084);
    vec3 lightBg = vec3(0.945, 0.960, 0.978);
    vec3 baseCol = mix(darkBg, lightBg, uThemeMix);

    vec3 gridCol = mix(vec3(0.12, 0.18, 0.25), vec3(0.78, 0.84, 0.90), uThemeMix);
    vec3 mintCol = mix(vec3(0.31, 0.82, 0.65), vec3(0.02, 0.42, 0.30), uThemeMix);
    vec3 amberCol = vec3(0.96, 0.62, 0.04);

    // Subtle left-rail contrast attenuation so typography stays high-contrast
    float corridorMask = smoothstep(0.18, 0.68, vUv.x);
    vec3 col = mix(baseCol, gridCol, line * (0.18 + corridorMask * 0.28));
    col = mix(col, mintCol, contour * (0.08 + corridorMask * 0.20 + cursorHalo * 0.28));
    col += amberCol * (cursorHalo * 0.07 * (1.0 - uThemeMix * 0.6));

    float vignette = smoothstep(0.96, 0.16, length(vUv - 0.5));
    col = mix(baseCol, col, vignette);

    gl_FragColor = vec4(col, 0.96);
  }
`;

export default function PersistentStoryStage({ basePath }: PersistentStoryStageProps) {
  const cleanBase = basePath.replace(/\/$/, '');
  const asset = (p: string) => `${cleanBase}${p.startsWith('/') ? p : `/${p}`}`;

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const introStartMsRef = useRef<number | null>(null);
  const introDoneRef = useRef(false);
  const scrollTargetRef = useRef(0);
  const smoothedScrollRef = useRef(0);
  const pointerTargetRef = useRef({
    px: 0,
    py: 0,
    nx: 0,
    ny: 0,
    vx: 0,
    vy: 0,
    active: false,
    lastDom: 'Viewport Stage',
  });
  const orbitOffsetRef = useRef({ yaw: 0, pitch: 0, zoom: 0, dragging: false, lastX: 0, lastY: 0 });
  const inspectModeRef = useRef(false);
  const themeMixTargetRef = useRef(0);

  const [beat, setBeat] = useState<StoryBeatKey>('intro');
  const [introDone, setIntroDone] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [playInteractiveInReduced, setPlayInteractiveInReduced] = useState(false);
  const [isMobileLayout, setIsMobileLayout] = useState(false);
  const [inspectMode, setInspectMode] = useState(false);

  const [telemetry, setTelemetry] = useState<CursorTelemetry>({
    px: 0,
    py: 0,
    ndcX: 0,
    ndcY: 0,
    rayHit: null,
    worldXYZ: null,
    screenLock: null,
    domTarget: 'Systems Stage',
    scrollPct: 0,
  });

  useEffect(() => {
    inspectModeRef.current = inspectMode;
    if (!inspectMode) {
      orbitOffsetRef.current.dragging = false;
    }
  }, [inspectMode]);

  useEffect(() => {
    const syncPrefs = () => {
      const mql = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const manual = document.documentElement.dataset.reduceMotion === 'true';
      const rm = mql || manual;
      setReducedMotion(rm);
      if (rm) {
        introDoneRef.current = true;
        setIntroDone(true);
        setBeat('workshop');
      }
      setIsMobileLayout(window.innerWidth < 1024);
      themeMixTargetRef.current = document.documentElement.dataset.theme === 'light' ? 1 : 0;
    };
    syncPrefs();

    const mo = new MutationObserver(() => {
      themeMixTargetRef.current = document.documentElement.dataset.theme === 'light' ? 1 : 0;
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-reduce-motion'] });

    window.addEventListener('resize', syncPrefs, { passive: true });
    window.addEventListener('portfolio-motion-change', syncPrefs);
    return () => {
      mo.disconnect();
      window.removeEventListener('resize', syncPrefs);
      window.removeEventListener('portfolio-motion-change', syncPrefs);
    };
  }, []);

  const handleSkipIntro = () => {
    introDoneRef.current = true;
    setIntroDone(true);
    setBeat((prev) => (prev === 'intro' ? 'workshop' : prev));
  };

  useEffect(() => {
    if (window.scrollY > 40) {
      introDoneRef.current = true;
      setIntroDone(true);
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!introDoneRef.current) handleSkipIntro();
        if (inspectModeRef.current) setInspectMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Continuous geometric scroll checkpointing
  useEffect(() => {
    let raf = 0;
    const computeProgress = () => {
      raf = 0;
      const thinkEl = document.getElementById('how-i-think');
      const projEl = document.getElementById('projects');
      const contactEl = document.getElementById('contact');
      const docHeight = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

      if (!thinkEl || !projEl || !contactEl) {
        scrollTargetRef.current = Math.max(0, Math.min(3, (window.scrollY / docHeight) * 3));
        return;
      }

      const vh = window.innerHeight || 800;
      const sy = window.scrollY;
      const topOf = (el: HTMLElement) => el.getBoundingClientRect().top + sy;
      const sy1 = Math.max(180, topOf(thinkEl) - vh * 0.22);
      const sy2 = Math.max(sy1 + 220, topOf(projEl) - vh * 0.25);
      const sy3 = Math.max(sy2 + 240, topOf(contactEl) - vh * 0.45);

      let p = 0;
      if (sy <= 30) p = 0;
      else if (sy <= sy1) p = sy / sy1;
      else if (sy <= sy2) p = 1 + (sy - sy1) / (sy2 - sy1);
      else if (sy <= sy3) p = 2 + (sy - sy2) / (sy3 - sy2);
      else {
        const tailSpan = Math.max(220, docHeight - sy3);
        p = 2.8 + Math.min(0.2, ((sy - sy3) / tailSpan) * 0.2);
      }
      scrollTargetRef.current = Math.max(0, Math.min(3, p));

      if (sy > 45 && !introDoneRef.current) {
        introDoneRef.current = true;
        setIntroDone(true);
      }
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(computeProgress);
    };
    computeProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  // Passive whole-window cursor & DOM target identification
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const nx = Math.max(-1, Math.min(1, (e.clientX / vw) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, -((e.clientY / vh) * 2 - 1)));
      const p = pointerTargetRef.current;
      p.vx = nx - p.nx;
      p.vy = ny - p.ny;
      p.px = Math.round(e.clientX);
      p.py = Math.round(e.clientY);
      p.nx = nx;
      p.ny = ny;
      p.active = true;

      const el = (e.target as HTMLElement | null)?.closest?.('[data-cursor-id]') as HTMLElement | null;
      p.lastDom = el?.getAttribute('data-cursor-id') || 'Systems Stage';

      if (inspectModeRef.current && orbitOffsetRef.current.dragging) {
        const dx = e.clientX - orbitOffsetRef.current.lastX;
        const dy = e.clientY - orbitOffsetRef.current.lastY;
        orbitOffsetRef.current.lastX = e.clientX;
        orbitOffsetRef.current.lastY = e.clientY;
        orbitOffsetRef.current.yaw = Math.max(-1.6, Math.min(1.6, orbitOffsetRef.current.yaw - dx * 0.006));
        orbitOffsetRef.current.pitch = Math.max(-0.6, Math.min(0.75, orbitOffsetRef.current.pitch - dy * 0.005));
      }
    };
    const onLeave = () => {
      pointerTargetRef.current.active = false;
      orbitOffsetRef.current.dragging = false;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', () => {
      orbitOffsetRef.current.dragging = false;
    });
    window.addEventListener('blur', onLeave);
    document.addEventListener('mouseleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('blur', onLeave);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  // Main Three.js Procedural Engineering Sculpture + GLSL Terrain + Raycaster Engine
  useEffect(() => {
    const container = canvasHostRef.current;
    if (!container) return;
    if (reducedMotion && !playInteractiveInReduced) return;

    let renderer: ThreeNS.WebGLRenderer | null = null;
    let rafId = 0;
    let disposed = false;
    let ro: ResizeObserver | null = null;

    (async () => {
      const THREE = await import('three');
      if (disposed || !canvasHostRef.current) return;

      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      } catch {
        setWebglUnavailable(true);
        return;
      }

      const r = renderer;
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 1.08;
      container.innerHTML = '';
      r.domElement.style.width = '100%';
      r.domElement.style.height = '100%';
      r.domElement.style.display = 'block';
      container.appendChild(r.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(
        38,
        Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
        0.1,
        45,
      );

      // Lighting
      scene.add(new THREE.HemisphereLight(0xdcebff, 0x0b1016, 0.95));
      const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
      keyLight.position.set(3.2, 4.5, 4.0);
      scene.add(keyLight);
      const mintRim = new THREE.DirectionalLight(0x4fd1a5, 1.5);
      mintRim.position.set(-3.0, 2.2, -2.5);
      scene.add(mintRim);
      const amberFill = new THREE.PointLight(0xf59e0b, 1.2, 9);
      amberFill.position.set(1.6, 1.8, 1.4);
      scene.add(amberFill);

      // 1. Custom GLSL Topographic Horizon Field
      const glslUniforms = {
        uTime: { value: 0 },
        uPointer: { value: new THREE.Vector2(0, 0) },
        uScroll: { value: 0 },
        uThemeMix: { value: themeMixTargetRef.current },
      };
      const terrainGeo = new THREE.PlaneGeometry(18, 14, 72, 54);
      const terrainMat = new THREE.ShaderMaterial({
        vertexShader: GLSL_VERTEX,
        fragmentShader: GLSL_FRAGMENT,
        uniforms: glslUniforms,
        transparent: true,
        depthWrite: false,
      });
      const terrain = new THREE.Mesh(terrainGeo, terrainMat);
      terrain.rotation.x = -Math.PI * 0.42;
      terrain.position.set(0.3, -1.25, -2.4);
      scene.add(terrain);

      // Studio root shifted right on desktop corridor, centered on mobile cinema
      const studioGroup = new THREE.Group();
      scene.add(studioGroup);

      const interactiveMeshes: ThreeNS.Object3D[] = [];
      const registerTarget = (mesh: ThreeNS.Object3D, meta: TargetMetadata) => {
        mesh.userData = { targetMeta: meta };
        interactiveMeshes.push(mesh);
      };

      // Shared materials
      const obsidianMat = new THREE.MeshStandardMaterial({
        color: 0x111923,
        metalness: 0.78,
        roughness: 0.26,
      });
      const brushedAlumMat = new THREE.MeshStandardMaterial({
        color: 0x64748b,
        metalness: 0.85,
        roughness: 0.22,
      });
      const mintEmissiveMat = new THREE.MeshStandardMaterial({
        color: 0x4fd1a5,
        emissive: 0x10553e,
        emissiveIntensity: 0.8,
        metalness: 0.4,
        roughness: 0.25,
      });
      const amberEmissiveMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0x78350f,
        emissiveIntensity: 0.85,
        metalness: 0.45,
        roughness: 0.25,
      });

      // 2. Subsystem A: Workstation Rack + Instanced Heatsink Fins + Live CanvasTexture Screen
      const rackGroup = new THREE.Group();
      rackGroup.position.set(-0.34, 0.24, 0.08);
      studioGroup.add(rackGroup);

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.62, 0.12), obsidianMat);
      rackGroup.add(chassis);

      const screenCanvas = document.createElement('canvas');
      screenCanvas.width = 640;
      screenCanvas.height = 384;
      const screenCtx = screenCanvas.getContext('2d');
      const screenTex = new THREE.CanvasTexture(screenCanvas);
      screenTex.colorSpace = THREE.SRGBColorSpace;
      const screenMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.90, 0.54),
        new THREE.MeshBasicMaterial({ map: screenTex }),
      );
      screenMesh.position.z = 0.066;
      rackGroup.add(screenMesh);

      const finCount = 12;
      const finMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 0.48, 0.20), brushedAlumMat, finCount);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < finCount; i++) {
        dummy.position.set(-0.42 + i * 0.076, 0, -0.12);
        dummy.updateMatrix();
        finMesh.setMatrixAt(i, dummy.matrix);
      }
      finMesh.instanceMatrix.needsUpdate = true;
      rackGroup.add(finMesh);

      registerTarget(chassis, {
        id: 'algostack-rack',
        title: 'AlgoStack Telemetry Rack',
        file: 'autohealer.py · unified_dash_v3.py',
        metric: '62,987 LOC · 30 routes HTTP 200',
        anchor: '#project-algostack',
        worldCenter: [-0.34, 0.24, 0.08],
      });

      // 3. Subsystem B: Nexus-Price-Bus Optical Splines & Instanced Tick Stream
      const busCurves = [
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.04, 0.26, 0.12),
          new THREE.Vector3(0.24, 0.62, 0.34),
          new THREE.Vector3(0.48, 0.44, 0.04),
        ]),
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.04, 0.06, 0.10),
          new THREE.Vector3(0.20, -0.36, 0.28),
          new THREE.Vector3(0.42, -0.34, 0.06),
        ]),
      ];
      const busGroup = new THREE.Group();
      studioGroup.add(busGroup);

      busCurves.forEach((curve, idx) => {
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 36, 0.015, 8, false),
          idx === 0 ? mintEmissiveMat.clone() : amberEmissiveMat.clone(),
        );
        busGroup.add(tube);
        if (idx === 0) {
          registerTarget(tube, {
            id: 'nexus-bus',
            title: 'Nexus ZeroMQ Optical Bus',
            file: 'nexus_price_bus.py · os.replace()',
            metric: '1,976 msg/s · 0.86 ms atomic flush',
            anchor: '#project-nexus-price-bus',
            worldCenter: [0.24, 0.62, 0.34],
          });
        }
      });

      const packetCount = 24;
      const packetMesh = new THREE.InstancedMesh(
        new THREE.OctahedronGeometry(0.028, 0),
        new THREE.MeshBasicMaterial({ color: 0x68f0c4 }),
        packetCount,
      );
      busGroup.add(packetMesh);

      // 4. Subsystem C: VectorSweep 3D Parametric PnL Surface (Dynamic BufferGeometry)
      const sweepGroup = new THREE.Group();
      sweepGroup.position.set(0.32, -0.44, -0.04);
      sweepGroup.rotation.set(-0.56, -0.22, 0);
      studioGroup.add(sweepGroup);

      const segX = 28;
      const segY = 22;
      const surfGeo = new THREE.PlaneGeometry(1.18, 0.94, segX, segY);
      const posAttr = surfGeo.attributes.position as ThreeNS.BufferAttribute;
      const colorArr = new Float32Array(posAttr.count * 3);
      surfGeo.setAttribute('color', new THREE.BufferAttribute(colorArr, 3));

      const surfMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        metalness: 0.45,
        roughness: 0.35,
        side: THREE.DoubleSide,
      });
      const surfMesh = new THREE.Mesh(surfGeo, surfMat);
      sweepGroup.add(surfMesh);

      const surfWire = new THREE.Mesh(
        surfGeo,
        new THREE.MeshBasicMaterial({
          color: 0x4fd1a5,
          wireframe: true,
          transparent: true,
          opacity: 0.24,
        }),
      );
      surfWire.position.z = 0.006;
      sweepGroup.add(surfWire);

      registerTarget(surfMesh, {
        id: 'vectorsweep-surface',
        title: 'VectorSweep SoA Manifold',
        file: 'vectorsweep.py · gpu_sweep.py',
        metric: '47.48M evals/s · 11/11 pytest',
        anchor: '#project-vectorsweep',
        worldCenter: [0.32, -0.44, -0.04],
      });

      // 5. Subsystem D: SentinelVault Cipher Gyro & Gem-Vault Faceted Octahedral Core
      const vaultGroup = new THREE.Group();
      vaultGroup.position.set(0.46, 0.48, 0.06);
      studioGroup.add(vaultGroup);

      const ringOuter = new THREE.Mesh(
        new THREE.TorusGeometry(0.36, 0.016, 12, 48),
        brushedAlumMat.clone(),
      );
      const ringInner = new THREE.Mesh(
        new THREE.TorusGeometry(0.27, 0.013, 12, 44),
        mintEmissiveMat.clone(),
      );
      const gemCore = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.15, 0),
        new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0x064e3b,
          emissiveIntensity: 0.75,
          metalness: 0.65,
          roughness: 0.14,
          flatShading: true,
        }),
      );
      const gemCage = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.18, 0),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, wireframe: true, transparent: true, opacity: 0.6 }),
      );
      vaultGroup.add(ringOuter, ringInner, gemCore, gemCage);

      registerTarget(gemCore, {
        id: 'vault-gyro',
        title: 'SentinelVault & Gem-Vault Core',
        file: 'sentinel_vault.py · Gemstone3D.tsx',
        metric: 'AES-GCM + 3-of-5 · 0.001 ct Gem',
        anchor: '#project-sentinelvault',
        worldCenter: [0.46, 0.48, 0.06],
      });

      setSceneReady(true);

      const resize = () => {
        if (!container || !renderer) return;
        const w = Math.max(1, container.clientWidth);
        const h = Math.max(1, container.clientHeight);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      resize();
      ro = new ResizeObserver(resize);
      ro.observe(container);

      const raycaster = new THREE.Raycaster();
      const ndcVec = new THREE.Vector2();
      const projVec = new THREE.Vector3();
      const camVec = new THREE.Vector3();
      const lookVec = new THREE.Vector3();

      let lastMs = performance.now();
      let lastHudMs = 0;
      let lastCanvasPaint = 0;
      let lastBeat: StoryBeatKey = introDoneRef.current ? 'workshop' : 'intro';

      const animate = () => {
        if (disposed) return;
        rafId = window.requestAnimationFrame(animate);
        if (document.hidden) return;

        const nowMs = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
        lastMs = nowMs;

        if (introStartMsRef.current === null) introStartMsRef.current = nowMs;
        const elapsed = (nowMs - introStartMsRef.current) / 1000;

        if (!introDoneRef.current && elapsed >= 2.2) {
          introDoneRef.current = true;
          setIntroDone(true);
        }
        const introT = introDoneRef.current ? 1 : Math.min(1, elapsed / 2.2);
        const easeIntro = 1 - Math.pow(1 - introT, 3);

        // Smooth scroll interpolation
        smoothedScrollRef.current += (scrollTargetRef.current - smoothedScrollRef.current) * (1 - Math.exp(-8 * dt));
        const p = smoothedScrollRef.current;

        const mobile = window.innerWidth < 1024;
        const studioOffsetX = mobile ? 0.0 : 1.72;
        studioGroup.position.set(studioOffsetX, mobile ? -0.02 : -0.06, 0);
        const s = mobile ? 0.66 : 0.78;
        studioGroup.scale.set(s, s, s);

        const desktopAnchorX = 0.78;
        let desiredBeat: StoryBeatKey = easeIntro < 0.96 ? 'intro' : 'workshop';
        const cPos: [number, number, number] = [mobile ? 0.0 : desktopAnchorX, 0.34, 3.65];
        const lPos: [number, number, number] = [mobile ? 0.04 : desktopAnchorX, 0.05, 0.0];

        if (p < 0.65) {
          desiredBeat = easeIntro < 0.96 ? 'intro' : 'workshop';
          const u = p / 0.65;
          cPos[0] = THREE.MathUtils.lerp(mobile ? 0.0 : desktopAnchorX - 0.04, mobile ? 0.0 : desktopAnchorX + 0.08, u);
          cPos[1] = THREE.MathUtils.lerp(0.34, 0.46, u);
          cPos[2] = THREE.MathUtils.lerp(3.65, 3.35, u);
        } else if (p < 1.88) {
          desiredBeat = 'over_shoulder';
          const u = (p - 0.65) / 1.23;
          cPos[0] = THREE.MathUtils.lerp(mobile ? 0.0 : desktopAnchorX + 0.08, mobile ? 0.14 : desktopAnchorX + 0.24, u);
          cPos[1] = THREE.MathUtils.lerp(0.46, 0.18, u);
          cPos[2] = THREE.MathUtils.lerp(3.35, 3.10, u);
          lPos[0] = mobile ? 0.04 : desktopAnchorX + 0.04;
          lPos[1] = THREE.MathUtils.lerp(0.05, -0.16, u);
        } else if (p < 2.75) {
          desiredBeat = 'presenting';
          const u = (p - 1.88) / 0.87;
          cPos[0] = THREE.MathUtils.lerp(mobile ? 0.14 : desktopAnchorX + 0.24, mobile ? -0.10 : desktopAnchorX - 0.04, u);
          cPos[1] = THREE.MathUtils.lerp(0.18, 0.62, u);
          cPos[2] = THREE.MathUtils.lerp(3.10, 3.22, u);
          lPos[0] = mobile ? 0.04 : desktopAnchorX + 0.02;
          lPos[1] = THREE.MathUtils.lerp(-0.16, 0.24, u);
        } else {
          desiredBeat = 'contact';
          const u = Math.min(1, (p - 2.75) / 0.25);
          cPos[0] = THREE.MathUtils.lerp(mobile ? -0.10 : desktopAnchorX - 0.04, mobile ? 0.0 : desktopAnchorX, u);
          cPos[1] = THREE.MathUtils.lerp(0.62, 0.48, u);
          cPos[2] = THREE.MathUtils.lerp(3.22, 3.88, u);
          lPos[0] = mobile ? 0.04 : desktopAnchorX;
          lPos[1] = THREE.MathUtils.lerp(0.24, 0.06, u);
        }

        if (desiredBeat !== lastBeat) {
          lastBeat = desiredBeat;
          setBeat(desiredBeat);
        }

        // Blend from dramatic Terminal Rack close-up during intro
        const ptr = pointerTargetRef.current;
        const orb = orbitOffsetRef.current;
        const pointerParallaxX = inspectModeRef.current ? orb.yaw * 0.85 : ptr.nx * 0.11;
        const pointerParallaxY = inspectModeRef.current ? orb.pitch * 0.65 : ptr.ny * 0.08;

        camVec.set(
          THREE.MathUtils.lerp(studioOffsetX - 0.52, cPos[0], easeIntro) + pointerParallaxX,
          THREE.MathUtils.lerp(0.26, cPos[1], easeIntro) + pointerParallaxY,
          THREE.MathUtils.lerp(1.75, cPos[2] + orb.zoom, easeIntro),
        );
        lookVec.set(
          THREE.MathUtils.lerp(studioOffsetX - 0.32, lPos[0], easeIntro),
          THREE.MathUtils.lerp(0.20, lPos[1], easeIntro),
          lPos[2],
        );
        camera.position.copy(camVec);
        camera.lookAt(lookVec);

        // Animate GLSL shader uniforms & theme mix
        glslUniforms.uTime.value += dt;
        glslUniforms.uScroll.value = p;
        glslUniforms.uPointer.value.lerp(new THREE.Vector2(ptr.nx, ptr.ny), 1 - Math.exp(-8 * dt));
        glslUniforms.uThemeMix.value += (themeMixTargetRef.current - glslUniforms.uThemeMix.value) * (1 - Math.exp(-7 * dt));

        // Animate VectorSweep Parametric Manifold vertices + vertex colors
        const cAttr = surfGeo.attributes.color as ThreeNS.BufferAttribute;
        for (let i = 0; i < posAttr.count; i++) {
          const vx = posAttr.getX(i);
          const vy = posAttr.getY(i);
          const hVal =
            Math.sin(vx * 3.8 + elapsed * 1.4) * Math.cos(vy * 3.4 - elapsed * 1.1) * 0.16 +
            Math.sin((vx + vy) * 5.0 - elapsed * 0.8) * 0.05;
          posAttr.setZ(i, hVal);
          const norm = Math.max(0, Math.min(1, (hVal + 0.2) / 0.4));
          // Deep slate -> Emerald Mint (#4fd1a5) -> Amber peak (#f59e0b)
          const rC = norm < 0.7 ? norm * 0.44 : 0.31 + (norm - 0.7) * 2.1;
          const gC = 0.16 + norm * 0.62;
          const bC = norm < 0.7 ? 0.25 + norm * 0.56 : 0.65 - (norm - 0.7) * 1.9;
          cAttr.setXYZ(i, rC, gC, bC);
        }
        posAttr.needsUpdate = true;
        cAttr.needsUpdate = true;
        surfGeo.computeVertexNormals();

        // Animate ZeroMQ optical InstancedMesh packets
        for (let i = 0; i < packetCount; i++) {
          const curve = busCurves[i % busCurves.length];
          const tCurve = ((elapsed * 0.36 + i / packetCount) % 1 + 1) % 1;
          const pt = curve.getPointAt(tCurve);
          dummy.position.copy(pt);
          dummy.rotation.set(elapsed * 2 + i, elapsed * 1.5, 0);
          dummy.scale.setScalar(1 + 0.2 * Math.sin(elapsed * 6 + i));
          dummy.updateMatrix();
          packetMesh.setMatrixAt(i, dummy.matrix);
        }
        packetMesh.instanceMatrix.needsUpdate = true;

        // Animate Cipher Gyro & Gem Core
        ringOuter.rotation.x = elapsed * 0.42;
        ringOuter.rotation.y = elapsed * 0.28 + ptr.nx * 0.35;
        ringInner.rotation.y = -elapsed * 0.64;
        ringInner.rotation.z = elapsed * 0.35 + ptr.ny * 0.28;
        gemCore.rotation.y = elapsed * 0.52;
        gemCore.rotation.x = Math.sin(elapsed * 0.7) * 0.28;
        gemCage.rotation.copy(gemCore.rotation);
        rackGroup.rotation.y = THREE.MathUtils.lerp(0.18, 0.18 + ptr.nx * 0.12, easeIntro);

        // Throttled live CanvasTexture refresh (~12fps)
        if (screenCtx && nowMs - lastCanvasPaint > 85) {
          lastCanvasPaint = nowMs;
          paintRackDisplay(screenCtx, elapsed, desiredBeat);
          screenTex.needsUpdate = true;
        }

        // True 3D THREE.Raycaster Cursor Identification + World-to-Viewport projection
        let hitMeta: TargetMetadata | null = null;
        let hitWorld: [number, number, number] | null = null;
        let screenLock: { x: number; y: number } | null = null;

        if (ptr.active) {
          ndcVec.set(ptr.nx, ptr.ny);
          raycaster.setFromCamera(ndcVec, camera);
          const hits = raycaster.intersectObjects(interactiveMeshes, false);

          interactiveMeshes.forEach((m) => {
            const mat = (m as ThreeNS.Mesh).material as ThreeNS.MeshStandardMaterial;
            if (mat && 'emissiveIntensity' in mat) {
              mat.emissiveIntensity = m === hits[0]?.object ? 1.55 : 0.78;
            }
          });

          if (hits.length > 0) {
            const h = hits[0];
            hitMeta = (h.object.userData?.targetMeta as TargetMetadata) || null;
            hitWorld = [
              Number(h.point.x.toFixed(2)),
              Number(h.point.y.toFixed(2)),
              Number(h.point.z.toFixed(2)),
            ];
            projVec.copy(h.point).project(camera);
            screenLock = {
              x: Math.round(((projVec.x + 1) * 0.5) * (container.clientWidth || window.innerWidth)),
              y: Math.round(((-projVec.y + 1) * 0.5) * (container.clientHeight || window.innerHeight)),
            };
          }
        }

        r.render(scene, camera);

        // Throttled React HUD telemetry commit (~15fps so DOM stays light)
        if (nowMs - lastHudMs > 66) {
          lastHudMs = nowMs;
          const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
          setTelemetry({
            px: ptr.px,
            py: ptr.py,
            ndcX: Number(ptr.nx.toFixed(2)),
            ndcY: Number(ptr.ny.toFixed(2)),
            rayHit: hitMeta,
            worldXYZ: hitWorld,
            screenLock,
            domTarget: ptr.lastDom,
            scrollPct: Math.round((window.scrollY / maxScroll) * 100),
          });
        }
      };

      animate();
    })();

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      renderer?.dispose();
    };
  }, [basePath, reducedMotion, playInteractiveInReduced]);

  // Free-inspect click on 3D object jumps straight to its case study card
  const handleStageClick = () => {
    if (!inspectMode || !telemetry.rayHit) return;
    const target = document.querySelector(telemetry.rayHit.anchor);
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (!inspectMode) return;
    orbitOffsetRef.current.zoom = Math.max(-0.9, Math.min(1.6, orbitOffsetRef.current.zoom + e.deltaY * 0.002));
  };

  const handlePointerDownStage = (e: React.PointerEvent) => {
    if (!inspectMode) return;
    orbitOffsetRef.current.dragging = true;
    orbitOffsetRef.current.lastX = e.clientX;
    orbitOffsetRef.current.lastY = e.clientY;
  };

  const showStaticFallback = (reducedMotion && !playInteractiveInReduced) || webglUnavailable;
  const hud = BEAT_LABELS[beat];

  return (
    <div
      id="persistent-story-stage"
      data-story-beat={beat}
      className={`persistent-stage-root ${isMobileLayout ? 'is-mobile-cinema' : 'is-desktop-fixed'} ${inspectMode ? 'is-inspecting' : ''}`}
      onWheel={handleWheel}
      onPointerDown={handlePointerDownStage}
      onClick={handleStageClick}
    >
      {showStaticFallback ? (
        <div className="stage-static-fallback" aria-hidden="true">
          <img
            src={asset('/images/algostack-live-nse.webp')}
            alt=""
            width={1440}
            height={900}
            className="stage-fallback-img"
          />
          <div className="stage-static-badge">
            <span className="mono-code">
              {webglUnavailable ? 'Static 3D Fallback Active' : 'Settled View (Reduced Motion)'}
            </span>
            {reducedMotion && !webglUnavailable && (
              <button
                type="button"
                className="btn-secondary stage-play-btn"
                onClick={() => setPlayInteractiveInReduced(true)}
              >
                Enable 3D Engine
              </button>
            )}
          </div>
        </div>
      ) : (
        <div ref={canvasHostRef} className="stage-webgl-canvas-host" aria-hidden="true" />
      )}

      {/* Projected 3D-to-2D CAD Target Lock Reticle when Three.Raycaster intersects a subsystem */}
      {!showStaticFallback && !isMobileLayout && telemetry.rayHit && telemetry.screenLock && (
        <div
          className="cad-reticle"
          aria-hidden="true"
          style={{
            transform: `translate3d(${telemetry.screenLock.x}px, ${telemetry.screenLock.y}px, 0)`,
          }}
        >
          <svg width="46" height="46" viewBox="0 0 46 46" className="cad-reticle-svg">
            <path d="M2 13V2h11M33 2h11v11M44 33v11H33M13 44H2V33" fill="none" stroke="#4fd1a5" strokeWidth="1.6" />
            <circle cx="23" cy="23" r="3" fill="#f59e0b" />
          </svg>
          <div className="cad-callout mono-code">
            <div className="cad-title">{telemetry.rayHit.title}</div>
            <div className="cad-meta">{telemetry.rayHit.file}</div>
            <div className="cad-metric">
              {telemetry.rayHit.metric}
              {telemetry.worldXYZ ? ` · XYZ(${telemetry.worldXYZ.join(',')})` : ''}
            </div>
          </div>
        </div>
      )}

      {/* Compact Non-Blocking Cursor Identification Telemetry & Scene HUD */}
      <div className="stage-floating-hud">
        <div className="stage-hud-pill" aria-live="off">
          <span className="hud-dot" aria-hidden="true" />
          <span className="mono-code hud-tag">{hud.tag}</span>
          {!isMobileLayout && (
            <>
              <span className="mono-code hud-sep">|</span>
              <span className="mono-code hud-state">
                {sceneReady
                  ? telemetry.rayHit
                    ? `RAY: ${telemetry.rayHit.id}`
                    : `DOM: ${telemetry.domTarget}`
                  : 'shader init'}
              </span>
              <span className="mono-code hud-coords">
                {telemetry.ndcX >= 0 ? '+' : ''}
                {telemetry.ndcX.toFixed(2)},{telemetry.ndcY >= 0 ? '+' : ''}
                {telemetry.ndcY.toFixed(2)} · {telemetry.scrollPct}%
              </span>
            </>
          )}
        </div>

        {!showStaticFallback && !isMobileLayout && (
          <button
            type="button"
            id="inspect-3d-btn"
            className={`btn-secondary stage-inspect-btn mono-code ${inspectMode ? 'is-active' : ''}`}
            aria-pressed={inspectMode}
            onClick={(e) => {
              e.stopPropagation();
              if (inspectMode) {
                orbitOffsetRef.current.yaw = 0;
                orbitOffsetRef.current.pitch = 0;
                orbitOffsetRef.current.zoom = 0;
              }
              setInspectMode((v) => !v);
            }}
          >
            {inspectMode ? 'Exit 3D Orbit (Esc)' : 'Inspect 3D Free'}
          </button>
        )}

        {!introDone && !showStaticFallback && (
          <button
            type="button"
            id="skip-intro-btn"
            className="btn-primary stage-skip-btn"
            onClick={(e) => {
              e.stopPropagation();
              handleSkipIntro();
            }}
          >
            Skip Intro -&gt;
          </button>
        )}
      </div>

      <style>{`
        .persistent-stage-root.is-desktop-fixed {
          position: fixed;
          inset: 0;
          width: 100vw;
          height: 100vh;
          z-index: 1;
          pointer-events: none;
          user-select: none;
        }
        .persistent-stage-root.is-desktop-fixed.is-inspecting {
          z-index: 35;
          cursor: grab;
        }
        .persistent-stage-root.is-desktop-fixed.is-inspecting .stage-webgl-canvas-host {
          pointer-events: auto;
        }
        .persistent-stage-root.is-mobile-cinema {
          position: sticky;
          top: 64px;
          width: 100%;
          height: 220px;
          z-index: 9;
          background: var(--bg-ink);
          border-bottom: 1px solid var(--border-strong);
          pointer-events: none;
          user-select: none;
          overflow: hidden;
        }
        @media (max-width: 640px) {
          .persistent-stage-root.is-mobile-cinema {
            top: 86px;
          }
        }
        .stage-webgl-canvas-host,
        .stage-static-fallback {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          pointer-events: none;
        }
        .stage-fallback-img {
          position: absolute;
          right: 4vw;
          top: 50%;
          transform: translateY(-50%);
          width: min(44vw, 600px);
          height: auto;
          border-radius: var(--radius-md);
          border: 1px solid var(--border-strong);
          opacity: 0.72;
        }
        .is-mobile-cinema .stage-fallback-img {
          right: auto;
          left: 50%;
          transform: translate(-50%, -50%);
          width: 90%;
          max-height: 185px;
          object-fit: cover;
        }
        .stage-static-badge {
          position: absolute;
          right: 1.5rem;
          top: 5.2rem;
          display: flex;
          align-items: center;
          gap: 0.65rem;
          padding: 0.45rem 0.85rem;
          border-radius: var(--radius-sm);
          background: rgba(12, 16, 23, 0.88);
          border: 1px solid var(--border-strong);
          color: #e2e8f0;
          font-size: 0.75rem;
          pointer-events: auto;
        }
        .stage-play-btn {
          min-height: 32px;
          padding: 0.25rem 0.65rem;
          font-size: 0.74rem;
        }
        .cad-reticle {
          position: fixed;
          left: -23px;
          top: -23px;
          pointer-events: none;
          z-index: 4;
          display: flex;
          align-items: flex-start;
          gap: 0.45rem;
          will-change: transform;
        }
        .cad-callout {
          margin-top: -6px;
          padding: 0.38rem 0.6rem;
          border-radius: 6px;
          background: rgba(8, 12, 18, 0.9);
          border: 1px solid rgba(79, 209, 165, 0.55);
          color: #edf2f7;
          font-size: 0.68rem;
          line-height: 1.35;
          white-space: nowrap;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
        }
        .cad-title {
          color: #4fd1a5;
          font-weight: 600;
        }
        .cad-meta {
          color: #cbd5e1;
        }
        .cad-metric {
          color: #fbbf24;
        }
        .stage-floating-hud {
          position: absolute;
          top: 7.25rem;
          right: 1.5rem;
          display: flex;
          align-items: center;
          flex-wrap: nowrap;
          justify-content: flex-end;
          gap: 0.45rem;
          z-index: 4;
          pointer-events: none;
        }
        .is-mobile-cinema .stage-floating-hud {
          top: auto;
          bottom: 0.45rem;
          right: 0.55rem;
          left: 0.55rem;
          max-width: none;
          justify-content: space-between;
        }
        .stage-hud-pill {
          display: inline-flex;
          align-items: center;
          white-space: nowrap;
          gap: 0.42rem;
          padding: 0.32rem 0.7rem;
          border-radius: 999px;
          background: rgba(12, 17, 24, 0.90);
          border: 1px solid rgba(148, 163, 184, 0.34);
          color: #e2e8f0;
          font-size: 0.68rem;
          backdrop-filter: blur(8px);
        }
        .hud-dot {
          width: 7px;
          height: 7px;
          border-radius: 999px;
          background: var(--accent-mint);
        }
        .hud-sep {
          color: #475569;
        }
        .hud-state {
          color: var(--accent-mint);
        }
        .hud-coords {
          color: #fbbf24;
        }
        .stage-inspect-btn,
        .stage-skip-btn {
          pointer-events: auto;
          min-height: 32px;
          padding: 0.3rem 0.75rem;
          font-size: 0.74rem;
          box-shadow: var(--shadow-float);
        }
        .stage-inspect-btn.is-active {
          border-color: var(--accent-amber);
          background: rgba(245, 158, 11, 0.18);
          color: #fde68a;
        }
        @media (max-width: 1023px) {
          .hud-tag {
            max-width: 58vw;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          }
        }
      `}</style>
    </div>
  );
}
