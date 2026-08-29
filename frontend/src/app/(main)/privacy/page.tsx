import type { Metadata } from "next";
import LegalDocument from "@/components/LegalDocument";
import { PRIVACY_INTRO, PRIVACY_SECTIONS } from "@/lib/legal-privacy";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: `Privacy Policy — ${SITE.name}`,
  description: `How ${SITE.legalName} collects, uses, stores and shares personal information on the ${SITE.shortName} platform.`,
};

export default function PrivacyPage() {
  return (
    <LegalDocument
      eyebrow="Legal"
      title="Privacy Policy"
      intro={PRIVACY_INTRO}
      sections={PRIVACY_SECTIONS}
      lastUpdated={SITE.legalLastUpdated}
      related={{ label: "Read the Terms & Conditions", href: "/terms" }}
    />
  );
}
