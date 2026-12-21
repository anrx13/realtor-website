# Calgary Real Estate Website

> Starting a new work session? Read **`CLAUDE.md`** (project map, rules, current status) and **`crea_DDF.md`** (CREA DDF® rules and the to-do list).

A fast, SEO-focused real estate site built with **Astro 7 + Tailwind CSS 4**. Listings come live from **CREA's DDF® Web API** (National Shared Pool) and are shown as native, indexable pages: search with filters and a map, a page for each listing, and live listings on every community guide. Marketing pages stay static. Only the listing routes run on a small Node server.

## Quick start

```bash
nvm use            # Node 24 (Astro requires >= 22.23.4)
npm install
cp .env.example .env   # add SLACK_WEBHOOK_URL and DDF_CLIENT_ID / DDF_CLIENT_SECRET
npm run dev            # http://localhost:4321
npm run build          # type-check + build to dist/client (static) and dist/server (Node)
node --env-file=.env dist/server/entry.mjs   # run the built server with your .env
```

## Make it yours (checklist)

1. **`src/config/site.ts`**: name, brokerage, phone, **WhatsApp number**, email, address, socials. Everything flows from here.
2. **Domain**: set `SITE_URL` when building (`deploy/deploy.sh` does this). `robots.txt` and the sitemaps are generated from it.
3. **Listings**: see "Listings (CREA DDF®)" below.
4. **Slack leads**: see "Lead forms → Slack" below.
5. **Photo and page text**: your headshot is `src/assets/agent-headshot.png` (replace the file to change it). Edit **`src/config/content.ts`** for the home intro, testimonials and bio. Everything marked `⚠️ PLACEHOLDER` needs your real content.
6. **Share image**: `node scripts/make-og.mjs "Your Name"` regenerates `public/og-default.png`.
7. **Content**: review the community copy in `src/content/communities/`. The brokerage logo is `src/assets/brokerage-logo.webp`.

## Adding content (the SEO engine)

- **New community page**: add `src/content/communities/<slug>.md` (copy an existing one). It automatically gets a page at `/communities/<slug>`, live listings for that community, FAQ structured data, footer and hub links, and a sitemap entry.
- **New blog post**: add `src/content/blog/<slug>.md`. Use `relatedCommunities` to cross-link.

Aim for unique, genuinely local content on each page (300+ words). Listing pages are indexable, but the same listings appear on many REALTOR® sites, so your community guides and blog posts are still what set you apart.

## What's built in

- Unique titles, descriptions and canonicals, Open Graph and Twitter cards, and an auto-generated `sitemap-index.xml`
- JSON-LD structured data: `RealEstateAgent` on every page, plus `WebSite`, `BreadcrumbList`, `FAQPage`, `Place`, `BlogPosting` and `Person` where they apply
- Native DDF listings: `/search` (filters, map, pagination), `/listings/<id>` (gallery, details, map, lead form, `RealEstateListing` JSON-LD) and `/sitemap-listings.xml`
- Lead forms (contact, buyer, home valuation) sent to Slack through `/api/lead`, with a spam honeypot and rate limiting, a floating WhatsApp button, and WhatsApp messages prefilled per community
- CREA/REALTOR®/MLS® trademark text and the DDF® disclaimer in the footer, plus the listing brokerage and a "Powered by REALTOR.ca" link on every listing (confirm the wording with your brokerage)

## Lead forms → Slack

Forms post to the site's own **`/api/lead`** endpoint (`src/pages/api/lead.ts`), and the server forwards each lead to a Slack Incoming Webhook. `src/lib/slack.ts` builds the message.

- The webhook URL is the **server-only** secret `SLACK_WEBHOOK_URL`. It is never in the page source or the built JS.
- The endpoint:
  - accepts requests from this site's own origin only
  - keeps only the known form fields and validates name and email
  - drops honeypot submissions silently
  - rate-limits each IP to 5 submissions per 10 minutes
  - escapes user text so it can't trigger `@channel`/`@here` or inject links
- The form shows a real success or error message, because it can read the server's reply (unlike the old browser-to-Slack `no-cors` post).

**Setup:** put `SLACK_WEBHOOK_URL` in `.env`. `deploy/deploy.sh` copies it to the server, where it sits with the DDF credentials in `/var/www/realestate/shared/.env`. Create a webhook at https://api.slack.com/apps → your app → **Incoming Webhooks**.

## Listings (CREA DDF®)

Listings come from the CREA DDF® Web API (RESO / OData, OAuth2 client credentials):

