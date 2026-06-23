import Link from "next/link";

export default function Footer() {
  return (
    <footer className="w-full py-16 border-t border-white/10 bg-surface-container-lowest mt-auto">
      <div className="grid grid-cols-4 gap-gutter px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto">
        <div className="col-span-4 md:col-span-1 mb-8 md:mb-0">
          <Link href="/" className="font-headline-sm text-headline-sm text-primary mb-4 block">
            Arishu Creators Hub
          </Link>
          <p className="font-body-md text-body-md text-on-surface-variant">
            © 2026 Arishu Creators Hub. The Auteur Professional standard.
          </p>
        </div>
        <div className="col-span-4 md:col-span-3 flex flex-wrap gap-8 justify-start md:justify-end">
          <Link href="#" className="font-body-md text-body-md text-on-surface-variant hover:text-primary transition-colors">
            Industry Terms
          </Link>
          <Link href="#" className="font-body-md text-body-md text-on-surface-variant hover:text-primary transition-colors">
            Privacy Policy
          </Link>
          <Link href="/crowdfunding" className="font-body-md text-body-md text-on-surface-variant hover:text-primary transition-colors">
            Film Fund
          </Link>
          <Link href="/talentdiscovery" className="font-body-md text-body-md text-on-surface-variant hover:text-primary transition-colors">
            Talent Network
          </Link>
        </div>
      </div>
    </footer>
  );
}
