/**
 * POST /api/lead: receives lead-form submissions and forwards them to Slack.
 * The webhook URL is a server-only secret (SLACK_WEBHOOK_URL), so it never reaches the browser.
 */
import type { APIRoute } from 'astro';
import { SLACK_WEBHOOK_URL } from 'astro:env/server';
import { EMAIL_RE, LEAD_FIELDS, MAX_LEN, slackPayload } from '@/lib/slack';

export const prerender = false;

const MAX_BODY = 20_000;
const RATE_LIMIT = 5; // submissions per IP...
const RATE_WINDOW_MS = 10 * 60_000; // ...per 10 minutes
const hits = new Map<string, number[]>();

function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.every((t) => now - t >= RATE_WINDOW_MS)) hits.delete(k);
  }
  return recent.length > RATE_LIMIT;
}

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

/** Host part of a URL string, or undefined if it isn't a valid URL. */
const hostOf = (u: string | null) => {
  try {
    return u ? new URL(u).host : undefined;
  } catch {
    return undefined;
  }
};

export const POST: APIRoute = async ({ request, site, clientAddress }) => {
  // Only accept submissions from this site's own pages. Compare hosts, not full origins:
  // behind nginx/HTTPS the server sees plain http, but the Host header is the real one.
  const host = request.headers.get('host');
  const origin = request.headers.get('origin');
  if (origin && hostOf(origin) !== host) return json({ ok: false, error: 'forbidden' }, 403);

  const raw = await request.text();
  if (raw.length > MAX_BODY) return json({ ok: false, error: 'too_large' }, 413);
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: 'bad_request' }, 400);
  }
  if (!input || typeof input !== 'object') return json({ ok: false, error: 'bad_request' }, 400);
  const body = input as Record<string, unknown>;

  // Honeypot: pretend success so bots don't retry.
  if (typeof body._gotcha === 'string' && body._gotcha) return json({ ok: true });

  // Keep only known fields, as trimmed strings.
  const data: Record<string, string> = {};
  for (const key of [...LEAD_FIELDS, 'source']) {
    const v = body[key];
    if (typeof v === 'string' && v.trim()) data[key] = v.trim().slice(0, MAX_LEN);
  }
  if (!data.name || !EMAIL_RE.test(data.email ?? '')) return json({ ok: false, error: 'invalid' }, 422);

  // nginx sets X-Real-IP; fall back to the socket address when running without it.
  const ip = request.headers.get('x-real-ip') ?? clientAddress ?? 'unknown';
  if (rateLimited(ip)) return json({ ok: false, error: 'rate_limited' }, 429);

  if (!SLACK_WEBHOOK_URL) {
    console.warn('[lead] SLACK_WEBHOOK_URL is not set; lead not delivered:', data.source);
    return json({ ok: false, error: 'not_configured' }, 503);
  }

  // Link back to the page the lead came from, but only if it's on this site.
  const referer = request.headers.get('referer');
  const path = referer && hostOf(referer) === host ? new URL(referer).pathname : '/';
  const pageUrl = new URL(path, site ?? `http://${host}`).toString();

  try {
    const res = await fetch(SLACK_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(slackPayload(data, pageUrl)),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.error(`[lead] Slack responded ${res.status}: ${(await res.text()).slice(0, 200)}`);
      return json({ ok: false, error: 'delivery_failed' }, 502);
    }
  } catch (e) {
    console.error('[lead] Slack request failed', e);
    return json({ ok: false, error: 'delivery_failed' }, 502);
  }

  return json({ ok: true });
};
