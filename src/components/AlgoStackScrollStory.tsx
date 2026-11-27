import { useEffect, useRef, useState } from 'react';
import { MotionConfig, useScroll } from 'motion/react';

interface Chapter {
  id: string;
  index: string;
  title: string;
  fileRef: string;
  href: string;
  summary: string;
  detail: string;
}

const CHAPTERS: Chapter[] = [
  {
    id: 'chapter-input',
    index: '01',
    title: 'Market Input (+ SentiTrade Parallel Feed)',
    fileRef: 'Algofinal.py · commodity_engine.py · crypto_engine.py · sentitrade.py',
    href: 'https://github.com/Ridhaant/AlgoStack/blob/7e8a64009d06d14e5b64d8726a38b9487feeb54c/Algofinal.py#L43-L60',
    summary:
      'Separate market engines ingest NSE equity symbols, MCX commodities, and 24/7 Binance WebSocket crypto ticks concurrently, while SentiTrade scores headline RSS feeds in parallel.',
    detail:
      'PriceService attempts fast_info -> yfinance batch download -> NSE REST fallback with IST session awareness, suppressing zero-delta noise above a 1e-9 threshold before pushing ticks onto the bus.',
  },
  {
    id: 'chapter-route',
    index: '02',
    title: 'Normalization & ZeroMQ / Atomic Routing',
    fileRef: 'ipc_bus.py · nexus_price_bus.py',
    href: 'https://github.com/Ridhaant/AlgoStack/blob/7e8a64009d06d14e5b64d8726a38b9487feeb54c/ipc_bus.py#L66-L100',
    summary:
      'PricePublisher frames normalized payloads onto topic-filtered ZeroMQ PUB sockets (28081 equity/prices, 28082 crypto) bounded with SNDHWM = 2 and LINGER = 0.',
    detail:
      'Every snapshot mirrors through write-to-temp + os.replace() JSON persistence so cold-start dashboards or environments without pyzmq never read half-written state.',
  },
  {
    id: 'chapter-compute',
    index: '03',
    title: 'Parallel Compute & Deterministic Risk',
    fileRef: 'sweep_core.py · gpu_sweep.py · risk_controls.py',
    href: 'https://github.com/Ridhaant/AlgoStack/blob/7e8a64009d06d14e5b64d8726a38b9487feeb54c/risk_controls.py#L21-L74',
    summary:
      'Nine scanner workers evaluate Decimal-28 X-deviation parameter grids simultaneously using CuPy CUDA, Numba @njit(parallel=True), or NumPy boolean masks.',
    detail:
      'Pre-trade TradeRiskController enforces INR 7,500 daily drawdown halts, 12 trades/symbol/day limits, and 20-minute lockouts after 3 consecutive losses before signal acceptance.',
  },
  {
    id: 'chapter-supervise',
    index: '04',
    title: 'Supervision, Dash & Access Boundary',
    fileRef: 'autohealer.py · unified_dash_v3.py · enterprise_auth.py',
    href: 'https://github.com/Ridhaant/AlgoStack/blob/7e8a64009d06d14e5b64d8726a38b9487feeb54c/autohealer.py#L75-L92',
    summary:
      'autohealer.py manages child processes across PROCESS_DEPS with CPU affinity pinning, restart rate caps, and health checks behind a 30-route Dash terminal.',
    detail:
      'SentinelVault (enterprise_auth.py) guards external UI access at the perimeter via multi-tenant org_id isolation, RFC 6238 TOTP MFA, RBAC roles, and append-only audit logging.',
  },
];

