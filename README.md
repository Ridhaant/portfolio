> GitHub Pages serves the [live portfolio](https://ridhaant.github.io/portfolio/) from [`site/`](site/). The sections below document the original Astro implementation.

<div align="center">

<img src="docs/assets/portfolio-3d-hero.svg" alt="Ridhaant Thackur System Trace 3D Architecture Hero" width="100%" />

# Ridhaant Thackur — Interactive 3D Engineering Portfolio

[![Live Site](https://img.shields.io/badge/Live%20Site-ridhaant.github.io%2Fportfolio-4FD1A5?style=for-the-badge&logo=githubpages&logoColor=0C1016&labelColor=141A22)](https://ridhaant.github.io/portfolio/)
[![Three.js + Skinned GLB](https://img.shields.io/badge/Three.js-Skinned%20GLB%20v2-38BDF8?style=for-the-badge&labelColor=141A22)](#continuous-3d-narrative--skinned-rig)
[![Astro + React](https://img.shields.io/badge/Astro%207-React%2019%20Islands-BC52EE?style=for-the-badge&labelColor=141A22)](https://astro.build/)
[![WCAG AA](https://img.shields.io/badge/Axe%20WCAG%20AA-0%20Violations%20(Dark%20%26%20Light)-22C55E?style=for-the-badge&labelColor=141A22)](#-verified-qa--playwright-audit)

A continuous, single-character interactive 3D engineering portfolio: **Terminal Intro -> Meet Me -> How I Think -> Live Software in Action -> Get in Touch**. Built around verified code excerpts, step-through systems architecture, and live working full-stack application panels.

**[Launch Live 3D Portfolio](https://ridhaant.github.io/portfolio/) · [Projects Directory](https://ridhaant.github.io/portfolio/projects/) · [AlgoStack Case Study](https://ridhaant.github.io/portfolio/projects/algostack/)**

</div>

---

## Continuous 3D Narrative & Embedded Live Software

<table>
  <tr>
    <td width="50%">
      <strong>Chapter 1 — Terminal Pull-Back &amp; Dark Workshop</strong><br />
      <img src="docs/screenshots/story-ch1-dark.png" alt="Chapter 1 3D Workshop pulling back from the desk terminal with skinned avatar" width="100%" />
    </td>
    <td width="50%">
      <strong>Chapter 1 — Crisp Light Editorial Polarity</strong><br />
      <img src="docs/screenshots/story-ch1-light.png" alt="Chapter 1 Workshop in Light editorial mode with transparent contact shadow floor" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Chapter 2 — 3/4 Over-the-Shoulder Code &amp; Step Diagrams</strong><br />
      <img src="docs/screenshots/story-ch2-overshoulder.png" alt="Chapter 2 3/4 over-the-shoulder angle with step-through AlgoStack architecture" width="100%" />
    </td>
    <td width="50%">
      <strong>Chapter 3 — Standing Presenter &amp; Interactive Software</strong><br />
      <img src="docs/screenshots/story-ch3-presenting.png" alt="Chapter 3 persistent skinned character standing and pointing toward live software panels" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Live Embedded KhetSetu (89-Crop Bilingual RFQ Store)</strong><br />
      <img src="docs/screenshots/app-khetsetu-live.png" alt="Embedded live KhetSetu market UI in Hindi generating validated KS receipt" width="100%" />
    </td>
    <td width="50%">
      <strong>Live Embedded Gem-Vault (Interactive Gemstone3D + PIN)</strong><br />
      <img src="docs/screenshots/app-gemvault-live.png" alt="Embedded dark jewelry studio Gem-Vault panel with rotatable 3D Ruby and packet valuation" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Live Embedded Electronics CRM (Invoice Settlement Engine)</strong><br />
      <img src="docs/screenshots/app-crm-live.png" alt="Embedded light ledger Electronics CRM showing overdue to paid payment recalculation" width="100%" />
    </td>
    <td width="50%">
      <strong>Chapter 4 — Closing Contact Framing</strong><br />
      <img src="docs/screenshots/story-ch4-contact.png" alt="Chapter 4 persistent character in calm resting framing beside Contact actions" width="100%" />
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/story-mobile-cinema.png" alt="390px mobile responsive sticky 3D cinema framing" width="240" />
</p>

---

## Continuous 3D Narrative & Skinned Rig

- **Terminal-First Continuous Shot ([`src/components/PersistentStoryStage.tsx`](src/components/PersistentStoryStage.tsx)):** Opens zoomed onto the 3D desk monitor running a live `CanvasTexture` shell (`npm run build` + `autohealer` + `ipc_bus :28081` telemetry), then pulls smoothly back in one continuous camera move over ~3.15s to reveal Ridhaant typing at his desk (with an immediate **Skip Intro** button and settled view under `prefers-reduced-motion`). Hero `View Projects`, `Contact Me`, and repository links remain interactive from frame 1.
- **Skinned Likeness GLB & 6 Embedded Animation Clips ([`public/models/ridhaant-avatar.glb`](public/models/ridhaant-avatar.glb)):** Generated cleanly via [`scripts/generate-avatar-glb.mjs`](scripts/generate-avatar-glb.mjs) (`524.6 KB`, `4` `SkinnedMesh` groups across oxford shirt, skin limbs, charcoal trousers, shoes; `19` `THREE.Bone` nodes; sculpted portrait geometry matching warm complexion, right-to-left side-swept dark hair, ear studs, and white pocket shirt without glasses) driving `typing`, `looking_up`, `standing`, `walking`, `pointing`, and `resting` `AnimationClip`s inside `THREE.AnimationMixer`.
- **Whole-Page Eye-First Cursor Tracking ([`src/utils/avatarRig.ts`](src/utils/avatarRig.ts)):** Passive `window` pointer listener guides `LeftEye`/`RightEye` first, followed by damped `Neck`/`Head` and `Chest` additively over the active mixer clip—even over text, embedded app canvases, and the footer—while `#persistent-story-stage` keeps `pointer-events: none` so clicks, scrolling, text selection, and keyboard Tab navigation are never blocked.

---

## Embedded Working Applications & Systems Architecture

| Project | Interactive Module Inside Portfolio | Reused / Verified Source Modules |
| :--- | :--- | :--- |
| **[AlgoStack](https://github.com/Ridhaant/AlgoStack)** *(Flagship)* | Multi-Bus Orchestrator Simulator + 5-View Capture Gallery | `autohealer.py`, `ipc_bus.py`, `unified_dash_v3.py` |
| **[KhetSetu](https://github.com/Ridhaant/khetsetu)** | Bright Market Panel (`KhetSetuLivePanel.tsx`): EN/HI toggle, 89-crop search/group filters, quote form issuing `KS-...` receipts & reset | [`khetsetuCatalog.mjs`](src/lib/reused/khetsetuCatalog.mjs), [`khetsetuDomain.mjs`](src/lib/reused/khetsetuDomain.mjs), [`khetsetuPilotStore.mjs`](src/lib/reused/khetsetuPilotStore.mjs) (isolated under `portfolio.demo.khetsetu.*`) |
| **[Gem-Vault](https://github.com/Ridhaant/Gem-Vault)** | Dark Jewelry Studio (`GemVaultLivePanel.tsx`): real draggable `Gemstone3D` canvas (`emerald`/`diamond`/`ruby`/`sapphire`), packet weight & piece recalculation, PIN `2014` mask toggle | [`Gemstone3D.tsx`](src/lib/reused/Gemstone3D.tsx), [`gemVaultCalc.ts`](src/lib/reused/gemVaultCalc.ts) |
| **[Electronics CRM](https://github.com/Ridhaant/Electronics-Crm-)** | Light Invoice Ledger (`ElectronicsCrmLivePanel.tsx`): distinct `paid`/`partial`/`overdue` states with live partial/clearing payment recalculation (`Before` -> `After`) & reset | [`electronicsCrmLedger.ts`](src/lib/reused/electronicsCrmLedger.ts) (`serialize_order` translation from `backend/server.py`) |
| **[Nexus Price Bus](https://github.com/Ridhaant/Nexus-Price-Bus)** | `1e-9` Delta Filter & ZMQ / Atomic `os.replace()` Step Runner + Step-Through Diagram | `nexus_price_bus.py` (`5/5` pytest loopback suite) |
| **[VectorSweep](https://github.com/Ridhaant/VectorSweep)** | Decimal-28 Parameter Sweep Grid Simulator + Step-Through Architecture Trace | `vectorsweep.py`, `sweep_core.py` (`11/11` pytest passing) |
| **[SentiTrade](https://github.com/Ridhaant/SentiTrade)** | Financial RSS -> SHA-256 FIFO -> VADER + NSE Lexicon -> ZMQ PUSH Runner | `sentiment_analyzer.py`, `sentitrade.py` (`17/17` specs) |
| **[SentinelVault](https://github.com/Ridhaant/SentinelVault)** | 1-Byte SHA-256 Audit Chain Tamper Detector + Security Credential Lab | `enterprise_auth.py`, `sentinel_vault.py` (`19/19` core classes) |

---

## Verified QA & Playwright Audit

Checked automatically against the built static distribution (`dist/`) via [`scripts/verify-site.mjs`](scripts/verify-site.mjs):

- **Type Checking & Build (`npm run check && npm run build`):** `0` errors across `42` checked files; `11` static routes built with sitemap (`sitemap-index.xml`).
- **Assets & Skinned GLB:** Valid `public/models/ridhaant-avatar.glb` (`524.6 KB`, `4` `SkinnedMesh`, `19` `Bone`s, `6` `AnimationClip`s).
- **Responsive Overflow & Architecture Legibility:** `0` horizontal overflow across `390x844`, `768x1024`, and `1440x900`; `StepThroughArchitecture` switches cleanly from horizontal 3-column flow on desktop to vertical stack on `390px` mobile without overlapping connectors.
- **Bidirectional Scroll & Non-Blocking Stage:** Forward & reverse scroll verified (`over_shoulder` -> `presenting` -> `contact` -> reverse `workshop`); `pointer-events: none` verified on canvas; mobile sticky 3D cinema framing remains visible across scroll.
- **Live Apps, Reduced Motion & Fallbacks:** Verified interactive state + reset on KhetSetu (`KS-...` receipt), Gem-Vault (`Gemstone3D` drag + weight recalculation), and Electronics CRM (`overdue` -> `paid`); reduced motion toggle, WebGL-disabled static fallback, No-JS SSR (`8` cards, `6` FAQs), and **Axe WCAG 2.0 AA `0 serious/critical violations`** in Dark and Light modes across `/`, `/projects/`, `/projects/algostack/`.

---

## Local Run & Build Commands

```bash
npm ci
npm run dev       # Local Astro dev server
npm run check     # astro check && tsc --noEmit
npm run build     # Build static output -> dist/
npm test          # Run Playwright + Axe verification suite (scripts/verify-site.mjs)
```

> **Configuration Note for Résumé PDF:** Set `RESUME_URL` in [`src/config/site.ts`](src/config/site.ts) (e.g. `'/resume.pdf'` after adding `public/resume.pdf`). Until supplied, Chapter 1 and Chapter 4 offer a styled **Print / Save PDF** dossier action via [`src/styles/print.css`](src/styles/print.css).
