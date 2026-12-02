import { useEffect, useState } from 'react';
import { SchematicGraphic, type DiagramKind } from './SchematicGraphic';
import { buildUtmUrl } from '../config/site';

export interface ProjectGalleryThumb {
  src: string;
  width: number;
  height: number;
  label: string;
  alt: string;
  caption: string;
}

export interface ProjectCardData {
  slug: string;
  title: string;
  summary: string;
  categories: string[];
  primaryLanguage: string;
  license: string;
  updatedAt?: string;
  blueprintOnly?: boolean;
  hasVideo?: boolean;
  videoDuration?: string;
  repoUrl: string;
  liveSiteUrl?: string;
  skillsDemonstrated: string[];
  visual: {
    kind: 'screenshot' | 'diagram';
    diagramType?: DiagramKind;
    src?: string;
    width?: number;
    height?: number;
    alt: string;
    caption: string;
  };
  gallery?: ProjectGalleryThumb[];
}

const CATEGORIES = [
  'All projects',
  'Real-Time Systems',
  'IPC & Data',
  'Vectorized Compute',
  'NLP & Security',
  'Full-Stack Apps',
  'Client & Commercial',
  'Architecture Blueprint',
] as const;

export default function ProjectDirectoryGrid({
  projects,
  basePath,
}: {
  projects: ProjectCardData[];
  basePath: string;
}) {
  const [selected, setSelected] = useState<string>('All projects');
  const [query, setQuery] = useState('');
  const [loadingPulse, setLoadingPulse] = useState(false);
  const [activeSlide, setActiveSlide] = useState<Record<string, number>>({});
  const [utmEnabled, setUtmEnabled] = useState(true);

  useEffect(() => {
    const syncConsent = () => {
      try {
        setUtmEnabled(localStorage.getItem('ridhaant-utm') !== 'off');
      } catch {
        setUtmEnabled(true);
      }
    };
    syncConsent();
    window.addEventListener('portfolio:consent-change', syncConsent);
    return () => window.removeEventListener('portfolio:consent-change', syncConsent);
  }, []);

  const triggerFilterChange = (nextCategory: string) => {
    setSelected(nextCategory);
    setLoadingPulse(true);
    window.setTimeout(() => setLoadingPulse(false), 140);
  };

  const q = query.trim().toLowerCase();
  const visible = projects.filter((p) => {
    const catOk = selected === 'All projects' || p.categories.includes(selected);
    if (!catOk) return false;
    if (!q) return true;
    const blob = [
      p.title,
      p.summary,
      p.primaryLanguage,
      p.skillsDemonstrated.join(' '),
      p.categories.join(' '),
    ]
      .join(' ')
      .toLowerCase();
    return blob.includes(q);
  });

  const projectHref = (slug: string) =>
    `${basePath.replace(/\/$/, '')}/projects/${slug}/`;

  const assetSrc = (src: string) =>
    `${basePath.replace(/\/$/, '')}${src.startsWith('/') ? src : `/${src}`}`;

  const resetAll = () => {
    setSelected('All projects');
    setQuery('');
    setLoadingPulse(false);
  };

  return (
    <div className="directory-wrap">
      <div className="dir-toolbar dir-filters">
        <div className="filter-bar" role="group" aria-label="Filter projects by domain">
          {CATEGORIES.map((cat) => {
            const isCurrent = selected === cat;
            return (
              <button
                key={cat}
                type="button"
                className={`filter-btn ${isCurrent ? 'filter-btn-active' : ''}`}
                aria-pressed={isCurrent}
                onClick={() => triggerFilterChange(cat)}
              >
                {cat}
              </button>
            );
          })}
          {(selected !== 'All projects' || query.trim() !== '') && (
            <button type="button" className="filter-reset" onClick={resetAll}>
              Reset filter
            </button>
          )}
        </div>

        <div className="dir-search-box">
          <label htmlFor="dir-filter-input" className="sr-only">
            Filter directory by keyword
          </label>
          <input
            id="dir-filter-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by tech, project, or protocol..."
            className="dir-search-input mono-code"
          />
        </div>
      </div>

      <p className="filter-count mono-code" aria-live="polite">
        Showing {visible.length} of {projects.length} verified repositories
        {selected !== 'All projects' ? ` in "${selected}"` : ''}
        {query.trim() ? ` matching "${query.trim()}"` : ''}.
      </p>

      {visible.length === 0 ? (
        <div className="status-banner is-error dir-empty-error" role="alert">
          <div>
            <strong>No matching repositories found</strong> for{' '}
            <code>{query.trim() || selected}</code>. Try clearing filters or searching across all systems with{' '}
            <kbd>Ctrl+K</kbd>.
          </div>
          <button type="button" className="btn-danger" onClick={resetAll}>
            Clear filters
          </button>
        </div>
      ) : (
        <div className={`projects-grid ${loadingPulse ? 'is-refreshing' : ''}`}>
          {visible.map((p) => {
            const gallery = p.gallery && p.gallery.length > 0 ? p.gallery : [];
            const hasDiagramFallback = Boolean(p.visual.diagramType);
            const totalSlides = gallery.length + (hasDiagramFallback && p.visual.kind === 'diagram' ? 1 : 0);
            const currentIdx = Math.min(activeSlide[p.slug] ?? 0, Math.max(0, totalSlides - 1));
            const showDiagramSlide =
              p.visual.kind === 'diagram' && currentIdx === gallery.length && p.visual.diagramType;
            const currentPhoto = gallery[currentIdx];

            return (
              <article key={p.slug} className="project-card surface-card is-interactive">
                <div className="card-visual-frame">
                  <a href={projectHref(p.slug)} className="card-visual-link">
                    {showDiagramSlide && p.visual.diagramType ? (
                      <SchematicGraphic type={p.visual.diagramType} alt={p.visual.alt} />
                    ) : currentPhoto ? (
                      <img
                        src={assetSrc(currentPhoto.src)}
                        alt={currentPhoto.alt}
                        width={currentPhoto.width}
                        height={currentPhoto.height}
                        loading="lazy"
                        decoding="async"
                        className="card-img"
                      />
                    ) : p.visual.kind === 'screenshot' && p.visual.src ? (
                      <img
                        src={assetSrc(p.visual.src)}
                        alt={p.visual.alt}
                        width={p.visual.width || 960}
                        height={p.visual.height || 600}
                        loading="lazy"
                        decoding="async"
                        className="card-img"
                      />
                    ) : p.visual.diagramType ? (
                      <SchematicGraphic type={p.visual.diagramType} alt={p.visual.alt} />
                    ) : null}
                  </a>

                  {totalSlides > 1 && (
                    <div className="card-gallery-strip" role="group" aria-label={`${p.title} screenshots`}>
                      {gallery.map((g, gIdx) => (
                        <button
                          key={g.src}
                          type="button"
                          className={`card-slide-pill mono-code ${currentIdx === gIdx ? 'is-active' : ''}`}
                          aria-pressed={currentIdx === gIdx}
                          onClick={() =>
                            setActiveSlide((prev) => ({
                              ...prev,
                              [p.slug]: gIdx,
                            }))
                          }
                        >
                          {g.label}
                        </button>
                      ))}
                      {hasDiagramFallback && p.visual.kind === 'diagram' && (
                        <button
                          type="button"
                          className={`card-slide-pill mono-code ${currentIdx === gallery.length ? 'is-active' : ''}`}
                          aria-pressed={currentIdx === gallery.length}
                          onClick={() =>
                            setActiveSlide((prev) => ({
                              ...prev,
                              [p.slug]: gallery.length,
                            }))
                          }
                        >
                          Architecture SVG
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="card-body">
                  <div className="card-top-meta mono-code">
                    <span>
                      {p.primaryLanguage} · {p.license === 'MIT' ? 'MIT' : p.blueprintOnly ? 'Blueprint' : 'Repo'}
                      {p.hasVideo && p.videoDuration ? ` · ▶ ${p.videoDuration}` : ''}
                    </span>
                    <span className="card-updated">
                      Updated {p.updatedAt || '2026-11-30'}
                    </span>
                  </div>

                  <h3 className="card-title">
                    <a href={projectHref(p.slug)}>{p.title}</a>
                  </h3>

                  <p className="card-summary">{p.summary}</p>

                  <div className="card-tags">
                    {p.skillsDemonstrated.slice(0, 3).map((sk) => (
                      <span key={sk} className="tag-chip">
                        {sk}
                      </span>
                    ))}
                  </div>

                  <div className="card-actions">
                    {p.liveSiteUrl && (
                      <a
                        href={buildUtmUrl(p.liveSiteUrl, `card_site_${p.slug}`, utmEnabled)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="action-link action-primary"
                      >
                        Live website
                      </a>
                    )}
                    <a
                      href={buildUtmUrl(p.repoUrl, `card_source_${p.slug}`, utmEnabled)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={p.liveSiteUrl ? 'action-link' : 'action-link action-primary'}
                    >
                      GitHub repository
                    </a>
                    <a href={projectHref(p.slug)} className="action-link">
                      Case study
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <style>{`
        .dir-toolbar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 0.85rem 1.25rem;
          margin-bottom: 0.85rem;
        }
        .filter-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.5rem;
        }
        .filter-btn,
        .filter-reset {
          min-height: 40px;
          padding: 0.42rem 0.88rem;
          border-radius: var(--radius-sm);
          background: var(--bg-surface);
          border: 1px solid var(--border-subtle);
          color: var(--text-secondary);
          font-family: var(--font-mono);
          font-size: 0.78rem;
          cursor: pointer;
          transition: all 160ms ease;
        }
        .filter-btn:hover {
          border-color: var(--accent-mint);
          color: var(--text-primary);
          transform: translateY(-1px);
        }
        .filter-btn-active {
          background: var(--accent-mint-dim);
          border-color: var(--accent-mint);
          color: var(--accent-mint);
          font-weight: 600;
        }
        .filter-reset {
          border-color: var(--accent-amber-border);
          color: var(--accent-amber-soft);
        }
        .dir-search-box {
          flex: 1 1 250px;
          max-width: 340px;
        }
        .dir-search-input {
          width: 100%;
          min-height: 40px;
          padding: 0.45rem 0.85rem;
          border-radius: var(--radius-sm);
          border: 1px solid var(--border-strong);
          background: var(--bg-surface);
          color: var(--text-primary);
          font-size: 0.82rem;
        }
        .dir-search-input::placeholder {
          color: var(--text-muted);
        }
        .filter-count {
          margin: 0 0 1.45rem;
          color: var(--text-muted);
          font-size: 0.8rem;
        }
        .projects-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 1.65rem;
          transition: opacity 140ms ease;
        }
        .projects-grid.is-refreshing {
          opacity: 0.58;
        }
        .project-card {
          display: flex;
          flex-direction: column;
          border-radius: var(--radius-lg);
          overflow: hidden;
        }
        .card-visual-frame {
          background: var(--bg-code);
          border-bottom: 1px solid var(--border-subtle);
        }
        .card-visual-link {
          display: block;
          overflow: hidden;
        }
        .card-img,
        .schematic-svg {
          width: 100%;
          height: auto;
          aspect-ratio: 16 / 10;
          object-fit: cover;
          object-position: top center;
          transition: transform 360ms var(--ease-trace);
        }
        .project-card:hover .card-img {
          transform: scale(1.025);
        }
        .schematic-svg {
          object-fit: contain;
          aspect-ratio: 640 / 380;
        }
        .card-gallery-strip {
          display: flex;
          gap: 0.35rem;
          overflow-x: auto;
          padding: 0.5rem 0.75rem;
          background: var(--bg-elevated);
          border-top: 1px solid var(--border-subtle);
        }
        .card-slide-pill {
          flex: 0 0 auto;
          padding: 0.24rem 0.58rem;
          border-radius: 999px;
          border: 1px solid var(--border-subtle);
          background: var(--bg-surface);
          color: var(--text-secondary);
          font-size: 0.69rem;
          cursor: pointer;
          transition: all 140ms ease;
        }
        .card-slide-pill:hover {
          border-color: var(--accent-mint);
          color: var(--text-primary);
        }
        .card-slide-pill.is-active {
          background: var(--accent-mint-dim);
          border-color: var(--accent-mint);
          color: var(--accent-mint);
          font-weight: 600;
        }
        .card-body {
          display: flex;
          flex-direction: column;
          flex: 1;
          padding: 1.3rem;
        }
        .card-top-meta {
          display: flex;
          justify-content: space-between;
          gap: 0.75rem;
          font-size: 0.74rem;
          color: var(--text-muted);
          margin-bottom: 0.5rem;
        }
        .card-updated {
          color: var(--accent-mint);
        }
        .card-title {
          margin: 0 0 0.5rem;
          font-size: 1.28rem;
        }
        .card-title a {
          text-decoration: none;
          color: var(--text-primary);
        }
        .card-title a:hover {
          color: var(--accent-mint);
        }
        .card-summary {
          margin: 0 0 1rem;
          color: var(--text-secondary);
          font-size: 0.94rem;
          line-height: 1.56;
          flex: 1;
        }
        .card-tags {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
          margin-bottom: 1.15rem;
        }
        .card-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 0.6rem;
          padding-top: 0.95rem;
          border-top: 1px solid var(--border-subtle);
        }
        .action-link {
          display: inline-flex;
          align-items: center;
          min-height: 38px;
          padding: 0.35rem 0.8rem;
          border-radius: var(--radius-sm);
          border: 1px solid var(--border-strong);
          font-family: var(--font-mono);
          font-size: 0.79rem;
          color: var(--text-primary);
          text-decoration: none;
          transition: all 160ms ease;
        }
        .action-link:hover {
          border-color: var(--accent-mint);
          color: var(--accent-mint);
          transform: translateY(-1px);
        }
        .action-primary {
          background: var(--accent-mint);
          border-color: var(--accent-mint);
          color: var(--accent-mint-ink);
          font-weight: 600;
        }
        .action-primary:hover {
          background: var(--accent-mint-hover);
          color: var(--accent-mint-ink);
        }
        .dir-empty-error {
          align-items: center;
          margin-bottom: 1rem;
        }
        @media (max-width: 820px) {
          .projects-grid {
            grid-template-columns: minmax(0, 1fr);
          }
          .dir-search-box {
            max-width: none;
          }
        }
      `}</style>
    </div>
  );
}
