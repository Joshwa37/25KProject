"use client";

import Link from "next/link";
import Avatar from "@/components/Avatar";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userName, setUserName] = useState<string>("");
  const [userEmail, setUserEmail] = useState<string>("");
  const [userRole, setUserRole] = useState<string>("");

  const desktopDropdownRef = useRef<HTMLDivElement>(null);
  const mobileDropdownRef = useRef<HTMLDivElement>(null);

  const updateUserData = (sessionUser: User | null) => {
    setUser(sessionUser);
    if (sessionUser) {
      const email = sessionUser.email || sessionUser.user_metadata?.email || "";
      setUserEmail(email);

      const name =
        sessionUser.user_metadata?.full_name ||
        sessionUser.user_metadata?.name ||
        (email ? email.split("@")[0] : "User");
      setUserName(name);

      supabase
        .from("profiles")
        .select("full_name, email, role")
        .eq("id", sessionUser.id)
        .maybeSingle()
        .then(({ data }) => {
          if (data?.full_name) {
            setUserName(data.full_name);
          }
          if (data?.email) {
            setUserEmail(data.email);
          }
          if (data?.role) {
            setUserRole(data.role);
          }
        });
    } else {
      setUserName("");
      setUserEmail("");
      setUserRole("");
    }
  };

  useEffect(() => {
    // Get current session
    supabase.auth.getSession().then(({ data: { session } }) => {
      updateUserData(session?.user ?? null);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      updateUserData(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Close dropdown on click outside or Escape
  useEffect(() => {
    if (!dropdownOpen) return;

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      const inDesktop = desktopDropdownRef.current?.contains(target);
      const inMobile = mobileDropdownRef.current?.contains(target);
      if (!inDesktop && !inMobile) {
        setDropdownOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [dropdownOpen]);

  // Close menus on route change
  useEffect(() => {
    setDropdownOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  const handleSignOut = async () => {
    setDropdownOpen(false);
    setMobileOpen(false);
    await supabase.auth.signOut();
    router.push("/");
  };

  const navLinks = [
    { name: "Home", href: "/" },
    { name: "Films", href: "/projects" },
    { name: "Events", href: "/festival" },
    { name: "Talent", href: "/talent" },
    { name: "Campaigns", href: "/campaigns" },
  ];

  const renderDropdownMenu = () => (
    <div
      role="menu"
      aria-orientation="vertical"
      className="absolute right-0 top-full mt-2.5 w-64 sm:w-72 bg-[#121419] border border-white/10 rounded-xl shadow-[0_20px_50px_rgba(0,0,0,0.85)] p-2 z-50 animate-fade-in text-left"
    >
      {/* 1. User Information */}
      <div className="flex items-center gap-3 p-2.5">
        <Avatar
          name={userName}
          size="sm"
          className="w-10 h-10 rounded-full border border-white/20 object-cover shrink-0 text-sm font-bold shadow-sm"
        />
        <div className="flex flex-col min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-headline-sm text-sm font-semibold text-on-surface truncate">
              {userName || "User"}
            </span>
            {userRole && (
              <span className="px-1.5 py-0.5 rounded text-[9px] font-label-caps font-semibold uppercase tracking-wider bg-white/[0.05] text-primary border border-primary/20 shrink-0">
                {userRole}
              </span>
            )}
          </div>
          {userEmail && (
            <span className="text-xs text-text-secondary truncate font-body-md mt-0.5">
              {userEmail}
            </span>
          )}
        </div>
      </div>

      {/* Divider */}
      <div className="h-px bg-white/[0.08] my-1" role="separator" />

      {/* 2. Menu Actions */}
      <div className="p-1 space-y-0.5">
        <Link
          href="/settings"
          onClick={() => setDropdownOpen(false)}
          role="menuitem"
          className="flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium text-on-surface/90 hover:text-on-surface hover:bg-white/[0.05] transition-colors group"
        >
          <span className="material-symbols-outlined text-[18px] text-primary group-hover:text-primary transition-colors">
            settings
          </span>
          <span className="font-medium">Settings</span>
        </Link>

        <Link
          href="/creator"
          onClick={() => setDropdownOpen(false)}
          role="menuitem"
          className="flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium text-on-surface/90 hover:text-on-surface hover:bg-white/[0.05] transition-colors group"
        >
          <span className="material-symbols-outlined text-[18px] text-primary group-hover:text-primary transition-colors">
            palette
          </span>
          <span className="font-medium">Creator Portal</span>
        </Link>

        <Link
          href="/membership"
          onClick={() => setDropdownOpen(false)}
          role="menuitem"
          className="flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium text-on-surface/90 hover:text-on-surface hover:bg-white/[0.05] transition-colors group"
        >
          <span className="material-symbols-outlined text-[18px] text-primary group-hover:text-primary transition-colors">
            workspace_premium
          </span>
          <span className="font-medium">Membership</span>
        </Link>

        {/* 3. Sign Out */}
        <button
          onClick={handleSignOut}
          type="button"
          role="menuitem"
          className="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors text-left cursor-pointer group"
        >
          <span className="material-symbols-outlined text-[18px] text-destructive transition-colors">
            logout
          </span>
          <span className="font-medium">Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <header className="bg-[#08090B]/95 backdrop-blur-md fixed top-0 left-0 right-0 w-full z-50 border-b border-white/[0.08] transition-colors">
      <div className="relative w-full h-20 px-6 md:px-margin-desktop flex items-center justify-between">
        {/* Zone 1: Brand / Logo (Left-aligned) */}
        <div className="flex items-center shrink-0 z-10">
          <Link href="/" className="flex items-center gap-2.5 sm:gap-3 group">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/arishu-logo.png"
              alt="Arishu Films"
              className="h-8 md:h-9 w-auto shrink-0 object-contain"
            />
            <span className="font-headline-sm text-lg md:text-xl font-bold text-primary tracking-wide uppercase transition-colors whitespace-nowrap">
              Arishu Films
            </span>
            <span className="hidden xl:inline-flex items-center px-2 py-0.5 rounded text-[9px] font-label-caps font-semibold tracking-wider uppercase bg-white/[0.04] text-text-muted border border-white/10">
              Studio
            </span>
          </Link>
        </div>

        {/* Zone 2: Navigation Links (Desktop - Centered Relative to Entire Viewport) */}
        <nav className="hidden lg:flex items-center gap-7 xl:gap-9 absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-auto">
          {navLinks.map((link) => {
            const isActive = pathname === link.href || (link.href !== "/" && pathname.startsWith(link.href));
            return (
              <Link
                key={link.name + link.href}
                href={link.href}
                className={`relative py-1.5 transition-colors font-body-md text-sm xl:text-[15px] tracking-normal whitespace-nowrap ${
                  isActive
                    ? "text-primary font-semibold after:content-[''] after:absolute after:-bottom-1 after:left-0 after:w-full after:h-[2px] after:bg-primary after:rounded-full"
                    : "text-text-secondary hover:text-on-surface font-medium"
                }`}
              >
                {link.name}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Actions & Profile Avatar (Desktop - Right-aligned) */}
        <div className="hidden lg:flex items-center shrink-0 z-10">
          {user ? (
            <div ref={desktopDropdownRef} className="relative">
              <button
                type="button"
                onClick={() => setDropdownOpen((prev) => !prev)}
                aria-haspopup="true"
                aria-expanded={dropdownOpen}
                aria-label="User account menu"
                className="group relative flex items-center focus:outline-none rounded-full focus-visible:ring-1 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background transition-all cursor-pointer"
              >
                <Avatar
                  name={userName}
                  size="sm"
                  className="w-10 h-10 rounded-full border border-white/20 group-hover:border-primary object-cover transition-colors shadow-sm"
                />
              </button>

              {dropdownOpen && renderDropdownMenu()}
            </div>
          ) : (
            <Link
              href="/login"
              className="bg-primary text-[#08090B] hover:bg-gold-hover active:scale-[0.98] transition-colors font-button-text text-sm font-semibold px-5 py-2.5 rounded-md"
            >
              Login / Sign Up
            </Link>
          )}
        </div>

        {/* Mobile / Tablet Actions & Hamburger (< 1024px) */}
        <div className="flex items-center gap-2.5 lg:hidden shrink-0 z-10">
          {user && (
            <div ref={mobileDropdownRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setDropdownOpen((prev) => !prev);
                  setMobileOpen(false);
                }}
                aria-haspopup="true"
                aria-expanded={dropdownOpen}
                aria-label="User account menu"
                className="group relative flex items-center focus:outline-none rounded-full focus-visible:ring-2 focus-visible:ring-primary p-0.5"
              >
                <Avatar
                  name={userName}
                  size="sm"
                  className="w-9 h-9 rounded-full border border-white/20 group-hover:border-primary object-cover cursor-pointer transition-colors shadow-sm"
                />
              </button>

              {dropdownOpen && renderDropdownMenu()}
            </div>
          )}

          <button
            onClick={() => {
              setMobileOpen(!mobileOpen);
              setDropdownOpen(false);
            }}
            aria-label="Toggle navigation menu"
            className="text-on-surface focus:outline-none p-1.5 rounded-lg hover:bg-white/5 transition-colors"
          >
            <span className="material-symbols-outlined text-[26px]">
              {mobileOpen ? "close" : "menu"}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#0C0E12] border-b border-white/10 px-4 sm:px-6 py-6 space-y-2 flex flex-col absolute top-20 left-0 w-full z-45 shadow-2xl">
          {navLinks.map((link) => {
            const isActive = pathname === link.href || (link.href !== "/" && pathname.startsWith(link.href));
            return (
              <Link
                key={link.name}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between text-base py-3 px-3.5 rounded-md transition-colors min-h-[44px] ${
                  isActive
                    ? "text-primary font-semibold bg-primary/10 border-l-2 border-primary"
                    : "text-text-secondary hover:text-on-surface"
                }`}
              >
                <span>{link.name}</span>
                {isActive && <span className="w-1.5 h-1.5 rounded-full bg-primary" />}
              </Link>
            );
          })}
          <hr className="border-white/10 my-2" />
          {user ? (
            <div className="flex flex-col gap-2 pt-1">
              <div className="flex items-center gap-3 px-3.5 py-2.5 bg-white/[0.03] rounded-lg border border-white/5">
                <Avatar
                  name={userName}
                  size="sm"
                  className="w-10 h-10 rounded-full border border-white/20 object-cover shrink-0 text-sm font-bold shadow-sm"
                />
                <div className="flex flex-col min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-headline-sm text-sm font-semibold text-on-surface truncate">
                      {userName || "User"}
                    </span>
                    {userRole && (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-label-caps font-semibold uppercase tracking-wider bg-white/[0.05] text-primary border border-primary/20 shrink-0">
                        {userRole}
                      </span>
                    )}
                  </div>
                  {userEmail && (
                    <span className="text-xs text-text-secondary truncate font-body-md mt-0.5">
                      {userEmail}
                    </span>
                  )}
                </div>
              </div>
              <Link
                href="/settings"
                onClick={() => setMobileOpen(false)}
                className="w-full flex items-center gap-2.5 px-3.5 py-3 rounded-md text-sm font-medium text-on-surface/90 hover:text-on-surface hover:bg-white/[0.05] transition-colors min-h-[44px]"
              >
                <span className="material-symbols-outlined text-[18px] text-primary">settings</span>
                <span className="font-medium">Settings</span>
              </Link>
              <Link
                href="/creator"
                onClick={() => setMobileOpen(false)}
                className="w-full flex items-center gap-2.5 px-3.5 py-3 rounded-md text-sm font-medium text-on-surface/90 hover:text-on-surface hover:bg-white/[0.05] transition-colors min-h-[44px]"
              >
                <span className="material-symbols-outlined text-[18px] text-primary">palette</span>
                <span className="font-medium">Creator Portal</span>
              </Link>
              <Link
                href="/membership"
                onClick={() => setMobileOpen(false)}
                className="w-full flex items-center gap-2.5 px-3.5 py-3 rounded-md text-sm font-medium text-on-surface/90 hover:text-on-surface hover:bg-white/[0.05] transition-colors min-h-[44px]"
              >
                <span className="material-symbols-outlined text-[18px] text-primary">workspace_premium</span>
                <span className="font-medium">Membership</span>
              </Link>
              <button
                onClick={() => {
                  handleSignOut();
                  setMobileOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-3 rounded-md text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors text-left cursor-pointer min-h-[44px]"
              >
                <span className="material-symbols-outlined text-[18px]">logout</span>
                <span className="font-medium">Sign Out</span>
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="bg-primary text-[#08090B] hover:bg-gold-hover text-center font-button-text font-semibold py-3 rounded-md transition-colors min-h-[44px] flex items-center justify-center"
            >
              Login / Sign Up
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
