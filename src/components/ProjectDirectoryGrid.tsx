import { useState } from 'react';
import { SchematicGraphic, type DiagramKind } from './SchematicGraphic';

export interface ProjectCardData {
  slug: string;
  title: string;
  summary: string;
  categories: string[];
  primaryLanguage: string;
  license: string;
  repoUrl: string;
  demoUrl?: string;
  demoLabel?: string;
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
}

const CATEGORIES = [
  'All projects',
  'Real-Time Systems',
  'IPC & Data',
  'Vectorized Compute',
  'NLP & Security',
  'Full-Stack Apps',
] as const;

export default function ProjectDirectoryGrid({
  projects,
  basePath,
}: {
  projects: ProjectCardData[];
  basePath: string;
}) {
  const [selected, setSelected] = useState<string>('All projects');

  const visible =
    selected === 'All projects'
      ? projects
      : projects.filter((p) => p.categories.includes(selected));

  const projectHref = (slug: string) =>
    `${basePath.replace(/\/$/, '')}/projects/${slug}/`;

  const assetSrc = (src: string) =>
    `${basePath.replace(/\/$/, '')}${src.startsWith('/') ? src : `/${src}`}`;

  return (
    <div className="directory-wrap">
      <div className="filter-bar" role="group" aria-label="Filter projects by domain">
        {CATEGORIES.map((cat) => {
          const isCurrent = selected === cat;
          return (
            <button
              key={cat}
              type="button"
              className={`filter-btn ${isCurrent ? 'filter-btn-active' : ''}`}
              aria-pressed={isCurrent}
              onClick={() => setSelected(cat)}
            >
              {cat}
            </button>
          );
        })}
        {selected !== 'All projects' && (
          <button
            type="button"
            className="filter-reset"
            onClick={() => setSelected('All projects')}
          >
            Reset filter
          </button>
        )}
      </div>

      <p className="filter-count mono-code" aria-live="polite">
        Showing {visible.length} of {projects.length} verified repositories
        {selected !== 'All projects' ? ` in "${selected}"` : ''}.
      </p>

      <div className="projects-grid">
        {visible.map((p) => (
          <article key={p.slug} className="project-card">
            <a href={projectHref(p.slug)} className="card-visual-link">
              {p.visual.kind === 'screenshot' && p.visual.src ? (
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

            <div className="card-body">
              <div className="card-top-meta mono-code">
                <span>{p.primaryLanguage}</span>
                <span>{p.license === 'MIT' ? 'MIT License' : 'See repository'}</span>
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
                <a href={projectHref(p.slug)} className="action-link action-primary">
                  Read case study -&gt;
                </a>
                <a
                  href={p.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="action-link"
                >
                  Source
                </a>
                {p.demoUrl && (
                  <a
                    href={p.demoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="action-link"
                  >
                    Live demo
                  </a>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>

      <style>{`
        .filter-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.55rem;
          margin-bottom: 0.85rem;
        }
        .filter-btn,
        .filter-reset {
          min-height: 40px;
          padding: 0.45rem 0.9rem;
          border-radius: var(--radius-sm);
          background: var(--bg-surface);
          border: 1px solid var(--border-subtle);
          color: var(--text-secondary);
          font-family: var(--font-mono);
          font-size: 0.8rem;
          cursor: pointer;
          transition: border-color 160ms ease, color 160ms ease, background-color 160ms ease;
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
        .filter-reset {
          border-color: var(--accent-amber-border);
          color: var(--accent-amber-soft);
        }
        .filter-count {
          margin: 0 0 1.5rem;
          color: var(--text-muted);
          font-size: 0.8rem;
        }
        .projects-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 1.5rem;
        }
        .project-card {
          display: flex;
          flex-direction: column;
          border-radius: var(--radius-lg);
          background: var(--bg-surface);
          border: 1px solid var(--border-subtle);
          overflow: hidden;
          transition: border-color 180ms ease;
        }
        .project-card:hover {
          border-color: var(--border-strong);
        }
        .card-visual-link {
          display: block;
          background: var(--bg-code);
          border-bottom: 1px solid var(--border-subtle);
        }
        .card-img,
        .schematic-svg {
          width: 100%;
          height: auto;
          aspect-ratio: 16 / 10;
          object-fit: cover;
        }
        .schematic-svg {
          object-fit: contain;
          aspect-ratio: 640 / 380;
        }
        .card-body {
          display: flex;
          flex-direction: column;
          flex: 1;
          padding: 1.25rem;
        }
        .card-top-meta {
          display: flex;
          justify-content: space-between;
          gap: 0.75rem;
          font-size: 0.74rem;
          color: var(--text-muted);
          margin-bottom: 0.45rem;
        }
        .card-title {
          margin: 0 0 0.5rem;
          font-size: 1.25rem;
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
        }
        .card-tags {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
          margin-bottom: 1.15rem;
        }
        .card-actions {
          margin-top: auto;
          display: flex;
          flex-wrap: wrap;
          gap: 1rem;
          padding-top: 0.85rem;
          border-top: 1px solid var(--border-subtle);
          font-family: var(--font-mono);
          font-size: 0.82rem;
        }
        .action-link {
          color: var(--text-secondary);
          text-decoration: none;
        }
        .action-primary {
          color: var(--accent-mint);
          font-weight: 600;
        }
        .action-link:hover {
          text-decoration: underline;
          color: var(--accent-mint);
        }
        @media (max-width: 820px) {
          .projects-grid {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>
    </div>
  );
}
