import { useEffect, useRef, useState } from 'react';
import type * as ThreeNS from 'three';
import {
  createInitialGazeState,
  damp,
  extractAvatarJoints,
  updateAndApplyCursorGaze,
  type AvatarJoints,
} from '../utils/avatarRig';

export type StoryBeatKey = 'intro' | 'workshop' | 'over_shoulder' | 'presenting' | 'contact';

interface PersistentStoryStageProps {
  basePath: string;
}

interface BeatPose {
  camPos: [number, number, number];
  lookAt: [number, number, number];
  charPos: [number, number, number];
  charRotY: number;
  clip: 'typing' | 'looking_up' | 'standing' | 'walking' | 'pointing' | 'resting';
}

const BEAT_LABELS: Record<StoryBeatKey, { tag: string; clip: string; cue: string }> = {
  intro: {
    tag: 'CH 01 // BOOTING WORKSHOP TERMINAL',
    clip: 'typing',
    cue: 'Executing astro build -> pulling back into workshop',
  },
  workshop: {
    tag: 'CH 01 // MEET ME AT THE DESK',
    clip: 'typing',
    cue: 'Move pointer anywhere to guide gaze (eyes -> head -> chest)',
  },
  over_shoulder: {
    tag: 'CH 02 // HOW I THINK · OVER SHOULDER',
    clip: 'looking_up',
    cue: 'Reviewing ipc_bus.py telemetry and worker isolation',
  },
  presenting: {
    tag: 'CH 03 // SOFTWARE IN ACTION',
    clip: 'pointing',
    cue: 'Standing showcase beat · scroll up to rewind smoothly',
  },
  contact: {
    tag: 'CH 04 // GET IN TOUCH',
    clip: 'resting',
    cue: 'Direct engineer reach-out · cursor tracking active',
  },
};

const TERMINAL_LINES = [
  { text: '$ cd ~/portfolio && npm run build', color: '#8ef5d4' },
  { text: '> astro build --base /portfolio', color: '#cbd5e1' },
  { text: '[algostack]  autohealer.py PROCESS_DEPS ready', color: '#7dd3fc' },
  { text: '[nexus_bus]  tcp://127.0.0.1:28081 SNDHWM=2', color: '#68f0c4' },
  { text: '[vectorsweep] 32,000 variants · Numba NJIT OK', color: '#fbbf24' },
  { text: '✓ 11 pages built · Ridhaant Workshop online', color: '#8ef5d4' },
];

function drawLiveTerminal(
  ctx: CanvasRenderingContext2D,
  charBudget: number,
  elapsedSec: number,
  beat: StoryBeatKey,
) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;

  ctx.fillStyle = '#090e14';
  ctx.fillRect(0, 0, w, h);

  // Top titlebar
  ctx.fillStyle = '#121923';
  ctx.fillRect(0, 0, w, 40);
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(24, 20, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(46, 20, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.arc(68, 20, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 15px monospace';
  ctx.fillText('zsh — ~/Work/portfolio & AlgoStack', 92, 25);

  // Subtle horizontal divider
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 40, w, 2);

  // Type out real terminal lines smoothly
  let remaining = charBudget;
  let y = 76;
  ctx.font = '500 17px monospace';
  for (let i = 0; i < TERMINAL_LINES.length; i++) {
    const line = TERMINAL_LINES[i];
    if (remaining <= 0) break;
    const slice = line.text.slice(0, remaining);
    remaining -= line.text.length;
    ctx.fillStyle = line.color;
    ctx.fillText(slice, 26, y);
    if (remaining <= 0 && Math.floor(elapsedSec * 2.5) % 2 === 0) {
      const m = ctx.measureText(slice);
      ctx.fillStyle = '#68f0c4';
      ctx.fillRect(28 + m.width, y - 14, 9, 18);
    }
    y += 30;
  }

  // Bottom live telemetry strip once build line finishes
  if (charBudget > 145) {
    const boxY = 278;
    ctx.fillStyle = '#0f1722';
    ctx.fillRect(24, boxY, w - 48, 128);
    ctx.strokeStyle = beat === 'over_shoulder' ? '#68f0c4' : '#263445';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, boxY, w - 48, 128);

    ctx.fillStyle = '#68f0c4';
    ctx.font = '600 14px monospace';
    ctx.fillText('SYSTEM SNAPSHOT // LIVE EXECUTION METRICS', 40, boxY + 28);

    const bars = [
      { label: 'NSE/MCX IPC ', pct: 0.88, val: '109k msg/s', color: '#4fd1a5' },
      { label: 'Numba Sweep ', pct: 0.74, val: '31.34M/sec', color: '#38bdf8' },
      { label: 'Health Gate ', pct: 0.96, val: '9 workers ', color: '#fbbf24' },
    ];
    bars.forEach((b, idx) => {
      const by = boxY + 52 + idx * 24;
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '13px monospace';
      ctx.fillText(b.label, 40, by);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(156, by - 10, 290, 10);
      const pulse = 0.04 * Math.sin(elapsedSec * 3.1 + idx);
      ctx.fillStyle = b.color;
      ctx.fillRect(156, by - 10, Math.round(290 * Math.min(1, b.pct + pulse)), 10);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(b.val, 462, by);
    });
  }
}

