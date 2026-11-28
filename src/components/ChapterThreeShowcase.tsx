import { useEffect, useState } from 'react';
import { buildUtmUrl } from '../config/site';
import AlgoStackSimulation from './AlgoStackSimulation';
import MediaGallery, { type GalleryImageItem } from './MediaGallery';
import ProjectVideoPlayer from './ProjectVideoPlayer';
import {
  GemVaultMaskSimulator,
  NexusSimulator,
  SentinelVaultSimulator,
  SentiTradeSimulator,
  VectorSweepSimulator,
} from './ProjectSimulators';

export interface ChapterThreeProject {
  slug: string;
  title: string;
  order: number;
  roleMatch: boolean;
  summary: string;
  problemQuestion: string;
  builtQuestion: string;
  resultQuestion: string;
  evidenceMetric: string;
  categories: string[];
  primaryLanguage: string;
  license: string;
  updatedAt: string;
  repoUrl: string;
  demoUrl?: string;
  demoLabel?: string;
  skillsDemonstrated: string[];
  visual: {
    kind: 'screenshot' | 'diagram';
    src?: string;
    width?: number;
    height?: number;
    alt: string;
    caption: string;
  };
  gallery: GalleryImageItem[];
  assetCredit: string;
}

const FILTERS = [
  'All 8 Projects',
  'Role Match: Python & Systems',
  'IPC & Compute',
  'Full-Stack & Security',
] as const;

