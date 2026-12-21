import { site } from '@/config/site';

export function absoluteUrl(path: string, base: URL | string | undefined) {
  return new URL(path, base ?? 'https://example.com').toString();
}

export function agentSchema(siteUrl: URL | string | undefined) {
  const url = absoluteUrl('/', siteUrl);
  return {
    '@context': 'https://schema.org',
    '@type': 'RealEstateAgent',
    '@id': `${url}#agent`,
    name: site.agentName,
    url,
    image: absoluteUrl(site.ogImage, siteUrl),
    telephone: site.phone,
    email: site.email,
    priceRange: '$$',
    address: {
      '@type': 'PostalAddress',
      streetAddress: site.address.street,
      addressLocality: site.address.city,
      addressRegion: site.address.region,
      postalCode: site.address.postalCode,
      addressCountry: site.address.country,
    },
    geo: { '@type': 'GeoCoordinates', latitude: site.geo.lat, longitude: site.geo.lng },
    openingHours: site.hours,
    areaServed: site.areaServed.map((name) => ({ '@type': 'City', name })),
    parentOrganization: { '@type': 'Organization', name: site.brokerage },
    sameAs: Object.values(site.socials).filter(Boolean),
  };
}

export function websiteSchema(siteUrl: URL | string | undefined) {
  const url = absoluteUrl('/', siteUrl);
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${url}#website`,
    name: site.title,
    url,
    publisher: { '@id': `${url}#agent` },
  };
}

export function breadcrumbSchema(items: { name: string; href: string }[], siteUrl: URL | string | undefined) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.href, siteUrl),
    })),
  };
}

export function faqSchema(faq: { q: string; a: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };
}

/** Clean page path: strips `.html`, `/index` and trailing slashes so canonicals match the sitemap. */
export function cleanPath(pathname: string) {
  const p = pathname.replace(/\.html$/, '').replace(/\/index$/, '').replace(/\/$/, '');
  return p || '/';
}

/** schema.org RealEstateListing for a DDF listing detail page. */
export function listingSchema(
  l: {
    address: string; city?: string; province?: string; postalCode?: string; price?: number; beds?: number; baths?: number;
    livingArea?: number; lat?: number; lng?: number; remarks?: string; photos: { url: string }[]; listedAt?: string; mlsNumber?: string;
  },
  pageUrl: string,
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    name: [l.address, l.city].filter(Boolean).join(', '),
    url: pageUrl,
    description: l.remarks,
    image: l.photos.slice(0, 10).map((p) => p.url),
    datePosted: l.listedAt,
    identifier: l.mlsNumber,
    offers: l.price !== undefined ? { '@type': 'Offer', price: l.price, priceCurrency: 'CAD', availability: 'https://schema.org/InStock' } : undefined,
    about: {
      '@type': 'SingleFamilyResidence',
      address: {
        '@type': 'PostalAddress',
        streetAddress: l.address,
        addressLocality: l.city,
        addressRegion: l.province,
        postalCode: l.postalCode,
        addressCountry: 'CA',
      },
      numberOfRooms: l.beds,
      numberOfBathroomsTotal: l.baths,
      floorSize: l.livingArea ? { '@type': 'QuantitativeValue', value: l.livingArea, unitCode: 'FTK' } : undefined,
      geo: l.lat !== undefined ? { '@type': 'GeoCoordinates', latitude: l.lat, longitude: l.lng } : undefined,
    },
  };
}
