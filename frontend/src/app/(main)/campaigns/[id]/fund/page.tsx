"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";

type Step = 1 | 2 | 3;

const PLATFORM_FEE_PERCENT = 1;

export default function CampaignFundPage() {
  const params = useParams();
  const id = params?.id as string;

  const [campaign, setCampaign] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [step, setStep] = useState<Step>(1);

  // Step 1
  const [donationInput, setDonationInput] = useState("");
  const donationAmount = parseFloat(donationInput) || 0;
  const platformFee = Math.round(donationAmount * PLATFORM_FEE_PERCENT) / 100;
  const amountToCreator = Math.max(0, donationAmount - platformFee);

  // Step 2
  const [cardName, setCardName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvc, setCardCvc] = useState("");

  useEffect(() => {
    if (!id) return;
    const fetchCampaign = async () => {
      try {
        const { data, error: err } = await supabase
          .from("campaigns")
          .select("*")
          .eq("id", id)
          .maybeSingle();
        if (err) throw err;
        if (!data) {
          setError("Campaign not found.");
        } else {
          setCampaign(data);
        }
      } catch (e: any) {
        setError("Failed to load campaign.");
      } finally {
        setLoading(false);
      }
    };
    fetchCampaign();
  }, [id]);

  const formatINR = (val: number) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(val);

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // In production: call payment gateway API here
    setStep(3);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <span className="material-symbols-outlined text-primary text-4xl animate-spin">progress_activity</span>
      </div>
    );
  }

  if (error || !campaign) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center px-4">
        <span className="material-symbols-outlined text-5xl text-on-surface-variant/30">movie_off</span>
        <p className="text-on-surface-variant">{error || "Campaign not found."}</p>
        <Link href="/campaigns" className="text-primary hover:underline text-sm">← Back to Campaigns</Link>
      </div>
    );
  }

  const progress = campaign.goal_amount
    ? Math.min(Math.round((campaign.raised_amount / campaign.goal_amount) * 100), 100)
    : 0;

  return (
    <div className="min-h-screen bg-background text-on-surface antialiased flex flex-col items-center justify-center py-16 px-4 md:px-8 relative overflow-hidden">
      {/* Bg glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-primary/5 rounded-full blur-[120px] pointer-events-none z-0"></div>

      <div className="glass-panel rounded-xl w-full max-w-lg z-10 p-6 md:p-10 shadow-2xl relative">

        {/* Back link */}
        {step !== 3 && (
          <Link href={`/campaigns/${id}`} className="flex items-center gap-1 text-sm text-on-surface-variant hover:text-primary transition-colors mb-6">
            <span className="material-symbols-outlined text-sm">arrow_back</span> Back to Campaign
          </Link>
        )}

        {/* Campaign mini-card */}
        {step !== 3 && (
          <div className="flex items-start gap-3 mb-6 pb-6 border-b border-white/10">
            {campaign.cover_image_url && (
              <img src={campaign.cover_image_url} alt={campaign.title}
                className="w-14 h-14 rounded-lg object-cover border border-white/10 flex-shrink-0" />
            )}
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary mb-0.5">{campaign.project_type}</p>
              <h2 className="font-semibold text-on-surface text-sm leading-snug line-clamp-2">{campaign.title}</h2>
              <div className="flex items-center gap-2 mt-1.5">
                <div className="flex-1 h-1 bg-white/5 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-secondary to-primary rounded-full" style={{ width: `${progress}%` }}></div>
                </div>
                <span className="text-[10px] text-on-surface-variant whitespace-nowrap">{progress}% of ₹{Number(campaign.goal_amount).toLocaleString("en-IN")}</span>
              </div>
            </div>
          </div>
        )}

        {/* Progress steps */}
        {step !== 3 && (
          <div className="flex items-center justify-center mb-8 max-w-xs mx-auto">
            <div className="flex items-center w-full">
              {["Amount", "Payment"].map((label, i) => (
                <div key={label} className="flex items-center flex-1 last:flex-none">
                  <div className="flex flex-col items-center">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold mb-1 transition-colors ${step === i + 1 ? "bg-primary text-[#0F1115]" : "bg-surface-variant text-on-surface-variant"}`}>
                      {i + 1}
                    </div>
                    <span className={`text-[10px] uppercase tracking-widest font-bold ${step === i + 1 ? "text-primary" : "text-on-surface-variant"}`}>{label}</span>
                  </div>
                  {i === 0 && (
                    <div className="flex-1 h-px bg-white/10 mx-2 mb-4 relative">
                      <div className="absolute top-0 left-0 h-full bg-primary transition-all duration-500" style={{ width: step === 2 ? "100%" : "0%" }}></div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STEP 1: Amount */}
        {step === 1 && (
          <div className="animate-fade-in">
            <h1 className="font-headline-md text-headline-md text-on-surface font-bold mb-1">Back this Campaign</h1>
            <p className="text-sm text-on-surface-variant mb-6">Enter how much you'd like to donate. We charge a 1% platform fee.</p>

            {/* Amount input */}
            <div className="relative mb-4">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-bold text-on-surface-variant">₹</span>
              <input
                type="number" min="1" value={donationInput}
                onChange={(e) => setDonationInput(e.target.value)}
                className="w-full bg-surface border border-white/10 focus:border-primary rounded-xl py-4 pl-9 pr-4 text-2xl font-bold text-on-surface outline-none transition-all"
                placeholder="0"
              />
            </div>

            {/* Fee breakdown */}
            {donationAmount > 0 && (
              <div className="bg-surface-container/50 border border-white/5 rounded-xl p-4 mb-6 space-y-2 text-sm animate-fade-in">
                <div className="flex justify-between text-on-surface-variant">
                  <span>Your donation</span>
                  <span className="font-medium text-on-surface">{formatINR(donationAmount)}</span>
                </div>
                <div className="flex justify-between text-on-surface-variant">
                  <span className="flex items-center gap-1">
                    Platform fee (1%)
                    <span className="text-[10px] bg-white/5 px-1.5 py-0.5 rounded text-on-surface-variant/60">Arishu</span>
                  </span>
                  <span className="text-error/80">− {formatINR(platformFee)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-white/5 font-bold">
                  <span className="text-on-surface">Goes to creator</span>
                  <span className="text-primary">{formatINR(amountToCreator)}</span>
                </div>
              </div>
            )}

            <button
              onClick={() => {
                if (donationAmount < 1) return;
                setStep(2);
              }}
              disabled={donationAmount < 1}
              className="w-full bg-primary text-[#0F1115] font-bold py-3.5 rounded-xl hover:brightness-110 transition-all flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Continue to Payment
              <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </button>
          </div>
        )}

        {/* STEP 2: Card Payment */}
        {step === 2 && (
          <div className="animate-fade-in">
            <div className="flex justify-between items-center mb-5 pb-4 border-b border-white/10">
              <h2 className="text-base font-bold text-on-surface">Payment Details</h2>
              <div className="text-right">
                <p className="text-xs text-on-surface-variant">Donating</p>
                <p className="text-primary font-bold">{formatINR(donationAmount)}</p>
              </div>
            </div>

            <form className="space-y-4" onSubmit={handlePaymentSubmit}>
              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-1.5">Name on Card</label>
                <input
                  type="text" required value={cardName}
                  onChange={(e) => setCardName(e.target.value)}
                  placeholder="Full name"
                  className="w-full bg-surface border border-white/10 focus:border-primary rounded-lg py-3 px-4 text-sm text-on-surface outline-none transition-all"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-1.5">Card Number</label>
                <div className="relative">
                  <input
                    type="text" required value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    placeholder="0000 0000 0000 0000" maxLength={19}
                    className="w-full bg-surface border border-white/10 focus:border-primary rounded-lg py-3 pl-4 pr-10 text-sm text-on-surface outline-none transition-all"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 material-symbols-outlined text-on-surface-variant text-[20px]">credit_card</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-1.5">Expiry</label>
                  <input
                    type="text" required value={cardExpiry}
                    onChange={(e) => setCardExpiry(e.target.value)}
                    placeholder="MM/YY"
                    className="w-full bg-surface border border-white/10 focus:border-primary rounded-lg py-3 px-4 text-sm text-on-surface outline-none transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-1.5">CVV</label>
                  <input
                    type="text" required value={cardCvc}
                    onChange={(e) => setCardCvc(e.target.value)}
                    placeholder="123" maxLength={4}
                    className="w-full bg-surface border border-white/10 focus:border-primary rounded-lg py-3 px-4 text-sm text-on-surface outline-none transition-all"
                  />
                </div>
              </div>

              {/* Summary row */}
              <div className="bg-primary/5 border border-primary/10 rounded-lg px-4 py-3 text-sm flex justify-between items-center">
                <span className="text-on-surface-variant">Confirm & Pay</span>
                <span className="text-primary font-bold">{formatINR(donationAmount)}</span>
              </div>

              <div className="flex justify-between items-center pt-2">
                <button type="button" onClick={() => setStep(1)}
                  className="text-on-surface-variant hover:text-on-surface text-sm flex items-center gap-1 transition-colors">
                  <span className="material-symbols-outlined text-sm">arrow_back</span> Back
                </button>
                <button type="submit"
                  className="bg-primary text-[#0F1115] font-bold px-8 py-3 rounded-lg hover:brightness-110 transition-all flex items-center gap-2">
                  <span className="material-symbols-outlined text-sm">lock</span>
                  Confirm & Pay {formatINR(donationAmount)}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* STEP 3: Success */}
        {step === 3 && (
          <div className="animate-fade-in flex flex-col items-center justify-center text-center py-6">
            <div className="w-20 h-20 rounded-full bg-primary/20 flex items-center justify-center mb-5 relative">
              <div className="absolute inset-0 rounded-full border-2 border-primary animate-ping opacity-20"></div>
              <span className="material-symbols-outlined text-4xl text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
            </div>
            <h2 className="font-headline-md text-headline-md text-on-surface mb-2">Thank you!</h2>
            <p className="text-sm text-on-surface-variant max-w-xs mb-6">
              Your contribution of <strong className="text-on-surface">{formatINR(donationAmount)}</strong> is on its way.{" "}
              <strong className="text-primary">{formatINR(amountToCreator)}</strong> will go directly to the creator.
            </p>
            <div className="bg-surface-container/50 border border-white/5 rounded-xl p-4 w-full max-w-xs mb-6 text-left text-sm space-y-2">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Donated</span>
                <span className="text-on-surface font-medium">{formatINR(donationAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Platform fee (1%)</span>
                <span className="text-on-surface/60">− {formatINR(platformFee)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-white/5 font-bold">
                <span className="text-on-surface-variant">Goes to creator</span>
                <span className="text-primary">{formatINR(amountToCreator)}</span>
              </div>
            </div>
            <Link
              href={`/campaigns/${id}`}
              className="bg-transparent border border-white/10 hover:border-primary hover:text-primary text-on-surface-variant font-medium px-8 py-3 rounded-lg transition-all"
            >
              ← Back to Campaign
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
