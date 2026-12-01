# Credits, Licenses & Notices

## Cinematic portfolio homepage

- [GSAP and ScrollTrigger](https://gsap.com/) 3.15.1 animate the entrance and guide the scroll chapters. The browser builds retain their original notices.
- [Lenis](https://github.com/darkroomengineering/lenis) 1.3.29 runs on GSAP’s animation ticker, with native scrolling available when motion is paused.
- [Vanta NET](https://github.com/tengbao/vanta) 0.5.24 and [Three.js](https://threejs.org/) r187 render the contact section’s network.
- [React Bits ClickSpark](https://reactbits.dev/animations/click-spark) provides feedback on chapter and failover controls. The integration clamps the first animation frame’s elapsed time to zero or greater.
- The startup replay adapts the MIT-licensed [Magic UI Terminal from 21st.dev](https://21st.dev/%40dillionverma/components/terminal). Its notice is included in the vendor directory.
- [Clash Display](https://www.fontshare.com/fonts/clash-display) is served by Fontshare for project headlines. [Supahero](https://supahero.io/) informed the full-screen hero framing.
- The POS and KhetSetu scenes use the product and produce photographs from their published application catalogues. [Darbar Billing](https://github.com/omsdehliidarbarmithaiwala/Billing) · [KhetSetu](https://github.com/Ridhaant/khetsetu)
- Third-party notices for the homepage integrations are in [`public/assets/vendor`](public/assets/vendor/). The project models, materials, and shaders were created for this portfolio.

This portfolio (`https://ridhaant.github.io/portfolio/`) uses the following packages, fonts, and project assets:

- **Framework & Tooling:**
  - [Astro](https://astro.build/) & `@astrojs/react`, `@astrojs/sitemap`, `@astrojs/check` — MIT License.
  - [React](https://react.dev/) & `react-dom` — MIT License.
  - [Motion](https://motion.dev/) (`motion/react` `useScroll`, `useReducedMotion`, `MotionConfig`) — MIT License.
- **Self-Hosted Fonts:**
  - [`@fontsource/geist`](https://fontsource.org/fonts/geist) (Geist Sans by Vercel) — SIL Open Font License 1.1.
  - [`@fontsource/ibm-plex-mono`](https://fontsource.org/fonts/ibm-plex-mono) (IBM Plex Mono by IBM) — SIL Open Font License 1.1.
- **Interactive Behavior References (Implemented Directly Without Copied Proprietary Code):**
  - Scoped hero cursor spotlight & target reticle inspired by [21st.dev Motion Primitives Cursor](https://21st.dev/@ibelick/components/cursor) and [React Bits Target Cursor](https://reactbits.dev/animations/target-cursor).
  - Sticky chapter scroll progression & SVG path trace inspired by [21st.dev Interactive Scrolling Story](https://21st.dev/@minhxthanh/components/interactive-scrolling-story-component), [21st.dev SVG Follow Scroll](https://21st.dev/@reuno-ui/components/svg-follow-scroll), and [Aceternity Sticky Scroll Reveal](https://ui.aceternity.com/components/sticky-scroll-reveal), implemented natively using `motion/react` and semantic HTML/SVG.
- **Project Screenshots & Evidence:**
  - `public/images/algostack-equity.webp`, `algostack-commodity.webp`, `sentitrade-dash.webp`, `sentinelvault-overview.webp`, `khetsetu-catalogue.webp`, `gemvault-inventory.webp`, and `electronics-crm-dashboard.webp` were captured from Ridhaant Thackur's public repositories (`Ridhaant/*`) during Playwright verification runs and optimized locally to WebP.
  - All SVG diagrams (Hero System Trace, AlgoStack sticky architecture, Nexus data path, VectorSweep grid, SentiTrade pipeline, SentinelVault role matrix) are original drawings authored from repository source code.
