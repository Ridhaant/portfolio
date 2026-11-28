import { useEffect, useMemo, useState } from 'react';
import { Gemstone3D, type GemstoneTheme } from '../../lib/reused/Gemstone3D';
import {
  INITIAL_GEM_PACKETS,
  calculatePacketValuation,
  formatInrWhole,
  roundWeightCarats,
  type SeededGemPacket,
} from '../../lib/reused/gemVaultCalc';

interface GemVaultLivePanelProps {
  repoUrl: string;
  demoUrl?: string;
}

const CUT_BADGES: { id: GemstoneTheme; label: string }[] = [
  { id: 'emerald', label: 'Emerald' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'ruby', label: 'Ruby' },
  { id: 'sapphire', label: 'Sapphire' },
];

export default function GemVaultLivePanel({ repoUrl, demoUrl }: GemVaultLivePanelProps) {
  const [packets, setPackets] = useState<SeededGemPacket[]>(() =>
    INITIAL_GEM_PACKETS.map((p) => ({ ...p })),
  );
  const [selectedId, setSelectedId] = useState<string>(INITIAL_GEM_PACKETS[0].id);
  const [pinRevealed, setPinRevealed] = useState(false);
  const [dragInteracted, setDragInteracted] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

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

  const activePacket = useMemo(
    () => packets.find((p) => p.id === selectedId) || packets[0],
    [packets, selectedId],
  );
  const valuation = useMemo(() => calculatePacketValuation(activePacket), [activePacket]);

  const updateActivePacket = (patch: Partial<SeededGemPacket>) => {
    setPackets((prev) =>
      prev.map((p) => (p.id === activePacket.id ? { ...p, ...patch } : p)),
    );
  };

  const handleSelectTheme = (theme: GemstoneTheme) => {
    const matching = packets.find((p) => p.theme === theme);
    if (matching) setSelectedId(matching.id);
  };

  const handleReset = () => {
    setPackets(INITIAL_GEM_PACKETS.map((p) => ({ ...p })));
    setSelectedId(INITIAL_GEM_PACKETS[0].id);
    setPinRevealed(false);
    setDragInteracted(false);
  };

  return (
    <div className="app-surface-gemvault" data-live-app="gem-vault">
      <div className="gv-topbar">
        <div>
          <div className="gv-badge-row">
            <span className="gv-badge">JEWELRY STUDIO // Gemstone3D + Packet Ledger</span>
            <span className="gv-cert mono-code">HSN {activePacket.hsn_code} · {activePacket.cert_lab}</span>
          </div>
          <p className="gv-cue">
            Drag the 3D stone facet canvas to inspect reflections and adjust packet weight or pieces to recalculate lot valuation.
          </p>
        </div>

        <div className="gv-links">
          <a href={repoUrl} target="_blank" rel="noopener noreferrer" className="gv-link-ghost">
            GitHub ↗
          </a>
          {demoUrl && (
            <a href={demoUrl} target="_blank" rel="noopener noreferrer" className="gv-link-gold">
              Full App ↗
            </a>
          )}
        </div>
      </div>

      <div className="gv-studio-grid">
        {/* Left: Real Gemstone3D Component */}
        <div className="gv-stage-card">
          <div className="gv-theme-tabs" role="group" aria-label="Switch 3D gemstone facet shader">
            {CUT_BADGES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`gv-cut-btn ${activePacket.theme === c.id ? 'is-active' : ''}`}
                onClick={() => handleSelectTheme(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div
            className="gv-3d-canvas-slot"
            role="region"
            data-gem-theme={activePacket.theme}
            data-gem-interacted={dragInteracted ? 'true' : 'false'}
            onPointerDown={() => setDragInteracted(true)}
            aria-label={`Interactive 3D ${activePacket.particulars} viewer — drag to rotate`}
          >
            <Gemstone3D
              size={188}
              theme={activePacket.theme}
              interactive={true}
              autoRotateSpeed={reducedMotion ? 0 : 0.011}
              showSparkles={!reducedMotion}
            />
          </div>

          <div className="gv-drag-caption mono-code">
            {dragInteracted
              ? `Inspecting ${activePacket.packet_number} (${activePacket.mm_size})`
              : 'Drag gemstone directly to rotate facet mesh'}
          </div>
        </div>

        {/* Right: Seeded Packet Valuation & Quantity Controls */}
        <div className="gv-ledger-card">
          <div className="gv-packet-tabs" role="tablist" aria-label="Vault gemstone packets">
            {packets.map((pkt) => (
              <button
                key={pkt.id}
                type="button"
                role="tab"
                aria-selected={pkt.id === activePacket.id}
                onClick={() => setSelectedId(pkt.id)}
                className={`gv-pkt-btn mono-code ${pkt.id === activePacket.id ? 'is-active' : ''}`}
              >
                {pkt.packet_number}
              </button>
            ))}
          </div>

          <div className="gv-pkt-title-row">
            <div>
              <strong className="gv-pkt-title">{activePacket.particulars}</strong>
              <div className="gv-pkt-sub mono-code">
                {activePacket.shape} · {activePacket.origin} · {activePacket.box_name}
              </div>
            </div>
            <button
              type="button"
              id="gv-pin-toggle"
              className="gv-pin-btn mono-code"
              onClick={() => setPinRevealed((v) => !v)}
            >
              {pinRevealed ? 'Lock Wholesale PIN' : 'Unlock PIN 2014'}
            </button>
          </div>

          <div className="gv-controls-row">
            <label className="gv-control">
              <span>Packet Weight (cts)</span>
              <div className="gv-stepper">
                <button
                  type="button"
                  aria-label="Decrease weight"
                  className="gv-step-btn"
                  onClick={() =>
                    updateActivePacket({ weight: roundWeightCarats(activePacket.weight - 0.5) })
                  }
                >
                  −0.5
                </button>
                <input
                  id="gv-weight-input"
                  type="number"
                  step="0.05"
                  min="0.05"
                  max="250"
                  className="gv-num-input mono-code"
                  value={activePacket.weight}
                  onChange={(e) =>
                    updateActivePacket({ weight: roundWeightCarats(parseFloat(e.target.value) || 0.25) })
                  }
                />
                <button
                  type="button"
                  id="gv-weight-plus"
                  aria-label="Increase weight"
                  className="gv-step-btn"
                  onClick={() =>
                    updateActivePacket({ weight: roundWeightCarats(activePacket.weight + 0.5) })
                  }
                >
                  +0.5
                </button>
              </div>
            </label>

            <label className="gv-control">
              <span>Pieces (pcs)</span>
              <div className="gv-stepper">
                <button
                  type="button"
                  aria-label="Decrease pieces"
                  className="gv-step-btn"
                  onClick={() =>
                    updateActivePacket({ pieces: Math.max(1, activePacket.pieces - 1) })
                  }
                >
                  −1
                </button>
                <input
                  id="gv-pieces-input"
                  type="number"
                  min="1"
                  max="500"
                  className="gv-num-input mono-code"
                  value={activePacket.pieces}
                  onChange={(e) =>
                    updateActivePacket({ pieces: Math.max(1, parseInt(e.target.value, 10) || 1) })
                  }
                />
                <button
                  type="button"
                  aria-label="Increase pieces"
                  className="gv-step-btn"
                  onClick={() => updateActivePacket({ pieces: activePacket.pieces + 1 })}
                >
                  +1
                </button>
              </div>
            </label>
          </div>

          <dl className="gv-metrics-grid" data-gv-total={valuation.saleTotal}>
            <div className="gv-metric-cell">
              <dt className="mono-code">SHOWROOM ASK TOTAL</dt>
              <dd className="mono-code gv-val-gold">{formatInrWhole(valuation.saleTotal)}</dd>
            </div>
            <div className="gv-metric-cell">
              <dt className="mono-code">ASK RATE / CT</dt>
              <dd className="mono-code">{formatInrWhole(activePacket.sale_rate_per_unit)}</dd>
            </div>
            <div className="gv-metric-cell">
              <dt className="mono-code">AVG STONE WT</dt>
              <dd className="mono-code">{valuation.perPieceAvgWeight.toFixed(2)} cts/pc</dd>
            </div>
            <div className="gv-metric-cell">
              <dt className="mono-code">COST BASIS &amp; MARGIN</dt>
              <dd className="mono-code gv-mask-cell">
                {pinRevealed
                  ? `${formatInrWhole(valuation.costTotal)} (${valuation.marginPct}%)`
                  : 'MASKED BY PIN 2014'}
              </dd>
            </div>
          </dl>

          <div className="gv-foot-row">
            <button type="button" id="gv-reset-btn" className="gv-reset-btn mono-code" onClick={handleReset}>
              Reset Vault State
            </button>
          </div>
        </div>
      </div>

      <style>{`
        .app-surface-gemvault {
          background: #111318;
          color: #f4f1ea;
          border: 1px solid rgba(212, 179, 110, 0.36);
          border-radius: 12px;
          padding: 1rem;
          display: flex;
          flex-direction: column;
          gap: 0.9rem;
        }
        .gv-topbar {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: flex-start;
          gap: 0.75rem;
          padding-bottom: 0.75rem;
          border-bottom: 1px solid rgba(212, 179, 110, 0.22);
        }
        .gv-badge-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.5rem;
        }
        .gv-badge {
          font-family: var(--font-mono);
          font-size: 0.7rem;
          font-weight: 700;
          color: #e8cd8b;
          background: rgba(212, 179, 110, 0.14);
          border: 1px solid rgba(212, 179, 110, 0.42);
          padding: 0.22rem 0.58rem;
          border-radius: 999px;
        }
        .gv-cert {
          font-size: 0.72rem;
          color: #cbd5e1;
        }
        .gv-cue {
          margin: 0.35rem 0 0;
          font-size: 0.82rem;
          color: #cbd5e1;
        }
        .gv-links {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
        }
        .gv-link-ghost,
        .gv-link-gold {
          display: inline-flex;
          align-items: center;
          min-height: 34px;
          padding: 0.28rem 0.72rem;
          border-radius: 7px;
          font-family: var(--font-mono);
          font-size: 0.75rem;
          font-weight: 600;
          text-decoration: none;
        }
        .gv-link-ghost {
          border: 1px solid rgba(226, 232, 240, 0.28);
          color: #f8fafc;
          background: #1a1e26;
        }
        .gv-link-gold {
          border: 1px solid #d4b36e;
          background: #e5c37d;
          color: #16130b;
        }
        .gv-studio-grid {
          display: grid;
          grid-template-columns: 235px minmax(0, 1fr);
          gap: 0.9rem;
          align-items: stretch;
        }
        .gv-stage-card {
          background: radial-gradient(circle at 50% 42%, #1d222b 0%, #0d0f13 85%);
          border: 1px solid rgba(212, 179, 110, 0.25);
          border-radius: 10px;
          padding: 0.7rem;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: space-between;
          gap: 0.45rem;
        }
        .gv-theme-tabs {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          gap: 0.3rem;
        }
        .gv-cut-btn {
          min-height: 28px;
          padding: 0.16rem 0.5rem;
          border-radius: 5px;
          border: 1px solid rgba(255, 255, 255, 0.16);
          background: #181c23;
          color: #e2e8f0;
          font-family: var(--font-mono);
          font-size: 0.69rem;
          cursor: pointer;
        }
        .gv-cut-btn.is-active {
          border-color: #e5c37d;
          background: rgba(229, 195, 125, 0.18);
          color: #f3dba4;
          font-weight: 700;
        }
        .gv-3d-canvas-slot {
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 188px;
        }
        .gv-drag-caption {
          font-size: 0.68rem;
          color: #cbd5e1;
          text-align: center;
        }
        .gv-ledger-card {
          background: #171a21;
          border: 1px solid rgba(148, 163, 184, 0.22);
          border-radius: 10px;
          padding: 0.8rem;
          display: flex;
          flex-direction: column;
          gap: 0.7rem;
        }
        .gv-packet-tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 0.38rem;
        }
        .gv-pkt-btn {
          min-height: 32px;
          padding: 0.2rem 0.62rem;
          border-radius: 6px;
          border: 1px solid #303744;
          background: #111318;
          color: #d5dce6;
          font-size: 0.73rem;
          cursor: pointer;
        }
        .gv-pkt-btn.is-active {
          border-color: #d4b36e;
          background: rgba(212, 179, 110, 0.14);
          color: #f3dba4;
          font-weight: 700;
        }
        .gv-pkt-title-row {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 0.5rem;
        }
        .gv-pkt-title {
          font-size: 0.98rem;
          color: #f8fafc;
        }
        .gv-pkt-sub {
          font-size: 0.72rem;
          color: #aeb8c6;
          margin-top: 0.12rem;
        }
        .gv-pin-btn {
          min-height: 34px;
          padding: 0.26rem 0.7rem;
          border-radius: 6px;
          border: 1px solid rgba(212, 179, 110, 0.45);
          background: #232018;
          color: #f3dba4;
          font-size: 0.73rem;
          cursor: pointer;
        }
        .gv-controls-row {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0.6rem;
        }
        .gv-control {
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
          font-size: 0.74rem;
          color: #cbd5e1;
        }
        .gv-stepper {
          display: flex;
          gap: 0.3rem;
          align-items: center;
        }
        .gv-step-btn {
          min-height: 34px;
          padding: 0.2rem 0.55rem;
          border-radius: 6px;
          border: 1px solid #3b4252;
          background: #111318;
          color: #f4f1ea;
          font-family: var(--font-mono);
          font-size: 0.74rem;
          cursor: pointer;
        }
        .gv-num-input {
          width: 100%;
          min-height: 34px;
          padding: 0.25rem 0.5rem;
          border-radius: 6px;
          border: 1px solid #3b4252;
          background: #0c0e12;
          color: #f8fafc;
          font-size: 0.82rem;
          text-align: center;
        }
        .gv-metrics-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0.5rem;
          margin: 0;
        }
        .gv-metric-cell {
          background: #111318;
          border: 1px solid #282e39;
          border-radius: 7px;
          padding: 0.5rem 0.65rem;
        }
        .gv-metric-cell dt {
          font-size: 0.66rem;
          color: #9aa5b5;
          margin-bottom: 0.15rem;
        }
        .gv-metric-cell dd {
          margin: 0;
          font-size: 0.84rem;
          font-weight: 700;
          color: #f8fafc;
        }
        .gv-val-gold {
          color: #f3dba4 !important;
        }
        .gv-mask-cell {
          color: #a7f3d0 !important;
        }
        .gv-foot-row {
          display: flex;
          justify-content: flex-end;
        }
        .gv-reset-btn {
          min-height: 34px;
          padding: 0.25rem 0.7rem;
          border-radius: 6px;
          border: 1px solid #3b4252;
          background: #111318;
          color: #cbd5e1;
          font-size: 0.73rem;
          cursor: pointer;
        }
        @media (max-width: 720px) {
          .gv-studio-grid,
          .gv-controls-row,
          .gv-metrics-grid {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>
    </div>
  );
}
