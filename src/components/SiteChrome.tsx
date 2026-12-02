import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { RESUME_URL, SITE_META, buildUtmUrl } from '../config/site';
import { FAQ_ITEMS } from '../data/faq';
import { copyToClipboard, emitToast } from '../utils/clipboard';

export interface SearchProjectEntry {
  slug: string;
  title: string;
  summary: string;
  categories: string[];
  primaryLanguage: string;
  skills: string[];
  updatedAt: string;
}

interface SiteChromeProps {
  basePath: string;
  projects: SearchProjectEntry[];
}

interface ToastMessage {
  id: number;
  message: string;
  kind: 'success' | 'error' | 'warning';
}

export default function SiteChrome({ basePath, projects }: SiteChromeProps) {
  const cleanBase = basePath.replace(/\/$/, '');

  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);

  const [contactOpen, setContactOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const [consentState, setConsentState] = useState<'unset' | 'accepted' | 'essential'>('unset');
  const [utmEnabled, setUtmEnabled] = useState(true);
  const [showBackTop, setShowBackTop] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Contact form state (Features #3, #19 Error, #20 Success)
  const [cName, setCName] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cMessage, setCMessage] = useState('');
  const [cError, setCError] = useState('');
  const [cSuccess, setCSuccess] = useState('');

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const syncUtmLinks = (enabled: boolean) => {
    document.querySelectorAll<HTMLAnchorElement>('a[data-utm-tag]').forEach((a) => {
      const raw = a.dataset.rawHref || a.getAttribute('href') || '';
      if (!a.dataset.rawHref && raw) a.dataset.rawHref = raw;
      const tag = a.dataset.utmTag || 'cta';
      if (a.dataset.rawHref) {
        a.setAttribute('href', buildUtmUrl(a.dataset.rawHref, tag, enabled));
      }
    });
  };

  useEffect(() => {
    // 1. Sync initial Theme, Cookie Consent, UTM preference
    try {
      const savedTheme = localStorage.getItem('ridhaant-theme');
      const resolved = savedTheme === 'light' ? 'light' : 'dark';
      setTheme(resolved);
      document.documentElement.dataset.theme = resolved;
      const themeBtn = document.getElementById('theme-toggle-btn');
      if (themeBtn) {
        themeBtn.setAttribute('aria-pressed', resolved === 'light' ? 'true' : 'false');
        const label = themeBtn.querySelector('.theme-label');
        if (label) label.textContent = resolved === 'light' ? 'Light' : 'Dark';
      }

      const savedConsent = localStorage.getItem('ridhaant-consent');
      if (savedConsent === 'accepted' || savedConsent === 'essential') {
        setConsentState(savedConsent);
      } else {
        setConsentState('unset');
      }

      const utmOk = localStorage.getItem('ridhaant-utm') !== 'off';
      setUtmEnabled(utmOk);
      syncUtmLinks(utmOk);
    } catch {
      setConsentState('unset');
    }

    // 2. Scroll Progress Bar + Sticky Header Shrink + Back-to-Top visibility
    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const y = window.scrollY;
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const ratio = Math.max(0, Math.min(1, y / max));
        document.documentElement.style.setProperty('--scroll-progress', ratio.toFixed(4));

        const header = document.querySelector('.site-header');
        if (header) header.classList.toggle('is-scrolled', y > 28);

        setShowBackTop(y > 420);
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    // 3. Global Header / Footer Button Bindings
    const onThemeClick = () => {
      setTheme((prev) => {
        const next = prev === 'dark' ? 'light' : 'dark';
        document.documentElement.dataset.theme = next;
        try {
          localStorage.setItem('ridhaant-theme', next);
        } catch {}
        const themeBtn = document.getElementById('theme-toggle-btn');
        if (themeBtn) {
          themeBtn.setAttribute('aria-pressed', next === 'light' ? 'true' : 'false');
          const label = themeBtn.querySelector('.theme-label');
          if (label) label.textContent = next === 'light' ? 'Light' : 'Dark';
        }
        emitToast(`Switched to ${next === 'light' ? 'Light editorial' : 'Dark System Trace'} theme.`, 'success');
        return next;
      });
    };

    const onSearchOpenClick = () => setSearchOpen(true);
    const onContactOpenClick = (e: Event) => {
      e.preventDefault();
      setContactOpen(true);
    };
    const onMobileClick = () => setMobileOpen((p) => !p);
    const onPrefsOpenClick = () => setConfirmResetOpen(true);

    const themeBtn = document.getElementById('theme-toggle-btn');
    const searchBtn = document.getElementById('search-trigger-btn');
    const mobileBtn = document.getElementById('mobile-menu-btn');
    const contactBtns = Array.from(document.querySelectorAll('[data-open-contact="true"]'));
    const resetBtns = Array.from(document.querySelectorAll('[data-open-reset="true"]'));

    themeBtn?.addEventListener('click', onThemeClick);
    searchBtn?.addEventListener('click', onSearchOpenClick);
    mobileBtn?.addEventListener('click', onMobileClick);
    contactBtns.forEach((b) => b.addEventListener('click', onContactOpenClick));
    resetBtns.forEach((b) => b.addEventListener('click', onPrefsOpenClick));

    // 4. Keyboard shortcuts (Ctrl+K / Cmd+K + Escape)
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setContactOpen(false);
        setMobileOpen(false);
        setConfirmResetOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    // 5. Global Toast Listener
    const onToast = (e: Event) => {
      const detail = (e as CustomEvent).detail as { message: string; kind: 'success' | 'error' | 'warning' };
      if (!detail?.message) return;
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-2), { id, message: detail.message, kind: detail.kind || 'success' }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    };
    window.addEventListener('portfolio:toast', onToast);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('portfolio:toast', onToast);
      themeBtn?.removeEventListener('click', onThemeClick);
      searchBtn?.removeEventListener('click', onSearchOpenClick);
      mobileBtn?.removeEventListener('click', onMobileClick);
      contactBtns.forEach((b) => b.removeEventListener('click', onContactOpenClick));
      resetBtns.forEach((b) => b.removeEventListener('click', onPrefsOpenClick));
    };
  }, []);

  useEffect(() => {
    const mobileBtn = document.getElementById('mobile-menu-btn');
    if (mobileBtn) mobileBtn.setAttribute('aria-expanded', mobileOpen ? 'true' : 'false');
  }, [mobileOpen]);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 30);
    }
  }, [searchOpen]);

  const handleConsent = (choice: 'accepted' | 'essential') => {
    const utmOn = choice === 'accepted';
    setConsentState(choice);
    setUtmEnabled(utmOn);
    try {
      localStorage.setItem('ridhaant-consent', choice);
      localStorage.setItem('ridhaant-utm', utmOn ? 'on' : 'off');
    } catch {}
    syncUtmLinks(utmOn);
    window.dispatchEvent(new CustomEvent('portfolio:consent-change'));
    emitToast(
      choice === 'accepted'
        ? 'Local preferences & attribution tags enabled.'
        : 'Essential local mode active — UTM attribution stripped from outbound links.',
      'success',
    );
  };

  const handleSearchInput = (val: string) => {
    setSearchQuery(val);
    setSearchLoading(true);
    window.setTimeout(() => setSearchLoading(false), 160);
  };

  const q = searchQuery.trim().toLowerCase();
  const projectMatches = projects.filter((p) => {
    if (!q) return true;
    const text = `${p.title} ${p.summary} ${p.primaryLanguage} ${p.categories.join(' ')} ${p.skills.join(' ')}`.toLowerCase();
    return text.includes(q);
  });
  const faqMatches = q
    ? FAQ_ITEMS.filter((f) => `${f.question} ${f.answer} ${f.codeRef}`.toLowerCase().includes(q))
    : [];

  const handleContactSubmit = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCError('');
    setCSuccess('');
    if (cName.trim().length < 2) {
      setCError('Please enter your name or organization (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cEmail.trim())) {
      setCError('Please enter a valid email address so Ridhaant can reply.');
      return;
    }
    if (cMessage.trim().length < 10) {
      setCError('Please include a short note about the engineering role or system inquiry (10+ characters).');
      return;
    }
    const formatted = `Hi Ridhaant,\n\nFrom: ${cName.trim()} (${cEmail.trim()})\n\n${cMessage.trim()}`;
    copyToClipboard(formatted, 'contact draft');
    setCSuccess(
      `Draft validated and copied to clipboard. Use the direct email link below to open your mail client for ${SITE_META.email}.`,
    );
    emitToast('Inquiry draft verified and copied to clipboard.', 'success');
  };

  const handleConfirmReset = () => {
    try {
      localStorage.removeItem('ridhaant-theme');
      localStorage.removeItem('ridhaant-reduce-motion');
      localStorage.removeItem('ridhaant-consent');
      localStorage.removeItem('ridhaant-utm');
    } catch {}
    document.documentElement.dataset.theme = 'dark';
    document.documentElement.dataset.reduceMotion = 'false';
    setTheme('dark');
    setConsentState('unset');
    setUtmEnabled(true);
    syncUtmLinks(true);
    const themeBtn = document.getElementById('theme-toggle-btn');
    if (themeBtn) {
      themeBtn.setAttribute('aria-pressed', 'false');
      const label = themeBtn.querySelector('.theme-label');
      if (label) label.textContent = 'Dark';
    }
    const motionBtn = document.getElementById('reduce-motion-btn');
    if (motionBtn) {
      motionBtn.setAttribute('aria-pressed', 'false');
      motionBtn.textContent = 'Reduce motion: Off';
    }
    window.dispatchEvent(new CustomEvent('portfolio-motion-change', { detail: { reduced: false } }));
    window.dispatchEvent(new CustomEvent('portfolio:consent-change'));
    setConfirmResetOpen(false);
    emitToast('All local preferences reset to default System Trace settings.', 'success');
  };

  const scrollToTop = () => {
    const reduced =
      document.documentElement.dataset.reduceMotion === 'true' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  };

  const toggleThemeDirect = () => {
    document.getElementById('theme-toggle-btn')?.click();
  };

  return (
    <>
      {/* Feature 1: Site Search Modal */}
      {searchOpen && (
        <div
          className="chrome-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Search portfolio projects, skills, and FAQs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
        >
          <div className="chrome-modal-card chrome-search-modal">
            <div className="chrome-modal-head">
              <span className="mono-label">SITE SEARCH // SYSTEMS, SKILLS &amp; FAQ</span>
              <button type="button" className="btn-ghost" onClick={() => setSearchOpen(false)}>
                Close (Esc)
              </button>
            </div>
            <div className="chrome-search-input-wrap">
              <label htmlFor="global-site-search" className="sr-only">
                Search portfolio
              </label>
              <input
                ref={searchInputRef}
                id="global-site-search"
                type="search"
                value={searchQuery}
                onChange={(e) => handleSearchInput(e.target.value)}
                placeholder="Search ZeroMQ, Numba, TOTP, AlgoStack, PostgreSQL, GST..."
                className="chrome-search-input mono-code"
              />
            </div>

            <div className="chrome-search-results">
              {searchLoading ? (
                <div className="chrome-search-skeletons" aria-label="Searching">
                  <div className="skeleton-pulse" style={{ height: '54px' }} />
                  <div className="skeleton-pulse" style={{ height: '54px' }} />
                  <div className="skeleton-pulse" style={{ height: '54px' }} />
                </div>
              ) : projectMatches.length === 0 && faqMatches.length === 0 ? (
                <div className="status-banner is-error" role="alert">
                  <div>
                    <strong>Zero matches</strong> for <code>{searchQuery}</code> across repository case studies or technical FAQs.
                  </div>
                  <button type="button" className="btn-danger" onClick={() => setSearchQuery('')}>
                    Reset query
                  </button>
                </div>
              ) : (
                <>
                  {projectMatches.length > 0 && (
                    <div className="search-group">
                      <p className="mono-code search-group-title">
                        REPOSITORIES ({projectMatches.length})
                      </p>
                      <ul className="search-result-list">
                        {projectMatches.map((p) => (
                          <li key={p.slug}>
                            <a
                              href={`${cleanBase}/projects/${p.slug}/`}
                              className="search-result-item"
                              onClick={() => setSearchOpen(false)}
                            >
                              <div>
                                <strong>{p.title}</strong>
                                <span className="mono-code search-lang">{p.primaryLanguage}</span>
                              </div>
                              <p>{p.summary}</p>
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {faqMatches.length > 0 && (
                    <div className="search-group">
                      <p className="mono-code search-group-title">TECHNICAL FAQ ({faqMatches.length})</p>
                      <ul className="search-result-list">
                        {faqMatches.map((f) => (
                          <li key={f.id}>
                            <a
                              href={`${cleanBase}/#faq`}
                              className="search-result-item"
                              onClick={() => setSearchOpen(false)}
                            >
                              <strong>{f.question}</strong>
                              <p>{f.answer}</p>
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Feature 3: Contact Quick Drawer Modal */}
      {contactOpen && (
        <div
          className="chrome-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Contact Ridhaant Thackur"
          onClick={(e) => {
            if (e.target === e.currentTarget) setContactOpen(false);
          }}
        >
          <div className="chrome-modal-card chrome-contact-modal">
            <div className="chrome-modal-head">
              <span className="mono-label">DIRECT ENGINEER CONTACT</span>
              <button type="button" className="btn-ghost" onClick={() => setContactOpen(false)}>
                Close (Esc)
              </button>
            </div>

            <div className="chrome-contact-body">
              <h2 className="chrome-modal-title">Get in touch with {SITE_META.author}</h2>
              <p className="prose-measure">
                {SITE_META.education} · {SITE_META.credential}. Available for backend, systems, and full-stack software engineering interviews.
              </p>

              <div className="contact-quick-pills">
                <button
                  type="button"
                  className="copy-btn"
                  onClick={() => copyToClipboard(SITE_META.email, 'email address')}
                >
                  Copy {SITE_META.email}
                </button>
                <button
                  type="button"
                  className="copy-btn"
                  onClick={() => copyToClipboard(SITE_META.phoneDisplay, 'phone / WhatsApp')}
                >
                  Copy {SITE_META.phoneDisplay}
                </button>
                <a
                  href={buildUtmUrl(SITE_META.githubUrl, 'contact_modal_github', utmEnabled)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-ghost"
                >
                  GitHub ↗
                </a>
                <a
                  href={buildUtmUrl(SITE_META.linkedinUrl, 'contact_modal_linkedin', utmEnabled)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-ghost"
                >
                  LinkedIn ↗
                </a>
              </div>

              <form onSubmit={handleContactSubmit} noValidate className="contact-drawer-form">
                <div className="contact-form-row">
                  <div>
                    <label htmlFor="contact-name" className="mono-code field-label">
                      Your Name / Team
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      value={cName}
                      onChange={(e) => setCName(e.target.value)}
                      placeholder="e.g. Engineering Hiring Lead"
                      className="vault-input"
                      aria-invalid={Boolean(cError && cName.trim().length < 2)}
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-email" className="mono-code field-label">
                      Work Email
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      value={cEmail}
                      onChange={(e) => setCEmail(e.target.value)}
                      placeholder="name@company.com"
                      className="vault-input"
                      aria-invalid={Boolean(cError && !cEmail.includes('@'))}
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="contact-msg" className="mono-code field-label">
                    Role or Technical Discussion Topic
                  </label>
                  <textarea
                    id="contact-msg"
                    rows={3}
                    value={cMessage}
                    onChange={(e) => setCMessage(e.target.value)}
                    placeholder="Questions about AlgoStack, ZeroMQ architecture, or interview availability..."
                    className="vault-input"
                  />
                </div>

                {cError && (
                  <div className="status-banner is-error" role="alert">
                    <span>{cError}</span>
                  </div>
                )}

                {cSuccess && (
                  <div className="status-banner is-success" role="status">
                    <span>{cSuccess}</span>
                    <a
                      href={`mailto:${SITE_META.email}?subject=${encodeURIComponent(`Engineering Inquiry from ${cName}`)}&body=${encodeURIComponent(cMessage)}`}
                      className="btn-primary"
                    >
                      Open Mail App -&gt;
                    </a>
                  </div>
                )}

                <div className="contact-form-actions">
                  <button type="submit" className="btn-primary">
                    Validate &amp; Copy Draft
                  </button>
                  <a href={`mailto:${SITE_META.email}`} className="btn-secondary">
                    Direct Email Client
                  </a>
                  <a href={SITE_META.phoneHref} className="btn-secondary">Call {SITE_META.phoneDisplay}</a>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Feature 10: Responsive Mobile Drawer */}
      {mobileOpen && (
        <div
          className="mobile-drawer-backdrop chrome-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <div className="mobile-drawer">
            <div className="mobile-drawer-head">
              <span className="mono-label">NAVIGATION</span>
              <button type="button" className="btn-ghost" onClick={() => setMobileOpen(false)}>
                Close ✕
              </button>
            </div>
            <nav className="mobile-nav-list" aria-label="Mobile menu links">
              <a href={`${cleanBase}/#meet-me`} onClick={() => setMobileOpen(false)}>
                01. Meet Me (Workshop)
              </a>
              <a href={`${cleanBase}/#how-i-think`} onClick={() => setMobileOpen(false)}>
                02. See How I Think (3D)
              </a>
              <a href={`${cleanBase}/#projects`} onClick={() => setMobileOpen(false)}>
                03. Watch Projects Work
              </a>
              <a href={`${cleanBase}/#contact`} onClick={() => setMobileOpen(false)}>
                04. Get in Touch
              </a>
              <a href={`${cleanBase}/projects/`} onClick={() => setMobileOpen(false)}>
                All Case Studies Directory
              </a>
              <a href={`${cleanBase}${RESUME_URL}`} target="_blank" rel="noopener" onClick={() => setMobileOpen(false)}>
                Résumé
              </a>
            </nav>
            <div className="mobile-drawer-tools">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setMobileOpen(false);
                  setSearchOpen(true);
                }}
              >
                Search Site (Ctrl+K)
              </button>
              <button type="button" className="btn-secondary" onClick={toggleThemeDirect}>
                Switch to {theme === 'dark' ? 'Light' : 'Dark'} Theme
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setMobileOpen(false);
                  setContactOpen(true);
                }}
              >
                Contact Ridhaant
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Feature 14: Confirm Modal (Reset Preferences) */}
      {confirmResetOpen && (
        <div
          className="chrome-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-reset-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmResetOpen(false);
          }}
        >
          <div className="chrome-modal-card chrome-confirm-card">
            <div className="chrome-modal-head">
              <span className="mono-label">CONFIRM PREFERENCE RESET</span>
              <button type="button" className="btn-ghost" onClick={() => setConfirmResetOpen(false)}>
                Cancel
              </button>
            </div>
            <div className="chrome-confirm-body">
              <h2 id="confirm-reset-title">Reset local UI preferences?</h2>
              <p className="prose-measure">
                This restores Dark System Trace polarity, clears Reduced Motion override, restores default UTM attribution consent, and re-opens the privacy banner. No external server data exists.
              </p>
              <div className="confirm-actions">
                <button type="button" className="btn-secondary" onClick={() => setConfirmResetOpen(false)}>
                  Keep current settings
                </button>
                <button type="button" className="btn-danger" onClick={handleConfirmReset}>
                  Confirm Reset
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Feature 6: Honest Cookie & Privacy Preferences Banner */}
      {consentState === 'unset' && (
        <aside className="cookie-banner" aria-label="Privacy and storage preferences">
          <div className="container cookie-inner">
            <div className="cookie-text">
              <strong className="mono-code">LOCAL STORAGE &amp; PRIVACY</strong>
              <p>
                Zero third-party ad cookies or external trackers. Allow local storage to remember Dark/Light theme, Reduced Motion, and optional <code>utm_source</code> referral tags on outbound GitHub links.
              </p>
            </div>
            <div className="cookie-actions">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => handleConsent('essential')}
              >
                Essential only
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => handleConsent('accepted')}
              >
                Accept preferences
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Feature 13: Back to Top Button */}
      {showBackTop && (
        <button
          type="button"
          className="back-to-top-btn mono-code"
          onClick={scrollToTop}
          aria-label="Back to top"
        >
          ↑ Top
        </button>
      )}

      {/* Features 19 & 20: Live Accessible Toast Stack */}
      <div className="chrome-toast-stack chrome-toast" aria-live="polite" aria-atomic="true">
        {toasts.map((t) => (
          <div key={t.id} className={`toast-item is-${t.kind} mono-code`}>
            {t.message}
          </div>
        ))}
      </div>

      <style>{`
        .chrome-modal-backdrop {
          position: fixed;
          inset: 0;
          z-index: 240;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 1rem;
          background: rgba(5, 8, 13, 0.78);
          backdrop-filter: blur(10px);
        }
        .chrome-modal-card {
          width: min(720px, 100%);
          max-height: 88vh;
          display: flex;
          flex-direction: column;
          border-radius: var(--radius-lg);
          background: var(--bg-surface);
          border: 1px solid var(--border-strong);
          box-shadow: var(--shadow-float);
          overflow: hidden;
        }
        .chrome-confirm-card {
          width: min(500px, 100%);
        }
        .chrome-modal-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
          padding: 0.85rem 1.15rem;
          border-bottom: 1px solid var(--border-subtle);
          background: var(--bg-elevated);
        }
        .chrome-search-input-wrap {
          padding: 0.9rem 1.15rem;
          border-bottom: 1px solid var(--border-subtle);
        }
        .chrome-search-input {
          width: 100%;
          min-height: 46px;
          padding: 0.6rem 0.9rem;
          border-radius: var(--radius-sm);
          border: 1px solid var(--border-strong);
          background: var(--bg-ink);
          color: var(--text-primary);
          font-size: 0.92rem;
        }
        .chrome-search-results {
          padding: 1rem 1.15rem;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }
        .chrome-search-skeletons {
          display: flex;
          flex-direction: column;
          gap: 0.65rem;
        }
        .search-group-title {
          margin: 0 0 0.5rem;
          font-size: 0.74rem;
          color: var(--text-muted);
        }
        .search-result-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          gap: 0.55rem;
        }
        .search-result-item {
          display: block;
          padding: 0.75rem 0.9rem;
          border-radius: var(--radius-sm);
          border: 1px solid var(--border-subtle);
          background: var(--bg-elevated);
          text-decoration: none;
          transition: border-color 140ms ease, transform 140ms ease;
        }
        .search-result-item:hover {
          border-color: var(--accent-mint);
          transform: translateX(2px);
        }
        .search-result-item > div {
          display: flex;
          justify-content: space-between;
          gap: 0.5rem;
          align-items: center;
        }
        .search-lang {
          font-size: 0.74rem;
          color: var(--accent-mint);
        }
        .search-result-item p {
          margin: 0.25rem 0 0;
          color: var(--text-secondary);
          font-size: 0.85rem;
        }
        .chrome-contact-body,
        .chrome-confirm-body {
          padding: 1.25rem;
          overflow-y: auto;
        }
        .chrome-modal-title,
        .chrome-confirm-body h2 {
          margin: 0 0 0.5rem;
          font-size: 1.35rem;
        }
        .contact-quick-pills {
          display: flex;
          flex-wrap: wrap;
          gap: 0.55rem;
          margin: 1rem 0 1.2rem;
        }
        .contact-drawer-form {
          display: flex;
          flex-direction: column;
          gap: 0.85rem;
        }
        .contact-form-row {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0.75rem;
        }
        .field-label {
          display: block;
          margin-bottom: 0.35rem;
          font-size: 0.76rem;
          color: var(--text-secondary);
        }
        .vault-input {
          width: 100%;
          min-height: 42px;
          padding: 0.5rem 0.75rem;
          border-radius: var(--radius-sm);
          border: 1px solid var(--border-strong);
          background: var(--bg-ink);
          color: var(--text-primary);
          font-family: inherit;
          font-size: 0.9rem;
        }
        .contact-form-actions,
        .confirm-actions {
          display: flex;
          flex-wrap: wrap;
          justify-content: flex-end;
          gap: 0.65rem;
          margin-top: 0.5rem;
        }
        .mobile-drawer-backdrop {
          justify-content: flex-end;
          padding: 0;
        }
        .mobile-drawer {
          width: min(340px, 92vw);
          height: 100%;
          background: var(--bg-surface);
          border-left: 1px solid var(--border-strong);
          padding: 1.15rem;
          display: flex;
          flex-direction: column;
          justify-content: flex-start;
          gap: 1.5rem;
          overflow-y: auto;
        }
        .mobile-drawer-tools {
          margin-top: auto;
          display: flex;
          flex-direction: column;
          gap: 0.65rem;
          padding-top: 0.9rem;
          border-top: 1px solid var(--border-subtle);
        }
        .mobile-drawer-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding-bottom: 0.75rem;
          border-bottom: 1px solid var(--border-subtle);
        }
        .mobile-nav-list {
          display: flex;
          flex-direction: column;
          gap: 0.35rem;
        }
        .mobile-nav-list a {
          display: block;
          padding: 0.75rem 0.6rem;
          border-radius: var(--radius-sm);
          font-weight: 500;
          text-decoration: none;
          border: 1px solid transparent;
        }
        .mobile-nav-list a:hover {
          background: var(--bg-elevated);
          border-color: var(--accent-mint-border);
          color: var(--accent-mint);
        }
        .mobile-drawer-tools {
          display: flex;
          flex-direction: column;
          gap: 0.65rem;
          padding-top: 0.9rem;
          border-top: 1px solid var(--border-subtle);
        }
        .cookie-banner {
          position: fixed;
          bottom: 1rem;
          left: 1rem;
          right: 1rem;
          z-index: 140;
          pointer-events: none;
        }
        .cookie-inner {
          pointer-events: auto;
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
          padding: 0.95rem 1.25rem;
          border-radius: var(--radius-md);
          background: var(--bg-surface);
          border: 1px solid var(--accent-mint-border);
          box-shadow: var(--shadow-float);
        }
        .cookie-text {
          flex: 1 1 380px;
          font-size: 0.85rem;
          color: var(--text-secondary);
        }
        .cookie-text strong {
          color: var(--accent-mint);
          font-size: 0.78rem;
          display: block;
          margin-bottom: 0.2rem;
        }
        .cookie-text p {
          margin: 0;
        }
        .cookie-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 0.55rem;
        }
        .back-to-top-btn {
          position: fixed;
          right: 1.25rem;
          bottom: 5.5rem;
          z-index: 130;
          min-height: 42px;
          padding: 0.45rem 0.9rem;
          border-radius: 999px;
          background: var(--bg-surface);
          border: 1px solid var(--accent-mint-border);
          color: var(--accent-mint);
          font-size: 0.78rem;
          font-weight: 600;
          cursor: pointer;
          box-shadow: var(--shadow-card);
          transition: transform 160ms ease, background-color 160ms ease;
        }
        .back-to-top-btn:hover {
          transform: translateY(-2px);
          background: var(--accent-mint);
          color: var(--accent-mint-ink);
        }
        .chrome-toast-stack {
          position: fixed;
          top: 4.8rem;
          right: 1.25rem;
          z-index: 260;
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
          pointer-events: none;
        }
        .toast-item {
          padding: 0.6rem 0.95rem;
          border-radius: var(--radius-sm);
          background: var(--bg-surface);
          border: 1px solid var(--accent-mint);
          color: var(--accent-mint);
          font-size: 0.78rem;
          box-shadow: var(--shadow-float);
          max-width: 340px;
        }
        .toast-item.is-error {
          border-color: var(--accent-danger);
          color: var(--accent-danger);
        }
        .toast-item.is-warning {
          border-color: var(--accent-amber);
          color: var(--accent-amber-soft);
        }
        @media (max-width: 640px) {
          .contact-form-row {
            grid-template-columns: minmax(0, 1fr);
          }
          .back-to-top-btn {
            bottom: 1rem;
            right: 1rem;
          }
        }
      `}</style>
    </>
  );
}