export default function ChapterThreeShowcase({
  projects,
  basePath,
}: {
  projects: ChapterThreeProject[];
  basePath: string;
}) {
  const cleanBase = basePath.replace(/\/$/, '');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All 8 Projects');
  const [search, setSearch] = useState('');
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

  const q = search.trim().toLowerCase();
  const visible = projects.filter((p) => {
    if (filter === 'Role Match: Python & Systems' && !p.roleMatch) return false;
    if (
      filter === 'IPC & Compute' &&
      !p.categories.some((c) => c === 'IPC & Data' || c === 'Vectorized Compute' || c === 'Real-Time Systems')
    ) {
      return false;
    }
    if (
      filter === 'Full-Stack & Security' &&
      !p.categories.some((c) => c === 'Full-Stack Apps' || c === 'NLP & Security')
    ) {
      return false;
    }
    if (!q) return true;
    return [p.title, p.summary, p.primaryLanguage, p.skillsDemonstrated.join(' '), p.problemQuestion]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  const caseStudyHref = (slug: string) => `${cleanBase}/projects/${slug}/`;

  return (
    <div className="c3-shell">
      <div className="c3-toolbar dir-filters">
        <div className="c3-filter-tabs" role="group" aria-label="Filter Chapter 3 projects">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              className={`filter-btn ${filter === f ? 'filter-btn-active' : ''}`}
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="c3-search-wrap">
          <label htmlFor="c3-search-input" className="sr-only">
            Filter project demos
          </label>
          <input
            id="c3-search-input"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter projects, tech, or protocol..."
            className="c3-search-input mono-code"
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="status-banner is-error" role="alert">
          <span>
            No projects match <code>{search}</code> under {filter}.
          </span>
          <button
            type="button"
            className="btn-danger"
            onClick={() => {
              setFilter('All 8 Projects');
              setSearch('');
            }}
          >
            Reset filter
          </button>
        </div>
      ) : (
        <div className="c3-stack">
          {visible.map((p) => {
            const isFlagship = p.slug === 'algostack';
            return (
              <article
                key={p.slug}
                id={`project-${p.slug}`}
                className={`c3-card project-card surface-card ${isFlagship ? 'c3-card-flagship' : ''}`}
              >
                {/* Header Metadata */}
                <div className="c3-card-head">
                  <div>
                    <div className="c3-badges">
                      {p.roleMatch && <span className="tag-chip tag-mint">Target Role Match</span>}
                      <span className="tag-chip">{p.primaryLanguage}</span>
                      <span className="tag-chip">{p.license === 'MIT' ? 'MIT License' : 'Source Verified'}</span>
                      <span className="tag-chip mono-code">Updated {p.updatedAt}</span>
                    </div>
                    <h3 className="c3-title">
                      <a href={caseStudyHref(p.slug)}>{p.title}</a>
                    </h3>
                    <p className="c3-summary">{p.summary}</p>
                  </div>

                  <div className="c3-cta-group">
                    <a
                      href={buildUtmUrl(p.repoUrl, `c3_github_${p.slug}`, utmEnabled)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary"
                    >
                      GitHub Repository ↗
                    </a>
                    {p.demoUrl && (
                      <a
                        href={buildUtmUrl(p.demoUrl, `c3_demo_${p.slug}`, utmEnabled)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary"
                      >
                        Live Site ↗
                      </a>
                    )}
                    <a href={caseStudyHref(p.slug)} className="btn-ghost">
                      Full Case Study -&gt;
                    </a>
                  </div>
                </div>

                {/* 3 Questions At-A-Glance */}
                <dl className="c3-three-q">
                  <div>
                    <dt className="mono-label">1. Problem Solved</dt>
                    <dd>{p.problemQuestion}</dd>
                  </div>
                  <div>
                    <dt className="mono-label">2. Built &amp; Decided</dt>
                    <dd>{p.builtQuestion}</dd>
                  </div>
                  <div>
                    <dt className="mono-label">3. Result in Action</dt>
                    <dd>{p.resultQuestion}</dd>
                  </div>
                </dl>

                {/* Primary Interactive Product Demo (Precedence: Simulation -> Recorded Video -> Multi-Screenshot Gallery) */}
                <div className="c3-demo-stage">
                  {p.slug === 'algostack' && (
                    <div className="c3-flagship-split">
                      <MediaGallery
                        title={p.title}
                        items={p.gallery}
                        basePath={cleanBase}
                        credit={p.assetCredit}
                      />
                      <AlgoStackSimulation embedded />
                    </div>
                  )}

                  {p.slug === 'nexus-price-bus' && (
                    <div className="c3-sim-grid">
                      <NexusSimulator />
                      {p.gallery.length > 0 && (
                        <MediaGallery
                          title={p.title}
                          items={p.gallery}
                          basePath={cleanBase}
                          credit={p.assetCredit}
                        />
                      )}
                    </div>
                  )}

                  {p.slug === 'vectorsweep' && (
                    <div className="c3-sim-grid">
                      <VectorSweepSimulator />
                      {p.gallery.length > 0 && (
                        <MediaGallery
                          title={p.title}
                          items={p.gallery}
                          basePath={cleanBase}
                          credit={p.assetCredit}
                        />
                      )}
                    </div>
                  )}

                  {p.slug === 'sentitrade' && (
                    <div className="c3-sim-grid">
                      <SentiTradeSimulator />
                      {p.gallery.length > 0 && (
                        <MediaGallery
                          title={p.title}
                          items={p.gallery}
                          basePath={cleanBase}
                          credit={p.assetCredit}
                        />
                      )}
                    </div>
                  )}

                  {p.slug === 'sentinelvault' && (
                    <div className="c3-sim-grid">
                      <SentinelVaultSimulator />
                      {p.gallery.length > 0 && (
                        <MediaGallery
                          title={p.title}
                          items={p.gallery}
                          basePath={cleanBase}
                          credit={p.assetCredit}
                        />
                      )}
                    </div>
                  )}

                  {p.slug === 'khetsetu' && (
                    <div className="c3-sim-grid">
                      <ProjectVideoPlayer
                        id="khetsetu"
                        title={p.title}
                        mp4Src="/videos/khetsetu-walkthrough.mp4"
                        webmSrc="/videos/khetsetu-walkthrough.webm"
                        vttSrc="/videos/khetsetu-walkthrough.vtt"
                        posterSrc="/images/khetsetu-catalogue.webp"
                        basePath={cleanBase}
                      />
                    </div>
                  )}

                  {p.slug === 'gem-vault' && (
                    <div className="c3-flagship-split">
                      <ProjectVideoPlayer
                        id="gem-vault"
                        title={p.title}
                        mp4Src="/videos/gem-vault-walkthrough.mp4"
                        webmSrc="/videos/gem-vault-walkthrough.webm"
                        vttSrc="/videos/gem-vault-walkthrough.vtt"
                        posterSrc="/images/gemvault-inventory.webp"
                        basePath={cleanBase}
                      />
                      <GemVaultMaskSimulator basePath={cleanBase} />
                    </div>
                  )}

                  {p.slug === 'electronics-crm' && (
                    <div className="c3-sim-grid">
                      <ProjectVideoPlayer
                        id="electronics-crm"
                        title={p.title}
                        mp4Src="/videos/electronics-crm-walkthrough.mp4"
                        webmSrc="/videos/electronics-crm-walkthrough.webm"
                        vttSrc="/videos/electronics-crm-walkthrough.vtt"
                        posterSrc="/images/electronics-crm-dashboard.webp"
                        basePath={cleanBase}
                      />
                    </div>
                  )}
                </div>

                {/* Key Technologies & Verified Evidence Footer */}
                <div className="c3-foot">
                  <div className="c3-tech-tags">
                    {p.skillsDemonstrated.map((sk) => (
                      <span key={sk} className="tag-chip">
                        {sk}
                      </span>
                    ))}
                  </div>
                  <div className="mono-code c3-evidence-pill">Evidence: {p.evidenceMetric}</div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <style>{`
        .c3-toolbar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 0.85rem 1.25rem;
          margin-bottom: 1.5rem;
        }
        .c3-filter-tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
        }
        .filter-btn {
          min-height: 40px;
          padding: 0.42rem 0.9rem;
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
        }
        .filter-btn-active {
          background: var(--accent-mint-dim);
          border-color: var(--accent-mint);
          color: var(--accent-mint);
          font-weight: 600;
        }
        .c3-search-wrap {
          flex: 1 1 240px;
          max-width: 340px;
        }
        .c3-search-input {
          width: 100%;
          min-height: 40px;
          padding: 0.45rem 0.85rem;
          border-radius: var(--radius-sm);
          border: 1px solid var(--border-strong);
          background: var(--bg-surface);
          color: var(--text-primary);
          font-size: 0.82rem;
        }
        .c3-stack {
          display: flex;
          flex-direction: column;
          gap: 2rem;
        }
        .c3-card {
          padding: clamp(1.25rem, 2.8vw, 1.85rem);
          display: flex;
          flex-direction: column;
          gap: 1.35rem;
        }
        .c3-card-flagship {
          border-color: var(--accent-mint-border);
        }
        .c3-card-head {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: flex-start;
          gap: 1rem 1.5rem;
        }
        .c3-badges {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
          margin-bottom: 0.55rem;
        }
        .tag-mint {
          border-color: var(--accent-mint-border);
          background: var(--accent-mint-dim);
          color: var(--accent-mint);
          font-weight: 600;
        }
        .c3-title {
          margin: 0 0 0.4rem;
          font-size: clamp(1.35rem, 2.5vw, 1.75rem);
        }
        .c3-title a {
          text-decoration: none;
          color: var(--text-primary);
        }
        .c3-title a:hover {
          color: var(--accent-mint);
        }
        .c3-summary {
          margin: 0;
          max-width: 68ch;
          color: var(--text-secondary);
          font-size: 0.96rem;
        }
        .c3-cta-group {
          display: flex;
          flex-wrap: wrap;
          gap: 0.6rem;
          align-items: center;
        }
        .c3-three-q {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 1rem;
          margin: 0;
          padding: 1rem 1.15rem;
          border-radius: var(--radius-md);
          background: var(--bg-elevated);
          border: 1px solid var(--border-subtle);
        }
        .c3-three-q dt {
          margin-bottom: 0.35rem;
          font-size: 0.72rem;
        }
        .c3-three-q dd {
          margin: 0;
          color: var(--text-secondary);
          font-size: 0.89rem;
          line-height: 1.5;
        }
        .c3-flagship-split {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
          gap: 1.25rem;
          align-items: start;
        }
        .c3-sim-grid {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }
        .c3-foot {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 0.85rem;
          padding-top: 0.9rem;
          border-top: 1px solid var(--border-subtle);
        }
        .c3-tech-tags {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
        }
        .c3-evidence-pill {
          font-size: 0.76rem;
          color: var(--accent-mint);
        }

        /* Shared inner simulator styling */
        :global(.psim-box) {
          display: flex;
          flex-direction: column;
          gap: 0.85rem;
          padding: 1rem;
          border-radius: var(--radius-md);
          background: var(--bg-elevated);
          border: 1px solid var(--border-subtle);
        }
        :global(.psim-row) {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.55rem;
        }
        :global(.psim-btn) {
          min-height: 38px;
          padding: 0.42rem 0.9rem;
          font-size: 0.78rem;
        }
        :global(.psim-chip) {
          margin-left: auto;
          font-size: 0.78rem;
          color: var(--accent-mint);
        }
        :global(.psim-grid-4) {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 0.6rem;
        }
        :global(.psim-chain-row) {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 0.65rem;
        }
        :global(.psim-cell) {
          padding: 0.65rem 0.75rem;
          border-radius: var(--radius-sm);
          background: var(--bg-surface);
          border: 1px solid var(--border-subtle);
          display: flex;
          flex-direction: column;
          gap: 0.2rem;
          font-size: 0.74rem;
        }
        :global(.psim-cell.is-hit) {
          border-color: var(--accent-mint);
          background: var(--accent-mint-dim);
        }
        :global(.psim-cell.is-broken) {
          border-color: var(--accent-danger);
          background: var(--accent-danger-dim);
        }
        :global(.psim-preview-img) {
          width: 100%;
          height: auto;
          border-radius: var(--radius-sm);
          border: 1px solid var(--border-subtle);
        }

        @media (max-width: 980px) {
          .c3-three-q,
          .c3-flagship-split {
            grid-template-columns: minmax(0, 1fr);
          }
          :global(.psim-grid-4) {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          :global(.psim-chain-row) {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>
    </div>
  );
}
