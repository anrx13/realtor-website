/**
 * CREA DDF® Web API client (RESO / OData v4, OAuth2 client credentials).
 * Server-only: imports secrets from astro:env/server, so it can never be bundled for the browser.
 *
 * Endpoint details come from CREA's DDF Web API. If CREA changes them, this is the only file to update.
 */
import { DDF_CLIENT_ID, DDF_CLIENT_SECRET } from 'astro:env/server';

const TOKEN_URL = 'https://identity.crea.ca/connect/token';
const API_BASE = 'https://ddfapi.realtor.ca/odata/v1';
const SCOPE = 'DDFApi_Read';
const TIMEOUT_MS = 10_000;

export class DdfNotConfiguredError extends Error {
  constructor() {
    super('DDF_CLIENT_ID / DDF_CLIENT_SECRET are not set');
  }
}

export class DdfError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}

export const ddfConfigured = () => Boolean(DDF_CLIENT_ID && DDF_CLIENT_SECRET);

let token: { value: string; expires: number } | undefined;
let tokenRequest: Promise<string> | undefined;

async function getToken(): Promise<string> {
  if (!ddfConfigured()) throw new DdfNotConfiguredError();
  if (token && token.expires > Date.now()) return token.value;
  tokenRequest ??= (async () => {
    try {
      const res = await fetch(TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'client_credentials',
          client_id: DDF_CLIENT_ID!,
          client_secret: DDF_CLIENT_SECRET!,
          scope: SCOPE,
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) throw new DdfError(`DDF token request failed (${res.status})`, res.status);
      const json = (await res.json()) as { access_token: string; expires_in?: number };
      // Refresh a minute before it expires (tokens last ~1 hour).
      token = { value: json.access_token, expires: Date.now() + ((json.expires_in ?? 3600) - 60) * 1000 };
      return token.value;
    } finally {
      tokenRequest = undefined;
    }
  })();
  return tokenRequest;
}

export interface ODataParams {
  $filter?: string;
  $orderby?: string;
  $top?: number;
  $skip?: number;
  $count?: boolean;
  $select?: string;
}

export interface ODataResponse<T> {
  value: T[];
  '@odata.count'?: number;
}

/** GET an OData entity set, e.g. odata('Property', { $filter: "City eq 'Calgary'" }). */
export async function odata<T>(entity: string, params: ODataParams = {}): Promise<ODataResponse<T>> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') qs.set(k, String(v));
  const url = `${API_BASE}/${entity}?${qs.toString().replace(/\+/g, '%20')}`;

  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${await getToken()}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.ok) return (await res.json()) as ODataResponse<T>;

    if (res.status === 401 && attempt === 0) {
      token = undefined; // expired or revoked; get a new one and retry once
      continue;
    }
    if ((res.status === 429 || res.status >= 500) && attempt < 2) {
      const retryAfter = Number(res.headers.get('retry-after')) || 0;
      await new Promise((r) => setTimeout(r, Math.max(retryAfter * 1000, 500 * 2 ** attempt)));
      continue;
    }
    const body = await res.text().catch(() => '');
    console.error(`[ddf] ${res.status} ${url}\n${body.slice(0, 500)}`);
    throw new DdfError(`DDF request failed (${res.status})`, res.status);
  }
}

/** Escape a string for use inside an OData string literal. */
export const odataString = (s: string) => `'${s.replace(/'/g, "''")}'`;
