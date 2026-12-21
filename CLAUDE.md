# CLAUDE.md: Calgary real estate website

Website for **Amandeep Singh, REALTOR® with Luxira Residential Brokerage** (Calgary, licensed with RECA).
Astro 7 + Tailwind 4. Live MLS® listings come from **CREA's DDF® Web API (National Shared Pool)**.
Marketing pages are static; listing routes run on a small Node server behind nginx on AWS EC2.

Read with this file:
- `README.md`: setup, env vars, Slack leads, DDF setup, deploy to EC2, domain/HTTPS steps.
- `crea_DDF.md`: all CREA DDF® rules, plus a table of how this site complies and the **to-do before launch**.
- `docs/SESSION_LOG.md`: what each past session did and decided, newest first. Add an entry at the top at the end of each session, with no secrets (the repo is public).

## Commands

The system Node (v22.23.2) is **too old** (Astro needs ≥ 22.23.4). In every new shell, first run:
```bash
export PATH="$HOME/.nvm/versions/node/v24.11.1/bin:$PATH"   # or: nvm use (reads .nvmrc = 24)
```

| Task | Command |
|---|---|
| Dev server (reads `.env`) | `npm run dev` → http://localhost:4321 |
| Build (runs `astro check` first: must show 0 errors) | `npm run build` → `dist/client` (static) + `dist/server` (Node) |
| Run the built server locally | `node --env-file=.env dist/server/entry.mjs` (add `PORT=4400` to change port). `npm start` does **not** load `.env`, so listings say "coming soon". |
| Deploy to EC2 (from laptop) | `./deploy/deploy.sh`; `./deploy/deploy.sh --rollback` to revert; first time: `./deploy/setup-server.sh` (needs `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_KEY`) |
| On the server | `sudo systemctl status\|restart realestate`, `sudo journalctl -u realestate -f`, after nginx edits: `sudo nginx -t && sudo systemctl reload nginx` |
| Scraping report (Rule 5(k)) | `ssh … 'bash -s' < deploy/scrape-report.sh` |

There are no unit tests. To verify a change, run `npm run build` with 0 errors and 0 warnings, then load the page from the dev or built server with `curl` or a browser.
A real listing for spot checks: `/listings/30606547-54-marquis-heights-se-calgary` (it may sell, so pick another from `/search` if that one 404s).

## Where to edit what

| What | File |
|---|---|
| Business details (name, brokerage, phone, WhatsApp, email, address, socials, areas) | `src/config/site.ts` |
| Page text the owner fills in (headshot, home intro, testimonials, About bio): look for `⚠️ PLACEHOLDER` | `src/config/content.ts` |
| Brokerage logo (footer, optimized by `astro:assets`) | `src/assets/brokerage-logo.webp` |
| Agent headshot (home + About, optimized by `astro:assets`) | `src/assets/agent-headshot.png` |
| CREA's required legal texts (exact wording, **do not edit**) | `src/lib/ddf/legal.ts` |
| Community guides / blog posts (Markdown content collections) | `src/content/communities/*.md`, `src/content/blog/*.md` (schema in `src/content.config.ts`) |
| Nav links | `nav` in `src/config/site.ts` |
| Social share image | `node scripts/make-og.mjs "Name"` → `public/og-default.png` |

## Architecture

- `astro.config.mjs`: `@astrojs/node` standalone adapter, `build.format: 'file'`, `trailingSlash: 'never'`. Env schema uses `astro:env` (`SLACK_WEBHOOK_URL`, `DDF_CLIENT_ID`, `DDF_CLIENT_SECRET` are server secrets; `DDF_CITIES` is public).
- Pages are prerendered by default. These are on-demand (`export const prerender = false`):
  - `src/pages/search.astro`: filters, map, pagination
  - `src/pages/listings/[id].astro`: detail page. The id is `<ListingKey>-<slug>`; a removed listing returns 404.
  - `src/pages/api/lead.ts`: lead forms → Slack, with an origin check, honeypot, and a rate limit of 5 per 10 minutes per IP
  - `src/pages/sitemap-listings.xml.ts`, `src/pages/robots.txt.ts`
- The home page and community pages are static. Their listings come from **server islands**: `<LiveListings server:defer>`, with `ListingsSkeleton` as the fallback.
- DDF data layer (`src/lib/ddf/`):
  - `client.ts`: OAuth token from `identity.crea.ca/connect/token`, plus OData requests to `ddfapi.realtor.ca/odata/v1`, with retry and backoff. Multi-value filters use `in (...)`.
  - `mapper.ts`: maps raw RESO fields to `Listing`. If a field shows up empty with real data, fix it here.
  - `types.ts`, `cache.ts`: TTL/LRU cache.
