import type { APIRoute } from 'astro';
import { allListingRefs, ddfConfigured } from '@/lib/listings';
import { listingPath } from '@/lib/ddf/mapper';

export const prerender = false;

let cached: { xml: string; expires: number } | undefined;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Sitemap of on-demand pages: /search plus every active listing. Rebuilt at most hourly. */
export const GET: APIRoute = async ({ site }) => {
  if (!cached || cached.expires < Date.now()) {
    const urls = [`<url><loc>${esc(new URL('/search', site).toString())}</loc><changefreq>hourly</changefreq></url>`];
    if (ddfConfigured()) {
      try {
        for (const l of await allListingRefs()) {
          const lastmod = l.updatedAt ? `<lastmod>${new Date(l.updatedAt).toISOString()}</lastmod>` : '';
          urls.push(`<url><loc>${esc(new URL(listingPath(l), site).toString())}</loc>${lastmod}</url>`);
        }
      } catch (e) {
        console.error('[sitemap-listings]', e);
        if (cached) return xmlResponse(cached.xml); // serve the stale copy rather than an empty one
      }
    }
    cached = {
      xml: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
      expires: Date.now() + 60 * 60_000,
    };
  }
  return xmlResponse(cached.xml);
};

const xmlResponse = (xml: string) =>
  new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
