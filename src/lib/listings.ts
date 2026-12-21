/**
 * Listings API used by pages and components. It wraps the CREA DDF® Web API with a cache.
 * Pages only import from here, so the data source can later become a local replica
 * (e.g. SQLite synced on ModificationTimestamp) without touching any page.
 */
import { DDF_CITIES } from 'astro:env/server';
import { odata, odataString, ddfConfigured, DdfNotConfiguredError } from './ddf/client';
import { TtlCache, memoize } from './ddf/cache';
import { toListing } from './ddf/mapper';
import type { DdfOffice, DdfProperty, Listing } from './ddf/types';

export type { Listing } from './ddf/types';
export { DdfNotConfiguredError, ddfConfigured };

const SEARCH_TTL = 5 * 60_000;
const DETAIL_TTL = 15 * 60_000;
const OFFICE_TTL = 24 * 60 * 60_000;
export const PAGE_SIZE = 24;
/** DDF caps $top at 100 records per request. */
const MAX_TOP = 100;

export const CITIES = DDF_CITIES.split(',').map((c) => c.trim()).filter(Boolean);

export const PROPERTY_TYPES = {
  house: { label: 'House', structure: 'House' },
  townhouse: { label: 'Townhouse', structure: 'Row / Townhouse' },
  apartment: { label: 'Condo / apartment', structure: 'Apartment' },
  duplex: { label: 'Duplex', structure: 'Duplex' },
} as const;
export type PropertyTypeKey = keyof typeof PROPERTY_TYPES;

export const SORTS = {
  newest: { label: 'Newest', orderby: 'OriginalEntryTimestamp desc' },
  'price-asc': { label: 'Price (low to high)', orderby: 'ListPrice asc' },
  'price-desc': { label: 'Price (high to low)', orderby: 'ListPrice desc' },
} as const;
export type SortKey = keyof typeof SORTS;

export interface SearchQuery {
  /** Cities to include. Defaults to all configured CITIES. */
  cities?: string[];
  /** DDF SubdivisionName values (Calgary neighbourhoods), matched exactly. */
  communities?: string[];
  minPrice?: number;
  maxPrice?: number;
  beds?: number;
  baths?: number;
  type?: PropertyTypeKey;
  sort?: SortKey;
  page?: number;
  pageSize?: number;
}

export interface SearchResult {
  listings: Listing[];
  total: number;
  page: number;
  pageCount: number;
}

const searchCache = new TtlCache<Promise<SearchResult>>(300);
const detailCache = new TtlCache<Promise<Listing | null>>(500);
const officeCache = new TtlCache<Promise<string | undefined>>(2000);

// DDF rejects `or` chains longer than ~15 terms, but accepts `in (...)` lists of 100+.
const anyOf = (field: string, values: string[]) =>
  values.length ? `${field} in (${values.map(odataString).join(',')})` : undefined;

function buildFilter(q: SearchQuery): string {
  const cities = q.cities?.length ? q.cities : CITIES;
  return [
    // For-sale listings only (lease listings have no ListPrice).
    'ListPrice gt 0',
    // Sellers can opt out of internet display; DDF terms require honouring it.
    'InternetEntireListingDisplayYN eq true',
    anyOf('City', cities),
    q.communities?.length ? anyOf('SubdivisionName', q.communities) : undefined,
    q.minPrice ? `ListPrice ge ${Math.floor(q.minPrice)}` : undefined,
    q.maxPrice ? `ListPrice le ${Math.floor(q.maxPrice)}` : undefined,
    q.beds ? `BedroomsTotal ge ${Math.floor(q.beds)}` : undefined,
    q.baths ? `BathroomsTotalInteger ge ${Math.floor(q.baths)}` : undefined,
    q.type ? `StructureType/any(s: s eq ${odataString(PROPERTY_TYPES[q.type].structure)})` : undefined,
  ]
    .filter(Boolean)
    .join(' and ');
}

