<div align="center">

<img src="docs/assets/portfolio-3d-hero.svg" alt="Ridhaant Thackur System Trace 3D Architecture Hero" width="100%" />

# Ridhaant Thackur — Developer Portfolio (`System Trace`)

[![Live Site](https://img.shields.io/badge/Live%20Site-ridhaant.github.io%2Fportfolio-68F0C4?style=for-the-badge&logo=githubpages&logoColor=070B10&labelColor=0E151F)](https://ridhaant.github.io/portfolio/)
[![Astro](https://img.shields.io/badge/Astro-v7.4-BC52EE?style=for-the-badge&logo=astro&logoColor=white&labelColor=0E151F)](https://astro.build/)
[![React](https://img.shields.io/badge/React-v19.3%20Islands-61DAFB?style=for-the-badge&logo=react&logoColor=white&labelColor=0E151F)](https://react.dev/)
[![WCAG AA](https://img.shields.io/badge/Axe%20WCAG%20AA-0%20Violations%20(Dark%20%26%20Light)-22C55E?style=for-the-badge&labelColor=0E151F)](#-verified-qa--performance-telemetry)
[![Throttled Mobile LCP](https://img.shields.io/badge/Mobile%20LCP%20(4G)-1.87s%20%7C%20CLS%200.0-38BDF8?style=for-the-badge&labelColor=0E151F)](#-verified-qa--performance-telemetry)

Editorial, evidence-driven developer portfolio built for engineering hiring managers, technical recruiters, and systems engineers. Leads with the **AlgoStack** multi-market platform alongside **8 schema-validated technical case studies**, **27 compressed multi-angle WebP visuals**, architectural SVGs, and **20 interactive UI capabilities**.

**[View Live Portfolio](https://ridhaant.github.io/portfolio/) · [Projects Directory](https://ridhaant.github.io/portfolio/projects/) · [AlgoStack Case Study](https://ridhaant.github.io/portfolio/projects/algostack/)**

</div>

---

## Visual Showcase (Desktop, Light/Dark Polarity & Mobile)

<table>
  <tr>
    <td width="50%">
      <strong>System Trace Dark Mode (Default)</strong><br />
      <img src="docs/screenshots/hero-dark.webp" alt="Portfolio Hero in System Trace Dark Mode" width="100%" />
    </td>
    <td width="50%">
      <strong>Editorial Light Mode Polarity</strong><br />
      <img src="docs/screenshots/hero-light.webp" alt="Portfolio Hero in Editorial Light Mode" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Live AlgoStack Multi-Desk Showcase &amp; Lightbox</strong><br />
      <img src="docs/screenshots/live-gallery-showcase.webp" alt="Live NSE Session and Multi-Desk Visual Gallery" width="100%" />
    </td>
    <td width="50%">
      <strong>Interactive Repository Cards &amp; Slide Switchers</strong><br />
      <img src="docs/screenshots/directory-multi-cards.webp" alt="Multi-picture project cards with domain filters" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Access Boundary Lab (Password Toggle &amp; States)</strong><br />
      <img src="docs/screenshots/security-access-lab.webp" alt="Interactive credential verification playground with Password Toggle and Toast alerts" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>390px Responsive Mobile View</strong><br />
      <img src="docs/screenshots/mobile-responsive.webp" alt="Mobile Hero Layout at 390px viewport" width="240" />
    </td>
  </tr>
</table>

---

## System Architecture Pipeline

<div align="center">
  <img src="docs/assets/architecture-system-trace-3d.svg" alt="Zod Content Layer -> Astro SSR Shell -> React 19 Islands -> Playwright + Axe QA Pipeline" width="100%" />
</div>

- **Build-Time Data Integrity ([`src/content.config.ts`](src/content.config.ts)):** All 8 project case studies under `src/content/projects/*.json` are Zod-validated against exact GitHub metadata (`src/data/github-inventory.json`), commit permalinks, test metrics, updated dates, and explicit multi-image `gallery` entries. Zero unverified live API scraping runs at runtime.
- **Zero-JS First Paint + Progressive Islands:** Core HTML, navigation, typographic hierarchy, engineering evidence bars, FAQ accordions, and case-study prose render cleanly in static Astro HTML (`No-JS` verified across 4 story chapters, 8 projects, and 6 FAQ entries) while React 19 islands hydrate interactive labs on demand.
- **Self-Hosted Typography & Print Support:** `Geist` (`400..700`) and `IBM Plex Mono` (`400..600`) ship locally via `@fontsource` (zero third-party font fetches), backed by a dedicated [`src/styles/print.css`](src/styles/print.css) A4 white-paper stylesheet.

---

## Implemented 20 Website Capabilities

Every requested UX capability is implemented cleanly in modular TypeScript components and verified via automated Playwright end-to-end checks:

| # | Feature | Implementation & File Link | Verification Coverage |
| :--- | :--- | :--- | :--- |
| 1 | **Site search** | `Ctrl+K` / Header trigger filtering projects, skills, and FAQs · [`SiteChrome.tsx`](src/components/SiteChrome.tsx) | Match query (`ZeroMQ`) + zero-match error state |
| 2 | **Dark mode toggle** | Persistent System Trace Dark / Editorial Light polarity + anti-FOUC head script · [`tokens.css`](src/styles/tokens.css), [`BaseLayout.astro`](src/layouts/BaseLayout.astro) | Reload persistence + 0 Axe WCAG AA violations in both modes |
| 3 | **Contact button** | Header, Hero, Mobile drawer, and Contact section modal with prefilled `mailto:` · [`SiteChrome.tsx`](src/components/SiteChrome.tsx) | Form validation error + valid draft confirmation |
| 4 | **Loading animations** | Debounced search shimmer skeletons, image skeleton layer, directory filter transition · [`global.css`](src/styles/global.css), [`MediaGallery.tsx`](src/components/MediaGallery.tsx) | Respects `prefers-reduced-motion` & manual toggle |
| 5 | **Sticky headers** | Frosted `backdrop-filter` sticky nav shrinking smoothly past `28px` scroll · [`BaseLayout.astro`](src/layouts/BaseLayout.astro) | `.is-scrolled` verified during scroll |
| 6 | **Cookie banner** | Honest `localStorage` preference bar (no third-party ad cookies) + footer re-open trigger · [`SiteChrome.tsx`](src/components/SiteChrome.tsx) | Banner acceptance + reset restoration |
| 7 | **Hover states** | Elevated `translateY(-4px)` surface cards, gallery zoom scale, rim highlights · [`global.css`](src/styles/global.css), [`ProjectDirectoryGrid.tsx`](src/components/ProjectDirectoryGrid.tsx) | Inspected in headless Chromium |
| 8 | **Progress bars** | Fixed top scroll-progress bar (`--scroll-progress`), evidence coverage bars, chapter progress · [`global.css`](src/styles/global.css), [`index.astro`](src/pages/index.astro) | Scroll progress ratio + ARIA `role="progressbar"` |
| 9 | **Password toggle** | Show/Hide secret toggle for `Gem-Vault`, `Electronics CRM`, and `SentinelVault` demo keys · [`DemoAccessPlayground.tsx`](src/components/DemoAccessPlayground.tsx) | `type="password"` <-> `type="text"` verified |
| 10 | **Mobile menus** | Slide-over responsive navigation drawer below `960px` with keyboard `Esc` close · [`SiteChrome.tsx`](src/components/SiteChrome.tsx) | Verified open/close at `390px` viewport |
| 11 | **Copy buttons** | Clipboard actions across JSON payload, Commit SHAs, demo passcodes, contact info, & image refs · [`clipboard.ts`](src/utils/clipboard.ts) | Inline state + toast feedback |
| 12 | **FAQ sections** | Expandable native `<details>` architecture & verification Q&A linked to source lines · [`FaqAccordion.astro`](src/components/FaqAccordion.astro), [`faq.ts`](src/data/faq.ts) | Keyboard & click toggle verified |
| 13 | **Back to top** | Floating pill CTA revealing beyond `420px` scroll with reduced-motion fallback · [`SiteChrome.tsx`](src/components/SiteChrome.tsx) | Visibility checked after scroll |
| 14 | **Confirm modals** | Accessible confirmation dialog for preference reset & session re-lock · [`SiteChrome.tsx`](src/components/SiteChrome.tsx), [`DemoAccessPlayground.tsx`](src/components/DemoAccessPlayground.tsx) | Confirm Reset restores dark theme & banner |
| 15 | **Updated dates** | Build-time `<time>` stamps derived from `github-inventory.json` metadata · [`site.ts`](src/config/site.ts) | Displayed across hero, cards, footer, & case studies |
| 16 | **Print stylesheet** | Dedicated `@media print` A4 formatting hiding interactive overlays & expanding FAQs · [`print.css`](src/styles/print.css) | Bundled across all 11 static pages |
| 17 | **Skip to content** | High-contrast keyboard skip link targeting `#main-content` · [`global.css`](src/styles/global.css) | WCAG bypass-blocks check passing |
| 18 | **UTM tracking** | Consent-gated `?utm_source=ridhaant_portfolio` referral parameter builder · [`site.ts`](src/config/site.ts) | Verified toggleable via cookie banner |
| 19 | **Error state** | Zero-match search/directory alerts, validation errors, wrong-key rejection, ZMQ bus outage state · [`DemoAccessPlayground.tsx`](src/components/DemoAccessPlayground.tsx) | Every error trigger tested via Playwright |
| 20 | **Success state** | Live toast notifications, credential unlock verification, draft validation, preference confirmation · [`SiteChrome.tsx`](src/components/SiteChrome.tsx) | Verified across Toast + ARIA live regions |

---

## Verified QA & Performance Telemetry

Measured automatically by running [`scripts/verify-site.mjs`](scripts/verify-site.mjs) against the static production preview served under `/portfolio/`:

| Verification Check | Observed Result | Notes |
| :--- | :--- | :--- |
| **TypeScript & Astro Diagnostics** | `0 errors · 0 warnings · 0 hints` | `astro check && tsc --noEmit` across 21 source files |
| **Static Build & Sitemap** | `11 routes HTTP 200` | `/`, `/projects/`, 8 case-study pages, custom `/404.html`, `sitemap-index.xml` |
| **Responsive Layout Audit** | `0 horizontal overflows` | Checked at `390x844`, `768x1024`, and `1440x900` |
| **Axe Accessibility (Dark Mode)** | `0 violations (0 serious/critical)` | WCAG 2.0 Level A + AA on `/`, `/projects/`, `/projects/algostack/` |
| **Axe Accessibility (Light Mode)** | `0 violations (0 serious/critical)` | WCAG 2.0 Level A + AA after toggling `#theme-toggle-btn` |
| **No-JavaScript SSR Fallback** | `4 chapters · 8 project cards · 6 FAQs` | Verified with `javaScriptEnabled: false` |
| **Throttled Mobile Web Vitals** | `LCP 1,868 ms · CLS 0` | `1.6 Mbps` down, `750 Kbps` up, `150 ms` RTT, `4x` CPU slowdown (`390x844`) |

---

## Audited Systems Catalogued

| System | Domain Focus | Source & Visuals |
| :--- | :--- | :--- |
| **[AlgoStack](https://github.com/Ridhaant/AlgoStack)** | Multi-market NSE/MCX/Binance supervision & 30-route Dash terminal | Live NSE Session, MCX Commodity, Binance Crypto, AI Assistant, Standby views |
| **[Nexus Price Bus](https://github.com/Ridhaant/Nexus-Price-Bus)** | ZeroMQ PUB/SUB topic routing (`109K msg/s` loopback) + atomic `os.replace()` fallback | Loopback telemetry capture + data-path schematic SVG |
| **[VectorSweep](https://github.com/Ridhaant/VectorSweep)** | Decimal-28 parameter grid (`31.34M evals/s` Numba JIT / CuPy CUDA / NumPy) | Numba scaling capture + array-broadcasting schematic SVG |
| **[SentiTrade](https://github.com/Ridhaant/SentiTrade)** | Financial RSS deduplication + VADER NSE lexicon sentiment -> ZeroMQ PUSH | `/intel/` terminal capture + document pipeline SVG |
| **[SentinelVault](https://github.com/Ridhaant/SentinelVault)** | Argon2id, RFC 6238 TOTP MFA, AES-256-GCM AEAD, Shamir SSS, SHA-256 audit log | Overview, AES-256-GCM, Shamir, & Audit Chain captures + RBAC matrix SVG |
| **[KhetSetu](https://github.com/Ridhaant/khetsetu)** | Bilingual B2B produce marketplace (`89` crops), `FOR UPDATE` Postgres locking, HMAC webhooks | Directory, Hero, Hindi Devanagari, Receipt, & Coordinator Ops captures |
| **[Gem-Vault](https://github.com/Ridhaant/Gem-Vault)** | Air-gapped gemstone packet ledger with QR codes & staff PIN (`2014`) cost masking | 3D Unlock, Inventory, Masked/Revealed Cost, Sales, & Profit Waterfall captures |
| **[Electronics CRM](https://github.com/Ridhaant/Electronics-Crm-)** | Multi-tranche dealer invoicing, SKU stock control, and 18% GST ITC reconciliation | Overview, Dealer Sales, SKU Stock, & Monthly GST/P&L captures |

---

## Program Structure

```text
portfolio/
├── .github/workflows/deploy.yml          # CI build + verification + GitHub Pages deploy
├── astro.config.mjs                      # Single base/site config ('/portfolio') + sitemap
├── docs/
│   ├── assets/                           # Animated 3D isometric SVGs rendered above
│   └── screenshots/                      # Compressed WebP previews for documentation
├── public/
│   ├── favicon.svg
│   ├── og-image.png                      # 1200x630 Open Graph banner
│   └── images/*.webp                     # 27 compressed multi-project WebP visuals
├── scripts/
│   ├── refresh-repos.mjs                 # Paginates /users/Ridhaant/repos into inventory JSON
│   └── verify-site.mjs                   # Full Playwright, Axe Dark/Light, & Web Vitals suite
└── src/
    ├── components/                       # SiteChrome, MediaGallery, DemoAccessPlayground,
    │                                     # ProjectDirectoryGrid, HeroTopology, AlgoStackScrollStory,
    │                                     # AlgoStackSimulation, FaqAccordion, ProjectDiagram
    ├── config/site.ts                    # Constants, updated date, buildUtmUrl()
    ├── content.config.ts                 # Zod schema enforcing gallery & citation fields
    ├── content/projects/*.json           # 8 audited repository entries
    ├── data/                             # github-inventory.json & faq.ts
    ├── layouts/BaseLayout.astro          # Self-hosted fonts, sticky header, FOUC guards
    ├── pages/                            # index.astro, projects/index.astro, [slug].astro, 404.astro
    ├── styles/                           # tokens.css (Dark/Light), global.css, print.css
    └── utils/clipboard.ts                # Reusable copy helper + toast event emitter
```

---

## Local Setup, Verification & Updates

```bash
# 1. Install dependencies & run local dev server
npm ci
npm run dev

# 2. Run static typechecks, Astro diagnostics, production build & full Playwright/Axe QA
npm run check
npm run build
npm test

# 3. Refresh GitHub repository inventory snapshot from /users/Ridhaant/repos
npm run refresh:repos
```

Pushes to `main` trigger [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) automatically and publish the verified build to `https://ridhaant.github.io/portfolio/`. Third-party library and typeface attributions remain documented in [`ATTRIBUTIONS.md`](ATTRIBUTIONS.md).
