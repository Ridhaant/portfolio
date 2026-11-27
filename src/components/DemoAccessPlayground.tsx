import { useState, type SyntheticEvent } from 'react';
import { copyToClipboard, emitToast } from '../utils/clipboard';

interface DemoGate {
  id: 'gem-vault' | 'electronics-crm' | 'sentinelvault';
  label: string;
  repoSlug: string;
  principal: string;
  secretLabel: string;
  expectedSecret: string;
  scopeNote: string;
  unlockedPayload: { label: string; value: string }[];
}

const DEMO_GATES: DemoGate[] = [
  {
    id: 'gem-vault',
    label: 'Gem-Vault Cost PIN',
    repoSlug: 'gem-vault',
    principal: 'admin@shreejigems.com',
    secretLabel: 'Staff Cost-Basis Reveal PIN',
    expectedSecret: '2014',
    scopeNote: 'Masks wholesale packet unit cost during showroom sales; unlocks margin basis locally.',
    unlockedPayload: [
      { label: 'Emerald Lot #PKT-042 Basis', value: 'Revealed: Rs 48,500 / ct' },
      { label: 'Vault Isolation Boundary', value: '100% SQLite local air-gapped' },
      { label: 'Audit Action', value: 'Showroom cost mask lifted by PIN' },
    ],
  },
  {
    id: 'electronics-crm',
    label: 'Electronics CRM Demo',
    repoSlug: 'electronics-crm',
    principal: 'owner@soneja.com',
    secretLabel: 'Owner Session Passcode',
    expectedSecret: 'Soneja@123',
    scopeNote: 'Verified static SPA credentials documented in the Electronics-Crm- repository.',
    unlockedPayload: [
      { label: 'Role Boundary', value: 'Owner (GST & P&L Authorized)' },
      { label: '18% GST ITC Credit', value: 'Carried Forward + Reconciliation' },
      { label: 'Settlement Status', value: 'Multi-tranche ledger unlocked' },
    ],
  },
  {
    id: 'sentinelvault',
    label: 'SentinelVault TOTP',
    repoSlug: 'sentinelvault',
    principal: 'analyst@tenant-alpha',
    secretLabel: 'Sample RFC 6238 Verification Token',
    expectedSecret: '482910',
    scopeNote: 'Illustrative sandbox verifying tenant org_id isolation + SHA-256 hash-linked audit output.',
    unlockedPayload: [
      { label: 'Tenant Isolation (org_id)', value: 'tenant-alpha (strict boundary)' },
      { label: 'Audit Chain Record', value: 'sha256:8f9d...c41b -> VERIFIED' },
      { label: 'CSRF / Cipher', value: 'compare_digest + AES-256-GCM' },
    ],
  },
];

