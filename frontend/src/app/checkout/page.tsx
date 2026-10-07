"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import { BACKEND_URL, apiFetch, readJson, authHeaders } from "@/lib/api";
import { FieldLabel, FieldError, fieldStateProps, invalidRing } from "@/components/FormField";
import { validateFields, maxLength, type FieldErrors } from "@/lib/validation";
import { errorMessage } from "@/lib/types";
import { useCurrency } from "@/context/CurrencyContext";
import { CurrencyCode, MEMBERSHIP_TIERS, formatInCurrency } from "@/lib/money";

type Step = 1 | 2 | 3;

export default function CheckoutPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [user, setUser] = useState<User | null>(null);
  const [tierName, setTierName] = useState("Premium Monthly");
  const [activeCurrency, setActiveCurrency] = useState<CurrencyCode>("USD");
  const [amount, setAmount] = useState(2.40);
  const [returnUrl, setReturnUrl] = useState("/creator/portfolio");
  const [cardName, setCardName] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session) {
        router.push("/login?redirectTo=/membership");
        return;
      }
      setUser(session.user);

      // Check if returning from Stripe Checkout
      const params = new URLSearchParams(window.location.search);
      const sessionId = params.get("session_id");
      const status = params.get("status");

      if (sessionId && status === "success") {
        setSubmitting(true);
        try {
          const res = await fetch(
            `${BACKEND_URL}/api/payments/stripe/verify-session?sessionId=${encodeURIComponent(sessionId)}`
          );
          const verifyData = await readJson<{ success?: boolean; error?: string }>(res);
          if (verifyData.success) {
            // Pre-initialize storage folders
            if (session?.access_token) {
              fetch(`${BACKEND_URL}/api/storage/init-user`, {
                method: "POST",
                headers: {
                  "Authorization": `Bearer ${session.access_token}`,
                  "Content-Type": "application/json",
                },
              }).catch((err) => console.warn("Storage init warning:", err));
            }
            setStep(3);
          } else {
            setError(verifyData.error || "Subscription verification failed.");
            setStep(2);
          }
        } catch (vErr) {
          setError(errorMessage(vErr, "Failed to verify subscription."));
          setStep(2);
        } finally {
          setSubmitting(false);
        }
        return;
      }

      if (status === "cancelled") {
        setError("Payment was cancelled. You can try again.");
        setStep(2);
      }

      // Check current subscription status in DB
      const { data: profile } = await supabase
        .from("profiles")
        .select("is_subscribed")
        .eq("id", session.user.id)
        .maybeSingle();

      if (profile?.is_subscribed && !sessionId) {
        // Already subscribed — redirect to portfolio
        const returnTo = params.get("returnTo") || "/creator/portfolio";
        router.push(returnTo);
      }
    });

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      setActiveCurrency("USD");

      const tierParam = params.get("tier");
      const tiers = MEMBERSHIP_TIERS.USD;
      if (tierParam === "premium_yearly" || tierParam === "Premium Yearly") {
        setAmount(tiers.yearly.price);
        setTierName("Premium Yearly");
      } else {
        setAmount(tiers.monthly.price);
        setTierName("Premium Monthly");
      }
      const returnParam = params.get("returnTo");
      if (returnParam) setReturnUrl(returnParam);
    }
  }, [router]);

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError("");

    // The tier and its price are decided server-side from the session, so the
    // only thing to check here is the one value the reader supplies.
    const errors = validateFields({ cardName: [maxLength("Name on receipt", 100)] }, { cardName });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setError(errors.cardName);
      return;
    }

    setSubmitting(true);

    try {
      // The backend identifies the subscriber from this token and prices the tier
      // itself in the requested currency
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const data = await apiFetch<{ success?: boolean; url?: string }>("/api/payments/stripe/create-membership-session", {
        method: "POST",
        headers: authHeaders(session.access_token, true),
        body: JSON.stringify({
          tier: tierName,
          currency: activeCurrency.toLowerCase(),
          name: cardName,
          returnTo: returnUrl,
          origin: window.location.origin,
        }),
      });

      if (!data.success || !data.url) {
        throw new Error("Failed to create Stripe payment session.");
      }

      // Redirect to Stripe Checkout
      window.location.href = data.url;
    } catch (err) {
      setError(errorMessage(err, "Payment initiation failed."));
      setSubmitting(false);
    }
  };

  const formatDisplayAmount = (val: number | null | undefined) =>
    formatInCurrency(val, activeCurrency);

  return (
    <div className="min-h-screen bg-background text-on-surface antialiased flex flex-col items-center justify-center py-margin-desktop px-margin-mobile md:px-margin-desktop w-full max-w-container-max mx-auto relative overflow-hidden">
      {/* Background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-primary/5 rounded-full blur-[120px] pointer-events-none z-0"></div>

      <div className="bg-[#0E1014] border border-white/[0.08] rounded-2xl w-full max-w-lg z-10 p-6 md:p-10 shadow-2xl relative">

        {/* Header */}
        {step !== 3 && (
          <div className="text-center mb-8 relative">
            <Link
              href="/membership"
              className="absolute left-0 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1 text-sm font-mono text-xs uppercase tracking-wider"
            >
              <span className="material-symbols-outlined text-sm">arrow_back</span> Back
            </Link>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary/20 bg-primary/5 text-primary text-[10px] tracking-widest uppercase font-mono font-semibold mb-3">
              <span className="material-symbols-outlined text-[12px]" style={{ fontVariationSettings: "'FILL' 1" }}>crown</span>
              Membership
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl text-on-surface font-normal">Confirm Subscription</h1>
          </div>
        )}

        {/* Progress */}
        {step !== 3 && (
          <div className="flex items-center justify-center mb-8 max-w-xs mx-auto">
            <div className="flex items-center w-full">
              <div className="flex flex-col items-center flex-1">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm mb-1 font-bold transition-colors ${step === 1 ? "bg-primary text-[#0F1115]" : "bg-surface-variant text-on-surface-variant"}`}>1</div>
                <span className={`text-[10px] uppercase tracking-widest font-bold ${step === 1 ? "text-primary" : "text-on-surface-variant"}`}>Confirm</span>
              </div>
              <div className="flex-1 h-px bg-white/10 mx-2 relative">
                <div className="absolute top-0 left-0 h-full bg-primary transition-all duration-500" style={{ width: step === 2 ? "100%" : "0%" }}></div>
              </div>
              <div className="flex flex-col items-center flex-1">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm mb-1 font-bold transition-colors ${step === 2 ? "bg-primary text-[#0F1115]" : "bg-surface-variant text-on-surface-variant"}`}>2</div>
                <span className={`text-[10px] uppercase tracking-widest font-bold ${step === 2 ? "text-primary" : "text-on-surface-variant"}`}>Payment</span>
              </div>
            </div>
          </div>
        )}

        {/* STEP 1: Plan Summary */}
        {step === 1 && (
          <div className="animate-fade-in">
            {/* Selected plan */}
            <div className="bg-primary/5 border border-primary/20 rounded-xl p-6 mb-6">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-bold text-on-surface">{tierName}</span>
                <span className="text-2xl font-bold text-primary">{formatDisplayAmount(amount)}</span>
              </div>
              <p className="text-xs text-on-surface-variant/70">
                {tierName === "Premium Yearly" ? "Billed annually — 2 months free" : "Billed monthly, cancel anytime"}
              </p>
              <div className="mt-4 pt-4 border-t border-white/5">
                <p className="text-xs text-on-surface-variant/60">
                  <span className="material-symbols-outlined text-[14px] align-middle text-primary mr-1">check_circle</span>
                  Unlocks actor profile upload + Talent directory listing
                </p>
              </div>
            </div>

            <button
              onClick={() => setStep(2)}
              className="w-full bg-primary text-[#0F1115] font-bold py-3.5 rounded-lg hover:brightness-110 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              Continue to Payment
              <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </button>
          </div>
        )}

        {/* STEP 2: Stripe Payment Confirmation */}
        {step === 2 && (
          <div className="animate-fade-in">
            <div className="flex justify-between items-center mb-6 pb-4 border-b border-white/10">
              <h2 className="font-serif text-lg text-on-surface font-normal">Checkout Summary</h2>
              <span className="text-primary font-bold font-mono">{formatDisplayAmount(amount)}</span>
            </div>


            {error && (
              <div className="mb-6 p-4 bg-error/15 border border-error/30 text-error text-sm rounded-lg flex items-center gap-2">
                <span className="material-symbols-outlined text-base">error</span>
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-4 mb-6">
              <div className="bg-surface border border-white/10 rounded-lg p-4">
                <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-2">Supported Payment Methods</p>
                <div className="flex flex-wrap gap-2 text-xs text-on-surface-variant">
                  <span className="bg-white/5 border border-white/10 px-2.5 py-1 rounded">Credit / Debit Cards</span>
                  <span className="bg-white/5 border border-white/10 px-2.5 py-1 rounded">Visa / Mastercard / Amex</span>
                  <span className="bg-white/5 border border-white/10 px-2.5 py-1 rounded">Apple Pay / Google Pay</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <FieldLabel htmlFor="cardName" className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                  Name on Receipt (optional)
                </FieldLabel>
                <input
                  id="cardName"
                  value={cardName} onChange={(e) => setCardName(e.target.value)}
                  className={"w-full rounded-lg py-3 px-4 text-sm text-on-surface border border-white/10 focus:border-primary outline-none bg-surface transition-all" + invalidRing(fieldErrors.cardName)}
                  placeholder="Your full name" type="text"
                  {...fieldStateProps("cardName", fieldErrors.cardName)}
                />
                <FieldError name="cardName" message={fieldErrors.cardName} />
              </div>
            </div>

            <form onSubmit={handlePaymentSubmit} className="space-y-4" onInput={() => setFieldErrors({})}>
              <div className="flex justify-between items-center pt-2">
                <button type="button" onClick={() => setStep(1)} disabled={submitting}
                  className="text-on-surface-variant hover:text-on-surface text-sm flex items-center gap-1 transition-colors disabled:opacity-50">
                  <span className="material-symbols-outlined text-sm">arrow_back</span> Back
                </button>
                <button type="submit" disabled={submitting}
                  className="bg-primary text-[#0F1115] font-bold px-8 py-3.5 rounded-lg hover:brightness-110 active:scale-95 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50">
                  <span className="material-symbols-outlined text-sm">{submitting ? "hourglass_empty" : "lock"}</span>
                  {submitting ? "Opening Stripe..." : `Pay ${formatDisplayAmount(amount)} with Stripe`}
                </button>
              </div>
            </form>
          </div>
        )}


        {/* STEP 3: Success */}
        {step === 3 && (
          <div className="animate-fade-in flex flex-col items-center justify-center text-center py-8">
            <div className="w-20 h-20 rounded-full bg-primary/20 flex items-center justify-center mb-5 relative">
              <div className="absolute inset-0 rounded-full border-2 border-primary animate-ping opacity-20"></div>
              <span className="material-symbols-outlined text-4xl text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl text-on-surface font-normal mb-2">You&rsquo;re subscribed!</h2>
            <p className="text-sm text-on-surface-variant max-w-xs mb-6">
              Your <strong className="text-on-surface">{tierName}</strong> membership is now active. Head to your portfolio to upload your actor profile and get listed in the Talent directory.
            </p>
            <div className="bg-surface-container/50 border border-white/5 rounded-xl p-4 w-full max-w-xs mb-6 text-left text-sm">
              <div className="flex justify-between mb-2">
                <span className="text-on-surface-variant">Plan</span>
                <span className="text-on-surface font-medium">{tierName}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-white/5">
                <span className="text-on-surface-variant">Amount paid</span>
                <span className="text-primary font-bold">{formatDisplayAmount(amount)}</span>
              </div>
            </div>
            <Link
              href={returnUrl || "/creator/portfolio"}
              className="bg-primary text-[#0F1115] font-bold px-8 py-3 rounded-lg hover:brightness-110 transition-all"
            >
              Go to My Portfolio →
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
