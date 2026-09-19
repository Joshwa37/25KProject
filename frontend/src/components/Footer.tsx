import Link from "next/link";
import { SITE } from "@/lib/site";
import ComposeEmailLink from "./ComposeEmailLink";
import { termsAnchor } from "./LegalDocument";

export default function Footer() {
  // Every entry below must resolve to a real destination. Links that had no
  // page behind them ("Careers", "Community", "Arishu Films") were removed
  // rather than left pointing at "#". Policies that live inside the Terms link
  // to the relevant section instead of getting a stub page of their own.
  const platformLinks = [
    { name: "Talent Discovery", href: "/talent" },
    { name: "Campaigns", href: "/campaigns" },
    { name: "Membership", href: "/membership" },
    { name: "How It Works", href: "/how-it-works" },
  ];

  const companyLinks = [
    { name: "About Us", href: "/about" },
    { name: "Creator Hub", href: "/creator" },
    { name: "Help Centre", href: "/help" },
  ];

  // "Contact Us" was a bare mailto:, which does nothing on a machine with no
  // desktop mail client. "Report a Problem" pointed at /help, which is the Help
  // Centre link directly above it — so the row did not do what it said. Both now
  // open a composer, each pre-filled with the subject support routes on.
  const supportLinks = [
    { name: "Help Centre", href: "/help" },
    { name: "Contact Us", compose: { subject: "Contact Arishu Films" } },
    {
      name: "Report a Problem",
      compose: {
        subject: "Report a Problem",
        body: [
          "What went wrong:",
          "",
          "Where it happened (page or campaign link):",
          "",
          "What you expected instead:",
          "",
        ].join("\n"),
      },
    },
  ];

  // These two pointed at "#refunds-and-cancellations" and
  // "#complaints-and-disputes". Neither id has ever existed, so both links
  // dropped the reader at the top of a 56-section document — a bad fragment is
  // ignored silently by the browser, so nothing ever surfaced it. Resolving the
  // slug from the section headings keeps them honest if the Terms are reissued.
  const legalLinks = [
    { name: "Terms & Conditions", href: "/terms" },
    { name: "Privacy Policy", href: "/privacy" },
    { name: "Refund Policy", href: termsAnchor("Refunds") },
    { name: "Complaints", href: termsAnchor("Reporting") },
  ];

  // Three kinds of destination: an in-app route, an external URL, and an email
  // composer that has to ask which provider to open.
  type FooterLinkItem = {
    name: string;
    href?: string;
    external?: boolean;
    compose?: { subject?: string; body?: string };
  };

  const FooterLink = ({ link }: { link: FooterLinkItem }) => {
    const className =
      "text-sm text-on-surface-variant hover:text-primary transition-colors duration-200";

    if (link.compose) {
      return (
        <ComposeEmailLink
          subject={link.compose.subject}
          body={link.compose.body}
          className={`${className} text-left`}
        >
          {link.name}
        </ComposeEmailLink>
      );
    }

    return link.external ? (
      <a href={link.href} className={className}>
        {link.name}
      </a>
    ) : (
      <Link href={link.href ?? "#"} className={className}>
        {link.name}
      </Link>
    );
  };

  const columns = [
    { title: "Platform", links: platformLinks },
    { title: "Company", links: companyLinks },
    { title: "Support", links: supportLinks },
    { title: "Legal", links: legalLinks },
  ];

  return (
    <footer className="w-full bg-[#050608] border-t border-white/10 relative overflow-hidden mt-auto">
      {/* Film Reel Watermark */}
      <svg viewBox="0 0 200 200" className="absolute right-0 bottom-0 w-80 h-80 text-primary/5 pointer-events-none z-0 translate-x-24 translate-y-24 select-none" aria-hidden="true">
        <circle cx="100" cy="100" r="80" stroke="currentColor" strokeWidth="6" fill="none" />
        <circle cx="100" cy="100" r="30" stroke="currentColor" strokeWidth="4" fill="none" />
        <line x1="100" y1="20" x2="100" y2="180" stroke="currentColor" strokeWidth="4" />
        <line x1="20" y1="100" x2="180" y2="100" stroke="currentColor" strokeWidth="4" />
        <line x1="43.4" y1="43.4" x2="156.6" y2="156.6" stroke="currentColor" strokeWidth="4" />
        <line x1="43.4" y1="156.6" x2="156.6" y2="43.4" stroke="currentColor" strokeWidth="4" />
        <circle cx="100" cy="55" r="12" stroke="currentColor" strokeWidth="2" fill="none" />
        <circle cx="100" cy="145" r="12" stroke="currentColor" strokeWidth="2" fill="none" />
        <circle cx="55" cy="100" r="12" stroke="currentColor" strokeWidth="2" fill="none" />
        <circle cx="145" cy="100" r="12" stroke="currentColor" strokeWidth="2" fill="none" />
        <circle cx="68" cy="68" r="12" stroke="currentColor" strokeWidth="2" fill="none" />
        <circle cx="132" cy="132" r="12" stroke="currentColor" strokeWidth="2" fill="none" />
        <circle cx="68" cy="132" r="12" stroke="currentColor" strokeWidth="2" fill="none" />
        <circle cx="132" cy="68" r="12" stroke="currentColor" strokeWidth="2" fill="none" />
      </svg>

      <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full pt-16 pb-12 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          {/* Brand Column */}
          <div className="col-span-12 md:col-span-4 flex flex-col gap-4">
            <Link href="/" className="flex items-center gap-2">
              <svg viewBox="0 0 24 24" className="w-6 h-6 text-primary flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="2" y="6" width="20" height="14" rx="2" />
                <path d="M2 10h20" />
                <path d="m6 6 4 4" />
                <path d="m12 6 4 4" />
                <path d="m18 6 4 4" />
              </svg>
              <span className="font-headline-sm text-headline-sm font-bold text-primary tracking-tight">
                {SITE.name}
              </span>
            </Link>
            <p className="font-body-md text-body-md text-on-surface-variant/80 max-w-sm leading-relaxed mt-2">
              Empowering creators. Backing stories. Building the future of independent cinema.
            </p>
            {/* Contact — replaces social icons that pointed nowhere. Add them back
                here once the real account URLs are known. */}
            <ComposeEmailLink
              subject="Contact Arishu Films"
              className="inline-flex items-center gap-2 mt-4 text-sm text-on-surface-variant hover:text-primary transition-colors duration-200 w-fit"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                mail
              </span>
              {SITE.email}
            </ComposeEmailLink>
          </div>

          {/* Links Columns */}
          {columns.map((col) => (
            <div key={col.title} className="col-span-6 md:col-span-2">
              <h5 className="text-on-surface font-semibold text-sm tracking-wider uppercase mb-4">
                {col.title}
              </h5>
              <ul className="flex flex-col gap-2.5">
                {col.links.map((link) => (
                  <li key={link.name}>
                    <FooterLink link={link} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Divider */}
        <div className="h-[1px] bg-white/10 w-full mt-16 mb-8"></div>

        {/* Bottom Section */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 relative z-10">
          <p className="text-sm text-on-surface-variant/70 text-center md:text-left">
            {SITE.legalName} &middot; Registered in the {SITE.country} &middot; Company No.{" "}
            {SITE.companyNumber}
          </p>
          <p className="text-sm text-on-surface-variant/70">
            &copy; {new Date().getFullYear()} {SITE.name}. All rights reserved.
          </p>
        </div>
      </div>
    </footer>

  );
}
