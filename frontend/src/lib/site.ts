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

// ─────────────────────────────────────────────────────────────────────────────
// COMPOSE TARGETS
//
// A bare `mailto:` link only works when the operating system has a mail client
// registered. On a typical Windows or Chromebook machine whose mail lives in a
// browser tab, clicking one appears to do nothing at all — which is exactly how
// the footer's "Contact Us" behaved. Offering the webmail compose URLs directly
// means the link works regardless of what the machine is configured for, and
// `mailto:` stays available for people who do have a desktop client.
//
// Outlook is split because Microsoft hosts personal and work/school mailboxes on
// different domains, and the wrong one bounces to a sign-in loop.
// ─────────────────────────────────────────────────────────────────────────────

export interface ComposeTarget {
  id: string;
  label: string;
  href: string;
  /** Webmail opens in a new tab; a mailto: hand-off must stay in the same one. */
  newTab: boolean;
}

/**
 * Every way of starting an email to the platform, for the given subject/body.
 *
 * Callers render these as a chooser rather than picking one, because the right
 * answer depends on the reader's mail provider, which the app cannot know.
 */
export function composeTargets(subject?: string, body?: string): ComposeTarget[] {
  const to = SITE.email;
  const su = subject ?? "";
  const bd = body ?? "";
  const q = (params: Record<string, string>) =>
    new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v))
    ).toString();

  return [
    {
      id: "gmail",
      label: "Gmail",
      href: `https://mail.google.com/mail/?${q({ view: "cm", fs: "1", to, su, body: bd })}`,
      newTab: true,
    },
    {
      id: "outlook-personal",
      label: "Outlook.com",
      href: `https://outlook.live.com/mail/0/deeplink/compose?${q({ to, subject: su, body: bd })}`,
      newTab: true,
    },
    {
      id: "outlook-work",
      label: "Outlook (work or school)",
      href: `https://outlook.office.com/mail/deeplink/compose?${q({ to, subject: su, body: bd })}`,
      newTab: true,
    },
    {
      id: "default",
      label: "Default mail app",
      href: su || bd ? mailto(su, bd || undefined) : `mailto:${to}`,
      newTab: false,
    },
  ];
}
