import { useEffect, useState } from 'react';
import { buildUtmUrl } from '../config/site';
import AlgoStackSimulation from './AlgoStackSimulation';
import MediaGallery, { type GalleryImageItem } from './MediaGallery';
import ProjectVideoPlayer from './ProjectVideoPlayer';
import { SchematicGraphic, type DiagramKind } from './SchematicGraphic';
import KhetSetuLivePanel from './apps/KhetSetuLivePanel';
import GemVaultLivePanel from './apps/GemVaultLivePanel';
import ElectronicsCrmLivePanel from './apps/ElectronicsCrmLivePanel';
import {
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
  blueprintOnly: boolean;
  summary: string;
  problemQuestion: string;
  builtQuestion: string;
  resultQuestion: string;
  whatItDoes: string[];
  whatItDoesNotDo: string[];
  verificationSummary: string;
  evidenceMetric: string;
  categories: string[];
  primaryLanguage: string;
  license: string;
  updatedAt: string;
  repoUrl: string;
  liveSiteUrl?: string;
  skillsDemonstrated: string[];
  video?: {
    mp4: string;
    webm: string;
    vtt: string;
    poster: string;
    durationLabel: string;
    caption: string;
  };
  visual: {
    kind: 'screenshot' | 'diagram';
    diagramType?: DiagramKind;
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
  'All Systems',
  'Role Match: Python & Systems',
  'Live Interactive Apps',
  'IPC & Compute',
  'Client & Commercial',
] as const;

export default function ChapterThreeShowcase({
  projects,
  basePath,
}: {
  projects: ChapterThreeProject[];
  basePath: string;
}) {
  const cleanBase = basePath.replace(/\/$/, '');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All Systems');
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
      filter === 'Live Interactive Apps' &&
      !['khetsetu', 'gem-vault', 'electronics-crm', 'algostack', 'om-dehlii-darbar-pos'].includes(p.slug)
    ) {
      return false;
    }
    if (
      filter === 'IPC & Compute' &&
      !p.categories.some((c) => c === 'IPC & Data' || c === 'Vectorized Compute' || c === 'Real-Time Systems')
    ) {
      return false;
    }
    if (
      filter === 'Client & Commercial' &&
      !['gem-vault', 'electronics-crm', 'khetsetu', 'om-dehlii-darbar-pos', 'om-dehlii-darbar-website'].includes(p.slug)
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
        <div className="c3-filter-tabs" role="group" aria-label="Filter projects">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              className={`filter-btn ${filter === f ? 'filter-btn-active' : ''}`}
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
            >
              {f === 'All Systems' ? `All ${projects.length} Systems` : f}
            </button>
          ))}
        </div>

        <div className="c3-search-wrap">
          <label htmlFor="c3-search-input" className="sr-only">
            Filter project showcase
          </label>
          <input
            id="c3-search-input"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter systems or stack..."
            className="c3-search-input mono-code"
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="status-banner is-error" role="alert">
          <span>
            No systems match <code>{search}</code> under {filter}.
          </span>
          <button
            type="button"
            className="btn-danger"
            onClick={() => {
              setFilter('All Systems');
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
            const repoHref = buildUtmUrl(p.repoUrl, `c3_github_${p.slug}`, utmEnabled);
            const siteHref = p.liveSiteUrl ? buildUtmUrl(p.liveSiteUrl, `c3_site_${p.slug}`, utmEnabled) : undefined;

            return (
              <article
                key={p.slug}
                id={`project-${p.slug}`}
                data-cursor-id={`System // ${p.title}`}
                className={`c3-card project-card surface-card ${isFlagship ? 'c3-card-flagship' : ''} ${p.blueprintOnly ? 'c3-card-blueprint' : ''}`}
              >
                <div className="c3-card-head">
                  <div>
                    <div className="c3-badges">
                      {isFlagship && <span className="tag-chip tag-mint">Flagship System</span>}
                      {!isFlagship && p.roleMatch && <span className="tag-chip tag-mint">Python &amp; Systems</span>}
                      {p.blueprintOnly && <span className="tag-chip tag-amber-chip">Blueprint Only (0 Source Files)</span>}
                      <span className="tag-chip">{p.primaryLanguage}</span>
                      <span className="tag-chip mono-code">{p.evidenceMetric}</span>
                    </div>
                    <h3 className="c3-title">
                      <a href={caseStudyHref(p.slug)}>{p.title}</a>
                    </h3>
                    <p className="c3-summary">{p.summary}</p>
                  </div>

                  <div className="c3-cta-group">
                    {siteHref && <a href={siteHref} target="_blank" rel="noopener noreferrer" className="btn-primary">Live website</a>}
                    <a
                      href={repoHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={siteHref ? 'btn-secondary' : 'btn-primary'}
                    >
                      GitHub repository
                    </a>
                    <a href={caseStudyHref(p.slug)} className="btn-ghost">
                      Case study
                    </a>
                  </div>
                </div>

                {/* Primary Embedded Working Application or Interactive System Runner */}
                <div className="c3-demo-stage">
                  {p.slug === 'algostack' && <AlgoStackSimulation embedded />}
                  {p.slug === 'khetsetu' && <KhetSetuLivePanel repoUrl={repoHref} />}
                  {p.slug === 'gem-vault' && <GemVaultLivePanel repoUrl={repoHref} />}
                  {p.slug === 'electronics-crm' && <ElectronicsCrmLivePanel repoUrl={repoHref} />}
                  {p.slug === 'nexus-price-bus' && <NexusSimulator />}
                  {p.slug === 'vectorsweep' && <VectorSweepSimulator />}
                  {p.slug === 'sentitrade' && <SentiTradeSimulator />}
                  {p.slug === 'sentinelvault' && <SentinelVaultSimulator />}
                  {p.blueprintOnly && p.visual.diagramType && (
                    <SchematicGraphic type={p.visual.diagramType} alt={p.visual.alt} />
                  )}
                </div>

                {/* Real-Time Video Capture & High-DPI Gallery */}
                {(p.video || p.gallery.length > 0) && (
                  <div className="c3-media-block">
                    {p.video && (
                      <div className="c3-video-box">
                        <div className="c3-media-header mono-code">
                          <span className="c3-media-pill">REAL-TIME DEMO ({p.video.durationLabel})</span>
                          <span>{p.video.caption}</span>
                        </div>
                        <ProjectVideoPlayer
                          id={p.slug}
                          title={p.title}
                          mp4Src={p.video.mp4}
                          webmSrc={p.video.webm}
                          vttSrc={p.video.vtt}
                          posterSrc={p.video.poster}
                          basePath={cleanBase}
                        />
                      </div>
                    )}

                    {p.gallery.length > 0 && (
                      <details className="c3-gallery-drawer" open={p.slug === 'algostack' || p.slug === 'om-dehlii-darbar-pos' || p.slug === 'sentinelvault'}>
                        <summary className="mono-code c3-details-summary">
                          Inspect {p.gallery.length} High-DPI 1440×900 Verification Screenshots ({p.gallery.map((g) => g.label).join(' · ')})
                        </summary>
                        <div className="c3-gallery-inner">
                          <MediaGallery
                            title={p.title}
                            items={p.gallery}
                            basePath={cleanBase}
                            credit={p.assetCredit}
                          />
                        </div>
                      </details>
                    )}
                  </div>
                )}

                {/* Brutally Honest Engineering Scope: What It Does vs What It Doesn't Do */}
                <div className="c3-scope-grid">
                  <div className="scope-col scope-does">
                    <div className="mono-label scope-hdr-does">WHAT IT ACTUALLY DOES</div>
                    <ul>
                      {p.whatItDoes.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="scope-col scope-doesnt">
                    <div className="mono-label scope-hdr-doesnt">WHAT IT DOESN&apos;T DO / LIMITS</div>
                    <ul>
                      {p.whatItDoesNotDo.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Verification verdict & implementation breakdown */}
                <details className="c3-details">
                  <summary className="mono-code c3-details-summary">
                    Verification ledger &amp; stack ({p.skillsDemonstrated.slice(0, 4).join(' · ')})
                  </summary>
                  <div className="c3-details-body">
                    <p>
                      <strong>Audit result:</strong> {p.verificationSummary}
                    </p>
                    <p>
                      <strong>Problem:</strong> {p.problemQuestion}
                    </p>
                    <p>
                      <strong>Decision:</strong> {p.builtQuestion}
                    </p>
                    <p>
                      <strong>Architecture:</strong> {p.resultQuestion}
                    </p>
                  </div>
                </details>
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
          gap: 0.75rem 1rem;
          margin-bottom: 1.25rem;
        }
        .c3-filter-tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
        }
        .filter-btn {
          min-height: 36px;
          padding: 0.35rem 0.8rem;
          border-radius: var(--radius-sm);
          background: var(--bg-surface);
          border: 1px solid var(--border-subtle);
          color: var(--text-secondary);
          font-family: var(--font-mono);
          font-size: 0.76rem;
          cursor: pointer;
          transition: all 150ms ease;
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
          flex: 1 1 210px;
          max-width: 280px;
        }
        .c3-search-input {
          width: 100%;
          min-height: 36px;
          padding: 0.38rem 0.8rem;
          border-radius: var(--radius-sm);
          border: 1px solid var(--border-strong);
          background: var(--bg-surface);
          color: var(--text-primary);
          font-size: 0.8rem;
        }
        .c3-stack {
          display: flex;
          flex-direction: column;
          gap: 1.35rem;
        }
        .c3-card {
          padding: clamp(1rem, 2.2vw, 1.45rem);
          display: flex;
          flex-direction: column;
          gap: 0.9rem;
        }
        .c3-card-flagship {
          border-color: var(--accent-mint-border);
        }
        .c3-card-head {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: flex-start;
          gap: 0.8rem;
        }
        .c3-badges {
          display: flex;
          flex-wrap: wrap;
          gap: 0.4rem;
          margin-bottom: 0.4rem;
        }
        .c3-title {
          margin: 0;
          font-size: clamp(1.18rem, 2vw, 1.45rem);
          letter-spacing: -0.02em;
        }
        .c3-title a {
          text-decoration: none;
        }
        .c3-title a:hover {
          color: var(--accent-mint);
        }
        .c3-summary {
          margin: 0.28rem 0 0;
          color: var(--text-secondary);
          font-size: 0.92rem;
          max-width: 62ch;
        }
        .c3-cta-group {
          display: flex;
          flex-wrap: wrap;
          gap: 0.48rem;
          align-items: center;
        }
        .c3-algostack-split {
          display: flex;
          flex-direction: column;
          gap: 0.85rem;
        }
        .c3-card-blueprint {
          border-style: dashed;
          border-color: var(--accent-amber-border);
        }
        .tag-amber-chip {
          color: var(--accent-amber-soft);
          border-color: var(--accent-amber-border);
          background: var(--accent-amber-dim);
        }
        .c3-media-block {
          display: flex;
          flex-direction: column;
          gap: 0.7rem;
        }
        .c3-video-box {
          display: flex;
          flex-direction: column;
          gap: 0.45rem;
        }
        .c3-media-header {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.5rem;
          font-size: 0.74rem;
          color: var(--text-secondary);
        }
        .c3-media-pill {
          padding: 0.14rem 0.45rem;
          border-radius: 4px;
          background: var(--accent-mint-dim);
          border: 1px solid var(--accent-mint-border);
          color: var(--accent-mint);
          font-weight: 600;
          font-size: 0.68rem;
        }
        .c3-gallery-drawer {
          border: 1px solid var(--border-subtle);
          border-radius: var(--radius-sm);
          padding: 0.55rem 0.75rem;
          background: var(--bg-elevated);
        }
        .c3-gallery-inner {
          margin-top: 0.65rem;
        }
        .c3-scope-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0.7rem;
        }
        .scope-col {
          padding: 0.75rem 0.85rem;
          border-radius: var(--radius-sm);
          background: var(--bg-elevated);
          border: 1px solid var(--border-subtle);
        }
        .scope-does {
          border-color: var(--accent-mint-border);
        }
        .scope-doesnt {
          border-color: var(--accent-amber-border);
          background: var(--accent-amber-dim);
        }
        .scope-hdr-does {
          color: var(--accent-mint);
          font-size: 0.68rem;
        }
        .scope-hdr-doesnt {
          color: var(--accent-amber-soft);
          font-size: 0.68rem;
        }
        .scope-col ul {
          margin: 0.4rem 0 0;
          padding-left: 1.05rem;
          display: grid;
          gap: 0.3rem;
          font-size: 0.8rem;
          line-height: 1.45;
          color: var(--text-secondary);
        }
        @media (max-width: 720px) {
          .c3-scope-grid {
            grid-template-columns: minmax(0, 1fr);
          }
        }
        .c3-details {
          border-top: 1px solid var(--border-subtle);
          padding-top: 0.65rem;
        }
        .c3-details-summary {
          cursor: pointer;
          font-size: 0.76rem;
          color: var(--text-muted);
          list-style-position: inside;
        }
        .c3-details-summary:hover {
          color: var(--accent-mint);
        }
        .c3-details-body {
          margin-top: 0.6rem;
          display: grid;
          gap: 0.4rem;
          font-size: 0.84rem;
          color: var(--text-secondary);
        }
        .c3-details-body p {
          margin: 0;
        }

        :global(.psim-box) {
          display: flex;
          flex-direction: column;
          gap: 0.8rem;
          padding: 0.9rem;
          border-radius: var(--radius-md);
          background: var(--bg-elevated);
          border: 1px solid var(--border-subtle);
        }
        :global(.psim-row) {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.5rem;
        }
        :global(.psim-btn) {
          min-height: 36px;
          padding: 0.36rem 0.82rem;
          font-size: 0.76rem;
        }
        :global(.psim-chip) {
          margin-left: auto;
          font-size: 0.76rem;
          color: var(--accent-mint);
        }
        :global(.psim-grid-4) {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 0.5rem;
        }
        :global(.psim-chain-row) {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 0.55rem;
        }
        :global(.psim-cell) {
          padding: 0.58rem 0.68rem;
          border-radius: var(--radius-sm);
          background: var(--bg-surface);
          border: 1px solid var(--border-subtle);
          display: flex;
          flex-direction: column;
          gap: 0.18rem;
          font-size: 0.72rem;
        }
        :global(.psim-cell.is-hit) {
          border-color: var(--accent-mint);
          background: var(--accent-mint-dim);
        }
        :global(.psim-cell.is-broken) {
          border-color: var(--accent-danger);
          background: var(--accent-danger-dim);
        }
        @media (max-width: 720px) {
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
