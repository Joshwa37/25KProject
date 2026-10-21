"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { apiFetch, authHeaders } from "@/lib/api";
import Avatar from "@/components/Avatar";
import InfoTooltip from "@/components/InfoTooltip";
import type { User } from "@supabase/supabase-js";

interface ProfileData {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  role: string | null;
  stripe_account_id: string | null;
}

interface ActorProfileData {
  id: string;
  stage_name: string | null;
  bio: string | null;
  profession: string | null;
}

interface CampaignPreviewItem {
  id: string;
  title: string;
  status: string;
  raisedAmount: number;
  backersCount: number;
  paymentCount: number;
  hasContributions: boolean;
  inTransit: boolean;
  statusNote: string;
}

interface DeletePreviewResponse {
  eligible: boolean;
  blockReason: string | null;
  message: string;
  maskedPhone: string;
  campaigns: CampaignPreviewItem[];
  stripeConnected?: boolean;
}

export default function SettingsPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [actorProfile, setActorProfile] = useState<ActorProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Modals state
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [showRemoveCreatorModal, setShowRemoveCreatorModal] = useState(false);
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadUserData() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) {
          router.push("/login?redirectTo=/settings");
          return;
        }

        const currentUser = session.user;
        if (active) setUser(currentUser);

        // Fetch profile
        const { data: pData } = await supabase
          .from("profiles")
          .select("id, full_name, email, phone, role, stripe_account_id")
          .eq("id", currentUser.id)
          .maybeSingle();

        if (active && pData) setProfile(pData);

        // Fetch creator/actor profile
        const { data: aData } = await supabase
          .from("actor_profiles")
          .select("id, stage_name, bio, profession")
          .eq("user_id", currentUser.id)
          .maybeSingle();

        if (active) setActorProfile(aData);
      } catch (err) {
        console.error("Error loading settings:", err);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadUserData();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        router.push("/login");
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router]);

  // Mask phone number for display
  const getMaskedPhone = (phone: string | null | undefined) => {
    if (!phone) return "No phone number registered";
    const cleaned = phone.trim().replace(/\s+/g, "");
    if (cleaned.length <= 6) return cleaned;
    const prefix = cleaned.slice(0, 3);
    const suffix = cleaned.slice(-4);
    return `${prefix} ******${suffix}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#08090B] text-[#F0F0F3] flex flex-col items-center justify-center pt-24 pb-16 px-4">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary mb-4" />
        <p className="text-xs font-mono uppercase tracking-wider text-[#9DA3AE]">Loading account settings...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#08090B] text-[#F0F0F3] pt-24 pb-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#6B7280]">
          <Link href="/" className="hover:text-primary transition-colors">
            Home
          </Link>
          <span>/</span>
          <span className="text-primary font-semibold">Settings</span>
        </div>

        {/* Page Header */}
        <div className="border-b border-white/[0.08] pb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#F0F0F3] tracking-tight">
              Account Settings
            </h1>
            <p className="text-xs text-champagne/90 mt-1.5">
              Manage your personal credentials, phone security, creator profile visibility, and account access.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/creator"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold uppercase tracking-wider bg-white/[0.02] hover:bg-white/[0.06] text-[#F0F0F3] border border-white/10 transition-colors"
            >
              <span className="material-symbols-outlined text-[16px] text-primary">palette</span>
              Creator Studio
            </Link>
          </div>
        </div>

        {/* Global Feedback Banner */}
        {feedback && (
          <div
            className={`p-3.5 rounded-md border flex items-center justify-between gap-3 text-xs animate-fade-in ${
              feedback.type === "success"
                ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-300"
                : "bg-error/10 border-error/25 text-error"
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-base">
                {feedback.type === "success" ? "check_circle" : "error"}
              </span>
              <span>{feedback.text}</span>
            </div>
            <button
              onClick={() => setFeedback(null)}
              className="text-[#9DA3AE] hover:text-[#F0F0F3] transition-colors p-1"
            >
              <span className="material-symbols-outlined text-base">close</span>
            </button>
          </div>
        )}

        {/* ────────────────────────────────────────────────────────── */}
        {/* 1. ACCOUNT SECTION */}
        {/* ────────────────────────────────────────────────────────── */}
        <section aria-labelledby="account-heading" className="bg-[#0F1115] rounded-xl border border-white/[0.08] p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-primary text-xl">account_circle</span>
              <h2 id="account-heading" className="text-sm font-bold font-mono text-[#F0F0F3] tracking-wide uppercase">
                Account Details
              </h2>
            </div>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 font-semibold uppercase tracking-wider font-mono">
              {profile?.role || "Member"}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* User Identity */}
            <div className="flex items-center gap-4 p-4 rounded-md bg-[#0C0E12] border border-white/[0.06]">
              <Avatar
                name={profile?.full_name || user?.email || "User"}
                size="md"
                className="w-12 h-12 rounded-full border border-primary/40 object-cover shrink-0 text-sm font-bold shadow-md"
              />
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7280] block">Full Name</span>
                <p className="font-semibold text-sm text-[#F0F0F3] truncate mt-0.5">
                  {profile?.full_name || "Not specified"}
                </p>
                <span className="text-xs text-[#9DA3AE] block truncate mt-0.5">
                  {profile?.email || user?.email || "No email on file"}
                </span>
              </div>
            </div>

            {/* Current Phone Number Card */}
            <div className="p-4 rounded-md bg-[#0C0E12] border border-white/[0.06] flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7280]">Phone Number</span>
                  <InfoTooltip
                    content="Your registered phone number receives WhatsApp OTP verification codes for logins and security-sensitive account actions."
                    label="Phone number security details"
                    placement="top"
                  />
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="material-symbols-outlined text-primary text-lg">phone_iphone</span>
                  <span className="font-mono text-sm font-semibold tracking-wide text-[#F0F0F3]">
                    {getMaskedPhone(profile?.phone || user?.phone)}
                  </span>
                </div>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => setShowPhoneModal(true)}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-semibold text-primary hover:text-[#08090B] bg-primary/10 hover:bg-primary border border-primary/30 hover:border-primary transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[15px]">phonelink_setup</span>
                  Change Phone Number
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ────────────────────────────────────────────────────────── */}
        {/* 2. SECURITY SECTION */}
        {/* ────────────────────────────────────────────────────────── */}
        <section aria-labelledby="security-heading" className="bg-[#0F1115] rounded-xl border border-white/[0.08] p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-primary text-xl">security</span>
              <h2 id="security-heading" className="text-sm font-bold font-mono text-[#F0F0F3] tracking-wide uppercase">
                Account Security
              </h2>
            </div>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-semibold uppercase tracking-wider flex items-center gap-1 font-mono">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Protected
            </span>
          </div>

          <div className="space-y-4 text-xs text-[#9DA3AE]">
            <div className="flex items-start gap-3 p-4 rounded-md bg-[#0C0E12] border border-white/[0.06]">
              <span className="material-symbols-outlined text-primary text-lg mt-0.5">verified_user</span>
              <div>
                <h3 className="font-semibold text-[#F0F0F3] text-xs">Two-Stage Verification & Purpose Isolation</h3>
                <p className="text-xs text-[#9DA3AE] mt-1 leading-relaxed">
                  All security-critical operations — including changing your phone number, removing campaigns, and deleting your account — require purpose-bound OTP authentication delivered to your verified WhatsApp number. Codes cannot be swapped or reused across different actions.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-4 rounded-md bg-[#0C0E12] border border-white/[0.06]">
              <span className="material-symbols-outlined text-primary text-lg mt-0.5">lock_clock</span>
              <div>
                <h3 className="font-semibold text-[#F0F0F3] text-xs">Strict Rate Limiting & Tamper Protection</h3>
                <p className="text-xs text-[#9DA3AE] mt-1 leading-relaxed">
                  Verification attempts are rate-limited to 5 guess attempts and backed by HMAC cryptographic signatures. OTP codes automatically expire within 5 minutes.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ────────────────────────────────────────────────────────── */}
        {/* 3. CREATOR PROFILE SECTION */}
        {/* ────────────────────────────────────────────────────────── */}
        <section aria-labelledby="creator-profile-heading" className="bg-[#0F1115] rounded-xl border border-white/[0.08] p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-primary text-xl">theater_comedy</span>
              <h2 id="creator-profile-heading" className="text-sm font-bold font-mono text-[#F0F0F3] tracking-wide uppercase">
                Public Creator Profile
              </h2>
            </div>
            {actorProfile ? (
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 font-semibold uppercase tracking-wider font-mono">
                Listed in Talent
              </span>
            ) : (
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/5 text-[#6B7280] border border-white/10 font-semibold uppercase tracking-wider font-mono">
                Not Published
              </span>
            )}
          </div>

          <div className="p-4 rounded-md bg-[#0C0E12] border border-white/[0.06] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1 max-w-xl">
              <h3 className="font-semibold text-[#F0F0F3] text-xs">
                {actorProfile
                  ? `Public Talent Profile: ${actorProfile.stage_name || profile?.full_name || "Creator"}`
                  : "No public creator profile published"}
              </h3>
              <p className="text-xs text-[#9DA3AE] leading-relaxed">
                {actorProfile
                  ? "Removing your public creator profile removes your showcase from the public Talent directory and cleans up portfolio media. Your login account, campaign history, and backer contributions remain completely intact."
                  : "You do not currently have an active public talent profile. You can set one up anytime from the Creator Studio."}
              </p>
            </div>

            <div>
              {actorProfile ? (
                <button
                  type="button"
                  onClick={() => setShowRemoveCreatorModal(true)}
                  className="px-3.5 py-2 rounded-md text-xs font-semibold text-amber-300 hover:text-amber-200 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-[15px]">visibility_off</span>
                  Remove Creator Profile
                </button>
              ) : (
                <Link
                  href="/creator/portfolio"
                  className="px-3.5 py-2 rounded-md text-xs font-semibold text-primary hover:text-[#08090B] bg-primary/10 hover:bg-primary border border-primary/25 transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-[15px]">person_add</span>
                  Set Up Creator Profile
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* ────────────────────────────────────────────────────────── */}
        {/* 4. ACCOUNT MANAGEMENT / DELETE ACCOUNT */}
        {/* ────────────────────────────────────────────────────────── */}
        <section
          aria-labelledby="danger-zone-heading"
          className="bg-[#0F1115] rounded-xl border border-error/25 p-6 sm:p-8 space-y-6"
        >
          <div className="flex items-center justify-between border-b border-error/15 pb-4">
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-error text-xl">warning</span>
              <h2 id="danger-zone-heading" className="text-sm font-bold font-mono text-error tracking-wide uppercase">
                Account Management
              </h2>
            </div>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-error/10 text-error border border-error/20 font-semibold uppercase tracking-wider font-mono">
              Destructive Action
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
            <div className="space-y-1.5 max-w-xl">
              <h3 className="font-semibold text-[#F0F0F3] text-sm">Delete Account Permanently</h3>
              <p className="text-xs text-[#9DA3AE] leading-relaxed">
                Permanently deletes your Arishu Films authentication login, user profile, creator portfolio, and eligible campaigns.
              </p>
              <div className="flex items-center gap-2 text-xs text-amber-300 pt-1">
                <span className="material-symbols-outlined text-sm">info</span>
                <span>
                  Campaigns with contributions and associated financial records are retained for regulatory compliance.
                </span>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowDeleteAccountModal(true)}
                className="px-4 py-2 rounded-md text-xs font-semibold uppercase tracking-wider text-white bg-error hover:bg-error/90 transition-colors cursor-pointer flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[16px]">delete_forever</span>
                Delete Account
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* ────────────────────────────────────────────────────────── */}
      {/* CHANGE PHONE MODAL */}
      {/* ────────────────────────────────────────────────────────── */}
      {showPhoneModal && (
        <ChangePhoneModal
          currentPhone={profile?.phone || user?.phone || ""}
          onClose={() => setShowPhoneModal(false)}
          onSuccess={(newPhone) => {
            setProfile((prev) => (prev ? { ...prev, phone: newPhone } : prev));
            setShowPhoneModal(false);
            setFeedback({ type: "success", text: "Your phone number was updated successfully." });
          }}
        />
      )}

      {/* ────────────────────────────────────────────────────────── */}
      {/* REMOVE CREATOR PROFILE MODAL */}
      {/* ────────────────────────────────────────────────────────── */}
      {showRemoveCreatorModal && (
        <RemoveCreatorProfileModal
          onClose={() => setShowRemoveCreatorModal(false)}
          onSuccess={() => {
            setActorProfile(null);
            setShowRemoveCreatorModal(false);
            setFeedback({
              type: "success",
              text: "Public creator profile and portfolio were successfully removed. Your account remains active.",
            });
          }}
        />
      )}

      {/* ────────────────────────────────────────────────────────── */}
      {/* DELETE ACCOUNT MODAL */}
      {/* ────────────────────────────────────────────────────────── */}
      {showDeleteAccountModal && (
        <DeleteAccountModal
          onClose={() => setShowDeleteAccountModal(false)}
          registeredPhone={profile?.phone || user?.phone || ""}
        />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// COMPONENT: CHANGE PHONE MODAL (TWO-STAGE VERIFICATION)
// ─────────────────────────────────────────────────────────────────────────────

interface ChangePhoneModalProps {
  currentPhone: string;
  onClose: () => void;
  onSuccess: (newPhone: string) => void;
}

function ChangePhoneModal({ currentPhone, onClose, onSuccess }: ChangePhoneModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1); // 1: verify current, 2: input new, 3: verify new
  const [currentOtp, setCurrentOtp] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newOtp, setNewOtp] = useState("");
  const [ticket, setTicket] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  // Send current OTP on mount
  useEffect(() => {
    handleSendCurrentOtp();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cooldown timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((prev) => prev - 1), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const maskPhone = (phone: string) => {
    const cleaned = phone.trim().replace(/\s+/g, "");
    if (cleaned.length <= 6) return cleaned;
    return `${cleaned.slice(0, 3)} ******${cleaned.slice(-4)}`;
  };

  const handleSendCurrentOtp = async () => {
    setError(null);
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Authentication required.");

      await apiFetch("/api/auth/phone/send-current-otp", {
        method: "POST",
        headers: authHeaders(session.access_token, true),
      });

      setCooldown(60);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to send verification code.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCurrentOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOtp || currentOtp.length < 6) {
      setError("Please enter the 6-digit verification code.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Authentication required.");

      const res = await apiFetch<{ success: boolean; ticket: string }>("/api/auth/phone/verify-current-otp", {
        method: "POST",
        headers: authHeaders(session.access_token, true),
        body: JSON.stringify({ otp: currentOtp.trim() }),
      });

      setTicket(res.ticket);
      setStep(2);
      setCooldown(0);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Verification failed.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSendNewOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newPhone.trim().replace(/\s+/g, "");
    if (!/^\+[1-9]\d{6,14}$/.test(clean)) {
      setError("Please enter a valid phone number with country code (e.g. +91XXXXXXXXXX or +1XXXXXXXXXX).");
      return;
    }
    if (clean === currentPhone.trim().replace(/\s+/g, "")) {
      setError("New phone number must be different from your current phone number.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session || !ticket) throw new Error("Session expired. Please restart phone verification.");

      await apiFetch("/api/auth/phone/send-new-otp", {
        method: "POST",
        headers: authHeaders(session.access_token, true),
        body: JSON.stringify({ newPhone: clean, ticket }),
      });

      setStep(3);
      setCooldown(60);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to send code to new phone.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyNewOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOtp || newOtp.length < 6) {
      setError("Please enter the 6-digit verification code sent to your new phone.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session || !ticket) throw new Error("Session expired. Please restart phone verification.");

      const res = await apiFetch<{ success: boolean; phone: string }>("/api/auth/phone/verify-new-otp", {
        method: "POST",
        headers: authHeaders(session.access_token, true),
        body: JSON.stringify({
          newPhone: newPhone.trim().replace(/\s+/g, ""),
          otp: newOtp.trim(),
          ticket,
        }),
      });

      onSuccess(res.phone);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Verification failed.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-[#121419] border border-white/[0.08] rounded-2xl max-w-md w-full p-6 sm:p-8 space-y-6 relative text-left shadow-2xl">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-[#9DA3AE] hover:text-[#F0F0F3] transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>

        {/* Progress Header */}
        <div>
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-primary mb-1">
            <span>Step {step} of 3</span>
            <span>•</span>
            <span>{step === 1 ? "Verify Current Phone" : step === 2 ? "Enter New Phone" : "Verify New Phone"}</span>
          </div>
          <h2 className="text-xl font-bold text-[#F0F0F3] tracking-tight">
            {step === 1 && "Verify Current Phone"}
            {step === 2 && "Enter New Phone Number"}
            {step === 3 && "Confirm New Phone"}
          </h2>
        </div>

        {error && (
          <div className="p-3 rounded-md bg-error/10 border border-error/25 text-error text-xs flex items-center gap-2">
            <span className="material-symbols-outlined text-base">error</span>
            <span>{error}</span>
          </div>
        )}

        {/* STEP 1: VERIFY CURRENT PHONE */}
        {step === 1 && (
          <form onSubmit={handleVerifyCurrentOtp} className="space-y-4">
            <p className="text-xs text-[#9DA3AE] leading-relaxed">
              We sent a verification code to your registered phone number ending in{" "}
              <strong className="text-[#F0F0F3] font-mono">{maskPhone(currentPhone).slice(-4)}</strong>.
            </p>

            <div>
              <label htmlFor="current-otp-input" className="block text-xs font-semibold text-[#F0F0F3] mb-1.5">
                Verification Code <span className="text-error">*</span>
              </label>
              <input
                id="current-otp-input"
                type="text"
                maxLength={6}
                value={currentOtp}
                onChange={(e) => setCurrentOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="6-digit code"
                autoFocus
                className="w-full bg-[#0C0E12] border border-white/10 focus:border-primary rounded-md px-4 py-3 text-center text-lg font-mono tracking-widest text-[#F0F0F3] outline-none transition-colors"
              />
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                disabled={cooldown > 0 || loading}
                onClick={handleSendCurrentOtp}
                className="text-xs text-primary hover:underline disabled:text-[#6B7280] disabled:no-underline cursor-pointer"
              >
                {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
              </button>
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-md text-xs font-semibold uppercase tracking-wider text-[#9DA3AE] hover:text-[#F0F0F3] bg-white/[0.02] hover:bg-white/[0.06] border border-white/10 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || currentOtp.length < 6}
                className="px-5 py-2 rounded-md text-xs font-semibold uppercase tracking-wider bg-primary hover:bg-primary/90 text-black disabled:opacity-50 transition-colors cursor-pointer"
              >
                {loading ? "Verifying..." : "Continue"}
              </button>
            </div>
          </form>
        )}

        {/* STEP 2: ENTER NEW PHONE */}
        {step === 2 && (
          <form onSubmit={handleSendNewOtp} className="space-y-4">
            <p className="text-xs text-[#9DA3AE] leading-relaxed">
              Current phone verified. Please enter your new phone number including country code.
            </p>

            <div>
              <label htmlFor="new-phone-input" className="block text-xs font-semibold text-[#F0F0F3] mb-1.5">
                New Phone Number <span className="text-error">*</span>
              </label>
              <input
                id="new-phone-input"
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="+919876543210"
                autoFocus
                className="w-full bg-[#0C0E12] border border-white/10 focus:border-primary rounded-md px-4 py-2.5 text-sm text-[#F0F0F3] font-mono outline-none transition-colors"
              />
              <span className="text-[11px] text-[#6B7280] mt-1.5 block">
                Must be an E.164 formatted number starting with + and country code.
              </span>
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-md text-xs font-semibold uppercase tracking-wider text-[#9DA3AE] hover:text-[#F0F0F3] bg-white/[0.02] hover:bg-white/[0.06] border border-white/10 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || !newPhone}
                className="px-5 py-2 rounded-md text-xs font-semibold uppercase tracking-wider bg-primary hover:bg-primary/90 text-black disabled:opacity-50 transition-colors cursor-pointer"
              >
                {loading ? "Sending Code..." : "Send Verification Code"}
              </button>
            </div>
          </form>
        )}

        {/* STEP 3: VERIFY NEW PHONE */}
        {step === 3 && (
          <form onSubmit={handleVerifyNewOtp} className="space-y-4">
            <p className="text-xs text-[#9DA3AE] leading-relaxed">
              We sent a verification code to your new phone number{" "}
              <strong className="text-[#F0F0F3] font-mono">{maskPhone(newPhone)}</strong>.
            </p>

            <div>
              <label htmlFor="new-otp-input" className="block text-xs font-semibold text-[#F0F0F3] mb-1.5">
                Verification Code <span className="text-error">*</span>
              </label>
              <input
                id="new-otp-input"
                type="text"
                maxLength={6}
                value={newOtp}
                onChange={(e) => setNewOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="6-digit code"
                autoFocus
                className="w-full bg-[#0C0E12] border border-white/10 focus:border-primary rounded-md px-4 py-3 text-center text-lg font-mono tracking-widest text-[#F0F0F3] outline-none transition-colors"
              />
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                disabled={cooldown > 0 || loading}
                onClick={handleSendNewOtp}
                className="text-xs text-primary hover:underline disabled:text-[#6B7280] disabled:no-underline cursor-pointer"
              >
                {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
              </button>
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-md text-xs font-semibold uppercase tracking-wider text-[#9DA3AE] hover:text-[#F0F0F3] bg-white/[0.02] hover:bg-white/[0.06] border border-white/10 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || newOtp.length < 6}
                className="px-5 py-2 rounded-md text-xs font-semibold uppercase tracking-wider bg-primary hover:bg-primary/90 text-black disabled:opacity-50 transition-colors cursor-pointer"
              >
                {loading ? "Updating..." : "Confirm & Update Phone"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// COMPONENT: REMOVE CREATOR PROFILE MODAL
// ─────────────────────────────────────────────────────────────────────────────

interface RemoveCreatorProfileModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

function RemoveCreatorProfileModal({ onClose, onSuccess }: RemoveCreatorProfileModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRemove = async () => {
    setError(null);
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Authentication required.");

      await apiFetch("/api/creator/profile/remove", {
        method: "POST",
        headers: authHeaders(session.access_token, true),
      });

      onSuccess();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to remove creator profile.";
      setError(msg);
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-[#121419] border border-amber-500/25 rounded-2xl max-w-md w-full p-6 sm:p-8 space-y-6 relative text-left shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400 shrink-0">
            <span className="material-symbols-outlined text-[22px]">visibility_off</span>
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#F0F0F3] tracking-tight">
              Remove Public Creator Profile?
            </h2>
            <p className="text-xs text-[#9DA3AE]">Your login account will stay active.</p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-md bg-error/10 border border-error/25 text-error text-xs">
            {error}
          </div>
        )}

        <div className="space-y-2.5 text-xs text-[#9DA3AE] bg-[#0C0E12] p-4 rounded-xl border border-white/[0.08]">
          <p className="font-semibold text-[#F0F0F3]">What will happen:</p>
          <ul className="space-y-1.5 pl-4 list-disc text-[#9DA3AE]">
            <li>Your profile will be removed from public Talent directory discovery.</li>
            <li>Your portfolio photographs, showreel links, and title cards will be deleted.</li>
            <li>Your campaigns, contributions, and payment records remain intact.</li>
            <li>You can continue logging in to Arishu Films normally.</li>
          </ul>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 rounded-md text-xs font-semibold uppercase tracking-wider text-[#9DA3AE] hover:text-[#F0F0F3] bg-white/[0.02] hover:bg-white/[0.06] border border-white/10 transition-colors"
          >
            Keep Profile
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleRemove}
            className="px-5 py-2 rounded-md text-xs font-semibold uppercase tracking-wider bg-amber-500 hover:bg-amber-400 text-black transition-colors cursor-pointer disabled:opacity-50"
          >
            {loading ? "Removing..." : "Yes, Remove Profile"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// COMPONENT: DELETE ACCOUNT MODAL (MULTI-STAGE WITH STRICT SAFETY)
// ─────────────────────────────────────────────────────────────────────────────

interface DeleteAccountModalProps {
  registeredPhone: string;
  onClose: () => void;
}

function DeleteAccountModal({ registeredPhone, onClose }: DeleteAccountModalProps) {
  const [step, setStep] = useState<1 | 2>(1); // 1: review & CONFIRM, 2: OTP verification
  const [preview, setPreview] = useState<DeletePreviewResponse | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(true);

  const [confirmText, setConfirmText] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  // Load audit preview on open
  useEffect(() => {
    async function fetchPreview() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) throw new Error("Authentication required.");

        const res = await apiFetch<DeletePreviewResponse>("/api/account/delete-preview", {
          method: "GET",
          headers: authHeaders(session.access_token, true),
        });

        setPreview(res);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to audit account state.";
        setError(msg);
      } finally {
        setLoadingPreview(false);
      }
    }
    fetchPreview();
  }, []);

  // Cooldown timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((prev) => prev - 1), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleRequestOtp = async () => {
    if (confirmText.trim() !== "CONFIRM") {
      setError("You must type CONFIRM exactly to proceed.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Authentication required.");

      await apiFetch("/api/account/request-delete-otp", {
        method: "POST",
        headers: authHeaders(session.access_token, true),
      });

      setStep(2);
      setCooldown(60);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to send verification code.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleFinalDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp || otp.length < 6) {
      setError("Please enter the 6-digit verification code.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Authentication required.");

      await apiFetch("/api/account/delete", {
        method: "POST",
        headers: authHeaders(session.access_token, true),
        body: JSON.stringify({
          confirmation: "CONFIRM",
          otp: otp.trim(),
        }),
      });

      // Sign out on client
      await supabase.auth.signOut();
      window.location.href = "/?deleted=true";
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete account.";
      setError(msg);
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div className="bg-[#121419] border border-error/25 rounded-2xl max-w-lg w-full p-6 sm:p-8 space-y-6 relative text-left my-8 shadow-2xl">
        {/* Close Button */}
        <button
          onClick={onClose}
          disabled={loading}
          className="absolute top-5 right-5 text-[#9DA3AE] hover:text-[#F0F0F3] transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-error/10 border border-error/25 flex items-center justify-center text-error shrink-0">
            <span className="material-symbols-outlined text-2xl">delete_forever</span>
          </div>
          <div>
            <h2 className="text-xl font-bold text-error tracking-tight">
              Delete Arishu Films Account
            </h2>
            <p className="text-xs text-[#9DA3AE] font-mono uppercase tracking-wider">Irreversible Action</p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-md bg-error/10 border border-error/25 text-error text-xs flex items-center gap-2">
            <span className="material-symbols-outlined text-base">error</span>
            <span>{error}</span>
          </div>
        )}

        {loadingPreview ? (
          <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-error" />
            <p className="text-xs text-[#9DA3AE]">Inspecting account and campaign financial status...</p>
          </div>
        ) : preview && !preview.eligible ? (
          /* BLOCKED STATE: CANNOT DELETE ACCOUNT */
          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-error/10 border border-error/25 space-y-2">
              <div className="flex items-center gap-2 text-error font-bold text-sm">
                <span className="material-symbols-outlined text-lg">block</span>
                <span>Account Deletion Currently Unavailable</span>
              </div>
              <p className="text-xs text-error/90 leading-relaxed">
                {preview.message}
              </p>
            </div>

            {/* Campaign Breakdown */}
            {preview.campaigns.length > 0 && (
              <div className="space-y-2.5">
                <span className="text-xs font-mono uppercase tracking-wider text-[#F0F0F3] block">
                  Associated Campaigns ({preview.campaigns.length})
                </span>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {preview.campaigns.map((c) => (
                    <div
                      key={c.id}
                      className="p-3 rounded-lg bg-[#0C0E12] border border-white/[0.08] flex items-center justify-between text-xs"
                    >
                      <div className="min-w-0 pr-3">
                        <p className="font-semibold text-[#F0F0F3] truncate">{c.title}</p>
                        <p className="text-[11px] text-[#9DA3AE] mt-0.5">
                          Status: {c.status} • Raised: ${c.raisedAmount.toFixed(2)} ({c.backersCount} backers)
                        </p>
                      </div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold uppercase tracking-wider shrink-0 ${
                          c.hasContributions || c.inTransit
                            ? "bg-error/15 text-error border border-error/25"
                            : "bg-emerald-500/15 text-emerald-400 border border-emerald-500/25"
                        }`}
                      >
                        {c.inTransit ? "In Transit" : c.hasContributions ? "Retained" : "Deletable"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.08] text-[11px] text-[#9DA3AE] space-y-1.5 leading-relaxed">
              <p className="font-semibold text-[#F0F0F3]">Why is deletion blocked?</p>
              <p>
                Campaigns that have received contributions cannot currently be deleted through self-service account deletion because their payment, settlement and transaction history must remain available for financial processing and record keeping. You may close your campaigns to conclude fundraising.
              </p>
            </div>

            <div className="flex items-center justify-end pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-md text-xs font-semibold uppercase tracking-wider text-[#F0F0F3] bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        ) : step === 1 ? (
          /* STEP 1: CONSEQUENCES & TYPE CONFIRM */
          <div className="space-y-5">
            <div className="space-y-2 text-xs text-[#9DA3AE] leading-relaxed">
              <p className="text-[#F0F0F3] font-semibold">The following will be permanently removed:</p>
              <ul className="space-y-1 pl-4 list-disc text-[#9DA3AE]">
                <li>Your account login credentials and authentication access.</li>
                <li>Your public creator/talent profile and bio.</li>
                <li>Your portfolio media, showreels, and title card.</li>
                <li>Your creator workspace and personal settings.</li>
                <li>Your unfunded campaigns ($0 raised).</li>
              </ul>
            </div>

            <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.08] text-[11px] text-[#9DA3AE] leading-relaxed space-y-1">
              <p className="font-semibold text-[#F0F0F3]">Record-Keeping Notice:</p>
              <p>
                Personal profile and portfolio information will be removed according to the account-deletion process, while certain transaction, payment, campaign, payout and accounting records may need to be retained where necessary for accounting, tax, fraud prevention, dispute resolution, regulatory, legal, or other legitimate record-keeping requirements.
              </p>
            </div>

            <div className="space-y-2 pt-1">
              <label htmlFor="confirm-input" className="block text-xs font-semibold text-[#F0F0F3]">
                To proceed, type <span className="text-error font-mono font-bold">CONFIRM</span> exactly below: <span className="text-error">*</span>
              </label>
              <input
                id="confirm-input"
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="Type CONFIRM"
                className="w-full bg-[#0C0E12] border border-error/30 focus:border-error rounded-md px-4 py-2.5 text-sm font-mono tracking-wider text-[#F0F0F3] outline-none transition-colors"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="px-4 py-2 rounded-md text-xs font-semibold uppercase tracking-wider text-[#9DA3AE] hover:text-[#F0F0F3] bg-white/[0.02] hover:bg-white/[0.06] border border-white/10 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={loading || confirmText.trim() !== "CONFIRM"}
                onClick={handleRequestOtp}
                className="px-5 py-2 rounded-md text-xs font-semibold uppercase tracking-wider bg-error hover:bg-error/90 text-white disabled:opacity-40 transition-colors cursor-pointer flex items-center gap-2"
              >
                {loading ? "Sending Code..." : "Continue to Verification"}
              </button>
            </div>
          </div>
        ) : (
          /* STEP 2: ENTER OTP TO DELETE */
          <form onSubmit={handleFinalDelete} className="space-y-5">
            <p className="text-xs text-[#9DA3AE] leading-relaxed">
              We sent a verification code to your registered phone number ending in{" "}
              <strong className="text-[#F0F0F3] font-mono">
                {preview?.maskedPhone?.slice(-4) || registeredPhone.slice(-4)}
              </strong>.
            </p>

            <div>
              <label htmlFor="delete-otp-input" className="block text-xs font-semibold text-[#F0F0F3] mb-1.5">
                Verification Code <span className="text-error">*</span>
              </label>
              <input
                id="delete-otp-input"
                type="text"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="6-digit code"
                autoFocus
                className="w-full bg-[#0C0E12] border border-error/30 focus:border-error rounded-md px-4 py-3 text-center text-lg font-mono tracking-widest text-[#F0F0F3] outline-none transition-colors"
              />
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                disabled={cooldown > 0 || loading}
                onClick={handleRequestOtp}
                className="text-xs text-primary hover:underline disabled:text-[#6B7280] disabled:no-underline cursor-pointer"
              >
                {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
              </button>
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="px-4 py-2 rounded-md text-xs font-semibold uppercase tracking-wider text-[#9DA3AE] hover:text-[#F0F0F3] bg-white/[0.02] hover:bg-white/[0.06] border border-white/10 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || otp.length < 6}
                className="px-5 py-2 rounded-md text-xs font-semibold uppercase tracking-wider bg-error hover:bg-error/90 text-white disabled:opacity-40 transition-colors cursor-pointer flex items-center gap-2"
              >
                {loading ? "Deleting Account..." : "Delete my account permanently"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

