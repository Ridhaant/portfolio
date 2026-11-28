import { useState } from 'react';
import { copyToClipboard } from '../utils/clipboard';

interface TickFixture {
  topic: 'equity' | 'crypto';
  source: string;
  symbol: string;
  price: number;
  prevPrice: number;
  bestX: string;
  target: number;
  consumer: string;
}

const FIXTURES: TickFixture[] = [
  {
    topic: 'equity',
    source: '_EquityFeed (yfinance 1s batch)',
    symbol: 'RELIANCE.NS',
    price: 2948.6,
    prevPrice: 2946.15,
    bestX: '0.008500',
    target: 2973.65,
    consumer: 'Scanner1 · BestXTrader · UnifiedDash (/)',
  },
  {
    topic: 'crypto',
    source: '_CryptoFeed (Binance WS stream)',
    symbol: 'BTCUSDT',
    price: 94210.5,
    prevPrice: 94185.0,
    bestX: '0.008200',
    target: 94982.8,
    consumer: 'CryptoScanner2 · CryptoBestX · (/crypto)',
  },
  {
    topic: 'equity',
    source: 'NSE REST Fallback (PriceService tier 3)',
    symbol: 'HDFCBANK.NS',
    price: 1742.35,
    prevPrice: 1740.9,
    bestX: '0.009100',
    target: 1758.2,
    consumer: 'Scanner3 · TradeRiskController · UnifiedDash',
  },
];