export default function DemoAccessPlayground() {
  const [gateId, setGateId] = useState<DemoGate['id']>('gem-vault');
  const [secretInput, setSecretInput] = useState('2014');
  const [showSecret, setShowSecret] = useState(false);
  const [status, setStatus] = useState<'idle' | 'error' | 'success'>('idle');
  const [confirmLockOpen, setConfirmLockOpen] = useState(false);

  const activeGate = DEMO_GATES.find((g) => g.id === gateId) || DEMO_GATES[0];

  const selectGate = (gate: DemoGate) => {
    setGateId(gate.id);
    setSecretInput(gate.expectedSecret);
    setShowSecret(false);
    setStatus('idle');
    setConfirmLockOpen(false);
  };

  const handleVerify = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (secretInput.trim() === activeGate.expectedSecret) {
      setStatus('success');
      emitToast(`${activeGate.label} verified locally.`, 'success');
    } else {
      setStatus('error');
      emitToast(`Verification rejected — check demo key for ${activeGate.label}.`, 'error');
    }
  };

  const confirmRelock = () => {
    setStatus('idle');
    setShowSecret(false);
    setConfirmLockOpen(false);
    emitToast('Demo access gate re-locked and cost fields masked.', 'warning');
  };

  return (
    <section
      id="security-lab"
      className="vault-sandbox-section"
      aria-labelledby="vault-sandbox-heading"
    >
      <div className="container">
        <div className="vault-card surface-card grid-12">
          <div className="vault-copy">
            <span className="mono-label">04 // INTERACTIVE ACCESS BOUNDARY LAB</span>
            <h2 id="vault-sandbox-heading" className="vault-heading">
              Password Toggle, Credential Copy &amp; Validation States
            </h2>
            <p className="prose-measure">
              Inspect verified demo credentials used across <strong>Gem-Vault</strong>, <strong>Electronics CRM</strong>, and <strong>SentinelVault</strong>. Toggle secret visibility cleanly, copy credentials in one click, or test both invalid-key rejection (Error) and local unlock (Success) flows.
            </p>

            <div className="vault-gate-tabs" role="tablist" aria-label="Choose demo vault system">
              {DEMO_GATES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  role="tab"
                  aria-selected={gateId === g.id}
                  className={`mg-tab ${gateId === g.id ? 'mg-tab-active' : ''}`}
                  onClick={() => selectGate(g)}
                >
                  {g.label}
                </button>
              ))}
            </div>

            <div className="vault-cred-summary">
              <div className="vault-cred-row">
                <span className="mono-code muted">Identity:</span>
                <code>{activeGate.principal}</code>
                <button
                  type="button"
                  className="copy-btn btn-copy-inline"
                  onClick={() => copyToClipboard(activeGate.principal, 'demo identity')}
                >
                  Copy ID
                </button>
              </div>
              <div className="vault-cred-row">
                <span className="mono-code muted">Demo Key:</span>
                <code>{showSecret ? activeGate.expectedSecret : '••••••••'}</code>
                <button
                  type="button"
                  className="copy-btn btn-copy-inline"
                  onClick={() => copyToClipboard(activeGate.expectedSecret, 'demo key')}
                >
                  Copy Key
                </button>
              </div>
            </div>
          </div>

          <div className="vault-panel">
            <form onSubmit={handleVerify} noValidate className="vault-form">
              <div className="vault-field">
                <label htmlFor="vault-secret-input" className="mono-code vault-label">
                  {activeGate.secretLabel}
                </label>
                <div className="vault-input-group">
                  <input
                    id="vault-secret-input"
                    type={showSecret ? 'text' : 'password'}
                    value={secretInput}
                    onChange={(e) => {
                      setSecretInput(e.target.value);
                      if (status !== 'idle') setStatus('idle');
                    }}
                    className="vault-input mono-code"
                    aria-invalid={status === 'error'}
                    autoComplete="off"
                  />
                  <button
                    type="button"
                    id="password-visibility-toggle"
                    className="btn-ghost vault-eye-btn"
                    aria-pressed={showSecret}
                    aria-label={showSecret ? 'Hide passcode' : 'Show passcode'}
                    onClick={() => setShowSecret((prev) => !prev)}
                  >
                    {showSecret ? 'Hide' : 'Show'}
                  </button>
                </div>
                <p className="vault-hint">{activeGate.scopeNote}</p>
              </div>

              <div className="vault-submit-row">
                <button type="submit" className="btn-primary">
                  Verify credential
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setSecretInput('WRONG_000');
                    setStatus('error');
                    emitToast('Simulated invalid credential error state.', 'error');
                  }}
                >
                  Test wrong key
                </button>
                {status === 'success' && (
                  <button
                    type="button"
                    className="btn-amber"
                    onClick={() => setConfirmLockOpen(true)}
                  >
                    Re-lock gate
                  </button>
                )}
              </div>
            </form>

            {status === 'error' && (
              <div className="status-banner is-error vault-alert" role="alert">
                <div>
                  <strong>Error: Verification rejected.</strong> Expected demo token{' '}
                  <code>{activeGate.expectedSecret}</code> for {activeGate.principal}.
                </div>
                <button
                  type="button"
                  className="btn-danger"
                  onClick={() => {
                    setSecretInput(activeGate.expectedSecret);
                    setStatus('idle');
                  }}
                >
                  Restore demo key
                </button>
              </div>
            )}

            {status === 'success' && (
              <div className="status-banner is-success vault-alert" role="status">
                <div style={{ width: '100%' }}>
                  <strong>Success: Access gate verified locally.</strong>
                  <dl className="vault-unlocked-grid">
                    {activeGate.unlockedPayload.map((item) => (
                      <div key={item.label}>
                        <dt>{item.label}</dt>
                        <dd className="mono-code">{item.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            )}

            {confirmLockOpen && (
              <div className="status-banner is-warning vault-confirm-inline" role="dialog" aria-label="Confirm re-lock">
                <span>Confirm re-locking session and masking sensitive demo figures?</span>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button type="button" className="btn-ghost" onClick={() => setConfirmLockOpen(false)}>
                    Cancel
                  </button>
                  <button type="button" className="btn-amber" onClick={confirmRelock}>
                    Confirm Lock
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <style>{`
        .vault-sandbox-section {
          padding-block: 4rem;
        }
        .vault-card {
          padding: clamp(1.4rem, 3.2vw, 2.35rem);
          align-items: start;
        }
        .vault-copy {
          grid-column: span 6;
        }
        .vault-panel {
          grid-column: span 6;
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }
        .vault-heading {
          margin: 0.45rem 0 0.7rem;
          font-size: clamp(1.45rem, 2.5vw, 1.95rem);
        }
        .vault-gate-tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
          margin: 1.15rem 0;
        }
        .vault-cred-summary {
          display: flex;
          flex-direction: column;
          gap: 0.55rem;
          padding: 0.9rem 1rem;
          border-radius: var(--radius-sm);
          background: var(--bg-elevated);
          border: 1px solid var(--border-subtle);
        }
        .vault-cred-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.6rem;
        }
        .vault-cred-row .muted {
          color: var(--text-muted);
          font-size: 0.78rem;
          min-width: 72px;
        }
        .vault-form {
          display: flex;
          flex-direction: column;
          gap: 1rem;
          padding: 1.25rem;
          border-radius: var(--radius-md);
          background: var(--bg-elevated);
          border: 1px solid var(--border-subtle);
        }
        .vault-label {
          display: block;
          margin-bottom: 0.45rem;
          color: var(--text-secondary);
          font-size: 0.8rem;
        }
        .vault-input-group {
          display: flex;
          gap: 0.5rem;
          align-items: stretch;
        }
        .vault-input {
          flex: 1;
          min-height: 44px;
          padding: 0.55rem 0.85rem;
          border-radius: var(--radius-sm);
          border: 1px solid var(--border-strong);
          background: var(--bg-surface);
          color: var(--text-primary);
          font-size: 0.94rem;
        }
        .vault-eye-btn {
          min-width: 72px;
          min-height: 44px;
        }
        .vault-hint {
          margin: 0.5rem 0 0;
          color: var(--text-muted);
          font-size: 0.82rem;
        }
        .vault-submit-row {
          display: flex;
          flex-wrap: wrap;
          gap: 0.6rem;
        }
        .vault-unlocked-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
          gap: 0.75rem;
          margin: 0.65rem 0 0;
        }
        .vault-unlocked-grid dt {
          font-size: 0.74rem;
          color: var(--text-secondary);
        }
        .vault-unlocked-grid dd {
          margin: 0.2rem 0 0;
          font-size: 0.82rem;
          color: var(--text-primary);
        }
        @media (max-width: 900px) {
          .vault-copy,
          .vault-panel {
            grid-column: span 12;
          }
        }
      `}</style>
    </section>
  );
}
