"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, useEffect } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import { BACKEND_URL, apiFetch, readJson } from "@/lib/api";
import { FieldLabel, FieldError, RequiredLegend, fieldStateProps, invalidRing } from "@/components/FormField";
import InfoTooltip from "@/components/InfoTooltip";
import {
  validateFields,
  summariseErrors,
  required,
  email as emailRule,
  maxLength,
  numberBetween,
  moneyPrecision,
  type FieldErrors,
} from "@/lib/validation";
import { ALL_COUNTRIES, getStatesForCountry } from "@/lib/constants";
import { errorMessage } from "@/lib/types";
import type { Campaign } from "@/lib/types";
import { getProgress } from "@/lib/campaign";
import { useCurrency } from "@/context/CurrencyContext";
import {
  CURRENCIES,
  CurrencyCode,
  formatInCurrency,
  formatMoney,
  MIN_CONTRIBUTION,
  MAX_CONTRIBUTION,
  convertCurrency,
  formatCampaignGoal,
  BASE_ACCOUNTING_CURRENCY,
} from "@/lib/money";

type Step = 1 | 2 | 3 | 4;


const STEPS = [
  { label: "CONFIRM" },
  { label: "DONATE" },
  { label: "PAYMENT" },
  { label: "SUCCESS" },
];

const PRESETS = [10, 25, 50, 100, 250, 500];

