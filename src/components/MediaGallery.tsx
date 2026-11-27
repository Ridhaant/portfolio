import { useEffect, useRef, useState } from 'react';
import { copyToClipboard } from '../utils/clipboard';

export interface GalleryImageItem {
  src: string;
  width: number;
  height: number;
  label: string;
  alt: string;
  caption: string;
}

interface MediaGalleryProps {
  title: string;
  items: GalleryImageItem[];
  basePath: string;
  credit?: string;
}

export default function MediaGallery({ title, items, basePath, credit }: MediaGalleryProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [loadedSrcs, setLoadedSrcs] = useState<Record<string, boolean>>({});
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const safeIdx = Math.min(activeIdx, Math.max(0, items.length - 1));
  const current = items[safeIdx];

  const assetSrc = (src: string) =>
    `${basePath.replace(/\/$/, '')}${src.startsWith('/') ? src : `/${src}`}`;

  const fullUrl = current ? assetSrc(current.src) : '';

  useEffect(() => {
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setLoadedSrcs((prev) => ({ ...prev, [fullUrl]: true }));
    }
  }, [fullUrl]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      else if (e.key === 'ArrowRight') setActiveIdx((i) => (i + 1) % items.length);
      else if (e.key === 'ArrowLeft') setActiveIdx((i) => (i - 1 + items.length) % items.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxOpen, items.length]);

  if (!current) return null;
  const isLoaded = Boolean(loadedSrcs[fullUrl]);

  return (
    <div className="mg-shell">
      <div className="mg-toolbar">
        <div className="mg-tabs" role="tablist" aria-label={`${title} views`}>
          {items.map((item, idx) => {
            const active = idx === safeIdx;
            return (
              <button
                key={item.src}
                type="button"
                role="tab"
                aria-selected={active}
                className={`mg-tab ${active ? 'mg-tab-active' : ''}`}
                onClick={() => setActiveIdx(idx)}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="mg-actions gallery-actions">
          <button
            type="button"
            className="copy-btn"
            onClick={() =>
              copyToClipboard(
                `${typeof window !== 'undefined' ? window.location.origin : 'https://ridhaant.github.io'}${fullUrl}`,
                'image link',
              )
            }
          >
            Copy ref
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setLightboxOpen(true)}
            aria-label={`Inspect ${current.label} fullscreen`}
          >
            Zoom View ↗
          </button>
        </div>
      </div>

      <figure className="mg-stage">
        {!isLoaded && <div className="mg-skeleton skeleton-pulse" aria-hidden="true" />}
        <button
          type="button"
          className="mg-stage-btn"
          onClick={() => setLightboxOpen(true)}
          aria-label={`Open full preview of ${current.label}`}
        >
          <img
            ref={imgRef}
            src={fullUrl}
            alt={current.alt}
            width={current.width}
            height={current.height}
            loading="lazy"
            decoding="async"
            onLoad={() => setLoadedSrcs((prev) => ({ ...prev, [fullUrl]: true }))}
            className={`mg-main-img ${isLoaded ? 'is-loaded' : ''}`}
          />
          <span className="mg-zoom-hint mono-code">Click to expand ({safeIdx + 1}/{items.length})</span>
        </button>

        {items.length > 1 && (
          <div className="mg-thumbs gallery-thumbs" aria-label="Thumbnail selector">
            {items.map((item, idx) => (
              <button
                key={item.src}
                type="button"
                className={`mg-thumb-btn ${idx === safeIdx ? 'is-active' : ''}`}
                onClick={() => setActiveIdx(idx)}
                aria-label={`View ${item.label}`}
                aria-pressed={idx === safeIdx}
              >
                <img
                  src={assetSrc(item.src)}
                  alt=""
                  width={120}
                  height={75}
                  loading="lazy"
                  decoding="async"
                />
                <span className="mono-code">{item.label}</span>
              </button>
            ))}
          </div>
        )}

        <figcaption className="mg-caption">
          <span>{current.caption}</span>
          {credit && <span className="mg-credit mono-code">{credit}</span>}
        </figcaption>
      </figure>

      {lightboxOpen && (
        <div
          className="mg-lightbox-backdrop chrome-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`${title} image lightbox`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxOpen(false);
          }}
        >
          <div className="mg-lightbox-card">
            <div className="mg-lightbox-head">
              <div className="mono-code">
                {title} · {current.label} ({safeIdx + 1}/{items.length})
              </div>
              <div className="mg-lightbox-controls">
                {items.length > 1 && (
                  <>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => setActiveIdx((i) => (i - 1 + items.length) % items.length)}
                    >
                      &lt;- Prev
                    </button>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => setActiveIdx((i) => (i + 1) % items.length)}
                    >
                      Next -&gt;
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setLightboxOpen(false)}
                >
                  Close (Esc)
                </button>
              </div>
            </div>
            <div className="mg-lightbox-body">
              <img src={fullUrl} alt={current.alt} width={current.width} height={current.height} />
            </div>
            <p className="mg-lightbox-cap">{current.caption}</p>
          </div>
        </div>
      )}

      <style>{`
        .mg-shell {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }
        .mg-toolbar {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 0.65rem;
        }
        .mg-tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
        }
        .mg-tab {
          min-height: 36px;
          padding: 0.35rem 0.78rem;
          border-radius: 999px;
          border: 1px solid var(--border-subtle);
          background: var(--bg-surface);
          color: var(--text-secondary);
          font-family: var(--font-mono);
          font-size: 0.76rem;
          cursor: pointer;
          transition: all 160ms ease;
        }
        .mg-tab:hover {
          border-color: var(--accent-mint);
          color: var(--text-primary);
        }
        .mg-tab-active {
          background: var(--accent-mint-dim);
          border-color: var(--accent-mint);
          color: var(--accent-mint);
          font-weight: 600;
        }
        .mg-actions {
          display: flex;
          gap: 0.5rem;
          align-items: center;
        }
        .mg-stage {
          margin: 0;
          position: relative;
          border-radius: var(--radius-lg);
          border: 1px solid var(--border-subtle);
          background: var(--bg-surface);
          overflow: hidden;
          box-shadow: var(--shadow-card);
        }
        .mg-stage-btn {
          position: relative;
          z-index: 2;
          display: block;
          width: 100%;
          padding: 0;
          border: 0;
          background: transparent;
          cursor: zoom-in;
          overflow: hidden;
        }
        .mg-skeleton {
          position: absolute;
          inset: 0 0 80px 0;
          z-index: 0;
          pointer-events: none;
        }
        .mg-main-img {
          position: relative;
          z-index: 2;
          width: 100%;
          height: auto;
          aspect-ratio: 16 / 9.5;
          object-fit: cover;
          object-position: top center;
          opacity: 1;
          transition: transform 320ms var(--ease-trace), opacity 220ms ease;
        }
        .mg-stage-btn:hover .mg-main-img {
          transform: scale(1.015);
        }
        .mg-zoom-hint {
          position: absolute;
          right: 0.75rem;
          bottom: 0.75rem;
          padding: 0.25rem 0.6rem;
          border-radius: 6px;
          background: rgba(7, 11, 16, 0.82);
          border: 1px solid rgba(255, 255, 255, 0.16);
          color: #eef4fa;
          font-size: 0.72rem;
          pointer-events: none;
        }
        .mg-thumbs {
          display: flex;
          gap: 0.6rem;
          overflow-x: auto;
          padding: 0.7rem 0.9rem;
          background: var(--bg-elevated);
          border-top: 1px solid var(--border-subtle);
        }
        .mg-thumb-btn {
          flex: 0 0 auto;
          display: flex;
          flex-direction: column;
          gap: 0.28rem;
          width: 118px;
          padding: 0.3rem;
          border-radius: var(--radius-sm);
          border: 1px solid var(--border-subtle);
          background: var(--bg-surface);
          color: var(--text-muted);
          cursor: pointer;
          transition: border-color 160ms ease, transform 160ms ease;
        }
        .mg-thumb-btn img {
          width: 100%;
          height: 62px;
          object-fit: cover;
          object-position: top center;
          border-radius: 4px;
        }
        .mg-thumb-btn span {
          font-size: 0.68rem;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .mg-thumb-btn:hover {
          border-color: var(--border-strong);
          transform: translateY(-1px);
        }
        .mg-thumb-btn.is-active {
          border-color: var(--accent-mint);
          color: var(--accent-mint);
          background: var(--accent-mint-dim);
        }
        .mg-caption {
          display: flex;
          flex-direction: column;
          gap: 0.3rem;
          padding: 0.85rem 1.05rem;
          border-top: 1px solid var(--border-subtle);
          color: var(--text-secondary);
          font-size: 0.88rem;
        }
        .mg-credit {
          font-size: 0.74rem;
          color: var(--text-muted);
        }
        .mg-lightbox-backdrop {
          position: fixed;
          inset: 0;
          z-index: 250;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 1.25rem;
          background: rgba(5, 8, 13, 0.84);
          backdrop-filter: blur(10px);
        }
        .mg-lightbox-card {
          width: min(1100px, 100%);
          max-height: 92vh;
          display: flex;
          flex-direction: column;
          border-radius: var(--radius-lg);
          background: var(--bg-surface);
          border: 1px solid var(--border-strong);
          box-shadow: var(--shadow-float);
          overflow: hidden;
        }
        .mg-lightbox-head {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          padding: 0.85rem 1.15rem;
          border-bottom: 1px solid var(--border-subtle);
          color: var(--text-primary);
          font-size: 0.84rem;
        }
        .mg-lightbox-controls {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
          align-items: center;
        }
        .mg-lightbox-body {
          overflow: auto;
          background: var(--bg-code);
          display: flex;
          justify-content: center;
        }
        .mg-lightbox-body img {
          width: 100%;
          height: auto;
          max-height: 70vh;
          object-fit: contain;
        }
        .mg-lightbox-cap {
          margin: 0;
          padding: 0.8rem 1.15rem;
          color: var(--text-secondary);
          font-size: 0.88rem;
          border-top: 1px solid var(--border-subtle);
        }
      `}</style>
    </div>
  );
}
