import type { Metadata } from "next";
import LegalDocument from "@/components/LegalDocument";
import { TERMS_INTRO, TERMS_SECTIONS } from "@/lib/legal-terms";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: `Terms & Conditions — ${SITE.name}`,
  description: `The Terms & Conditions governing use of the ${SITE.shortName} platform, talent profiles and film fundraising campaigns.`,
};

export default function TermsPage() {
  return (
    <LegalDocument
      eyebrow="Legal"
      title="Terms & Conditions"
      intro={TERMS_INTRO}
      sections={TERMS_SECTIONS}
      lastUpdated={SITE.legalLastUpdated}
      related={{ label: "Read the Privacy Policy", href: "/privacy" }}
    />
  );
}
