"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

type Step = 1 | 2 | 3;

interface Tier {
  id: string;
  name: string;
  amount: number;
  description: string;
}

export default function CheckoutPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [user, setUser] = useState<any>(null);

  const [returnUrl, setReturnUrl] = useState("/campaigns/1");

  useEffect(() => {
    // Get current session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });

    // Read tier from query parameters
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const tierParam = params.get("tier");
      if (tierParam === "premium_monthly") {
        setAmount(50);
        setTierName("Premium Monthly");
      } else if (tierParam === "premium_yearly") {
        setAmount(600);
        setTierName("Premium Yearly");
      }

      const returnParam = params.get("returnTo");
      if (returnParam) {
        setReturnUrl(returnParam);
      }
    }

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleContinueToPayment = () => {
    if (!user) {
      router.push("/login?redirectTo=/checkout");
    } else {
      setStep(2);
    }
  };

  const [amount, setAmount] = useState<number>(0);
  const [tierName, setTierName] = useState<string>("Custom Pledge");
  const [cardName, setCardName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvc, setCardCvc] = useState("");

  const tiers: Tier[] = [
    {
      id: "digital",
      name: "Digital Backer",
      amount: 50,
      description: "Exclusive digital copy of the film upon release, plus your name in the digital credits.",
    },
    {
      id: "premiere",
      name: "Premiere Access",
      amount: 150,
      description: "Digital Backer rewards, plus two tickets to a regional premiere screening.",
    },
    {
      id: "producer",
      name: "Associate Producer",
      amount: 500,
      description: "All previous rewards, IMDb credit, and a signed physical poster by the director.",
    },
  ];

  const handleTierSelect = (selectedTier: Tier) => {
    setAmount(selectedTier.amount);
    setTierName(selectedTier.name);
  };

  const handleCustomAmountChange = (val: string) => {
    const parsed = parseFloat(val);
    setAmount(isNaN(parsed) ? 0 : parsed);
    setTierName("Custom Pledge");
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user && (tierName === "Premium Monthly" || tierName === "Premium Yearly")) {
      try {
        // 1. Mark user as subscribed in DB
        const { error } = await supabase
          .from("profiles")
          .update({ is_subscribed: true })
          .eq("id", user.id);
        if (error) throw error;

        // 2. Pre-initialize storage folders so first upload has no delay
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
          // Fire-and-forget — don't block the checkout confirmation
        }
      } catch (err) {
        console.error("Error updating subscription status:", err);
      }
    }
    setStep(3);
  };


  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(val);
  };

  return (
    <div className="min-h-screen bg-background text-on-surface antialiased flex flex-col items-center justify-center py-margin-desktop px-margin-mobile md:px-margin-desktop w-full max-w-container-max mx-auto relative overflow-hidden">
      {/* Subtle Background Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 rounded-full blur-[120px] pointer-events-none z-0"></div>

      {/* Checkout Container */}
      <div className="glass-panel rounded-xl w-full max-w-4xl z-10 p-6 md:p-10 shadow-2xl relative">
        
        {/* Header Section (Hidden on success screen) */}
        {step !== 3 && (
          <div className="text-center mb-10 relative">
            <Link
              href="/campaigns/1"
              className="absolute left-0 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1 font-button-text text-sm"
            >
              <span className="material-symbols-outlined text-sm">arrow_back</span> Back
            </Link>
            <h1 className="font-headline-md text-headline-md text-primary mb-2">Back this Venture</h1>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Your contribution fuels independent cinema. Select a tier or enter a custom amount.
            </p>
          </div>
        )}

        {/* Progress Indicators (Hidden on success screen) */}
        {step !== 3 && (
          <div className="flex items-center justify-center mb-10 max-w-md mx-auto">
            <div className="flex items-center w-full">
              <div className="flex flex-col items-center flex-1">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center font-button-text text-button-text mb-2 transition-colors duration-300 ${
                    step === 1 ? "bg-primary text-background" : "bg-surface-variant text-on-surface-variant"
                  }`}
                >
                  1
                </div>
                <span className={`font-label-caps text-label-caps transition-colors duration-300 ${step === 1 ? "text-primary" : "text-on-surface-variant"}`}>
                  Amount
                </span>
              </div>
              <div className="flex-1 h-px bg-white/10 mx-2 relative">
                <div
                  className="absolute top-0 left-0 h-full bg-primary transition-all duration-500"
                  style={{ width: step === 2 ? "100%" : "0%" }}
                ></div>
              </div>
              <div className="flex flex-col items-center flex-1">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center font-button-text text-button-text mb-2 transition-colors duration-300 ${
                    step === 2 ? "bg-primary text-background" : "bg-surface-variant text-on-surface-variant"
                  }`}
                >
                  2
                </div>
                <span className={`font-label-caps text-label-caps transition-colors duration-300 ${step === 2 ? "text-primary" : "text-on-surface-variant"}`}>
                  Payment
                </span>
              </div>
            </div>
          </div>
        )}

        {/* STEP 1: Amount & Tier Selection */}
        {step === 1 && (
          <div className="animate-fade-in w-full">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Left Col: Custom Amount */}
              <div>
                <h2 className="font-headline-sm text-headline-sm text-on-surface mb-6">Pledge Amount</h2>
                <div className="relative mb-8">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 font-headline-sm text-headline-sm text-on-surface-variant">$</span>
                  <input
                    value={amount === 0 ? "" : amount}
                    onChange={(e) => handleCustomAmountChange(e.target.value)}
                    className="input-glass w-full h-16 pl-10 pr-4 rounded-lg font-headline-sm text-headline-sm text-on-surface placeholder-on-surface-variant/50 focus:ring-0"
                    placeholder="Enter amount"
                    type="number"
                  />
                </div>
                <div className="glass-panel rounded-lg p-6 mb-6">
                  <h3 className="font-button-text text-button-text text-primary mb-2 flex items-center gap-2">
                    <span className="material-symbols-outlined">info</span>
                    Venture Guarantee
                  </h3>
                  <p className="font-body-md text-body-md text-on-surface-variant text-sm">
                    Your card will only be charged if the project reaches its minimum funding goal by the deadline.
                  </p>
                </div>
              </div>

              {/* Right Col: Reward Tiers */}
              <div>
                <h2 className="font-headline-sm text-headline-sm text-on-surface mb-6">Select a Tier</h2>
                <div className="flex flex-col gap-4">
                  {tiers.map((t) => {
                    const isSelected = tierName === t.name && amount === t.amount;
                    return (
                      <div
                        key={t.id}
                        onClick={() => handleTierSelect(t)}
                        className={`tier-card glass-panel rounded-lg p-4 flex items-start gap-4 border transition-all ${
                          isSelected ? "border-primary bg-primary/10 shadow-[0_0_20px_rgba(242,202,80,0.15)]" : "border-white/10"
                        }`}
                      >
                        <div
                          className={`w-6 h-6 rounded-full border flex-shrink-0 flex items-center justify-center mt-1 ${
                            isSelected ? "border-primary" : "border-white/20"
                          }`}
                        >
                          <div className={`w-3 h-3 rounded-full bg-primary transition-opacity ${isSelected ? "opacity-100" : "opacity-0"}`}></div>
                        </div>
                        <div>
                          <div className="flex justify-between items-center mb-1">
                            <span className="font-button-text text-button-text text-on-surface">{t.name}</span>
                            <span className="font-button-text text-button-text text-primary">${t.amount}+</span>
                          </div>
                          <p className="font-body-md text-body-md text-on-surface-variant text-sm line-clamp-2">
                            {t.description}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="mt-10 flex justify-end">
              <button
                onClick={handleContinueToPayment}
                className="bg-primary text-on-primary font-button-text text-button-text px-8 py-3 rounded hover:bg-primary-container transition-colors duration-200 flex items-center gap-2"
              >
                Continue to Payment
                <span className="material-symbols-outlined text-sm">arrow_forward</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: Payment Details */}
        {step === 2 && (
          <div className="animate-fade-in w-full">
            <div className="max-w-2xl mx-auto">
              <div className="flex justify-between items-center mb-8 pb-4 border-b border-white/10">
                <h2 className="font-headline-sm text-headline-sm text-on-surface">Payment Method</h2>
                <div className="text-right">
                  <span className="font-label-caps text-label-caps text-on-surface-variant block mb-1">Total Pledge</span>
                  <span className="font-headline-sm text-headline-sm text-primary">{formatCurrency(amount)}</span>
                </div>
              </div>

              {/* Wallet Options */}
              <div className="grid grid-cols-2 gap-4 mb-8">
                <button className="glass-panel border border-white/10 rounded-lg py-3 flex items-center justify-center gap-2 hover:bg-white/5 transition-colors">
                  <span className="material-symbols-outlined text-on-surface">account_balance_wallet</span>
                  <span className="font-button-text text-button-text text-on-surface">Pay</span>
                </button>
                <button className="glass-panel border border-white/10 rounded-lg py-3 flex items-center justify-center gap-2 hover:bg-white/5 transition-colors">
                  <span className="material-symbols-outlined text-on-surface">credit_card</span>
                  <span className="font-button-text text-button-text text-on-surface">Card</span>
                </button>
              </div>

              <div className="relative flex items-center py-4 mb-8">
                <div className="flex-grow border-t border-white/10"></div>
                <span className="flex-shrink-0 mx-4 text-on-surface-variant font-label-caps text-label-caps">OR PAY WITH CARD</span>
                <div className="flex-grow border-t border-white/10"></div>
              </div>

              {/* Card Form */}
              <form className="space-y-6" onSubmit={handlePaymentSubmit}>
                <div>
                  <label className="block font-label-caps text-label-caps text-on-surface-variant mb-2">Cardholder Name</label>
                  <input
                    value={cardName}
                    onChange={(e) => setCardName(e.target.value)}
                    className="input-glass w-full rounded py-3 px-4 font-body-md text-body-md text-on-surface focus:ring-0"
                    placeholder="Name on card"
                    required
                    type="text"
                  />
                </div>
                <div>
                  <label className="block font-label-caps text-label-caps text-on-surface-variant mb-2">Card Number</label>
                  <div className="relative">
                    <input
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      className="input-glass w-full rounded py-3 pl-4 pr-10 font-body-md text-body-md text-on-surface focus:ring-0"
                      placeholder="0000 0000 0000 0000"
                      required
                      type="text"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 material-symbols-outlined text-on-surface-variant">
                      credit_card
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label className="block font-label-caps text-label-caps text-on-surface-variant mb-2">Expiry Date</label>
                    <input
                      value={cardExpiry}
                      onChange={(e) => setCardExpiry(e.target.value)}
                      className="input-glass w-full rounded py-3 px-4 font-body-md text-body-md text-on-surface focus:ring-0"
                      placeholder="MM/YY"
                      required
                      type="text"
                    />
                  </div>
                  <div>
                    <label className="block font-label-caps text-label-caps text-on-surface-variant mb-2">CVC</label>
                    <input
                      value={cardCvc}
                      onChange={(e) => setCardCvc(e.target.value)}
                      className="input-glass w-full rounded py-3 px-4 font-body-md text-body-md text-on-surface focus:ring-0"
                      placeholder="123"
                      required
                      type="text"
                    />
                  </div>
                </div>
                <div className="flex justify-between items-center mt-10">
                  <button
                    onClick={() => setStep(1)}
                    className="text-on-surface-variant hover:text-on-surface font-button-text text-button-text flex items-center gap-2 transition-colors"
                    type="button"
                  >
                    <span className="material-symbols-outlined text-sm">arrow_back</span>
                    Back
                  </button>
                  <button
                    className="bg-primary text-on-primary font-button-text text-button-text px-8 py-3 rounded hover:bg-primary-container transition-colors duration-200 flex items-center gap-2"
                    type="submit"
                  >
                    <span className="material-symbols-outlined text-sm">lock</span>
                    Complete Pledge
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* STEP 3: Success Screen */}
        {step === 3 && (
          <div className="animate-fade-in w-full h-full flex flex-col items-center justify-center text-center py-10">
            <div className="w-24 h-24 rounded-full bg-primary/20 flex items-center justify-center mb-6 relative animate-none">
              <div className="absolute inset-0 rounded-full border-2 border-primary animate-ping opacity-20"></div>
              <span className="material-symbols-outlined text-5xl text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>
                check_circle
              </span>
            </div>
            <h2 className="font-headline-md text-headline-md text-on-surface mb-4">Pledge Secured.</h2>
            <p className="font-body-lg text-body-lg text-on-surface-variant max-w-md mx-auto mb-8">
              Thank you for your contribution. You are now officially part of the production journey.
            </p>
            <div className="glass-panel border border-white/10 rounded-lg p-6 max-w-sm w-full mb-8 text-left">
              <div className="flex justify-between items-center mb-3">
                <span className="font-body-md text-body-md text-on-surface-variant">Amount Pledged</span>
                <span className="font-button-text text-button-text text-on-surface">{formatCurrency(amount)}</span>
              </div>
              <div className="flex justify-between items-center mb-3">
                <span className="font-body-md text-body-md text-on-surface-variant">Selected Tier</span>
                <span className="font-button-text text-button-text text-on-surface">{tierName}</span>
              </div>
              <div className="flex justify-between items-center pt-3 border-t border-white/5">
                <span className="font-body-md text-body-md text-on-surface-variant">Transaction ID</span>
                <span className="font-label-caps text-label-caps text-on-surface-variant">CV-8924A1</span>
              </div>
            </div>
            <Link
              href={returnUrl}
              className="border border-white/20 text-on-surface font-button-text text-button-text px-8 py-3 rounded hover:bg-white/5 transition-colors duration-200"
            >
              Return to Project
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