export default function PersistentStoryStage({ basePath }: PersistentStoryStageProps) {
  const cleanBase = basePath.replace(/\/$/, '');
  const asset = (p: string) => `${cleanBase}${p.startsWith('/') ? p : `/${p}`}`;

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const introStartMsRef = useRef<number | null>(null);
  const introDoneRef = useRef(false);
  const scrollTargetRef = useRef(0);
  const smoothedScrollRef = useRef(0);
  const pointerTargetRef = useRef({ x: 0, y: 0, active: false, lastTouchMs: 0 });
  const prevWalkingPosRef = useRef(0);

  const [beat, setBeat] = useState<StoryBeatKey>('intro');
  const [introDone, setIntroDone] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [avatarReady, setAvatarReady] = useState(false);
  const [playInteractiveInReduced, setPlayInteractiveInReduced] = useState(false);
  const [isMobileLayout, setIsMobileLayout] = useState(false);

  // Track responsive layout mode & reduced-motion preference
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
    };
    syncPrefs();
    window.addEventListener('resize', syncPrefs, { passive: true });
    window.addEventListener('portfolio-motion-change', syncPrefs);
    return () => {
      window.removeEventListener('resize', syncPrefs);
      window.removeEventListener('portfolio-motion-change', syncPrefs);
    };
  }, []);

  // Skip intro on Escape or manual button, or automatically if scrolled past top on initial load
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
      if (e.key === 'Escape' && !introDoneRef.current) {
        handleSkipIntro();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Measure real section geometry continuously so forward & reverse scroll always align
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

      // Monotonic scrollY checkpoints so scrollY === 0 ALWAYS maps strictly to p = 0 (workshop)
      const sy1 = Math.max(180, topOf(thinkEl) - vh * 0.22);
      const sy2 = Math.max(sy1 + 220, topOf(projEl) - vh * 0.25);
      const sy3 = Math.max(sy2 + 240, topOf(contactEl) - vh * 0.45);

      let p = 0;
      if (sy <= 30) {
        p = 0;
      } else if (sy <= sy1) {
        p = sy / sy1;
      } else if (sy <= sy2) {
        p = 1 + (sy - sy1) / (sy2 - sy1);
      } else if (sy <= sy3) {
        p = 2 + (sy - sy2) / (sy3 - sy2);
      } else {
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

  // Whole-page passive pointer & touch tracking (never blocks clicks, text selection, or scroll)
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const nx = Math.max(-1, Math.min(1, (e.clientX / vw) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, -((e.clientY / vh) * 2 - 1)));
      pointerTargetRef.current.x = nx;
      pointerTargetRef.current.y = ny;
      pointerTargetRef.current.active = true;
      if (e.pointerType !== 'mouse') {
        pointerTargetRef.current.lastTouchMs = performance.now();
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      onPointerMove(e);
    };
    const onBlurOrLeave = () => {
      pointerTargetRef.current.active = false;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('blur', onBlurOrLeave);
    document.addEventListener('mouseleave', onBlurOrLeave);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('blur', onBlurOrLeave);
      document.removeEventListener('mouseleave', onBlurOrLeave);
    };
  }, []);

  // Main Single Persistent WebGL Scene & Skinned AnimationMixer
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
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
      if (disposed || !canvasHostRef.current) return;

      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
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
      r.domElement.setAttribute('aria-hidden', 'true');
      container.appendChild(r.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(
        35,
        Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
        0.08,
        40,
      );

      // Warm balanced studio 3-point + bounce lighting matching warm brown skin & white shirt
      scene.add(new THREE.HemisphereLight(0xeef4fb, 0x7a6558, 1.05));

      const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.1);
      keyLight.position.set(1.85, 2.9, 2.45);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
      scene.add(keyLight);

      // Soft frontal bounce fill so lower jaw/nose/eyes read cleanly without harsh under-chin contrast
      const faceFill = new THREE.DirectionalLight(0xfff5e8, 1.15);
      faceFill.position.set(0.35, 1.35, 2.6);
      scene.add(faceFill);

      const fillLight = new THREE.DirectionalLight(0x9bcff5, 0.85);
      fillLight.position.set(-2.2, 1.85, 1.4);
      scene.add(fillLight);

      const rimLight = new THREE.DirectionalLight(0x4fd1a5, 0.85);
      rimLight.position.set(-0.6, 2.2, -2.4);
      scene.add(rimLight);

      // ── Workshop Studio Architecture & Desk ──────────────────────────────────────
      const workshop = new THREE.Group();
      scene.add(workshop);

      // Shadow-catcher transparent floor keeps BOTH Dark & Light themes seamless without harsh disc horizon
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(8, 8),
        new THREE.ShadowMaterial({ opacity: 0.28 }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      workshop.add(floor);

      const floorRing = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 0.98, 64),
        new THREE.MeshBasicMaterial({ color: 0x4fd1a5, transparent: true, opacity: 0.24, side: THREE.DoubleSide }),
      );
      floorRing.rotation.x = -Math.PI / 2;
      floorRing.position.set(0.15, 0.002, 0.25);
      workshop.add(floorRing);

      // Compact sleek studio desk keeping left rail (0..53vw) clean on desktop
      const deskGroup = new THREE.Group();
      deskGroup.position.set(0.0, 0, 0.44);
      workshop.add(deskGroup);

      const deskTop = new THREE.Mesh(
        new THREE.BoxGeometry(1.14, 0.045, 0.60),
        new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.45, metalness: 0.25 }),
      );
      deskTop.position.set(0, 0.745, 0);
      deskTop.castShadow = true;
      deskTop.receiveShadow = true;
      deskGroup.add(deskTop);

      const deskMat = new THREE.MeshStandardMaterial({ color: 0x242e3b, roughness: 0.35, metalness: 0.65 });
      for (const sx of [-0.51, 0.51]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.72, 0.50), deskMat);
        leg.position.set(sx, 0.36, 0);
        leg.castShadow = true;
        deskGroup.add(leg);
      }

      // Keyboard directly in front of seated chair position (in avatar hands reach)
      const kbMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.02, 0.13),
        new THREE.MeshStandardMaterial({ color: 0x161d26, roughness: 0.38, metalness: 0.42 }),
      );
      kbMesh.position.set(0.22, 0.778, -0.06);
      deskGroup.add(kbMesh);

      const kbLedStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.33, 0.006, 0.10),
        new THREE.MeshBasicMaterial({ color: 0x4fd1a5 }),
      );
      kbLedStrip.position.set(0.22, 0.79, -0.06);
      deskGroup.add(kbLedStrip);

      // Primary Desk Monitor (Displays live CanvasTexture terminal from intro into Beat 1/2!)
      const termCanvas = document.createElement('canvas');
      termCanvas.width = 768;
      termCanvas.height = 480;
      const termCtx = termCanvas.getContext('2d');
      const termTex = new THREE.CanvasTexture(termCanvas);
      termTex.colorSpace = THREE.SRGBColorSpace;
      termTex.minFilter = THREE.LinearFilter;

      const mainMonitorGroup = new THREE.Group();
      mainMonitorGroup.position.set(-0.18, 1.02, 0.12);
      mainMonitorGroup.rotation.y = 0.24;
      deskGroup.add(mainMonitorGroup);

      const standNeck = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.24, 0.045), deskMat);
      standNeck.position.set(0, -0.15, -0.04);
      mainMonitorGroup.add(standNeck);

      const bezel = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.40, 0.026),
        new THREE.MeshStandardMaterial({ color: 0x0f151d, roughness: 0.32, metalness: 0.6 }),
      );
      bezel.castShadow = true;
      mainMonitorGroup.add(bezel);

      const termScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.58, 0.37),
        new THREE.MeshBasicMaterial({ map: termTex }),
      );
      termScreen.position.set(0, 0, 0.015);
      mainMonitorGroup.add(termScreen);

      // Secondary tilted monitor showing live AlgoStack NSE telemetry
      const sideMonitorGroup = new THREE.Group();
      sideMonitorGroup.position.set(0.31, 0.99, 0.14);
      sideMonitorGroup.rotation.y = -0.30;
      deskGroup.add(sideMonitorGroup);

      const sideBezel = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.26, 0.022),
        new THREE.MeshStandardMaterial({ color: 0x0f151d, roughness: 0.32, metalness: 0.6 }),
      );
      sideBezel.castShadow = true;
      sideMonitorGroup.add(sideBezel);

      const nseTex = new THREE.TextureLoader().load(asset('/images/algostack-live-nse.webp'));
      nseTex.colorSpace = THREE.SRGBColorSpace;
      const sideScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.35, 0.235),
        new THREE.MeshBasicMaterial({ map: nseTex }),
      );
      sideScreen.position.set(0, 0, 0.013);
      sideMonitorGroup.add(sideScreen);

      // Chair positioned for Ridhaant at right of main monitor
      const chairGroup = new THREE.Group();
      chairGroup.position.set(0.20, 0, -0.06);
      chairGroup.rotation.y = -0.30;
      workshop.add(chairGroup);

      const chairSeat = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.055, 0.42),
        new THREE.MeshStandardMaterial({ color: 0x19202b, roughness: 0.72 }),
      );
      chairSeat.position.set(0, 0.48, 0);
      chairGroup.add(chairSeat);

      const chairBack = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.54, 0.048),
        new THREE.MeshStandardMaterial({ color: 0x1c2532, roughness: 0.7 }),
      );
      chairBack.position.set(0, 0.78, -0.2);
      chairBack.castShadow = true;
      chairGroup.add(chairBack);

      const chairStem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.46, 12), deskMat);
      chairStem.position.set(0, 0.23, 0);
      chairGroup.add(chairStem);

      // Compute exact world center + normal of the primary terminal screen for seamless camera zoom
      workshop.updateMatrixWorld(true);
      const termWorldCenter = new THREE.Vector3();
      termScreen.getWorldPosition(termWorldCenter);
      const termWorldQuat = new THREE.Quaternion();
      termScreen.getWorldQuaternion(termWorldQuat);
      const termNormal = new THREE.Vector3(0, 0, 1).applyQuaternion(termWorldQuat);

      // ── Load Skinned Rigged Avatar + AnimationMixer ─────────────────────────────
      let avatarRoot: ThreeNS.Object3D | null = null;
      let joints: AvatarJoints | null = null;
      let mixer: ThreeNS.AnimationMixer | null = null;
      const actions: Record<string, ThreeNS.AnimationAction> = {};
      let currentClipName = '';
      const gazeState = createInitialGazeState();

      const fadeToClip = (name: string, duration = 0.4) => {
        if (!actions[name] || currentClipName === name) return;
        const nextAction = actions[name];
        const prevAction = actions[currentClipName];
        nextAction.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
        if (prevAction) {
          prevAction.crossFadeTo(nextAction, duration, true);
        }
        currentClipName = name;
      };

      new GLTFLoader().load(
        asset('/models/ridhaant-avatar.glb'),
        (gltf) => {
          if (disposed) return;
          avatarRoot = gltf.scene;
          // Seated origin at desk facing keyboard & viewer at -0.28 rad
          avatarRoot.position.set(0.20, 0, 0.08);
          avatarRoot.rotation.y = -0.28;
          avatarRoot.traverse((obj) => {
            if ((obj as ThreeNS.Mesh).isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
            }
          });
          workshop.add(avatarRoot);
          joints = extractAvatarJoints(avatarRoot);

          mixer = new THREE.AnimationMixer(avatarRoot);
          for (const clip of gltf.animations) {
            actions[clip.name] = mixer.clipAction(clip);
          }
          if (actions.typing) {
            actions.typing.play();
            currentClipName = 'typing';
          }
          setAvatarReady(true);
        },
        undefined,
        () => {
          if (!disposed) setWebglUnavailable(true);
        },
      );

      const syncSize = () => {
        if (!container || !renderer) return;
        const w = Math.max(1, container.clientWidth);
        const h = Math.max(1, container.clientHeight);
        r.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      syncSize();
      ro = new ResizeObserver(syncSize);
      ro.observe(container);

      const startMs = performance.now();
      introStartMsRef.current = startMs;
      let prevMs = startMs;
      let lastReportedBeat: StoryBeatKey = introDoneRef.current ? 'workshop' : 'intro';

      const camVec = new THREE.Vector3();
      const lookVec = new THREE.Vector3();
      const charVec = new THREE.Vector3();

      // Interpolate keyframes across desktop & mobile framing
      const lerpTuple = (
        a: [number, number, number],
        b: [number, number, number],
        t: number,
        out: ThreeNS.Vector3,
      ) => {
        out.set(
          THREE.MathUtils.lerp(a[0], b[0], t),
          THREE.MathUtils.lerp(a[1], b[1], t),
          THREE.MathUtils.lerp(a[2], b[2], t),
        );
      };

      const animate = () => {
        if (disposed) return;
        rafId = window.requestAnimationFrame(animate);
        if (document.hidden) {
          prevMs = performance.now();
          return;
        }

        const nowMs = performance.now();
        const dt = Math.min(0.08, (nowMs - prevMs) / 1000);
        prevMs = nowMs;
        const elapsed = (nowMs - startMs) / 1000;

        // 1. Update live CanvasTexture terminal content
        if (termCtx) {
          const introAge = introDoneRef.current ? 4.0 : (nowMs - (introStartMsRef.current ?? nowMs)) / 1000;
          const charBudget = introDoneRef.current
            ? 999
            : Math.floor(Math.min(1, introAge / 1.85) * 260);
          drawLiveTerminal(termCtx, charBudget, elapsed, lastReportedBeat);
          termTex.needsUpdate = true;
        }

        // 2. Smooth intro zoom-out (~3.1s total: 0..1.35s hold terminal, 1.35..3.1s pull-back shot)
        let introPullT = 1;
        if (!introDoneRef.current) {
          const introSec = (nowMs - (introStartMsRef.current ?? nowMs)) / 1000;
          const rawPull = THREE.MathUtils.clamp((introSec - 1.25) / 1.85, 0, 1);
          introPullT = 1 - Math.pow(1 - rawPull, 3);
          if (introSec >= 3.15) {
            introDoneRef.current = true;
            setIntroDone(true);
          }
        }

        // 3. Smooth bidirectional scroll progression s ∈ [0..3]
        smoothedScrollRef.current = damp(smoothedScrollRef.current, scrollTargetRef.current, 14, dt);
        const s = smoothedScrollRef.current;

        const portraitMode = container.clientWidth < 1024 || camera.aspect < 1.2;

        let desiredBeat: StoryBeatKey = introPullT < 0.96 ? 'intro' : 'workshop';
        let desiredClip: BeatPose['clip'] = 'typing';

        const introCamPos: [number, number, number] = [
          termWorldCenter.x + termNormal.x * (portraitMode ? 0.82 : 0.72),
          termWorldCenter.y + 0.01,
          termWorldCenter.z + termNormal.z * (portraitMode ? 0.82 : 0.72),
        ];
        const introLook: [number, number, number] = [
          termWorldCenter.x,
          termWorldCenter.y,
          termWorldCenter.z,
        ];

        // Camera facing -Z: shifting lookAt negative X moves desk+avatar cleanly into right ~44% studio half
        const workshopCam: [number, number, number] = portraitMode
          ? [0.06, 1.36, 1.98]
          : [-0.46, 1.42, 2.78];
        const workshopLook: [number, number, number] = portraitMode
          ? [0.02, 1.12, 0.25]
          : [-0.62, 1.12, 0.24];

        // Smooth 3/4 over-the-shoulder angle viewing BOTH Ridhaant's shoulder/head & glowing front terminal glass
        const shoulderCam: [number, number, number] = portraitMode
          ? [0.68, 1.48, 1.56]
          : [0.62, 1.50, 1.88];
        const shoulderLook: [number, number, number] = portraitMode
          ? [-0.08, 1.12, 0.36]
          : [-0.36, 1.14, 0.38];

        const galleryCam: [number, number, number] = portraitMode
          ? [0.22, 1.32, 2.48]
          : [-0.26, 1.32, 3.04];
        const galleryLook: [number, number, number] = portraitMode
          ? [0.24, 1.02, 0.42]
          : [-0.42, 1.00, 0.42];

        const contactCam: [number, number, number] = portraitMode
          ? [0.36, 1.40, 2.15]
          : [-0.08, 1.42, 2.52];
        const contactLook: [number, number, number] = portraitMode
          ? [0.36, 1.36, 0.94]
          : [-0.12, 1.34, 0.94];

        let targetCamA = workshopCam;
        let targetCamB = workshopCam;
        let targetLookA = workshopLook;
        let targetLookB = workshopLook;
        let segT = 0;

        let targetCharX = 0.20;
        let targetCharZ = 0.08;
        let targetCharRot = -0.28;

        if (s < 0.85) {
          targetCamA = workshopCam;
          targetCamB = workshopCam;
          targetLookA = workshopLook;
          targetLookB = workshopLook;
          desiredClip = 'typing';
          if (introPullT >= 0.96) desiredBeat = 'workshop';
        } else if (s < 1.75) {
          const u = THREE.MathUtils.smoothstep(s, 0.85, 1.55);
          targetCamA = workshopCam;
          targetCamB = shoulderCam;
          targetLookA = workshopLook;
          targetLookB = shoulderLook;
          segT = u;
          targetCharRot = THREE.MathUtils.lerp(-0.28, -0.58, u);
          desiredClip = s > 1.05 ? 'looking_up' : 'typing';
          desiredBeat = s > 1.05 ? 'over_shoulder' : 'workshop';
        } else if (s < 2.68) {
          const u = THREE.MathUtils.smoothstep(s, 1.75, 2.18);
          targetCamA = shoulderCam;
          targetCamB = galleryCam;
          targetLookA = shoulderLook;
          targetLookB = galleryLook;
          segT = u;
          desiredBeat = 'presenting';

          // Character rises from chair, steps out cleanly in front of desk beside showcase, and gestures!
          const walkT = THREE.MathUtils.smoothstep(s, 1.85, 2.28);
          targetCharX = THREE.MathUtils.lerp(0.20, 0.38, walkT);
          targetCharZ = THREE.MathUtils.lerp(0.08, 0.92, walkT);
          targetCharRot = THREE.MathUtils.lerp(-0.28, -0.45, walkT);

          const isActivelyStepping = Math.abs(walkT - prevWalkingPosRef.current) > 0.004 || (s > 1.88 && s < 2.22);
          prevWalkingPosRef.current = walkT;
          desiredClip = walkT < 0.08 ? 'standing' : isActivelyStepping ? 'walking' : 'pointing';
        } else {
          const u = THREE.MathUtils.smoothstep(s, 2.68, 2.94);
          targetCamA = galleryCam;
          targetCamB = contactCam;
          targetLookA = galleryLook;
          targetLookB = contactLook;
          segT = u;
          targetCharX = 0.38;
          targetCharZ = 0.94;
          targetCharRot = THREE.MathUtils.lerp(-0.45, -0.20, u);
          desiredClip = u > 0.35 ? 'resting' : 'pointing';
          desiredBeat = u > 0.35 ? 'contact' : 'presenting';
        }

        if (desiredBeat !== lastReportedBeat) {
          lastReportedBeat = desiredBeat;
          setBeat(desiredBeat);
        }

        // Apply scroll pose interpolation, then blend seamlessly from Terminal Close-Up during intro!
        lerpTuple(targetCamA, targetCamB, segT, camVec);
        lerpTuple(targetLookA, targetLookB, segT, lookVec);

        if (introPullT < 1) {
          camera.position.set(
            THREE.MathUtils.lerp(introCamPos[0], camVec.x, introPullT),
            THREE.MathUtils.lerp(introCamPos[1], camVec.y, introPullT),
            THREE.MathUtils.lerp(introCamPos[2], camVec.z, introPullT),
          );
          const lx = THREE.MathUtils.lerp(introLook[0], lookVec.x, introPullT);
          const ly = THREE.MathUtils.lerp(introLook[1], lookVec.y, introPullT);
          const lz = THREE.MathUtils.lerp(introLook[2], lookVec.z, introPullT);
          camera.lookAt(lx, ly, lz);
        } else {
          camera.position.copy(camVec);
          camera.lookAt(lookVec);
        }

        // Smoothly drive SkinnedMesh character position, rotation, AnimationMixer & additive eye-first gaze
        if (avatarRoot && mixer && joints) {
          charVec.set(targetCharX, 0, targetCharZ);
          avatarRoot.position.lerp(charVec, 1 - Math.exp(-9 * dt));
          avatarRoot.rotation.y = damp(avatarRoot.rotation.y, targetCharRot, 9, dt);

          fadeToClip(desiredClip, 0.38);
          mixer.update(dt);

          // Additive cursor / touch gaze tracking layered cleanly over active AnimationClip!
          const p = pointerTargetRef.current;
          // Auto-relax stale touch focus after 4.5s back to gentle center engagement
          const touchFresh = p.lastTouchMs === 0 || nowMs - p.lastTouchMs < 4500;
          const engaged = p.active && touchFresh && introPullT > 0.85;
          updateAndApplyCursorGaze(joints, gazeState, p.x, p.y, engaged, dt, elapsed);
        }

        r.render(scene, camera);
      };

      animate();
    })();

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      if (renderer) renderer.dispose();
    };
  }, [basePath, reducedMotion, playInteractiveInReduced]);

  const showStaticFallback = (reducedMotion && !playInteractiveInReduced) || webglUnavailable;
  const hud = BEAT_LABELS[beat];

  return (
    <div
      id="persistent-story-stage"
      data-story-beat={beat}
      className={`persistent-stage-root ${isMobileLayout ? 'is-mobile-cinema' : 'is-desktop-fixed'}`}
    >
      {/* Non-blocking 3D WebGL viewport (`pointer-events: none` guarantees zero interference with UI/selection/scroll) */}
      {showStaticFallback ? (
        <div className="stage-static-fallback" aria-hidden="true">
          <img
            src={asset('/images/algostack-live-nse.webp')}
            alt=""
            width={960}
            height={520}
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
                Enable 3D Preview
              </button>
            )}
          </div>
        </div>
      ) : (
        <div ref={canvasHostRef} className="stage-webgl-canvas-host" aria-hidden="true" />
      )}

      {/* Compact non-intrusive beat pill & prominent Skip Intro trigger */}
      <div className="stage-floating-hud">
        <div className="stage-hud-pill">
          <span className="hud-dot" aria-hidden="true" />
          <span className="mono-code hud-tag">{hud.tag}</span>
          <span className="mono-code hud-state">
            {avatarReady ? `clip: ${hud.clip}` : 'rig loading'}
          </span>
        </div>
        {!introDone && !showStaticFallback && (
          <button
            type="button"
            id="skip-intro-btn"
            className="btn-primary stage-skip-btn"
            onClick={handleSkipIntro}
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
          bottom: 1.5rem;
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
        .stage-floating-hud {
          position: absolute;
          bottom: 1.35rem;
          right: 5.5rem;
          display: flex;
          align-items: center;
          gap: 0.6rem;
          z-index: 3;
          pointer-events: none;
        }
        .is-mobile-cinema .stage-floating-hud {
          top: auto;
          bottom: 0.45rem;
          right: 0.55rem;
          left: 0.55rem;
          justify-content: space-between;
        }
        .stage-hud-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.35rem 0.75rem;
          border-radius: 999px;
          background: rgba(12, 17, 24, 0.84);
          border: 1px solid rgba(148, 163, 184, 0.32);
          color: #e2e8f0;
          font-size: 0.72rem;
          backdrop-filter: blur(8px);
        }
        .hud-dot {
          width: 7px;
          height: 7px;
          border-radius: 999px;
          background: var(--accent-mint);
        }
        .hud-state {
          color: var(--accent-mint);
        }
        .stage-skip-btn {
          pointer-events: auto;
          min-height: 36px;
          padding: 0.38rem 0.85rem;
          font-size: 0.78rem;
          box-shadow: var(--shadow-float);
        }
        @media (max-width: 1023px) {
          .hud-tag {
            max-width: 48vw;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          }
        }
      `}</style>
    </div>
  );
}
