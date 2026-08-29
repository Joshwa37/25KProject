// Single source of truth for company identity and contact details.
//
// These appear in the footer, the legal pages, the help centre and outbound
// mailto links. Change them here and every surface follows.
//
// The values come from the Terms & Conditions supplied by Arishu Films Ltd,
// which is the authoritative record for the registered entity.

export const SITE = {
  /** Product name used in the UI. */
  name: "Arishu Creators Hub",
  /** Registered legal entity, used in legal copy and the footer. */
  legalName: "Arishu Films Ltd",
  shortName: "Arishu Films",
  companyNumber: "16733473",
  jurisdiction: "England and Wales",
  country: "United Kingdom",

  /**
   * Contact address for support, help, legal and privacy enquiries.
   * Taken from the Contact section of the Terms & Conditions.
   */
  email: "info@arishufilms.com",

  /** Platform fee applied to contributions, as stated in the Terms. */
  platformFeePercent: 1,

  /** Last review date shown on the legal pages. */
  legalLastUpdated: "29 August 2026",
} as const;

/** `mailto:` link with a pre-filled subject, so enquiries arrive pre-routed. */
export function mailto(subject: string, body?: string): string {
  const params = new URLSearchParams({ subject });
  if (body) params.set("body", body);
  return `mailto:${SITE.email}?${params.toString()}`;
}
