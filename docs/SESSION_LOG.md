# Session log

A short record of each working session, newest first, so a new session can pick up where the last one stopped.
Read it with `CLAUDE.md` (how the project works) and `crea_DDF.md` (CREA rules and the to-do list before launch).

> This repo is **public**. Never write credentials, webhook URLs or private contact details in this file.

---

## 2026-12-20

### What was built (earlier sessions)
- Replaced the **Pillar 9 Matrix iframe** with live listings from the **CREA DDF® National Shared Pool**, filtered to Calgary and the surrounding area.
- Moved to **Astro 7 SSR**, using `@astrojs/node` standalone. A systemd service runs it on EC2 behind nginx.
  - Marketing pages stay static.
  - `/search`, `/listings/[id]`, `/api/lead`, the listing sitemap and robots are on-demand.
  - The home page and community pages get their listings from server islands (`<LiveListings server:defer>`).
- DDF data layer is in `src/lib/ddf/` (OAuth client, OData, mapper, TTL cache). Pages use the `src/lib/listings.ts` API.
- Moved the **Slack webhook server-side**. `/api/lead` has an origin check, a honeypot and a rate limit. The webhook URL is no longer in client JS.
- Wrote `crea_DDF.md`: CREA's rules plus a table showing how this site complies.
- Compliance fixes:
  - `/terms` Terms of Use page
  - `TermsNotice` next to every listing display
  - CREA's exact legal texts in `src/lib/ddf/legal.ts`
  - listing photos use `object-contain`, so watermarks stay visible
  - nginx anti-scraping: rate limit, a 403 for scraper user agents, an IP blocklist, and `deploy/scrape-report.sh`

### This session
- **Brokerage logo:** downloaded from luxiraresidential.com and saved as `src/assets/brokerage-logo.webp` (460×192). The footer shows it with `astro:assets` `<Image>` (Rule 6(c)(ii): logo on every page).
- **Placeholder text file:** `src/config/content.ts`, covering the headshot, home intro, photo badge, testimonials and About bio. Items to replace are marked `⚠️ PLACEHOLDER`.
- **About page:** removed the stat boxes under the bio.
- **"Powered by REALTOR.ca":** the owner asked for the link to open the REALTOR.ca home page. That would break Rule 6(a)(i), and the owner chose to **stay compliant**:
  - The link still goes directly to the listing on REALTOR.ca.
  - On detail pages it now sits **below the lead form**, using the `DdfAttribution` `show` prop (`both | brokerage | link`).
  - The "Listed by" brokerage line stays under the photos.
- **Project docs:**
  - added `CLAUDE.md`
  - updated `README.md` (points to the docs; quick start uses `--env-file`)
  - added this log
- **Listing cards:** the owner asked whether every card needs "Powered by REALTOR.ca". It does: Rule 6(a)(i) requires it on all displayed listing content, with a link to that listing. It stays on every card but is now a quieter line: `MLS® # · Powered by REALTOR.ca` at 11 px, under "Listed by".
- **Brokerage name in the header:** the owner confirmed the exact name, **Luxira Residential Brokerage**. The header line under the agent's name now reads "REALTOR® · Luxira Residential Brokerage" on every page (6(c)(ii) "prominently", plus RECA advertising rules). It used to show the tagline. On phones only the brokerage name shows.
- **Headshot:** the owner's photo is now `src/assets/agent-headshot.png`. It's used on the home and About pages through `astro:assets` (WebP, responsive sizes, `object-top` so the head is never cropped). `headshot` in `content.ts` imports it.
- Commit `5d62461` "Keep REALTOR.ca link compliant and add project docs" is on `main`. The owner pushed it.

### Key decisions and why
- **National Shared Pool:** the widest set of active listings for the Calgary area.
- **Live SSR rather than a nightly static rebuild:** listings stay fresh, and removed listings 404 within the cache TTL.
- **Compliance first:** a DDF® rule violation can suspend the feed (Rule 8). When a request conflicts with a rule, flag it and offer a compliant alternative.

### Gotchas
- The system Node (v22.23.2) is too old. Run `export PATH="$HOME/.nvm/versions/node/v24.11.1/bin:$PATH"` first.
- Run the built server with `node --env-file=.env dist/server/entry.mjs`. `npm start` does **not** load `.env`, so listings say "coming soon".
- To spot-check a listing, use `/listings/30606547-54-marquis-heights-se-calgary`. If it 404s, pick another from `/search`.

### Open items (waiting on the owner)
1. CREA's official **"Powered by REALTOR.ca" logo** image (6(a)(i)), to replace the text link.
2. **REALTOR.ca Analytics Web Service API** docs from the DDF® Dashboard (5(c)).
3. Replace the `⚠️ PLACEHOLDER` items in `content.ts` (headshot done), and the `socials` in `site.ts`.
4. ~~Confirm the exact registered brokerage name~~ ✅ Confirmed: **Luxira Residential Brokerage**.
5. **Rotate the DDF® credentials**, since they were shared in chat. Then update `.env` and the server's `shared/.env`.
6. Deploy:
   - re-run `deploy/setup-server.sh`
   - run `sudo nginx -t`
   - once a domain is added: follow the README domain/HTTPS steps and remove the `noindex` header.
7. Confirm any extra RECA or Pillar 9 advertising disclosures.
8. After launch, run `deploy/scrape-report.sh` regularly.
