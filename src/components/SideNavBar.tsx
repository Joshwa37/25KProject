"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface SideNavBarProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SideNavBar({ isOpen, onClose }: SideNavBarProps) {
  const pathname = usePathname();

  // Determine which dashboard is active to make the link context-aware
  let dashboardHref = "/userdashboard";
  if (pathname.includes("creatordashboard")) {
    dashboardHref = "/creatordashboard";
  } else if (pathname.includes("admindashboard")) {
    dashboardHref = "/admindashboard";
  }

  const sidebarLinks = [
    { name: "Dashboard", href: dashboardHref, icon: "dashboard", fillIcon: true },
    { name: "Portfolio", href: "/portfolio", icon: "person_search" },
    { name: "Analytics", href: "#", icon: "monitoring" },
    { name: "Campaigns", href: "/campaigns", icon: "movie_filter" },
    { name: "Investors", href: "#", icon: "payments" },
    { name: "Settings", href: "/premiummembership", icon: "settings" },
  ];

  return (
    <nav className={`h-screen w-64 fixed left-0 top-0 z-40 bg-surface-container/90 backdrop-blur-2xl border-r border-white/5 shadow-xl flex flex-col py-8 px-4 gap-4 overflow-y-auto transition-transform duration-300 ${
      isOpen ? "translate-x-0" : "-translate-x-full"
    } md:translate-x-0`}>
      {/* Mobile Close Button */}
      <button
        onClick={onClose}
        className="absolute top-4 right-4 md:hidden text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
      >
        <span className="material-symbols-outlined text-[24px]">close</span>
      </button>
      {/* Header */}
      <Link href="/" className="flex flex-col mb-8 px-4">
        <div className="h-10 w-10 rounded bg-surface border border-white/10 flex items-center justify-center mb-4 overflow-hidden">
          <img
            className="w-full h-full object-cover"
            alt="Arishu Creators Hub Logo"
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuBhBdeB2tJUDHD_cDd0i4xBbrnGoz1RwK-g1eTWn0uu-nBHX3GwtLuwtC7ualfFTRYoTyKeQesZnVzMyiT2Q67jnPRGHP7zl74iv0m798HQoIM_-BpfD0-FilObcQCgpDLpUawdkVybYI3rsLSxH97gLJ1l2d2pFGtHbCSYjAjT_yAKESx1e-seWk2nx0bN8rojq9OS4fOb7Ztmwo5Z8GoH8SQfmJ0W58DO3OJ89dsp3wB5ETlKd5KTbGJVT21sRyRU8HjrTwUKmRFP"
          />
        </div>
        <h1 className="font-headline-sm text-headline-sm text-primary tracking-tight">Creator Studio</h1>
        <p className="font-label-caps text-label-caps text-on-surface-variant mt-1">Auteur Mode</p>
      </Link>

      {/* Navigation Links */}
      <div className="flex-1 flex flex-col gap-1">
        {sidebarLinks.map((link) => {
          const isActive = pathname === link.href;
          return (
            <Link
              key={link.name}
              href={link.href}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg cursor-pointer transition-all ${
                isActive
                  ? "text-primary bg-primary/10 border-r-2 border-primary font-bold"
                  : "text-on-surface-variant hover:bg-white/5 hover:text-on-surface"
              }`}
            >
              <span
                className="material-symbols-outlined"
                style={{
                  fontVariationSettings: link.fillIcon && isActive ? "'FILL' 1" : undefined,
                }}
              >
                {link.icon}
              </span>
              <span className="font-button-text text-button-text">{link.name}</span>
            </Link>
          );
        })}
      </div>

      {/* CTA */}
      <Link
        href="/portfolio"
        className="mt-4 mb-4 bg-primary text-[#0F1115] hover:bg-surface-tint font-button-text text-button-text py-3 px-4 rounded-lg active:scale-95 transition-transform flex items-center justify-center gap-2"
      >
        <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>
          work
        </span>
        Actor Workspace
      </Link>

      {/* Footer Links */}
      <div className="mt-auto flex flex-col gap-1 border-t border-white/5 pt-4">
        <Link
          href="#"
          className="flex items-center gap-3 px-4 py-3 rounded-lg text-on-surface-variant hover:bg-white/5 hover:text-on-surface transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined">help_center</span>
          <span className="font-button-text text-button-text">Support</span>
        </Link>
        <Link
          href="/"
          className="flex items-center gap-3 px-4 py-3 rounded-lg text-on-surface-variant hover:bg-white/5 hover:text-on-surface transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined">logout</span>
          <span className="font-button-text text-button-text">Logout</span>
        </Link>
      </div>
    </nav>
  );
}
