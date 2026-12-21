/**
 * Wording CREA requires on National Shared Pool websites (DDF® Rules 6(c) and 6(d), June 2026).
 * Texts a, b and d are CREA's exact wording: do not edit them. See crea_DDF.md.
 */
import { site } from '@/config/site';

/** 6(d)(i)(a): also used as the 6(c)(i) trademark statement on every page. */
export const TRADEMARK_TEXT =
  'REALTOR®, REALTORS®, and the REALTOR® logo are certification marks that are owned by REALTOR® Canada Inc. and licensed exclusively to The Canadian Real Estate Association (CREA). These certification marks identify real estate professionals who are members of CREA and who must abide by CREA’s By-Laws, Rules, and the REALTOR® Code. The MLS® trademark and the MLS® logo are owned by CREA and identify the quality of services provided by real estate professionals who are members of CREA.';

/** 6(d)(i)(b) */
export const LIABILITY_TEXT =
  'The information contained on this site is based in whole or in part on information that is provided by members of The Canadian Real Estate Association (CREA), who are responsible for its accuracy. REALTOR.ca Canada Inc. reproduces and distributes this information as a service for its members and neither CREA nor REALTOR.ca Canada Inc. assumes responsibility for its accuracy';

/** 6(d)(i)(c): our own wording; CREA only requires that it says this. */
export const OPERATOR_TEXT = `This website is operated by ${site.agentName}, a REALTOR® with ${site.brokerage}, who is a member of The Canadian Real Estate Association (CREA).`;

/** 6(d)(i)(d) */
export const COPYRIGHT_TEXT =
  'The listing content on this website is protected by copyright and other laws, and is intended solely for the private, non-commercial use by individuals. Any other reproduction, distribution or use of the content, in whole or in part, is specifically forbidden. The prohibited uses include commercial use, “screen scraping”, “database scraping”, and any other activity intended to collect, store, reorganize or manipulate data on the pages produced by or displayed on this website.';
