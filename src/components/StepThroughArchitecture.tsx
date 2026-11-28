import { useState } from 'react';

interface StepStage {
  id: 'ingest' | 'bus' | 'consumer';
  label: string;
  module: string;
  role: string;
  excerpt: string;
}

interface ArchitectureFlow {
  id: string;
  title: string;
  subtitle: string;
  stages: StepStage[];
}

const FLOWS: ArchitectureFlow[] = [
  {
    id: 'algostack-nexus',
    title: 'AlgoStack & Nexus IPC',
    subtitle: 'Process supervision & lock-free tick distribution',
    stages: [
      {
        id: 'ingest',
        label: '1. Ingestion & Guard',
        module: 'autohealer.py · PriceService',
        role: 'Supervises NSE/MCX/Binance workers with PROCESS_DEPS & 1e-9 delta filter.',
        excerpt: `PROCESS_DEPS = {"scanner": ["price_bus"]}\nif abs(px - prev) <= 1e-9: return  # suppress noise`,
      },
      {
        id: 'bus',
        label: '2. ZeroMQ Message Bus',
        module: 'ipc_bus.py · tcp://:28081',
        role: 'Routes topic frames ("equity", "crypto") with SNDHWM=2 & LINGER=0.',
        excerpt: `pub.setsockopt(zmq.SNDHWM, 2)\npub.send_multipart([topic.encode(), json_bytes])`,
      },
      {
        id: 'consumer',
        label: '3. Consumer & Atomic Snapshot',
        module: 'unified_dash_v3.py · _AtomicJsonWriter',
        role: 'Drives 30-route Dash terminal with os.replace() JSON fallback.',
        excerpt: `with lock:\n  write_tmp(path + ".tmp", state)\n  os.replace(path + ".tmp", path)`,
      },
    ],
  },
  {
    id: 'vectorsweep-simd',
    title: 'VectorSweep SIMD Engine',
    subtitle: 'Parameter-sweep grid across Numba / CuPy / NumPy',
    stages: [
      {
        id: 'ingest',
        label: '1. Decimal-28 Grid Prep',
        module: 'vectorsweep.py',
        role: 'Generates exact Decimal(28) X-deviation grids with zero float drift.',
        excerpt: `getcontext().prec = 28\ngrid = [float(x0 + step * i) for i in range(N)]`,
      },
      {
        id: 'bus',
        label: '2. Contiguous Array Kernel',
        module: 'sweep_core.py · @njit(parallel=True)',
        role: 'Evaluates 32,000 variants in parallel across SoA contiguous buffers.',
        excerpt: `@njit(parallel=True)\nfor i in prange(N):\n  hit[i] = px >= buy_above[i]`,
      },
      {
        id: 'consumer',
        label: '3. Exit & Drawdown Output',
        module: 'risk_controls.py',
        role: 'Applies stop-loss, trailing ladders, and daily drawdown caps.',
        excerpt: `if day_pnl <= -7500:\n  halt_symbol(sym, cooldown_min=20)`,
      },
    ],
  },
];

