import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';

// Single configurable repository slug driving `site` and `base` across build and sitemap.
const REPO_SLUG = 'portfolio';

export default defineConfig({
  site: 'https://ridhaant.github.io',
  base: `/${REPO_SLUG}`,
  output: 'static',
  trailingSlash: 'ignore',
  integrations: [react(), sitemap()],
});
