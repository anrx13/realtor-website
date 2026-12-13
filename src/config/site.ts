/**
 * ─────────────────────────────────────────────────────────────
 *  SITE CONFIG: the single place to edit your business details.
 *  Everything here flows into the header, footer, contact pages,
 *  WhatsApp buttons, SEO meta tags and schema.org structured data.
 * ─────────────────────────────────────────────────────────────
 */
export const site = {
  /** Brand / agent */
  agentName: 'Amandeep Singh',
  title: 'Amandeep Singh | Calgary REALTOR®',
  tagline: 'Calgary & Area Real Estate',
  description:
    'Search every Calgary MLS® listing and get expert local guidance buying or selling a home in Calgary, Airdrie, Cochrane, Chestermere, Okotoks and Canmore.',
  brokerage: 'Luxira Residential Brokerage',
  licenseNote: 'Licensed with RECA (Real Estate Council of Alberta)',

  /** Contact (NAP: keep identical to your Google Business Profile) */
  phone: '(613) 854-7907',
  phoneHref: 'tel:+16138547907',
  /** WhatsApp number in international format, digits only (no +, spaces or dashes) */
  whatsapp: '16138547907',
  whatsappDefaultMessage: "Hi! I found you through your website and I'd like to chat about real estate.",
  email: 'amansingh.homes@gmail.com',
  address: {
    street: '3024B 49 Ave SE, Suite 204',
    city: 'Calgary',
    region: 'AB',
    postalCode: 'T2B 2X4',
    country: 'CA',
  },
  geo: { lat: 51.0053, lng: -113.9852 },
  hours: 'Mo-Su 08:00-20:00',
  areaServed: ['Calgary', 'Airdrie', 'Cochrane', 'Chestermere', 'Okotoks', 'Canmore'],

  socials: {
    instagram: 'https://instagram.com/',
    facebook: 'https://facebook.com/',
    linkedin: 'https://linkedin.com/',
    youtube: '',
  },

  /** Pillar 9 Matrix IDX search URL */
  idxUrl: 'https://matrix.pillarnine.com/Matrix/public/IDX.aspx?idx=7ecc45d',

  /** Default social share image (place in /public). */
  ogImage: '/og-default.png',
} as const;

export const nav = [
  { label: 'Search Homes', href: '/search' },
  { label: 'Communities', href: '/communities' },
  { label: 'Buy', href: '/buy' },
  { label: 'Sell', href: '/sell' },
  { label: 'Blog', href: '/blog' },
  { label: 'About', href: '/about' },
] as const;

export function whatsappLink(message: string = site.whatsappDefaultMessage) {
  return `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(message)}`;
}