export default function StepThroughArchitecture() {
  const [flowId, setFlowId] = useState(FLOWS[0].id);
  const [stageIdx, setStageIdx] = useState(0);

  const flow = FLOWS.find((f) => f.id === flowId) || FLOWS[0];
  const stage = flow.stages[stageIdx] || flow.stages[0];

  const handleNext = () => {
    setStageIdx((i) => (i + 1) % flow.stages.length);
  };

  return (
    <div className="st-wrap surface-card" id="step-architecture">
      <div className="st-head">
        <div>
          <span className="mono-label">STEP-THROUGH ARCHITECTURE</span>
          <h3 className="st-title">{flow.title}</h3>
          <p className="st-sub">{flow.subtitle}</p>
        </div>

        <div className="st-flow-tabs" role="tablist" aria-label="Architecture system trace">
          {FLOWS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={f.id === flow.id}
              onClick={() => {
                setFlowId(f.id);
                setStageIdx(0);
              }}
              className={`st-flow-btn mono-code ${f.id === flow.id ? 'is-active' : ''}`}
            >
              {f.title}
            </button>
          ))}
        </div>
      </div>

      {/* Horizontal row on desktop, clean vertical pipeline on mobile (390px) */}
      <div className="st-pipeline-grid" role="list">
        {flow.stages.map((item, idx) => {
          const active = idx === stageIdx;
          return (
            <div key={item.id} className="st-step-cell" role="listitem">
              <button
                type="button"
                className={`st-node-card ${active ? 'is-active' : ''}`}
                aria-current={active ? 'step' : undefined}
                onClick={() => setStageIdx(idx)}
              >
                <span className="mono-code st-node-tag">{item.label}</span>
                <strong className="st-node-mod">{item.module}</strong>
                <span className="st-node-role">{item.role}</span>
              </button>
              {idx < flow.stages.length - 1 && (
                <div className="st-connector" aria-hidden="true">
                  <span className="st-arrow-desktop">-&gt;</span>
                  <span className="st-arrow-mobile">↓</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="st-detail-pane">
        <div className="st-detail-bar">
          <span className="mono-code st-detail-label">
            ACTIVE STAGE // {stage.label} ({stage.module})
          </span>
          <button type="button" className="btn-secondary st-next-btn" onClick={handleNext}>
            Next Step -&gt;
          </button>
        </div>
        <pre className="st-code-block mono-code">
          <code>{stage.excerpt}</code>
        </pre>
      </div>

      <style>{`
        .st-wrap {
          padding: 1.15rem;
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }
        .st-head {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: flex-end;
          gap: 0.75rem;
        }
        .st-title {
          margin: 0.25rem 0 0.15rem;
          font-size: 1.12rem;
        }
        .st-sub {
          margin: 0;
          color: var(--text-secondary);
          font-size: 0.84rem;
        }
        .st-flow-tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
        }
        .st-flow-btn {
          min-height: 34px;
          padding: 0.28rem 0.72rem;
          border-radius: var(--radius-sm);
          border: 1px solid var(--border-subtle);
          background: var(--bg-surface);
          color: var(--text-secondary);
          font-size: 0.75rem;
          cursor: pointer;
        }
        .st-flow-btn.is-active {
          border-color: var(--accent-mint);
          background: var(--accent-mint-dim);
          color: var(--accent-mint);
          font-weight: 600;
        }
        .st-pipeline-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 0.55rem;
          align-items: stretch;
        }
        .st-step-cell {
          display: flex;
          align-items: center;
          gap: 0.45rem;
        }
        .st-node-card {
          flex: 1;
          height: 100%;
          text-align: left;
          padding: 0.78rem;
          border-radius: var(--radius-md);
          background: var(--bg-surface);
          border: 1px solid var(--border-subtle);
          color: var(--text-primary);
          display: flex;
          flex-direction: column;
          gap: 0.28rem;
          cursor: pointer;
          transition: border-color 150ms ease, background 150ms ease;
        }
        .st-node-card.is-active {
          border-color: var(--accent-mint);
          background: var(--bg-elevated);
          box-shadow: 0 0 0 1px var(--accent-mint-border);
        }
        .st-node-tag {
          font-size: 0.72rem;
          color: var(--accent-mint);
          font-weight: 600;
        }
        .st-node-mod {
          font-size: 0.83rem;
          line-height: 1.3;
        }
        .st-node-role {
          font-size: 0.78rem;
          color: var(--text-secondary);
          line-height: 1.42;
        }
        .st-connector {
          color: var(--accent-mint);
          font-family: var(--font-mono);
          font-weight: 700;
          flex-shrink: 0;
        }
        .st-arrow-mobile {
          display: none;
        }
        .st-detail-pane {
          background: var(--bg-code);
          border: 1px solid var(--border-strong);
          border-radius: var(--radius-sm);
          padding: 0.8rem 0.9rem;
        }
        .st-detail-bar {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 0.5rem;
          margin-bottom: 0.55rem;
        }
        .st-detail-label {
          font-size: 0.74rem;
          color: #8ef5d4;
        }
        .st-next-btn {
          min-height: 32px;
          padding: 0.22rem 0.68rem;
          font-size: 0.74rem;
        }
        .st-code-block {
          margin: 0;
          font-size: 0.78rem;
          line-height: 1.5;
          color: #e2e8f0;
          overflow-x: auto;
          white-space: pre-wrap;
          word-break: break-word;
        }
        .st-code-block code {
          background: transparent;
          padding: 0;
          color: inherit;
          font-size: inherit;
        }
        @media (max-width: 720px) {
          .st-pipeline-grid {
            grid-template-columns: minmax(0, 1fr);
            gap: 0.35rem;
          }
          .st-step-cell {
            flex-direction: column;
            align-items: stretch;
          }
          .st-connector {
            text-align: center;
            padding-block: 0.1rem;
          }
          .st-arrow-desktop {
            display: none;
          }
          .st-arrow-mobile {
            display: inline;
          }
        }
      `}</style>
    </div>
  );
}
