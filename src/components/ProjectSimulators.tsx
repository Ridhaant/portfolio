import { useState } from 'react';
import { copyToClipboard } from '../utils/clipboard';

export function NexusSimulator() {
  const [lastPrice, setLastPrice] = useState(2948.6);
  const [zmqUp, setZmqUp] = useState(true);
  const [stepNote, setStepNote] = useState('Starting state: Listening on RELIANCE.NS (last = 2948.60).');
  const [dropped, setDropped] = useState(false);

  const sendFlatTick = () => {
    setDropped(true);
    setStepNote('Dropped at 1e-9 delta filter: abs(2948.60 - 2948.60) <= 1e-9 (zero socket churn).');
  };

  const sendDeltaTick = () => {
    const next = Number((lastPrice + 2.45).toFixed(2));
    setLastPrice(next);
    setDropped(false);
    setStepNote(
      zmqUp
        ? `Published ZMQ topic "equity" -> tcp://127.0.0.1:28081 (px=${next}, HWM=2).`
        : `Flushed via _AtomicJsonWriter -> live_prices.json.tmp -> os.replace() (px=${next}).`,
    );
  };

  const reset = () => {
    setLastPrice(2948.6);
    setZmqUp(true);
    setDropped(false);
    setStepNote('Reset to starting state: Listening on RELIANCE.NS (last = 2948.60).');
  };

  return (
    <div className="psim-box">
      <div className="psim-row">
        <button type="button" className="btn-primary psim-btn" onClick={sendDeltaTick}>
          Send Δ +2.45 Tick
        </button>
        <button type="button" className="btn-secondary psim-btn" onClick={sendFlatTick}>
          Send Flat Tick (Δ=0)
        </button>
        <button
          type="button"
          className={`btn-secondary psim-btn ${!zmqUp ? 'btn-amber' : ''}`}
          onClick={() => setZmqUp((z) => !z)}
        >
          {zmqUp ? 'Simulate Socket Down' : 'Restore ZMQ Socket'}
        </button>
        <button type="button" className="btn-ghost" onClick={reset}>
          Replay / Reset
        </button>
      </div>
      <div className={`status-banner ${dropped ? 'is-warning' : zmqUp ? 'is-success' : 'is-error'}`}>
        <span className="mono-code">{stepNote}</span>
      </div>
    </div>
  );
}