export default function AlgoStackSimulation({ embedded = false }: { embedded?: boolean } = {}) {
  const [tickIdx, setTickIdx] = useState(0);
  const [seq, setSeq] = useState(1);
  const [busOutage, setBusOutage] = useState(false);
  const [liveStatus, setLiveStatus] = useState('');

  const fixture = FIXTURES[tickIdx];
  const delta = Number((fixture.price - fixture.prevPrice).toFixed(4));
  const payload = {
    seq,
    mode: busOutage ? 'ATOMIC_JSON_FALLBACK' : 'ZMQ_PUB_SUB',
    transport: busOutage ? 'levels/live_prices.json (os.replace swap)' : 'tcp://127.0.0.1:28081',
    topic: fixture.topic,
    symbol: fixture.symbol,
    price: fixture.price,
    delta_gt_1e_9: delta,
    downstream: fixture.consumer.split(' · '),
    best_x_candidate: fixture.bestX,
  };

  const onSendTick = () => {
    const next = (tickIdx + 1) % FIXTURES.length;
    const f = FIXTURES[next];
    setTickIdx(next);
    setSeq((s) => s + 1);
    setLiveStatus(
      `Simulation: Sent sample ${f.topic} tick for ${f.symbol} at ${f.price} via ${busOutage ? 'atomic JSON snapshot fallback' : 'ZeroMQ PUB topic ' + f.topic
      }.`,
    );
  };

  const onToggleOutage = () => {
    const next = !busOutage;
    setBusOutage(next);
    setLiveStatus(
      next
        ? 'Simulation: ZeroMQ bus outage simulated. Consumers switched to atomic live_prices.json fallback via os.replace().'
        : 'Simulation: ZeroMQ PUB/SUB socket restored on primary transport.',
    );
  };

  const onReset = () => {
    setTickIdx(0);
    setSeq(1);
    setBusOutage(false);
    setLiveStatus('Simulation reset to initial ZeroMQ PUB/SUB state.');
  };

  const inner = (
    <div className={`sim-shell ${busOutage ? 'sim-shell-fallback' : ''}`}>
          <div className="sim-header">
            <div>
              <div className="sim-badge-row">
                <span className="sim-badge">SIMULATION</span>
                <span className="mono-code sim-disclaimer">
                  Deterministic synthetic fixtures · No live broker or auth dependency
                </span>
              </div>
              <h2 id="sim-heading" className="sim-heading">
                Interactive AlgoStack Tick &amp; Fallback Walkthrough
              </h2>
              <p className="prose-measure">
                Step a synthetic price update from feed ingestion through topic routing and downstream scanners, then toggle a ZeroMQ bus outage to inspect the atomic JSON snapshot fallback path.
              </p>
            </div>

            <div className="sim-controls" role="group" aria-label="Simulation controls">
              <button type="button" className="btn-primary" onClick={onSendTick}>
                Send sample tick
              </button>
              <button
                type="button"
                className={`btn-secondary ${busOutage ? 'btn-amber' : ''}`}
                aria-pressed={busOutage}
                onClick={onToggleOutage}
              >
                {busOutage ? 'Restore ZMQ bus' : 'Simulate bus outage'}
              </button>
              <button type="button" className="btn-secondary" onClick={onReset}>
                Reset
              </button>
            </div>
          </div>

          <p className="sr-only" aria-live="polite" aria-atomic="true">
            {liveStatus}
          </p>

          {busOutage && (
            <div className="status-banner is-error sim-status-banner" role="alert">
              <span>
                <strong>ZMQ Bus Alert (Simulated Error State):</strong> Socket publisher unavailable — consumers fell back atomically to{' '}
                <code>levels/live_prices.json</code>.
              </span>
            </div>
          )}

          {/* Visual State Pipeline */}
          <div className="sim-flow" role="region" aria-label="Simulated message transport pipeline">
            <div className="sim-box">
              <span className="mono-label">1. INPUT SOURCE</span>
              <strong>{fixture.symbol}</strong>
              <p className="sim-sub">{fixture.source}</p>
              <span className="mono-code sim-val">
                px={fixture.price} (Δ={delta})
              </span>
            </div>

            <div className={`sim-arrow ${busOutage ? 'sim-arrow-amber' : ''}`} aria-hidden="true">
              --&gt;
            </div>

            <div className={`sim-box ${busOutage ? 'sim-box-amber' : 'sim-box-mint'}`}>
              <span className="mono-label">
                {busOutage ? '2. AMBER FALLBACK ACTIVE' : '2. ZMQ TOPIC ROUTER'}
              </span>
              <strong>
                {busOutage ? '_AtomicJsonWriter (os.replace)' : `PUB topic "${fixture.topic}"`}
              </strong>
              <p className="sim-sub">
                {busOutage
                  ? 'Consumers detect missing ZMQ frames and read live_prices.json atomically swapped from .tmp.'
                  : 'Delivered over tcp://127.0.0.1:28081 with SNDHWM=2 backpressure cap.'}
              </p>
            </div>

            <div className={`sim-arrow ${busOutage ? 'sim-arrow-amber' : ''}`} aria-hidden="true">
              --&gt;
            </div>

            <div className="sim-box">
              <span className="mono-label">3. CONSUMERS</span>
              <strong>X={fixture.bestX}</strong>
              <p className="sim-sub">{fixture.consumer}</p>
              <span className="mono-code sim-val">seq #{seq}</span>
            </div>
          </div>

          {/* Explanation Banner + Event Payload Panel */}
          <div className="sim-bottom">
            <div className={`sim-explain ${busOutage ? 'sim-explain-amber' : ''}`}>
              <span className="mono-label">
                {busOutage ? 'WHY FALLBACK TRIGGERS' : 'NORMAL ZMQ TRANSPORT'}
              </span>
              <p>
                {busOutage
                  ? 'When pyzmq is unavailable, socket binding hits port conflicts, or a scanner runs isolated from the ZMQ publisher (FORCE_JSON_IPC=1), the consumer falls back cleanly to _AtomicJsonWriter. Writing to live_prices.json.tmp under a thread lock and calling os.replace() ensures downstream processes never read partial JSON.'
                  : 'During normal sessions, Nexus-Price-Bus suppresses duplicate unchanged ticks below 1e-9 and publishes topic frames directly in memory without disk wait, keeping latency predictable while mirroring snapshots in the background.'}
              </p>
            </div>

            <div className="sim-json-wrap">
              <div className="sim-json-head">
                <div className="sim-json-title mono-code">NORMALIZED EVENT PAYLOAD (SYNTHETIC)</div>
                <button
                  type="button"
                  className="copy-btn btn-copy-inline"
                  onClick={() => copyToClipboard(JSON.stringify(payload, null, 2), 'JSON payload')}
                >
                  Copy JSON
                </button>
              </div>
              <pre className="sim-json" tabIndex={0} aria-label="Simulated JSON event payload">
                <code>{JSON.stringify(payload, null, 2)}</code>
              </pre>
            </div>
          </div>
        </div>
  );

  return (
    <section id="simulation" className="sim-section" aria-labelledby="sim-heading">
      {embedded ? inner : <div className="container">{inner}</div>}

      <style>{`
        .sim-section {
          padding-block: clamp(2.5rem, 5vw, 4rem);
        }
        .sim-shell {
          padding: clamp(1.25rem, 3vw, 2rem);
          border-radius: var(--radius-lg);
          background: var(--bg-surface);
          border: 1px solid var(--border-subtle);
          transition: border-color 200ms ease;
        }
        .sim-shell-fallback {
          border-color: var(--accent-amber-border);
        }
        .sim-header {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: flex-start;
          gap: 1.25rem;
          margin-bottom: 1.5rem;
        }
        .sim-badge-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.75rem;
          margin-bottom: 0.5rem;
        }
        .sim-badge {
          display: inline-flex;
          align-items: center;
          padding: 0.18rem 0.55rem;
          border-radius: 4px;
          background: var(--accent-mint-dim);
          border: 1px solid var(--accent-mint-border);
          color: var(--accent-mint);
          font-family: var(--font-mono);
          font-size: 0.74rem;
          font-weight: 600;
          letter-spacing: 0.08em;
        }
        .sim-disclaimer {
          color: var(--text-muted);
          font-size: 0.76rem;
        }
        .sim-heading {
          margin: 0 0 0.5rem;
          font-size: clamp(1.35rem, 2.5vw, 1.85rem);
        }
        .sim-controls {
          display: flex;
          flex-wrap: wrap;
          gap: 0.65rem;
        }
        .sim-flow {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto minmax(0, 1.2fr) auto minmax(0, 1fr);
          gap: 0.75rem;
          align-items: stretch;
          margin-bottom: 1.25rem;
        }
        .sim-box {
          display: flex;
          flex-direction: column;
          gap: 0.35rem;
          padding: 1rem;
          border-radius: var(--radius-md);
          background: var(--bg-elevated);
          border: 1px solid var(--border-subtle);
        }
        .sim-box-mint {
          border-color: var(--accent-mint-border);
        }
        .sim-box-amber {
          border-color: var(--accent-amber-border);
          background: var(--accent-amber-dim);
        }
        .sim-box-amber .mono-label {
          color: var(--accent-amber-soft);
        }
        .sim-box strong {
          font-size: 1rem;
          color: var(--text-primary);
        }
        .sim-sub {
          margin: 0;
          color: var(--text-secondary);
          font-size: 0.87rem;
        }
        .sim-val {
          margin-top: auto;
          padding-top: 0.4rem;
          color: var(--accent-mint);
          font-size: 0.8rem;
        }
        .sim-arrow {
          display: grid;
          place-items: center;
          font-family: var(--font-mono);
          font-weight: 600;
          color: var(--accent-mint);
        }
        .sim-arrow-amber {
          color: var(--accent-amber-soft);
        }
        .sim-bottom {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
          gap: 1rem;
        }
        .sim-explain {
          padding: 1rem;
          border-radius: var(--radius-md);
          background: var(--bg-ink);
          border: 1px solid var(--border-subtle);
        }
        .sim-explain-amber {
          border-color: var(--accent-amber-border);
        }
        .sim-explain-amber .mono-label {
          color: var(--accent-amber-soft);
        }
        .sim-explain p {
          margin: 0.5rem 0 0;
          color: var(--text-secondary);
          font-size: 0.92rem;
        }
        .sim-status-banner {
          margin-bottom: 1rem;
        }
        .sim-json-wrap {
          border-radius: var(--radius-md);
          background: var(--bg-code);
          border: 1px solid var(--border-subtle);
          overflow: hidden;
        }
        .sim-json-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          padding: 0.5rem 0.9rem;
          border-bottom: 1px solid var(--border-subtle);
        }
        .sim-json-title {
          color: #b8c7d6;
          font-size: 0.74rem;
        }
        .sim-json {
          margin: 0;
          padding: 0.9rem;
          overflow-x: auto;
          font-family: var(--font-mono);
          font-size: 0.8rem;
          line-height: 1.45;
          color: #eef4fa;
        }
        @media (max-width: 900px) {
          .sim-flow {
            grid-template-columns: minmax(0, 1fr);
          }
          .sim-arrow {
            display: none;
          }
          .sim-bottom {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>
    </section>
  );
}
