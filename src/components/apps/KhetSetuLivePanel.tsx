import { useMemo, useRef, useState, type SyntheticEvent } from 'react';
import { createIsolatedDemoStorage } from '../../lib/reused/demoStorage';
import { hasIndianPinFormat } from '../../lib/reused/khetsetuDomain.mjs';
import {
  PRODUCE_GROUPS,
  filterProduceCatalog,
  produceCatalog,
} from '../../lib/reused/khetsetuCatalog.mjs';
import {
  createStaticPilotStore,
  indiaToday,
} from '../../lib/reused/khetsetuPilotStore.mjs';
import type { PilotReceipt, ProduceItem } from '../../lib/reused/khetsetuTypes';

interface KhetSetuLivePanelProps {
  repoUrl: string;
  demoUrl?: string;
}

function addDaysIso(baseIso: string, days: number): string {
  const d = new Date(`${baseIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function KhetSetuLivePanel({ repoUrl, demoUrl }: KhetSetuLivePanelProps) {
  const storageRef = useRef(createIsolatedDemoStorage('khetsetu'));
  const [storeVersion, setStoreVersion] = useState(0);
  const store = useMemo(() => createStaticPilotStore(storageRef.current), [storeVersion]);

  const [lang, setLang] = useState<'en' | 'hi'>('en');
  const [activeGroup, setActiveGroup] = useState<string>('vegetables');
  const [query, setQuery] = useState('');
  const [selectedCrop, setSelectedCrop] = useState<ProduceItem | null>(() => {
    const initial = filterProduceCatalog(produceCatalog, { group: 'vegetables' });
    return initial[0] ?? null;
  });

  const [buyerName, setBuyerName] = useState('Aarav Fresh Mart');
  const [phone, setPhone] = useState('9820012345');
  const [pin, setPin] = useState('400008');
  const [quantity, setQuantity] = useState(() => String(selectedCrop?.typicalMoq || 10));
  const [unit, setUnit] = useState<'kg' | 'quintal' | 'tonne' | 'crate' | 'box'>(
    () => selectedCrop?.unit || 'crate',
  );
  const [grade, setGrade] = useState<'A' | 'B' | 'mixed'>('A');
  const [formError, setFormError] = useState('');
  const [activeReceipt, setActiveReceipt] = useState<PilotReceipt | null>(null);
  const [submissionSeq, setSubmissionSeq] = useState(1);

  const visibleCrops = useMemo(
    () =>
      (filterProduceCatalog(produceCatalog as unknown as ProduceItem[], {
        group: activeGroup,
        search: query,
      }) as ProduceItem[]).slice(0, 6),
    [activeGroup, query],
  );

  const selectCrop = (crop: ProduceItem) => {
    setSelectedCrop(crop);
    setQuantity(String(crop.typicalMoq || 50));
    setUnit(crop.unit || 'kg');
    setFormError('');
  };

  const handleGroupChange = (groupId: string) => {
    setActiveGroup(groupId);
    const list = filterProduceCatalog(produceCatalog, { group: groupId, search: query });
    if (list[0]) {
      setSelectedCrop(list[0]);
      setQuantity(String(list[0].typicalMoq || 50));
      setUnit(list[0].unit || 'kg');
    }
  };

  const handleSubmitQuote = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!hasIndianPinFormat(pin.trim())) {
      setFormError(
        lang === 'en'
          ? 'Enter a valid 6-digit Indian PIN starting with 1-9 (e.g. 400008 or 415612).'
          : 'कृपया 1-9 से शुरू होने वाला सही 6-अंकीय भारतीय पिन कोड दर्ज करें।',
      );
      return;
    }

    const variety = selectedCrop?.varieties?.[0] ? ` — ${selectedCrop.varieties[0]}` : '';
    const cropTitle = selectedCrop ? `${selectedCrop.name}${variety}` : 'Red Onion';
    const qtyNum = Number(quantity) || 10;
    const neededBy = addDaysIso(indiaToday(), 4);
    const secret = `ks-portfolio-secret-${String(submissionSeq).padStart(6, '0')}`;
    const idempotencyKey = `ks-portfolio-idem-${Date.now()}-${String(submissionSeq).padStart(4, '0')}`;

    try {
      const submitted = store.submit(
        {
          kind: 'buyer',
          name: buyerName.trim() || 'Buyer Contact',
          phone: phone.trim(),
          businessName: `${buyerName.trim() || 'Market'} Produce Desk`,
          businessType: 'retailer',
          pin: pin.trim(),
          produce: cropTitle,
          quantity: qtyNum,
          unit,
          grade,
          neededBy,
          frequency: 'weekly',
          notes: 'Portfolio live store verification',
          consent: true,
          receiptSecret: secret,
        },
        idempotencyKey,
      );

      const receipt = store.getReceipt(submitted.id, secret) as unknown as PilotReceipt;
      setFormError('');
      setSubmissionSeq((n) => n + 1);
      setActiveReceipt(receipt);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create quote request.');
    }
  };

  const handleReset = () => {
    storageRef.current.clearNamespace();
    setStoreVersion((v) => v + 1);
    setLang('en');
    setActiveGroup('vegetables');
    setQuery('');
    const fallback = filterProduceCatalog(produceCatalog, { group: 'vegetables' })[0] ?? null;
    setSelectedCrop(fallback);
    setBuyerName('Aarav Fresh Mart');
    setPhone('9820012345');
    setPin('400008');
    setQuantity(String(fallback?.typicalMoq || 10));
    setUnit(fallback?.unit || 'crate');
    setGrade('A');
    setFormError('');
    setActiveReceipt(null);
  };

  const groupsToShow = PRODUCE_GROUPS.slice(0, 6);

  return (
    <div className="app-surface-khetsetu" data-live-app="khetsetu">
      {/* Bright Market Top Bar */}
      <div className="ks-topbar">
        <div>
          <div className="ks-brand-row">
            <span className="ks-badge">LIVE MARKET STORE // portfolio.demo.khetsetu</span>
            <button
              type="button"
              id="ks-lang-toggle"
              className="ks-lang-btn"
              onClick={() => setLang((l) => (l === 'en' ? 'hi' : 'en'))}
              aria-label="Toggle KhetSetu English or Hindi language"
            >
              {lang === 'en' ? 'EN -> हिंदी' : 'हिंदी -> EN'}
            </button>
          </div>
          <p className="ks-cue">
            {lang === 'en'
              ? `Real produceCatalog (${produceCatalog.length} crops) + createStaticPilotStore generating validated KS- receipts.`
              : `असली produceCatalog (${produceCatalog.length} फसलें) और createStaticPilotStore से लाइव कोट रसीद बनाएं।`}
          </p>
        </div>

        <div className="ks-ext-links">
          <a href={repoUrl} target="_blank" rel="noopener noreferrer" className="ks-link-btn">
            GitHub ↗
          </a>
          {demoUrl && (
            <a href={demoUrl} target="_blank" rel="noopener noreferrer" className="ks-link-primary">
              Full App ↗
            </a>
          )}
        </div>
      </div>

      {/* Category Filter + Crop Search */}
      <div className="ks-filter-bar">
        <div className="ks-group-pills" role="group" aria-label="Produce category filter">
          {groupsToShow.map((g) => (
            <button
              key={g.id}
              type="button"
              className={`ks-pill ${activeGroup === g.id ? 'is-selected' : ''}`}
              onClick={() => handleGroupChange(g.id)}
            >
              {lang === 'en' ? g.en : g.hi}
            </button>
          ))}
        </div>

        <label className="ks-search-wrap">
          <span className="sr-only">Filter crops</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={lang === 'en' ? 'Search crops (onion, tomato...)' : 'फसल खोजें (प्याज, टमाटर...)'}
            className="ks-input"
          />
        </label>
      </div>

      {/* Interactive Split Workspace: Crop Selector + Quote Request Form */}
      <div className="ks-workspace-grid">
        <div className="ks-crop-list" role="listbox" aria-label="Produce catalog selection">
          {visibleCrops.length === 0 ? (
            <div className="ks-empty">No matching crops found for &ldquo;{query}&rdquo;.</div>
          ) : (
            visibleCrops.map((crop) => {
              const active = selectedCrop?.id === crop.id;
              return (
                <button
                  key={crop.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => selectCrop(crop)}
                  className={`ks-crop-card ${active ? 'is-active' : ''}`}
                >
                  <div className="ks-crop-name">
                    {lang === 'en' ? crop.name : crop.nameHi}
                  </div>
                  <div className="ks-crop-meta">
                    <span>{crop.varieties[0]}</span>
                    <span>MOQ {crop.typicalMoq} {crop.unit}</span>
                  </div>
                  <div className="ks-crop-origin">{crop.origins.slice(0, 2).join(', ')}</div>
                </button>
              );
            })
          )}
        </div>

        <form className="ks-rfq-form" onSubmit={handleSubmitQuote}>
          <div className="ks-rfq-head">
            <strong>
              {lang === 'en' ? 'Request Mandi Quote (RFQ)' : 'मंडी कोटेशन अनुरोध'}
            </strong>
            <span className="ks-selected-chip">
              {selectedCrop ? (lang === 'en' ? selectedCrop.name : selectedCrop.nameHi) : 'Produce'}
            </span>
          </div>

          <div className="ks-field-grid">
            <label className="ks-field">
              <span>{lang === 'en' ? 'Buyer / Shop Name' : 'खरीदार / दुकान का नाम'}</span>
              <input
                type="text"
                className="ks-input"
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                minLength={2}
                required
              />
            </label>

            <label className="ks-field">
              <span>{lang === 'en' ? 'Indian PIN Code' : 'पिन कोड (6 अंक)'}</span>
              <input
                type="text"
                className="ks-input"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                pattern="[1-9][0-9]{5}"
                maxLength={6}
                required
              />
            </label>

            <label className="ks-field">
              <span>{lang === 'en' ? 'Quantity & Unit' : 'मात्रा और इकाई'}</span>
              <div className="ks-qty-row">
                <input
                  type="number"
                  step="any"
                  min="1"
                  className="ks-input"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  required
                />
                <select
                  aria-label="Unit"
                  className="ks-input ks-select"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as typeof unit)}
                >
                  <option value="crate">crate</option>
                  <option value="kg">kg</option>
                  <option value="quintal">quintal</option>
                  <option value="tonne">tonne</option>
                  <option value="box">box</option>
                </select>
              </div>
            </label>

            <label className="ks-field">
              <span>{lang === 'en' ? 'Grade & Phone' : 'ग्रेड और फ़ोन'}</span>
              <div className="ks-qty-row">
                <select
                  aria-label="Grade"
                  className="ks-input ks-select"
                  value={grade}
                  onChange={(e) => setGrade(e.target.value as typeof grade)}
                >
                  <option value="A">Grade A</option>
                  <option value="B">Grade B</option>
                  <option value="mixed">Mixed</option>
                </select>
                <input
                  type="tel"
                  className="ks-input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={10}
                  required
                />
              </div>
            </label>
          </div>

          {formError && (
            <div className="ks-error" role="alert">
              {formError}
            </div>
          )}

          <div className="ks-actions-row">
            <button type="submit" id="ks-submit-rfq" className="ks-submit-btn">
              {lang === 'en' ? 'Submit Live RFQ ->' : 'लाइव कोट भेजें ->'}
            </button>
            <button type="button" id="ks-reset-btn" className="ks-reset-btn" onClick={handleReset}>
              {lang === 'en' ? 'Reset Store' : 'रीसेट करें'}
            </button>
          </div>

          {activeReceipt && (
            <div className="ks-receipt-box" role="status" data-ks-receipt-id={activeReceipt.reference}>
              <div className="ks-receipt-top">
                <strong className="ks-receipt-id">{activeReceipt.reference}</strong>
                <span className="ks-receipt-status">{activeReceipt.status.toUpperCase()}</span>
              </div>
              <div className="ks-receipt-detail">
                {activeReceipt.produce} · {activeReceipt.quantity} {activeReceipt.unit} (Grade {activeReceipt.grade}) · PIN {activeReceipt.pin}
              </div>
              <div className="ks-receipt-meta">
                {lang === 'en'
                  ? `Stored in isolated demo namespace · Delivery target ${activeReceipt.neededBy}`
                  : `डेमो स्टोरेज में सहेजा गया · डिलीवरी तिथि ${activeReceipt.neededBy}`}
              </div>
            </div>
          )}
        </form>
      </div>

      <style>{`
        .app-surface-khetsetu {
          background: #faf9f2;
          color: #1c241d;
          border: 1px solid #cbd9c6;
          border-radius: 12px;
          padding: 1rem;
          display: flex;
          flex-direction: column;
          gap: 0.85rem;
        }
        .ks-topbar {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: flex-start;
          gap: 0.75rem;
          border-bottom: 1px solid #dce6d8;
          padding-bottom: 0.75rem;
        }
        .ks-brand-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.5rem;
        }
        .ks-badge {
          font-family: var(--font-mono);
          font-size: 0.7rem;
          font-weight: 700;
          color: #14532d;
          background: #dcfce7;
          border: 1px solid #86efac;
          padding: 0.22rem 0.55rem;
          border-radius: 999px;
        }
        .ks-lang-btn {
          min-height: 32px;
          padding: 0.22rem 0.65rem;
          border-radius: 6px;
          border: 1px solid #166534;
          background: #ffffff;
          color: #14532d;
          font-family: var(--font-mono);
          font-size: 0.74rem;
          font-weight: 700;
          cursor: pointer;
        }
        .ks-cue {
          margin: 0.35rem 0 0;
          font-size: 0.82rem;
          color: #364538;
        }
        .ks-ext-links {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
        }
        .ks-link-btn,
        .ks-link-primary {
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
        .ks-link-btn {
          background: #ffffff;
          color: #14532d;
          border: 1px solid #9ab49e;
        }
        .ks-link-primary {
          background: #15803d;
          color: #ffffff;
          border: 1px solid #166534;
        }
        .ks-filter-bar {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          gap: 0.6rem;
          align-items: center;
        }
        .ks-group-pills {
          display: flex;
          flex-wrap: wrap;
          gap: 0.38rem;
        }
        .ks-pill {
          min-height: 32px;
          padding: 0.2rem 0.65rem;
          border-radius: 999px;
          border: 1px solid #c7d5c2;
          background: #ffffff;
          color: #27372a;
          font-size: 0.75rem;
          font-weight: 600;
          cursor: pointer;
        }
        .ks-pill.is-selected {
          background: #166534;
          border-color: #166534;
          color: #ffffff;
        }
        .ks-search-wrap {
          flex: 1 1 190px;
          max-width: 260px;
        }
        .ks-input {
          width: 100%;
          min-height: 36px;
          padding: 0.38rem 0.65rem;
          border-radius: 7px;
          border: 1px solid #b8c9b4;
          background: #ffffff;
          color: #141d16;
          font-size: 0.82rem;
        }
        .ks-select {
          max-width: 98px;
        }
        .ks-workspace-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
          gap: 0.9rem;
          align-items: start;
        }
        .ks-crop-list {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0.45rem;
        }
        .ks-crop-card {
          text-align: left;
          padding: 0.55rem 0.65rem;
          border-radius: 8px;
          background: #ffffff;
          border: 1px solid #d5e0d0;
          color: #1c241d;
          cursor: pointer;
          transition: border-color 140ms ease, background 140ms ease;
        }
        .ks-crop-card.is-active {
          border-color: #15803d;
          background: #ecfdf5;
          box-shadow: 0 0 0 1px #15803d;
        }
        .ks-crop-name {
          font-weight: 700;
          font-size: 0.82rem;
          color: #14532d;
        }
        .ks-crop-meta {
          display: flex;
          justify-content: space-between;
          gap: 0.35rem;
          font-size: 0.72rem;
          color: #3f4f42;
          margin-top: 0.15rem;
        }
        .ks-crop-origin {
          font-size: 0.69rem;
          color: #526356;
          margin-top: 0.12rem;
        }
        .ks-rfq-form {
          background: #ffffff;
          border: 1px solid #cfe0cb;
          border-radius: 10px;
          padding: 0.8rem;
          display: flex;
          flex-direction: column;
          gap: 0.65rem;
        }
        .ks-rfq-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 0.5rem;
          font-size: 0.88rem;
          color: #14532d;
        }
        .ks-selected-chip {
          font-family: var(--font-mono);
          font-size: 0.72rem;
          background: #dcfce7;
          color: #14532d;
          padding: 0.15rem 0.5rem;
          border-radius: 6px;
        }
        .ks-field-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0.55rem;
        }
        .ks-field {
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
          font-size: 0.73rem;
          font-weight: 600;
          color: #314234;
        }
        .ks-qty-row {
          display: flex;
          gap: 0.35rem;
        }
        .ks-error {
          padding: 0.45rem 0.65rem;
          border-radius: 6px;
          background: #fef2f2;
          border: 1px solid #fecaca;
          color: #991b1b;
          font-size: 0.78rem;
          font-weight: 600;
        }
        .ks-actions-row {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
          align-items: center;
        }
        .ks-submit-btn {
          min-height: 38px;
          padding: 0.42rem 0.95rem;
          border-radius: 7px;
          border: 0;
          background: #15803d;
          color: #ffffff;
          font-weight: 700;
          font-size: 0.82rem;
          cursor: pointer;
        }
        .ks-submit-btn:hover {
          background: #166534;
        }
        .ks-reset-btn {
          min-height: 38px;
          padding: 0.42rem 0.8rem;
          border-radius: 7px;
          border: 1px solid #b8c9b4;
          background: #f5f7f3;
          color: #2c3c2f;
          font-family: var(--font-mono);
          font-size: 0.76rem;
          cursor: pointer;
        }
        .ks-receipt-box {
          padding: 0.65rem 0.75rem;
          border-radius: 8px;
          background: #ecfdf5;
          border: 1px solid #34d399;
        }
        .ks-receipt-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 0.5rem;
        }
        .ks-receipt-id {
          font-family: var(--font-mono);
          font-size: 0.86rem;
          color: #065f46;
        }
        .ks-receipt-status {
          font-family: var(--font-mono);
          font-size: 0.7rem;
          font-weight: 700;
          color: #065f46;
          background: #d1fae5;
          padding: 0.14rem 0.45rem;
          border-radius: 4px;
        }
        .ks-receipt-detail {
          font-size: 0.8rem;
          font-weight: 600;
          color: #14532d;
          margin-top: 0.25rem;
        }
        .ks-receipt-meta {
          font-family: var(--font-mono);
          font-size: 0.7rem;
          color: #36533e;
          margin-top: 0.2rem;
        }
        .ks-empty {
          grid-column: span 2;
          padding: 1rem;
          text-align: center;
          font-size: 0.82rem;
          color: #4b5e4f;
        }
        @media (max-width: 680px) {
          .ks-workspace-grid,
          .ks-field-grid,
          .ks-crop-list {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>
    </div>
  );
}
