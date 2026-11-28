import { useMemo, useRef, useState, type SyntheticEvent } from 'react';
import { createIsolatedDemoStorage } from '../../lib/reused/demoStorage';
import {
  createSeededInvoices,
  formatINR,
  formatShortDate,
  serializeOrder,
  type RawCrmOrder,
} from '../../lib/reused/electronicsCrmLedger';

interface ElectronicsCrmLivePanelProps {
  repoUrl: string;
  demoUrl?: string;
}

const STORAGE_KEY = 'crm.invoices.v1';

export default function ElectronicsCrmLivePanel({ repoUrl, demoUrl }: ElectronicsCrmLivePanelProps) {
  const storageRef = useRef(createIsolatedDemoStorage('crm'));
  const [rawOrders, setRawOrders] = useState<RawCrmOrder[]>(() => {
    try {
      const saved = storageRef.current.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Fallback to seeded invoices
    }
    return createSeededInvoices();
  });

  const [selectedId, setSelectedId] = useState<string>(rawOrders[0]?.id ?? 'so-portfolio-1');
  const [payAmount, setPayAmount] = useState('6300');
  const [payMethod, setPayMethod] = useState<'RTGS' | 'UPI' | 'NEFT' | 'Cheque'>('RTGS');
  const [payNote, setPayNote] = useState('Dealer partial clearance');
  const [lastTransition, setLastTransition] = useState<{
    beforeBalance: number;
    beforeState: string;
    afterBalance: number;
    afterState: string;
    added: number;
  } | null>(null);

  const derivedOrders = useMemo(
    () => rawOrders.map((o) => serializeOrder(o)),
    [rawOrders],
  );
  const activeInvoice = useMemo(
    () => derivedOrders.find((o) => o.id === selectedId) || derivedOrders[0],
    [derivedOrders, selectedId],
  );

  const persistOrders = (next: RawCrmOrder[]) => {
    setRawOrders(next);
    storageRef.current.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const handleRecordPayment = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!activeInvoice) return;
    const rawNum = Math.round((parseFloat(payAmount) || 0) * 100) / 100;
    if (rawNum <= 0 || activeInvoice.balance <= 0) return;
    const appliedAmount = Math.min(rawNum, activeInvoice.balance);

    const nextOrders = rawOrders.map((o) => {
      if (o.id !== activeInvoice.id) return o;
      return {
        ...o,
        payments: [
          ...o.payments,
          {
            id: `pmt-${Date.now()}`,
            amount: appliedAmount,
            date: new Date().toISOString(),
            method: payMethod,
            note: payNote.trim() || `Paid via ${payMethod}`,
          },
        ],
      };
    });

    const updatedRaw = nextOrders.find((o) => o.id === activeInvoice.id)!;
    const updatedDerived = serializeOrder(updatedRaw);

    setLastTransition({
      beforeBalance: activeInvoice.balance,
      beforeState: activeInvoice.display_state,
      afterBalance: updatedDerived.balance,
      afterState: updatedDerived.display_state,
      added: appliedAmount,
    });
    persistOrders(nextOrders);
    setPayAmount(updatedDerived.balance > 0 ? String(updatedDerived.balance) : '0');
  };

  const handleReset = () => {
    storageRef.current.clearNamespace();
    const fresh = createSeededInvoices();
    setRawOrders(fresh);
    setSelectedId(fresh[0].id);
    setPayAmount('6300');
    setPayMethod('RTGS');
    setLastTransition(null);
  };

  const badgeLabel = (st: 'paid' | 'partial' | 'overdue') => {
    if (st === 'paid') return 'PAID · CLEARED';
    if (st === 'overdue') return 'OVERDUE · DUE PASSED';
    return 'PARTIAL · OPEN';
  };

  return (
    <div className="app-surface-crm" data-live-app="electronics-crm">
      <div className="crm-topbar">
        <div>
          <div className="crm-badge-row">
            <span className="crm-pill-tag">INVOICE LEDGER // serialize_order()</span>
            <span className={`crm-state-badge is-${activeInvoice.display_state}`}>
              {badgeLabel(activeInvoice.display_state)}
            </span>
          </div>
          <p className="crm-cue">
            Record a partial or clearing tranche to watch real Soneja CRM balance, status, and due-aging recalculate immediately.
          </p>
        </div>

        <div className="crm-links">
          <a href={repoUrl} target="_blank" rel="noopener noreferrer" className="crm-link-btn">
            GitHub ↗
          </a>
          {demoUrl && (
            <a href={demoUrl} target="_blank" rel="noopener noreferrer" className="crm-link-primary">
              Full App ↗
            </a>
          )}
        </div>
      </div>

      {/* Invoice Switcher + Semantic Legend */}
      <div className="crm-inv-tabs">
        {derivedOrders.map((inv) => (
          <button
            key={inv.id}
            type="button"
            className={`crm-inv-tab ${inv.id === activeInvoice.id ? 'is-active' : ''}`}
            onClick={() => {
              setSelectedId(inv.id);
              setLastTransition(null);
              setPayAmount(inv.balance > 0 ? String(Math.min(6300, inv.balance)) : '0');
            }}
          >
            <span className="mono-code">{inv.ref_no}</span>
            <span className="crm-tab-party">{inv.party_name}</span>
            <span className={`crm-mini-badge is-${inv.display_state}`}>
              {inv.display_state.toUpperCase()}
            </span>
          </button>
        ))}
      </div>

      {/* Invoice Summary Sheet + Payment Action Split */}
      <div className="crm-ledger-grid">
        <div className="crm-sheet">
          <div className="crm-sheet-head">
            <div>
              <strong>{activeInvoice.party_name}</strong>
              <div className="crm-sheet-sub">{activeInvoice.party_area} · Raised {formatShortDate(activeInvoice.date)}</div>
            </div>
            <div className="crm-due-box mono-code">
              {activeInvoice.balance <= 0.5
                ? 'SETTLED (0d age)'
                : activeInvoice.days_left < 0
                  ? `${Math.abs(activeInvoice.days_left)}d past ${activeInvoice.credit_days}d term`
                  : `${activeInvoice.days_left}d left in term`}
            </div>
          </div>

          <dl className="crm-kpi-row" data-crm-balance={activeInvoice.balance} data-crm-status={activeInvoice.display_state}>
            <div>
              <dt className="mono-code">INVOICE TOTAL</dt>
              <dd className="mono-code">{formatINR(activeInvoice.total)}</dd>
            </div>
            <div>
              <dt className="mono-code">AMOUNT PAID</dt>
              <dd className="mono-code crm-txt-paid">{formatINR(activeInvoice.amount_paid)}</dd>
            </div>
            <div>
              <dt className="mono-code">OUTSTANDING</dt>
              <dd className={`mono-code crm-txt-${activeInvoice.display_state}`}>
                {formatINR(activeInvoice.balance)}
              </dd>
            </div>
          </dl>

          <div className="crm-payments-log">
            <div className="crm-log-label mono-code">PAYMENT TRANCHES ({activeInvoice.payments.length})</div>
            {activeInvoice.payments.map((p) => (
              <div key={p.id} className="crm-pmt-row">
                <span>
                  <strong className="mono-code">{formatINR(p.amount)}</strong> · {p.method}
                </span>
                <span className="crm-pmt-note">{p.note}</span>
              </div>
            ))}
          </div>
        </div>

        <form className="crm-pay-form" onSubmit={handleRecordPayment}>
          <div className="crm-form-title">Record Dealer Payment</div>

          <div className="crm-preset-row">
            <button
              type="button"
              className="crm-preset-btn mono-code"
              disabled={activeInvoice.balance <= 0}
              onClick={() => setPayAmount(String(Math.min(6300, activeInvoice.balance)))}
            >
              Part {formatINR(Math.min(6300, activeInvoice.balance))}
            </button>
            <button
              type="button"
              className="crm-preset-btn mono-code"
              disabled={activeInvoice.balance <= 0}
              onClick={() => setPayAmount(String(activeInvoice.balance))}
            >
              Clear Full {formatINR(activeInvoice.balance)}
            </button>
          </div>

          <div className="crm-inputs-pair">
            <label className="crm-field">
              <span>Amount (INR)</span>
              <input
                id="crm-pay-amount"
                type="number"
                min="1"
                step="1"
                className="crm-input mono-code"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                disabled={activeInvoice.balance <= 0}
              />
            </label>

            <label className="crm-field">
              <span>Mode</span>
              <select
                aria-label="Payment method"
                className="crm-input"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as typeof payMethod)}
                disabled={activeInvoice.balance <= 0}
              >
                <option value="RTGS">RTGS</option>
                <option value="UPI">UPI</option>
                <option value="NEFT">NEFT</option>
                <option value="Cheque">Cheque</option>
              </select>
            </label>
          </div>

          <label className="crm-field">
            <span>Note</span>
            <input
              type="text"
              className="crm-input"
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              disabled={activeInvoice.balance <= 0}
            />
          </label>

          <div className="crm-btn-row">
            <button
              type="submit"
              id="crm-record-payment"
              className="crm-submit-btn"
              disabled={activeInvoice.balance <= 0}
            >
              {activeInvoice.balance <= 0 ? 'Invoice Fully Cleared' : 'Record Payment ->'}
            </button>
            <button type="button" id="crm-reset-btn" className="crm-reset-btn mono-code" onClick={handleReset}>
              Reset Ledger
            </button>
          </div>

          {lastTransition && (
            <div className="crm-delta-box" role="status">
              <div className="crm-delta-title mono-code">
                RECALCULATED (+{formatINR(lastTransition.added)} via {payMethod})
              </div>
              <div className="crm-delta-flow mono-code">
                <span>
                  Before: {formatINR(lastTransition.beforeBalance)} ({lastTransition.beforeState.toUpperCase()})
                </span>
                <span>-&gt;</span>
                <strong>
                  After: {formatINR(lastTransition.afterBalance)} ({lastTransition.afterState.toUpperCase()})
                </strong>
              </div>
            </div>
          )}
        </form>
      </div>

      <style>{`
        .app-surface-crm {
          background: #f8fafc;
          color: #0f172a;
          border: 1px solid #cbd5e1;
          border-radius: 12px;
          padding: 1rem;
          display: flex;
          flex-direction: column;
          gap: 0.85rem;
        }
        .crm-topbar {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: flex-start;
          gap: 0.75rem;
          padding-bottom: 0.75rem;
          border-bottom: 1px solid #e2e8f0;
        }
        .crm-badge-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.5rem;
        }
        .crm-pill-tag {
          font-family: var(--font-mono);
          font-size: 0.7rem;
          font-weight: 700;
          color: #1e293b;
          background: #e2e8f0;
          padding: 0.22rem 0.56rem;
          border-radius: 999px;
        }
        .crm-state-badge,
        .crm-mini-badge {
          font-family: var(--font-mono);
          font-size: 0.7rem;
          font-weight: 700;
          padding: 0.22rem 0.58rem;
          border-radius: 999px;
        }
        .is-paid {
          background: #dcfce7;
          color: #15803d;
          border: 1px solid #86efac;
        }
        .is-partial {
          background: #fef3c7;
          color: #92400e;
          border: 1px solid #fcd34d;
        }
        .is-overdue {
          background: #fee2e2;
          color: #b91c1c;
          border: 1px solid #fca5a5;
        }
        .crm-cue {
          margin: 0.35rem 0 0;
          font-size: 0.82rem;
          color: #334155;
        }
        .crm-links {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
        }
        .crm-link-btn,
        .crm-link-primary {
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
        .crm-link-btn {
          background: #ffffff;
          color: #0f172a;
          border: 1px solid #94a3b8;
        }
        .crm-link-primary {
          background: #0f172a;
          color: #ffffff;
          border: 1px solid #0f172a;
        }
        .crm-inv-tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
        }
        .crm-inv-tab {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.42rem 0.72rem;
          border-radius: 8px;
          border: 1px solid #cbd5e1;
          background: #ffffff;
          color: #0f172a;
          font-size: 0.78rem;
          cursor: pointer;
        }
        .crm-inv-tab.is-active {
          border-color: #0f172a;
          box-shadow: 0 0 0 1px #0f172a;
        }
        .crm-tab-party {
          font-weight: 600;
        }
        .crm-ledger-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
          gap: 0.85rem;
          align-items: start;
        }
        .crm-sheet,
        .crm-pay-form {
          background: #ffffff;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          padding: 0.85rem;
          display: flex;
          flex-direction: column;
          gap: 0.65rem;
        }
        .crm-sheet-head {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: flex-start;
          gap: 0.4rem;
        }
        .crm-sheet-sub {
          font-size: 0.75rem;
          color: #475569;
        }
        .crm-due-box {
          font-size: 0.72rem;
          font-weight: 700;
          color: #475569;
          background: #f1f5f9;
          padding: 0.2rem 0.5rem;
          border-radius: 5px;
        }
        .crm-kpi-row {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 0.5rem;
          margin: 0;
          padding: 0.6rem;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
        }
        .crm-kpi-row dt {
          font-size: 0.65rem;
          color: #475569;
          margin-bottom: 0.14rem;
        }
        .crm-kpi-row dd {
          margin: 0;
          font-size: 0.88rem;
          font-weight: 700;
          color: #0f172a;
        }
        .crm-txt-paid {
          color: #15803d !important;
        }
        .crm-txt-partial {
          color: #b45309 !important;
        }
        .crm-txt-overdue {
          color: #b91c1c !important;
        }
        .crm-payments-log {
          display: flex;
          flex-direction: column;
          gap: 0.35rem;
        }
        .crm-log-label {
          font-size: 0.68rem;
          color: #475569;
        }
        .crm-pmt-row {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          gap: 0.4rem;
          padding: 0.35rem 0.55rem;
          border-radius: 6px;
          background: #f8fafc;
          font-size: 0.76rem;
        }
        .crm-pmt-note {
          color: #475569;
        }
        .crm-form-title {
          font-weight: 700;
          font-size: 0.88rem;
          color: #0f172a;
        }
        .crm-preset-row {
          display: flex;
          flex-wrap: wrap;
          gap: 0.4rem;
        }
        .crm-preset-btn {
          min-height: 32px;
          padding: 0.22rem 0.6rem;
          border-radius: 6px;
          border: 1px solid #cbd5e1;
          background: #f1f5f9;
          color: #0f172a;
          font-size: 0.73rem;
          font-weight: 600;
          cursor: pointer;
        }
        .crm-inputs-pair {
          display: grid;
          grid-template-columns: 1.2fr 0.8fr;
          gap: 0.5rem;
        }
        .crm-field {
          display: flex;
          flex-direction: column;
          gap: 0.22rem;
          font-size: 0.73rem;
          font-weight: 600;
          color: #334155;
        }
        .crm-input {
          width: 100%;
          min-height: 36px;
          padding: 0.36rem 0.6rem;
          border-radius: 7px;
          border: 1px solid #94a3b8;
          background: #ffffff;
          color: #0f172a;
          font-size: 0.82rem;
        }
        .crm-btn-row {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
        }
        .crm-submit-btn {
          min-height: 38px;
          padding: 0.42rem 0.9rem;
          border-radius: 7px;
          border: 0;
          background: #0f172a;
          color: #ffffff;
          font-weight: 700;
          font-size: 0.8rem;
          cursor: pointer;
        }
        .crm-submit-btn:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }
        .crm-reset-btn {
          min-height: 38px;
          padding: 0.42rem 0.8rem;
          border-radius: 7px;
          border: 1px solid #94a3b8;
          background: #f1f5f9;
          color: #0f172a;
          font-size: 0.75rem;
          cursor: pointer;
        }
        .crm-delta-box {
          padding: 0.55rem 0.7rem;
          border-radius: 7px;
          background: #ecfdf5;
          border: 1px solid #34d399;
        }
        .crm-delta-title {
          font-size: 0.7rem;
          font-weight: 700;
          color: #065f46;
        }
        .crm-delta-flow {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
          align-items: center;
          font-size: 0.76rem;
          color: #064e3b;
          margin-top: 0.2rem;
        }
        @media (max-width: 720px) {
          .crm-ledger-grid,
          .crm-kpi-row,
          .crm-inputs-pair {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>
    </div>
  );
}
