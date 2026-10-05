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
      className="absolute right-0 top-full mt-2.5 w-64 sm:w-72 bg-[#12141A] border border-white/10 hover:border-gold-accent/30 rounded-2xl shadow-[0_16px_40px_rgba(0,0,0,0.85)] p-2 z-50 animate-fade-in text-left"
    >
      {/* 1. User Information */}
      <div className="flex items-center gap-3 p-2.5">
        <Avatar
          name={userName}
          size="sm"
          className="w-10 h-10 rounded-full border border-primary/40 object-cover shrink-0 text-sm font-bold shadow-sm"
        />
        <div className="flex flex-col min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-headline-sm text-sm font-bold text-on-surface truncate">
              {userName || "User"}
            </span>
            {userRole && (
              <span className="px-1.5 py-0.5 rounded text-[9px] font-label-caps font-bold uppercase tracking-wider bg-primary/10 text-primary border border-primary/20 shrink-0">
                {userRole}
              </span>
            )}
          </div>
          {userEmail && (
            <span className="text-xs text-on-surface-variant/80 truncate font-body-md mt-0.5">
              {userEmail}
            </span>
          )}
        </div>
      </div>

      {/* Divider */}
      <div className="h-px bg-white/10 my-1" role="separator" />

      {/* 2. Menu Actions */}
      <div className="p-1 space-y-0.5">
        <Link
          href="/settings"
          onClick={() => setDropdownOpen(false)}
          role="menuitem"
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-white/90 hover:text-primary hover:bg-white/[0.06] transition-all group"
        >
          <span className="material-symbols-outlined text-[18px] text-primary/80 group-hover:text-primary transition-colors">
            settings
          </span>
          <span className="font-semibold">Settings</span>
        </Link>

        <Link
          href="/creator"
          onClick={() => setDropdownOpen(false)}
          role="menuitem"
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-white/90 hover:text-primary hover:bg-white/[0.06] transition-all group"
        >
          <span className="material-symbols-outlined text-[18px] text-primary/80 group-hover:text-primary transition-colors">
            palette
          </span>
          <span className="font-semibold">Creator Portal</span>
        </Link>

        {/* 3. Sign Out */}
        <button
          onClick={handleSignOut}
          type="button"
          role="menuitem"
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-all text-left cursor-pointer group"
        >
          <span className="material-symbols-outlined text-[18px] text-red-400/80 group-hover:text-red-300 transition-colors">
            logout
          </span>
          <span className="font-semibold">Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <header className="bg-surface/90 backdrop-blur-xl fixed top-0 left-0 right-0 w-full z-50 border-b border-white/10 transition-colors">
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
            <span className="font-headline-sm text-lg md:text-xl font-black text-primary tracking-wider uppercase transition-colors whitespace-nowrap">
              Arishu Films
            </span>
            <span className="hidden xl:inline-flex items-center px-2 py-0.5 rounded text-[9px] font-label-caps font-bold tracking-widest uppercase bg-white/[0.04] text-white/50 border border-white/10">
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
                className={`relative py-1.5 transition-all duration-200 font-body-md text-sm xl:text-[15px] tracking-wide whitespace-nowrap ${
                  isActive
                    ? "text-primary font-bold after:content-[''] after:absolute after:-bottom-1 after:left-0 after:w-full after:h-[2px] after:bg-primary after:rounded-full after:shadow-[0_0_10px_rgba(242,202,80,0.85)]"
                    : "text-white/75 hover:text-primary font-medium"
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
                className="group relative flex items-center focus:outline-none rounded-full focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background transition-all"
              >
                <Avatar
                  name={userName}
                  size="sm"
                  className="w-10 h-10 rounded-full border border-white/20 group-hover:border-primary object-cover cursor-pointer transition-all shadow-sm group-hover:shadow-[0_0_12px_rgba(242,202,80,0.35)]"
                />
              </button>

              {dropdownOpen && renderDropdownMenu()}
            </div>
          ) : (
            <Link
              href="/login"
              className="bg-primary text-[#0F1115] hover:bg-surface-tint active:scale-95 transition-all duration-200 font-button-text text-sm font-semibold px-5 py-2.5 rounded-lg shadow-sm"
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
        <div className="lg:hidden bg-surface border-b border-white/10 px-4 sm:px-6 py-6 space-y-2 flex flex-col absolute top-20 left-0 w-full z-45 shadow-2xl">
          {navLinks.map((link) => {
            const isActive = pathname === link.href || (link.href !== "/" && pathname.startsWith(link.href));
            return (
              <Link
                key={link.name}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between text-body-lg font-body-lg py-2.5 px-3 rounded-lg transition-colors ${
                  isActive
                    ? "text-primary font-bold bg-primary/10 border-l-2 border-primary"
                    : "text-on-surface-variant hover:text-white"
                }`}
              >
                <span>{link.name}</span>
                {isActive && <span className="w-2 h-2 rounded-full bg-primary shadow-[0_0_8px_rgba(242,202,80,0.8)]" />}
              </Link>
            );
          })}
          <hr className="border-white/10 my-2" />
          {user ? (
            <div className="flex flex-col gap-2 pt-1">
              <div className="flex items-center gap-3 px-3 py-2.5 bg-white/[0.03] rounded-xl border border-white/5">
                <Avatar
                  name={userName}
                  size="sm"
                  className="w-10 h-10 rounded-full border border-primary/40 object-cover shrink-0 text-sm font-bold shadow-sm"
                />
                <div className="flex flex-col min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-headline-sm text-sm font-bold text-on-surface truncate">
                      {userName || "User"}
                    </span>
                    {userRole && (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-label-caps font-bold uppercase tracking-wider bg-primary/10 text-primary border border-primary/20 shrink-0">
                        {userRole}
                      </span>
                    )}
                  </div>
                  {userEmail && (
                    <span className="text-xs text-on-surface-variant/80 truncate font-body-md mt-0.5">
                      {userEmail}
                    </span>
                  )}
                </div>
              </div>
              <Link
                href="/settings"
                onClick={() => setMobileOpen(false)}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-white/90 hover:text-primary hover:bg-white/[0.06] transition-colors"
              >
                <span className="material-symbols-outlined text-[18px] text-primary/80">settings</span>
                <span className="font-semibold">Settings</span>
              </Link>
              <Link
                href="/creator"
                onClick={() => setMobileOpen(false)}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-white/90 hover:text-primary hover:bg-white/[0.06] transition-colors"
              >
                <span className="material-symbols-outlined text-[18px] text-primary/80">palette</span>
                <span className="font-semibold">Creator Portal</span>
              </Link>
              <button
                onClick={() => {
                  handleSignOut();
                  setMobileOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors text-left cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">logout</span>
                <span className="font-semibold">Sign Out</span>
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="bg-primary text-[#0F1115] hover:bg-surface-tint text-center font-button-text font-semibold py-3 rounded-lg"
            >
              Login / Sign Up
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
