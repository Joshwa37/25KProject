"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import CurrencySelector from "@/components/CurrencySelector";

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userName, setUserName] = useState<string>("");

  useEffect(() => {
    // Get current session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        const name = session.user.user_metadata?.full_name || session.user.email || "User";
        setUserName(name);
        supabase
          .from("profiles")
          .select("full_name")
          .eq("id", session.user.id)
          .maybeSingle()
          .then(({ data }) => {
            if (data?.full_name) {
              setUserName(data.full_name);
            }
          });
      }
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        const name = session.user.user_metadata?.full_name || session.user.email || "User";
        setUserName(name);
        supabase
          .from("profiles")
          .select("full_name")
          .eq("id", session.user.id)
          .maybeSingle()
          .then(({ data }) => {
            if (data?.full_name) {
              setUserName(data.full_name);
            }
          });
      } else {
        setUserName("");
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  const navLinks = [
    { name: "Home", href: "/" },
    { name: "Films", href: "/projects" },
    { name: "Events", href: "/festival" },
    { name: "Talent", href: "/talent" },
    { name: "Campaigns", href: "/campaigns" },
    { name: "Membership", href: "/membership" },
    { name: "Creator Portal", href: "/creator" },
  ];

  return (
    <nav className="bg-surface/85 backdrop-blur-xl fixed top-0 w-full z-50 border-b border-white/10">
      <div className="flex justify-between items-center px-margin-mobile md:px-margin-desktop h-20 w-full max-w-container-max mx-auto">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <span className="font-headline-sm text-lg md:text-xl font-black text-white tracking-wider uppercase group-hover:text-primary transition-colors">
            Arishu <span className="text-primary">Films</span>
          </span>
          <span className="hidden xl:inline-block px-2 py-0.5 rounded text-[9px] font-label-caps font-bold tracking-widest uppercase bg-white/[0.04] text-white/50 border border-white/10">
            Studio
          </span>
        </Link>

        {/* Navigation Links (Desktop/Tablet) */}
        <div className="hidden md:flex items-center space-x-3 lg:space-x-5 xl:space-x-7">
          {navLinks.map((link) => {
            const isActive = pathname === link.href || (link.href !== "/" && pathname.startsWith(link.href));
            return (
              <Link
                key={link.name + link.href}
                href={link.href}
                className={`relative py-1 transition-all duration-200 font-body-md text-sm xl:text-[15px] tracking-wide ${
                  isActive
                    ? "text-primary font-bold after:content-[''] after:absolute after:-bottom-1 after:left-0 after:w-full after:h-[2px] after:bg-primary after:rounded-full after:shadow-[0_0_10px_rgba(242,202,80,0.85)]"
                    : "text-white/70 hover:text-primary"
                }`}
              >
                {link.name}
              </Link>
            );
          })}
        </div>

        {/* Actions, Currency Selector & Avatar */}
        <div className="hidden md:flex items-center space-x-4">
          <CurrencySelector />
          {user ? (
            <div className="flex items-center space-x-4">
              <span className="font-body-md text-body-md text-on-surface font-semibold">
                {userName}
              </span>
              <button
                onClick={handleSignOut}
                className="text-on-surface-variant hover:text-primary transition-colors font-button-text text-button-text px-4 py-2 cursor-pointer"
              >
                Sign Out
              </button>
              <Link href="/dashboard" className="ml-2">
                <img
                  alt="User Profile Avatar"
                  className="w-10 h-10 rounded-full border border-outline-variant object-cover cursor-pointer hover:border-primary transition-colors"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuDs9z_GQ51nXwa34oCbRqvwXAI08SpZGrdtvsHjDFFdZT8litisKiDr9IQKG-F23e2kDRFUGzqQyWbNdyUuX7mn1MAgwgH0l1erNX4lRbaDaIzJjjuOb4oVN_SGIyqxTWtYfFuSRWaTcZbCrNf8ksxtiV2AA34znxtB0r0PhqR1_7LWnlVKIKAla1GgOgzTnKl3PVPOu3S2T3waivmDJKU8cl_uMn82TjAidf7c4m-wPbIOw__C9E3w870nzzY-O2K0hx8N8aEacnkh"
                />
              </Link>
            </div>
          ) : (
            <Link
              href="/login"
              className="bg-primary text-[#0F1115] hover:bg-surface-tint active:scale-95 transition-transform duration-200 font-button-text text-button-text px-6 py-2.5 rounded"
            >
              Login / Sign Up
            </Link>
          )}
        </div>
 
        {/* Mobile Hamburger & Quick Currency */}
        <div className="flex items-center gap-2 md:hidden">
          <CurrencySelector compact />
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="text-on-surface focus:outline-none p-1"
          >
            <span className="material-symbols-outlined text-[28px]">
              {mobileOpen ? "close" : "menu"}
            </span>
          </button>
        </div>
      </div>


 
      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-surface border-b border-white/10 px-margin-mobile py-6 space-y-2 flex flex-col absolute top-20 left-0 w-full z-45 shadow-2xl">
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
            <div className="flex flex-col space-y-3">
              <span className="font-body-lg text-body-lg text-on-surface font-semibold px-2">
                {userName}
              </span>
              <button
                onClick={() => {
                  handleSignOut();
                  setMobileOpen(false);
                }}
                className="text-left text-on-surface-variant hover:text-primary text-body-lg font-body-lg px-2 cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="bg-primary text-[#0F1115] hover:bg-surface-tint text-center font-button-text text-button-text py-3 rounded"
            >
              Login / Sign Up
            </Link>
          )}
        </div>
      )}
    </nav>
  );
}
