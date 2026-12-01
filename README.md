The [portfolio homepage](https://ridhaant.github.io/portfolio/) opens with an illustrated AlgoStack startup replay, then walks through six software projects with scroll-driven 3D and chapter links. AlgoStack includes its related market-data, research, sentiment, and access-control projects. The [engineering lab](https://ridhaant.github.io/portfolio/lab/) contains the hands-on applications and technical walkthroughs described below. [Credits and licenses](ATTRIBUTIONS.md).

<div align="center">

<img src="docs/assets/portfolio-3d-hero.svg" alt="Ridhaant Thackur System Trace 3D Architecture Hero" width="100%" />

# Ridhaant Ajoy Thackur — Interactive 3D Engineering Portfolio

[![Live Site](https://img.shields.io/badge/Live%20Site-ridhaant.github.io%2Fportfolio-4FD1A5?style=for-the-badge&logo=githubpages&logoColor=0C1016&labelColor=141A22)](https://ridhaant.github.io/portfolio/)
[![Three.js + GLSL + Raycaster](https://img.shields.io/badge/Three.js-GLSL%20%2B%20Raycaster-38BDF8?style=for-the-badge&labelColor=141A22)](#continuous-3d-spatial-stage--cursor-identification)
[![Astro + React](https://img.shields.io/badge/Astro%207-React%2019%20Islands-059669?style=for-the-badge&labelColor=141A22)](https://astro.build/)
[![WCAG AA](https://img.shields.io/badge/Axe%20WCAG%20AA-0%20Violations%20(Dark%20%26%20Light)-22C55E?style=for-the-badge&labelColor=141A22)](#-verified-qa--playwright-audit)

A scroll-choreographed 3D systems engineering portfolio showcasing **10 audited projects**, **9 real-time execution walkthrough videos**, **live interactive application islands**, **custom GLSL terrain + `THREE.Raycaster` CAD cursor identification**, and candid **What It Does / What It Does Not Do** engineering disclosures.

**[Launch Live Portfolio](https://ridhaant.github.io/portfolio/) · [Projects Directory](https://ridhaant.github.io/portfolio/projects/) · [AlgoStack Case Study](https://ridhaant.github.io/portfolio/projects/algostack/)**

</div>

---

## Live 3D Choreography & Embedded Systems Preview

<table>
  <tr>
    <td width="50%">
      <strong>Chapter 1 — GLSL Terrain, Telemetry Rack &amp; Dark Theme</strong><br />
      <img src="docs/screenshots/story-ch1-dark.png" alt="Chapter 1 3D telemetry workstation and ZMQ optical splines on dark GLSL terrain" width="100%" />
    </td>
    <td width="50%">
      <strong>Chapter 1 — Architectural Light Theme Polarity</strong><br />
      <img src="docs/screenshots/story-ch1-light.png" alt="Chapter 1 3D engineering stage in light architectural drafting theme" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Chapter 2 — VectorSweep Parametric Manifold &amp; CAD Target Lock</strong><br />
      <img src="docs/screenshots/story-ch2-overshoulder.png" alt="Chapter 2 VectorSweep 3D parametric manifold with live Raycaster CAD target lock" width="100%" />
    </td>
    <td width="50%">
      <strong>Chapter 3 — Cipher Gyro, Gem Core &amp; Real-Time App Demos</strong><br />
      <img src="docs/screenshots/story-ch3-presenting.png" alt="Chapter 3 showcase with 10 audited systems and 9 live video players" width="100%" />
    </td>
  </tr>
</table>

---

## Continuous 3D Spatial Stage & Cursor Identification

- **Procedural Three.js + GLSL Engine ([`src/components/PersistentStoryStage.tsx`](src/components/PersistentStoryStage.tsx)):** Renders a custom **GLSL topographic contour shader grid** reacting live to normalized pointer coordinates (`uPointer`), scroll progress (`uScroll`), and Dark/Light theme (`uThemeMix`).
- **Four Scroll-Choreographed 3D Assemblies:**
  1. **AlgoStack Telemetry Workstation:** Machined obsidian chassis, `InstancedMesh` heatsink fin array, and live `CanvasTexture` metrics console.
  2. **Nexus ZeroMQ Optical Bus:** Dual `CatmullRomCurve3` `TubeGeometry` data paths carrying `InstancedMesh` flowing tick packets.
  3. **VectorSweep Parametric Manifold:** Dynamic `BufferGeometry` 3D wave surface with procedural per-vertex heatmap shading and wireframe lattice.
  4. **SentinelVault Cipher Gyro &amp; Gem-Vault Faceted Core:** Counter-rotating cryptographic gimbal rings housing a faceted `OctahedronGeometry` jewel core.
- **True `THREE.Raycaster` CAD Target Lock + Non-Blocking Pass-Through:** Passive window pointer tracking casts 3D rays against tagged meshes, projects the 3D hit point to viewport coordinates for a hardware-accelerated SVG CAD reticle overlay (`XYZ`, file, verified metric), displays active `[data-cursor-id]` DOM section telemetry + NDC coords in the top-right HUD, and provides an opt-in **Inspect 3D Free** orbit toggle (`Esc` exits) without ever blocking page text selection or clicks.

---

## Audited Software Portfolio & Honest Scope Disclosures

Every system entry documents both verified capabilities **and** real observed limits, test failures, or missing dependencies:

| System | Real-Time Demo Media | Observed Verification & Honest Scope |
| :--- | :--- | :--- |
| **[AlgoStack](https://github.com/Ridhaant/AlgoStack)** | `algostack-walkthrough.mp4/.webm` (`12.3s`) + 5 `1440×900` views | `62,987` Python LOC (`root + AlgoStack/`); `unified_dash_v3.py` HTTP `200` locally. Paper/simulated ledgers with flat modelled ₹20 brokerage (no live exchange API routing); companion `AlgoStack-Public` contains `0`-byte stubs. |
| **[Nexus-Price-Bus](https://github.com/Ridhaant/Nexus-Price-Bus)** | `nexus-price-bus-walkthrough.mp4/.webm` (`4.4s`) | `5/5` pytest (`1.25s`); `1,994/2,000` ZMQ loopback ticks (`1,976 msg/s`); `0.86 ms/op` atomic `os.replace()`. No UI or historical tick DB. |
| **[VectorSweep](https://github.com/Ridhaant/VectorSweep)** | `vectorsweep-walkthrough.mp4/.webm` (`3.6s`) | `11/11` pytest (`2.91s`); `47.48M evals/s` peak (`10K×390`) and `285.64 ms` min (`32K×390`) on NumPy fallback. `win_rate=0.0` stubbed in `SweepResult`; GPU requires CUDA Toolkit + `cupy`. |
| **[SentiTrade](https://github.com/Ridhaant/SentiTrade)** | `sentitrade-walkthrough.mp4/.webm` (`5.2s`) | WSGI `/intel/` live RSS (`Nifty 25,946.2`, `+0.35 BULLISH`). Unmodified pytest runs `16/17` (`TestAnalyseText::test_bullish_keywords` returns `'NEUTRAL'` instead of `'BULLISH'`). |
| **[SentinelVault](https://github.com/Ridhaant/SentinelVault)** | `sentinelvault-walkthrough.mp4/.webm` (`43.7s`) + 5 views | Live Dash UI across `/overview`, `/crypto`, `/wallet`, `/shamir`, `/audit` (`✓ INTACT`). Unmodified pytest catches `ShamirSecretSharing` `PRIME=257` `bytearray` overflow & `ThreatDetectionEngine.check_rate_limit()` non-reentrant `self._lock` deadlock (`sentinel_vault.py:1075`). |
| **[KhetSetu](https://github.com/Ridhaant/khetsetu)** | `khetsetu-walkthrough.mp4/.webm` (`16.8s`) + 5 views + live island | `54/54` tests passing (`12` Web + `22` API + `20` Worker Pilot), `89` local WebP crops, EN/HI toggle. `/api/v1/auth/otp` fails closed (`503 SMS_NOT_CONFIGURED`); static demo uses LocalStorage. |
| **[Gem-Vault](https://github.com/Ridhaant/Gem-Vault)** | `gem-vault-walkthrough.mp4/.webm` (`6.4s`) + live 3D island | `12/12` FastAPI SQLite WAL pytest passing (`4.35s`), `Gemstone3D` canvas shader, PIN `2014` unlock. Clean DB starts at `0` boxes; `+ Create Box` in static IndexedDB fallback throws a `null.forEach` React runtime error. |
| **[Electronics CRM](https://github.com/Ridhaant/Electronics-Crm-)** | `electronics-crm-walkthrough.mp4/.webm` (`7.6s`) + live ledger | `6/6` pure unit logic tests pass (`test_server_logic.py`); static SPA (`41` invoices, `₹25.6L`, `60` units) via `handleMockApi`. `test_soneja_api.py` (`4 failed, 18 errors`) requires MongoDB + live backend host. |
| **[Om's Dehlii Darbar POS](https://github.com/omsdehliidarbarmithaiwala/Billing)** | `billing-pos-walkthrough.mp4/.webm` (`6.8s`) + active UI | Production client counter POS (`billing.js`, `1,002` lines); verified `21 Modak Box ₹500 + 500g Malai Modak ₹400 + Box ₹50 = ₹950.00`, 80mm slip & WhatsApp formatter. Client-side browser state only (no backend DB/payment gateway). |
| **[Job-Automator](https://github.com/Ridhaant/Job-Automator)** | Architecture schematic (`blueprintOnly: true`) | Explicitly disclosed as documentation-only (`README.md`, `.gitignore`, 2 SVGs in `docs/assets/`, `0` committed runnable source files). |

---

## Verified QA & Playwright Audit

Checked automatically against the built static distribution (`dist/`) via [`scripts/verify-site.mjs`](scripts/verify-site.mjs):

- **Type Checking & Build (`npm run check && npm run build`):** `0` errors across `38` checked files; `13` static routes built with sitemap (`sitemap-index.xml`).
- **Media & Streams:** Verified all `10` project routes and all `9` project walkthrough videos (`.mp4`, `.webm`, `.vtt`) plus `1440×900` high-DPI WebP screenshots.
- **Responsive Layout & Choreography:** `0` horizontal overflow across `390×844`, `768×1024`, and `1440×900`; forward/reverse scroll beats (`over_shoulder -> presenting -> contact -> workshop`), cursor telemetry updates, and non-blocking pointer pass-through verified.
- **Accessibility & Fallbacks:** **Axe WCAG 2.0 AA `0 serious/critical violations`** in Dark and Light modes across `/`, `/projects/`, `/projects/algostack/`; verified Reduced Motion fallback, WebGL-disabled static fallback, and No-JS SSR (`10` cards, `6` FAQs).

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
