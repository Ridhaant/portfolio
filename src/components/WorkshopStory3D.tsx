import { useEffect, useRef, useState } from 'react';
import type * as ThreeNS from 'three';
import { RESUME_URL, SITE_META } from '../config/site';
import { claimActiveMedia, releaseActiveMedia } from '../utils/activeMediaLock';
import { applyEyelidBlink, clamp, damp, extractAvatarJoints, type AvatarJoints } from '../utils/avatarRig';
import { emitToast } from '../utils/clipboard';

interface ThinkBeat {
  id: string;
  rangeLabel: string;
  title: string;
  summary: string;
  detail: string;
  codeRef: string;
  anchorProject: string;
}

const THINK_BEATS: ThinkBeat[] = [
  {
    id: 'beat-stand',
    rangeLabel: '01 // ISOLATION',
    title: 'Separating Multi-Asset Ingestion From Strategy Loops',
    summary:
      'Single-process trading bots stall when yfinance HTTP polls, Binance WebSockets, and Dash callbacks contend on one thread.',
    detail:
      'In AlgoStack, autohealer.py supervises independent NSE, MCX, and Binance child engines via PROCESS_DEPS with CPU affinity pinning so slow upstream network I/O never blocks execution scanners.',
    codeRef: 'autohealer.py#L75-L92',
    anchorProject: '#project-algostack',
  },
  {
    id: 'beat-assemble',
    rangeLabel: '02 // DUAL-PATH ROUTING',
    title: 'ZeroMQ Fast Path Backed by Atomic os.replace() Durability',
    summary:
      'PriceService deduplicates unchanged ticks beyond 1e-9 before publishing topic frames over tcp://127.0.0.1:28081.',
    detail:
      'Every frame mirrors asynchronously through _AtomicJsonWriter (.tmp -> os.replace under threading.Lock), so crashing or isolated consumers never parse torn JSON on cold starts.',
    codeRef: 'nexus_price_bus.py#L85-L218',
    anchorProject: '#project-nexus-price-bus',
  },
  {
    id: 'beat-sweep',
    rangeLabel: '03 // TEST & VERIFY',
    title: 'Testing Vectorized Parameter Masks & Cryptographic Boundaries',
    summary:
      'Instead of looping 32,000 strategy variants in Python objects, VectorSweep evaluates Decimal-28 grids as contiguous SIMD arrays.',
    detail:
      'Combined with SentinelVault TOTP MFA and SHA-256 hash-linked JSONL audit trails, every state transition stays deterministic and inspectable before live telemetry enters the UI.',
    codeRef: 'vectorsweep.py#L52-L100',
    anchorProject: '#project-vectorsweep',
  },
];

interface WorkshopStory3DProps {
  basePath: string;
  projectCount: number;
  repoCount: number;
}

