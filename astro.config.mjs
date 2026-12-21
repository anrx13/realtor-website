// @ts-check
import { defineConfig, envField } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import node from '@astrojs/node';

// Public URL of the site, used for canonical URLs, sitemap, robots.txt and Open Graph.
// Set SITE_URL at build time (deploy/deploy.sh does this), e.g. SITE_URL=https://www.yourdomain.com
const SITE_URL = (process.env.SITE_URL || 'https://www.example-calgary-realtor.com').replace(/\/$/, '');

export default defineConfig({
  site: SITE_URL,
  trailingSlash: 'never',
  build: { format: 'file' },
  // Pages are prerendered (static) by default. Listing routes opt into on-demand
  // rendering with `export const prerender = false` and run on the Node server.
  adapter: node({ mode: 'standalone' }),
  env: {
    schema: {
      // Slack Incoming Webhook for lead forms. Server-only: forms post to /api/lead, which forwards to Slack.
      SLACK_WEBHOOK_URL: envField.string({ context: 'server', access: 'secret', optional: true, url: true }),
      // CREA DDF® Web API credentials (DDF Dashboard → your data feed). Read at runtime on the server only.
      DDF_CLIENT_ID: envField.string({ context: 'server', access: 'secret', optional: true }),
      DDF_CLIENT_SECRET: envField.string({ context: 'server', access: 'secret', optional: true }),
      // Comma-separated cities to show from the National Shared Pool.
      DDF_CITIES: envField.string({
        context: 'server',
        access: 'public',
        default: 'Calgary,Airdrie,Cochrane,Chestermere,Okotoks,Canmore',
      }),
    },
  },
  integrations: [
    sitemap({
      // On-demand pages (/search, /listings/*) are listed in /sitemap-listings.xml instead.
      filter: (page) => !page.includes('/404'),
      changefreq: 'weekly',
    }),
  ],
  vite: { plugins: [tailwindcss()] },
});
