# Ridhaant Thackur — Developer Portfolio (`System Trace`)

Static **Astro + TypeScript + React** portfolio built for engineering hiring managers, technical recruiters, and developers. Highlights real-time Python trading & market-data infrastructure alongside verified full-stack deployments, published at **`https://ridhaant.github.io/portfolio/`**.

---

## Architecture & Key Capabilities

- **Static-First Output (`/`, `/projects/`, `/projects/<slug>/`, `/404.html`):** Configured via a single `REPO_SLUG` constant in [`astro.config.mjs`](astro.config.mjs) and [`src/config/site.ts`](src/config/site.ts) (`site: 'https://ridhaant.github.io'`, `base: '/portfolio'`) plus automated sitemap generation.
- **Validated Content Collection Schema ([`src/content.config.ts`](src/content.config.ts)):** Every project under `src/content/projects/*.json` is schema-validated at build time with commit permalinks, repository license metadata, benchmarks, tradeoffs, and verified visual assets. No external GitHub API calls occur at runtime.
- **Signature Interactions:**
  - **Hero System Trace Topology ([`src/components/HeroTopology.tsx`](src/components/HeroTopology.tsx)):** Interactive `source -> router -> workers -> dash` drawing with fine-pointer frame-batched spotlight & node reticle, off-screen suspension, and equivalent keyboard node focus states.
  - **AlgoStack Scroll Story ([`src/components/AlgoStackScrollStory.tsx`](src/components/AlgoStackScrollStory.tsx)):** Four-chapter walkthrough paired with a sticky architecture schematic using `motion/react` `useScroll` and direct chapter links, degrading gracefully into a static readable stack on smaller viewports and reduced motion.
  - **AlgoStack Tick & Outage Simulation ([`src/components/AlgoStackSimulation.tsx`](src/components/AlgoStackSimulation.tsx)):** Deterministic synthetic fixture runner (`Send sample tick`, `Simulate bus outage`, `Reset`) showing ZeroMQ primary routing vs amber `_AtomicJsonWriter` `os.replace()` fallback behavior.
  - **Reduce Motion Control:** Persistent `localStorage` toggle honoring `prefers-reduced-motion` and pausing animations when the tab is hidden.

---

## Program Structure

```text
portfolio/
├── .github/workflows/deploy.yml   # Reproducible GitHub Actions CI + Pages deploy
├── astro.config.mjs               # Single configurable base/site + sitemap
├── public/
│   ├── favicon.svg
│   ├── og-image.png               # 1200x630 Open Graph preview image
│   └── images/*.webp              # Compressed project screenshots
├── scripts/
│   └── refresh-repos.mjs          # Refreshes src/data/github-inventory.json via GitHub API
└── src/
    ├── components/                # HeroTopology, ScrollStory, Simulation, DirectoryGrid, SchematicGraphic
    ├── config/site.ts             # Central site URL, base path, owner contacts
    ├── content.config.ts          # Zod-validated project catalog schema
    ├── content/projects/*.json    # 8 audited project case studies
    ├── data/github-inventory.json # Paginated snapshot from /users/Ridhaant/repos
    ├── layouts/BaseLayout.astro   # Self-hosted Geist & IBM Plex Mono fonts, SEO & motion toggle
    └── pages/                     # index, projects/, projects/[slug], 404
```

---

## Local Setup, Preview, Verification & Updates

### 1. Clean Install & Development

```bash
npm ci
npm run dev
```

### 2. Type Check, Build & Preview Under `/portfolio/` Prefix

```bash
npm run check     # Runs astro check + tsc --noEmit
npm run build     # Emits static site into ./dist
npm run preview   # Serves dist under http://localhost:4321/portfolio/
```

### 3. Refresh Repository Inventory & Add a Project

1. Run the GitHub inventory refresh script (set `GITHUB_TOKEN` optionally to raise rate limits):
   ```bash
   npm run refresh:repos
   ```
   This queries `https://api.github.com/users/Ridhaant/repos?type=owner&per_page=100` (following all pages) and updates [`src/data/github-inventory.json`](src/data/github-inventory.json).
2. Add a new validated JSON entry under `src/content/projects/<slug>.json` matching the schema in [`src/content.config.ts`](src/content.config.ts), place any local screenshot under `public/images/`, and re-run `npm run check && npm run build`.

### 4. Deployment

Pushes to `main` automatically run [`deploy.yml`](.github/workflows/deploy.yml) (`npm ci`, `npm run check`, `npm run build`, `actions/upload-pages-artifact`, and `actions/deploy-pages` targeting the `github-pages` environment). See [ATTRIBUTIONS.md](ATTRIBUTIONS.md) for third-party font and library notices.
