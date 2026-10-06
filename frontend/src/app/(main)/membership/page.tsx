"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useCurrency } from "@/context/CurrencyContext";

export default function PremiumMembershipPage() {
  const router = useRouter();
  const { currency, pricing, savings, formatDirect } = useCurrency();
  const [checking, setChecking] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [returnToSuffix, setReturnToSuffix] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const returnTo = params.get("returnTo");
    if (returnTo) setReturnToSuffix(`&returnTo=${encodeURIComponent(returnTo)}`);

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session) {
        // Not logged in — redirect to login, come back here after
        router.push(`/login?redirectTo=/membership${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ""}`);
      } else {
        setIsLoggedIn(true);
        // Check if user is already subscribed
        const { data: profile } = await supabase
          .from("profiles")
          .select("is_subscribed")
          .eq("id", session.user.id)
          .maybeSingle();

        if (profile?.is_subscribed) {
          setIsSubscribed(true);
        }
      }
      setChecking(false);
    });
  }, [router]);

  const features = [
    { icon: "person_search", text: "Appear in the public Talent directory" },
    { icon: "photo_library", text: "Upload profile photo, title card & portfolio gallery" },
    { icon: "verified", text: "Verified Professional Status badge" },
    { icon: "trending_up", text: "Priority Search & Casting Placement" },
    { icon: "star", text: "Featured Profile Spotlight" },
  ];

  if (checking) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <span className="material-symbols-outlined text-primary text-4xl animate-spin">progress_activity</span>
      </div>
    );
  }

  if (!isLoggedIn) return null;

  return (
    <div className="flex-grow pt-8 sm:pt-10 md:pt-12 pb-16 sm:pb-20 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full relative z-10 text-left">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-10">
        <div className="inline-flex items-center gap-2 px-3 py-1 mb-4 rounded-md border border-white/10 bg-white/[0.04] text-primary font-label-caps text-xs tracking-wider uppercase font-semibold">
          <span className="material-symbols-outlined text-sm">workspace_premium</span>
          Actor &amp; Creator Membership
        </div>

        {isSubscribed ? (
          <div className="p-6 bg-[#0F1115] border border-white/[0.08] rounded-xl max-w-lg mx-auto text-center">
            <div className="w-10 h-10 rounded-md bg-white/[0.04] border border-white/10 text-primary flex items-center justify-center mx-auto mb-3">
              <span className="material-symbols-outlined text-xl">verified</span>
            </div>
            <h2 className="font-headline-sm text-lg text-on-surface font-semibold mb-1">
              Active Premium Membership
            </h2>
            <p className="text-xs text-text-secondary mb-4 leading-relaxed">
              You are a verified creator! Your portfolio gallery and talent directory listing are active.
            </p>
            <Link
              href="/creator/portfolio"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-primary text-[#08090B] hover:bg-gold-hover font-semibold text-xs rounded-md transition-colors"
            >
              <span>Go to My Portfolio</span>
              <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </Link>
          </div>
        ) : (
          <>
            <h1 className="font-display-md text-3xl sm:text-4xl md:text-5xl text-on-surface mb-3 font-bold uppercase tracking-tight">
              Get Listed. <span className="text-primary">Get Discovered.</span>
            </h1>
            <p className="font-body-md text-xs sm:text-sm md:text-base text-text-secondary max-w-lg mx-auto leading-relaxed">
              Membership gives you access to publish your professional portfolio and appear in the <strong className="text-on-surface">Talent Directory</strong> browsed by independent directors and producers.
            </p>
          </>
        )}
      </div>

      {/* What's included */}
      <div className="max-w-xl mx-auto mb-10 pb-8 border-b border-white/[0.08]">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-4 text-center font-label-caps">What&apos;s included</p>
        <ul className="space-y-2.5">
          {features.map((f, i) => (
            <li key={i} className="flex items-center gap-3 bg-[#0F1115] border border-white/[0.08] px-4 py-3 rounded-lg">
              <span className="material-symbols-outlined text-primary text-base flex-shrink-0">{f.icon}</span>
              <span className="text-xs sm:text-sm text-on-surface">{f.text}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Tier Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl mx-auto">
        {/* Monthly */}
        <div className="rounded-xl p-6 sm:p-8 flex flex-col border border-white/[0.08] bg-[#0F1115]">
          <h3 className="font-headline-sm text-lg text-on-surface mb-1 font-semibold">Monthly</h3>
          <div className="flex items-baseline gap-1 mt-2 mb-4">
            <span className="text-3xl sm:text-4xl font-bold text-on-surface">{formatDirect(pricing.monthly.price)}</span>
            <span className="text-xs text-text-muted">/month</span>
          </div>
          <p className="text-xs text-text-secondary mb-6 flex-grow leading-relaxed">
            Full access to your actor profile and talent listing. Cancel anytime.
          </p>
          {isSubscribed ? (
            <button disabled className="w-full py-3 px-5 rounded-md bg-[#161920] text-text-muted font-semibold text-xs cursor-not-allowed flex items-center justify-center gap-1">
              <span className="material-symbols-outlined text-sm">check</span> Already Subscribed
            </button>
          ) : (
            <Link
              href={`/checkout?tier=premium_monthly&currency=${currency}${returnToSuffix}`}
              className="w-full py-3 px-5 rounded-md border border-white/10 hover:border-white/20 text-on-surface hover:text-primary font-semibold text-xs transition-colors flex items-center justify-center text-center"
            >
              Subscribe Monthly
            </Link>
          )}
        </div>

        {/* Yearly */}
        <div className="rounded-xl p-6 sm:p-8 flex flex-col border border-primary/30 relative overflow-hidden bg-[#0F1115]">
          <div className="absolute top-4 right-4">
            <span className="bg-white/[0.04] text-primary border border-white/10 text-[10px] tracking-wider font-semibold px-2.5 py-0.5 rounded uppercase font-label-caps">
              Best Value
            </span>
          </div>
          <h3 className="font-headline-sm text-lg text-on-surface mb-1 font-semibold">Yearly</h3>
          <div className="flex items-baseline gap-1 mt-2 mb-1">
            <span className="text-3xl sm:text-4xl font-bold text-primary">{formatDirect(pricing.yearly.price)}</span>
            <span className="text-xs text-text-muted">/year</span>
          </div>
          {savings.savingAmount > 0 && (
            <p className="text-xs text-primary mb-4 font-medium">
              Save {savings.formattedSaving} vs monthly — {savings.monthsFree} months free
            </p>
          )}
          <p className="text-xs text-text-secondary mb-6 flex-grow leading-relaxed">
            Everything in Monthly, billed annually. Ideal for working actors and crew.
          </p>
          {isSubscribed ? (
            <button disabled className="w-full py-3 px-5 rounded-md bg-[#161920] text-text-muted font-semibold text-xs cursor-not-allowed flex items-center justify-center gap-1">
              <span className="material-symbols-outlined text-sm">check</span> Already Subscribed
            </button>
          ) : (
            <Link
              href={`/checkout?tier=premium_yearly&currency=${currency}${returnToSuffix}`}
              className="w-full py-3 px-5 rounded-md bg-primary text-[#08090B] font-semibold text-xs hover:bg-gold-hover transition-colors flex items-center justify-center text-center shadow-sm"
            >
              Subscribe Yearly
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}


