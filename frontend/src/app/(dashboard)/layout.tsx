"use client";

import SideNavBar from "@/components/SideNavBar";
import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isProfileSetupRequired, setIsProfileSetupRequired] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    let active = true;

    async function checkProfile() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          router.push("/login?redirectTo=" + encodeURIComponent(pathname));
          return;
        }

        const { data: profileData } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", session.user.id)
          .maybeSingle();

        if (active) {
          const required = !profileData || profileData.role === "user";
          setIsProfileSetupRequired(required);
          setLoading(false);

          // Force redirect to creator onboarding when the creator profile is not
          // set up — but never trap someone away from their own contribution
          // history, which does not depend on being a creator.
          const alwaysAllowed = pathname === "/creator" || pathname === "/dashboard";
          if (required && !alwaysAllowed) {
            router.push("/creator");
          }
        }
      } catch (err) {
        console.error("Error checking profile in layout:", err);
        if (active) setLoading(false);
      }
    }

    checkProfile();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        router.push("/login");
        return;
      }
      if (session) {
        checkProfile();
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [pathname, router]);

  if (loading) {
    return (
      <div className="bg-surface-container-lowest text-on-surface antialiased h-screen w-full flex flex-col items-center justify-center relative z-10">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary mb-4"></div>
        <p className="font-body-md text-on-surface-variant">Loading workspace...</p>
      </div>
    );
  }

  // Prevent flash of protected page content while redirecting.
  // Must mirror the allowlist in the effect above, or /dashboard would render
  // this spinner forever instead of the page.
  if (isProfileSetupRequired && pathname !== "/creator" && pathname !== "/dashboard") {
    return (
      <div className="bg-surface-container-lowest text-on-surface antialiased h-screen w-full flex flex-col items-center justify-center relative z-10">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary mb-4"></div>
        <p className="font-body-md text-on-surface-variant">Redirecting to profile setup...</p>
      </div>
    );
  }

  return (
    <div className="bg-surface-container-lowest text-on-surface font-body-md text-body-md antialiased h-screen w-full flex overflow-hidden selection:bg-primary/30 selection:text-primary flex-col md:flex-row">
      {/* Ambient Background Lighting */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden flex justify-center items-center">
        <div className="w-[80vw] h-[819px] bg-primary/5 rounded-full blur-[120px] opacity-30 mix-blend-screen transform -translate-y-1/4"></div>
      </div>

      {/* Mobile Top Header */}
      <div className="flex md:hidden items-center justify-between px-margin-mobile py-4 border-b border-white/10 bg-surface/80 backdrop-blur-md sticky top-0 w-full z-30 shrink-0">
        <button
          onClick={() => setSidebarOpen(true)}
          className="text-on-surface hover:text-primary transition-colors flex items-center justify-center"
        >
          <span className="material-symbols-outlined text-[28px]">menu</span>
        </button>
        <span className="font-button-text font-bold text-primary">Creator Hub</span>
        <div className="w-8"></div> {/* spacer */}
      </div>

      {/* Mobile Sidebar Overlay Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/60 z-30 md:hidden backdrop-blur-sm transition-opacity"
        ></div>
      )}

      {/* Side Navigation Bar */}
      <SideNavBar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        isProfileSetupRequired={isProfileSetupRequired}
      />

      {/* Main Content Pane */}
      <main className="flex-1 overflow-y-auto h-full z-10 relative scroll-smooth md:ml-64 w-full">
        <div className="max-w-container-max mx-auto p-4 sm:p-6 md:p-8 space-y-6 sm:space-y-8">
          {children}
        </div>
      </main>
    </div>
  );
}

