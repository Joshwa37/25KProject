"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import { errorMessage } from "@/lib/types";
import type { Profile } from "@/lib/types";
import { apiFetch, authHeaders, type StripeConnectStatus, type StripeConnectedAccountDetails } from "@/lib/api";
import { FieldLabel, FieldError, RequiredLegend, fieldStateProps, invalidRing } from "@/components/FormField";
import InfoTooltip from "@/components/InfoTooltip";
import {
  validateFields,
  summariseErrors,
  required,
  maxLength,
  type FieldErrors,
} from "@/lib/validation";

export default function CreatorDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  // Profile Form States
  const [fullName, setFullName] = useState("");
  const [bio, setBio] = useState("");
  const [projectName, setProjectName] = useState("");
  const [selectedRole, setSelectedRole] = useState("actor");
  const [customRole, setCustomRole] = useState("");
  const [isActorProfile, setIsActorProfile] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Stripe Connect States
  const [stripeStatus, setStripeStatus] = useState<"not_connected" | "pending" | "action_required" | "connected" | "restricted">("not_connected");
  const [stripeChargesEnabled, setStripeChargesEnabled] = useState(false);
  const [stripePayoutsEnabled, setStripePayoutsEnabled] = useState(false);
  const [stripeConnecting, setStripeConnecting] = useState(false);
  const [stripeAccountDetails, setStripeAccountDetails] = useState<StripeConnectedAccountDetails | null>(null);
  // Whether this member runs campaigns at all. Someone who only wants a talent
  // profile never takes money, so asking them to complete Stripe identity
  // verification is a barrier for nothing — the client's words: "no need to set
  // up a Stripe account just [for] that talent profile".
  const [hasCampaigns, setHasCampaigns] = useState(false);
  const [campaignCount, setCampaignCount] = useState(0);
  const [totalRaised, setTotalRaised] = useState(0);
  const [hasPendingSettlement, setHasPendingSettlement] = useState(false);
  const [stripeError, setStripeError] = useState("");




  const roles = [
    { label: "Actor / Actress", value: "actor" },
    { label: "Director", value: "director" },
    { label: "Producer", value: "producer" },
    { label: "Writer", value: "writer" },
    { label: "Editor", value: "editor" },
    { label: "DoP (Cinematographer)", value: "cinematographer" },
    { label: "Music / Composer", value: "music" },
    { label: "VFX Artist", value: "vfx" },
    { label: "Crew Member", value: "crew" },
    { label: "Specify Custom Role...", value: "specify" },
  ];

  const fetchProfile = async (userId: string) => {
    try {
      const { data, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();

      if (profileError) throw profileError;

      setProfile(data);
      if (data) {
        setFullName(data.full_name || "");
        setBio(data.bio || "");
        setProjectName(data.project_name || "");
        
        // Match default roles, otherwise default to specify
        const standardValues = roles.map(r => r.value);
        if (standardValues.includes(data.role)) {
          setSelectedRole(data.role);
          setCustomRole("");
        } else if (data.role) {
          setSelectedRole("specify");
          setCustomRole(data.role);
        }
      }
    } catch (err) {
      console.error("Error fetching profile details:", errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const fetchStripeStatus = async (): Promise<StripeConnectStatus | null> => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return null;
      const data = await apiFetch<StripeConnectStatus>("/api/stripe/connect/status", {
        headers: authHeaders(session.access_token),
      });
      setStripeStatus(data.onboardingStatus || "not_connected");
      setStripeChargesEnabled(Boolean(data.chargesEnabled));
      setStripePayoutsEnabled(Boolean(data.payoutsEnabled));
      setStripeAccountDetails(data.accountDetails || null);
      return data;
    } catch (err) {
      // A failure here is not actionable by the creator — the Connect card just
      // stays on its "not connected" default. Surfacing the reason in the
      // console keeps a routing/deployment fault diagnosable instead of silent.
      console.warn("Could not fetch Stripe Connect status:", errorMessage(err));
      return null;
    }
  };

  const syncStripeStatus = async (): Promise<StripeConnectStatus | null> => {
    setStripeConnecting(true);
    setStripeError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return null;
      const data = await apiFetch<StripeConnectStatus>("/api/stripe/connect/sync", {
        method: "POST",
        headers: authHeaders(session.access_token, true),
      });
      setStripeStatus(data.onboardingStatus || "not_connected");
      setStripeChargesEnabled(Boolean(data.chargesEnabled));
      setStripePayoutsEnabled(Boolean(data.payoutsEnabled));
      setStripeAccountDetails(data.accountDetails || null);
      if (data.onboardingStatus === "connected") {
        setSuccess("Stripe account successfully connected! Automated creator payouts are now active.");
      } else if (data.detailsSubmitted) {
        setSuccess("Stripe account details submitted. Verification is being processed.");
      } else {
        setSuccess("Stripe status updated.");
      }
      return data;
    } catch (err) {
      // Fall back to fetchStripeStatus if POST /sync encounters any issue
      return await fetchStripeStatus();
    } finally {
      setStripeConnecting(false);
    }
  };

  const handleConnectStripe = async () => {
    setStripeConnecting(true);
    setStripeError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error("Please log in again.");
      }
      const data = await apiFetch<{ url?: string }>("/api/stripe/connect/onboard", {
        method: "POST",
        headers: authHeaders(session.access_token, true),
        body: JSON.stringify({ origin: window.location.origin }),
      });
      if (!data.url) {
        throw new Error("Stripe did not return an onboarding link. Please try again.");
      }
      // Stripe-hosted Standard onboarding collects KYC and bank details; this
      // app must never ask for them itself.
      window.location.href = data.url;
    } catch (err) {
      setStripeError(errorMessage(err, "Failed to connect with Stripe."));
      setStripeConnecting(false);
    }
  };

  useEffect(() => {
    let pollInterval: ReturnType<typeof setInterval> | null = null;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.push("/login?redirectTo=/creator");
        return;
      }
      setUser(session.user);
      fetchProfile(session.user.id);
      fetchStripeStatus();
      supabase
        .from("campaigns")
        .select("id, raised_amount, status")
        .eq("creator_id", session.user.id)
        .then(({ data }) => {
          if (data) {
            setCampaignCount(data.length);
            setHasCampaigns(data.length > 0);
            const sum = data.reduce((acc, c) => acc + (Number(c.raised_amount) || 0), 0);
            setTotalRaised(sum);
          }
        });
      supabase
        .from("campaign_payouts")
        .select("id", { head: true, count: "exact" })
        .eq("creator_id", session.user.id)
        .eq("status", "pending")
        .then(({ count }) => setHasPendingSettlement((count ?? 0) > 0));

      // Check return from Stripe onboarding with automated status polling
      if (typeof window !== "undefined") {
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get("stripe_connect") === "return") {
          // Immediately clean up return parameter to prevent replay on refresh
          if (window.history && window.history.replaceState) {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
          setSuccess("Returned from Stripe onboarding. Syncing account verification status...");
          syncStripeStatus();
        } else if (urlParams.get("stripe_connect") === "refresh") {
          if (window.history && window.history.replaceState) {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
          setStripeError("Stripe onboarding session expired or refreshed. Please click below to resume.");
        }
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        router.push("/login?redirectTo=/creator");
        return;
      }
      setUser(session.user);
      fetchProfile(session.user.id);
      fetchStripeStatus();
    });

    return () => {
      if (pollInterval) clearInterval(pollInterval);
      subscription.unsubscribe();
    };
  }, [router]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setError("");
    setSuccess("");

    const isActor = selectedRole === "actor" || (selectedRole === "specify" && isActorProfile);

    // A custom role is only asked for when "specify" is chosen, and the venture
    // name only when the profile is not an actor's — so the rule set is built
    // from the current shape of the form rather than applied blindly.
    const errors = validateFields(
      {
        fullName: [required("Full name"), maxLength("Full name", 120)],
        selectedRole: [required("Creative role")],
        ...(selectedRole === "specify"
          ? { customRole: [required("Custom role"), maxLength("Custom role", 60)] }
          : {}),
        ...(!isActor
          ? {
              projectName: [required("Project or venture name"), maxLength("Project or venture name", 120)],
              bio: [maxLength("Creator bio", 1000)],
            }
          : {}),
      },
      { fullName, selectedRole, customRole, projectName, bio }
    );

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setError(summariseErrors(errors));
      return;
    }

    setSaving(true);

    try {
      const roleToSave = selectedRole === "specify" ? customRole.trim() : selectedRole;

      // 1. Update the base profiles record
      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          role: roleToSave,
          bio: isActor ? "" : bio.trim(),
          project_name: isActor ? "Actor Profile: " + fullName.trim() : projectName.trim(),
        })
        .eq("id", user.id);

      if (updateError) throw updateError;

      // 2. If it is an actor profile, initialize a blank record ONLY if none exists
      if (isActor) {
        // First check if actor profile already exists
        const { data: existingActor } = await supabase
          .from("actor_profiles")
          .select("user_id")
          .eq("user_id", user.id)
          .maybeSingle();

        // Only insert a blank record if none exists — never wipe existing data
        if (!existingActor) {
          const { error: actorError } = await supabase
            .from("actor_profiles")
            .insert({
              user_id: user.id,
              name: fullName.trim(),
              experience_years: 0,
              skills: [],
              languages: [],
              photos: [],
              previous_work_links: [],
              social_links: {},
              awards: []
            });

          if (actorError) throw actorError;
        } else {
          // Just update the name in case they changed it
          await supabase
            .from("actor_profiles")
            .update({ name: fullName.trim() })
            .eq("user_id", user.id);
        }
      }

      setSuccess("Creator profile initialized successfully!");
      // Re-fetch profile to refresh layout
      await fetchProfile(user.id);
    } catch (err) {
      setError(errorMessage(err, "Failed to save profile details."));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center w-full relative z-10 py-16">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary mb-4"></div>
        <p className="font-body-md text-on-surface-variant">Loading workspace details...</p>
      </div>
    );
  }

  // If role is still 'user' (meaning they have not set up their creator profile details yet)
  const isProfileSetupRequired = !profile || profile.role === "user";

  const isActor = selectedRole === "actor" || (selectedRole === "specify" && isActorProfile);

  return (
    <div className="flex-grow w-full max-w-container-max mx-auto relative z-10 py-4 sm:py-6">
      {isProfileSetupRequired ? (
        /* Create Profile Onboarding View */
        <div className="max-w-2xl mx-auto bg-[#0F1115] border border-white/[0.08] rounded-xl p-8 md:p-10 relative animate-fade-in text-left">
          <div className="mb-8">
            <p className="font-mono text-xs uppercase tracking-wider text-primary mb-2">Onboarding</p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#F0F0F3] mb-2 tracking-tight">Set Up Your Creator Workspace</h1>
            <p className="text-sm text-champagne/90">
              Initialize your creative workspace and role to unlock your dashboard and portfolio.
            </p>
          </div>

          {error && (
            <div className="mb-6 p-3.5 bg-error/10 border border-error/25 text-error text-xs rounded-md flex items-center gap-2">
              <span className="material-symbols-outlined text-base">error</span>
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mb-6 p-3.5 bg-primary/10 border border-primary/25 text-primary text-xs rounded-md flex items-center gap-2">
              <span className="material-symbols-outlined text-base">check_circle</span>
              <span>{success}</span>
            </div>
          )}

          <form className="space-y-6" onSubmit={handleSaveProfile} onInput={() => setFieldErrors({})}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1.5">
                <FieldLabel htmlFor="fullName" required>Full Name</FieldLabel>
                <input
                  id="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={"w-full bg-[#0C0E12] border border-white/10 rounded-md py-2.5 px-3.5 text-sm text-[#F0F0F3] placeholder:text-[#6B7280] focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none" + invalidRing(fieldErrors.fullName)}
                  placeholder="Stanley Kubrick"
                  type="text"
                  required
                  disabled={saving}
                  {...fieldStateProps("fullName", fieldErrors.fullName)}
                />
                <FieldError name="fullName" message={fieldErrors.fullName} />
              </div>

              <div className="space-y-1.5">
                <FieldLabel htmlFor="creativeRole" required>Creative Role</FieldLabel>
                <select
                  id="creativeRole"
                  value={selectedRole}
                  onChange={(e) => {
                    setSelectedRole(e.target.value);
                    if (e.target.value === "actor") {
                      setIsActorProfile(true);
                    }
                  }}
                  className="w-full bg-[#0C0E12] border border-white/10 rounded-md py-2.5 px-3.5 text-sm text-[#F0F0F3] focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none cursor-pointer"
                  required
                  disabled={saving}
                >
                  {roles.map((r) => (
                    <option key={r.value} value={r.value} className="bg-[#0F1115] text-[#F0F0F3]">
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedRole === "specify" && (
              <div className="space-y-4 animate-fade-in p-4 bg-white/[0.02] border border-white/[0.08] rounded-md">
                <div className="space-y-1.5">
                  <FieldLabel htmlFor="customRole" required>Specify Custom Role</FieldLabel>
                  <input
                    id="customRole"
                    type="text"
                    value={customRole}
                    onChange={(e) => setCustomRole(e.target.value)}
                    placeholder="e.g. Voice Actor, Colorist, Foley Artist"
                    className={"w-full bg-[#0C0E12] border border-white/10 rounded-md py-2.5 px-3.5 text-sm text-[#F0F0F3] placeholder:text-[#6B7280] focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none" + invalidRing(fieldErrors.customRole)}
                    required
                    disabled={saving}
                    {...fieldStateProps("customRole", fieldErrors.customRole)}
                  />
                  <FieldError name="customRole" message={fieldErrors.customRole} />
                </div>
                <label className="flex items-center gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isActorProfile}
                    onChange={(e) => setIsActorProfile(e.target.checked)}
                    className="form-checkbox rounded bg-[#0C0E12] border-white/10 text-primary focus:ring-primary focus:ring-offset-background h-4 w-4 cursor-pointer"
                  />
                  <span className="text-xs text-[#9DA3AE] hover:text-[#F0F0F3] transition-colors">
                    This is an Actor Profile (for casting details, specs, and showreels)
                  </span>
                </label>
              </div>
            )}

            {!isActor && (
              <div className="space-y-6 animate-fade-in">
                <div className="space-y-1.5">
                  <FieldLabel htmlFor="projectName" required>Project/Venture Name</FieldLabel>
                  <input
                    id="projectName"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    className={"w-full bg-[#0C0E12] border border-white/10 rounded-md py-2.5 px-3.5 text-sm text-[#F0F0F3] placeholder:text-[#6B7280] focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none" + invalidRing(fieldErrors.projectName)}
                    placeholder="e.g. Neon Horizon"
                    type="text"
                    required
                    disabled={saving}
                    {...fieldStateProps("projectName", fieldErrors.projectName)}
                  />
                  <FieldError name="projectName" message={fieldErrors.projectName} />
                </div>

                <div className="space-y-1.5">
                  <FieldLabel htmlFor="bio">Creator Bio</FieldLabel>
                  <textarea
                    id="bio"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full bg-[#0C0E12] border border-white/10 rounded-md py-2.5 px-3.5 text-sm text-[#F0F0F3] placeholder:text-[#6B7280] focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none min-h-[100px] resize-y"
                    placeholder="Describe your creative journey or venture goals..."
                    disabled={saving}
                    {...fieldStateProps("bio", fieldErrors.bio)}
                  />
                  <FieldError name="bio" message={fieldErrors.bio} />
                </div>
              </div>
            )}

            <RequiredLegend />

            <button
              className="w-full bg-primary text-[#08090B] font-semibold text-xs py-3 rounded-md hover:bg-gold-hover transition-colors duration-200 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
              type="submit"
              disabled={saving}
            >
              {saving ? "Initializing..." : "Initialize Creator Workspace"}
            </button>
          </form>
        </div>
      ) : (
        /* Full Dashboard View */
        <div className="space-y-8 animate-fade-in text-left">
          {/* Header Area */}
          <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-white/[0.08]">
            <div>
              <p className="font-mono text-xs uppercase tracking-wider text-primary mb-2">
                Role: {profile?.role ? profile.role.charAt(0).toUpperCase() + profile.role.slice(1) : "Creator"} ({profile?.full_name})
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#F0F0F3] tracking-tight">
                My Creative Workspace
              </h1>
              {profile?.project_name && (
                <p className="text-xs text-primary/90 mt-1.5 font-medium">
                  Project: <span className="text-[#F2CA50] font-semibold">{profile.project_name}</span>
                </p>
              )}
            </div>
            <Link
              href="/creator/portfolio"
              className="bg-primary text-[#08090B] hover:bg-gold-hover transition-colors font-semibold text-xs px-5 py-2.5 rounded-md flex items-center gap-2 group shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]">folder_open</span>
              My Creative Workspace
            </Link>
          </header>

          {/* Stripe Creator Payouts & Identity Verification */}
          <div className="bg-[#0F1115] border border-white/[0.08] rounded-xl p-6 relative">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="material-symbols-outlined text-primary text-xl">account_balance</span>
                <h3 className="text-base font-semibold text-[#F0F0F3]">Stripe Creator Payouts</h3>
                  <InfoTooltip
                    content={
                      stripeStatus === "connected"
                        ? "Stripe onboarding completed. Automated creator payouts and 1% platform fee deductions are active. Payouts are disbursed directly to your bank through Stripe."
                        : stripeStatus === "pending"
                        ? "Your Stripe account details have been submitted and are being verified by Stripe. Automated creator payouts will activate once verification is complete."
                        : stripeStatus === "action_required"
                        ? "Additional verification details are due on your Stripe account. Complete setup on Stripe to enable automated payouts."
                        : "Connect your Stripe Standard account to receive creator payouts. Stripe securely handles identity verification, KYC, and bank information through its hosted onboarding. Arishu Films does not collect your Stripe KYC or bank details."
                    }
                    learnMoreHref="/how-it-works"
                    learnMoreText="How payouts work"
                  />
                  {stripeStatus === "connected" ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">verified</span> Connected
                    </span>
                  ) : stripeStatus === "pending" ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-sky-500/10 text-sky-300 border border-sky-500/20 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">hourglass_empty</span> Verification Pending
                    </span>
                  ) : stripeStatus === "action_required" ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-amber-500/10 text-amber-300 border border-amber-500/20 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">warning</span> Action Required
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-white/5 text-[#9DA3AE] border border-white/10 flex items-center gap-1">
                      Not Connected
                    </span>
                  )}
                </div>

                <div className="shrink-0">
                  {stripeStatus === "connected" ? (
                    <button
                      onClick={handleConnectStripe}
                      disabled={stripeConnecting}
                      className="w-full sm:w-auto px-4 py-2 border border-white/10 hover:border-white/20 bg-white/[0.02] hover:bg-white/[0.06] text-[#F0F0F3] text-xs font-semibold rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {stripeConnecting ? (
                        <span className="material-symbols-outlined animate-spin text-[16px]">progress_activity</span>
                      ) : (
                        <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                      )}
                      Manage Stripe Account
                    </button>
                  ) : stripeStatus === "pending" ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={syncStripeStatus}
                        disabled={stripeConnecting}
                        title="Sync live status from Stripe API"
                        className="w-full sm:w-auto px-4 py-2 border border-sky-500/30 bg-sky-500/10 hover:bg-sky-500/20 text-sky-200 text-xs font-semibold rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {stripeConnecting ? (
                          <span className="material-symbols-outlined animate-spin text-[16px]">progress_activity</span>
                        ) : (
                          <span className="material-symbols-outlined text-[16px]">refresh</span>
                        )}
                        Sync Status
                      </button>
                    </div>
                  ) : stripeStatus === "action_required" ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={syncStripeStatus}
                        disabled={stripeConnecting}
                        title="Sync live status from Stripe API"
                        className="px-3.5 py-2.5 border border-white/10 hover:border-white/20 bg-white/[0.04] text-[#F0F0F3] text-xs font-semibold rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {stripeConnecting ? (
                          <span className="material-symbols-outlined animate-spin text-[16px]">progress_activity</span>
                        ) : (
                          <span className="material-symbols-outlined text-[16px]">refresh</span>
                        )}
                        Sync Status
                      </button>
                      <button
                        onClick={handleConnectStripe}
                        disabled={stripeConnecting}
                        className="w-full sm:w-auto px-5 py-2.5 bg-amber-500 text-black hover:bg-amber-400 text-xs font-semibold rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {stripeConnecting ? (
                          <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span>
                        ) : (
                          <span className="material-symbols-outlined text-[18px]">bolt</span>
                        )}
                        Complete Stripe Setup
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={syncStripeStatus}
                        disabled={stripeConnecting}
                        title="Check existing Stripe account connection"
                        className="px-3.5 py-2.5 border border-white/10 hover:border-white/20 bg-white/[0.04] text-[#9DA3AE] hover:text-[#F0F0F3] text-xs font-semibold rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {stripeConnecting ? (
                          <span className="material-symbols-outlined animate-spin text-[16px]">progress_activity</span>
                        ) : (
                          <span className="material-symbols-outlined text-[16px]">sync</span>
                        )}
                        Sync Status
                      </button>
                      <button
                        onClick={handleConnectStripe}
                        disabled={stripeConnecting}
                        className="w-full sm:w-auto px-5 py-2.5 bg-primary text-[#08090B] hover:bg-gold-hover text-xs font-semibold rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {stripeConnecting ? (
                          <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span>
                        ) : (
                          <span className="material-symbols-outlined text-[18px]">account_balance</span>
                        )}
                        Connect Stripe
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {stripeStatus === "pending" && (
                <div className="mt-4 p-3.5 rounded-lg bg-sky-500/10 border border-sky-500/25 text-xs text-sky-200 flex items-start gap-2.5">
                  <span className="material-symbols-outlined text-sky-400 text-base shrink-0 mt-0.5">hourglass_top</span>
                  <div>
                    <p className="font-semibold text-sky-300">Stripe verification in progress</p>
                    <p className="text-[#9DA3AE] mt-0.5 leading-relaxed">
                      Stripe is currently reviewing your submitted onboarding documents. Once verification completes, automated payouts will activate.
                    </p>
                  </div>
                </div>
              )}

              {hasPendingSettlement && stripeStatus !== "connected" && (
                <div className="mt-4 p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 flex items-start gap-2.5">
                  <span className="material-symbols-outlined text-amber-400 text-base shrink-0 mt-0.5">warning</span>
                  <div>
                    <p className="font-semibold text-amber-300">Stripe connection required for settlement</p>
                    <p className="text-[#9DA3AE] mt-0.5 leading-relaxed">
                      {stripeStatus === "pending"
                        ? "Your campaign has closed. As soon as Stripe finishes reviewing your details, your settlement payout will transfer automatically."
                        : "Your campaign has closed, but the settlement is waiting for Stripe Connect onboarding to complete. Once connected, your payout transfer will execute automatically."}
                    </p>
                  </div>
                </div>
              )}

              {/* Connected Account Detailed Diagnostics (Real Stripe Truth) */}
              {stripeAccountDetails && (
                <div className="mt-6 pt-6 border-t border-white/[0.08] space-y-5">
                  {/* Grid 1: Connected Account & Identity */}
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-primary mb-3 flex items-center gap-2">
                      <span className="material-symbols-outlined text-[16px]">badge</span>
                      Connected Account Information
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                      <div className="bg-white/[0.02] border border-white/5 rounded-lg p-2.5">
                        <span className="text-[10px] text-[#9DA3AE] uppercase block mb-0.5">Account Holder</span>
                        <span className="text-xs font-medium text-[#F0F0F3] block truncate" title={stripeAccountDetails.displayName}>
                          {stripeAccountDetails.displayName || "Not provided"}
                        </span>
                      </div>
                      <div className="bg-white/[0.02] border border-white/5 rounded-lg p-2.5">
                        <span className="text-[10px] text-[#9DA3AE] uppercase block mb-0.5">Account Email</span>
                        <span className="text-xs font-medium text-[#F0F0F3] block truncate" title={stripeAccountDetails.email || "—"}>
                          {stripeAccountDetails.email || "Not provided"}
                        </span>
                      </div>
                      <div className="bg-white/[0.02] border border-white/5 rounded-lg p-2.5">
                        <span className="text-[10px] text-[#9DA3AE] uppercase block mb-0.5">Stripe Account ID</span>
                        <span className="text-xs font-mono font-medium text-primary block truncate" title={stripeAccountDetails.id}>
                          {stripeAccountDetails.id}
                        </span>
                      </div>
                      <div className="bg-white/[0.02] border border-white/5 rounded-lg p-2.5">
                        <span className="text-[10px] text-[#9DA3AE] uppercase block mb-0.5">Country</span>
                        <span className="text-xs font-medium text-[#F0F0F3] block">
                          {stripeAccountDetails.country ? stripeAccountDetails.country.toUpperCase() : "Unavailable"}
                        </span>
                      </div>
                      <div className="bg-white/[0.02] border border-white/5 rounded-lg p-2.5">
                        <span className="text-[10px] text-[#9DA3AE] uppercase block mb-0.5">Account Type</span>
                        <span className="text-xs font-medium text-[#F0F0F3] capitalize block">
                          {stripeAccountDetails.type || "Standard"}
                        </span>
                      </div>
                      <div className="bg-white/[0.02] border border-white/5 rounded-lg p-2.5">
                        <span className="text-[10px] text-[#9DA3AE] uppercase block mb-0.5">Default Currency</span>
                        <span className="text-xs font-medium text-[#F0F0F3] uppercase block">
                          {stripeAccountDetails.defaultCurrency || "USD"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Grid 2: Account Verification & Capabilities */}
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-primary mb-3 flex items-center gap-2">
                      <span className="material-symbols-outlined text-[16px]">verified_user</span>
                      Account Verification & Capabilities
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div className="bg-white/[0.02] border border-white/5 rounded-lg p-2.5">
                        <span className="text-[10px] text-[#9DA3AE] uppercase block mb-1">Charges Capability</span>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${
                          stripeAccountDetails.chargesEnabled
                            ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                            : "bg-red-500/10 text-red-400 border border-red-500/20"
                        }`}>
                          <span className="material-symbols-outlined text-[13px]">
                            {stripeAccountDetails.chargesEnabled ? "check_circle" : "cancel"}
                          </span>
                          {stripeAccountDetails.chargesEnabled ? "Enabled" : "Disabled"}
                        </span>
                      </div>

                      <div className="bg-white/[0.02] border border-white/5 rounded-lg p-2.5">
                        <span className="text-[10px] text-[#9DA3AE] uppercase block mb-1">Payouts Capability</span>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${
                          stripeAccountDetails.payoutsEnabled
                            ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                            : "bg-red-500/10 text-red-400 border border-red-500/20"
                        }`}>
                          <span className="material-symbols-outlined text-[13px]">
                            {stripeAccountDetails.payoutsEnabled ? "check_circle" : "cancel"}
                          </span>
                          {stripeAccountDetails.payoutsEnabled ? "Enabled" : "Disabled"}
                        </span>
                      </div>

                      <div className="bg-white/[0.02] border border-white/5 rounded-lg p-2.5">
                        <span className="text-[10px] text-[#9DA3AE] uppercase block mb-1">Details Submitted</span>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${
                          stripeAccountDetails.detailsSubmitted
                            ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                            : "bg-amber-500/10 text-amber-300 border border-amber-500/20"
                        }`}>
                          <span className="material-symbols-outlined text-[13px]">
                            {stripeAccountDetails.detailsSubmitted ? "check_circle" : "pending"}
                          </span>
                          {stripeAccountDetails.detailsSubmitted ? "Submitted" : "Pending Submission"}
                        </span>
                      </div>

                      <div className="bg-white/[0.02] border border-white/5 rounded-lg p-2.5">
                        <span className="text-[10px] text-[#9DA3AE] uppercase block mb-1">Payout Schedule</span>
                        <span className="text-xs font-medium text-[#F0F0F3] capitalize block">
                          {stripeAccountDetails.payoutSchedule?.interval
                            ? `${stripeAccountDetails.payoutSchedule.interval} (${stripeAccountDetails.payoutSchedule.delayDays}d delay)`
                            : "Standard rolling"}
                        </span>
                      </div>
                    </div>

                    {/* Outstanding Requirements Badges */}
                    {stripeAccountDetails.requirements.currentlyDue.length > 0 && (
                      <div className="mt-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200">
                        <div className="flex items-center gap-2 font-semibold text-amber-300 mb-1.5">
                          <span className="material-symbols-outlined text-[16px]">assignment_late</span>
                          Outstanding Requirements Due
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {stripeAccountDetails.requirements.currentlyDue.map((reqKey) => (
                            <span key={reqKey} className="px-2 py-0.5 rounded bg-black/40 border border-amber-500/30 text-[11px] font-mono text-amber-200">
                              {reqKey}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Disabled Reason Alert */}
                    {stripeAccountDetails.disabledReason && (
                      <div className="mt-3 p-3 rounded-lg bg-red-500/10 border border-red-500/25 text-xs text-red-200 flex items-start gap-2">
                        <span className="material-symbols-outlined text-red-400 text-[16px] shrink-0 mt-0.5">error</span>
                        <div>
                          <p className="font-semibold text-red-300">Stripe Restriction Reason</p>
                          <p className="font-mono text-[11px] text-red-200/90 mt-0.5">{stripeAccountDetails.disabledReason}</p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Grid 3: Financial Information & Balances */}
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-primary mb-3 flex items-center gap-2">
                      <span className="material-symbols-outlined text-[16px]">account_balance_wallet</span>
                      Stripe Financial Information
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="bg-white/[0.02] border border-white/5 rounded-lg p-3 flex items-center justify-between">
                        <div>
                          <span className="text-[10px] text-[#9DA3AE] uppercase block mb-0.5">Available Balance</span>
                          <span className="text-sm font-bold text-emerald-400">
                            {stripeAccountDetails.balances.available !== null
                              ? `$${stripeAccountDetails.balances.available.toFixed(2)} ${stripeAccountDetails.balances.currency}`
                              : "Unavailable until onboarded"}
                          </span>
                        </div>
                        <span className="material-symbols-outlined text-emerald-400/40 text-xl">savings</span>
                      </div>
                      <div className="bg-white/[0.02] border border-white/5 rounded-lg p-3 flex items-center justify-between">
                        <div>
                          <span className="text-[10px] text-[#9DA3AE] uppercase block mb-0.5">Pending Balance</span>
                          <span className="text-sm font-bold text-[#F0F0F3]">
                            {stripeAccountDetails.balances.pending !== null
                              ? `$${stripeAccountDetails.balances.pending.toFixed(2)} ${stripeAccountDetails.balances.currency}`
                              : "Unavailable until onboarded"}
                          </span>
                        </div>
                        <span className="material-symbols-outlined text-white/30 text-xl">schedule</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

            </div>

          {/* Quick Metrics & Dashboard Navigation */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[#0F1115] border border-white/[0.08] rounded-xl p-5">
              <span className="text-[11px] font-mono uppercase tracking-wider text-primary font-semibold block mb-1">
                Total Funds Raised
              </span>
              <p className="text-2xl font-bold text-[#F0F0F3] tracking-tight">
                ${totalRaised.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span className="text-xs text-text-muted font-normal">USD</span>
              </p>
            </div>
            <div className="bg-[#0F1115] border border-white/[0.08] rounded-xl p-5">
              <span className="text-[11px] font-mono uppercase tracking-wider text-primary font-semibold block mb-1">
                Campaign Slots
              </span>
              <p className="text-2xl font-bold text-[#F0F0F3] tracking-tight">
                {campaignCount} <span className="text-xs text-text-muted font-normal">of 3 active max</span>
              </p>
            </div>
            <div className="bg-[#0F1115] border border-white/[0.08] rounded-xl p-5">
              <span className="text-[11px] font-mono uppercase tracking-wider text-primary font-semibold block mb-1">
                Stripe Payout Status
              </span>
              <p className="text-base font-semibold tracking-tight capitalize mt-1 text-[#F0F0F3]">
                {stripeStatus.replace("_", " ")}
              </p>
            </div>
          </div>

          {/* Minimalist Dashboard Actions */}
          <div className="bg-[#0F1115] border border-white/[0.08] rounded-xl p-6 sm:p-7">
            <div className="flex items-center gap-2.5 mb-5">
              <span className="material-symbols-outlined text-primary text-xl">dashboard</span>
              <h3 className="text-base sm:text-lg font-bold text-[#F0F0F3]">
                Creator Studio Dashboard
              </h3>
              <InfoTooltip
                content="Direct shortcuts to edit your public casting portfolio, manage your crowdfunding campaigns, and review audience analytics."
              />
            </div>
            <div className="flex flex-wrap gap-3 sm:gap-4">
              <Link
                href="/creator/portfolio"
                className="border border-white/10 hover:border-white/25 hover:text-primary bg-white/[0.02] hover:bg-white/[0.05] text-[#9DA3AE] transition-all text-xs font-semibold px-4 py-2.5 rounded-md flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px]">edit_note</span>
                Edit Portfolio
              </Link>
              <Link
                href="/creator/campaigns"
                className="border border-white/10 hover:border-white/25 hover:text-primary bg-white/[0.02] hover:bg-white/[0.05] text-[#9DA3AE] transition-all text-xs font-semibold px-4 py-2.5 rounded-md flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px]">campaign</span>
                My Campaigns
              </Link>
              <Link
                href="/creator/analytics"
                className="border border-white/10 hover:border-white/25 hover:text-primary bg-white/[0.02] hover:bg-white/[0.05] text-[#9DA3AE] transition-all text-xs font-semibold px-4 py-2.5 rounded-md flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px]">monitoring</span>
                View Analytics
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