export default function CampaignFundPage() {
  const params = useParams();
  const id = params?.id as string;
  const { format } = useCurrency();

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [step, setStep] = useState<Step>(1);
  const [submitting, setSubmitting] = useState(false);
  const [paymentId, setPaymentId] = useState("");

  // Auth session
  const [session, setSession] = useState<Session | null>(null);

  // Step 2 — Amount (USD)
  const [donationInput, setDonationInput] = useState("");
  const donationAmount = parseFloat(donationInput) || 0;

  // Step 2 — Donor Info
  const [donorName, setDonorName] = useState("");
  const [donorEmail, setDonorEmail] = useState("");
  const [donorCountry, setDonorCountry] = useState("");
  const [donorState, setDonorState] = useState("");
  const [donorCity, setDonorCity] = useState("");
  const [supporterMessage, setSupporterMessage] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  // Country/State dropdown UI state
  const [countrySearch, setCountrySearch] = useState<string | null>(null);
  const [showCountryDrop, setShowCountryDrop] = useState(false);
  const [stateSearch, setStateSearch] = useState<string | null>(null);
  const [showStateDrop, setShowStateDrop] = useState(false);

  const filteredCountries = ALL_COUNTRIES.filter((c) =>
    c.toLowerCase().includes((countrySearch ?? "").toLowerCase())
  );
  const availableStates = getStatesForCountry(donorCountry === "Others" ? "" : donorCountry);
  const filteredStates = availableStates.filter((s) =>
    s.toLowerCase().includes((stateSearch ?? "").toLowerCase())
  );

  // Step 3 — Stripe
  const [stripeError, setStripeError] = useState("");

  // Load campaign + auth session + verify return from Stripe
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
      } else if (data.status === "Closed" || data.status === "Draft" || data.status === "Rejected") {
        setError(`This campaign is not currently accepting contributions (status: ${data.status}).`);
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

      // Check if returning from Stripe Checkout
      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        const sessionId = params.get("session_id");
        const status = params.get("status");

        if (sessionId && status === "success") {
          setSubmitting(true);
          try {
            const verifyRes = await fetch(
              `${BACKEND_URL}/api/payments/stripe/verify-session?sessionId=${encodeURIComponent(sessionId)}`
            );
            // readJson refuses to parse an HTML error page, so a routing fault
            // surfaces as a real status instead of a JSON syntax error.
            const verifyData = await readJson<{ success?: boolean; receipt?: string; amount?: number; error?: string }>(verifyRes);

            if (verifyData.success) {
              // The receipt reference is what a supporter can quote to support.
              if (verifyData.receipt) setPaymentId(verifyData.receipt);
              if (verifyData.amount) setDonationInput(String(verifyData.amount));
              setStep(4);
            } else if (verifyRes.status === 202) {
              // Payment is still settling (some methods clear asynchronously).
              // The Stripe webhook will confirm it and credit the campaign.
              setStripeError(
                "Your payment is still being confirmed by the bank. This can take a few minutes — " +
                "you'll see it on your dashboard once it clears, and you do not need to pay again."
              );
              setStep(3);
            } else {
              setStripeError(verifyData.error || "We could not confirm that payment.");
              setStep(3);
            }
          } catch (vErr) {
            setStripeError(errorMessage(vErr, "Failed to verify Stripe payment."));
            setStep(3);
          } finally {
            setSubmitting(false);
          }
        } else if (status === "cancelled") {
          setStripeError("Payment was cancelled. You can try again.");
          setStep(3);
        }
      }

      setLoading(false);
    };
    init();
  }, [id]);

  // ── Open Stripe Checkout ──────────────────────────────────────────────────
  const openStripeCheckout = async () => {
    setStripeError("");

    // Email was optional here, but it is what Stripe puts the receipt on
    // (customer_email) and what support uses to find a contribution later, so a
    // backer who leaves it blank has no record of their own payment.
    //
    // The name is only skipped when the contribution is anonymous — see the
    // payload below, which substitutes a placeholder rather than sending the
    // empty string the backend rejects.
    const errors = validateFields(
      {
        donationInput: [
          required("Contribution amount"),
          moneyPrecision("Contribution amount"),
          numberBetween(
            "Contribution amount",
            MIN_CONTRIBUTION,
            MAX_CONTRIBUTION,
            (n) => `$${n.toLocaleString()}`
          ),
        ],
        donorEmail: [required("Email address"), emailRule("Email address")],
        donorCountry: [required("Country")],
        supporterMessage: [maxLength("Supporter message", 200)],
        ...(anonymous ? {} : { donorName: [required("Name"), maxLength("Name", 100)] }),
      },
      { donationInput, donorName, donorEmail, donorCountry, supporterMessage }
    );

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setStripeError(summariseErrors(errors));
      return;
    }

    setSubmitting(true);

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (session?.access_token) headers["Authorization"] = `Bearer ${session.access_token}`;

      // ── Step 1: Create Stripe Checkout session on backend ──
      const orderData = await apiFetch<{ success?: boolean; url?: string }>("/api/payments/stripe/create-checkout-session", {
        method: "POST",
        headers,
        body: JSON.stringify({
          campaignId: id,
          amount: donationAmount,
          currency: "usd",
          // The backend requires a non-empty donorName. An anonymous
          // contribution used to send "", which it rejected with a 400 after the
          // button had already been enabled — this is the label the summary and
          // the public backer list already show.
          donorName: anonymous ? "Anonymous" : donorName.trim(),
          donorEmail: donorEmail.trim(),
          donorCountry,
          donorState,
          donorCity,
          anonymous,
          supporterMessage,
          origin: window.location.origin,
        }),
      });

      if (!orderData.success || !orderData.url) {
        throw new Error("Failed to create Stripe payment session.");
      }

      // ── Step 2: Redirect to Stripe Checkout ──
      window.location.href = orderData.url;

    } catch (err) {
      console.error("Stripe error:", errorMessage(err));
      setStripeError(errorMessage(err, "Payment initiation failed. Please try again."));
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

  const progress = getProgress(campaign.raised_amount, campaign.goal_amount);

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
                      <span>Goal: {format(Number(campaign.goal_amount))}</span>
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
                "100% of your contribution directly supports this campaign",
                "Secure donation — no hidden charges",
                "Supports independent cinema & creative projects",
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
          // Editing any field clears the previous attempt's messages, so a reader
          // never sees an error pointing at a box they have already corrected.
          <div className="animate-fade-in" onInput={() => setFieldErrors({})}>
            <h1 className="font-headline-md text-headline-md text-on-surface font-bold mb-1">
              Your Contribution
            </h1>
            <p className="text-sm text-on-surface-variant mb-5">
              All contributions and campaigns are funded and accounted for in USD ($).
            </p>

            {/* Presets in USD */}
            <div className="mb-3">
              <label className="block text-[10px] uppercase tracking-widest text-on-surface-variant/70 mb-1.5 font-bold">
                Quick Select ($ USD)
              </label>
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDonationInput(String(preset))}
                    className={`px-4 py-2 rounded-lg text-sm font-semibold border transition-all cursor-pointer ${
                      donationAmount === preset
                        ? "bg-primary text-[#0F1115] border-primary font-bold shadow-sm"
                        : "bg-surface border-white/10 text-on-surface-variant hover:border-white/20 hover:text-on-surface"
                    }`}
                  >
                    ${preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Amount input in USD */}
            <div className="space-y-1.5 mb-3">
              <FieldLabel htmlFor="donationInput" className="block text-[10px] uppercase tracking-widest text-on-surface-variant/70 font-bold" required>
                Contribution Amount (USD)
              </FieldLabel>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-bold text-primary">$</span>
                <input
                  id="donationInput"
                  type="number"
                  min={1}
                  max={25000}
                  required
                  value={donationInput}
                  onChange={(e) => setDonationInput(e.target.value)}
                  className={"w-full bg-surface border border-white/10 focus:border-primary rounded-xl py-3.5 pl-9 pr-24 text-2xl font-bold text-on-surface outline-none transition-all font-mono" + invalidRing(fieldErrors.donationInput)}
                  placeholder="50"
                  {...fieldStateProps("donationInput", fieldErrors.donationInput)}
                />
                <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                  <span className="text-sm font-bold text-on-surface-variant font-mono">
                    USD
                  </span>
                  <InfoTooltip
                    content="Campaigns are funded and accounted for in USD. If your bank or payment method uses another currency, your provider will convert it at checkout."
                    learnMoreHref="/how-it-works"
                    learnMoreText="Currency & payment details"
                  />
                </div>
              </div>
            </div>
            <FieldError name="donationInput" message={fieldErrors.donationInput} />

            {/* Donor Info */}
            <div className="space-y-3 border-t border-white/5 pt-5">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-1">
                Your Details
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <FieldLabel htmlFor="donorName" className="block text-[10px] uppercase tracking-widest text-on-surface-variant mb-1" required={!anonymous}>Name</FieldLabel>
                  <input
                    id="donorName"
                    type="text"
                    value={donorName}
                    onChange={(e) => setDonorName(e.target.value)}
                    placeholder={anonymous ? "Not shown" : "Your name"}
                    disabled={anonymous}
                    className={"w-full bg-surface border border-white/10 focus:border-primary rounded-lg py-2.5 px-3 text-sm text-on-surface outline-none transition-all disabled:opacity-40" + invalidRing(fieldErrors.donorName)}
                    {...fieldStateProps("donorName", fieldErrors.donorName)}
                  />
                  <FieldError name="donorName" message={fieldErrors.donorName} />
                </div>
                <div>
                  <FieldLabel htmlFor="donorEmail" className="block text-[10px] uppercase tracking-widest text-on-surface-variant mb-1" required>Email</FieldLabel>
                  <input
                    id="donorEmail"
                    type="email"
                    required
                    value={donorEmail}
                    onChange={(e) => setDonorEmail(e.target.value)}
                    placeholder="email@example.com"
                    className={"w-full bg-surface border border-white/10 focus:border-primary rounded-lg py-2.5 px-3 text-sm text-on-surface outline-none transition-all" + invalidRing(fieldErrors.donorEmail)}
                    {...fieldStateProps("donorEmail", fieldErrors.donorEmail)}
                  />
                  <FieldError name="donorEmail" message={fieldErrors.donorEmail} />
                </div>
              </div>

              {/* Country */}
              <div>
                <FieldLabel htmlFor="donorCountry" className="block text-[10px] uppercase tracking-widest text-on-surface-variant mb-1" required>Country</FieldLabel>
                <FieldError name="donorCountry" message={fieldErrors.donorCountry} />
                <div className="relative">
                  <input
                    id="donorCountry"
                    type="text"
                    value={countrySearch ?? donorCountry}
                    onChange={(e) => { setCountrySearch(e.target.value); setShowCountryDrop(true); }}
                    onFocus={() => { setCountrySearch(donorCountry); setShowCountryDrop(true); }}
                    onBlur={(e) => {
                      // Read the displayed text from the element, not from the
                      // countrySearch binding: blur can arrive in the same tick as
                      // the last keystroke, before React has re-rendered, and the
                      // closure would then hold the previous value.
                      const typed = e.target.value.trim();
                      setTimeout(() => {
                        setShowCountryDrop(false);
                        // The box renders countrySearch while it is non-empty, so
                        // typing "United Kingdom" without picking it from the list
                        // left the field looking filled while donorCountry was
                        // still "" — and the reader got "Country is required"
                        // pointing at text they could plainly see. Commit an exact
                        // match; otherwise drop the draft so the box goes back to
                        // showing the value that will actually be submitted.
                        if (typed) {
                          const match = ALL_COUNTRIES.find(
                            (c) => c.toLowerCase() === typed.toLowerCase()
                          );
                          if (match) setDonorCountry(match);
                        }
                        setCountrySearch(null);
                      }, 150);
                    }}
                    placeholder="Search country..."
                    className={"w-full bg-surface border border-white/10 focus:border-primary rounded-lg py-2.5 px-3 text-sm text-on-surface outline-none transition-all" + invalidRing(fieldErrors.donorCountry)}
                    {...fieldStateProps("donorCountry", fieldErrors.donorCountry)}
                  />
                  {showCountryDrop && filteredCountries.length > 0 && (
                    <div className="absolute z-30 top-full left-0 right-0 mt-1 bg-surface-container border border-white/10 rounded-lg shadow-2xl max-h-40 overflow-y-auto">
                      {filteredCountries.slice(0, 60).map((c) => (
                        <button key={c} type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setDonorCountry(c);
                            setDonorState("");
                            setCountrySearch(null);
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
                      value={stateSearch ?? donorState}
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
                              setStateSearch(null);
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
                  maxLength={200}
                  className="w-full bg-surface border border-white/10 focus:border-primary rounded-lg py-2.5 px-3 text-sm text-on-surface outline-none transition-all resize-none"
                />
                <p className="text-[10px] text-on-surface-variant/40 text-right">{supporterMessage.length}/200</p>
              </div>

              {/* Anonymous toggle */}
              <div className="flex items-center gap-3 select-none group">
                <button
                  type="button"
                  role="switch"
                  aria-checked={anonymous}
                  aria-label="Donate anonymously"
                  onClick={() => setAnonymous(!anonymous)}
                  className={`w-10 h-6 rounded-full relative transition-all duration-200 cursor-pointer shrink-0 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-background ${anonymous ? "bg-primary" : "bg-surface-variant"}`}
                >
                  <span className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all duration-200 ${anonymous ? "left-5" : "left-1"}`} />
                </button>
                <span
                  className="text-sm text-on-surface-variant group-hover:text-on-surface transition-colors cursor-pointer"
                  onClick={() => setAnonymous(!anonymous)}
                >
                  Donate anonymously <span className="text-on-surface-variant/50 text-xs">(your name won&rsquo;t appear publicly)</span>
                </span>
              </div>
            </div>

            <button
              onClick={openStripeCheckout}
              disabled={submitting}
              className="w-full mt-6 bg-primary text-[#0F1115] font-bold py-3.5 rounded-xl hover:brightness-110 transition-all flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting ? (
                <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
              ) : (
                <span className="material-symbols-outlined text-sm">lock</span>
              )}
              Pay {donationAmount >= MIN_CONTRIBUTION ? formatMoney(donationAmount) : ""} with Stripe
            </button>

            {stripeError && (
              <p className="mt-3 text-center text-sm text-error bg-error/10 border border-error/20 rounded-lg py-2 px-3">
                {stripeError}
              </p>
            )}
          </div>
        )}

        {/* ══════════════════════════════════════════
            STEP 3 — PAYMENT (Stripe Checkout)
        ══════════════════════════════════════════ */}
        {step === 3 && (
          <div className="animate-fade-in">
            <div className="flex justify-between items-center mb-5 pb-4 border-b border-white/10">
              <h2 className="text-base font-bold text-on-surface">Ready to Pay</h2>
              <div className="text-right">
                <p className="text-xs text-on-surface-variant">Payment (USD)</p>
                <p className="text-primary font-bold">{formatMoney(donationAmount)}</p>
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
              <div className="flex justify-between text-on-surface-variant border-t border-white/5 pt-2">
                <span>Payment Amount</span>
                <span className="text-white font-bold">{formatMoney(donationAmount)}</span>
              </div>
              <div className="flex justify-between font-bold border-t border-white/5 pt-2 mt-1">
                <span className="text-primary flex items-center gap-1">
                  Authoritative Campaign Credit
                  <InfoTooltip
                    content="Your USD contribution credits the film's campaign once confirmed by Stripe. Contributions are film community support, not financial investments or company equity."
                    learnMoreHref="/how-it-works"
                    learnMoreText="Contribution policy"
                  />
                </span>
                <span className="text-primary text-base font-mono">${Number(donationAmount || 0).toFixed(2)} USD</span>
              </div>
            </div>

            {/* Payment methods badge */}
            <div className="flex items-center gap-2 mb-5">
              <span className="text-[10px] uppercase tracking-widest text-on-surface-variant/60">Accepted</span>
              <div className="flex flex-wrap gap-1.5">
                {["Cards", "Visa", "Mastercard", "Amex", "Apple Pay", "Google Pay"].map((m) => (
                  <span key={m} className="text-[10px] font-bold bg-surface-container border border-white/10 px-2 py-0.5 rounded text-on-surface-variant">
                    {m}
                  </span>
                ))}
              </div>
            </div>

            {stripeError && (
              <p className="mb-4 text-sm text-error bg-error/10 border border-error/20 rounded-lg py-2 px-3 text-center">
                {stripeError}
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
                onClick={openStripeCheckout}
                disabled={submitting}
                className="bg-primary text-[#0F1115] font-bold px-8 py-3 rounded-lg hover:brightness-110 transition-all flex items-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {submitting ? (
                  <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                ) : (
                  <span className="material-symbols-outlined text-sm">lock</span>
                )}
                Pay {formatMoney(donationAmount)} with Stripe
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
              <strong className="text-on-surface">{formatMoney(donationAmount)}</strong> has been received and credited to the campaign.
            </p>
            {paymentId && (
              <p className="text-[10px] text-on-surface-variant/50 mb-5">
                Ref: <code className="text-primary/60">{paymentId}</code>
              </p>
            )}

            <div className="bg-surface-container/50 border border-white/5 rounded-xl p-4 w-full max-w-xs mb-6 text-left text-sm space-y-2">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Contribution</span>
                <span className="text-on-surface font-bold">{formatMoney(donationAmount)}</span>
              </div>
              <div className="flex justify-between text-xs text-primary pt-1">
                <span>Campaign Credit</span>
                <span className="font-semibold font-mono">${Number(donationAmount || 0).toFixed(2)} USD</span>
              </div>
              <div className="flex justify-between text-xs text-green-400 pt-1">
                <span>Status</span>
                <span className="font-semibold">Confirmed</span>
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
