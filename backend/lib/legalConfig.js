/**
 * Authoritative platform legal and entity configuration.
 *
 * This mirrors frontend/src/lib/site.ts and represents the single authoritative
 * record for Arishu Films Ltd across the backend, PDF invoices, and automated emails.
 */

const LEGAL_CONFIG = {
  name: "Arishu Creators Hub",
  legalName: "Arishu Films Ltd",
  shortName: "Arishu Films",
  companyNumber: "16733473",
  jurisdiction: "England and Wales",
  country: "United Kingdom",
  officialEmail: "info@arishufilms.com",
  platformFeePercent: 1,
  officialWebsite: "https://arishufilms.com",
};

module.exports = {
  LEGAL_CONFIG,
};
