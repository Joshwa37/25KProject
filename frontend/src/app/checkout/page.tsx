"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

type Step = 1 | 2 | 3;

export default function CheckoutPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [user, setUser] = useState<any>(null);
  const [tierName, setTierName] = useState("Premium Monthly");
  const [amount, setAmount] = useState(50);
  const [returnUrl, setReturnUrl] = useState("/creator/portfolio");
  const [cardName, setCardName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvc, setCardCvc] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.push("/login?redirectTo=/checkout");
        return;
      }
      setUser(session.user);
    });

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const tierParam = params.get("tier");
      if (tierParam === "premium_yearly") {
        setAmount(600);
        setTierName("Premium Yearly");
      } else {
        setAmount(50);
        setTierName("Premium Monthly");
      }
      const returnParam = params.get("returnTo");
      if (returnParam) setReturnUrl(returnParam);
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => {
      setUser(s?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      // Mark user as subscribed
      const { error } = await supabase
        .from("profiles")
        .update({ is_subscribed: true })
        .eq("id", user.id);
      if (error) throw error;

      // Pre-initialize storage folders (fire-and-forget)
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.access_token) {
        const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5000";
        fetch(`${backendUrl}/api/storage/init-user`, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${session.access_token}`,
            "Content-Type": "application/json",
          },
        }).catch((err) => console.warn("Storage init warning:", err));
      }
    } catch (err) {
      console.error("Subscription error:", err);
    }
    setStep(3);
  };

  const formatAmount = (val: number) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(val);

  return (
    <div className="min-h-screen bg-background text-on-surface antialiased flex flex-col items-center justify-center py-margin-desktop px-margin-mobile md:px-margin-desktop w-full max-w-container-max mx-auto relative overflow-hidden">
      {/* Background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-primary/5 rounded-full blur-[120px] pointer-events-none z-0"></div>

      <div className="glass-panel rounded-xl w-full max-w-lg z-10 p-6 md:p-10 shadow-2xl relative">

        {/* Header */}
        {step !== 3 && (
          <div className="text-center mb-8 relative">
            <Link
              href="/creator/portfolio"
              className="absolute left-0 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1 text-sm"
            >
              <span className="material-symbols-outlined text-sm">arrow_back</span> Back
            </Link>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary/20 bg-primary/5 text-primary text-[10px] tracking-widest uppercase font-bold mb-3">
              <span className="material-symbols-outlined text-[12px]" style={{ fontVariationSettings: "'FILL' 1" }}>crown</span>
              Membership
            </div>
            <h1 className="font-headline-md text-headline-md text-on-surface">Confirm Subscription</h1>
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
                <span className="text-2xl font-bold text-primary">{formatAmount(amount)}</span>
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
              className="w-full bg-primary text-[#0F1115] font-bold py-3.5 rounded-lg hover:brightness-110 transition-all flex items-center justify-center gap-2"
            >
              Continue to Payment
              <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </button>
          </div>
        )}

        {/* STEP 2: Card Details */}
        {step === 2 && (
          <div className="animate-fade-in">
            <div className="flex justify-between items-center mb-6 pb-4 border-b border-white/10">
              <h2 className="font-headline-sm text-headline-sm text-on-surface text-base font-bold">Payment Details</h2>
              <span className="text-primary font-bold">{formatAmount(amount)}</span>
            </div>

            <form className="space-y-4" onSubmit={handlePaymentSubmit}>
              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-1.5">Name on Card</label>
                <input
                  value={cardName} onChange={(e) => setCardName(e.target.value)}
                  className="input-glass w-full rounded-lg py-3 px-4 text-sm text-on-surface focus:ring-0 border border-white/10 focus:border-primary outline-none bg-surface transition-all"
                  placeholder="Full name" required type="text"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-1.5">Card Number</label>
                <div className="relative">
                  <input
                    value={cardNumber} onChange={(e) => setCardNumber(e.target.value)}
                    className="input-glass w-full rounded-lg py-3 pl-4 pr-10 text-sm text-on-surface focus:ring-0 border border-white/10 focus:border-primary outline-none bg-surface transition-all"
                    placeholder="0000 0000 0000 0000" required type="text" maxLength={19}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 material-symbols-outlined text-on-surface-variant text-[20px]">credit_card</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-1.5">Expiry</label>
                  <input
                    value={cardExpiry} onChange={(e) => setCardExpiry(e.target.value)}
                    className="input-glass w-full rounded-lg py-3 px-4 text-sm text-on-surface focus:ring-0 border border-white/10 focus:border-primary outline-none bg-surface transition-all"
                    placeholder="MM/YY" required type="text"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-1.5">CVV</label>
                  <input
                    value={cardCvc} onChange={(e) => setCardCvc(e.target.value)}
                    className="input-glass w-full rounded-lg py-3 px-4 text-sm text-on-surface focus:ring-0 border border-white/10 focus:border-primary outline-none bg-surface transition-all"
                    placeholder="123" required type="text" maxLength={4}
                  />
                </div>
              </div>

              <div className="flex justify-between items-center pt-4">
                <button type="button" onClick={() => setStep(1)}
                  className="text-on-surface-variant hover:text-on-surface text-sm flex items-center gap-1 transition-colors">
                  <span className="material-symbols-outlined text-sm">arrow_back</span> Back
                </button>
                <button type="submit"
                  className="bg-primary text-[#0F1115] font-bold px-8 py-3 rounded-lg hover:brightness-110 transition-all flex items-center gap-2">
                  <span className="material-symbols-outlined text-sm">lock</span>
                  Pay {formatAmount(amount)}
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
            <h2 className="font-headline-md text-headline-md text-on-surface mb-2">You're subscribed!</h2>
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
                <span className="text-primary font-bold">{formatAmount(amount)}</span>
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
