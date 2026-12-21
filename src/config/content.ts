/**
 * ─────────────────────────────────────────────────────────────
 *  PAGE TEXT: edit your bio, stats, testimonials and photo here.
 *  Items marked  ⚠️ PLACEHOLDER  are sample text: replace them
 *  with your own before launch. Business details (name, phone,
 *  brokerage, socials) live in ./site.ts.
 *
 *  Note: testimonials and stats must be real and verifiable
 *  (RECA advertising rules). Remove any you can't back up.
 * ─────────────────────────────────────────────────────────────
 */
import { site } from './site';

/**
 * Your headshot, shown on the home page and the About page.
 * ⚠️ PLACEHOLDER: put a photo in /public (portrait, about 800×1000 px, e.g. /public/agent.jpg)
 * and set this to '/agent.jpg'. While it's empty, a "Your headshot here" box is shown.
 */
export const headshot = '';

/* ───────────── Home page ───────────── */

export const home = {
  /** Small stat badge on your photo. ⚠️ PLACEHOLDER */
  photoBadge: { number: '100+', label: 'Happy clients' },

  /** "Meet your REALTOR®" section */
  introHeading: 'Local expertise. Honest advice.',
  intro: `Hi, I'm ${site.agentName}. I help buyers and sellers across Calgary and the surrounding communities make confident real estate decisions. Whether you're buying your first condo, moving up to a family home, or selling a property you've loved for years, you'll get clear communication, sharp negotiation and a plan built around your goals.`,
  introPoints: [
    'Deep knowledge of Calgary, Airdrie, Cochrane, Chestermere, Okotoks & Canmore',
    'Fast responses by phone, text, email or WhatsApp',
    'Trusted network of lenders, inspectors and lawyers',
  ],

  /**
   * Client reviews. ⚠️ PLACEHOLDER: replace with real reviews (with the client's permission).
   * Show 3 for the best layout. Delete all of them to hide the section.
   */
  testimonials: [
    { quote: 'Responsive, knowledgeable and made the whole process stress-free.', name: 'Client Name', area: 'Bought in Mahogany' },
    { quote: 'Priced our home perfectly and we had multiple offers in the first week.', name: 'Client Name', area: 'Sold in Kensington' },
    { quote: 'Helped us compare Airdrie and Calgary and find the perfect family home.', name: 'Client Name', area: 'Bought in Airdrie' },
  ],
};

/* ───────────── About page ───────────── */

export const about = {
  /** Your bio, one string per paragraph. ⚠️ PLACEHOLDER */
  bio: [
    `I'm a REALTOR® with ${site.brokerage}, serving Calgary and the surrounding communities. I got into real estate because I love helping people through one of the biggest decisions of their lives, and doing it with honesty, patience and a clear plan.`,
    "Whether you're a first-time buyer, a growing family, an investor or downsizing, I'll take the time to understand your goals and give you straight answers, even when that means advising you to wait or walk away.",
    "When I'm not showing homes, you'll find me exploring Calgary's restaurants, hiking in Kananaskis, or cheering on the Flames.",
  ],

  /** Stat boxes under the bio. ⚠️ PLACEHOLDER: use your real numbers, or delete them all to hide the row. */
  stats: [
    { number: '100+', label: 'Clients helped' },
    { number: '5★', label: 'Average review' },
    { number: '< 1 hr', label: 'Response time' },
  ],
};
