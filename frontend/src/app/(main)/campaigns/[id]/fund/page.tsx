"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { ALL_COUNTRIES, getStatesForCountry } from "@/lib/constants";

type Step = 1 | 2 | 3 | 4;

const PLATFORM_FEE_PERCENT = 0.01; // 1%
const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5000";

const STEPS = [
  { label: "CONFIRM" },
  { label: "DONATE" },
  { label: "PAYMENT" },
  { label: "SUCCESS" },
];

export default function CampaignFundPage() {
  const params = useParams();
  const id = params?.id as string;

  const [campaign, setCampaign] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [step, setStep] = useState<Step>(1);
  const [submitting, setSubmitting] = useState(false);
  const [paymentId, setPaymentId] = useState("");

  // Auth session
  const [session, setSession] = useState<any>(null);

  // Step 2 — Amount
  const [donationInput, setDonationInput] = useState("");
  const donationAmount = parseFloat(donationInput) || 0;
  const platformFee = Math.round(donationAmount * PLATFORM_FEE_PERCENT * 100) / 100;
  const amountToCreator = Math.max(0, Math.round((donationAmount - platformFee) * 100) / 100);

  // Step 2 — Donor Info
  const [donorName, setDonorName] = useState("");
  const [donorEmail, setDonorEmail] = useState("");
  const [donorCountry, setDonorCountry] = useState("");
  const [donorState, setDonorState] = useState("");
  const [donorCity, setDonorCity] = useState("");
  const [supporterMessage, setSupporterMessage] = useState("");
  const [anonymous, setAnonymous] = useState(false);

  // Country/State dropdown UI state
  const [countrySearch, setCountrySearch] = useState("");
  const [showCountryDrop, setShowCountryDrop] = useState(false);
  const [stateSearch, setStateSearch] = useState("");
  const [showStateDrop, setShowStateDrop] = useState(false);

  const filteredCountries = ALL_COUNTRIES.filter((c) =>
    c.toLowerCase().includes(countrySearch.toLowerCase())
  );
  const availableStates = getStatesForCountry(donorCountry === "Others" ? "" : donorCountry);
  const filteredStates = availableStates.filter((s) =>
    s.toLowerCase().includes(stateSearch.toLowerCase())
  );

  // Step 3 — Razorpay
  const [razorpayError, setRazorpayError] = useState("");

  // Load campaign + auth session
  useEffect(() => {
    if (!id) return;
    const init = async () => {
      // Campaign
      const { data, error: err } = await supabase
        .from("campaigns")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (err || !data) {
        setError("Campaign not found.");
      } else {
        setCampaign(data);
      }

      // Session — pre-fill donor info
      const { data: { session: s } } = await supabase.auth.getSession();
      if (s) {
        setSession(s);
        // Pre-fill from profile
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name, email")
          .eq("id", s.user.id)
          .maybeSingle();
        if (profile) {
          setDonorName(profile.full_name || "");
          setDonorEmail(profile.email || "");
        }
      }

      setLoading(false);
    };
    init();
  }, [id]);

  const formatINR = (val: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(val);

  // ── Open Razorpay Checkout ───────────────────────────────────────────────
  // 1. Backend creates a Razorpay order → 2. Razorpay modal opens → 
  // 3. On payment success → backend verifies signature → 4. advance to step 4
  const openRazorpayCheckout = async () => {
    setSubmitting(true);
    setRazorpayError("");

    if (!donationAmount || isNaN(donationAmount) || donationAmount < 1) {
      setRazorpayError("Minimum donation amount is ₹1. Please enter a valid amount.");
      setSubmitting(false);
      return;
    }

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };

      if (session?.access_token) headers["Authorization"] = `Bearer ${session.access_token}`;

      // ── Step 1: Create Razorpay order on backend ──
      const orderRes = await fetch(`${BACKEND_URL}/api/payments/razorpay/create-order`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          campaignId: id,
          amount: donationAmount,
          donorName,
          donorEmail,
          donorCountry,
          donorState,
          donorCity,
          anonymous,
          supporterMessage,
        }),
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok || !orderData.success) {
        throw new Error(orderData.error || "Failed to create payment order.");
      }

      // ── Step 2: Open Razorpay Checkout modal ──
      const rzpKeyId = orderData.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;

      const options = {
        key:         rzpKeyId,
        amount:      orderData.amount,      // paise
        currency:    orderData.currency,
        name:        "Arishu",
        description: `Backing: ${campaign?.title}`,
        order_id:    orderData.orderId,
        receipt:     orderData.receipt,
        prefill: {
          name:  anonymous ? "" : donorName,
          email: donorEmail || "",
        },
        theme: { color: "#f2ca50" },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            setRazorpayError("Payment cancelled. You can try again.");
          },
        },
        handler: async (response: any) => {
          // ── Step 3: Verify signature on backend ──
          try {
            const verifyRes = await fetch(`${BACKEND_URL}/api/payments/razorpay/verify`, {
              method: "POST",
              headers,
              body: JSON.stringify({
                razorpay_order_id:   response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature:  response.razorpay_signature,
              }),
            });

            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData.success) {
              throw new Error(verifyData.error || "Payment verification failed.");
            }

            // ── Step 4: Signature verified — advance to success ──
            setPaymentId(response.razorpay_payment_id);
            setStep(4);
          } catch (verifyErr: any) {
            setRazorpayError(verifyErr.message || "Payment could not be verified.");
          } finally {
            setSubmitting(false);
          }
        },
      };

      // Load Razorpay checkout.js dynamically
      if (typeof (window as any).Razorpay === "undefined") {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://checkout.razorpay.com/v1/checkout.js";
          script.onload  = () => resolve();
          script.onerror = () => reject(new Error("Failed to load Razorpay checkout script."));
          document.head.appendChild(script);
        });
      }

      const rzp = new (window as any).Razorpay(options);
      rzp.open();

    } catch (err: any) {
      console.error("Razorpay error:", err.message);
      setRazorpayError(err.message || "Payment failed. Please try again.");
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <span className="material-symbols-outlined text-primary text-4xl animate-spin">
          progress_activity
        </span>
      </div>
    );
  }

  if (error || !campaign) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center px-4">
        <span className="material-symbols-outlined text-5xl text-on-surface-variant/30">
          movie_off
        </span>
        <p className="text-on-surface-variant">{error || "Campaign not found."}</p>
        <Link href="/campaigns" className="text-primary hover:underline text-sm">
          ← Back to Campaigns
        </Link>
      </div>
    );
  }

  const progress = campaign.goal_amount
    ? Math.min(Math.round((campaign.raised_amount / campaign.goal_amount) * 100), 100)
    : 0;

  return (
    <div className="min-h-screen bg-background text-on-surface antialiased flex flex-col items-center justify-center py-16 px-4 md:px-8 relative overflow-hidden">
      {/* Bg glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-primary/5 rounded-full blur-[120px] pointer-events-none z-0" />

      <div className="glass-panel rounded-xl w-full max-w-lg z-10 p-6 md:p-10 shadow-2xl relative">

        {/* ── Top badge (hidden on success) ── */}
        {step !== 4 && (
          <div className="flex justify-center mb-6">
            <span className="flex items-center gap-2 bg-primary/10 border border-primary/30 text-primary font-bold text-xs px-4 py-1.5 rounded-full uppercase tracking-widest">
              🎬 Campaign
            </span>
          </div>
        )}

        {/* ── Back link (hidden on success) ── */}
        {step !== 4 && (
          <button
            type="button"
            onClick={() => {
              if (step === 1) window.location.href = `/campaigns/${id}`;
              else setStep((prev) => (prev - 1) as Step);
            }}
            className="flex items-center gap-1 text-sm text-on-surface-variant hover:text-primary transition-colors mb-6"
          >
            <span className="material-symbols-outlined text-sm">arrow_back</span>
            {step === 1 ? "Back to Campaign" : "Back"}
          </button>
        )}

        {/* ── Step indicator (hidden on success) ── */}
        {step !== 4 && (
          <div className="flex items-center justify-center mb-8">
            <div className="flex items-center w-full max-w-sm">
              {STEPS.map((s, i) => {
                const stepNum = (i + 1) as Step;
                const isActive = step === stepNum;
                const isDone = step > stepNum;
                return (
                  <div key={s.label} className="flex items-center flex-1 last:flex-none">
                    <div className="flex flex-col items-center">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold mb-1 transition-all duration-300 ${
                          isActive
                            ? "bg-primary text-[#0F1115] shadow-[0_0_12px_rgba(242,202,80,0.4)]"
                            : isDone
                            ? "bg-primary/30 text-primary border border-primary/50"
                            : "bg-surface-variant text-on-surface-variant/50"
                        }`}
                      >
                        {isDone ? (
                          <span className="material-symbols-outlined text-[14px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                            check
                          </span>
                        ) : (
                          stepNum
                        )}
                      </div>
                      <span
                        className={`text-[9px] uppercase tracking-widest font-bold ${
                          isActive ? "text-primary" : isDone ? "text-primary/60" : "text-on-surface-variant/40"
                        }`}
                      >
                        {s.label}
                      </span>
                    </div>
                    {i < STEPS.length - 1 && (
                      <div className="flex-1 h-px mx-2 mb-4 bg-white/10 relative overflow-hidden">
                        <div
                          className="absolute top-0 left-0 h-full bg-primary transition-all duration-500"
                          style={{ width: step > stepNum ? "100%" : "0%" }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════
            STEP 1 — CONFIRM (Pledge Confirmation)
        ══════════════════════════════════════════ */}
        {step === 1 && (
          <div className="animate-fade-in">
            <h1 className="font-headline-md text-headline-md text-on-surface font-bold mb-1 text-center">
              Back this {campaign.project_type || "Film"}
            </h1>
            <p className="text-sm text-on-surface-variant text-center mb-6">
              Review the campaign before you donate
            </p>

            {/* Campaign card */}
            <div className="border border-white/10 bg-surface/60 rounded-xl p-4 mb-6">
              <div className="flex items-start gap-4">
                {campaign.cover_image_url ? (
                  <img
                    src={campaign.cover_image_url}
                    alt={campaign.title}
                    className="w-20 h-20 rounded-lg object-cover border border-white/10 flex-shrink-0"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-lg bg-surface-variant flex items-center justify-center flex-shrink-0 border border-white/10">
                    <span className="material-symbols-outlined text-3xl text-on-surface-variant/30">movie</span>
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-primary">
                    {campaign.project_type}
                  </span>
                  <h2 className="font-bold text-on-surface text-sm leading-snug mt-0.5 mb-2">
                    {campaign.title}
                  </h2>
                  {/* Progress */}
                  <div className="space-y-1">
                    <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-secondary to-primary rounded-full transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] text-on-surface-variant">
                      <span className="font-bold text-primary">{progress}% funded</span>
                      <span>Goal: {formatINR(Number(campaign.goal_amount))}</span>
                    </div>
                  </div>
                </div>
              </div>

              {campaign.description && (
                <p className="text-xs text-on-surface-variant mt-3 pt-3 border-t border-white/5 line-clamp-2">
                  {campaign.description}
                </p>
              )}
            </div>

            {/* Trust bullets */}
            <div className="space-y-2 mb-6">
              {[
                "1% platform fee — the rest goes directly to the creator",
                "Secure donation — no hidden charges",
                "Supports independent Indian cinema & creative projects",
              ].map((item) => (
                <div key={item} className="flex items-start gap-2 text-sm text-on-surface-variant">
                  <span
                    className="material-symbols-outlined text-[16px] text-primary flex-shrink-0 mt-0.5"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    check_circle
                  </span>
                  <span>{item}</span>
                </div>
              ))}
            </div>

            <button
              onClick={() => setStep(2)}
              className="w-full bg-primary text-[#0F1115] font-bold py-4 rounded-xl hover:brightness-110 transition-all flex items-center justify-center gap-2 text-base"
            >
              Continue to Donate
              <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </button>
          </div>
        )}

        {/* ══════════════════════════════════════════
            STEP 2 — DONATE (Amount + Donor Info)
        ══════════════════════════════════════════ */}
        {step === 2 && (
          <div className="animate-fade-in">
            <h1 className="font-headline-md text-headline-md text-on-surface font-bold mb-1">
              Your Donation
            </h1>
            <p className="text-sm text-on-surface-variant mb-6">
              Enter how much you'd like to donate. We charge a 1% platform fee.
            </p>

            {/* Amount input */}
            <div className="relative mb-4">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-bold text-on-surface-variant">₹</span>
              <input
                type="number"
                min="1"
                value={donationInput}
                onChange={(e) => setDonationInput(e.target.value)}
                className="w-full bg-surface border border-white/10 focus:border-primary rounded-xl py-4 pl-9 pr-4 text-2xl font-bold text-on-surface outline-none transition-all"
                placeholder="0"
              />
            </div>

            {/* Fee breakdown */}
            {donationAmount > 0 && (
              <div className="bg-surface-container/50 border border-white/5 rounded-xl p-4 mb-5 space-y-2 text-sm animate-fade-in">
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

            {/* Donor Info */}
            <div className="space-y-3 border-t border-white/5 pt-5">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-1">
                Your Details
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] uppercase tracking-widest text-on-surface-variant mb-1">Name *</label>
                  <input
                    type="text"
                    value={donorName}
                    onChange={(e) => setDonorName(e.target.value)}
                    placeholder="Your name"
                    disabled={anonymous}
                    className="w-full bg-surface border border-white/10 focus:border-primary rounded-lg py-2.5 px-3 text-sm text-on-surface outline-none transition-all disabled:opacity-40"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-widest text-on-surface-variant mb-1">Email</label>
                  <input
                    type="email"
                    value={donorEmail}
                    onChange={(e) => setDonorEmail(e.target.value)}
                    placeholder="email@example.com"
                    className="w-full bg-surface border border-white/10 focus:border-primary rounded-lg py-2.5 px-3 text-sm text-on-surface outline-none transition-all"
                  />
                </div>
              </div>

              {/* Country */}
              <div>
                <label className="block text-[10px] uppercase tracking-widest text-on-surface-variant mb-1">Country</label>
                <div className="relative">
                  <input
                    type="text"
                    value={countrySearch !== "" ? countrySearch : donorCountry}
                    onChange={(e) => { setCountrySearch(e.target.value); setShowCountryDrop(true); }}
                    onFocus={() => { setCountrySearch(donorCountry); setShowCountryDrop(true); }}
                    onBlur={() => setTimeout(() => setShowCountryDrop(false), 150)}
                    placeholder="Search country..."
                    className="w-full bg-surface border border-white/10 focus:border-primary rounded-lg py-2.5 px-3 text-sm text-on-surface outline-none transition-all"
                  />
                  {showCountryDrop && filteredCountries.length > 0 && (
                    <div className="absolute z-30 top-full left-0 right-0 mt-1 bg-surface-container border border-white/10 rounded-lg shadow-2xl max-h-40 overflow-y-auto">
                      {filteredCountries.slice(0, 60).map((c) => (
                        <button key={c} type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setDonorCountry(c);
                            setDonorState("");
                            setCountrySearch("");
                            setShowCountryDrop(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-xs transition-colors ${
                            c === "Others" ? "text-primary font-bold border-t border-white/10" : "text-on-surface-variant hover:bg-primary/10 hover:text-primary"
                          }`}
                        >
                          {c === "Others" ? "✦ Others (specify)" : c}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* State (cascades from country) */}
              {donorCountry && (
                <div>
                  <label className="block text-[10px] uppercase tracking-widest text-on-surface-variant mb-1">
                    State / Province
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={stateSearch !== "" ? stateSearch : donorState}
                      onChange={(e) => { setStateSearch(e.target.value); setShowStateDrop(true); }}
                      onFocus={() => { setStateSearch(donorState); setShowStateDrop(true); }}
                      onBlur={() => setTimeout(() => setShowStateDrop(false), 150)}
                      placeholder="Search state..."
                      className="w-full bg-surface border border-white/10 focus:border-primary rounded-lg py-2.5 px-3 text-sm text-on-surface outline-none transition-all"
                    />
                    {showStateDrop && filteredStates.length > 0 && (
                      <div className="absolute z-30 top-full left-0 right-0 mt-1 bg-surface-container border border-white/10 rounded-lg shadow-2xl max-h-40 overflow-y-auto">
                        {filteredStates.map((s) => (
                          <button key={s} type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setDonorState(s);
                              setStateSearch("");
                              setShowStateDrop(false);
                            }}
                            className={`w-full text-left px-3 py-2 text-xs transition-colors ${
                              s === "Others" ? "text-primary font-bold border-t border-white/10" : "text-on-surface-variant hover:bg-primary/10 hover:text-primary"
                            }`}
                          >
                            {s === "Others" ? "✦ Others (specify)" : s}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* City */}
              <div>
                <label className="block text-[10px] uppercase tracking-widest text-on-surface-variant mb-1">City (optional)</label>
                <input
                  type="text"
                  value={donorCity}
                  onChange={(e) => setDonorCity(e.target.value)}
                  placeholder="Your city"
                  className="w-full bg-surface border border-white/10 focus:border-primary rounded-lg py-2.5 px-3 text-sm text-on-surface outline-none transition-all"
                />
              </div>

              {/* Message */}
              <div>
                <label className="block text-[10px] uppercase tracking-widest text-on-surface-variant mb-1">
                  Message to creator <span className="text-on-surface-variant/40 normal-case">(optional)</span>
                </label>
                <textarea
                  value={supporterMessage}
                  onChange={(e) => setSupporterMessage(e.target.value.slice(0, 200))}
                  placeholder="Share your support message..."
                  rows={2}
                  className="w-full bg-surface border border-white/10 focus:border-primary rounded-lg py-2.5 px-3 text-sm text-on-surface outline-none transition-all resize-none"
                />
                <p className="text-[10px] text-on-surface-variant/40 text-right">{supporterMessage.length}/200</p>
              </div>

              {/* Anonymous toggle */}
              <label className="flex items-center gap-3 cursor-pointer select-none group">
                <div
                  onClick={() => setAnonymous(!anonymous)}
                  className={`w-10 h-6 rounded-full relative transition-all duration-200 cursor-pointer ${anonymous ? "bg-primary" : "bg-surface-variant"}`}
                >
                  <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all duration-200 ${anonymous ? "left-5" : "left-1"}`} />
                </div>
                <span className="text-sm text-on-surface-variant group-hover:text-on-surface transition-colors">
                  Donate anonymously <span className="text-on-surface-variant/50 text-xs">(your name won't appear publicly)</span>
                </span>
              </label>
            </div>

            <button
              onClick={openRazorpayCheckout}
              disabled={donationAmount < 1 || (!anonymous && !donorName.trim()) || submitting}
              className="w-full mt-6 bg-primary text-[#0F1115] font-bold py-3.5 rounded-xl hover:brightness-110 transition-all flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
              ) : (
                <span className="material-symbols-outlined text-sm">lock</span>
              )}
              Pay {donationAmount >= 1 ? formatINR(donationAmount) : ""} with Razorpay
            </button>

            {razorpayError && (
              <p className="mt-3 text-center text-sm text-error bg-error/10 border border-error/20 rounded-lg py-2 px-3">
                {razorpayError}
              </p>
            )}
          </div>
        )}

        {/* ══════════════════════════════════════════
            STEP 3 — PAYMENT (Razorpay Checkout)
        ══════════════════════════════════════════ */}
        {step === 3 && (
          <div className="animate-fade-in">
            <div className="flex justify-between items-center mb-5 pb-4 border-b border-white/10">
              <h2 className="text-base font-bold text-on-surface">Ready to Pay</h2>
              <div className="text-right">
                <p className="text-xs text-on-surface-variant">Donating</p>
                <p className="text-primary font-bold">{formatINR(donationAmount)}</p>
              </div>
            </div>

            {/* Summary */}
            <div className="bg-primary/5 border border-primary/10 rounded-xl px-4 py-4 mb-5 space-y-2 text-sm">
              <div className="flex justify-between text-on-surface-variant">
                <span>Backing</span>
                <span className="font-medium text-on-surface truncate max-w-[200px]">{campaign.title}</span>
              </div>
              <div className="flex justify-between text-on-surface-variant">
                <span>Donor</span>
                <span className="font-medium text-on-surface">{anonymous ? "Anonymous" : donorName}</span>
              </div>
              <div className="flex justify-between text-on-surface-variant">
                <span>Platform fee (1%)</span>
                <span className="text-error/70">− {formatINR(platformFee)}</span>
              </div>
              <div className="flex justify-between font-bold border-t border-white/5 pt-2 mt-1">
                <span>Goes to creator</span>
                <span className="text-primary">{formatINR(amountToCreator)}</span>
              </div>
              <div className="flex justify-between font-bold">
                <span>You pay</span>
                <span className="text-on-surface">{formatINR(donationAmount)}</span>
              </div>
            </div>

            {/* Payment methods badge */}
            <div className="flex items-center gap-2 mb-5">
              <span className="text-[10px] uppercase tracking-widest text-on-surface-variant/60">Accepted</span>
              <div className="flex flex-wrap gap-1.5">
                {["UPI", "Cards", "Net Banking", "Wallets"].map((m) => (
                  <span key={m} className="text-[10px] font-bold bg-surface-container border border-white/10 px-2 py-0.5 rounded text-on-surface-variant">
                    {m}
                  </span>
                ))}
              </div>
            </div>

            {razorpayError && (
              <p className="mb-4 text-sm text-error bg-error/10 border border-error/20 rounded-lg py-2 px-3 text-center">
                {razorpayError}
              </p>
            )}

            <div className="flex justify-between items-center pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="text-on-surface-variant hover:text-on-surface text-sm flex items-center gap-1 transition-colors"
              >
                <span className="material-symbols-outlined text-sm">arrow_back</span> Back
              </button>
              <button
                type="button"
                onClick={openRazorpayCheckout}
                disabled={submitting}
                className="bg-primary text-[#0F1115] font-bold px-8 py-3 rounded-lg hover:brightness-110 transition-all flex items-center gap-2 disabled:opacity-60"
              >
                {submitting ? (
                  <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                ) : (
                  <span className="material-symbols-outlined text-sm">lock</span>
                )}
                Pay {formatINR(donationAmount)}
              </button>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════
            STEP 4 — SUCCESS
        ══════════════════════════════════════════ */}
        {step === 4 && (
          <div className="animate-fade-in flex flex-col items-center justify-center text-center py-6">
            <div className="w-20 h-20 rounded-full bg-primary/20 flex items-center justify-center mb-5 relative">
              <div className="absolute inset-0 rounded-full border-2 border-primary animate-ping opacity-20" />
              <span
                className="material-symbols-outlined text-4xl text-primary"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                check_circle
              </span>
            </div>

            <h2 className="font-headline-md text-headline-md text-on-surface mb-2">Thank you!</h2>
            <p className="text-sm text-on-surface-variant max-w-xs mb-2">
              Your contribution of{" "}
              <strong className="text-on-surface">{formatINR(donationAmount)}</strong> is on its way.{" "}
              <strong className="text-primary">{formatINR(amountToCreator)}</strong> will go directly to the creator.
            </p>
            {paymentId && (
              <p className="text-[10px] text-on-surface-variant/50 mb-5">
                Ref: <code className="text-primary/60">{paymentId}</code>
              </p>
            )}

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
              {donorCountry && (
                <div className="flex justify-between pt-2 border-t border-white/5">
                  <span className="text-on-surface-variant">From</span>
                  <span className="text-on-surface text-xs">{[donorState, donorCountry].filter(Boolean).join(", ")}</span>
                </div>
              )}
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
