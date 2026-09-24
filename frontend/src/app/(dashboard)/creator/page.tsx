"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import { errorMessage } from "@/lib/types";
import type { Profile } from "@/lib/types";
import { apiFetch, authHeaders, type StripeConnectStatus } from "@/lib/api";
import { FieldLabel, FieldError, RequiredLegend, fieldStateProps, invalidRing } from "@/components/FormField";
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
  // Whether this member runs campaigns at all. Someone who only wants a talent
  // profile never takes money, so asking them to complete Stripe identity
  // verification is a barrier for nothing — the client's words: "no need to set
  // up a Stripe account just [for] that talent profile".
  const [hasCampaigns, setHasCampaigns] = useState(false);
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

  const fetchStripeStatus = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;
      const data = await apiFetch<StripeConnectStatus>("/api/stripe/connect/status", {
        headers: authHeaders(session.access_token),
      });
      setStripeStatus(data.onboardingStatus || "not_connected");
      setStripeChargesEnabled(Boolean(data.chargesEnabled));
      setStripePayoutsEnabled(Boolean(data.payoutsEnabled));
    } catch (err) {
      // A failure here is not actionable by the creator — the Connect card just
      // stays on its "not connected" default. Surfacing the reason in the
      // console keeps a routing/deployment fault diagnosable instead of silent.
      console.warn("Could not fetch Stripe Connect status:", errorMessage(err));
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
        .select("id", { head: true, count: "exact" })
        .eq("creator_id", session.user.id)
        .then(({ count }) => setHasCampaigns((count ?? 0) > 0));

      // Check return from Stripe onboarding
      if (typeof window !== "undefined") {
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get("stripe_connect") === "return") {
          setSuccess("Returned from Stripe onboarding. Checking account status...");
          fetchStripeStatus();
        } else if (urlParams.get("stripe_connect") === "refresh") {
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

    return () => subscription.unsubscribe();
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
      <div className="min-h-[70vh] flex flex-col items-center justify-center w-full relative z-10 py-40">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary mb-4"></div>
        <p className="font-body-md text-on-surface-variant">Loading workspace details...</p>
      </div>
    );
  }

  // If role is still 'user' (meaning they have not set up their creator profile details yet)
  const isProfileSetupRequired = !profile || profile.role === "user";

  const isActor = selectedRole === "actor" || (selectedRole === "specify" && isActorProfile);

  return (
    <div className="flex-grow w-full max-w-container-max mx-auto relative z-10 py-32 px-margin-mobile md:px-margin-desktop">
      {isProfileSetupRequired ? (
        /* Create Profile Onboarding View */
        <div className="max-w-2xl mx-auto bg-surface-container/60 backdrop-blur-2xl border border-white/10 rounded-xl p-8 md:p-10 shadow-2xl relative animate-fade-in text-left">
          <div className="mb-8">
            <h1 className="font-headline-md text-headline-md text-primary mb-2">Set Up Your Creator Workspace</h1>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Initialize your creative workspace and role to unlock your dashboard and portfolio.
            </p>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-error/15 border border-error/30 text-error text-sm rounded-lg flex items-center gap-2">
              <span className="material-symbols-outlined text-base">error</span>
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mb-6 p-4 bg-primary/10 border border-primary/30 text-primary text-sm rounded-lg flex items-center gap-2">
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
                  className={"w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none" + invalidRing(fieldErrors.fullName)}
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
                  className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none cursor-pointer text-on-surface"
                  required
                  disabled={saving}
                >
                  {roles.map((r) => (
                    <option key={r.value} value={r.value} className="bg-surface-container text-on-surface">
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedRole === "specify" && (
              <div className="space-y-4 animate-fade-in p-4 bg-white/[0.02] border border-white/5 rounded-lg">
                <div className="space-y-1.5">
                  <FieldLabel htmlFor="customRole" required>Specify Custom Role</FieldLabel>
                  <input
                    id="customRole"
                    type="text"
                    value={customRole}
                    onChange={(e) => setCustomRole(e.target.value)}
                    placeholder="e.g. Voice Actor, Colorist, Foley Artist"
                    className={"w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none" + invalidRing(fieldErrors.customRole)}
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
                    className="form-checkbox rounded bg-surface border-white/10 text-primary focus:ring-primary focus:ring-offset-background h-5 w-5 cursor-pointer"
                  />
                  <span className="text-sm text-on-surface-variant hover:text-on-surface transition-colors">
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
                    className={"w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none" + invalidRing(fieldErrors.projectName)}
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
                    className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none min-h-[100px] resize-y"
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
              className="w-full bg-primary text-[#0F1115] font-button-text text-button-text py-3.5 rounded-lg hover:bg-primary-container transition-colors duration-200 active:scale-[0.98] disabled:opacity-50 font-bold cursor-pointer"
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
          <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-white/5">
            <div>
              <p className="font-label-caps text-label-caps text-primary mb-2">
                Role: {profile?.role ? profile.role.charAt(0).toUpperCase() + profile.role.slice(1) : "Creator"} ({profile?.full_name})
              </p>
              <h1 className="font-headline-md text-headline-md text-primary font-bold tracking-tight">
                My Creative Workspace
              </h1>
              {profile?.project_name && (
                <p className="text-sm text-on-surface-variant/80 mt-1">
                  Project: <span className="text-on-surface font-semibold">{profile.project_name}</span>
                </p>
              )}
            </div>
            <Link
              href="/creator/portfolio"
              className="bg-primary text-[#0F1115] hover:bg-primary-container transition-all duration-200 font-button-text text-button-text px-6 py-3 rounded flex items-center gap-2 group font-bold shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]">folder_open</span>
              My Creative Workspace
            </Link>
          </header>

          {/* Payouts only concern campaign creators. A talent-profile member sees
              nothing about Stripe unless they already run a campaign, have begun
              verification, or Stripe is waiting on them. */}
          {(hasCampaigns || stripeStatus !== "not_connected") && (
          <div className="bg-[#1C1F26]/60 backdrop-blur-[20px] border border-white/10 rounded-xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-primary text-2xl">account_balance</span>
                  <h3 className="font-headline-sm text-lg font-bold text-primary">Stripe Creator Payouts</h3>
                  {stripeStatus === "connected" ? (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-green-500/20 text-green-400 border border-green-500/30 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">verified</span> Connected
                    </span>
                  ) : stripeStatus === "action_required" ? (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      Action Required
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-white/10 text-on-surface-variant border border-white/10">
                      Not Connected
                    </span>
                  )}
                </div>

                {stripeStatus === "connected" ? (
                  <p className="font-body-md text-sm text-on-surface-variant/90 leading-relaxed">
                    Stripe onboarding completed. Automated creator payouts and 1% platform fee deductions are active. Payouts will be disbursed directly to your bank through Stripe.
                  </p>
                ) : stripeStatus === "action_required" ? (
                  <p className="font-body-md text-sm text-amber-200/90 leading-relaxed">
                    Additional verification details or account requirements are due. Complete your setup on Stripe to enable automated payouts for your campaigns.
                  </p>
                ) : (
                  <p className="font-body-md text-sm text-on-surface-variant/80 leading-relaxed">
                    Connect your Stripe Standard account to receive automated creator payouts. Your KYC, identity, and bank information will be entered securely through Stripe.
                  </p>
                )}

                {stripeError && (
                  <div className="p-3 bg-error/10 border border-error/30 text-error text-xs rounded-lg flex items-center gap-2">
                    <span className="material-symbols-outlined text-sm">error</span>
                    <span>{stripeError}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                {stripeStatus === "connected" ? (
                  <button
                    onClick={handleConnectStripe}
                    disabled={stripeConnecting}
                    className="px-5 py-2.5 border border-white/10 hover:border-white/20 bg-white/5 text-on-surface font-button-text text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-2"
                  >
                    {stripeConnecting ? (
                      <span className="material-symbols-outlined animate-spin text-[16px]">progress_activity</span>
                    ) : (
                      <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                    )}
                    Manage Stripe Account
                  </button>
                ) : stripeStatus === "action_required" ? (
                  <button
                    onClick={handleConnectStripe}
                    disabled={stripeConnecting}
                    className="px-6 py-3 bg-amber-500 text-black hover:bg-amber-400 font-button-text text-sm font-bold rounded-lg transition-all flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20"
                  >
                    {stripeConnecting ? (
                      <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span>
                    ) : (
                      <span className="material-symbols-outlined text-[18px]">bolt</span>
                    )}
                    Complete Stripe Setup
                  </button>
                ) : (
                  <button
                    onClick={handleConnectStripe}
                    disabled={stripeConnecting}
                    className="px-6 py-3 bg-primary text-[#0F1115] hover:brightness-110 font-button-text text-sm font-bold rounded-lg transition-all flex items-center justify-center gap-2 shadow-lg shadow-primary/20"
                  >
                    {stripeConnecting ? (
                      <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span>
                    ) : (
                      <span className="material-symbols-outlined text-[18px]">account_balance</span>
                    )}
                    Connect Stripe
                  </button>
                )}
              </div>
            </div>
          </div>
          )}

          {/* Minimalist Dashboard Placeholder */}
          <div className="max-w-2xl bg-[#1C1F26]/40 backdrop-blur-[20px] border border-white/5 rounded-xl p-8 shadow-2xl">
            <h3 className="font-headline-sm text-headline-sm text-primary mb-4 font-bold flex items-center gap-2">
              <span className="material-symbols-outlined">dashboard</span>
              Creator Studio Dashboard
            </h3>
            <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed mb-6">
              Welcome to your Creator Workspace. Your profile is set up. You can manage your professional portfolio casting card, media stills, and external website links by visiting your workspace.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link
                href="/creator/portfolio"
                className="bg-transparent border border-white/10 hover:border-primary hover:text-primary transition-all duration-200 font-button-text text-button-text px-5 py-2.5 rounded-lg flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px]">edit_note</span>
                Edit Portfolio
              </Link>
              <Link
                href="/creator/campaigns"
                className="bg-transparent border border-white/10 hover:border-primary hover:text-primary transition-all duration-200 font-button-text text-button-text px-5 py-2.5 rounded-lg flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px]">campaign</span>
                My Campaigns
              </Link>
              <Link
                href="/creator/analytics"
                className="bg-transparent border border-white/10 hover:border-primary hover:text-primary transition-all duration-200 font-button-text text-button-text px-5 py-2.5 rounded-lg flex items-center gap-2"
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
