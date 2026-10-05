"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface SideNavBarProps {
  isOpen: boolean;
  onClose: () => void;
  isProfileSetupRequired?: boolean;
}

export default function SideNavBar({ isOpen, onClose, isProfileSetupRequired = false }: SideNavBarProps) {
  const pathname = usePathname();

  // Determine which dashboard is active to make the link context-aware
  const dashboardHref = pathname.startsWith("/admin") ? "/admin" : "/creator";

  const sidebarLinks = [
    { name: "Dashboard", href: dashboardHref, icon: "dashboard", fillIcon: true },
    { name: "Portfolio", href: "/creator/portfolio", icon: "person_search" },
    { name: "Campaigns", href: "/creator/campaigns", icon: "campaign" },
    { name: "Analytics", href: "/creator/analytics", icon: "monitoring" },
    // Anyone can back a project, creators included, so this is always available.
    { name: "My Contributions", href: "/dashboard", icon: "volunteer_activism", alwaysUnlocked: true },
  ];

  const supportLink = { name: "Support", href: "/help" };

  // Determine which navigation item is active using most-specific matching.
  // This guarantees that exactly ONE navigation item is ever highlighted simultaneously.
  const allNavItems = [...sidebarLinks, supportLink];
  const matchingItems = allNavItems.filter(
    (item) => pathname === item.href || pathname.startsWith(item.href + "/")
  );
  // Sort descending by href length so more specific child routes win over any parent route
  matchingItems.sort((a, b) => b.href.length - a.href.length);
  const activeHref = matchingItems[0]?.href ?? null;

  const isSupportActive = supportLink.href === activeHref;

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
        {/* The AF monogram, not the full lockup: that carries an "ARISHU FILMS"
            wordmark, and stacking it directly above the "Creator Studio" heading
            would put two wordmarks on top of each other — illegible at this size
            and visually noisy. arishu-mark.png is the monogram cropped out of
            the logo for exactly these tight placements. */}
        <div className="h-11 w-14 rounded bg-surface border border-primary/40 flex items-center justify-center mb-4 px-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/arishu-mark.png" alt="" aria-hidden="true" className="w-full h-auto object-contain" />
        </div>
        <h1 className="font-headline-sm text-headline-sm text-primary tracking-tight">Creator Studio</h1>
        <p className="font-label-caps text-label-caps text-on-surface-variant mt-1">Auteur Mode</p>
      </Link>

      {/* Navigation Links */}
      <div className="flex-1 flex flex-col gap-1">
        {sidebarLinks.map((link) => {
          const isActive = link.href === activeHref;
          
          // Contribution history does not depend on having a creator profile,
          // so it stays reachable during onboarding.
          if (isProfileSetupRequired && !link.alwaysUnlocked) {
            return (
              <div
                key={link.name}
                className="flex items-center gap-3 px-4 py-3 rounded-lg border border-transparent text-on-surface-variant/35 cursor-not-allowed select-none relative group"
              >
                <span className="material-symbols-outlined text-[20px] text-on-surface-variant/35">
                  {link.icon}
                </span>
                <span className="font-button-text text-button-text flex-1">{link.name}</span>
                <span className="material-symbols-outlined text-[16px] text-on-surface-variant/30">lock</span>
                
                {/* Tooltip */}
                <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1.5 bg-[#1C1F26] border border-white/10 text-[11px] text-primary rounded shadow-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-50 font-medium">
                  Setup profile to unlock
                </div>
              </div>
            );
          }

          return (
            <Link
              key={link.name}
              href={link.href}
              onClick={onClose}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg cursor-pointer transition-all border ${
                isActive
                  ? "text-primary bg-gradient-to-r from-primary/15 via-primary/5 to-transparent border-primary/60 font-bold shadow-[inset_0_0_8px_rgba(242,202,80,0.1)]"
                  : "text-on-surface-variant border-transparent hover:bg-white/5 hover:text-on-surface"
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
      {isProfileSetupRequired ? (
        <div
          className="mt-4 mb-4 border border-white/5 bg-white/[0.02] text-on-surface-variant/35 font-button-text text-button-text py-3 px-4 rounded-lg cursor-not-allowed flex items-center justify-center gap-2 select-none relative group"
        >
          <span className="material-symbols-outlined text-on-surface-variant/30 text-[18px]">
            lock
          </span>
          My Creative Workspace
          
          {/* Tooltip */}
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 px-2.5 py-1.5 bg-[#1C1F26] border border-white/10 text-[11px] text-primary rounded shadow-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-50 font-medium">
            Setup profile to unlock
          </div>
        </div>
      ) : (
        <Link
          href="/creator/portfolio"
          onClick={onClose}
          className="mt-4 mb-4 border border-primary/50 text-primary hover:text-primary hover:border-primary hover:bg-primary/5 font-button-text text-button-text py-3 px-4 rounded-lg active:scale-95 transition-all flex items-center justify-center gap-2"
        >
          <span className="material-symbols-outlined text-primary" style={{ fontSize: "18px" }}>
            folder_open
          </span>
          My Creative Workspace
        </Link>
      )}

      {/* Footer Links */}
      <div className="mt-auto flex flex-col gap-1 border-t border-white/5 pt-4">
        <Link
          href="/help"
          onClick={onClose}
          className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all border ${
            isSupportActive
              ? "text-primary bg-gradient-to-r from-primary/15 via-primary/5 to-transparent border-primary/60 font-bold shadow-[inset_0_0_8px_rgba(242,202,80,0.1)]"
              : "text-on-surface-variant border-transparent hover:bg-white/5 hover:text-on-surface"
          } cursor-pointer`}
        >
          <span className="material-symbols-outlined">help_center</span>
          <span className="font-button-text text-button-text">Support</span>
        </Link>
        <button
          onClick={async () => {
            const { supabase } = await import("@/lib/supabaseClient");
            await supabase.auth.signOut();
            window.location.href = "/";
          }}
          className="flex items-center gap-3 px-4 py-3 rounded-lg text-on-surface-variant hover:bg-white/5 hover:text-on-surface transition-colors cursor-pointer w-full text-left"
        >
          <span className="material-symbols-outlined">logout</span>
          <span className="font-button-text text-button-text">Logout</span>
        </button>
      </div>
    </nav>
  );
}
