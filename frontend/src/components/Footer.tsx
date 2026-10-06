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

  // Company and Support were merged. "Help Centre" appeared in both columns, and
  // three entries — Contact Us, Report a Problem, and the address in the brand
  // column — all opened the same mail composer. The address is the one that
  // stays: it shows what it will do before you click it. The Help Centre page
  // still carries the specific routes (payments, reporting a campaign, privacy)
  // with their own pre-filled subjects, which is where a problem report belongs.
  const companyLinks = [
    { name: "About Us", href: "/about" },
    { name: "Creator Hub", href: "/creator" },
    { name: "Help Centre", href: "/help" },
  ];

  // "Complaints" pointed into the Terms as well, so it duplicated the document
  // already linked directly above it.
  const legalLinks = [
    { name: "Terms & Conditions", href: "/terms" },
    { name: "Privacy Policy", href: "/privacy" },
    { name: "Refund Policy", href: termsAnchor("Refunds") },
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
    { title: "Legal", links: legalLinks },
  ];

  return (
    <footer className="w-full bg-[#08090B] border-t border-white/[0.08] relative overflow-hidden mt-auto">

      <div className="px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full pt-10 sm:pt-12 pb-8 sm:pb-10 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          {/* Brand Column */}
          <div className="col-span-12 md:col-span-6 flex flex-col gap-4">
            <Link href="/" className="flex items-center gap-2.5">
              {/* The company's own mark, replacing a generic film-strip glyph. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/arishu-logo.png" alt="" aria-hidden="true" className="h-8 md:h-9 w-auto flex-shrink-0" />
              <span className="font-headline-sm text-lg font-bold text-on-surface tracking-wide uppercase">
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
        <div className="h-[1px] bg-white/10 w-full mt-8 sm:mt-10 mb-6"></div>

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
