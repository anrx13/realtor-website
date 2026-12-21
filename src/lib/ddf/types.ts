/**
 * Raw CREA DDF® Web API records (RESO Data Dictionary field names).
 * Only the fields this site reads are listed, and all are optional because the
 * feed leaves out empty fields.
 */
export interface DdfMedia {
  MediaKey?: string;
  MediaURL?: string;
  Order?: number;
  PreferredPhotoYN?: boolean;
  MediaCategory?: string;
  LongDescription?: string;
}

export interface DdfProperty {
  ListingKey: string;
  ListingId?: string;
  ListPrice?: number | null;
  BedroomsTotal?: number | null;
  BathroomsTotalInteger?: number | null;
  BathroomsPartial?: number | null;
  LivingArea?: number | null;
  LivingAreaUnits?: string | null;
  LotSizeArea?: number | null;
  LotSizeUnits?: string | null;
  UnparsedAddress?: string | null;
  City?: string | null;
  StateOrProvince?: string | null;
  PostalCode?: string | null;
  SubdivisionName?: string | null;
  Latitude?: number | null;
  Longitude?: number | null;
  PropertySubType?: string | null;
  StructureType?: string[] | null;
  YearBuilt?: number | null;
  PublicRemarks?: string | null;
  /** REALTOR.ca page, sent without a scheme, e.g. "www.realtor.ca/real-estate/123/..." */
  ListingURL?: string | null;
  MoreInformationLink?: string | null;
  InternetEntireListingDisplayYN?: boolean | null;
  InternetAddressDisplayYN?: boolean | null;
  ListOfficeKey?: string | null;
  ListAgentKey?: string | null;
  OriginalEntryTimestamp?: string | null;
  ModificationTimestamp?: string | null;
  PhotosChangeTimestamp?: string | null;
  Media?: DdfMedia[] | null;
}

export interface DdfOffice {
  OfficeKey: string;
  OfficeName?: string | null;
}

/** The normalized listing the site's pages and components use. */
export interface Listing {
  id: string;
  mlsNumber?: string;
  price?: number;
  beds?: number;
  baths?: number;
  halfBaths?: number;
  livingArea?: number;
  livingAreaUnits?: string;
  yearBuilt?: number;
  address: string;
  city?: string;
  province?: string;
  postalCode?: string;
  community?: string;
  lat?: number;
  lng?: number;
  propertyType?: string;
  structureType?: string;
  remarks?: string;
  photos: { url: string; caption?: string }[];
  officeKey?: string;
  /** Listing brokerage name. DDF terms require showing it with every listing. */
  brokerage?: string;
  /** The listing's REALTOR.ca page. DDF terms require linking to it. */
  realtorCaUrl: string;
  listedAt?: string;
  updatedAt?: string;
}
