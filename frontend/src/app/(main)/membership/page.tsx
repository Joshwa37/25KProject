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
    <div className="flex-grow pt-6 sm:pt-8 md:pt-10 pb-12 sm:pb-16 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full relative z-10 text-left">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto mb-6 sm:mb-8">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 mb-6 rounded-full border border-primary/20 bg-primary/5 text-primary font-label-caps text-xs tracking-widest uppercase">
          <span className="material-symbols-outlined text-[14px]" style={{ fontVariationSettings: "'FILL' 1" }}>crown</span>
          Actor / Creator Membership
        </div>

        {isSubscribed ? (
          <div className="mb-6 p-6 bg-primary/10 border border-primary/30 rounded-2xl max-w-lg mx-auto text-center">
            <div className="w-12 h-12 rounded-full bg-primary/20 text-primary flex items-center justify-center mx-auto mb-3">
              <span className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>verified</span>
            </div>
            <h2 className="font-headline-sm text-headline-sm text-on-surface font-bold mb-1">
              Active Premium Membership
            </h2>
            <p className="text-sm text-on-surface-variant mb-4">
              You are already a verified creator! Your portfolio gallery and talent directory listing are active.
            </p>
            <Link
              href="/creator/portfolio"
              className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-[#0F1115] font-button-text text-button-text font-bold rounded-lg hover:brightness-110 transition-all"
            >
              Go to My Portfolio →
            </Link>
          </div>
        ) : (
          <>
            <h1 className="font-display-lg-mobile md:font-display-lg text-display-lg-mobile md:text-display-lg text-on-surface mb-4 font-bold">
              Get Listed. <span className="text-primary">Get Discovered.</span>
            </h1>
            <p className="font-body-lg text-body-lg text-on-surface-variant/80 max-w-xl mx-auto">
              Membership gives you access to upload your actor profile and appear in the <strong className="text-on-surface">Talent directory</strong>. Casting directors and producers browse it every day.
            </p>
          </>
        )}
      </div>

      {/* Divider */}
      <div className="flex items-center justify-center gap-4 my-6 max-w-md mx-auto">
        <div className="h-[1px] bg-gradient-to-r from-transparent to-primary/40 flex-grow"></div>
        <span className="text-primary text-sm">✦</span>
        <div className="h-[1px] bg-gradient-to-l from-transparent to-primary/40 flex-grow"></div>
      </div>

      {/* What you get */}
      <div className="max-w-xl mx-auto mb-6 sm:mb-8">
        <p className="text-xs font-bold uppercase tracking-widest text-primary mb-4 text-center">What's included</p>
        <ul className="space-y-3">
          {features.map((f, i) => (
            <li key={i} className="flex items-center gap-3 bg-surface-container/30 border border-white/5 px-4 py-3 rounded-lg">
              <span className="material-symbols-outlined text-primary text-[20px] flex-shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>{f.icon}</span>
              <span className="text-sm text-on-surface/90">{f.text}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Tier Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl mx-auto">
        {/* Monthly */}
        <div className="glass-panel rounded-2xl p-8 flex flex-col border border-white/10 hover:border-white/20 transition-all duration-300 bg-surface-container/10">
          <h3 className="font-headline-sm text-headline-sm text-primary mb-1 font-semibold">Monthly</h3>
          <div className="flex items-baseline gap-1 mt-2 mb-6">
            <span className="text-4xl font-bold text-primary">{formatDirect(pricing.monthly.price)}</span>
            <span className="text-sm text-on-surface-variant/70">/month</span>
          </div>
          <p className="text-sm text-on-surface-variant/70 mb-6 flex-grow">
            Full access to your actor profile and talent listing. Cancel anytime.
          </p>
          {isSubscribed ? (
            <button disabled className="w-full py-3.5 px-6 rounded-lg bg-surface-container/40 text-on-surface-variant font-button-text text-button-text font-semibold cursor-not-allowed opacity-60 flex items-center justify-center gap-1">
              <span className="material-symbols-outlined text-[16px]">check</span> Already Subscribed
            </button>
          ) : (
            <Link
              href={`/checkout?tier=premium_monthly&currency=${currency}${returnToSuffix}`}
              className="w-full py-3.5 px-6 rounded-lg border border-primary/40 text-primary font-button-text text-button-text font-semibold hover:bg-primary/10 hover:border-primary transition-all duration-300 flex items-center justify-center text-center"
            >
              Subscribe Monthly
            </Link>
          )}
        </div>

        {/* Yearly */}
        <div className="glass-panel rounded-2xl p-8 flex flex-col border border-primary/50 relative overflow-hidden shadow-[0_0_35px_rgba(242,202,80,0.18)] bg-surface-container/30">
          <div className="absolute top-0 right-0 bg-[#e9c349] text-black text-[10px] tracking-wider font-bold px-4 py-1.5 rounded-bl-xl uppercase">
            Best Value
          </div>
          <h3 className="font-headline-sm text-headline-sm text-primary mb-1 font-semibold">Yearly</h3>
          <div className="flex items-baseline gap-1 mt-2 mb-1">
            <span className="text-4xl font-bold text-primary">{formatDirect(pricing.yearly.price)}</span>
            <span className="text-sm text-on-surface-variant/70">/year</span>
          </div>
          {savings.savingAmount > 0 && (
            <p className="text-xs text-primary/80 mb-4 font-semibold">
              Save {savings.formattedSaving} vs monthly — {savings.monthsFree} months free
            </p>
          )}
          <p className="text-sm text-on-surface-variant/70 mb-6 flex-grow">
            Everything in Monthly, billed annually. Best for serious professionals.
          </p>
          {isSubscribed ? (
            <button disabled className="w-full py-3.5 px-6 rounded-lg bg-surface-container/40 text-on-surface-variant font-button-text text-button-text font-semibold cursor-not-allowed opacity-60 flex items-center justify-center gap-1">
              <span className="material-symbols-outlined text-[16px]">check</span> Already Subscribed
            </button>
          ) : (
            <Link
              href={`/checkout?tier=premium_yearly&currency=${currency}${returnToSuffix}`}
              className="w-full py-3.5 px-6 rounded-lg bg-gradient-to-r from-[#e9c349] to-[#ffe088] text-[#0F1115] font-button-text text-button-text font-bold hover:brightness-110 hover:shadow-[0_0_20px_rgba(242,202,80,0.3)] transition-all duration-300 flex items-center justify-center text-center shadow-lg"
            >
              Subscribe Yearly
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}


