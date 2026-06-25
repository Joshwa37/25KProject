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
  let dashboardHref = "/dashboard";
  if (pathname.startsWith("/creator")) {
    dashboardHref = "/creator";
  } else if (pathname.startsWith("/admin")) {
    dashboardHref = "/admin";
  }

  const sidebarLinks = [
    { name: "Dashboard", href: dashboardHref, icon: "dashboard", fillIcon: true },
    { name: "Portfolio", href: "/creator/portfolio", icon: "person_search" },
    { name: "Analytics", href: "#", icon: "monitoring" },
    { name: "Campaigns", href: "/campaigns", icon: "movie_filter" },
    { name: "Investors", href: "#", icon: "payments" },
    { name: "Settings", href: "/membership", icon: "settings" },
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
        <div className="h-10 w-10 rounded bg-surface border border-primary/40 flex items-center justify-center mb-4">
          <span className="material-symbols-outlined text-primary text-xl">movie</span>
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
      <Link
        href="/creator/portfolio"
        className="mt-4 mb-4 border border-primary/50 text-primary hover:text-primary hover:border-primary hover:bg-primary/5 font-button-text text-button-text py-3 px-4 rounded-lg active:scale-95 transition-all flex items-center justify-center gap-2"
      >
        <span className="material-symbols-outlined text-primary" style={{ fontSize: "18px" }}>
          folder_open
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