export default function AlgoStackScrollStory() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const [reduced, setReduced] = useState(false);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start center', 'end center'],
  });

  useEffect(() => {
    const syncMotion = () => {
      const mql = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const manual = document.documentElement.dataset.reduceMotion === 'true';
      setReduced(mql || manual);
    };
    syncMotion();
    window.addEventListener('portfolio-motion-change', syncMotion);

    const unsubscribe = scrollYProgress.on('change', (latest) => {
      const clamped = Math.max(0, Math.min(1, latest));
      setProgress(clamped);
      const nextIdx = Math.min(3, Math.floor(clamped * 4));
      setActiveIdx(nextIdx);
    });

    const hash = window.location.hash.replace('#', '');
    const hashIdx = CHAPTERS.findIndex((c) => c.id === hash);
    if (hashIdx >= 0) {
      setActiveIdx(hashIdx);
      setProgress((hashIdx + 0.5) / 4);
    }

    return () => {
      window.removeEventListener('portfolio-motion-change', syncMotion);
      unsubscribe();
    };
  }, [scrollYProgress]);

  const jumpToChapter = (idx: number, id: string) => {
    setActiveIdx(idx);
    setProgress((idx + 0.5) / 4);
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    }
  };

  // Path drawing fraction: all paths readable immediately, highlighted path traces actively
  const activeLength = 520;
  const drawDashOffset = reduced ? 0 : Math.round(activeLength * (1 - Math.max(0.2, progress)));

  return (
    <MotionConfig reducedMotion="user">
      <section ref={sectionRef} id="featured" className="story-section" aria-labelledby="featured-heading">
        <div className="container">
          <div className="story-intro">
            <span className="mono-label">01 // FLAGSHIP CASE STUDY — ALGOSTACK</span>
            <h2 id="featured-heading" className="story-heading">
              Coordinating NSE, MCX, and Binance Workloads Without Process Contention
            </h2>
            <p className="prose-measure">
              Follow the signal trace through AlgoStack’s four architectural stages: market engines &amp; SentiTrade headlines at input, ZeroMQ routing with atomic fallback, parallel parameter sweeps, and watchdog supervision gated by SentinelVault.
            </p>

            {/* Direct chapter navigation + restraint progress bar */}
            <div className="chapter-nav-wrap">
              <div className="chapter-pills" role="navigation" aria-label="Architecture walkthrough chapters">
                {CHAPTERS.map((ch, idx) => (
                  <a
                    key={ch.id}
                    href={`#${ch.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      jumpToChapter(idx, ch.id);
                    }}
                    className={`chapter-pill ${activeIdx === idx ? 'chapter-pill-active' : ''}`}
                    aria-current={activeIdx === idx ? 'step' : undefined}
                  >
                    <span className="mono-code">{ch.index}</span> {ch.title.split(' (')[0]}
                  </a>
                ))}
              </div>
              <div className="progress-track" aria-hidden="true">
                <div
                  className="progress-fill"
                  style={{ width: `${Math.round(Math.max(12, (activeIdx + 1) * 25))}%` }}
                />
              </div>
            </div>
          </div>

          <div className="story-grid">
            {/* Left scrollable chapters (all visible before hydration & with no JS) */}
            <div className="chapters-column">
              {CHAPTERS.map((ch, idx) => {
                const isActive = activeIdx === idx;
                return (
                  <article
                    key={ch.id}
                    id={ch.id}
                    className={`chapter-card ${isActive ? 'chapter-card-active' : ''}`}
                  >
                    <div className="chapter-meta">
                      <span className="mono-label">STAGE {ch.index}</span>
                      <span className="mono-code chapter-files">{ch.fileRef}</span>
                    </div>
                    <h3>{ch.title}</h3>
                    <p className="chapter-summary">{ch.summary}</p>
                    <p className="chapter-detail">{ch.detail}</p>
                    <a
                      href={ch.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="chapter-link"
                    >
                      Inspect committed implementation -&gt;
                    </a>
                  </article>
                );
              })}
            </div>

            {/* Right sticky architecture diagram */}
            <div className="diagram-column">
              <div className="sticky-diagram-card">
                <div className="sticky-diagram-top">
                  <span className="mono-label">SYSTEM TRACE ARCHITECTURE</span>
                  <span className="mono-code stage-readout">
                    Stage {CHAPTERS[activeIdx]?.index} / 04
                  </span>
                </div>

                <svg
                  viewBox="0 0 540 520"
                  width="540"
                  height="520"
                  role="img"
                  aria-label="AlgoStack end-to-end architecture connecting Market Engines and SentiTrade through ZeroMQ Router and VectorSweep Workers to Autohealer and SentinelVault Access Boundary"
                  className="sticky-svg"
                >
                  <rect width="540" height="520" rx="10" fill="#0B1118" stroke="#223142" />

                  {/* Static base guide rails (always visible without JS) */}
                  <path
                    d="M 150 96 L 150 180 L 270 218 L 270 304 L 270 398"
                    fill="none"
                    stroke="#243446"
                    strokeWidth="3"
                  />
                  <path
                    d="M 390 96 L 390 144 L 270 182"
                    fill="none"
                    stroke="#243446"
                    strokeWidth="2.5"
                    strokeDasharray="5 4"
                  />

                  {/* Scroll-synchronized continuous trace line */}
                  <path
                    d="M 150 96 L 150 180 L 270 218 L 270 304 L 270 398"
                    fill="none"
                    stroke="#68F0C4"
                    strokeWidth="3"
                    strokeDasharray={activeLength}
                    strokeDashoffset={drawDashOffset}
                    style={{
                      transition: reduced ? 'none' : 'stroke-dashoffset 220ms linear',
                    }}
                  />

                  {/* Stage 1 Nodes: Engines + SentiTrade Parallel Input */}
                  <g>
                    <rect
                      x="28"
                      y="32"
                      width="244"
                      height="76"
                      rx="8"
                      fill="#101822"
                      stroke={activeIdx === 0 ? '#68F0C4' : '#31465E'}
                      strokeWidth={activeIdx === 0 ? 2 : 1.2}
                    />
                    <text x="44" y="60" fill="#68F0C4" fontFamily="IBM Plex Mono, monospace" fontSize="11" fontWeight="600">01 · MARKET ENGINES</text>
                    <text x="44" y="81" fill="#EAF0F6" fontFamily="Geist, sans-serif" fontSize="13" fontWeight="600">NSE · MCX · Binance WS</text>
                    <text x="44" y="99" fill="#93A7BC" fontFamily="IBM Plex Mono, monospace" fontSize="10">Algofinal · commodity · crypto</text>

                    <rect
                      x="292"
                      y="32"
                      width="220"
                      height="76"
                      rx="8"
                      fill="#101822"
                      stroke={activeIdx === 0 ? '#68F0C4' : '#31465E'}
                      strokeDasharray="4 3"
                    />
                    <text x="308" y="60" fill="#B8C7D6" fontFamily="IBM Plex Mono, monospace" fontSize="10.5" fontWeight="600">PARALLEL INPUT · SENTITRADE</text>
                    <text x="308" y="81" fill="#EAF0F6" fontFamily="Geist, sans-serif" fontSize="12.5" fontWeight="600">RSS -&gt; VADER + NSE Boost</text>
                    <text x="308" y="99" fill="#93A7BC" fontFamily="IBM Plex Mono, monospace" fontSize="10">ZMQ PUSH :28090 /intel/</text>
                  </g>

                  {/* Stage 2 Node: Router & Atomic JSON */}
                  <g>
                    <rect
                      x="54"
                      y="156"
                      width="432"
                      height="76"
                      rx="8"
                      fill="#15202D"
                      stroke={activeIdx === 1 ? '#68F0C4' : '#31465E'}
                      strokeWidth={activeIdx === 1 ? 2 : 1.2}
                    />
                    <text x="72" y="184" fill="#68F0C4" fontFamily="IBM Plex Mono, monospace" fontSize="11" fontWeight="600">02 · IPC ROUTER (NEXUS-PRICE-BUS)</text>
                    <text x="72" y="205" fill="#EAF0F6" fontFamily="Geist, sans-serif" fontSize="13.5" fontWeight="600">ZMQ PUB tcp://127.0.0.1:28081 / 28082</text>
                    <text x="72" y="223" fill="#FBBF24" fontFamily="IBM Plex Mono, monospace" fontSize="10">Fallback: _AtomicJsonWriter os.replace() live_prices.json</text>
                  </g>

                  {/* Stage 3 Node: Parallel Compute & Risk */}
                  <g>
                    <rect
                      x="54"
                      y="274"
                      width="432"
                      height="82"
                      rx="8"
                      fill="#15202D"
                      stroke={activeIdx === 2 ? '#68F0C4' : '#31465E'}
                      strokeWidth={activeIdx === 2 ? 2 : 1.2}
                    />
                    <text x="72" y="302" fill="#68F0C4" fontFamily="IBM Plex Mono, monospace" fontSize="11" fontWeight="600">03 · PARALLEL COMPUTE &amp; RISK GATE</text>
                    <text x="72" y="323" fill="#EAF0F6" fontFamily="Geist, sans-serif" fontSize="13.5" fontWeight="600">9 Scanners (CuPy CUDA / Numba JIT / NumPy)</text>
                    <text x="72" y="343" fill="#93A7BC" fontFamily="IBM Plex Mono, monospace" fontSize="10">Decimal-28 · 65/45/25 retreat · MAX_DAILY_DRAWDOWN 7500</text>
                  </g>

                  {/* Stage 4 Node: Autohealer, Dash & SentinelVault Perimeter */}
                  <g>
                    <rect
                      x="28"
                      y="398"
                      width="256"
                      height="92"
                      rx="8"
                      fill="#101822"
                      stroke={activeIdx === 3 ? '#68F0C4' : '#31465E'}
                      strokeWidth={activeIdx === 3 ? 2 : 1.2}
                    />
                    <text x="44" y="424" fill="#68F0C4" fontFamily="IBM Plex Mono, monospace" fontSize="11" fontWeight="600">04 · SUPERVISION &amp; DASH</text>
                    <text x="44" y="446" fill="#EAF0F6" fontFamily="Geist, sans-serif" fontSize="13" fontWeight="600">autohealer.py + 30 Routes</text>
                    <text x="44" y="466" fill="#93A7BC" fontFamily="IBM Plex Mono, monospace" fontSize="10">PROCESS_DEPS · Affinity pins</text>
                    <text x="44" y="481" fill="#93A7BC" fontFamily="IBM Plex Mono, monospace" fontSize="10">MAX_RESTARTS_PER_HOUR = 5</text>

                    {/* SentinelVault Boundary Shield */}
                    <rect
                      x="300"
                      y="398"
                      width="212"
                      height="92"
                      rx="8"
                      fill="#15202D"
                      stroke={activeIdx === 3 ? '#68F0C4' : '#31465E'}
                      strokeDasharray="6 3"
                    />
                    <text x="316" y="424" fill="#FBBF24" fontFamily="IBM Plex Mono, monospace" fontSize="10.5" fontWeight="600">ACCESS BOUNDARY</text>
                    <text x="316" y="446" fill="#EAF0F6" fontFamily="Geist, sans-serif" fontSize="13" fontWeight="600">SentinelVault Guard</text>
                    <text x="316" y="466" fill="#B8C7D6" fontFamily="IBM Plex Mono, monospace" fontSize="10">TOTP MFA · org_id RBAC</text>
                    <text x="316" y="481" fill="#93A7BC" fontFamily="IBM Plex Mono, monospace" fontSize="10">enterprise_auth.py · Audit log</text>
                  </g>
                </svg>
              </div>
            </div>
          </div>
        </div>

        <style>{`
          .story-section {
            padding-block: clamp(3.5rem, 6vw, 5.5rem);
            border-top: 1px solid var(--border-subtle);
          }
          .story-intro {
            max-width: 72ch;
            margin-bottom: 2.25rem;
          }
          .story-heading {
            margin: 0.5rem 0 0.9rem;
            font-size: clamp(1.65rem, 3vw, 2.3rem);
            line-height: 1.2;
            letter-spacing: -0.02em;
          }
          .chapter-nav-wrap {
            margin-top: 1.5rem;
          }
          .chapter-pills {
            display: flex;
            flex-wrap: wrap;
            gap: 0.5rem;
          }
          .chapter-pill {
            display: inline-flex;
            align-items: center;
            gap: 0.45rem;
            min-height: 36px;
            padding: 0.35rem 0.75rem;
            border-radius: 6px;
            background: var(--bg-surface);
            border: 1px solid var(--border-subtle);
            color: var(--text-secondary);
            font-size: 0.85rem;
            text-decoration: none;
            transition: border-color 160ms ease, color 160ms ease;
          }
          .chapter-pill:hover,
          .chapter-pill-active {
            border-color: var(--accent-mint);
            color: var(--accent-mint);
          }
          .progress-track {
            margin-top: 0.75rem;
            width: 100%;
            height: 3px;
            border-radius: 999px;
            background: var(--bg-elevated);
            overflow: hidden;
          }
          .progress-fill {
            height: 100%;
            background: var(--accent-mint);
            transition: width 220ms ease;
          }
          .story-grid {
            display: grid;
            grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
            gap: clamp(1.5rem, 3.5vw, 3rem);
            align-items: start;
          }
          .chapters-column {
            display: flex;
            flex-direction: column;
            gap: 1.5rem;
          }
          .chapter-card {
            padding: 1.5rem;
            border-radius: var(--radius-md);
            background: var(--bg-surface);
            border: 1px solid var(--border-subtle);
            transition: border-color 200ms ease, background-color 200ms ease;
          }
          .chapter-card-active {
            border-color: var(--accent-mint);
            background: var(--bg-elevated);
          }
          .chapter-meta {
            display: flex;
            flex-wrap: wrap;
            justify-content: space-between;
            gap: 0.5rem;
            margin-bottom: 0.6rem;
          }
          .chapter-files {
            font-size: 0.75rem;
            color: var(--text-muted);
          }
          .chapter-card h3 {
            margin: 0 0 0.65rem;
            font-size: 1.2rem;
            color: var(--text-primary);
          }
          .chapter-summary {
            margin: 0 0 0.6rem;
            color: var(--text-primary);
          }
          .chapter-detail {
            margin: 0 0 1rem;
            color: var(--text-secondary);
            font-size: 0.94rem;
          }
          .chapter-link {
            font-family: var(--font-mono);
            font-size: 0.84rem;
            color: var(--accent-mint);
            text-decoration: none;
          }
          .chapter-link:hover {
            text-decoration: underline;
          }
          .diagram-column {
            position: sticky;
            top: 86px;
          }
          .sticky-diagram-card {
            padding: 1rem;
            border-radius: var(--radius-lg);
            background: var(--bg-surface);
            border: 1px solid var(--border-subtle);
          }
          .sticky-diagram-top {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 0.75rem;
          }
          .stage-readout {
            color: var(--text-secondary);
            font-size: 0.8rem;
          }
          .sticky-svg {
            width: 100%;
            height: auto;
          }
          @media (max-width: 960px) {
            .story-grid {
              grid-template-columns: minmax(0, 1fr);
            }
            .diagram-column {
              position: static;
              order: -1;
            }
          }
          html[data-reduce-motion='true'] .diagram-column {
            position: static;
          }
          @media (prefers-reduced-motion: reduce) {
            .diagram-column {
              position: static;
            }
          }
        `}</style>
      </section>
    </MotionConfig>
  );
}
