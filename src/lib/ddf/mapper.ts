import type { DdfProperty, Listing } from './types';

const num = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const str = (v: string | null | undefined) => (v && v.trim() ? v.trim() : undefined);
/** DDF sends ListingURL without a scheme ("www.realtor.ca/..."), which browsers would treat as a relative link. */
const absoluteHttps = (u?: string) => (u ? (/^https?:\/\//i.test(u) ? u : `https://${u.replace(/^\/+/, '')}`) : undefined);

/**
 * Turn a raw DDF record into the site's Listing shape.
 * Values are passed through unchanged (no rewriting of remarks, prices or photos), as the DDF terms require.
 */
export function toListing(p: DdfProperty, brokerage?: string): Listing {
  const photos = (p.Media ?? [])
    .filter((m) => m.MediaURL && (!m.MediaCategory || /photo/i.test(m.MediaCategory)))
    .sort((a, b) => Number(b.PreferredPhotoYN ?? 0) - Number(a.PreferredPhotoYN ?? 0) || (a.Order ?? 0) - (b.Order ?? 0))
    .map((m) => ({ url: m.MediaURL!, caption: str(m.LongDescription) }));

  // Sellers can hide the address; then hide the exact map location too.
  const showAddress = p.InternetAddressDisplayYN !== false;
  const lat = showAddress ? num(p.Latitude) : undefined;
  const lng = showAddress ? num(p.Longitude) : undefined;

  return {
    id: p.ListingKey,
    mlsNumber: str(p.ListingId),
    price: num(p.ListPrice),
    beds: num(p.BedroomsTotal),
    baths: num(p.BathroomsTotalInteger),
    halfBaths: num(p.BathroomsPartial),
    livingArea: num(p.LivingArea),
    livingAreaUnits: str(p.LivingAreaUnits),
    yearBuilt: num(p.YearBuilt),
    address: (showAddress && str(p.UnparsedAddress)) || 'Address not disclosed',
    city: str(p.City),
    province: str(p.StateOrProvince),
    postalCode: showAddress ? str(p.PostalCode) : undefined,
    community: str(p.SubdivisionName),
    // 0,0 means "no coordinates" in some feeds.
    lat: lat && lng ? lat : undefined,
    lng: lat && lng ? lng : undefined,
    propertyType: str(p.PropertySubType),
    structureType: p.StructureType?.filter(Boolean).join(', ') || undefined,
    remarks: str(p.PublicRemarks),
    photos,
    officeKey: str(p.ListOfficeKey),
    brokerage,
    realtorCaUrl: absoluteHttps(str(p.ListingURL) ?? str(p.MoreInformationLink)) ?? `https://www.realtor.ca/real-estate/${encodeURIComponent(p.ListingKey)}`,
    listedAt: str(p.OriginalEntryTimestamp),
    updatedAt: str(p.ModificationTimestamp),
  };
}

const priceFmt = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 });
export const formatPrice = (n?: number) => (n === undefined ? 'Price on request' : priceFmt.format(n));

export function formatArea(l: Pick<Listing, 'livingArea' | 'livingAreaUnits'>) {
  if (!l.livingArea) return undefined;
  const unit = /met|m2|m²/i.test(l.livingAreaUnits ?? '') ? 'm²' : 'sq ft';
  return `${Math.round(l.livingArea).toLocaleString('en-CA')} ${unit}`;
}

/** Path to a listing's page on this site, e.g. /listings/123456-123-main-st-sw-calgary */
export function listingPath(l: Pick<Listing, 'id' | 'address' | 'city'>) {
  const slug = `${l.address} ${l.city ?? ''}`
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  return `/listings/${encodeURIComponent(l.id)}${slug ? `-${slug}` : ''}`;
}

/** Pull the ListingKey back out of a /listings/<id>-<slug> URL segment. */
export const idFromSlug = (slug: string) => decodeURIComponent(slug.split('-')[0]);
