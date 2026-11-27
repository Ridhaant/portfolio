import React, { useEffect, useRef, useState } from 'react';

interface HeroNode {
  id: string;
  label: string;
  sublabel: string;
  x: number;
  y: number;
  href: string;
  connectsTo: string[];
}

const HERO_NODES: HeroNode[] = [
  {
    id: 'source',
    label: 'Market Sources',
    sublabel: 'NSE / MCX / Binance / RSS',
    x: 56,
    y: 72,
    href: '#chapter-input',
    connectsTo: ['router'],
  },
  {
    id: 'router',
    label: 'ZMQ PUB / Atomic JSON',
    sublabel: 'Nexus-Price-Bus :28081',
    x: 278,
    y: 152,
    href: '#chapter-route',
    connectsTo: ['workers', 'dash'],
  },
  {
    id: 'workers',
    label: 'Sweep Workers (×9)',
    sublabel: 'VectorSweep Numba / CUDA',
    x: 56,
    y: 232,
    href: '#chapter-compute',
    connectsTo: ['dash'],
  },
  {
    id: 'dash',
    label: 'Supervisor & Dash UI',
    sublabel: 'Autohealer + 30 Routes',
    x: 278,
    y: 304,
    href: '#chapter-supervise',
    connectsTo: [],
  },
];

const EDGES: Array<{ id: string; from: string; to: string; d: string; amber?: boolean }> = [
  { id: 'e-src-rtr', from: 'source', to: 'router', d: 'M 252 72 C 266 72, 266 152, 278 152' },
  { id: 'e-rtr-wrk', from: 'router', to: 'workers', d: 'M 278 152 C 264 152, 264 232, 252 232' },
  { id: 'e-wrk-dsh', from: 'workers', to: 'dash', d: 'M 252 232 C 266 232, 266 304, 278 304' },
  {
    id: 'e-rtr-dsh',
    from: 'router',
    to: 'dash',
    d: 'M 278 152 C 268 215, 268 245, 278 304',
    amber: true,
  },
];