1. In the **DDF® Dashboard** (REALTOR Link® → DDF®), create a **National Shared Pool** data feed for this website and copy its **client ID and secret**.
2. Put them in `.env` as `DDF_CLIENT_ID` and `DDF_CLIENT_SECRET`. Optionally set `DDF_CITIES` (default: Calgary, Airdrie, Cochrane, Chestermere, Okotoks, Canmore).
3. These are server-only secrets. They're never in the built HTML/JS, and `deploy/deploy.sh` copies them to `/var/www/realestate/shared/.env` on the server.

Without credentials the site still works and the listing sections say "coming soon".

**How it fits together**
- `src/lib/ddf/client.ts`: token and OData requests, with retries. CREA's endpoints are defined only here.
- `src/lib/ddf/mapper.ts`: maps DDF (RESO) fields to the site's `Listing` type. If a field shows up empty with your real feed, fix it here.
- `src/lib/listings.ts`: the search, detail and community functions that pages use. It caches results in memory (search 5 min, detail 15 min, brokerage names 24 h), and nginx micro-caches on top.
- Home and community pages are static. Their listing sections are **server islands** (`LiveListings.astro`) that load right after the page.
- **Community matching:** a town guide (e.g. Airdrie) matches on `City`. A Calgary neighbourhood matches on the MLS® community name (`SubdivisionName`). When the MLS® name differs from the guide name, add `ddfCommunities` to the guide's frontmatter. For example, Kensington uses `[Hillhurst, West Hillhurst, Sunnyside]`. Check these against real listings once your feed is live.
- **Compliance:** cards and detail pages show the listing brokerage, the MLS® number and a "Powered by REALTOR.ca" link to the listing. Listings that leave the feed return 404. Check the display rules in your DDF® agreement with your brokerage.

## Deploy to AWS EC2 (nginx + Node)

The `deploy/` folder has everything needed. The site is built **on your machine** and pushed over SSH. nginx serves the static pages, and a small Node server (systemd service `realestate`) handles `/search`, `/listings/*`, `/api/lead`, the listing sitemap and server islands.

**1. EC2 prerequisites**
- An Ubuntu 22.04/24.04 instance (Amazon Linux 2023 also works). A t3.micro or t4g.nano is plenty.
- Security group inbound rules: **TCP 22** (your IP) and **TCP 80** (0.0.0.0/0). Add **443** when you enable HTTPS.
- An Elastic IP is recommended, so the address doesn't change on restart.

**2. One-time server setup** (installs nginx, Node.js 24, the site config and the systemd service):
```bash
export DEPLOY_HOST=<EC2 public IP>  DEPLOY_USER=ubuntu  DEPLOY_KEY=~/.ssh/<your-key>.pem
./deploy/setup-server.sh
```
(Use `DEPLOY_USER=ec2-user` on Amazon Linux.)

**3. Deploy** (run every time you change the site):
```bash
./deploy/deploy.sh             # builds with SITE_URL=http://$DEPLOY_HOST, uploads, switches live
./deploy/deploy.sh --rollback  # instantly go back to the previous release
```
Each deploy is a new folder in `/var/www/realestate/releases/`, and `current` is switched over in one step. The last 5 are kept. Each deploy:
- installs the runtime dependencies (`npm ci --omit=dev`, skipped when the lockfile is unchanged)
- restarts the Node service and health-checks `/search`, rolling back automatically if it fails

The `DDF_*` values and `SLACK_WEBHOOK_URL` in `.env` are copied to the server's `shared/.env`. Keys you leave out keep their current server value.

Server logs: `sudo journalctl -u realestate -f`.

**What nginx does** (`deploy/nginx.conf`):
- Clean URLs (`/about` → `about.html`), with 301 redirects from `.html` and trailing-slash URLs
- Everything that isn't a static file is proxied to Node on `127.0.0.1:4321`, with a short `proxy_cache` (an `X-Cache` header shows HIT/MISS)
- gzip compression
- 1-year immutable caching for `/_astro/*` assets
- Security headers

**While on the IP only:** nginx sends `X-Robots-Tag: noindex`, so Google won't index the bare IP as a duplicate. Don't submit to Search Console yet.

**When you get a domain:**
1. Point its DNS **A record** at the Elastic IP.
2. In `deploy/nginx.conf`, set `server_name yourdomain.com www.yourdomain.com;` and **delete both `X-Robots-Tag` lines**. Then re-run `./deploy/setup-server.sh`.
3. Enable free HTTPS on the server: `sudo apt install -y certbot python3-certbot-nginx && sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com`
4. Deploy with the real URL: `SITE_URL=https://www.yourdomain.com ./deploy/deploy.sh`
5. Submit `https://www.yourdomain.com/sitemap-index.xml` and `/sitemap-listings.xml` in Google Search Console, and link the site from your Google Business Profile.

> `netlify.toml` and `vercel.json` are from the old fully static version. Listings now need a Node server, so using those hosts would mean swapping `@astrojs/node` for the `@astrojs/netlify` or `@astrojs/vercel` adapter.