/** Look up brokerage names for the given office keys (batched, cached for a day). */
async function officeNames(keys: string[]): Promise<Map<string, string | undefined>> {
  const unique = [...new Set(keys)].slice(0, MAX_TOP);
  const missing = unique.filter((k) => !officeCache.get(k));
  let batch: Promise<Map<string, string | undefined>> | undefined;
  if (missing.length) {
    batch = odata<DdfOffice>('Office', { $filter: anyOf('OfficeKey', missing), $top: MAX_TOP }).then(
      (r) => new Map(r.value.map((o) => [o.OfficeKey, o.OfficeName ?? undefined])),
    );
    batch.catch((e) => console.error('[listings] brokerage lookup failed', e));
  }
  const names = await Promise.all(
    unique.map((k) =>
      memoize(officeCache, k, OFFICE_TTL, async () => (await batch)?.get(k)).catch(() => undefined),
    ),
  );
  return new Map(unique.map((k, i) => [k, names[i]]));
}

async function withBrokerages(raw: DdfProperty[]): Promise<Listing[]> {
  const offices = await officeNames(raw.map((p) => p.ListOfficeKey).filter((k): k is string => !!k));
  return raw.map((p) => toListing(p, p.ListOfficeKey ? offices.get(p.ListOfficeKey) : undefined));
}

export function searchListings(q: SearchQuery = {}): Promise<SearchResult> {
  const pageSize = Math.min(q.pageSize ?? PAGE_SIZE, MAX_TOP);
  const page = Math.max(1, Math.floor(q.page ?? 1));
  const params = {
    $filter: buildFilter(q),
    $orderby: SORTS[q.sort ?? 'newest'].orderby,
    $top: pageSize,
    $skip: (page - 1) * pageSize,
    $count: true,
  };
  return memoize(searchCache, JSON.stringify(params), SEARCH_TTL, async () => {
    const res = await odata<DdfProperty>('Property', params);
    const listings = await withBrokerages(res.value);
    // Seed the detail cache so clicking through from search is instant.
    for (const l of listings) detailCache.set(l.id, Promise.resolve(l), DETAIL_TTL);
    const total = res['@odata.count'] ?? listings.length;
    return { listings, total, page, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
  });
}

/** One listing by ListingKey, or null if it's no longer in the feed (sold, expired or withdrawn). */
export function getListing(id: string): Promise<Listing | null> {
  return memoize(detailCache, id, DETAIL_TTL, async () => {
    const res = await odata<DdfProperty>('Property', { $filter: `ListingKey eq ${odataString(id)}`, $top: 1 });
    if (!res.value.length || res.value[0].InternetEntireListingDisplayYN === false) return null;
    return (await withBrokerages(res.value))[0];
  });
}

export const getLatestListings = (n = 6) => searchListings({ pageSize: n }).then((r) => r.listings);

/** Listings for a community guide: a town (by City) or a Calgary neighbourhood (by SubdivisionName). */
export function getCommunityListings(c: { name: string; city: string; ddfCommunities?: string[] }, n = 9) {
  const isTown = c.city.toLowerCase() === c.name.toLowerCase();
  return searchListings(
    isTown ? { cities: [c.city], pageSize: n } : { cities: [c.city], communities: c.ddfCommunities ?? [c.name], pageSize: n },
  );
}

/** Every active listing id + update time, for the listings sitemap. Capped to keep it cheap. */
export async function allListingRefs(limit = 2000): Promise<Pick<Listing, 'id' | 'address' | 'city' | 'updatedAt'>[]> {
  const out: Pick<Listing, 'id' | 'address' | 'city' | 'updatedAt'>[] = [];
  for (let skip = 0; skip < limit; skip += MAX_TOP) {
    const res = await odata<DdfProperty>('Property', {
      $filter: buildFilter({}),
      $orderby: 'OriginalEntryTimestamp desc',
      $top: MAX_TOP,
      $skip: skip,
    });
    out.push(...res.value.map((p) => toListing(p)));
    if (res.value.length < MAX_TOP) break;
  }
  return out;
}
