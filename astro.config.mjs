// @ts-check
import { defineConfig, envField } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// TODO: replace with your production domain (used for canonical URLs, sitemap, Open Graph).
const SITE_URL = 'https://www.example-calgary-realtor.com';

export default defineConfig({
  site: SITE_URL,
  trailingSlash: 'never',
  build: { format: 'file' },
  env: {
    schema: {
      // Embedded in the public page at build time (lead forms post straight to Slack).
      PUBLIC_SLACK_WEBHOOK_URL: envField.string({ context: 'client', access: 'public', optional: true, url: true }),
    },
  },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/404'),
      changefreq: 'weekly',
    }),
  ],
  vite: { plugins: [tailwindcss()] },
});