export default function HeroTopology({ base }: { base: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const inViewRef = useRef<boolean>(true);
  const [activeNode, setActiveNode] = useState<string | null>(null);
  const [pointerActive, setPointerActive] = useState(false);
  const [drawn, setDrawn] = useState(true);
  const [finePointer, setFinePointer] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const syncMotion = () => {
      const mql = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const manual = document.documentElement.dataset.reduceMotion === 'true';
      setReducedMotion(mql || manual);
    };
    syncMotion();

    const fineMql = window.matchMedia('(hover: hover) and (pointer: fine)');
    const syncPointer = () => setFinePointer(fineMql.matches);
    syncPointer();

    window.addEventListener('portfolio-motion-change', syncMotion);
    fineMql.addEventListener?.('change', syncPointer);

    // Subtle single draw-in transition on entrance only when motion allowed
    const mqlNow =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.dataset.reduceMotion === 'true';
    if (!mqlNow) {
      setDrawn(false);
      requestAnimationFrame(() => setDrawn(true));
    }

    const obs = new IntersectionObserver(
      (entries) => {
        inViewRef.current = Boolean(entries[0]?.isIntersecting);
      },
      { threshold: 0.05 },
    );
    if (containerRef.current) obs.observe(containerRef.current);

    return () => {
      window.removeEventListener('portfolio-motion-change', syncMotion);
      fineMql.removeEventListener?.('change', syncPointer);
      obs.disconnect();
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!finePointer || reducedMotion || !inViewRef.current || !containerRef.current) return;
    if (e.pointerType !== 'mouse') return;

    const rect = containerRef.current.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    // Nearest SVG node in viewBox space (480 x 360)
    const vx = (px / Math.max(rect.width, 1)) * 480;
    const vy = (py / Math.max(rect.height, 1)) * 360;
    let bestId: string | null = null;
    let bestDist = 140;
    for (const node of HERO_NODES) {
      const d = Math.hypot(node.x - vx, node.y - vy);
      if (d < bestDist) {
        bestDist = d;
        bestId = node.id;
      }
    }

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      if (!containerRef.current) return;
      containerRef.current.style.setProperty('--spot-x', `${Math.round(px)}px`);
      containerRef.current.style.setProperty('--spot-y', `${Math.round(py)}px`);
      setPointerActive(true);
      setActiveNode(bestId);
    });
  };

  const handlePointerLeave = () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    setPointerActive(false);
    setActiveNode(null);
  };

  const isEdgeHighlighted = (edge: (typeof EDGES)[number]) => {
    if (!activeNode) return false;
    return edge.from === activeNode || edge.to === activeNode;
  };

  const activeObj = HERO_NODES.find((n) => n.id === activeNode) || null;

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="hero-topology-card"
      style={
        {
          '--spot-x': '50%',
          '--spot-y': '50%',
        } as React.CSSProperties
      }
    >
      {/* Decorative scoped cursor spotlight (enabled strictly on fine-pointer + non-reduced motion) */}
      {finePointer && !reducedMotion && (
        <div
          aria-hidden="true"
          className="topology-spotlight"
          style={{ opacity: pointerActive ? 1 : 0 }}
        />
      )}

      <div className="topology-header">
        <span className="mono-label">LIVE SYSTEM TRACE</span>
        <span className="mono-code topology-meta">source -&gt; router -&gt; workers -&gt; dash</span>
      </div>

      <div className="topology-stage">
        <svg
          viewBox="0 0 480 360"
          width="480"
          height="360"
          role="img"
          aria-label="AlgoStack system topology diagram connecting Market Sources, ZMQ Router, Sweep Workers, and Supervisor Dashboard"
          className="topology-svg"
        >
          <defs>
            <pattern id="hero-grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#182534" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="480" height="360" rx="10" fill="#0D141D" />
          <rect width="480" height="360" rx="10" fill="url(#hero-grid)" />

          {/* Edges */}
          {EDGES.map((edge) => {
            const hi = isEdgeHighlighted(edge);
            const strokeColor = edge.amber
              ? hi
                ? '#FBBF24'
                : 'rgba(245, 166, 35, 0.45)'
              : hi
                ? '#68F0C4'
                : activeNode
                  ? 'rgba(104, 240, 196, 0.25)'
                  : 'rgba(104, 240, 196, 0.72)';
            return (
              <path
                key={edge.id}
                d={edge.d}
                fill="none"
                stroke={strokeColor}
                strokeWidth={hi ? 3 : 2}
                strokeDasharray={drawn ? (edge.amber ? '6 4' : 'none') : '420'}
                strokeDashoffset={drawn ? 0 : 420}
                style={{
                  transition: reducedMotion
                    ? 'none'
                    : 'stroke-dashoffset 850ms cubic-bezier(0.22,1,0.36,1), stroke 180ms ease, stroke-width 180ms ease',
                }}
              />
            );
          })}

          {/* Reticle Ring around active or focused node */}
          {activeObj && (
            <g
              aria-hidden="true"
              style={{
                transform: `translate(${activeObj.x}px, ${activeObj.y}px)`,
                transition: reducedMotion
                  ? 'none'
                  : 'transform 160ms cubic-bezier(0.22,1,0.36,1)',
              }}
            >
              <circle
                r="28"
                fill="none"
                stroke="#68F0C4"
                strokeWidth="1.5"
                strokeDasharray="6 4"
              />
              <line x1="-34" y1="0" x2="-22" y2="0" stroke="#68F0C4" strokeWidth="1.5" />
              <line x1="22" y1="0" x2="34" y2="0" stroke="#68F0C4" strokeWidth="1.5" />
              <line x1="0" y1="-34" x2="0" y2="-22" stroke="#68F0C4" strokeWidth="1.5" />
              <line x1="0" y1="22" x2="0" y2="34" stroke="#68F0C4" strokeWidth="1.5" />
            </g>
          )}

          {/* Nodes (Text always immediately readable) */}
          {HERO_NODES.map((node) => {
            const focused = activeNode === node.id;
            const boxX = node.x + 18;
            const boxY = node.y - 26;
            const cardWidth = node.x > 200 ? 168 : 176;
            return (
              <g key={node.id}>
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={focused ? 10 : 8}
                  fill="#0B1118"
                  stroke={focused ? '#EAF0F6' : '#68F0C4'}
                  strokeWidth={focused ? 3 : 2.5}
                />
                <rect
                  x={boxX}
                  y={boxY}
                  width={cardWidth}
                  height="52"
                  rx="7"
                  fill="#101822"
                  stroke={focused ? '#68F0C4' : '#2A3D52'}
                  strokeWidth={focused ? 1.5 : 1}
                />
                <text
                  x={boxX + 10}
                  y={boxY + 21}
                  fill="#EAF0F6"
                  fontFamily="Geist, sans-serif"
                  fontSize="12"
                  fontWeight="600"
                >
                  {node.label}
                </text>
                <text
                  x={boxX + 10}
                  y={boxY + 39}
                  fill={focused ? '#68F0C4' : '#B8C7D6'}
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="10"
                >
                  {node.sublabel}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Keyboard-accessible node links below SVG for non-pointer navigation */}
        <div className="topology-node-strip" role="group" aria-label="Architecture topology nodes">
          {HERO_NODES.map((node) => (
            <a
              key={node.id}
              href={`${base}/${node.href}`.replace('//', '/')}
              className={`node-pill ${activeNode === node.id ? 'node-pill-active' : ''}`}
              onFocus={() => setActiveNode(node.id)}
              onBlur={() => setActiveNode(null)}
              onMouseEnter={() => finePointer && setActiveNode(node.id)}
              onMouseLeave={() => finePointer && setActiveNode(null)}
            >
              {node.label}
            </a>
          ))}
        </div>
      </div>

      <style>{`
        .hero-topology-card {
          position: relative;
          overflow: hidden;
          padding: 1rem;
          border-radius: var(--radius-lg);
          background: var(--bg-surface);
          border: 1px solid var(--border-subtle);
        }
        .topology-spotlight {
          position: absolute;
          inset: 0;
          pointer-events: none;
          background: radial-gradient(
            240px circle at var(--spot-x) var(--spot-y),
            rgba(104, 240, 196, 0.13),
            transparent 72%
          );
          transition: opacity 200ms ease;
        }
        .topology-header {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 0.5rem;
          margin-bottom: 0.75rem;
        }
        .topology-meta {
          color: var(--text-muted);
          font-size: 0.75rem;
        }
        .topology-stage {
          position: relative;
        }
        .topology-svg {
          width: 100%;
          height: auto;
          border: 1px solid var(--border-subtle);
          border-radius: 10px;
        }
        .topology-node-strip {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
          margin-top: 0.75rem;
        }
        .node-pill {
          display: inline-flex;
          align-items: center;
          min-height: 32px;
          padding: 0.25rem 0.65rem;
          border-radius: 6px;
          background: var(--bg-elevated);
          border: 1px solid var(--border-subtle);
          color: var(--text-secondary);
          font-family: var(--font-mono);
          font-size: 0.74rem;
          text-decoration: none;
          transition: border-color 160ms ease, color 160ms ease;
        }
        .node-pill:hover,
        .node-pill:focus-visible,
        .node-pill-active {
          border-color: var(--accent-mint);
          color: var(--accent-mint);
        }
      `}</style>
    </div>
  );
}