- `src/lib/listings.ts`: the only API pages use: `searchListings`, `getListing`, `getCommunityListings`, `getLatestListings`. It caches search results for 5 min, details for 15 min, and office (brokerage) names for 24 h.
- Community → DDF matching:
  - A town (e.g. Airdrie) matches on `City`.
  - A Calgary neighbourhood matches on `SubdivisionName`.
  - When the names differ, override with `ddfCommunities` in frontmatter (e.g. Kensington uses Hillhurst, West Hillhurst, Sunnyside).
- Listing components are in `src/components/listings/`. `DdfAttribution.astro` has a `show` prop (`both | brokerage | link`).
- SEO: `SEO.astro`, `JsonLd.astro`, and `src/lib/schema.ts` (RealEstateAgent, WebSite, BreadcrumbList, FAQPage, Place, BlogPosting, Person, RealEstateListing).
- Deploy (`deploy/`):
  - Releases go in `/var/www/realestate/releases/`, with a `current` symlink. Secrets are in `/var/www/realestate/shared/.env`.
  - systemd unit `realestate` runs on `127.0.0.1:4321`.
  - nginx (`deploy/nginx.conf`) serves `dist/client`, proxies the rest to Node with a short `proxy_cache`, and applies:
    - a rate limit of 60 requests/min per IP (burst 40, 429)
    - a 403 for scraper user agents
    - an IP blocklist at `/etc/nginx/realestate-blocklist.conf`
  - The site is still on the bare EC2 IP, so nginx sends `X-Robots-Tag: noindex`. Remove it when a domain is added (see README).

## Rules you must not break (CREA DDF®: see `crea_DDF.md`)

- **Secrets:** DDF credentials and the Slack webhook live only in `.env` (gitignored) and the server's `shared/.env`. Never commit them, print them, or send them anywhere except CREA's token endpoint or Slack.
- **"Powered by REALTOR.ca"** must link **directly to that listing on REALTOR.ca**, never the REALTOR.ca home page (Rule 6(a)(i)). The owner asked once to link to the home page instead and chose to stay compliant. On detail pages the link sits at the bottom, after the lead form.
- **Listing brokerage name** must show **with** the listing: on every card, and under the photos on the detail page (6(a)(ii)).
- **Photos:** use `object-contain`, with no cropping or hover zoom, so CREA watermarks stay visible (6(a)(iii)).
- **Listing data is shown as received** (Rule 3): don't rewrite remarks, don't add reviews or comments on listings (5(g)), and show active for-sale listings only.
- **Legal texts** in `src/lib/ddf/legal.ts` are CREA's exact wording. The trademark text goes in the footer of every page. The Terms of Use (`/terms`) are accepted by browse-wrap: `TermsNotice.astro` must stay next to every listing display (search, detail page, `LiveListings`).
- **No login wall** on listings: Boards and REALTOR.ca must be able to check the site (8(a)).
- **Testimonials and stats must be real** (RECA advertising rules).

## Status (as of 2026-12-20)

Done:
- DDF integration, tested with real credentials
- server-side Slack leads
- Terms of Use page
- footer legal text and brokerage logo
- anti-scraping in nginx
- `src/config/content.ts` for placeholder text
- About-page stat boxes removed

Still open (also tracked in `crea_DDF.md` → "To-do before launch"):
1. **6(a)(i):** swap the text "Powered by REALTOR.ca" link for CREA's **official logo image** (at least 90 px, 1:1) in `DdfAttribution.astro`. *Waiting on the owner for the file.*
2. **5(c):** integrate the **REALTOR.ca Analytics Web Service API** (listing views and clicks). *Waiting on the API docs from the DDF® Dashboard.*
3. Replace the `⚠️ PLACEHOLDER` items in `src/config/content.ts` (testimonials, bio, "100+ Happy clients" badge) and the `socials` in `site.ts`, which are bare instagram.com, facebook.com and linkedin.com URLs.
4. ~~Confirm the brokerage's exact registered name~~ ✅ Owner confirmed **Luxira Residential Brokerage** (2026-12-20). It now also shows in the header on every page.
5. Confirm any extra RECA or Pillar 9 advertising disclosures.
6. Deploy: re-run `deploy/setup-server.sh` (it creates the nginx blocklist file), run `sudo nginx -t` (the nginx config hasn't been tested locally), then, once there's a domain, follow the README domain/HTTPS steps.
7. After launch, run `deploy/scrape-report.sh` regularly.

The owner commits directly on `main` (remote: `origin`). **Only commit or push when the owner asks.**

## Conventions

- Path alias `@/` = `src/`.
- Keep user-facing copy in Canadian English (neighbourhood, centre).
- Prefer editing `site.ts` or `content.ts` over hard-coding text in pages.
- `netlify.toml` and `vercel.json` are leftovers from the old static version and aren't used.
