import Link from "next/link";

export default function Footer() {
  const platformLinks = [
    { name: "Talent Discovery", href: "/talent" },
    { name: "Campaigns", href: "/campaigns" },
    { name: "Membership", href: "/membership" },
    { name: "How It Works", href: "#" },
  ];

  const companyLinks = [
    { name: "About Us", href: "/about" },
    { name: "Arishu Films", href: "#" },
    { name: "Creator Hub", href: "/creator" },
    { name: "Careers", href: "#" },
  ];

  const supportLinks = [
    { name: "Help Center", href: "#" },
    { name: "Contact Us", href: "#" },
    { name: "Terms of Use", href: "#" },
    { name: "Community", href: "#" },
  ];

  const legalLinks = [
    { name: "Privacy Policy", href: "#" },
    { name: "Refund Policy", href: "#" },
    { name: "Cookie Policy", href: "#" },
    { name: "Guidelines", href: "#" },
  ];

  return (
    <footer className="w-full bg-[#050608] border-t border-white/10 relative overflow-hidden mt-auto">
      {/* Film Reel Watermark */}
      <svg viewBox="0 0 200 200" className="absolute right-0 bottom-0 w-80 h-80 text-primary/5 pointer-events-none z-0 translate-x-24 translate-y-24 select-none">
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
              <svg viewBox="0 0 24 24" className="w-6 h-6 text-primary flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="6" width="20" height="14" rx="2" />
                <path d="M2 10h20" />
                <path d="m6 6 4 4" />
                <path d="m12 6 4 4" />
                <path d="m18 6 4 4" />
              </svg>
              <span className="font-headline-sm text-headline-sm font-bold text-primary tracking-tight">
                Arishu Creators Hub
              </span>
            </Link>
            <p className="font-body-md text-body-md text-on-surface-variant/80 max-w-sm leading-relaxed mt-2">
              Empowering creators. Funding stories. Building the future of cinema.
            </p>
            {/* Social Links */}
            <div className="flex gap-4 mt-4">
              <a href="#" className="w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-on-surface-variant hover:text-primary hover:border-primary transition-all duration-300">
                <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
              </a>
              <a href="#" className="w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-on-surface-variant hover:text-primary hover:border-primary transition-all duration-300">
                <svg className="w-4.5 h-4.5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                </svg>
              </a>
              <a href="#" className="w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-on-surface-variant hover:text-primary hover:border-primary transition-all duration-300">
                <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                  <path d="M22.54 6.42a2.78 2.78 0 0 0-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46a2.78 2.78 0 0 0-1.95 1.96A29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58 2.78 2.78 0 0 0 1.95 1.96C5.12 20 12 20 12 20s6.88 0 8.59-.46a2.78 2.78 0 0 0 1.95-1.96A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58z" />
                  <polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02" fill="currentColor" />
                </svg>
              </a>
              <a href="#" className="w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-on-surface-variant hover:text-primary hover:border-primary transition-all duration-300">
                <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                  <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
                  <rect x="2" y="9" width="4" height="12" />
                  <circle cx="4" cy="4" r="2" />
                </svg>
              </a>
            </div>
          </div>

          {/* Links Columns */}
          <div className="col-span-6 md:col-span-2">
            <h5 className="text-on-surface font-semibold text-sm tracking-wider uppercase mb-4">Platform</h5>
            <ul className="flex flex-col gap-2.5">
              {platformLinks.map((link) => (
                <li key={link.name}>
                  <Link href={link.href} className="text-sm text-on-surface-variant hover:text-primary transition-colors duration-200">
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="col-span-6 md:col-span-2">
            <h5 className="text-on-surface font-semibold text-sm tracking-wider uppercase mb-4">Company</h5>
            <ul className="flex flex-col gap-2.5">
              {companyLinks.map((link) => (
                <li key={link.name}>
                  <Link href={link.href} className="text-sm text-on-surface-variant hover:text-primary transition-colors duration-200">
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="col-span-6 md:col-span-2">
            <h5 className="text-on-surface font-semibold text-sm tracking-wider uppercase mb-4">Support</h5>
            <ul className="flex flex-col gap-2.5">
              {supportLinks.map((link) => (
                <li key={link.name}>
                  <Link href={link.href} className="text-sm text-on-surface-variant hover:text-primary transition-colors duration-200">
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="col-span-6 md:col-span-2">
            <h5 className="text-on-surface font-semibold text-sm tracking-wider uppercase mb-4">Legal</h5>
            <ul className="flex flex-col gap-2.5">
              {legalLinks.map((link) => (
                <li key={link.name}>
                  <Link href={link.href} className="text-sm text-on-surface-variant hover:text-primary transition-colors duration-200">
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Divider */}
        <div className="h-[1px] bg-white/10 w-full mt-16 mb-8"></div>

        {/* Bottom Section */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 relative z-10">
          <div></div>
          <p className="text-sm text-on-surface-variant/70">
            &copy; 2025 Arishu Creators Hub. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
