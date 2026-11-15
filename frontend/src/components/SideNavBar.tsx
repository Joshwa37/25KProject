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
    { name: "Membership", href: "/membership", icon: "workspace_premium", alwaysUnlocked: true },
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
    <nav className={`h-screen w-64 fixed left-0 top-0 z-40 bg-[#0C0E12] border-r border-white/[0.08] shadow-2xl flex flex-col py-6 px-3.5 gap-4 overflow-y-auto transition-transform duration-300 ${
      isOpen ? "translate-x-0" : "-translate-x-full"
    } md:translate-x-0`}>
      {/* Mobile Close Button */}
      <button
        onClick={onClose}
        className="absolute top-4 right-4 md:hidden text-text-secondary hover:text-on-surface transition-colors cursor-pointer"
        aria-label="Close sidebar"
      >
        <span className="material-symbols-outlined text-[22px]">close</span>
      </button>

      {/* Header */}
      <Link href="/" className="flex flex-col mb-4 px-2">
        <div className="h-9 w-12 rounded-md bg-[#101217] border border-white/10 flex items-center justify-center mb-3 px-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/arishu-mark.png" alt="" aria-hidden="true" className="w-full h-auto object-contain" />
        </div>
        <h1 className="font-headline-sm text-base text-on-surface font-semibold tracking-tight">Creator Studio</h1>
        <p className="font-label-caps text-[11px] text-text-muted mt-0.5">Filmmaker Workspace</p>
      </Link>

      {/* Navigation Links */}
      <div className="flex-1 flex flex-col gap-1">
        {sidebarLinks.map((link) => {
          const isActive = link.href === activeHref;
          
          if (isProfileSetupRequired && !link.alwaysUnlocked) {
            return (
              <div
                key={link.name}
                className="flex items-center gap-3 px-3 py-2.5 rounded-md text-text-muted/40 cursor-not-allowed select-none relative group"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {link.icon}
                </span>
                <span className="font-button-text text-sm flex-1">{link.name}</span>
                <span className="material-symbols-outlined text-[15px] opacity-60">lock</span>
                
                {/* Tooltip */}
                <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1.5 bg-[#171A21] border border-white/10 text-[11px] text-text-secondary rounded-md shadow-xl opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-50 font-medium">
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
              className={`flex items-center gap-3 px-3 py-2.5 transition-colors cursor-pointer text-sm ${
                isActive
                  ? "text-primary bg-primary/10 border-l-2 border-primary font-semibold rounded-r-md"
                  : "text-text-secondary hover:bg-white/[0.04] hover:text-on-surface font-medium rounded-md"
              }`}
            >
              <span
                className="material-symbols-outlined text-[19px]"
                style={{
                  fontVariationSettings: link.fillIcon && isActive ? "'FILL' 1" : undefined,
                }}
              >
                {link.icon}
              </span>
              <span className="font-button-text text-sm">{link.name}</span>
            </Link>
          );
        })}
      </div>

      {/* CTA */}
      {isProfileSetupRequired ? (
        <div
          className="mt-2 mb-2 border border-white/5 bg-white/[0.02] text-text-muted/40 font-button-text text-xs py-2.5 px-3 rounded-md cursor-not-allowed flex items-center justify-center gap-2 select-none relative group"
        >
          <span className="material-symbols-outlined opacity-50 text-[16px]">
            lock
          </span>
          My Creative Workspace
          
          {/* Tooltip */}
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 px-2.5 py-1.5 bg-[#171A21] border border-white/10 text-[11px] text-text-secondary rounded-md shadow-xl opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-50 font-medium">
            Setup profile to unlock
          </div>
        </div>
      ) : (
        <Link
          href="/creator/portfolio"
          onClick={onClose}
          className="mt-2 mb-2 border border-white/10 hover:border-primary/40 text-on-surface hover:text-primary hover:bg-white/[0.03] font-button-text text-xs font-semibold py-2.5 px-3 rounded-md transition-colors flex items-center justify-center gap-2"
        >
          <span className="material-symbols-outlined text-[17px]">
            folder_open
          </span>
          My Creative Workspace
        </Link>
      )}

      {/* Footer Links */}
      <div className="mt-auto flex flex-col gap-1 border-t border-white/[0.08] pt-3">
        <Link
          href="/help"
          onClick={onClose}
          className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors text-sm cursor-pointer ${
            isSupportActive
              ? "text-primary bg-primary/10 border-l-2 border-primary font-semibold rounded-r-md"
              : "text-text-secondary hover:bg-white/[0.04] hover:text-on-surface font-medium"
          }`}
        >
          <span className="material-symbols-outlined text-[19px]">help_center</span>
          <span className="font-button-text text-sm">Support</span>
        </Link>
        <button
          onClick={async () => {
            const { supabase } = await import("@/lib/supabaseClient");
            await supabase.auth.signOut();
            window.location.href = "/";
          }}
          className="flex items-center gap-3 px-3 py-2 rounded-md text-text-secondary hover:bg-white/[0.04] hover:text-on-surface transition-colors cursor-pointer w-full text-left text-sm font-medium"
        >
          <span className="material-symbols-outlined text-[19px]">logout</span>
          <span className="font-button-text text-sm">Logout</span>
        </button>
      </div>
    </nav>
  );
}
