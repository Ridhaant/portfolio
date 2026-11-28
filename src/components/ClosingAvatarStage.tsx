import { useEffect, useRef, useState } from 'react';
import type * as ThreeNS from 'three';
import { claimActiveMedia, releaseActiveMedia } from '../utils/activeMediaLock';
import { applyEyelidBlink, extractAvatarJoints, type AvatarJoints } from '../utils/avatarRig';

interface ClosingAvatarStageProps {
  basePath: string;
}

export default function ClosingAvatarStage({ basePath }: ClosingAvatarStageProps) {
  const cleanBase = basePath.replace(/\/$/, '');
  const asset = (p: string) => `${cleanBase}${p.startsWith('/') ? p : `/${p}`}`;

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const waveTriggerRef = useRef<number>(0);
  const pausedByLockRef = useRef(false);
  const inViewRef = useRef(false);

  const [reducedMotion, setReducedMotion] = useState(false);
  const [playManual, setPlayManual] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [ready, setReady] = useState(false);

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

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;
    if (reducedMotion && !playManual) return;

    let renderer: ThreeNS.WebGLRenderer | null = null;
    let rafId = 0;
    let disposed = false;
    let ro: ResizeObserver | null = null;
    let visObs: IntersectionObserver | null = null;

    (async () => {
      const THREE = await import('three');
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
      if (disposed || !hostRef.current) return;

      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      } catch {
        setWebglError(true);
        return;
      }

      const r = renderer;
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 1.06;
      container.innerHTML = '';
      r.domElement.style.width = '100%';
      r.domElement.style.height = '100%';
      r.domElement.style.display = 'block';
      container.appendChild(r.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(
        34,
        Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
        0.1,
        20,
      );
      camera.position.set(0.02, 1.42, 1.78);
      camera.lookAt(0, 1.37, 0);

      scene.add(new THREE.HemisphereLight(0xdcebff, 0x101822, 0.9));
      const key = new THREE.DirectionalLight(0xfff1dc, 2.0);
      key.position.set(1.8, 2.6, 2.4);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0x68f0c4, 1.1);
      rim.position.set(-1.6, 1.8, -1.2);
      scene.add(rim);

      let joints: AvatarJoints | null = null;
      new GLTFLoader().load(
        asset('/models/ridhaant-avatar.glb'),
        (gltf) => {
          if (disposed) return;
          scene.add(gltf.scene);
          joints = extractAvatarJoints(gltf.scene);
          setReady(true);
          waveTriggerRef.current = performance.now();
        },
        undefined,
        () => {
          if (!disposed) setWebglError(true);
        },
      );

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
          inViewRef.current = visible;
          if (visible) {
            claimActiveMedia('closing-3d', () => {
              pausedByLockRef.current = true;
            });
            pausedByLockRef.current = false;
            waveTriggerRef.current = performance.now();
          } else {
            releaseActiveMedia('closing-3d');
          }
        },
        { threshold: 0.2 },
      );
      if (wrapRef.current) visObs.observe(wrapRef.current);

      const startMs = performance.now();
      const animate = () => {
        if (disposed) return;
        rafId = window.requestAnimationFrame(animate);
        if (document.hidden || !inViewRef.current || pausedByLockRef.current) return;

        const t = (performance.now() - startMs) / 1000;
        const waveElapsed = (performance.now() - waveTriggerRef.current) / 1000;
        const waveWindow = waveElapsed < 2.6 ? Math.sin(Math.min(1, waveElapsed / 2.6) * Math.PI) : 0;

        if (joints) {
          if (joints.hips) joints.hips.position.y = 0.92 + Math.sin(t * 1.8) * 0.005;
          if (joints.chest) joints.chest.rotation.x = Math.sin(t * 1.8) * 0.015;
          if (joints.head) {
            joints.head.rotation.x = Math.sin(Math.min(1, waveElapsed / 1.4) * Math.PI * 2) * 0.06 * waveWindow;
            joints.head.rotation.y = Math.sin(t * 0.6) * 0.04;
          }
          if (joints.rightArm) {
            joints.rightArm.rotation.x = THREE.MathUtils.lerp(-0.08, -2.15, waveWindow);
            joints.rightArm.rotation.z = THREE.MathUtils.lerp(-0.06, -0.58, waveWindow);
          }
          if (joints.rightForeArm) {
            joints.rightForeArm.rotation.x = THREE.MathUtils.lerp(-0.18, -0.55, waveWindow);
            joints.rightForeArm.rotation.z = Math.sin(waveElapsed * 9.0) * 0.28 * waveWindow;
          }
          if (joints.leftArm) {
            joints.leftArm.rotation.x = -0.06;
            joints.leftArm.rotation.z = 0.08;
          }
          applyEyelidBlink(joints, t);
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
      releaseActiveMedia('closing-3d');
      renderer?.dispose();
    };
  }, [cleanBase, reducedMotion, playManual]);

  const replayWave = () => {
    waveTriggerRef.current = performance.now();
  };

  return (
    <div ref={wrapRef} className="closing-3d-card surface-card">
      <div className="closing-3d-head">
        <span className="mono-label">CH 04 // CLOSING GESTURE</span>
        <button type="button" className="btn-ghost" onClick={replayWave}>
          Replay Wave
        </button>
      </div>

      {webglError || (reducedMotion && !playManual) ? (
        <div className="closing-static">
          <div className="closing-monogram mono-code">RT</div>
          <p className="mono-code">
            {webglError
              ? 'Static closing avatar preview (WebGL disabled).'
              : 'Reduced motion active — static closing frame.'}
          </p>
          {reducedMotion && !webglError && (
            <button type="button" className="btn-ghost" onClick={() => setPlayManual(true)}>
              Play Wave Gesture
            </button>
          )}
        </div>
      ) : (
        <div
          ref={hostRef}
          className="closing-canvas-host"
          role="img"
          aria-label={ready ? 'Ridhaant avatar waving goodbye' : 'Closing 3D avatar gesture'}
        />
      )}

      <style>{`
        .closing-3d-card {
          overflow: hidden;
          display: flex;
          flex-direction: column;
        }
        .closing-3d-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.5rem;
          padding: 0.65rem 0.9rem;
          background: var(--bg-elevated);
          border-bottom: 1px solid var(--border-subtle);
        }
        .closing-canvas-host {
          width: 100%;
          height: 265px;
          background: radial-gradient(circle at 50% 35%, #122030 0%, #070b11 100%);
        }
        .closing-static {
          height: 265px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.65rem;
          padding: 1rem;
          text-align: center;
          background: var(--bg-elevated);
          color: var(--text-muted);
          font-size: 0.8rem;
        }
        .closing-monogram {
          width: 62px;
          height: 62px;
          border-radius: 50%;
          display: grid;
          place-items: center;
          background: var(--accent-mint-dim);
          border: 1px solid var(--accent-mint-border);
          color: var(--accent-mint);
          font-weight: 700;
          font-size: 1.2rem;
        }
      `}</style>
    </div>
  );
}
