# Calgary Real Estate Website

A fast, SEO-focused real estate site built with **Astro 7 + Tailwind CSS 4**. Listings come from the **Pillar 9 Matrix IDX** iframe, and the SEO comes from the community guides, blog posts and service pages around it.

## Quick start

```bash
nvm use            # Node 24 (Astro requires >= 22.23.4)
npm install
cp .env.example .env   # add PUBLIC_SLACK_WEBHOOK_URL
npm run dev            # http://localhost:4321
npm run build          # type-check + static build to /dist
npm run preview
```

## Make it yours (checklist)

1. **`src/config/site.ts`**: name, brokerage, phone, **WhatsApp number**, email, address, socials, IDX URL. Everything flows from here.
2. **`astro.config.mjs`** and **`public/robots.txt`**: replace `https://www.example-calgary-realtor.com` with your domain.
3. **Slack leads**: see "Lead forms → Slack" below.
4. **Photos**: add `public/agent.jpg` and swap the placeholder blocks in `src/pages/index.astro` and `src/pages/about.astro`.
5. **Share image**: `node scripts/make-og.mjs "Your Name"` regenerates `public/og-default.png`.
6. **Content**: replace the placeholder testimonials, bio and stats, and review the community copy in `src/content/communities/`.

## Adding content (the SEO engine)

- **New community page**: add `src/content/communities/<slug>.md` (copy an existing one). It automatically gets a page at `/communities/<slug>`, an embedded IDX search, FAQ structured data, footer and hub links, and a sitemap entry.
- **New blog post**: add `src/content/blog/<slug>.md`. Use `relatedCommunities` to cross-link.

Aim for unique, genuinely local content on each page (300+ words). The iframe listings are **not** indexed as your content, so these pages are what rank.

## What's built in

- Unique titles, descriptions and canonicals, Open Graph and Twitter cards, and an auto-generated `sitemap-index.xml`
- JSON-LD structured data: `RealEstateAgent` on every page, plus `WebSite`, `BreadcrumbList`, `FAQPage`, `Place`, `BlogPosting` and `Person` where they apply
- The IDX iframe loads lazily and blocks the page jump that the Pillar 9 EULA screen otherwise causes
- Lead forms (contact, buyer, home valuation) posted straight to Slack, with a spam honeypot, a floating WhatsApp button, and WhatsApp messages prefilled per community
- CREA/REALTOR®/MLS® trademark text and the IDX disclaimer in the footer (confirm the wording with your brokerage)

## Lead forms → Slack

Forms post **directly from the browser** to a Slack Incoming Webhook (`src/lib/slack.ts` builds the message, and `src/components/LeadForm.astro` sends it). There's no server, so the site is 100% static.

- The webhook URL comes from `PUBLIC_SLACK_WEBHOOK_URL` and is **embedded in the public page** at build time. Anyone viewing the page source can see it and post to the channel. If spam shows up, regenerate the webhook in Slack and update the env var.
- Slack webhooks don't support CORS, so the form sends a form-encoded `payload` in `no-cors` mode. The browser can't read Slack's reply, so the form shows success once the request is sent.
- Built in: a spam honeypot, email validation, and escaping so typed text can't trigger `@channel`/`@here`.

**Setup:** add `PUBLIC_SLACK_WEBHOOK_URL` to `.env` (local) and to Netlify → *Site configuration → Environment variables*, then redeploy. A webhook is created at https://api.slack.com/apps → your app → **Incoming Webhooks**.

## Deploy

- **Netlify**: `netlify.toml` is included
- **Vercel**: `vercel.json` (clean URLs) is included (works now that the site is fully static)
- **Cloudflare Pages**: build `npm run build`, output `dist`, and set env `NODE_VERSION=24`

Set `PUBLIC_SLACK_WEBHOOK_URL` in Netlify's environment variables (it's needed at build time). After launch, submit `/sitemap-index.xml` in Google Search Console and link the site from your Google Business Profile, using the same name, address and phone as `site.ts`.