export function VectorSweepSimulator() {
  const candidates = [
    { x: '0.008000', entry: 2925.4, t1: 2948.8, sl: 2902.0, result: 'STOPPED (-0.8%)' },
    { x: '0.009100', entry: 2928.6, t1: 2955.2, sl: 2902.0, result: 'T1_HIT (+0.91%)' },
    { x: '0.010200', entry: 2931.8, t1: 2961.7, sl: 2901.9, result: 'RETREAT_EXIT (+1.42%)' },
    { x: '0.011500', entry: 2935.6, t1: 2969.4, sl: 2901.8, result: 'NO_TRIGGER' },
  ];
  const [tickPx, setTickPx] = useState(2924.0);
  const [evaluated, setEvaluated] = useState(false);

  const runSweep = () => {
    setTickPx(2963.1);
    setEvaluated(true);
  };

  const reset = () => {
    setTickPx(2924.0);
    setEvaluated(false);
  };

  return (
    <div className="psim-box">
      <div className="psim-row">
        <button type="button" className="btn-primary psim-btn" onClick={runSweep}>
          Broadcast Vectorized Tick (2963.10)
        </button>
        <button type="button" className="btn-ghost" onClick={reset}>
          Replay / Reset
        </button>
        <span className="mono-code psim-chip">Ref Price: {tickPx.toFixed(2)}</span>
      </div>

      <div className="psim-grid-4">
        {candidates.map((c) => {
          const hit = evaluated && tickPx >= c.entry;
          return (
            <div key={c.x} className={`psim-cell ${hit ? 'is-hit' : ''}`}>
              <div className="mono-code cell-x">X = {c.x}</div>
              <div className="mono-code cell-lvl">buy≥{c.entry}</div>
              <div className="mono-code cell-out">{evaluated ? c.result : 'IDLE (mask=0)'}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const HEADLINE_FIXTURES = [
  {
    id: 'rbi',
    title: 'RBI cuts repo rate 25 bps; Bank Nifty surges on liquidity boost',
    urlHash: 'a3f90c12',
    vader: 0.28,
    lexBoost: 0.25,
    sector: 'Banking · Indices',
    verdict: 'BULLISH',
  },
  {
    id: 'sebi',
    title: 'SEBI probe sparks sharp metal selloff across mid-cap counters',
    urlHash: '7b4d2e89',
    vader: -0.32,
    lexBoost: -0.3,
    sector: 'Metals',
    verdict: 'BEARISH',
  },
];

export function SentiTradeSimulator() {
  const [seenHashes, setSeenHashes] = useState<string[]>([]);
  const [lastResult, setLastResult] = useState(
    'Ready: Select an NSE headline to trace SHA-256 dedup -> VADER + lexicon -> ZMQ PUSH.',
  );
  const [statusKind, setStatusKind] = useState<'success' | 'warning'>('success');

  const ingest = (item: (typeof HEADLINE_FIXTURES)[number]) => {
    if (seenHashes.includes(item.urlHash)) {
      setStatusKind('warning');
      setLastResult(
        `DEDUP DROPPED: URL hash ${item.urlHash} already in 10K FIFO cache (0 wasted NLP cycles).`,
      );
      return;
    }
    const total = Math.max(-1, Math.min(1, Number((item.vader + item.lexBoost).toFixed(2))));
    setSeenHashes((prev) => [...prev, item.urlHash]);
    setStatusKind('success');
    setLastResult(
      `PUSHED tcp://:28090 -> [${item.verdict} ${total >= 0 ? '+' : ''}${total}] Sector: ${item.sector} (hash ${item.urlHash}).`,
    );
  };

  const reset = () => {
    setSeenHashes([]);
    setStatusKind('success');
    setLastResult('FIFO dedupe cache cleared. Select any headline again.');
  };

  return (
    <div className="psim-box">
      <div className="psim-row">
        {HEADLINE_FIXTURES.map((h) => (
          <button key={h.id} type="button" className="btn-secondary psim-btn" onClick={() => ingest(h)}>
            Ingest {h.id.toUpperCase()} Headline
          </button>
        ))}
        <button type="button" className="btn-ghost" onClick={reset}>
          Clear Cache / Replay
        </button>
      </div>
      <div className={`status-banner ${statusKind === 'success' ? 'is-success' : 'is-warning'}`}>
        <span className="mono-code">{lastResult}</span>
      </div>
    </div>
  );
}

export function SentinelVaultSimulator() {
  const [tampered, setTampered] = useState(false);

  const ledger = [
    { idx: 1, action: 'LOGIN_TOTP_OK', prev: '00000000', hash: '8f1c9a2d' },
    {
      idx: 2,
      action: tampered ? 'ROLE_SET=admin [MODIFIED]' : 'ROLE_SET=analyst',
      prev: '8f1c9a2d',
      hash: tampered ? 'MISMATCH!' : '3e4b7c10',
    },
    {
      idx: 3,
      action: 'AES_GCM_DECRYPT',
      prev: tampered ? '3e4b7c10 (BROKEN LINK)' : '3e4b7c10',
      hash: '9d02fa44',
    },
  ];

  return (
    <div className="psim-box">
      <div className="psim-row">
        <button
          type="button"
          className={`btn-secondary psim-btn ${tampered ? 'btn-danger' : ''}`}
          onClick={() => setTampered((t) => !t)}
        >
          {tampered ? 'Restore Clean Block #2' : 'Mutate 1 Byte in Block #2'}
        </button>
        <button type="button" className="btn-ghost" onClick={() => setTampered(false)}>
          Replay / Reset
        </button>
      </div>
      <div className={`status-banner ${tampered ? 'is-error' : 'is-success'}`}>
        <span className="mono-code">
          {tampered
            ? 'verify_chain() FAILED at Block #2: prev_hash pointer broken — tampering exposed.'
            : 'verify_chain() PASSED: All 3 SHA-256 audit links intact across tenant boundary.'}
        </span>
      </div>
      <div className="psim-chain-row">
        {ledger.map((b) => (
          <div key={b.idx} className={`psim-cell ${tampered && b.idx >= 2 ? 'is-broken' : 'is-hit'}`}>
            <div className="mono-code">#{b.idx} {b.action}</div>
            <div className="mono-code cell-lvl">prev: {b.prev}</div>
            <div className="mono-code cell-out">sha: {b.hash}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function GemVaultMaskSimulator({ basePath }: { basePath: string }) {
  const cleanBase = basePath.replace(/\/$/, '');
  const [unlocked, setUnlocked] = useState(false);

  return (
    <div className="psim-box">
      <div className="psim-row">
        <button type="button" className="btn-primary psim-btn" onClick={() => setUnlocked((u) => !u)}>
          {unlocked ? 'Re-Lock Showroom Cost Mask' : 'Enter Staff PIN (2014)'}
        </button>
        <button type="button" className="copy-btn" onClick={() => copyToClipboard('2014', 'demo PIN 2014')}>
          Copy PIN 2014
        </button>
        <button type="button" className="btn-ghost" onClick={() => setUnlocked(false)}>
          Reset
        </button>
      </div>
      <img
        src={`${cleanBase}/images/${unlocked ? 'gemvault-revealed.webp' : 'gemvault-masked.webp'}`}
        alt={
          unlocked
            ? 'Gem-Vault unlocked state showing wholesale cost basis after entering PIN 2014'
            : 'Gem-Vault masked showroom state hiding wholesale purchase prices'
        }
        width={960}
        height={540}
        loading="lazy"
        className="psim-preview-img"
      />
    </div>
  );
}