export default function WorkshopStory3D({ basePath, projectCount, repoCount }: WorkshopStory3DProps) {
  const cleanBase = basePath.replace(/\/$/, '');
  const asset = (p: string) => `${cleanBase}${p.startsWith('/') ? p : `/${p}`}`;

  const storyWrapperRef = useRef<HTMLDivElement | null>(null);
  const thinkSectionRef = useRef<HTMLElement | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);

  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeBeatIdx, setActiveBeatIdx] = useState(0);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [avatarReady, setAvatarReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [forceInteractiveInReduced, setForceInteractiveInReduced] = useState(false);
  const [tapAck, setTapAck] = useState('');

  // Mutable animation refs read inside RAF without triggering React re-renders
  const pointerTargetRef = useRef({ x: 0, y: 0, inside: false });
  const tapImpulseRef = useRef(0);
  const scrollTargetRef = useRef(0);
  const smoothedScrollRef = useRef(0);
  const isPausedByCoordinatorRef = useRef(false);
  const isInViewRef = useRef(true);

  useEffect(() => {
    const syncMotion = () => {
      const mql = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const manual = document.documentElement.dataset.reduceMotion === 'true';
      setReducedMotion(mql || manual);
    };
    syncMotion();
    window.addEventListener('portfolio-motion-change', syncMotion);
    return () => window.removeEventListener('portfolio-motion-change', syncMotion);
  }, []);

  // Native bidirectional scroll progress across Chapter 1 -> Chapter 2
  useEffect(() => {
    let rafId = 0;
    const updateScroll = () => {
      rafId = 0;
      const thinkEl = thinkSectionRef.current;
      if (!thinkEl) return;
      const rect = thinkEl.getBoundingClientRect();
      const totalTravel = Math.max(1, thinkEl.offsetHeight - window.innerHeight * 0.45);
      // 0 while inside hero; ramps 0 -> 1 cleanly across Chapter 2 scroll distance; reverses naturally upward
      const raw = clamp((window.innerHeight * 0.65 - rect.top) / totalTravel, 0, 1);
      scrollTargetRef.current = raw;
      setScrollProgress(raw);
      const nextBeat = raw < 0.36 ? 0 : raw < 0.72 ? 1 : 2;
      setActiveBeatIdx(nextBeat);
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateScroll);
    };
    updateScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  // Three.js Workshop + Likeness Rigged GLB Scene (async chunked for fast initial LCP)
  useEffect(() => {
    const container = stageContainerRef.current;
    if (!container) return;
    if (reducedMotion && !forceInteractiveInReduced) {
      return;
    }

    let renderer: ThreeNS.WebGLRenderer | null = null;
    let rafId = 0;
    let disposed = false;
    let ro: ResizeObserver | null = null;
    let visObs: IntersectionObserver | null = null;

    (async () => {
      const THREE = await import('three');
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
      if (disposed || !stageContainerRef.current) return;

      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          powerPreference: 'high-performance',
          alpha: true,
        });
      } catch {
        setWebglUnavailable(true);
        return;
      }

      const r = renderer;
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      r.shadowMap.enabled = true;
      r.shadowMap.type = THREE.PCFShadowMap;
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 1.08;
      container.innerHTML = '';
      r.domElement.style.width = '100%';
      r.domElement.style.height = '100%';
      r.domElement.style.display = 'block';
      container.appendChild(r.domElement);

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x070b11, 0.065);

      const camera = new THREE.PerspectiveCamera(
        40,
        Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
        0.1,
        40,
      );
      camera.position.set(0.14, 1.4, 2.08);

      const hemiLight = new THREE.HemisphereLight(0xd9e8ff, 0x101822, 0.85);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.35);
      keyLight.position.set(2.2, 3.6, 3.2);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 12;
      scene.add(keyLight);

      const mintRim = new THREE.DirectionalLight(0x68f0c4, 0.72);
      mintRim.position.set(-2.6, 2.2, -1.8);
      scene.add(mintRim);

      const deskGlowLight = new THREE.PointLight(0xffe6cc, 0.65, 3.2);
      deskGlowLight.position.set(0, 1.32, 0.95);
      scene.add(deskGlowLight);

      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(18, 18),
        new THREE.MeshStandardMaterial({ color: 0x090e15, roughness: 0.88, metalness: 0.1 }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);

      const gridHelper = new THREE.GridHelper(12, 24, 0x1d3b42, 0x111c28);
      gridHelper.position.y = 0.004;
      scene.add(gridHelper);

      const deskGroup = new THREE.Group();
      scene.add(deskGroup);

      const deskTop = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.055, 0.88),
        new THREE.MeshStandardMaterial({ color: 0x151e29, roughness: 0.45, metalness: 0.35 }),
      );
      deskTop.position.set(0, 0.74, 0.56);
      deskTop.castShadow = true;
      deskTop.receiveShadow = true;
      deskGroup.add(deskTop);

      const deskTrim = new THREE.Mesh(
        new THREE.BoxGeometry(2.12, 0.012, 0.015),
        new THREE.MeshBasicMaterial({ color: 0x68f0c4 }),
      );
      deskTrim.position.set(0, 0.745, 0.995);
      deskGroup.add(deskTrim);

      const legMat = new THREE.MeshStandardMaterial({ color: 0x263445, roughness: 0.35, metalness: 0.7 });
      for (const sx of [-0.94, 0.94]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.74, 0.66), legMat);
        leg.position.set(sx, 0.37, 0.56);
        leg.castShadow = true;
        deskGroup.add(leg);
      }

      const kb = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.022, 0.14),
        new THREE.MeshStandardMaterial({ color: 0x1f2b38, roughness: 0.4, metalness: 0.4 }),
      );
      kb.position.set(0, 0.78, 0.42);
      deskGroup.add(kb);
      const kbGlow = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.008, 0.12),
        new THREE.MeshBasicMaterial({ color: 0x68f0c4 }),
      );
      kbGlow.position.set(0, 0.793, 0.42);
      deskGroup.add(kbGlow);

      const telemetryCanvas = document.createElement('canvas');
      telemetryCanvas.width = 512;
      telemetryCanvas.height = 320;
      const tCtx = telemetryCanvas.getContext('2d');
      if (tCtx) {
        tCtx.fillStyle = '#071018';
        tCtx.fillRect(0, 0, 512, 320);
        tCtx.fillStyle = '#68f0c4';
        tCtx.font = 'bold 20px monospace';
        tCtx.fillText('NEXUS-PRICE-BUS // tcp://:28081', 26, 46);
        tCtx.fillStyle = '#e2edf7';
        tCtx.font = '16px monospace';
        tCtx.fillText('PUB equity: 109,241 msg/s | HWM=2', 26, 86);
        tCtx.fillText('FALLBACK: _AtomicJsonWriter -> os.replace()', 26, 118);
        tCtx.fillStyle = '#fbbf24';
        tCtx.fillText('VECTORSWEEP // Numba @njit(parallel=True)', 26, 174);
        tCtx.fillStyle = '#7dd3fc';
        tCtx.fillText('32,000 variants x 390 ticks = 31.34M/s', 26, 210);
        tCtx.fillStyle = '#68f0c4';
        tCtx.fillText('AUTOHEALER // 9 Scanners HEALTHY', 26, 266);
      }
      const rightScreenTex = new THREE.CanvasTexture(telemetryCanvas);
      const texLoader = new THREE.TextureLoader();

      function addMonitor(x: number, y: number, z: number, rotY: number, width: number, height: number, tex: ThreeNS.Texture) {
        const bezel = new THREE.Mesh(
          new THREE.BoxGeometry(width + 0.03, height + 0.03, 0.025),
          new THREE.MeshStandardMaterial({ color: 0x101720, roughness: 0.3, metalness: 0.65 }),
        );
        bezel.position.set(x, y, z);
        bezel.rotation.y = rotY;
        bezel.castShadow = true;
        deskGroup.add(bezel);

        const screen = new THREE.Mesh(
          new THREE.PlaneGeometry(width, height),
          new THREE.MeshBasicMaterial({ map: tex }),
        );
        screen.position.set(x, y, z + 0.015);
        screen.rotation.y = rotY;
        deskGroup.add(screen);
      }

      const centerTex = texLoader.load(asset('/images/algostack-live-nse.webp'));
      centerTex.colorSpace = THREE.SRGBColorSpace;
      const leftTex = texLoader.load(asset('/images/sentitrade-dash.webp'));
      leftTex.colorSpace = THREE.SRGBColorSpace;

      addMonitor(-0.78, 1.04, 0.72, 0.34, 0.62, 0.39, leftTex);
      addMonitor(0.78, 1.04, 0.72, -0.34, 0.62, 0.39, rightScreenTex);
      addMonitor(0, 0.88, 0.79, 0, 0.68, 0.24, centerTex);

      const chairGroup = new THREE.Group();
      scene.add(chairGroup);
      const chairSeat = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.06, 0.44),
        new THREE.MeshStandardMaterial({ color: 0x192331, roughness: 0.7 }),
      );
      chairSeat.position.set(0, 0.48, -0.18);
      chairGroup.add(chairSeat);
      const chairBack = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.56, 0.055),
        new THREE.MeshStandardMaterial({ color: 0x1c2838, roughness: 0.7 }),
      );
      chairBack.position.set(0, 0.78, -0.39);
      chairBack.castShadow = true;
      chairGroup.add(chairBack);
      const chairStem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.46, 12), legMat);
      chairStem.position.set(0, 0.23, -0.18);
      chairGroup.add(chairStem);

      const assemblyGroup = new THREE.Group();
      assemblyGroup.position.set(0, 0.1, 0.08);
      scene.add(assemblyGroup);

      const moduleSpecs = [
        { label: 'INGEST', color: 0x38bdf8, x: -0.78, y: 1.56, z: 0.25 },
        { label: 'ZMQ_BUS', color: 0x68f0c4, x: 0.0, y: 1.72, z: 0.35 },
        { label: 'VECTOR_SWEEP', color: 0xa78bfa, x: 0.78, y: 1.56, z: 0.25 },
      ];
      const moduleMeshes: ThreeNS.Mesh[] = [];
      for (const mSpec of moduleSpecs) {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.2, 0.18),
          new THREE.MeshStandardMaterial({
            color: 0x121d2b,
            emissive: mSpec.color,
            emissiveIntensity: 0.28,
            roughness: 0.25,
            metalness: 0.65,
          }),
        );
        box.position.set(mSpec.x, mSpec.y - 0.85, mSpec.z);
        box.scale.setScalar(0.01);
        assemblyGroup.add(box);
        moduleMeshes.push(box);
      }

      const sweepCells: ThreeNS.Mesh[] = [];
      const sweepRack = new THREE.Group();
      sweepRack.position.set(0.68, 1.15, 0.32);
      assemblyGroup.add(sweepRack);
      for (let gx = 0; gx < 3; gx++) {
        for (let gy = 0; gy < 3; gy++) {
          const cell = new THREE.Mesh(
            new THREE.BoxGeometry(0.085, 0.085, 0.03),
            new THREE.MeshStandardMaterial({
              color: 0x19283a,
              emissive: 0x68f0c4,
              emissiveIntensity: 0,
            }),
          );
          cell.position.set((gx - 1) * 0.11, (gy - 1) * 0.11, 0);
          sweepRack.add(cell);
          sweepCells.push(cell);
        }
      }

      const busCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.78, 1.56, 0.25),
        new THREE.Vector3(0, 1.72, 0.35),
        new THREE.Vector3(0.78, 1.56, 0.25),
      ]);
      const tubeGeo = new THREE.TubeGeometry(busCurve, 36, 0.012, 8, false);
      const tubeMesh = new THREE.Mesh(
        tubeGeo,
        new THREE.MeshBasicMaterial({ color: 0x68f0c4, transparent: true, opacity: 0.0 }),
      );
      assemblyGroup.add(tubeMesh);

      const signalOrbs: ThreeNS.Mesh[] = [];
      for (let k = 0; k < 3; k++) {
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.028, 12, 10),
          new THREE.MeshBasicMaterial({ color: k === 2 ? 0xf5a623 : 0x68f0c4 }),
        );
        orb.visible = false;
        assemblyGroup.add(orb);
        signalOrbs.push(orb);
      }

      let joints: AvatarJoints | null = null;
      const avatarHolder = new THREE.Group();
      avatarHolder.position.set(0, 0, -0.04);
      scene.add(avatarHolder);

      new GLTFLoader().load(
        asset('/models/ridhaant-avatar.glb'),
        (gltf) => {
          if (disposed) return;
          const model = gltf.scene;
          avatarHolder.add(model);
          joints = extractAvatarJoints(model);
          setAvatarReady(true);
        },
        undefined,
        () => {
          if (!disposed) setWebglUnavailable(true);
        },
      );

      const lookState = {
        eyeYaw: 0,
        eyePitch: 0,
        headYaw: 0,
        headPitch: 0,
        chestYaw: 0,
      };

      const resize = () => {
        if (!container || !r) return;
        const w = Math.max(1, container.clientWidth);
        const h = Math.max(1, container.clientHeight);
        r.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      resize();
      ro = new ResizeObserver(resize);
      ro.observe(container);

      visObs = new IntersectionObserver(
        (entries) => {
          const visible = Boolean(entries[0]?.isIntersecting);
          isInViewRef.current = visible;
          if (visible) {
            claimActiveMedia('workshop-3d', () => {
              isPausedByCoordinatorRef.current = true;
            });
            isPausedByCoordinatorRef.current = false;
          }
        },
        { threshold: 0.04 },
      );
      if (storyWrapperRef.current) visObs.observe(storyWrapperRef.current);

      claimActiveMedia('workshop-3d', () => {
        isPausedByCoordinatorRef.current = true;
      });

      const startMs = performance.now();
      let prevMs = startMs;
      const animate = () => {
        if (disposed) return;
        rafId = window.requestAnimationFrame(animate);
        if (document.hidden || !isInViewRef.current || isPausedByCoordinatorRef.current) {
          prevMs = performance.now();
          return;
        }

        const nowMs = performance.now();
        const dt = Math.min(0.08, (nowMs - prevMs) / 1000);
        prevMs = nowMs;
        const elapsed = (nowMs - startMs) / 1000;

        smoothedScrollRef.current = damp(smoothedScrollRef.current, scrollTargetRef.current, 10, dt);
        const s = smoothedScrollRef.current;

        const standT = THREE.MathUtils.smoothstep(s, 0.1, 0.34);
        const assembleT = THREE.MathUtils.smoothstep(s, 0.3, 0.62);
        const testT = THREE.MathUtils.smoothstep(s, 0.58, 0.85);

        const camX = THREE.MathUtils.lerp(0.14, 0.06, standT) + Math.sin(testT * Math.PI) * 0.16;
        const camY = THREE.MathUtils.lerp(1.4, 1.48, standT) + assembleT * 0.06;
        const camZ = THREE.MathUtils.lerp(2.08, 2.98, standT) + THREE.MathUtils.smoothstep(s, 0.82, 1.0) * 0.35;
        camera.position.set(camX, camY, camZ);
        camera.lookAt(0, THREE.MathUtils.lerp(1.22, 1.28, standT), THREE.MathUtils.lerp(0.16, 0.12, standT));

        deskGroup.position.z = standT * 0.42;
        deskGroup.position.y = -standT * 0.08;
        chairGroup.position.z = -standT * 0.42;

        for (let i = 0; i < moduleMeshes.length; i++) {
          const delayT = clamp((assembleT - i * 0.14) / 0.72, 0, 1);
          const eased = delayT * delayT * (3 - 2 * delayT);
          const m = moduleMeshes[i];
          m.scale.setScalar(0.01 + eased * 0.99);
          m.position.y = moduleSpecs[i].y - (1 - eased) * 0.72 + Math.sin(elapsed * 2 + i) * 0.018 * eased;
          m.rotation.y = (1 - eased) * 0.6;
        }

        tubeMesh.material.opacity = clamp((assembleT - 0.35) / 0.5, 0, 0.72);
        for (let k = 0; k < signalOrbs.length; k++) {
          const orb = signalOrbs[k];
          if (assembleT > 0.4) {
            orb.visible = true;
            const u = ((s * 2.2 + elapsed * 0.28 + k * 0.33) % 1 + 1) % 1;
            const pt = busCurve.getPointAt(u);
            orb.position.copy(pt);
          } else {
            orb.visible = false;
          }
        }

        sweepRack.scale.setScalar(0.01 + clamp(testT * 1.1, 0, 0.99));
        for (let c = 0; c < sweepCells.length; c++) {
          const cellMat = sweepCells[c].material as ThreeNS.MeshStandardMaterial;
          const lit = testT > 0.25 && ((c % 3 === 1 && testT > 0.45) || c === Math.floor((elapsed * 4) % 9));
          cellMat.emissiveIntensity = lit ? 0.85 * testT : 0.12 * testT;
        }

        if (joints) {
          const tapDecay = Math.max(0, tapImpulseRef.current - dt * 0.9);
          tapImpulseRef.current = tapDecay;

          if (joints.hips) {
            joints.hips.position.y = THREE.MathUtils.lerp(0.61, 0.92, standT) + Math.sin(elapsed * 1.9) * 0.005;
          }
          const legSitHip = THREE.MathUtils.lerp(-1.34, 0, standT);
          const legSitKnee = THREE.MathUtils.lerp(1.36, 0, standT);
          if (joints.leftUpLeg) joints.leftUpLeg.rotation.x = legSitHip;
          if (joints.rightUpLeg) joints.rightUpLeg.rotation.x = legSitHip;
          if (joints.leftLeg) joints.leftLeg.rotation.x = legSitKnee;
          if (joints.rightLeg) joints.rightLeg.rotation.x = legSitKnee;

          const ptr = pointerTargetRef.current;
          const isCh1 = s < 0.25;
          let tgtYaw = 0;
          let tgtPitch = 0;

          if (isCh1) {
            if (ptr.inside) {
              tgtYaw = clamp(ptr.x * 0.42, -0.42, 0.42);
              tgtPitch = clamp(-ptr.y * 0.22, -0.2, 0.18);
            } else {
              tgtYaw = Math.sin(elapsed * 0.45) * 0.09;
              tgtPitch = 0.08 + Math.sin(elapsed * 0.9) * 0.025 - tapDecay * 0.14;
            }
          } else {
            tgtYaw = THREE.MathUtils.lerp(0, 0.16 * testT, assembleT);
            tgtPitch = THREE.MathUtils.lerp(0.06, -0.05, assembleT);
          }

          lookState.eyeYaw = damp(lookState.eyeYaw, clamp(tgtYaw * 0.65, -0.28, 0.28), 16, dt);
          lookState.eyePitch = damp(lookState.eyePitch, clamp(tgtPitch * 0.72, -0.16, 0.16), 16, dt);
          lookState.headYaw = damp(lookState.headYaw, clamp(tgtYaw * 0.85, -0.36, 0.36), 6.2, dt);
          lookState.headPitch = damp(lookState.headPitch, clamp(tgtPitch * 0.85, -0.18, 0.18), 6.2, dt);
          lookState.chestYaw = damp(lookState.chestYaw, clamp(tgtYaw * 0.32, -0.14, 0.14), 3.1, dt);

          if (joints.leftEye) {
            joints.leftEye.rotation.y = lookState.eyeYaw;
            joints.leftEye.rotation.x = lookState.eyePitch;
          }
          if (joints.rightEye) {
            joints.rightEye.rotation.y = lookState.eyeYaw;
            joints.rightEye.rotation.x = lookState.eyePitch;
          }
          if (joints.head) {
            joints.head.rotation.y = lookState.headYaw;
            joints.head.rotation.x = lookState.headPitch;
          }
          if (joints.chest) {
            joints.chest.rotation.y = lookState.chestYaw;
            joints.chest.rotation.x = Math.sin(elapsed * 1.8) * 0.012;
          }

          const typeLeft = Math.sin(elapsed * 6.4) * 0.035 * (1 - standT);
          const typeRight = Math.cos(elapsed * 5.9) * 0.035 * (1 - standT);

          const ch1LeftShoulderX = -0.62 + typeLeft;
          const ch1RightShoulderX = -0.62 + typeRight;
          const ch1ForearmX = -0.92;

          const ch2RightShoulderX = -0.88 * assembleT + Math.sin(elapsed * 2.2) * 0.05 * assembleT;
          const ch2RightShoulderZ = -0.26 * assembleT;
          const ch2LeftShoulderX = -0.78 * testT;
          const ch2LeftShoulderZ = 0.22 * testT;

          if (joints.leftArm) {
            joints.leftArm.rotation.x = THREE.MathUtils.lerp(ch1LeftShoulderX, ch2LeftShoulderX, standT);
            joints.leftArm.rotation.z = THREE.MathUtils.lerp(0.08, ch2LeftShoulderZ, standT);
          }
          if (joints.leftForeArm) {
            joints.leftForeArm.rotation.x = THREE.MathUtils.lerp(ch1ForearmX, -0.85 * testT - 0.18, standT);
          }
          if (joints.rightArm) {
            const baseRightX = THREE.MathUtils.lerp(ch1RightShoulderX, ch2RightShoulderX, standT);
            joints.rightArm.rotation.x = baseRightX - tapDecay * 0.55;
            joints.rightArm.rotation.z = THREE.MathUtils.lerp(-0.08, ch2RightShoulderZ, standT) - tapDecay * 0.35;
          }
          if (joints.rightForeArm) {
            joints.rightForeArm.rotation.x = THREE.MathUtils.lerp(ch1ForearmX, -0.78 * assembleT - 0.15, standT) - tapDecay * 0.45;
          }

          applyEyelidBlink(joints, elapsed);
        }

        r.render(scene, camera);
      };
      animate();
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      visObs?.disconnect();
      releaseActiveMedia('workshop-3d');
      renderer?.dispose();
    };
  }, [cleanBase, reducedMotion, forceInteractiveInReduced]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || (reducedMotion && !forceInteractiveInReduced)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    pointerTargetRef.current = { x: clamp(nx, -1, 1), y: clamp(ny, -1, 1), inside: true };
  };

  const handlePointerLeave = () => {
    pointerTargetRef.current = { x: 0, y: 0, inside: false };
  };

  const handleTapStage = () => {
    tapImpulseRef.current = 1.0;
    setTapAck('Workshop tapped — Ridhaant acknowledges visitor.');
    emitToast('Say hello — tapping the workshop acknowledges your visit.', 'success');
  };

  const showStaticFallback = webglUnavailable || (reducedMotion && !forceInteractiveInReduced);

  return (
    <div ref={storyWrapperRef} className="story-3d-shell">
      <div className="story-grid-container">
        {/* Continuous Sticky Right-Side 3D Workshop Canvas (Chapters 1 & 2) */}
        <div
          className="stage-sticky-col"
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
        >
          <div
            className="stage-frame surface-card"
            onClick={handleTapStage}
            role="region"
            aria-label="Interactive 3D developer workshop featuring Ridhaant Thackur rigged avatar"
          >
            <div className="stage-top-hud">
              <span className="mono-label">
                {scrollProgress < 0.14
                  ? 'CH 01 // WORKSHOP DESK · CURSOR EYE-FIRST TRACKING'
                  : `CH 02 // ${THINK_BEATS[activeBeatIdx]?.rangeLabel || 'ASSEMBLING SYSTEM'}`}
              </span>
              <span className="mono-code stage-rig-pill">
                {showStaticFallback
                  ? 'Static Accessible View'
                  : avatarReady
                    ? 'GLB v2 Likeness Rig · Live'
                    : 'Loading 3D Rig...'}
              </span>
            </div>

            {showStaticFallback ? (
              <div className="stage-static-fallback">
                <img
                  src={asset('/images/algostack-live-nse.webp')}
                  alt="AlgoStack live NSE desk workspace preview displaying active stock telemetry and scanner lanes"
                  width={960}
                  height={520}
                  className="stage-fallback-img"
                />
                <div className="stage-fallback-overlay">
                  <p className="mono-code">
                    {webglUnavailable
                      ? 'WebGL context unavailable — static workspace view enabled.'
                      : 'Reduced motion active — static accessible preview shown.'}
                  </p>
                  {reducedMotion && !webglUnavailable && (
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={(e) => {
                        e.stopPropagation();
                        setForceInteractiveInReduced(true);
                      }}
                    >
                      Play 3D Workshop Preview
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div ref={stageContainerRef} className="stage-canvas-host" />
            )}

            <div className="stage-bottom-bar">
              <span className="mono-code stage-hint">
                {tapAck ||
                  (scrollProgress < 0.14
                    ? 'Move cursor to guide gaze (eyes -> head -> chest) or tap workshop'
                    : 'Scroll naturally to assemble & test pipeline (scroll up to reverse)')}
              </span>
              <div className="stage-hud-actions">
                <a
                  href="#projects"
                  className="stage-jump-btn mono-code"
                  onClick={(e) => e.stopPropagation()}
                >
                  Jump to Projects ↓
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Left Column: Continuous Readable Narrative Across Chapter 1 & Chapter 2 */}
        <div className="narrative-col">
          {/* CHAPTER 1 — MEET ME */}
          <section id="meet-me" className="ch1-hero fade-up-in" aria-labelledby="hero-title">
            <div className="hero-eyebrow-row">
              <p className="mono-label">CHAPTER 01 // MEET ME</p>
              <span className="tag-chip mono-code">Mumbai · B.Tech CSE 2026</span>
            </div>

            <h1 id="hero-title" className="hero-title">
              {SITE_META.author}
            </h1>
            <p className="hero-role">
              Software Engineer · Real-Time Python Systems &amp; Full-Stack Infrastructure
            </p>
            <p className="hero-lead prose-measure">
              {SITE_META.roleLine} From multi-process NSE/MCX/Binance engines (<strong>AlgoStack</strong>) and ZeroMQ telemetry buses to Numba JIT sweeps, RFC 6238 auth vaults, and production TypeScript web platforms.
            </p>

            {/* Primary Viewport CTAs — Immediately clickable while 3D rig initializes/animates */}
            <div className="hero-actions">
              <a href="#projects" className="btn-primary">
                View Projects
              </a>
              <a href="#how-i-think" className="btn-secondary">
                See How I Think ↓
              </a>
              {RESUME_URL ? (
                <a
                  href={asset(RESUME_URL)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary"
                >
                  Résumé (PDF)
                </a>
              ) : (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => window.print()}
                  title="Print or save verified engineering dossier as PDF"
                >
                  Print / Save Dossier PDF
                </button>
              )}
              <button type="button" data-open-contact="true" className="btn-ghost">
                Get in touch
              </button>
            </div>

            <dl className="hero-facts" aria-label="Verified credentials">
              <div>
                <dt>Flagship System</dt>
                <dd>AlgoStack (75 modules · 30 Dash routes)</dd>
              </div>
              <div>
                <dt>Measured IPC / Sweep</dt>
                <dd>109K msg/s ZMQ · 31.34M evals/s Numba</dd>
              </div>
              <div>
                <dt>Audited GitHub Work</dt>
                <dd>
                  {projectCount} shipped repos ({repoCount} total public)
                </dd>
              </div>
            </dl>
          </section>

          {/* CHAPTER 2 — SEE HOW I THINK (Scroll-Driven Assembly Narrative) */}
          <section
            ref={thinkSectionRef}
            id="how-i-think"
            className="ch2-think"
            aria-labelledby="ch2-heading"
          >
            <div className="ch2-header">
              <div className="ch2-top-row">
                <span className="mono-label">CHAPTER 02 // SEE HOW I THINK</span>
                <a href="#projects" className="mono-code ch2-skip-link">
                  Skip straight to Projects -&gt;
                </a>
              </div>
              <h2 id="ch2-heading" className="section-heading">
                How I Break Down Failures and Assemble Fault-Tolerant Systems
              </h2>
              <p className="prose-measure">
                Scroll through each architectural step—or scroll upward at any point to reverse the sequence—watching components assemble from isolated data feeds into verified production output.
              </p>

              <div className="ch2-progress-wrap" aria-label="Chapter 2 sequence progress">
                <div className="ch2-progress-meta mono-code">
                  <span>Assembly Trace</span>
                  <span>{Math.round(scrollProgress * 100)}%</span>
                </div>
                <div className="ch2-progress-track">
                  <div
                    className="ch2-progress-fill"
                    style={{ width: `${Math.max(8, Math.round(scrollProgress * 100))}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="think-beats-stack">
              {THINK_BEATS.map((beat, idx) => {
                const isActive = idx === activeBeatIdx && scrollProgress >= 0.08;
                return (
                  <article
                    key={beat.id}
                    id={beat.id}
                    className={`beat-card surface-card ${isActive ? 'is-active' : ''}`}
                  >
                    <div className="beat-top">
                      <span className="mono-label">{beat.rangeLabel}</span>
                      <code className="beat-code">{beat.codeRef}</code>
                    </div>
                    <h3>{beat.title}</h3>
                    <p className="beat-summary">{beat.summary}</p>
                    <p className="beat-detail">{beat.detail}</p>
                    <div className="beat-foot">
                      <a href={beat.anchorProject} className="mono-code beat-link">
                        Watch this project work -&gt;
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      <style>{`
        .story-3d-shell {
          padding-top: clamp(1.25rem, 2.5vw, 2rem);
          padding-bottom: 2.5rem;
          border-bottom: 1px solid var(--border-subtle);
        }
        .story-grid-container {
          width: 100%;
          max-width: var(--container-max);
          margin-inline: auto;
          padding-inline: var(--gutter);
          display: grid;
          grid-template-columns: minmax(0, 1.05fr) minmax(0, 1.05fr);
          gap: clamp(1.5rem, 3vw, 2.75rem);
          align-items: start;
        }
        .narrative-col {
          order: 1;
          display: flex;
          flex-direction: column;
          gap: 3rem;
        }
        .stage-sticky-col {
          order: 2;
          position: sticky;
          top: 84px;
        }
        .stage-frame {
          position: relative;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          border-radius: var(--radius-lg);
          background: #080d14;
          border: 1px solid var(--border-strong);
          box-shadow: var(--shadow-float);
          cursor: pointer;
        }
        .stage-top-hud {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 0.5rem;
          padding: 0.7rem 0.95rem;
          background: rgba(11, 17, 25, 0.92);
          border-bottom: 1px solid var(--border-subtle);
        }
        .stage-top-hud .mono-label {
          color: #68f0c4;
        }
        .stage-rig-pill {
          font-size: 0.72rem;
          color: #68f0c4;
        }
        .stage-canvas-host {
          width: 100%;
          height: clamp(360px, 56vh, 520px);
          background: radial-gradient(circle at 50% 35%, #111c2c 0%, #070b11 100%);
        }
        .stage-static-fallback {
          position: relative;
          width: 100%;
          min-height: 360px;
          background: #070b11;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .stage-fallback-img {
          width: 100%;
          height: 380px;
          object-fit: cover;
          opacity: 0.42;
        }
        .stage-fallback-overlay {
          position: absolute;
          inset: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          gap: 0.85rem;
          padding: 1.5rem;
          color: #eef4fa;
          background: rgba(7, 11, 17, 0.62);
        }
        .stage-bottom-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 0.5rem 1rem;
          padding: 0.65rem 0.95rem;
          background: rgba(11, 17, 25, 0.94);
          border-top: 1px solid var(--border-subtle);
        }
        .stage-hint {
          font-size: 0.72rem;
          color: #bccad9;
        }
        .stage-jump-btn {
          font-size: 0.74rem;
          color: #68f0c4;
          text-decoration: none;
          padding: 0.2rem 0.55rem;
          border-radius: 5px;
          border: 1px solid rgba(104, 240, 196, 0.35);
        }
        .stage-jump-btn:hover {
          background: rgba(104, 240, 196, 0.12);
        }

        /* Chapter 1 Hero Overlay Styling */
        .ch1-hero {
          min-height: calc(100vh - 130px);
          display: flex;
          flex-direction: column;
          justify-content: center;
          padding-block: 1rem 2rem;
        }
        .hero-eyebrow-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.55rem 0.85rem;
          margin-bottom: 0.45rem;
        }
        .hero-eyebrow-row .mono-label {
          margin: 0;
        }
        .hero-title {
          margin: 0.25rem 0 0.4rem;
          font-size: clamp(2.45rem, 5vw, 3.9rem);
          line-height: 1.05;
          letter-spacing: -0.035em;
          color: var(--text-primary);
        }
        .hero-role {
          margin: 0 0 0.95rem;
          font-size: clamp(1.1rem, 2vw, 1.35rem);
          font-weight: 500;
          color: var(--accent-mint);
        }
        .hero-lead {
          margin: 0 0 1.45rem;
          font-size: 1rem;
        }
        .hero-actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.7rem;
          margin-bottom: 1.85rem;
        }
        .hero-facts {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 0.85rem;
          margin: 0;
          padding-top: 1.15rem;
          border-top: 1px solid var(--border-subtle);
        }
        .hero-facts dt {
          font-family: var(--font-mono);
          font-size: 0.7rem;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: var(--text-muted);
        }
        .hero-facts dd {
          margin: 0.22rem 0 0;
          font-size: 0.86rem;
          color: var(--text-primary);
        }

        /* Chapter 2 Beats Styling */
        .ch2-think {
          padding-top: 2rem;
          display: flex;
          flex-direction: column;
          gap: 1.75rem;
        }
        .ch2-top-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
        }
        .ch2-skip-link {
          font-size: 0.8rem;
          color: var(--accent-mint);
          text-decoration: none;
        }
        .ch2-skip-link:hover {
          text-decoration: underline;
        }
        .ch2-header .section-heading {
          margin: 0.45rem 0 0.65rem;
          font-size: clamp(1.5rem, 2.7vw, 2rem);
          line-height: 1.2;
        }
        .ch2-progress-wrap {
          margin-top: 1rem;
        }
        .ch2-progress-meta {
          display: flex;
          justify-content: space-between;
          font-size: 0.74rem;
          color: var(--text-muted);
          margin-bottom: 0.35rem;
        }
        .ch2-progress-track {
          height: 5px;
          border-radius: 999px;
          background: var(--bg-elevated);
          overflow: hidden;
        }
        .ch2-progress-fill {
          height: 100%;
          background: linear-gradient(90deg, var(--accent-mint), #38bdf8, var(--accent-amber));
          transition: width 100ms linear;
        }
        .think-beats-stack {
          display: flex;
          flex-direction: column;
          gap: 2.25rem;
          padding-bottom: 3rem;
        }
        .beat-card {
          padding: 1.35rem;
          border-left: 3px solid var(--border-subtle);
          transition: border-color 200ms ease, background-color 200ms ease, transform 200ms ease;
        }
        .beat-card.is-active {
          border-left-color: var(--accent-mint);
          background: var(--bg-elevated);
        }
        .beat-top {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 0.5rem;
          margin-bottom: 0.55rem;
        }
        .beat-code {
          font-size: 0.74rem;
        }
        .beat-card h3 {
          margin: 0 0 0.55rem;
          font-size: 1.18rem;
          color: var(--text-primary);
        }
        .beat-summary {
          margin: 0 0 0.5rem;
          color: var(--text-primary);
          font-size: 0.95rem;
        }
        .beat-detail {
          margin: 0 0 0.85rem;
          color: var(--text-secondary);
          font-size: 0.9rem;
        }
        .beat-link {
          font-size: 0.8rem;
          color: var(--accent-mint);
          text-decoration: none;
        }
        .beat-link:hover {
          text-decoration: underline;
        }

        @media (max-width: 980px) {
          .story-grid-container {
            grid-template-columns: minmax(0, 1fr);
          }
          .narrative-col {
            order: 1;
            gap: 1.5rem;
          }
          .stage-sticky-col {
            order: 2;
            position: relative;
            top: 0;
          }
          .ch1-hero {
            min-height: auto;
            padding-block: 0.4rem 0.75rem;
          }
          .stage-canvas-host {
            height: 295px;
          }
        }

        @media (max-width: 600px) {
          .hero-facts {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>
    </div>
  );
}
